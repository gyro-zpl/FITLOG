import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Droplets,
  Dumbbell,
  Play,
  Plus,
  Minus,
  Scale,
  CheckCircle2,
  Circle,
  Moon,
  Flame,
  Timer,
  Utensils,
  ChevronRight
} from 'lucide-react';
import {
  addWater,
  db,
  getOrCreateDailySummary,
  logBodyMetric
} from '../db/database';
import type { UserProfile, WorkoutPlan } from '../db/types';
import {
  formatDuration,
  getBmiStatus,
  getWeekdayIso
} from '../utils/health';
import { CalorieRing, MacroBar } from '../components/Charts';
import { DateStrip } from '../components/DateStrip';

interface DashboardPageProps {
  dateKey: string;
  onChangeDate: (next: string) => void;
  profile: UserProfile;
  onStartWorkout: (plan?: WorkoutPlan) => void;
  onGoTab: (tab: 'home' | 'workout' | 'nutrition' | 'body') => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  dateKey,
  onChangeDate,
  profile,
  onStartWorkout,
  onGoTab
}) => {
  const [quickWeight, setQuickWeight] = useState('');
  const [fastingTick, setFastingTick] = useState(Date.now());

  useEffect(() => {
    void getOrCreateDailySummary(dateKey);
  }, [dateKey]);

  useEffect(() => {
    if (!profile.enableFasting || !profile.fastingStartedAt) return;
    const t = setInterval(() => setFastingTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, [profile.enableFasting, profile.fastingStartedAt]);

  const summary = useLiveQuery(() => db.dailySummary.get(dateKey), [dateKey]);
  const workoutPlans = useLiveQuery(() => db.workoutPlans.where('is_active').equals(1).toArray(), []);
  const todaySessions = useLiveQuery(
    () => db.workoutSessions.where('date_key').equals(dateKey).toArray(),
    [dateKey]
  );
  const latestWeightRow = useLiveQuery(
    () => db.bodyMetrics.orderBy('measured_at').reverse().first(),
    []
  );

  const weekday = getWeekdayIso(dateKey);
  const scheduledPlan = workoutPlans?.find(
    (p) => p.schedule_mode === 0 && p.weekdays.includes(weekday)
  );
  const completedSessions = (todaySessions ?? []).filter((s) => s.status === 1);

  const handleQuickWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(quickWeight);
    if (!w || w < 20 || w > 300) return;
    await logBodyMetric({
      date_key: dateKey,
      is_fasting: 1,
      weight_kg: Number(w.toFixed(1))
    });
    setQuickWeight('');
  };

  const toggleSupplement = async (item: string) => {
    const s = await getOrCreateDailySummary(dateKey);
    const current = new Set(s.supplements_done ?? []);
    if (current.has(item)) current.delete(item);
    else current.add(item);
    await db.dailySummary.update(dateKey, {
      supplements_done: Array.from(current),
      updated_at: Date.now()
    });
  };

  const toggleFasting = async () => {
    const next = profile.fastingStartedAt ? null : Date.now();
    await db.userProfile.update(1, { fastingStartedAt: next });
  };

  const updateRecovery = async (patch: { sleep_minutes?: number; energy_score?: number }) => {
    await getOrCreateDailySummary(dateKey);
    await db.dailySummary.update(dateKey, { ...patch, updated_at: Date.now() });
  };

  const displayWeight = summary?.weight_kg ?? latestWeightRow?.weight_kg;
  const displayBmi = summary?.bmi ?? latestWeightRow?.bmi ?? 0;
  const bmiMeta = getBmiStatus(displayBmi, profile.bmiStandard);

  const waterPct = summary
    ? Math.min(100, Math.round((summary.water_ml / Math.max(1, summary.target_water_ml)) * 100))
    : 0;

  const fastingElapsedHours = profile.fastingStartedAt
    ? Math.max(0, (fastingTick - profile.fastingStartedAt) / 3600000)
    : 0;

  return (
    <div className="space-y-4 pb-24">
      <DateStrip
        dateKey={dateKey}
        onChange={onChangeDate}
        rightSlot={
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {summary?.nutrition_plan_name ?? '标准目标'}
          </span>
        }
      />

      {/* Energy & Macros Hero Card */}
      <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-5 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
              今日能量与营养
            </h2>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              已摄入 {Math.round(summary?.intake_kcal ?? 0)} / 目标{' '}
              {Math.round(summary?.target_kcal ?? 2000)} kcal
            </p>
          </div>
          <button
            onClick={() => onGoTab('nutrition')}
            className="flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-emerald-500 text-white active:scale-95 transition"
          >
            <Utensils className="w-3.5 h-3.5" />
            记一餐
          </button>
        </div>

        <div className="flex items-center gap-5">
          <CalorieRing
            intake={summary?.intake_kcal ?? 0}
            target={summary?.target_kcal ?? 2000}
            size={142}
          />
          <div className="flex-1 space-y-3">
            <MacroBar
              label="碳水化合物"
              current={summary?.intake_carb_g ?? 0}
              target={summary?.target_carb_g ?? 200}
              colorClass="bg-amber-400"
            />
            <MacroBar
              label="蛋白质"
              current={summary?.intake_protein_g ?? 0}
              target={summary?.target_protein_g ?? 150}
              colorClass="bg-sky-500"
            />
            <MacroBar
              label="脂肪"
              current={summary?.intake_fat_g ?? 0}
              target={summary?.target_fat_g ?? 60}
              colorClass="bg-rose-400"
            />
          </div>
        </div>
      </section>

      {/* Today's Scheduled Workout Card */}
      <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 dark:bg-emerald-500/15 text-white dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-400">
                  {completedSessions.length > 0 ? '今日已完成训练' : '今日训练日程'}
                </span>
                {completedSessions.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
                    已完成 {completedSessions.length} 次
                  </span>
                )}
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                {completedSessions.length > 0
                  ? completedSessions.map((s) => s.title).join(' · ')
                  : scheduledPlan
                  ? scheduledPlan.name
                  : '主动恢复 / 休息日'}
              </h3>
            </div>
          </div>

          <button
            onClick={() => onStartWorkout(scheduledPlan)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shrink-0 active:scale-95 transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {completedSessions.length > 0 ? '再练一场' : '开练'}
          </button>
        </div>

        {completedSessions.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-center">
            <div>
              <div className="text-[11px] text-slate-400">总容量</div>
              <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {Math.round(summary?.workout_volume_kg ?? 0)} kg
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">有效时长</div>
              <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {formatDuration(summary?.workout_duration_s ?? 0)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">完成组数</div>
              <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {completedSessions.reduce((a, b) => a + b.total_sets, 0)} 组
              </div>
            </div>
          </div>
        ) : scheduledPlan ? (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">
              {scheduledPlan.items.map((i) => i.exercise_name).join(' · ')}
            </span>
            <button
              onClick={() => onGoTab('workout')}
              className="flex items-center text-emerald-600 dark:text-emerald-400 shrink-0 ml-2 font-medium"
            >
              日程 <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : null}
      </section>

      {/* Two-Column Quick Cards: Water + Weight/BMI */}
      <div className="grid grid-cols-2 gap-3">
        {/* Water Card */}
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Droplets className="w-4 h-4 text-sky-500" />
              饮水
            </span>
            <span className="text-[11px] tabular-nums text-sky-500 font-semibold">{waterPct}%</span>
          </div>

          <div className="my-3">
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {summary?.water_ml ?? 0}
              <span className="text-xs font-normal text-slate-400 ml-1">ml</span>
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              目标 {summary?.target_water_ml ?? profile.targetWaterMl} ml
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-2">
              <div
                className="h-full rounded-full bg-sky-500 transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => void addWater(dateKey, -250)}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 active:scale-95"
              aria-label="减少250ml"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => void addWater(dateKey, 250)}
              className="flex-1 py-1.5 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 text-xs font-semibold active:scale-95 transition"
            >
              +250ml
            </button>
            <button
              onClick={() => void addWater(dateKey, 500)}
              className="px-2 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold active:scale-95 transition"
            >
              +500
            </button>
          </div>
        </section>

        {/* Weight & BMI Quick Card */}
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Scale className="w-4 h-4 text-emerald-500" />
              体重 · BMI
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${bmiMeta.bgClass} ${bmiMeta.colorClass}`}>
              {bmiMeta.label}
            </span>
          </div>

          <div className="my-2.5">
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {displayWeight ? displayWeight.toFixed(1) : '--'}
              <span className="text-xs font-normal text-slate-400 ml-1">kg</span>
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              BMI {displayBmi ? displayBmi.toFixed(1) : '--'} · 目标 {profile.targetWeightKg}kg
            </div>
          </div>

          <form onSubmit={handleQuickWeight} className="flex items-center gap-1.5">
            <input
              type="number"
              step="0.1"
              placeholder="空腹体重"
              value={quickWeight}
              onChange={(e) => setQuickWeight(e.target.value)}
              className="w-full min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs tabular-nums text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="submit"
              className="p-1.5 rounded-xl bg-emerald-500 text-white shrink-0 active:scale-95"
              aria-label="保存体重"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </section>
      </div>

      {/* Optional: Supplements Checklist */}
      {profile.enableSupplements && profile.supplementsList.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              每日补剂打卡
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {(summary?.supplements_done ?? []).length}/{profile.supplementsList.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {profile.supplementsList.map((item) => {
              const done = (summary?.supplements_done ?? []).includes(item);
              return (
                <button
                  key={item}
                  onClick={() => void toggleSupplement(item)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition active:scale-95 ${
                    done
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  {item}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional: Intermittent Fasting */}
      {profile.enableFasting && (
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Timer className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                轻断食 ({profile.fastingGoalHours}:{24 - profile.fastingGoalHours})
              </div>
              <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                {profile.fastingStartedAt
                  ? `已断食 ${fastingElapsedHours.toFixed(1)}h / 目标 ${profile.fastingGoalHours}h`
                  : '当前处于进食窗口'}
              </div>
            </div>
          </div>
          <button
            onClick={() => void toggleFasting()}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold active:scale-95 transition ${
              profile.fastingStartedAt
                ? 'bg-rose-500/10 text-rose-500'
                : 'bg-amber-500 text-white'
            }`}
          >
            {profile.fastingStartedAt ? '结束断食' : '开始断食'}
          </button>
        </section>
      )}

      {/* Optional: Sleep & Energy Recovery */}
      {profile.enableRecovery && (
        <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
              睡眠与状态恢复
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {summary?.sleep_minutes ? `${(summary.sleep_minutes / 60).toFixed(1)} 小时` : '点选快速记录'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {[6, 7, 7.5, 8, 9].map((hrs) => {
                const mins = Math.round(hrs * 60);
                const active = summary?.sleep_minutes === mins;
                return (
                  <button
                    key={hrs}
                    onClick={() => void updateRecovery({ sleep_minutes: mins })}
                    className={`px-2 py-1 rounded-xl text-[11px] font-medium tabular-nums transition ${
                      active
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {hrs}h
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500 mr-0.5" />
              {[1, 2, 3, 4, 5].map((score) => (
                <button
                  key={score}
                  onClick={() => void updateRecovery({ energy_score: score })}
                  className={`w-6 h-6 rounded-lg text-[11px] font-semibold tabular-nums transition ${
                    summary?.energy_score === score
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
