import React from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { formatDisplayDate, getDateKey, shiftDateKey } from '../utils/health';

interface DateStripProps {
  dateKey: string;
  onChange: (next: string) => void;
  rightSlot?: React.ReactNode;
}

export const DateStrip: React.FC<DateStripProps> = ({ dateKey, onChange, rightSlot }) => {
  const isToday = dateKey === getDateKey();
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(shiftDateKey(dateKey, -1))}
          className="p-2 rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 active:scale-95 transition"
          aria-label="前一天"
        >
          <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
        </button>
        <button
          onClick={() => onChange(getDateKey())}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs active:scale-98 transition"
        >
          <Calendar className="w-3.5 h-3.5 text-emerald-500" />
          <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {formatDisplayDate(dateKey)}
          </span>
          {!isToday && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              回今天
            </span>
          )}
        </button>
        <button
          onClick={() => onChange(shiftDateKey(dateKey, 1))}
          className="p-2 rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 active:scale-95 transition"
          aria-label="后一天"
        >
          <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-300" />
        </button>
      </div>
      {rightSlot}
    </div>
  );
};
