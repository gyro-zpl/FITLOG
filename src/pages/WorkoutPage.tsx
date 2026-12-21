import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  Clock,
  Dumbbell,
  History,
  Play,
  Plus,
  Search,
  Trash2,
  Trophy,
  X,
  CalendarDays,
  BookOpen,
  Edit3,
  Minus
} from 'lucide-react';
import {
  db,
  getExerciseBest1RM,
  getLastExercisePerformance,
  syncDailyWorkoutTotals
} from '../db/database';
import type {
  ExerciseItem,
  MuscleGroup,
  SetType,
  WorkoutPlan,
  WorkoutPlanItemDraft,
  WorkoutSetLog
} from '../db/types';
import {
  calcEst1RM,
  formatDisplayDate,
  formatDuration,
  formatTimeHM,
  getDateKey,
  getWeekdayIso,
  MUSCLE_LABELS,
  WEEKDAY_SHORT
} from '../utils/health';
import { CalendarBar } from '../components/CalendarBar';
import { NumberInput } from '../components/NumberInput';
import type { LiveClockState } from '../hooks/useLiveClock';

interface ActiveExerciseBlock {
  exercise_id: number;
  exercise_name: string;
  muscle_group: MuscleGroup;
  record_mode: 0 | 1 | 2 | 3;
  rest_seconds: number;
  personal_note: string;
  prevSummary: string;
  best1RM: number;
  sets: {
    localId: string;
    set_type: SetType;
    weight_kg: number;
    reps: number;
    duration_s: number;
    distance_m: number;
    is_completed: boolean;
    is_pr: boolean;
  }[];
}

const SET_TYPE_META: Record<SetType, { short: string; cls: string }> = {
  0: { short: '正式', cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
  1: { short: 'W', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400' },
  2: { short: 'D', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  3: { short: 'F', cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400' }
};

function playSoftBeep() {
  try {
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // ignore audio block
  }
}

interface WorkoutPageProps {
  dateKey: string;
  onChangeDate: (next: string) => void;
  clock: LiveClockState;
  pendingStartPlan: WorkoutPlan | null | 'free';
  onConsumePendingStart: () => void;
}

export const WorkoutPage: React.FC<WorkoutPageProps> = ({
  dateKey,
  onChangeDate,
  clock,
  pendingStartPlan,
  onConsumePendingStart
}) => {
  const [subTab, setSubTab] = useState<'schedule' | 'history' | 'library'>('schedule');

  // Active workout runner state
  const [isRunning, setIsRunning] = useState(false);
  const [activeTitle, setActiveTitle] = useState('自由训练');
  const [activePlanId, setActivePlanId] = useState<number | undefined>();
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [blocks, setBlocks] = useState<ActiveExerciseBlock[]>([]);
  const [sessionNote, setSessionNote] = useState('');

  // Rest countdown timer
  const [restLeft, setRestLeft] = useState<number>(0);

  // Pickers & Modals
  const [showExercisePicker, setShowExercisePicker] = useState<'runner' | 'plan' | null>(null);
  const [exSearch, setExSearch] = useState('');
  const [exMuscleFilter, setExMuscleFilter] = useState<MuscleGroup | 'all'>('all');

  // Plan editor state
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);

  // Custom exercise modal
  const [showNewEx, setShowNewEx] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState<MuscleGroup>('chest');
  const [newExRest, setNewExRest] = useState(90);

  const plans = useLiveQuery(() => db.workoutPlans.orderBy('cycle_order').toArray(), []);
  const nutritionPlans = useLiveQuery(() => db.nutritionPlans.toArray(), []);
  const exercises = useLiveQuery(() => db.exercises.orderBy('use_count').reverse().toArray(), []);
  const sessions = useLiveQuery(
    () => db.workoutSessions.orderBy('started_at').reverse().limit(40).toArray(),
    []
  );
  const allRecentSets = useLiveQuery(
    () => db.workoutSets.orderBy('created_at').reverse().limit(250).toArray(),
    []
  );

  // Workout elapsed clock
  useEffect(() => {
    if (!isRunning) return;
    const t = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, [isRunning, startedAt]);

  // Rest timer countdown
  useEffect(() => {
    if (restLeft <= 0) return;
    const t = setInterval(() => {
      setRestLeft((prev) => {
        if (prev <= 1) {
          playSoftBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [restLeft]);

  const buildExerciseBlock = async (item: {
    exercise_id: number;
    exercise_name: string;
    muscle_group: MuscleGroup;
    record_mode: 0 | 1 | 2 | 3;
    rest_seconds: number;
    target_sets?: number;
    target_rep_min?: number;
  }): Promise<ActiveExerciseBlock> => {
    const [prevSets, best1RM, exRow] = await Promise.all([
      getLastExercisePerformance(item.exercise_id),
      getExerciseBest1RM(item.exercise_id),
      db.exercises.get(item.exercise_id)
    ]);

    const count = Math.max(item.target_sets ?? 3, prevSets.length > 0 ? prevSets.length : 3);
    const sets = Array.from({ length: count }).map((_, idx) => {
      const prev = prevSets[idx] ?? prevSets[prevSets.length - 1];
      return {
        localId: `${item.exercise_id}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        set_type: (prev?.set_type ?? 0) as SetType,
        weight_kg: prev?.weight_kg ?? 0,
        reps: prev?.reps ?? item.target_rep_min ?? 10,
        duration_s: prev?.duration_s ?? (item.record_mode >= 2 ? 1200 : 0),
        distance_m: prev?.distance_m ?? 0,
        is_completed: false,
        is_pr: false
      };
    });

    const prevSummary =
      prevSets.length > 0
        ? `上次: ${prevSets
            .slice(0, 3)
            .map((s) => (item.record_mode === 0 ? `${s.weight_kg}×${s.reps}` : `${s.reps}次`))
            .join(', ')}`
        : '首次记录该动作';

    return {
      exercise_id: item.exercise_id,
      exercise_name: item.exercise_name,
      muscle_group: item.muscle_group,
      record_mode: item.record_mode,
      rest_seconds: item.rest_seconds || exRow?.default_rest_s || 90,
      personal_note: exRow?.personal_note ?? '',
      prevSummary,
      best1RM,
      sets
    };
  };

  const startSession = async (plan?: WorkoutPlan) => {
    setActiveTitle(plan ? plan.name : '自由训练');
    setActivePlanId(plan?.id);
    setStartedAt(Date.now());
    setElapsedSec(0);
    setSessionNote('');
    setRestLeft(0);

    if (plan && plan.items.length > 0) {
      const built = await Promise.all(plan.items.map((it) => buildExerciseBlock(it)));
      setBlocks(built);
    } else {
      setBlocks([]);
    }
    setIsRunning(true);
  };

  useEffect(() => {
    if (!pendingStartPlan) return;
    if (pendingStartPlan === 'free') {
      void startSession(undefined);
    } else {
      void startSession(pendingStartPlan);
    }
    onConsumePendingStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingStartPlan]);

  const liveStats = useMemo(() => {
    let volume = 0;
    let completedSets = 0;
    for (const b of blocks) {
      for (const s of b.sets) {
        if (s.is_completed) {
          completedSets += 1;
          if (b.record_mode === 0) volume += s.weight_kg * s.reps;
        }
      }
    }
    return { volume: Math.round(volume), completedSets };
  }, [blocks]);

  const handleToggleSetDone = (blockIdx: number, setIdx: number) => {
    setBlocks((prev) =>
      prev.map((b, bi) => {
        if (bi !== blockIdx) return b;
        return {
          ...b,
          sets: b.sets.map((s, si) => {
            if (si !== setIdx) return s;
            const nextDone = !s.is_completed;
            const est = b.record_mode === 0 ? calcEst1RM(s.weight_kg, s.reps) : 0;
            const isPr = nextDone && est > 0 && b.best1RM > 0 && est > b.best1RM;
            if (nextDone && b.rest_seconds > 0) {
              setRestLeft(b.rest_seconds);
            }
            return { ...s, is_completed: nextDone, is_pr: isPr };
          })
        };
      })
    );
  };

  const handleFinishSession = async () => {
    const now = Date.now();
    const targetDate = dateKey || getDateKey();
    const duration_s = Math.max(60, Math.floor((now - startedAt) / 1000));

    await db.transaction(
      'rw',
      [db.workoutSessions, db.workoutSets, db.exercises, db.dailySummary, db.userProfile, db.workoutPlans, db.nutritionPlans],
      async () => {
        const sessionId = (await db.workoutSessions.add({
          date_key: targetDate,
          plan_id: activePlanId,
          title: activeTitle,
          status: 1,
          started_at: startedAt,
          finished_at: now,
          duration_s,
          total_volume_kg: liveStats.volume,
          total_sets: liveStats.completedSets,
          note: sessionNote
        })) as number;

        const rowsToInsert: Omit<WorkoutSetLog, 'id'>[] = [];
        for (let bi = 0; bi < blocks.length; bi++) {
          const b = blocks[bi];
          const ex = await db.exercises.get(b.exercise_id);
          if (ex) {
            await db.exercises.update(b.exercise_id, {
              use_count: ex.use_count + 1,
              personal_note: b.personal_note
            });
          }
          b.sets.forEach((s, si) => {
            if (!s.is_completed) return;
            rowsToInsert.push({
              session_id: sessionId,
              date_key: targetDate,
              exercise_id: b.exercise_id,
              exercise_name: b.exercise_name,
              exercise_order: bi,
              set_index: si + 1,
              set_type: s.set_type,
              weight_kg: s.weight_kg,
              reps: s.reps,
              duration_s: s.duration_s,
              distance_m: s.distance_m,
              est_1rm_kg: b.record_mode === 0 ? calcEst1RM(s.weight_kg, s.reps) : 0,
              is_pr: s.is_pr ? 1 : 0,
              is_completed: 1,
              created_at: now
            });
          });
        }
        if (rowsToInsert.length > 0) {
          await db.workoutSets.bulkAdd(rowsToInsert);
        }
        await syncDailyWorkoutTotals(targetDate);
      }
    );

    setIsRunning(false);
    setRestLeft(0);
    setSubTab('history');
  };

  const filteredExercises = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    return (exercises ?? []).filter((e) => {
      if (e.is_archived) return false;
      if (exMuscleFilter !== 'all' && e.muscle_group !== exMuscleFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.pinyin_abbr.includes(q) ||
        e.pinyin_full.includes(q)
      );
    });
  }, [exercises, exSearch, exMuscleFilter]);

  const handlePickExercise = async (ex: ExerciseItem) => {
    if (!ex.id) return;
    if (showExercisePicker === 'runner') {
      const block = await buildExerciseBlock({
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscle_group,
        record_mode: ex.record_mode,
        rest_seconds: ex.default_rest_s,
        target_sets: 3
      });
      setBlocks((prev) => [...prev, block]);
    } else if (showExercisePicker === 'plan' && editingPlan) {
      const draft: WorkoutPlanItemDraft = {
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscle_group,
        record_mode: ex.record_mode,
        target_sets: 4,
        target_rep_min: 8,
        target_rep_max: 12,
        rest_seconds: ex.default_rest_s
      };
      setEditingPlan({ ...editingPlan, items: [...editingPlan.items, draft] });
    }
    setShowExercisePicker(null);
    setExSearch('');
  };

  const handleSavePlan = async () => {
    if (!editingPlan || !editingPlan.name.trim()) return;
    if (editingPlan.id) {
      await db.workoutPlans.put(editingPlan);
    } else {
      await db.workoutPlans.add({ ...editingPlan, created_at: Date.now() });
    }
    setEditingPlan(null);
  };

  const handleAddCustomExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    await db.exercises.add({
      name: newExName.trim(),
      pinyin_full: newExName.trim().toLowerCase(),
      pinyin_abbr: newExName.trim().toLowerCase(),
      muscle_group: newExMuscle,
      equipment: 'barbell',
      record_mode: newExMuscle === 'cardio' ? 2 : 0,
      default_rest_s: newExRest,
      personal_note: '',
      is_custom: 1,
      is_archived: 0,
      use_count: 1
    });
    setNewExName('');
    setShowNewEx(false);
  };

  // ==================== FULLSCREEN ACTIVE WORKOUT RUNNER ====================
  if (isRunning) {
    return (
      <div className="space-y-4 pb-28">
        {/* Top live bar */}
        <div className="sticky top-0 z-20 -mx-4 px-4 py-3 bg-slate-50/90 dark:bg-[#090d16]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <input
                value={activeTitle}
                onChange={(e) => setActiveTitle(e.target.value)}
                className="bg-transparent text-base font-bold text-slate-900 dark:text-white outline-none w-full"
              />
              <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums mt-0.5">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  {formatDuration(elapsedSec)}
                </span>
                <span>{liveStats.completedSets} 组</span>
                <span>{liveStats.volume} kg 容量</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  if (confirm('确定放弃本次未保存的训练记录？')) {
                    setIsRunning(false);
                    setRestLeft(0);
                  }
                }}
                className="p-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-500"
                aria-label="取消训练"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                onClick={() => void handleFinishSession()}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold active:scale-95 transition"
              >
                完成并保存
              </button>
            </div>
          </div>

          {/* Floating Rest Countdown Bar */}
          {restLeft > 0 && (
            <div className="mt-2.5 px-3.5 py-2 rounded-2xl bg-slate-900 dark:bg-emerald-500/15 text-white dark:text-emerald-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400 animate-pulse" />
                <span className="text-xs font-medium">组间休息</span>
                <span className="text-sm font-bold tabular-nums">{formatDuration(restLeft)}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  onClick={() => setRestLeft((r) => Math.max(0, r - 15))}
                  className="px-2 py-0.5 rounded-lg bg-white/10"
                >
                  -15s
                </button>
                <button
                  onClick={() => setRestLeft((r) => r + 15)}
                  className="px-2 py-0.5 rounded-lg bg-white/10"
                >
                  +15s
                </button>
                <button
                  onClick={() => setRestLeft(0)}
                  className="px-2 py-0.5 rounded-lg bg-emerald-500 text-white font-medium"
                >
                  跳过
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Exercise Blocks */}
        {blocks.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-400">
            点击下方「添加动作」开始记录你的第一组训练
          </div>
        )}

        {blocks.map((block, bi) => (
          <section
            key={`${block.exercise_id}-${bi}`}
            className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 space-y-3 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {block.exercise_name}
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {MUSCLE_LABELS[block.muscle_group]}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {block.prevSummary}
                  {block.best1RM > 0 ? ` · 历史1RM ${block.best1RM}kg` : ''}
                </p>
              </div>
              <button
                onClick={() => setBlocks((prev) => prev.filter((_, idx) => idx !== bi))}
                className="p-1.5 text-slate-400 hover:text-rose-500"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <input
              value={block.personal_note}
              onChange={(e) => {
                const v = e.target.value;
                setBlocks((prev) =>
                  prev.map((x, idx) => (idx === bi ? { ...x, personal_note: v } : x))
                );
              }}
              placeholder="添加动作备忘（如座椅档位、握距，下次自动带出）"
              className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 outline-none"
            />

            {/* Sets Table Header */}
            <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-slate-400 px-1">
              <div className="col-span-2">组别</div>
              <div className="col-span-4 text-center">
                {block.record_mode === 2 ? '时长(分)' : '重量 (kg)'}
              </div>
              <div className="col-span-4 text-center">
                {block.record_mode === 2 ? '距离(km)' : '次数'}
              </div>
              <div className="col-span-2 text-right">完成</div>
            </div>

            {/* Sets Rows */}
            <div className="space-y-2">
              {block.sets.map((s, si) => {
                const meta = SET_TYPE_META[s.set_type];
                return (
                  <div
                    key={s.localId}
                    className={`grid grid-cols-12 gap-2 items-center px-1.5 py-1.5 rounded-2xl transition ${
                      s.is_completed
                        ? 'bg-emerald-500/8 dark:bg-emerald-500/10'
                        : 'bg-slate-50/70 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="col-span-2 flex items-center gap-1">
                      <button
                        onClick={() =>
                          setBlocks((prev) =>
                            prev.map((x, idx) =>
                              idx !== bi
                                ? x
                                : {
                                    ...x,
                                    sets: x.sets.map((st, sIdx) =>
                                      sIdx !== si
                                        ? st
                                        : { ...st, set_type: (((st.set_type + 1) % 4) as SetType) }
                                    )
                                  }
                            )
                          )
                        }
                        className={`px-1.5 py-1 rounded-lg text-[11px] font-semibold ${meta.cls}`}
                        title="点击切换组类型"
                      >
                        {s.set_type === 0 ? si + 1 : meta.short}
                      </button>
                      {s.is_pr && <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                    </div>

                    <div className="col-span-4">
                      <NumberInput
                        allowDecimal
                        min={0}
                        emptyFallback={0}
                        value={block.record_mode === 2 ? Math.round(s.duration_s / 60) : s.weight_kg}
                        onChange={(val) => {
                          setBlocks((prev) =>
                            prev.map((x, idx) =>
                              idx !== bi
                                ? x
                                : {
                                    ...x,
                                    sets: x.sets.map((st, sIdx) =>
                                      sIdx !== si
                                        ? st
                                        : block.record_mode === 2
                                        ? { ...st, duration_s: val * 60 }
                                        : { ...st, weight_kg: val }
                                    )
                                  }
                            )
                          );
                        }}
                        className="w-full py-1.5 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-sm font-semibold tabular-nums outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="col-span-4">
                      <NumberInput
                        allowDecimal={block.record_mode === 2}
                        min={0}
                        emptyFallback={0}
                        value={block.record_mode === 2 ? Number((s.distance_m / 1000).toFixed(2)) : s.reps}
                        onChange={(val) => {
                          setBlocks((prev) =>
                            prev.map((x, idx) =>
                              idx !== bi
                                ? x
                                : {
                                    ...x,
                                    sets: x.sets.map((st, sIdx) =>
                                      sIdx !== si
                                        ? st
                                        : block.record_mode === 2
                                        ? { ...st, distance_m: val * 1000 }
                                        : { ...st, reps: Math.round(val) }
                                    )
                                  }
                            )
                          );
                        }}
                        className="w-full py-1.5 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-sm font-semibold tabular-nums outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="col-span-2 flex justify-end">
                      <button
                        onClick={() => handleToggleSetDone(bi, si)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center active:scale-90 transition ${
                          s.is_completed
                            ? 'bg-emerald-500 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() =>
                  setBlocks((prev) =>
                    prev.map((x, idx) => {
                      if (idx !== bi) return x;
                      const last = x.sets[x.sets.length - 1];
                      return {
                        ...x,
                        sets: [
                          ...x.sets,
                          {
                            localId: `${x.exercise_id}-${Date.now()}`,
                            set_type: 0,
                            weight_kg: last?.weight_kg ?? 0,
                            reps: last?.reps ?? 10,
                            duration_s: last?.duration_s ?? 0,
                            distance_m: last?.distance_m ?? 0,
                            is_completed: false,
                            is_pr: false
                          }
                        ]
                      };
                    })
                  )
                }
                className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 px-2 py-1"
              >
                <Plus className="w-3.5 h-3.5" /> 加一组
              </button>

              {block.sets.length > 1 && (
                <button
                  onClick={() =>
                    setBlocks((prev) =>
                      prev.map((x, idx) =>
                        idx !== bi ? x : { ...x, sets: x.sets.slice(0, -1) }
                      )
                    )
                  }
                  className="text-xs text-slate-400 px-2 py-1"
                >
                  减一组
                </button>
              )}
            </div>
          </section>
        ))}

        <button
          onClick={() => setShowExercisePicker('runner')}
          className="w-full py-3.5 rounded-2xl border border-dashed border-emerald-500/50 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-98 transition"
        >
          <Plus className="w-4 h-4" /> 添加动作
        </button>

        <textarea
          value={sessionNote}
          onChange={(e) => setSessionNote(e.target.value)}
          placeholder="本次训练总结（体感、状态、下次调整方向）..."
          rows={2}
          className="w-full rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800 p-3 text-xs outline-none"
        />

        {/* Exercise Picker Sheet */}
        {showExercisePicker && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
            <div className="w-full max-w-md max-h-[82vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-4 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold">选择动作</h3>
                <button onClick={() => setShowExercisePicker(null)} className="p-1.5 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="relative mb-2.5">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={exSearch}
                  onChange={(e) => setExSearch(e.target.value)}
                  placeholder="搜动作名或首字母（如 glsd 深蹲）"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2">
                {(['all', 'chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'] as const).map(
                  (m) => (
                    <button
                      key={m}
                      onClick={() => setExMuscleFilter(m)}
                      className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ${
                        exMuscleFilter === m
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {m === 'all' ? '全部' : MUSCLE_LABELS[m]}
                    </button>
                  )
                )}
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 mt-1">
                {filteredExercises.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => void handlePickExercise(ex)}
                    className="w-full py-3 flex items-center justify-between text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-white">{ex.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {MUSCLE_LABELS[ex.muscle_group]} · 默认间歇 {ex.default_rest_s}s
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-emerald-500" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== WORKOUT HUB (SCHEDULE / HISTORY / LIBRARY) ====================
  const selectedWeekday = getWeekdayIso(dateKey);
  const selectedDayPlan = (plans ?? []).find(
    (p) => p.is_active === 1 && p.schedule_mode === 0 && p.weekdays.includes(selectedWeekday)
  );
  const selectedDaySessions = (sessions ?? []).filter((s) => s.date_key === dateKey);

  return (
    <div className="space-y-4 pb-24">
      <CalendarBar
        dateKey={dateKey}
        onChange={onChangeDate}
        clock={clock}
        rightSlot={
          <button
            onClick={() => void startSession(undefined)}
            className="flex items-center gap-1 px-3 py-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold active:scale-95 transition"
          >
            <Play className="w-3 h-3 fill-current" />
            自由开练
          </button>
        }
      />

      {/* Selected Date Live Schedule Card */}
      <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-400">
            {formatDisplayDate(dateKey)} ({dateKey}) ·{' '}
            {selectedDaySessions.length > 0 ? `已完成 ${selectedDaySessions.length} 场` : '日程安排'}
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
            {selectedDaySessions.length > 0
              ? selectedDaySessions.map((s) => s.title).join(' · ')
              : selectedDayPlan
              ? selectedDayPlan.name
              : '休息 / 主动恢复日'}
          </div>
        </div>
        <button
          onClick={() => void startSession(selectedDayPlan)}
          className="px-3.5 py-2 rounded-2xl bg-emerald-500 text-white text-xs font-semibold shrink-0 active:scale-95 transition"
        >
          {selectedDayPlan ? '按计划开练' : '记一场训练'}
        </button>
      </section>

      {/* Segmented Control */}
      <div className="grid grid-cols-3 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900">
        {[
          { id: 'schedule', label: '训练日程', icon: CalendarDays },
          { id: 'history', label: '历史记录', icon: History },
          { id: 'library', label: '动作库', icon: BookOpen }
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as 'schedule' | 'history' | 'library')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* SubTab 1: Schedule Plans */}
      {subTab === 'schedule' && (
        <div className="space-y-3">
          {(plans ?? []).map((plan) => {
            const linkedNutrition = nutritionPlans?.find((n) => n.id === plan.nutrition_plan_id);
            return (
              <div
                key={plan.id}
                className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      {plan.schedule_mode === 0 ? (
                        plan.weekdays.map((w) => (
                          <span
                            key={w}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          >
                            周{WEEKDAY_SHORT[w]}
                          </span>
                        ))
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400">
                          弹性循环 Day {plan.cycle_order}
                        </span>
                      )}
                      {linkedNutrition && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                          联动: {linkedNutrition.name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setEditingPlan(JSON.parse(JSON.stringify(plan)) as WorkoutPlan)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
                      aria-label="编辑计划"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => void startSession(plan)}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold active:scale-95"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      开练
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  {plan.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between">
                      <span>{it.exercise_name}</span>
                      <span className="tabular-nums text-slate-400">
                        {it.target_sets}组 × {it.target_rep_min}-{it.target_rep_max}次
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <button
            onClick={() =>
              setEditingPlan({
                name: '新训练日程',
                schedule_mode: 0,
                weekdays: [1],
                cycle_order: (plans?.length ?? 0) + 1,
                items: [],
                is_active: 1,
                created_at: Date.now()
              })
            }
            className="w-full py-3.5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 text-sm font-medium flex items-center justify-center gap-1.5 active:scale-98"
          >
            <Plus className="w-4 h-4" /> 新建训练日程模板
          </button>
        </div>
      )}

      {/* SubTab 2: History */}
      {subTab === 'history' && (
        <div className="space-y-3">
          {!sessions || sessions.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800 p-10 text-center space-y-2">
              <Dumbbell className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-400">还没有训练记录，去完成你的第一场训练吧</p>
            </div>
          ) : (
            sessions.map((s) => {
              const sSets = (allRecentSets ?? []).filter((st) => st.session_id === s.id);
              const prCount = sSets.filter((st) => st.is_pr === 1).length;
              const groupedNames = Array.from(new Set(sSets.map((st) => st.exercise_name)));
              return (
                <div
                  key={s.id}
                  className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-400 tabular-nums">
                          {s.date_key} · {formatTimeHM(s.started_at)}
                          {s.finished_at ? `-${formatTimeHM(s.finished_at)}` : ''}
                        </span>
                        {prCount > 0 && (
                          <span className="flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            <Trophy className="w-3 h-3" /> {prCount} PR
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {s.title}
                      </h3>
                    </div>
                    <button
                      onClick={async () => {
                        if (!s.id || !confirm('删除这条训练记录？')) return;
                        await db.workoutSets.where('session_id').equals(s.id).delete();
                        await db.workoutSessions.delete(s.id);
                        await syncDailyWorkoutTotals(s.date_key);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-500 tabular-nums">
                    <span>容量 {Math.round(s.total_volume_kg)} kg</span>
                    <span>{s.total_sets} 组</span>
                    <span>时长 {formatDuration(s.duration_s)}</span>
                  </div>

                  {groupedNames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      {groupedNames.map((name) => (
                        <span
                          key={name}
                          className="text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SubTab 3: Exercise Library */}
      {subTab === 'library' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={exSearch}
                onChange={(e) => setExSearch(e.target.value)}
                placeholder="搜动作名 / 拼音首字母 (如 pbglwt)"
                className="w-full pl-9 pr-3 py-2 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 text-sm outline-none"
              />
            </div>
            <button
              onClick={() => setShowNewEx(true)}
              className="px-3 py-2 rounded-2xl bg-emerald-500 text-white text-xs font-semibold shrink-0"
            >
              + 自定义
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {(['all', 'chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'] as const).map(
              (m) => (
                <button
                  key={m}
                  onClick={() => setExMuscleFilter(m)}
                  className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ${
                    exMuscleFilter === m
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}
                >
                  {m === 'all' ? '全部' : MUSCLE_LABELS[m]}
                </button>
              )
            )}
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
            {filteredExercises.map((ex) => (
              <div key={ex.id} className="p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{ex.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {MUSCLE_LABELS[ex.muscle_group]} · 默认休息 {ex.default_rest_s}s
                    {ex.personal_note ? ` · ${ex.personal_note}` : ''}
                  </div>
                </div>
                <span className="text-[11px] tabular-nums text-slate-400">已练 {ex.use_count} 次</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Plan Editor Modal */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md max-h-[86vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-5 flex flex-col gap-3.5 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">编辑训练日程</h3>
              <button onClick={() => setEditingPlan(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              value={editingPlan.name}
              onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
              placeholder="计划名称（如 胸肩三头日）"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-medium outline-none"
            />

            <div>
              <label className="text-xs font-medium text-slate-500">排期方式（点选训练周几）</label>
              <div className="grid grid-cols-7 gap-1.5 mt-2">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                  const selected = editingPlan.weekdays.includes(d);
                  return (
                    <button
                      key={d}
                      onClick={() =>
                        setEditingPlan({
                          ...editingPlan,
                          weekdays: selected
                            ? editingPlan.weekdays.filter((x) => x !== d)
                            : [...editingPlan.weekdays, d].sort()
                        })
                      }
                      className={`py-2 rounded-xl text-xs font-semibold ${
                        selected
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {WEEKDAY_SHORT[d]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-500">联动饮食方案（碳水循环）</label>
              <select
                value={editingPlan.nutrition_plan_id ?? ''}
                onChange={(e) =>
                  setEditingPlan({
                    ...editingPlan,
                    nutrition_plan_id: e.target.value ? Number(e.target.value) : undefined
                  })
                }
                className="w-full mt-1.5 px-3 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
              >
                <option value="">使用默认饮食方案</option>
                {(nutritionPlans ?? []).map((np) => (
                  <option key={np.id} value={np.id}>
                    {np.name} ({np.target_kcal} kcal · 碳水 {np.target_carb_g}g)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-500">
                  包含动作 ({editingPlan.items.length})
                </label>
                <button
                  onClick={() => setShowExercisePicker('plan')}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  + 添加动作
                </button>
              </div>
              {editingPlan.items.map((it, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-xs"
                >
                  <span className="font-medium">{it.exercise_name}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPlan({
                          ...editingPlan,
                          items: editingPlan.items.map((x, i) =>
                            i === idx ? { ...x, target_sets: Math.max(1, x.target_sets - 1) } : x
                          )
                        })
                      }
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 active:scale-90"
                      aria-label="减少一组"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <NumberInput
                      min={1}
                      max={30}
                      emptyFallback={1}
                      value={it.target_sets}
                      onChange={(v) => {
                        setEditingPlan({
                          ...editingPlan,
                          items: editingPlan.items.map((x, i) =>
                            i === idx ? { ...x, target_sets: v } : x
                          )
                        });
                      }}
                      className="w-11 text-center py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold tabular-nums outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPlan({
                          ...editingPlan,
                          items: editingPlan.items.map((x, i) =>
                            i === idx ? { ...x, target_sets: Math.min(30, x.target_sets + 1) } : x
                          )
                        })
                      }
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 active:scale-90"
                      aria-label="增加一组"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <span className="text-slate-400">组</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPlan({
                          ...editingPlan,
                          items: editingPlan.items.filter((_, i) => i !== idx)
                        })
                      }
                      className="text-slate-400 hover:text-rose-500 ml-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2">
              {editingPlan.id && (
                <button
                  onClick={async () => {
                    if (!confirm('删除这个训练计划模板？')) return;
                    await db.workoutPlans.delete(editingPlan.id!);
                    setEditingPlan(null);
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-rose-500/10 text-rose-500 text-xs font-semibold"
                >
                  删除
                </button>
              )}
              <button
                onClick={() => void handleSavePlan()}
                className="flex-1 py-2.5 rounded-2xl bg-slate-900 dark:bg-emerald-500 text-white text-sm font-semibold"
              >
                保存日程
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Picker for Plan Editor */}
      {showExercisePicker === 'plan' && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md max-h-[80vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">添加到训练日程</h3>
              <button onClick={() => setShowExercisePicker(null)} className="p-1.5 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={exSearch}
              onChange={(e) => setExSearch(e.target.value)}
              placeholder="搜动作名 / 拼音首字母"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none mb-2"
            />
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredExercises.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => void handlePickExercise(ex)}
                  className="w-full py-3 flex items-center justify-between text-left"
                >
                  <span className="text-sm font-medium">{ex.name}</span>
                  <span className="text-xs text-slate-400">{MUSCLE_LABELS[ex.muscle_group]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* New Custom Exercise Modal */}
      {showNewEx && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddCustomExercise}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111827] p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">新建自定义动作</h3>
              <button type="button" onClick={() => setShowNewEx(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              required
              value={newExName}
              onChange={(e) => setNewExName(e.target.value)}
              placeholder="动作名称（如 哈克深蹲）"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newExMuscle}
                onChange={(e) => setNewExMuscle(e.target.value as MuscleGroup)}
                className="px-3 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
              >
                {(Object.keys(MUSCLE_LABELS) as MuscleGroup[]).map((m) => (
                  <option key={m} value={m}>
                    {MUSCLE_LABELS[m]}
                  </option>
                ))}
              </select>
              <NumberInput
                min={0}
                max={600}
                emptyFallback={60}
                value={newExRest}
                onChange={(v) => setNewExRest(v)}
                placeholder="默认休息(秒)"
                className="px-3 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm outline-none tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-2xl bg-emerald-500 text-white text-sm font-semibold"
            >
              保存到动作库
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
