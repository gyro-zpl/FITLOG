import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Activity, Dumbbell, LayoutGrid, Utensils } from 'lucide-react';
import { db, ensureDatabaseReady } from './db/database';
import { DEFAULT_USER_PROFILE } from './db/seedData';
import type { WorkoutPlan } from './db/types';
import { useLiveClock } from './hooks/useLiveClock';
import { DashboardPage } from './pages/DashboardPage';
import { WorkoutPage } from './pages/WorkoutPage';
import { NutritionPage } from './pages/NutritionPage';
import { BodyPage } from './pages/BodyPage';

type TabKey = 'home' | 'workout' | 'nutrition' | 'body';

class PageErrorBoundary extends React.Component<
  { onReset: () => void; children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="my-10 p-5 rounded-3xl bg-white dark:bg-[#111827] border border-rose-500/30 space-y-3">
          <h2 className="text-base font-bold text-rose-500">页面渲染异常</h2>
          <p className="text-xs text-slate-500 break-all font-mono">
            {this.state.error.message}
          </p>
          <button
            onClick={() => {
              this.setState({ error: null });
              this.props.onReset();
            }}
            className="w-full py-2.5 rounded-2xl bg-slate-900 dark:bg-emerald-500 text-white text-xs font-semibold"
          >
            返回首页重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const clock = useLiveClock();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<TabKey>('home');
  const [dateKey, setDateKey] = useState<string>(() => clock.todayKey);
  const prevTodayRef = useRef<string>(clock.todayKey);
  const [pendingStartPlan, setPendingStartPlan] = useState<WorkoutPlan | null | 'free'>(null);

  // Auto-advance selected date when real clock crosses midnight (if user was on "today")
  useEffect(() => {
    if (clock.todayKey !== prevTodayRef.current) {
      const oldToday = prevTodayRef.current;
      prevTodayRef.current = clock.todayKey;
      setDateKey((curr) => (curr === oldToday ? clock.todayKey : curr));
    }
  }, [clock.todayKey]);

  useEffect(() => {
    void ensureDatabaseReady().then(() => setReady(true));
  }, []);

  const profile = useLiveQuery(() => db.userProfile.get(1), [], DEFAULT_USER_PROFILE) ?? DEFAULT_USER_PROFILE;

  // Apply light/dark/system theme cleanly
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = profile.theme === 'dark' || (profile.theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [profile.theme]);

  if (!ready) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-[#090d16]">
        <div className="text-sm font-medium text-slate-400">正在加载本地健康库...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-dvh bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100">
      <main className="max-w-md mx-auto px-4 safe-top pt-3">
        <PageErrorBoundary key={tab} onReset={() => setTab('home')}>
          {tab === 'home' && (
            <DashboardPage
              dateKey={dateKey}
              onChangeDate={setDateKey}
              clock={clock}
              profile={profile}
              onGoTab={setTab}
              onStartWorkout={(plan) => {
                setPendingStartPlan(plan ?? 'free');
                setTab('workout');
              }}
            />
          )}
          {tab === 'workout' && (
            <WorkoutPage
              dateKey={dateKey}
              onChangeDate={setDateKey}
              clock={clock}
              pendingStartPlan={pendingStartPlan}
              onConsumePendingStart={() => setPendingStartPlan(null)}
            />
          )}
          {tab === 'nutrition' && (
            <NutritionPage dateKey={dateKey} onChangeDate={setDateKey} clock={clock} />
          )}
          {tab === 'body' && (
            <BodyPage dateKey={dateKey} onChangeDate={setDateKey} clock={clock} profile={profile} />
          )}
        </PageErrorBoundary>
      </main>

      {/* Bottom Tab Bar */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/85 dark:bg-[#0d1321]/85 backdrop-blur-lg border-t border-slate-200/70 dark:border-slate-800/80 safe-bottom">
        <div className="max-w-md mx-auto grid grid-cols-4 px-2 pt-1.5 pb-1">
          {(
            [
              { id: 'home', label: '今日', icon: LayoutGrid },
              { id: 'workout', label: '训练', icon: Dumbbell },
              { id: 'nutrition', label: '饮食', icon: Utensils },
              { id: 'body', label: '身体', icon: Activity }
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-2xl transition active:scale-95 ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-[11px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
