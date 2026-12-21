export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'cardio';

export type EquipmentType =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'cardio';

export type FoodCategory =
  | 'protein'
  | 'carb'
  | 'fat'
  | 'veg'
  | 'fruit'
  | 'dairy'
  | 'drink'
  | 'meal'
  | 'snack';

export type MealType = 0 | 1 | 2 | 3 | 4 | 5;
// 0早餐 1午餐 2晚餐 3加餐 4练前 5练后

export type SetType = 0 | 1 | 2 | 3;
// 0正式组 1热身(W) 2递减(D) 3力竭(F)

export type NutritionDayType = 0 | 1 | 2 | 3;
// 0常规 1高碳 2中碳 3低碳

export type BmiStandard = 'cn' | 'who';
export type GoalMode = 'cut' | 'maintain' | 'bulk';

export interface UserProfile {
  id: number; // fixed 1
  nickname: string;
  gender: 'male' | 'female';
  birthYear: number;
  heightCm: number;
  activityLevel: number; // 1.2 ~ 1.9
  goalMode: GoalMode;
  targetWeightKg: number;
  targetWaterMl: number;
  bmiStandard: BmiStandard;
  weightUnit: 'kg' | 'lb';
  theme: 'system' | 'light' | 'dark';
  // Optional feature toggles to keep UI minimal & clutter-free
  enableSupplements: boolean;
  enableFasting: boolean;
  enableRecovery: boolean;
  supplementsList: string[]; // e.g. ['肌酸 5g', '维生素D3', '鱼油']
  fastingGoalHours: number; // e.g. 16
  fastingStartedAt: number | null; // active fast timestamp
}

export interface DailySummary {
  date_key: string; // YYYY-MM-DD (PK)
  nutrition_plan_id?: number;
  nutrition_plan_name?: string;
  target_kcal: number;
  target_carb_g: number;
  target_protein_g: number;
  target_fat_g: number;
  intake_kcal: number;
  intake_carb_g: number;
  intake_protein_g: number;
  intake_fat_g: number;
  water_ml: number;
  target_water_ml: number;
  workout_count: number;
  workout_volume_kg: number;
  workout_duration_s: number;
  weight_kg?: number;
  bmi?: number;
  sleep_minutes?: number;
  energy_score?: number; // 1~5
  soreness_score?: number; // 1~5
  supplements_done?: string[];
  updated_at: number;
}

export interface NutritionPlan {
  id?: number;
  name: string;
  day_type: NutritionDayType;
  target_kcal: number;
  target_carb_g: number;
  target_protein_g: number;
  target_fat_g: number;
  is_default: number; // 0 or 1
  created_at: number;
}

export interface ExerciseItem {
  id?: number;
  name: string;
  pinyin_full: string;
  pinyin_abbr: string;
  muscle_group: MuscleGroup;
  equipment: EquipmentType;
  record_mode: 0 | 1 | 2 | 3; // 0重量×次数 1仅次数 2时长×距离 3仅时长
  default_rest_s: number;
  personal_note: string;
  is_custom: number;
  is_archived: number;
  use_count: number;
}

export interface WorkoutPlanItemDraft {
  exercise_id: number;
  exercise_name: string;
  muscle_group: MuscleGroup;
  record_mode: 0 | 1 | 2 | 3;
  target_sets: number;
  target_rep_min: number;
  target_rep_max: number;
  rest_seconds: number;
  superset_group_id?: number;
}

export interface WorkoutPlan {
  id?: number;
  name: string;
  schedule_mode: 0 | 1; // 0固定周几 1弹性循环
  weekdays: number[]; // 1=Mon ... 7=Sun
  cycle_order: number;
  nutrition_plan_id?: number;
  items: WorkoutPlanItemDraft[];
  is_active: number;
  created_at: number;
}

export interface WorkoutSession {
  id?: number;
  date_key: string;
  plan_id?: number;
  title: string;
  status: 0 | 1; // 0进行中 1已完成
  started_at: number;
  finished_at?: number;
  duration_s: number;
  total_volume_kg: number;
  total_sets: number;
  session_rpe?: number;
  note: string;
}

export interface WorkoutSetLog {
  id?: number;
  session_id: number;
  date_key: string;
  exercise_id: number;
  exercise_name: string;
  exercise_order: number;
  set_index: number;
  set_type: SetType;
  weight_kg: number;
  reps: number;
  duration_s: number;
  distance_m: number;
  rpe?: number;
  est_1rm_kg: number;
  is_pr: number; // 0 or 1
  is_completed: number; // 0 or 1
  created_at: number;
}

export interface FoodItem {
  id?: number;
  name: string;
  brand: string;
  pinyin_full: string;
  pinyin_abbr: string;
  category: FoodCategory;
  barcode: string;
  kcal_per_100g: number;
  carb_per_100g: number;
  protein_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g: number;
  default_unit_name: string;
  unit_grams: number;
  is_custom: number;
  is_favorite: number;
  use_count: number;
  last_used_at: number;
}

export interface MealTemplateItem {
  food_id?: number;
  food_name: string;
  grams: number;
  unit_name: string;
  unit_qty: number;
  kcal: number;
  carb_g: number;
  protein_g: number;
  fat_g: number;
}

export interface MealTemplate {
  id?: number;
  name: string;
  meal_type: MealType;
  items: MealTemplateItem[];
  total_kcal: number;
  use_count: number;
  created_at: number;
}

export interface DietLog {
  id?: number;
  date_key: string;
  meal_type: MealType;
  food_id?: number;
  food_name: string;
  grams: number;
  unit_name: string;
  unit_qty: number;
  kcal: number;
  carb_g: number;
  protein_g: number;
  fat_g: number;
  note?: string;
  created_at: number;
}

export interface BodyMetricLog {
  id?: number;
  date_key: string;
  measured_at: number;
  is_fasting: number; // 1空腹 0非空腹
  weight_kg?: number;
  bmi?: number;
  body_fat_pct?: number;
  waist_cm?: number;
  hip_cm?: number;
  chest_cm?: number;
  arm_cm?: number;
  thigh_cm?: number;
  neck_cm?: number;
  note?: string;
}

export interface BodyPhotoLog {
  id?: number;
  date_key: string;
  angle: 'front' | 'side' | 'back';
  data_url: string; // compressed local jpeg data url
  weight_kg?: number;
  created_at: number;
}
