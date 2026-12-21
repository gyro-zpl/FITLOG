import { useEffect, useState } from 'react';
import { getDateKey } from '../utils/health';

export interface LiveClockState {
  now: Date;
  todayKey: string;
  timeText: string; // HH:mm:ss
  shortTimeText: string; // HH:mm
  fullDateLabel: string; // 2026年12月21日 周一
}

const WEEKDAYS_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function buildClockState(d: Date): LiveClockState {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return {
    now: d,
    todayKey: getDateKey(d),
    timeText: `${hh}:${mm}:${ss}`,
    shortTimeText: `${hh}:${mm}`,
    fullDateLabel: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS_CN[d.getDay()]}`
  };
}

/**
 * Real-time local clock synchronized every second and immediately upon app resume
 * (visibilitychange / window focus), so date & clock never go stale overnight on mobile.
 */
export function useLiveClock(): LiveClockState {
  const [clock, setClock] = useState<LiveClockState>(() => buildClockState(new Date()));

  useEffect(() => {
    const syncNow = () => setClock(buildClockState(new Date()));

    const timer = setInterval(syncNow, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncNow);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncNow);
    };
  }, []);

  return clock;
}
