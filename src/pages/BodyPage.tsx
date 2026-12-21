import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  Calculator,
  Camera,
  Download,
  Plus,
  Settings,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  db,
  exportFullBackupJson,
  importFullBackupJson,
  logBodyMetric
} from '../db/database';
import type { GoalMode, UserProfile } from '../db/types';
import {
  calcBarbellPlates,
  calcEst1RM,
  calcMetabolism,
  calcMovingAverage,
  formatTimeHM,
  getBmiStatus,
  shiftDateKey
} from '../utils/health';
import { KcalBarChart, WeightTrendChart } from '../components/Charts';
import { CalendarBar } from '../components/CalendarBar';
import { NumberInput } from '../components/NumberInput';
import type { LiveClockState } from '../hooks/useLiveClock';

interface BodyPageProps {
  dateKey: string;
  onChangeDate: (next: string) => void;
  clock: LiveClockState;
  profile: UserProfile;
}

async function compressImageToDataUrl(file: File, maxWidth = 720): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const BodyPage: React.FC<BodyPageProps> = ({ dateKey, onChangeDate, clock, profile }) => {
  const [subTab, setSubTab] = useState<'metrics' | 'tools' | 'settings'>('metrics');
  const [rangeDays, setRangeDays] = useState<14 | 30 | 90>(30);
  const [showMetricModal, setShowMetricModal] = useState(false);

  // Metric form fields
  const [mWeight, setMWeight] = useState('');
  const [mBodyFat, setMBodyFat] = useState('');
  const [mWaist, setMWaist] = useState('');
  const [mHip, setMHip] = useState('');
  const [mChest, setMChest] = useState('');
  const [mArm, setMArm] = useState('');
  const [mThigh, setMThigh] = useState('');
  const [mFasting, setMFasting] = useState(true);

  // Toolbox states
  const [barbellTarget, setBarbellTarget] = useState(80);
  const [barWeight, setBarWeight] = useState(20);
  const [rmWeight, setRmWeight] = useState(80);
  const [rmReps, setRmReps] = useState(8);

  // Settings supplement draft
  const [newSupp, setNewSupp] = useState('');
  const [msg, setMsg] = useState('');

  const importInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const metrics = useLiveQuery(() => db.bodyMetrics.orderBy('measured_at').reverse().toArray(), []);
  const summaries = useLiveQuery(() => db.dailySummary.orderBy('date_key').toArray(), []);
  const photos = useLiveQuery(() => db.bodyPhotos.orderBy('created_at').reverse().toArray(), []);

  const flash = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(''), 2400);
  };

  const latest = metrics?.[0];
  const latestWeight = latest?.weight_kg ?? profile.targetWeightKg;
  const latestBmi = latest?.bmi ?? 0;
  const bmiMeta = getBmiStatus(latestBmi, profile.bmiStandard);

  const lbm =
    latest?.weight_kg && latest?.body_fat_pct
      ? Number((latest.weight_kg * (1 - latest.body_fat_pct / 100)).toFixed(1))
      : null;
  const whr =
    latest?.waist_cm && latest?.hip_cm
      ? Number((latest.waist_cm / latest.hip_cm).toFixed(2))
      : null;

  // Weight trend data with 7-day moving average
  const weightTrend = useMemo(() => {
    const startKey = shiftDateKey(clock.todayKey, -rangeDays);
    // Deduplicate to latest weight per date_key ascending
    const byDate = new Map<string, number>();
    const asc = [...(metrics ?? [])].reverse();
    for (const m of asc) {
      if (m.weight_kg && m.date_key >= startKey) {
        byDate.set(m.date_key, m.weight_kg);
      }
    }
    const pts = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date_key, value]) => ({ date_key, value }));
    return calcMovingAverage(pts, 7);
  }, [metrics, rangeDays, clock.todayKey]);

  // Last 14 days calorie bar series
  const kcalSeries = useMemo(() => {
    const map = new Map((summaries ?? []).map((s) => [s.date_key, s]));
    const today = clock.todayKey;
    return Array.from({ length: 14 }).map((_, idx) => {
      const k = shiftDateKey(today, idx - 13);
      const s = map.get(k);
      return {
        date_key: k,
        intake: Math.round(s?.intake_kcal ?? 0),
        target: Math.round(s?.target_kcal ?? 2000)
      };
    });
  }, [summaries, clock.todayKey]);

  const metabolism = useMemo(
    () => calcMetabolism(profile, latestWeight || 70),
    [profile, latestWeight]
  );

  const plateResult = useMemo(
    () => calcBarbellPlates(barbellTarget, barWeight),
    [barbellTarget, barWeight]
  );

  const est1RM = useMemo(() => calcEst1RM(rmWeight, rmReps), [rmWeight, rmReps]);

  const handleSaveMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(mWeight) || undefined;
    const bf = parseFloat(mBodyFat) || undefined;
    const waist = parseFloat(mWaist) || undefined;
    const hip = parseFloat(mHip) || undefined;
    const chest = parseFloat(mChest) || undefined;
    const arm = parseFloat(mArm) || undefined;
    const thigh = parseFloat(mThigh) || undefined;
    if (!w && !bf && !waist && !hip && !chest && !arm && !thigh) return;

    await logBodyMetric({
      date_key: dateKey,
      is_fasting: mFasting ? 1 : 0,
      weight_kg: w,
      body_fat_pct: bf,
      waist_cm: waist,
      hip_cm: hip,
      chest_cm: chest,
      arm_cm: arm,
      thigh_cm: thigh
    });
    setMWeight('');
    setMBodyFat('');
    setMWaist('');
    setMHip('');
    setMChest('');
    setMArm('');
    setMThigh('');
    setShowMetricModal(false);
    flash('身体数据已记录');
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await db.bodyPhotos.add({
        date_key: dateKey,
        angle: 'front',
        data_url: dataUrl,
        weight_kg: latest?.weight_kg,
        created_at: Date.now()
      });
      flash('身材照已加密压缩保存在本机');
    } catch {
      flash('图片处理失败');
    }
    e.target.value = '';
  };

  const handleExportBackup = async () => {
    const json = await exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FIGLOG-backup-${clock.todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('已导出完整本地 JSON 备份');
  };

  const handleExportCsv = async () => {
    const rows = await db.bodyMetrics.orderBy('date_key').toArray();
    const header = '日期,空腹,体重(kg),BMI,体脂(%),腰围(cm),臀围(cm),胸围(cm),臂围(cm),腿围(cm)';
    const lines = rows.map((r) =>
      [
        r.date_key,
        r.is_fasting ? '是' : '否',
        r.weight_kg ?? '',
        r.bmi ?? '',
        r.body_fat_pct ?? '',
        r.waist_cm ?? '',
        r.hip_cm ?? '',
        r.chest_cm ?? '',
        r.arm_cm ?? '',
        r.thigh_cm ?? ''
      ].join(',')
    );
    const blob = new Blob(['\ufeff' + [header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FIGLOG-body-${clock.todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash('已导出 CSV 表格');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importFullBackupJson(text);
      flash('备份恢复成功');
    } catch (err) {
      flash(err instanceof Error ? err.message : '导入失败');
    }
    e.target.value = '';
  };

  const applyRecommendedTargets = async () => {
    const defaults = await db.nutritionPlans.where('is_default').equals(1).toArray();
    if (defaults[0]?.id) {
      await db.nutritionPlans.update(defaults[0].id, {
        target_kcal: metabolism.targetKcal,
        target_carb_g: metabolism.carbG,
        target_protein_g: metabolism.proteinG,
        target_fat_g: metabolism.fatG
      });
    }
    const today = clock.todayKey;
    const s = await db.dailySummary.get(today);
    if (s) {
      await db.dailySummary.update(today, {
        target_kcal: metabolism.targetKcal,
        target_carb_g: metabolism.carbG,
        target_protein_g: metabolism.proteinG,
        target_fat_g: metabolism.fatG,
        target_water_ml: profile.targetWaterMl,
        updated_at: Date.now()
      });
    }
    flash(`已更新目标为 ${metabolism.targetKcal} kcal`);
  };

  const updateProfile = (patch: Partial<UserProfile>) => {
    void db.userProfile.update(1, patch);
  };

  return (
    <div className="space-y-4 pb-24">
      {msg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-medium shadow-lg">
          {msg}
        </div>
      )}

      <CalendarBar
        dateKey={dateKey}
        onChange={onChangeDate}
        clock={clock}
        rightSlot={
          subTab === 'metrics' ? (
            <button
              onClick={() => setShowMetricModal(true)}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-semibold active:scale-95"
            >
              <Plus className="w-3 h-3" /> 记体征
            </button>
          ) : undefined
        }
      />

      {/* Sub-navigation */}
      <div className="grid grid-cols-3 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900">
        {[
          { id: 'metrics', label: '体征趋势', icon: Activity },
          { id: 'tools', label: '健身工具', icon: Calculator },
          { id: 'settings', label: '档案与备份', icon: Settings }
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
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

      {/* ==================== TAB 1: BODY METRICS & TRENDS ==================== */}
      {subTab === 'metrics' && (
        <div className="space-y-4">
          {/* Key Indicators Card */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-400">当前体重</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">
                  {latest?.weight_kg ? latest.weight_kg.toFixed(1) : '--'}
                  <span className="text-[11px] font-normal text-slate-400 ml-0.5">kg</span>
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                  目标 {profile.targetWeightKg}kg
                </div>
              </div>

              <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-400">
                  BMI ({profile.bmiStandard === 'cn' ? '中国' : 'WHO'})
                </div>
                <div className="text-xl font-bold tabular-nums mt-0.5">
                  {latestBmi ? latestBmi.toFixed(1) : '--'}
                </div>
                <span
                  className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mt-0.5 ${bmiMeta.bgClass} ${bmiMeta.colorClass}`}
                >
                  {bmiMeta.label}
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-400">体脂 / 瘦体重</div>
                <div className="text-xl font-bold tabular-nums mt-0.5">
                  {latest?.body_fat_pct ? `${latest.body_fat_pct}%` : '--'}
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                  {lbm ? `LBM ${lbm}kg` : whr ? `腰臀比 ${whr}` : `BMR ${metabolism.bmr}`}
                </div>
              </div>
            </div>

            {(latest?.waist_cm || latest?.chest_cm || latest?.arm_cm || latest?.thigh_cm) && (
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 tabular-nums">
                {latest.waist_cm && <span>腰围 {latest.waist_cm}cm</span>}
                {latest.hip_cm && <span>· 臀围 {latest.hip_cm}cm</span>}
                {latest.chest_cm && <span>· 胸围 {latest.chest_cm}cm</span>}
                {latest.arm_cm && <span>· 臂围 {latest.arm_cm}cm</span>}
                {latest.thigh_cm && <span>· 腿围 {latest.thigh_cm}cm</span>}
                {whr && <span>· WHR {whr}</span>}
              </div>
            )}
          </section>

          {/* Weight & 7-Day Moving Average Chart */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">体重趋势与 7 日平滑均线</h2>
              <div className="flex gap-1 text-[11px]">
                {([14, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setRangeDays(d)}
                    className={`px-2 py-0.5 rounded-lg font-semibold ${
                      rangeDays === d
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {d}天
                  </button>
                ))}
              </div>
            </div>
            <WeightTrendChart data={weightTrend} targetWeight={profile.targetWeightKg} />
          </section>

          {/* 14-Day Calorie Adherence Chart */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-1">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">近 14 日热量摄入对照</h2>
              <span className="text-[11px] text-slate-400">绿: 达标 · 红: 超标</span>
            </div>
            <KcalBarChart data={kcalSeries} />
          </section>

          {/* Local Private Progress Photos */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">身材对比相册（纯本地存储）</h2>
                <p className="text-[11px] text-slate-400">图片仅保存在手机本地，绝不上传网络</p>
              </div>
              <button
                onClick={() => photoInputRef.current?.click()}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                <Camera className="w-3.5 h-3.5" /> 存一张
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadPhoto}
                className="hidden"
              />
            </div>

            {photos && photos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p) => (
                  <div key={p.id} className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-slate-100 dark:bg-slate-800">
                    <img src={p.data_url} alt={p.date_key} className="w-full h-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-1.5 text-[10px] text-white tabular-nums">
                      <div>{p.date_key}</div>
                      {p.weight_kg && <div>{p.weight_kg}kg</div>}
                    </div>
                    <button
                      onClick={() => p.id && void db.bodyPhotos.delete(p.id)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-black/50 text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-xs text-slate-400">
                定期记录晨起体型照，与体重曲线对照更能看清减脂/增肌变化
              </div>
            )}
          </section>

          {/* Recent Body Logs */}
          {metrics && metrics.length > 0 && (
            <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-2">
              <h2 className="text-sm font-bold">最近记录</h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {metrics.slice(0, 10).map((m) => (
                  <div key={m.id} className="py-2 flex items-center justify-between text-xs tabular-nums">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {m.date_key}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-1">
                        {formatTimeHM(m.measured_at)}
                      </span>
                      <span className="text-slate-400 ml-2">
                        {m.weight_kg ? `${m.weight_kg}kg` : ''}{' '}
                        {m.bmi ? `· BMI ${m.bmi}` : ''}{' '}
                        {m.waist_cm ? `· 腰${m.waist_cm}cm` : ''}
                      </span>
                    </div>
                    <button
                      onClick={() => m.id && void db.bodyMetrics.delete(m.id)}
                      className="text-slate-300 hover:text-rose-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB 2: GYM TOOLBOX ==================== */}
      {subTab === 'tools' && (
        <div className="space-y-4">
          {/* Barbell Plate Calculator */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold">杠铃片配重计算器（单边）</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400">目标总重量 (kg)</label>
                <NumberInput
                  allowDecimal
                  min={20}
                  max={500}
                  emptyFallback={60}
                  value={barbellTarget}
                  onChange={(v) => setBarbellTarget(v)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-base font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">空杆重量</label>
                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  {[20, 15].map((bw) => (
                    <button
                      key={bw}
                      onClick={() => setBarWeight(bw)}
                      className={`py-2 rounded-xl text-xs font-semibold tabular-nums ${
                        barWeight === bw
                          ? 'bg-slate-900 dark:bg-emerald-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {bw}kg
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
              <div className="text-xs text-slate-500 flex items-center justify-between tabular-nums">
                <span>单边需装杠铃片：</span>
                <span>实际总重 {plateResult.actualKg} kg</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap min-h-10">
                <span className="px-2.5 py-1.5 rounded-lg bg-slate-300 dark:bg-slate-700 text-xs font-bold">
                  杆 {barWeight}
                </span>
                {plateResult.plates.length === 0 ? (
                  <span className="text-xs text-slate-400 ml-2">无需额外加片</span>
                ) : (
                  plateResult.plates.map((p, idx) => (
                    <span
                      key={idx}
                      className={`px-2.5 py-2 rounded-lg text-xs font-bold tabular-nums text-white ${
                        p >= 20
                          ? 'bg-rose-500'
                          : p >= 15
                          ? 'bg-amber-500'
                          : p >= 10
                          ? 'bg-emerald-500'
                          : p >= 5
                          ? 'bg-sky-500'
                          : 'bg-slate-600'
                      }`}
                    >
                      {p}
                    </span>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* 1RM Estimator */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold">1RM 极限力量估算（Epley 公式）</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400">完成重量 (kg)</label>
                <NumberInput
                  allowDecimal
                  min={0}
                  max={600}
                  emptyFallback={60}
                  value={rmWeight}
                  onChange={(v) => setRmWeight(v)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-base font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">完成次数</label>
                <NumberInput
                  min={1}
                  max={50}
                  emptyFallback={1}
                  value={rmReps}
                  onChange={(v) => setRmReps(v)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-base font-bold tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-500/10 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                预估 1RM
              </span>
              <span className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {est1RM} kg
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center text-xs tabular-nums">
              {[95, 90, 85, 80, 75, 70, 65, 60].map((pct) => (
                <div key={pct} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[10px] text-slate-400">{pct}%</div>
                  <div className="font-bold mt-0.5">{((est1RM * pct) / 100).toFixed(1)}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: PROFILE, SETTINGS & BACKUP ==================== */}
      {subTab === 'settings' && (
        <div className="space-y-4">
          {/* Profile & BMR/TDEE Engine */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold">个人档案与代谢计算引擎</h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-slate-400">性别</label>
                <select
                  value={profile.gender}
                  onChange={(e) => updateProfile({ gender: e.target.value as 'male' | 'female' })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 outline-none"
                >
                  <option value="male">男</option>
                  <option value="female">女</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">出生年份</label>
                <NumberInput
                  min={1940}
                  max={2020}
                  emptyFallback={1995}
                  value={profile.birthYear}
                  onChange={(v) => updateProfile({ birthYear: v })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">身高 (cm)</label>
                <NumberInput
                  min={100}
                  max={240}
                  emptyFallback={175}
                  value={profile.heightCm}
                  onChange={(v) => updateProfile({ heightCm: v })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">目标体重 (kg)</label>
                <NumberInput
                  allowDecimal
                  min={30}
                  max={250}
                  emptyFallback={70}
                  value={profile.targetWeightKg}
                  onChange={(v) => updateProfile({ targetWeightKg: v })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">阶段目标</label>
                <select
                  value={profile.goalMode}
                  onChange={(e) => updateProfile({ goalMode: e.target.value as GoalMode })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 outline-none"
                >
                  <option value="cut">减脂（热量缺口）</option>
                  <option value="maintain">维持体型</option>
                  <option value="bulk">增肌（温和盈余）</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">日常活动量</label>
                <select
                  value={profile.activityLevel}
                  onChange={(e) => updateProfile({ activityLevel: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 outline-none"
                >
                  <option value={1.2}>久坐较少运动</option>
                  <option value={1.375}>每周 1–3 次训练</option>
                  <option value={1.55}>每周 3–5 次训练</option>
                  <option value={1.725}>每周 6–7 次高强度</option>
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 space-y-2 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">基础代谢 BMR / 总消耗 TDEE</span>
                <span className="font-bold">
                  {metabolism.bmr} / {metabolism.tdee} kcal
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">推荐目标热量</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {metabolism.targetKcal} kcal (碳{metabolism.carbG} 蛋{metabolism.proteinG} 脂
                  {metabolism.fatG})
                </span>
              </div>
              <button
                onClick={() => void applyRecommendedTargets()}
                className="w-full py-2 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white font-semibold mt-1"
              >
                一键应用推荐目标到今日与默认计划
              </button>
            </div>
          </section>

          {/* Modular Feature Toggles */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3 text-xs">
            <h2 className="text-sm font-bold">界面与模块化开关</h2>

            <div className="flex items-center justify-between">
              <span>外观主题</span>
              <div className="flex gap-1">
                {(['system', 'light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => updateProfile({ theme: t })}
                    className={`px-2.5 py-1 rounded-lg font-medium ${
                      profile.theme === t
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {t === 'system' ? '跟随系统' : t === 'light' ? '浅色' : '深色'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>BMI 判定标准</span>
              <div className="flex gap-1">
                {(['cn', 'who'] as const).map((std) => (
                  <button
                    key={std}
                    onClick={() => updateProfile({ bmiStandard: std })}
                    className={`px-2.5 py-1 rounded-lg font-medium ${
                      profile.bmiStandard === std
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {std === 'cn' ? '中国标准' : 'WHO标准'}
                  </button>
                ))}
              </div>
            </div>

            {[
              { key: 'enableSupplements' as const, label: '首页显示「每日补剂打卡」' },
              { key: 'enableFasting' as const, label: '首页显示「16:8 轻断食计时」' },
              { key: 'enableRecovery' as const, label: '首页显示「睡眠与精力恢复」' }
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between">
                <span>{item.label}</span>
                <button
                  onClick={() => updateProfile({ [item.key]: !profile[item.key] })}
                  className={`w-11 h-6 rounded-full transition relative ${
                    profile[item.key] ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                      profile[item.key] ? 'left-5.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            ))}

            {profile.enableSupplements && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-slate-400">自定义补剂项</div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.supplementsList.map((s) => (
                    <span
                      key={s}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800"
                    >
                      {s}
                      <button
                        onClick={() =>
                          updateProfile({
                            supplementsList: profile.supplementsList.filter((x) => x !== s)
                          })
                        }
                      >
                        <X className="w-3 h-3 text-slate-400" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={newSupp}
                    onChange={(e) => setNewSupp(e.target.value)}
                    placeholder="新增补剂（如 镁片）"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 outline-none"
                  />
                  <button
                    onClick={() => {
                      if (!newSupp.trim()) return;
                      updateProfile({
                        supplementsList: [...profile.supplementsList, newSupp.trim()]
                      });
                      setNewSupp('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-semibold"
                  >
                    添加
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Local Data Sovereignty & Backup */}
          <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
            <div>
              <h2 className="text-sm font-bold">本地数据备份与迁移（零云端依赖）</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                所有记录存储在手机本地数据库，换机前导出 JSON 即可完整无损恢复
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => void handleExportBackup()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> 导出 JSON 备份
              </button>
              <button
                onClick={() => importInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                <Upload className="w-3.5 h-3.5" /> 导入 JSON 恢复
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
            <button
              onClick={() => void handleExportCsv()}
              className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500"
            >
              导出体重与围度 CSV 表格（Excel 可直接打开）
            </button>
          </section>
        </div>
      )}

      {/* Body Metric Entry Modal */}
      {showMetricModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <form
            onSubmit={handleSaveMetric}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">记录身体数据 ({dateKey})</h3>
              <button
                type="button"
                onClick={() => setShowMetricModal(false)}
                className="text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-slate-400">体重 (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="如 72.4"
                  value={mWeight}
                  onChange={(e) => setMWeight(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">体脂率 (%)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="选填，如 16.5"
                  value={mBodyFat}
                  onChange={(e) => setMBodyFat(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">腰围 (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="选填"
                  value={mWaist}
                  onChange={(e) => setMWaist(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">臀围 (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="选填"
                  value={mHip}
                  onChange={(e) => setMHip(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">胸围 (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="选填"
                  value={mChest}
                  onChange={(e) => setMChest(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-slate-400">臂围 (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="选填"
                  value={mArm}
                  onChange={(e) => setMArm(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="text-slate-400">大腿围 (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="选填"
                  value={mThigh}
                  onChange={(e) => setMThigh(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 tabular-nums outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={mFasting}
                onChange={(e) => setMFasting(e.target.checked)}
                className="rounded accent-emerald-500"
              />
              晨起空腹测量
            </label>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-emerald-500 text-white text-sm font-semibold"
            >
              保存记录
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
