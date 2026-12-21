import React from 'react';

interface CalorieRingProps {
  intake: number;
  target: number;
  size?: number;
}

export const CalorieRing: React.FC<CalorieRingProps> = ({ intake, target, size = 148 }) => {
  const stroke = 11;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const ratio = target > 0 ? Math.min(intake / target, 1) : 0;
  const offset = circ * (1 - ratio);
  const remaining = Math.round(target - intake);
  const isOver = remaining < 0;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-slate-100 dark:stroke-slate-800/90"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className={`transition-all duration-300 ${
            isOver ? 'stroke-rose-500' : 'stroke-emerald-500'
          }`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {isOver ? '超出热量' : '剩余可摄入'}
        </span>
        <span
          className={`text-2xl font-bold tracking-tight tabular-nums leading-tight mt-0.5 ${
            isOver ? 'text-rose-500' : 'text-slate-900 dark:text-white'
          }`}
        >
          {Math.abs(remaining)}
        </span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
          kcal
        </span>
      </div>
    </div>
  );
};

interface MacroBarProps {
  label: string;
  current: number;
  target: number;
  colorClass: string;
}

export const MacroBar: React.FC<MacroBarProps> = ({ label, current, target, colorClass }) => {
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            {Math.round(current)}
          </strong>
          /{Math.round(target)}g
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

interface TrendPoint {
  date_key: string;
  raw: number;
  ma: number;
}

export const WeightTrendChart: React.FC<{
  data: TrendPoint[];
  targetWeight?: number;
}> = ({ data, targetWeight }) => {
  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-slate-400">
        记录体重后，这里将展示原始曲线与 7 日平滑均线
      </div>
    );
  }

  const W = 340;
  const H = 164;
  const padL = 36;
  const padR = 12;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const allVals = data.flatMap((d) => [d.raw, d.ma]);
  if (targetWeight && targetWeight > 0) allVals.push(targetWeight);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const margin = Math.max((rawMax - rawMin) * 0.2, 0.8);
  const minV = rawMin - margin;
  const maxV = rawMax + margin;

  const xOf = (i: number) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const yOf = (v: number) => padT + ((maxV - v) / (maxV - minV)) * innerH;

  const rawPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(d.raw).toFixed(1)}`)
    .join(' ');
  const maPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(d.ma).toFixed(1)}`)
    .join(' ');

  const ticks = [maxV, (maxV + minV) / 2, minV];

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 overflow-visible">
        {/* Horizontal grid lines */}
        {ticks.map((t, idx) => {
          const y = yOf(t);
          return (
            <g key={idx}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                className="stroke-slate-200/70 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 text-[10px] tabular-nums"
              >
                {t.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Target weight reference line */}
        {targetWeight && targetWeight >= minV && targetWeight <= maxV && (
          <line
            x1={padL}
            x2={W - padR}
            y1={yOf(targetWeight)}
            y2={yOf(targetWeight)}
            className="stroke-emerald-500/60"
            strokeDasharray="4 4"
            strokeWidth={1.2}
          />
        )}

        {/* Raw line */}
        {data.length > 1 && (
          <path
            d={rawPath}
            fill="none"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth={1.5}
          />
        )}

        {/* 7-day moving average line */}
        {data.length > 1 && (
          <path
            d={maPath}
            fill="none"
            className="stroke-emerald-500"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Points */}
        {data.map((d, i) => (
          <circle
            key={d.date_key}
            cx={xOf(i)}
            cy={yOf(d.raw)}
            r={data.length > 20 ? 2 : 3}
            className="fill-sky-500"
          />
        ))}

        {/* First / middle / last date labels */}
        {[0, Math.floor((data.length - 1) / 2), data.length - 1]
          .filter((v, idx, arr) => arr.indexOf(v) === idx)
          .map((idx) => (
            <text
              key={idx}
              x={xOf(idx)}
              y={H - 6}
              textAnchor={idx === 0 ? 'start' : idx === data.length - 1 ? 'end' : 'middle'}
              className="fill-slate-400 text-[10px] tabular-nums"
            >
              {data[idx].date_key.slice(5)}
            </text>
          ))}
      </svg>
      <div className="flex items-center justify-end gap-4 text-[11px] text-slate-400 mt-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          原始体重
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded-full bg-emerald-500" />
          7日均线 (MA7)
        </span>
        {targetWeight ? (
          <span className="flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-emerald-500" />
            目标 {targetWeight}kg
          </span>
        ) : null}
      </div>
    </div>
  );
};

export const KcalBarChart: React.FC<{
  data: { date_key: string; intake: number; target: number }[];
}> = ({ data }) => {
  if (data.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-sm text-slate-400">
        暂无热量趋势数据
      </div>
    );
  }
  const maxVal = Math.max(...data.flatMap((d) => [d.intake, d.target]), 1500);
  return (
    <div className="flex items-end gap-1.5 h-32 pt-4">
      {data.map((d) => {
        const hPct = Math.max(4, Math.min(100, (d.intake / maxVal) * 100));
        const over = d.intake > d.target * 1.05;
        return (
          <div key={d.date_key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
            <div className="w-full flex-1 flex items-end justify-center">
              <div
                title={`${d.date_key}: ${d.intake} / ${d.target} kcal`}
                className={`w-full max-w-[20px] rounded-t-md transition-all ${
                  d.intake === 0
                    ? 'bg-slate-200/70 dark:bg-slate-800'
                    : over
                    ? 'bg-rose-400 dark:bg-rose-500'
                    : 'bg-emerald-500'
                }`}
                style={{ height: `${hPct}%` }}
              />
            </div>
            <span className="text-[10px] text-slate-400 tabular-nums">{d.date_key.slice(8)}</span>
          </div>
        );
      })}
    </div>
  );
};
