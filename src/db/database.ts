import Dexie, { type Table } from 'dexie';
import type {
  BodyMetricLog,
  BodyPhotoLog,
  DailySummary,
  DietLog,
  ExerciseItem,
  FoodItem,
  MealTemplate,
  MealType,
  NutritionPlan,
  UserProfile,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSetLog
} from './types';
import {
  DEFAULT_USER_PROFILE,
  SEED_EXERCISES,
  SEED_FOODS,
  SEED_NUTRITION_PLANS
} from './seedData';
import { calcBmi, getDateKey, getWeekdayIso, shiftDateKey } from '../utils/health';

export class FitLogDB extends Dexie {
  userProfile!: Table<UserProfile, number>;
  dailySummary!: Table<DailySummary, string>;
  nutritionPlans!: Table<NutritionPlan, number>;
  exercises!: Table<ExerciseItem, number>;
  workoutPlans!: Table<WorkoutPlan, number>;
  workoutSessions!: Table<WorkoutSession, number>;
  workoutSets!: Table<WorkoutSetLog, number>;
  foods!: Table<FoodItem, number>;
  mealTemplates!: Table<MealTemplate, number>;
  dietLogs!: Table<DietLog, number>;
  bodyMetrics!: Table<BodyMetricLog, number>;
  bodyPhotos!: Table<BodyPhotoLog, number>;

  constructor() {
    super('fitlog_local_db');

    // Mirrors our SQLite relational schema + composite indexes for <5ms mobile queries
    this.version(1).stores({
      userProfile: 'id',
      dailySummary: 'date_key, updated_at',
      nutritionPlans: '++id, day_type, is_default',
      exercises: '++id, name, pinyin_abbr, [muscle_group+is_archived+use_count], use_count',
      workoutPlans: '++id, is_active, schedule_mode, cycle_order',
      workoutSessions: '++id, date_key, [date_key+status], plan_id, started_at',
      workoutSets:
        '++id, session_id, date_key, exercise_id, [exercise_id+is_completed+created_at], [exercise_id+is_completed+est_1rm_kg], [session_id+exercise_order+set_index]',
      foods: '++id, name, pinyin_abbr, category, barcode, use_count, last_used_at, is_favorite',
      mealTemplates: '++id, meal_type, use_count',
      dietLogs: '++id, date_key, [date_key+meal_type], food_id, created_at',
      bodyMetrics: '++id, date_key, [date_key+measured_at], measured_at',
      bodyPhotos: '++id, date_key, angle, created_at'
    });

    // v2: Add standalone created_at index on workoutSets for fast recent history queries
    this.version(2).stores({
      workoutSets:
        '++id, session_id, date_key, exercise_id, created_at, [exercise_id+is_completed+created_at], [exercise_id+is_completed+est_1rm_kg], [session_id+exercise_order+set_index]'
    });
  }
}

export const db = new FitLogDB();

let initPromise: Promise<void> | null = null;

/** One-time local seed initialization (runs in milliseconds on first launch) */
export function ensureDatabaseReady(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const existingProfile = await db.userProfile.get(1);
    if (!existingProfile) {
      await db.transaction(
        'rw',
        [
          db.userProfile,
          db.nutritionPlans,
          db.exercises,
          db.foods,
          db.workoutPlans,
          db.bodyMetrics,
          db.dailySummary
        ],
        async () => {
          await db.userProfile.put(DEFAULT_USER_PROFILE);

          const planIds = (await db.nutritionPlans.bulkAdd(SEED_NUTRITION_PLANS, {
            allKeys: true
          })) as number[];
          const defaultPlanId = planIds[0];
          const highCarbPlanId = planIds[1];

          const exIds = (await db.exercises.bulkAdd(SEED_EXERCISES, {
            allKeys: true
          })) as number[];

          await db.foods.bulkAdd(SEED_FOODS);

          // Build 3 ready-to-use PPL schedule plans mapped to seeded exercises
          const findEx = (namePart: string) => {
            const idx = SEED_EXERCISES.findIndex((e) => e.name.includes(namePart));
            const ex = SEED_EXERCISES[idx >= 0 ? idx : 0];
            return {
              exercise_id: exIds[idx >= 0 ? idx : 0],
              exercise_name: ex.name,
              muscle_group: ex.muscle_group,
              record_mode: ex.record_mode,
              rest_seconds: ex.default_rest_s
            };
          };

          const now = Date.now();
          await db.workoutPlans.bulkAdd([
            {
              name: '推日 Push（胸 / 肩 / 三头）',
              schedule_mode: 0,
              weekdays: [1, 4],
              cycle_order: 1,
              nutrition_plan_id: defaultPlanId,
              is_active: 1,
              created_at: now,
              items: [
                { ...findEx('平板杠铃卧推'), target_sets: 4, target_rep_min: 6, target_rep_max: 8 },
                { ...findEx('上斜哑铃卧推'), target_sets: 4, target_rep_min: 8, target_rep_max: 12 },
                { ...findEx('哑铃侧平举'), target_sets: 4, target_rep_min: 12, target_rep_max: 15 },
                { ...findEx('绳索三头下压'), target_sets: 3, target_rep_min: 10, target_rep_max: 15 }
              ]
            },
            {
              name: '拉日 Pull（背 / 后束 / 二头）',
              schedule_mode: 0,
              weekdays: [2, 5],
              cycle_order: 2,
              nutrition_plan_id: defaultPlanId,
              is_active: 1,
              created_at: now,
              items: [
                { ...findEx('引体向上'), target_sets: 4, target_rep_min: 6, target_rep_max: 10 },
                { ...findEx('高位下拉'), target_sets: 4, target_rep_min: 10, target_rep_max: 12 },
                { ...findEx('坐姿窄距划船'), target_sets: 4, target_rep_min: 10, target_rep_max: 12 },
                { ...findEx('绳索面拉'), target_sets: 3, target_rep_min: 15, target_rep_max: 20 },
                { ...findEx('杠铃弯举'), target_sets: 3, target_rep_min: 10, target_rep_max: 12 }
              ]
            },
            {
              name: '腿日 Legs（下肢 / 核心 · 高碳联动）',
              schedule_mode: 0,
              weekdays: [3, 6],
              cycle_order: 3,
              nutrition_plan_id: highCarbPlanId,
              is_active: 1,
              created_at: now,
              items: [
                { ...findEx('杠铃深蹲'), target_sets: 4, target_rep_min: 6, target_rep_max: 8 },
                { ...findEx('罗马尼亚硬拉'), target_sets: 4, target_rep_min: 8, target_rep_max: 10 },
                { ...findEx('倒蹬腿举'), target_sets: 3, target_rep_min: 10, target_rep_max: 12 },
                { ...findEx('坐姿腿屈伸'), target_sets: 3, target_rep_min: 12, target_rep_max: 15 },
                { ...findEx('悬垂举腿'), target_sets: 3, target_rep_min: 12, target_rep_max: 15 }
              ]
            }
          ]);

          // Seed today's summary ready for instant display
          const today = getDateKey();
          const defPlan = SEED_NUTRITION_PLANS[0];
          await db.dailySummary.put({
            date_key: today,
            nutrition_plan_id: defaultPlanId,
            nutrition_plan_name: defPlan.name,
            target_kcal: defPlan.target_kcal,
            target_carb_g: defPlan.target_carb_g,
            target_protein_g: defPlan.target_protein_g,
            target_fat_g: defPlan.target_fat_g,
            intake_kcal: 0,
            intake_carb_g: 0,
            intake_protein_g: 0,
            intake_fat_g: 0,
            water_ml: 0,
            target_water_ml: DEFAULT_USER_PROFILE.targetWaterMl,
            workout_count: 0,
            workout_volume_kg: 0,
            workout_duration_s: 0,
            supplements_done: [],
            updated_at: now
          });
        }
      );
    }
  })();
  return initPromise;
}

/** Ensure a daily_summary row exists for dateKey, auto-linking scheduled nutrition plan (e.g. carb cycling) */
export async function getOrCreateDailySummary(dateKey: string): Promise<DailySummary> {
  const existing = await db.dailySummary.get(dateKey);
  if (existing) return existing;

  const profile = (await db.userProfile.get(1)) ?? DEFAULT_USER_PROFILE;
  const weekday = getWeekdayIso(dateKey);

  // Auto-resolve nutrition plan linked to today's scheduled workout plan
  const activeWorkoutPlans = await db.workoutPlans.where('is_active').equals(1).toArray();
  const todayWorkout = activeWorkoutPlans.find(
    (p) => p.schedule_mode === 0 && p.weekdays.includes(weekday)
  );

  let chosenPlan: NutritionPlan | undefined;
  if (todayWorkout?.nutrition_plan_id) {
    chosenPlan = await db.nutritionPlans.get(todayWorkout.nutrition_plan_id);
  }
  if (!chosenPlan) {
    // If rest day and user has a low-carb plan, fall back to default plan cleanly
    const defaults = await db.nutritionPlans.where('is_default').equals(1).toArray();
    chosenPlan = defaults[0] ?? (await db.nutritionPlans.toCollection().first());
  }

  const summary: DailySummary = {
    date_key: dateKey,
    nutrition_plan_id: chosenPlan?.id,
    nutrition_plan_name: chosenPlan?.name ?? '标准目标',
    target_kcal: chosenPlan?.target_kcal ?? 2000,
    target_carb_g: chosenPlan?.target_carb_g ?? 200,
    target_protein_g: chosenPlan?.target_protein_g ?? 150,
    target_fat_g: chosenPlan?.target_fat_g ?? 60,
    intake_kcal: 0,
    intake_carb_g: 0,
    intake_protein_g: 0,
    intake_fat_g: 0,
    water_ml: 0,
    target_water_ml: profile.targetWaterMl,
    workout_count: 0,
    workout_volume_kg: 0,
    workout_duration_s: 0,
    supplements_done: [],
    updated_at: Date.now()
  };

  await db.dailySummary.put(summary);
  return summary;
}

/** Recompute daily diet totals transactionally so summary never drifts */
export async function syncDailyDietTotals(dateKey: string): Promise<void> {
  await db.transaction('rw', [db.dietLogs, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans], async () => {
    const summary = await getOrCreateDailySummary(dateKey);
    const logs = await db.dietLogs.where('date_key').equals(dateKey).toArray();
    const totals = logs.reduce(
      (acc, l) => {
        acc.kcal += l.kcal;
        acc.carb += l.carb_g;
        acc.protein += l.protein_g;
        acc.fat += l.fat_g;
        return acc;
      },
      { kcal: 0, carb: 0, protein: 0, fat: 0 }
    );
    await db.dailySummary.update(dateKey, {
      intake_kcal: Math.round(totals.kcal),
      intake_carb_g: Number(totals.carb.toFixed(1)),
      intake_protein_g: Number(totals.protein.toFixed(1)),
      intake_fat_g: Number(totals.fat.toFixed(1)),
      updated_at: Date.now()
    });
    void summary;
  });
}

export async function addDietEntry(
  entry: Omit<DietLog, 'id' | 'created_at'>
): Promise<number> {
  const now = Date.now();
  let newId = 0;
  await db.transaction(
    'rw',
    [db.dietLogs, db.foods, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans],
    async () => {
      newId = (await db.dietLogs.add({ ...entry, created_at: now })) as number;
      if (entry.food_id) {
        const food = await db.foods.get(entry.food_id);
        if (food) {
          await db.foods.update(entry.food_id, {
            use_count: food.use_count + 1,
            last_used_at: now
          });
        }
      }
      await syncDailyDietTotals(entry.date_key);
    }
  );
  return newId;
}

export async function deleteDietEntry(id: number, dateKey: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.dietLogs, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans],
    async () => {
      await db.dietLogs.delete(id);
      await syncDailyDietTotals(dateKey);
    }
  );
}

/** One-click copy yesterday's exact same meal */
export async function copyYesterdayMeal(targetDateKey: string, mealType: MealType): Promise<number> {
  const yesterday = shiftDateKey(targetDateKey, -1);
  const prevLogs = await db.dietLogs
    .where('[date_key+meal_type]')
    .equals([yesterday, mealType])
    .toArray();
  if (prevLogs.length === 0) return 0;

  const now = Date.now();
  await db.transaction(
    'rw',
    [db.dietLogs, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans],
    async () => {
      await db.dietLogs.bulkAdd(
        prevLogs.map((l) => ({
          date_key: targetDateKey,
          meal_type: mealType,
          food_id: l.food_id,
          food_name: l.food_name,
          grams: l.grams,
          unit_name: l.unit_name,
          unit_qty: l.unit_qty,
          kcal: l.kcal,
          carb_g: l.carb_g,
          protein_g: l.protein_g,
          fat_g: l.fat_g,
          created_at: now
        }))
      );
      await syncDailyDietTotals(targetDateKey);
    }
  );
  return prevLogs.length;
}

export async function addWater(dateKey: string, deltaMl: number): Promise<void> {
  const summary = await getOrCreateDailySummary(dateKey);
  const next = Math.max(0, summary.water_ml + deltaMl);
  await db.dailySummary.update(dateKey, {
    water_ml: next,
    updated_at: Date.now()
  });
}

export async function logBodyMetric(
  input: Omit<BodyMetricLog, 'id' | 'measured_at' | 'bmi'>
): Promise<void> {
  const profile = (await db.userProfile.get(1)) ?? DEFAULT_USER_PROFILE;
  const bmi = input.weight_kg ? calcBmi(input.weight_kg, profile.heightCm) : undefined;
  const now = Date.now();

  await db.transaction(
    'rw',
    [db.bodyMetrics, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans],
    async () => {
      await db.bodyMetrics.add({
        ...input,
        bmi,
        measured_at: now
      });
      await getOrCreateDailySummary(input.date_key);
      if (input.weight_kg) {
        await db.dailySummary.update(input.date_key, {
          weight_kg: input.weight_kg,
          bmi,
          updated_at: now
        });
      }
    }
  );
}

/** Sync workout session totals into daily_summary */
export async function syncDailyWorkoutTotals(dateKey: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.workoutSessions, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans],
    async () => {
      await getOrCreateDailySummary(dateKey);
      const completed = await db.workoutSessions
        .where('[date_key+status]')
        .equals([dateKey, 1])
        .toArray();
      const totalVol = completed.reduce((s, x) => s + x.total_volume_kg, 0);
      const totalDur = completed.reduce((s, x) => s + x.duration_s, 0);
      await db.dailySummary.update(dateKey, {
        workout_count: completed.length,
        workout_volume_kg: Math.round(totalVol),
        workout_duration_s: totalDur,
        updated_at: Date.now()
      });
    }
  );
}

/** Fast lookup for last completed sets of an exercise (uses composite index) */
export async function getLastExercisePerformance(exerciseId: number): Promise<WorkoutSetLog[]> {
  const recent = await db.workoutSets
    .where('[exercise_id+is_completed+created_at]')
    .between([exerciseId, 1, Dexie.minKey], [exerciseId, 1, Dexie.maxKey])
    .reverse()
    .limit(12)
    .toArray();
  if (recent.length === 0) return [];
  const lastSessionId = recent[0].session_id;
  return recent
    .filter((s) => s.session_id === lastSessionId)
    .sort((a, b) => a.set_index - b.set_index);
}

/** Fast lookup for exercise best historical 1RM */
export async function getExerciseBest1RM(exerciseId: number, excludeSessionId?: number): Promise<number> {
  const topSets = await db.workoutSets
    .where('[exercise_id+is_completed+est_1rm_kg]')
    .between([exerciseId, 1, Dexie.minKey], [exerciseId, 1, Dexie.maxKey])
    .reverse()
    .limit(10)
    .toArray();
  const filtered = excludeSessionId
    ? topSets.filter((s) => s.session_id !== excludeSessionId)
    : topSets;
  return filtered[0]?.est_1rm_kg ?? 0;
}

/** Export entire local database as a single portable JSON backup */
export async function exportFullBackupJson(): Promise<string> {
  const payload = {
    app: 'FIGLOG',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      userProfile: await db.userProfile.toArray(),
      dailySummary: await db.dailySummary.toArray(),
      nutritionPlans: await db.nutritionPlans.toArray(),
      exercises: await db.exercises.toArray(),
      workoutPlans: await db.workoutPlans.toArray(),
      workoutSessions: await db.workoutSessions.toArray(),
      workoutSets: await db.workoutSets.toArray(),
      foods: await db.foods.toArray(),
      mealTemplates: await db.mealTemplates.toArray(),
      dietLogs: await db.dietLogs.toArray(),
      bodyMetrics: await db.bodyMetrics.toArray(),
      bodyPhotos: await db.bodyPhotos.toArray()
    }
  };
  return JSON.stringify(payload, null, 2);
}

export async function importFullBackupJson(rawJson: string): Promise<void> {
  const parsed = JSON.parse(rawJson);
  if (!parsed?.data || (parsed.app !== 'FIGLOG' && parsed.app !== 'FitLog')) {
    throw new Error('无效的 FIGLOG 备份文件');
  }
  const d = parsed.data;
  await db.transaction(
    'rw',
    [
      db.userProfile,
      db.dailySummary,
      db.nutritionPlans,
      db.exercises,
      db.workoutPlans,
      db.workoutSessions,
      db.workoutSets,
      db.foods,
      db.mealTemplates,
      db.dietLogs,
      db.bodyMetrics,
      db.bodyPhotos
    ],
    async () => {
      await Promise.all([
        db.userProfile.clear(),
        db.dailySummary.clear(),
        db.nutritionPlans.clear(),
        db.exercises.clear(),
        db.workoutPlans.clear(),
        db.workoutSessions.clear(),
        db.workoutSets.clear(),
        db.foods.clear(),
        db.mealTemplates.clear(),
        db.dietLogs.clear(),
        db.bodyMetrics.clear(),
        db.bodyPhotos.clear()
      ]);
      if (d.userProfile?.length) await db.userProfile.bulkPut(d.userProfile);
      if (d.dailySummary?.length) await db.dailySummary.bulkPut(d.dailySummary);
      if (d.nutritionPlans?.length) await db.nutritionPlans.bulkPut(d.nutritionPlans);
      if (d.exercises?.length) await db.exercises.bulkPut(d.exercises);
      if (d.workoutPlans?.length) await db.workoutPlans.bulkPut(d.workoutPlans);
      if (d.workoutSessions?.length) await db.workoutSessions.bulkPut(d.workoutSessions);
      if (d.workoutSets?.length) await db.workoutSets.bulkPut(d.workoutSets);
      if (d.foods?.length) await db.foods.bulkPut(d.foods);
      if (d.mealTemplates?.length) await db.mealTemplates.bulkPut(d.mealTemplates);
      if (d.dietLogs?.length) await db.dietLogs.bulkPut(d.dietLogs);
      if (d.bodyMetrics?.length) await db.bodyMetrics.bulkPut(d.bodyMetrics);
      if (d.bodyPhotos?.length) await db.bodyPhotos.bulkPut(d.bodyPhotos);
    }
  );
}
