import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { db } from '../db/database';
import { getDateKey, getWeekdayIso, shiftDateKey } from '../utils/health';
import type { LiveClockState } from '../hooks/useLiveClock';

interface CalendarBarProps {
  dateKey: string;
  onChange: (nextDateKey: string) => void;
  clock: LiveClockState;
  rightSlot?: React.ReactNode;
}

const WEEK_HEADER = ['一', '二', '三', '四', '五', '六', '日'];

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Returns Monday..Sunday dateKeys for the week containing `dateKey` */
function getWeekDates(dateKey: string): string[] {
  const isoDay = getWeekdayIso(dateKey); // 1=Mon..7=Sun
  const monday = shiftDateKey(dateKey, -(isoDay - 1));
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(monday, i));
}

/** Builds a real 6-row (42-cell) Monday-first monthly calendar grid */
function getMonthGrid(year: number, monthZeroBased: number): { dateKey: string; inMonth: boolean; dayNum: number }[] {
  const firstOfMonth = new Date(year, monthZeroBased, 1);
  const firstIso = firstOfMonth.getDay() === 0 ? 7 : firstOfMonth.getDay(); // 1..7
  const startOffset = -(firstIso - 1);
  return Array.from({ length: 42 }, (_, idx) => {
    const dt = new Date(year, monthZeroBased, 1 + startOffset + idx);
    return {
      dateKey: getDateKey(dt),
      inMonth: dt.getMonth() === monthZeroBased,
      dayNum: dt.getDate()
    };
  });
}

export const CalendarBar: React.FC<CalendarBarProps> = ({
  dateKey,
  onChange,
  clock,
  rightSlot
}) => {
  const [showMonthModal, setShowMonthModal] = useState(false);
  const selectedDt = useMemo(() => parseDateKey(dateKey), [dateKey]);
  const [viewYear, setViewYear] = useState(selectedDt.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDt.getMonth());

  const weekDates = useMemo(() => getWeekDates(dateKey), [dateKey]);
  const monthGrid = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  // Query summaries for the active month (or visible week) to display real activity dots
  const queryStart = showMonthModal ? monthGrid[0].dateKey : weekDates[0];
  const queryEnd = showMonthModal ? monthGrid[monthGrid.length - 1].dateKey : weekDates[6];

  const summaries = useLiveQuery(
    () => db.dailySummary.where('date_key').between(queryStart, queryEnd, true, true).toArray(),
    [queryStart, queryEnd]
  );

  const summaryMap = useMemo(() => {
    const m = new Map<string, { hasDiet: boolean; hasWorkout: boolean; hasWeight: boolean }>();
    for (const s of summaries ?? []) {
      m.set(s.date_key, {
        hasDiet: s.intake_kcal > 0,
        hasWorkout: s.workout_count > 0,
        hasWeight: Boolean(s.weight_kg && s.weight_kg > 0)
      });
    }
    return m;
  }, [summaries]);

  const isToday = dateKey === clock.todayKey;

  const openMonthSheet = () => {
    const dt = parseDateKey(dateKey);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setShowMonthModal(true);
  };

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  return (
    <div className="space-y-2.5">
      {/* Real-time Date & Live Clock Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={openMonthSheet}
          className="flex items-center gap-1.5 text-left active:opacity-75 transition"
        >
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {selectedDt.getFullYear()}年{selectedDt.getMonth() + 1}月
          </span>
          <ChevronDown className="w-4 h-4 text-slate-400" />
          <span className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            <Clock className="w-3 h-3 text-emerald-500" />
            {clock.timeText}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isToday && (
            <button
              onClick={() => onChange(clock.todayKey)}
              className="px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold active:scale-95"
            >
              回今天
            </button>
          )}
          {rightSlot}
        </div>
      </div>

      {/* Interactive 7-Day Real Week Strip */}
      <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 px-2 py-2.5 shadow-2xs">
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => onChange(shiftDateKey(dateKey, -7))}
            className="p-1 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90"
            aria-label="上一周"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 grid grid-cols-7 gap-1">
            {weekDates.map((dk, idx) => {
              const dt = parseDateKey(dk);
              const selected = dk === dateKey;
              const todayCell = dk === clock.todayKey;
              const flags = summaryMap.get(dk);

              return (
                <button
                  key={dk}
                  onClick={() => onChange(dk)}
                  className={`flex flex-col items-center py-1.5 rounded-2xl transition active:scale-95 ${
                    selected
                      ? 'bg-slate-900 dark:bg-emerald-500 text-white shadow-xs'
                      : todayCell
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className={`text-[10px] font-medium ${
                      selected ? 'text-white/75' : 'text-slate-400'
                    }`}
                  >
                    {WEEK_HEADER[idx]}
                  </span>
                  <span className="text-sm font-bold tabular-nums leading-tight mt-0.5">
                    {dt.getDate()}
                  </span>
                  {/* Real data dots: workout(sky), diet(emerald), weight(amber) */}
                  <div className="flex items-center gap-0.5 h-1.5 mt-1">
                    {flags?.hasWorkout && (
                      <span
                        className={`w-1 h-1 rounded-full ${
                          selected ? 'bg-white' : 'bg-sky-500'
                        }`}
                      />
                    )}
                    {flags?.hasDiet && (
                      <span
                        className={`w-1 h-1 rounded-full ${
                          selected ? 'bg-emerald-200' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                    {flags?.hasWeight && (
                      <span
                        className={`w-1 h-1 rounded-full ${
                          selected ? 'bg-amber-200' : 'bg-amber-400'
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => onChange(shiftDateKey(dateKey, 7))}
            className="p-1 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-90"
            aria-label="下一周"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Full Real Month Calendar Bottom Sheet */}
      {showMonthModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-emerald-500" />
                <h3 className="text-base font-bold tabular-nums">
                  {viewYear}年{viewMonth + 1}月
                </h3>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  aria-label="上个月"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    onChange(clock.todayKey);
                    setShowMonthModal(false);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-xs font-semibold"
                >
                  今天
                </button>
                <button
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  aria-label="下个月"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setShowMonthModal(false)}
                  className="p-1.5 ml-1 text-slate-400"
                  aria-label="关闭日历"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
              {WEEK_HEADER.map((w) => (
                <div key={w} className="py-1">
                  周{w}
                </div>
              ))}
            </div>

            {/* 42-Day Real Calendar Grid */}
            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell) => {
                const selected = cell.dateKey === dateKey;
                const todayCell = cell.dateKey === clock.todayKey;
                const flags = summaryMap.get(cell.dateKey);

                return (
                  <button
                    key={cell.dateKey}
                    onClick={() => {
                      onChange(cell.dateKey);
                      setShowMonthModal(false);
                    }}
                    className={`flex flex-col items-center justify-center py-2 rounded-2xl transition active:scale-95 ${
                      selected
                        ? 'bg-slate-900 dark:bg-emerald-500 text-white'
                        : todayCell
                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/40'
                        : cell.inMonth
                        ? 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  >
                    <span className="text-xs font-bold tabular-nums">{cell.dayNum}</span>
                    <div className="flex items-center gap-0.5 h-1.5 mt-1">
                      {flags?.hasWorkout && (
                        <span
                          className={`w-1 h-1 rounded-full ${selected ? 'bg-white' : 'bg-sky-500'}`}
                        />
                      )}
                      {flags?.hasDiet && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            selected ? 'bg-emerald-200' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                      {flags?.hasWeight && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            selected ? 'bg-amber-200' : 'bg-amber-400'
                          }`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
              <span>当前时间: {clock.fullDateLabel} {clock.shortTimeText}</span>
              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />训练
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />饮食
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />体重
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
