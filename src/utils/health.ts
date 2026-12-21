import type { BmiStandard, GoalMode, MealType, MuscleGroup, UserProfile } from '../db/types';

export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getDateKey(dt);
}

export function formatDisplayDate(dateKey: string): string {
  const today = getDateKey();
  if (dateKey === today) return '今天';
  if (dateKey === shiftDateKey(today, -1)) return '昨天';
  if (dateKey === shiftDateKey(today, 1)) return '明天';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${m}月${d}日 ${weeks[dt.getDay()]}`;
}

export function getWeekdayIso(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const day = new Date(y, m - 1, d).getDay();
  return day === 0 ? 7 : day; // 1=Mon ... 7=Sun
}

export function calcBmi(weightKg: number, heightCm: number): number {
  if (!weightKg || !heightCm) return 0;
  const hm = heightCm / 100;
  return Number((weightKg / (hm * hm)).toFixed(1));
}

export function getBmiStatus(
  bmi: number,
  standard: BmiStandard
): { label: string; colorClass: string; bgClass: string } {
  if (!bmi) {
    return {
      label: '未记录',
      colorClass: 'text-slate-500',
      bgClass: 'bg-slate-100 dark:bg-slate-800'
    };
  }
  if (standard === 'cn') {
    if (bmi < 18.5)
      return { label: '偏瘦', colorClass: 'text-sky-600 dark:text-sky-400', bgClass: 'bg-sky-500/10' };
    if (bmi < 24.0)
      return { label: '正常', colorClass: 'text-emerald-600 dark:text-emerald-400', bgClass: 'bg-emerald-500/10' };
    if (bmi < 28.0)
      return { label: '超重', colorClass: 'text-amber-600 dark:text-amber-400', bgClass: 'bg-amber-500/10' };
    return { label: '肥胖', colorClass: 'text-rose-600 dark:text-rose-400', bgClass: 'bg-rose-500/10' };
  }
  if (bmi < 18.5)
    return { label: '偏瘦', colorClass: 'text-sky-600 dark:text-sky-400', bgClass: 'bg-sky-500/10' };
  if (bmi < 25.0)
    return { label: '正常', colorClass: 'text-emerald-600 dark:text-emerald-400', bgClass: 'bg-emerald-500/10' };
  if (bmi < 30.0)
    return { label: '超重', colorClass: 'text-amber-600 dark:text-amber-400', bgClass: 'bg-amber-500/10' };
  return { label: '肥胖', colorClass: 'text-rose-600 dark:text-rose-400', bgClass: 'bg-rose-500/10' };
}

/** Mifflin-St Jeor BMR & TDEE */
export function calcMetabolism(profile: UserProfile, weightKg: number) {
  const age = Math.max(14, new Date().getFullYear() - profile.birthYear);
  const base = 10 * weightKg + 6.25 * profile.heightCm - 5 * age;
  const bmr = Math.round(profile.gender === 'male' ? base + 5 : base - 161);
  const tdee = Math.round(bmr * profile.activityLevel);

  const deltaByGoal: Record<GoalMode, number> = {
    cut: -400,
    maintain: 0,
    bulk: 250
  };
  const targetKcal = Math.max(1200, Math.round((tdee + deltaByGoal[profile.goalMode]) / 10) * 10);
  const proteinG = Math.round(weightKg * (profile.goalMode === 'cut' ? 2.1 : 1.8));
  const fatG = Math.round((targetKcal * 0.26) / 9);
  const carbG = Math.max(50, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4));

  return { bmr, tdee, targetKcal, proteinG, carbG, fatG };
}

/** Epley 1RM estimation */
export function calcEst1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Number(weightKg.toFixed(1));
  return Number((weightKg * (1 + reps / 30)).toFixed(1));
}

/** 7-day moving average for weight denoising */
export function calcMovingAverage(points: { date_key: string; value: number }[], windowSize = 7) {
  return points.map((pt, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const slice = points.slice(start, idx + 1);
    const avg = slice.reduce((acc, item) => acc + item.value, 0) / slice.length;
    return {
      date_key: pt.date_key,
      raw: pt.value,
      ma: Number(avg.toFixed(2))
    };
  });
}

/** Barbell plate loader calculator (per side, standard 20kg bar) */
export function calcBarbellPlates(targetKg: number, barKg = 20): { plates: number[]; actualKg: number } {
  const available = [25, 20, 15, 10, 5, 2.5, 1.25];
  if (targetKg <= barKg) return { plates: [], actualKg: barKg };
  let perSide = (targetKg - barKg) / 2;
  const plates: number[] = [];
  for (const p of available) {
    while (perSide + 1e-6 >= p) {
      plates.push(p);
      perSide -= p;
    }
  }
  const actualKg = barKg + plates.reduce((s, p) => s + p, 0) * 2;
  return { plates, actualKg: Number(actualKg.toFixed(2)) };
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return `${h}h ${rm}m`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatTimeHM(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatElapsedHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MEAL_LABELS: Record<MealType, string> = {
  0: '早餐',
  1: '午餐',
  2: '晚餐',
  3: '加餐',
  4: '练前',
  5: '练后'
};

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: '胸部',
  back: '背部',
  legs: '腿臀',
  shoulders: '肩部',
  arms: '手臂',
  core: '核心',
  cardio: '有氧'
};

export const WEEKDAY_SHORT = ['', '一', '二', '三', '四', '五', '六', '日'];
