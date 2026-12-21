import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookmarkPlus,
  Copy,
  Flame,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X
} from 'lucide-react';
import {
  addDietEntry,
  copyYesterdayMeal,
  db,
  deleteDietEntry,
  getOrCreateDailySummary
} from '../db/database';
import type { FoodCategory, FoodItem, MealTemplate, MealType, NutritionPlan } from '../db/types';
import { formatTimeHM, MEAL_LABELS } from '../utils/health';
import { CalendarBar } from '../components/CalendarBar';
import { MacroBar } from '../components/Charts';
import { NumberInput } from '../components/NumberInput';
import type { LiveClockState } from '../hooks/useLiveClock';

interface NutritionPageProps {
  dateKey: string;
  onChangeDate: (next: string) => void;
  clock: LiveClockState;
}

const PRIMARY_MEALS: MealType[] = [0, 1, 2, 3];
const EXTRA_MEALS: MealType[] = [4, 5];

export const NutritionPage: React.FC<NutritionPageProps> = ({ dateKey, onChangeDate, clock }) => {
  const [pickerMeal, setPickerMeal] = useState<MealType | null>(null);
  const [pickerTab, setPickerTab] = useState<'all' | 'fav' | 'templates' | 'custom'>('all');
  const [search, setSearch] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [useGramMode, setUseGramMode] = useState(false);
  const [portionQty, setPortionQty] = useState<number>(1);
  const [toast, setToast] = useState<string>('');
  const [savingTplMeal, setSavingTplMeal] = useState<MealType | null>(null);
  const [tplNameDraft, setTplNameDraft] = useState('');

  // Custom food form
  const [cfName, setCfName] = useState('');
  const [cfKcal, setCfKcal] = useState('');
  const [cfCarb, setCfCarb] = useState('');
  const [cfProtein, setCfProtein] = useState('');
  const [cfFat, setCfFat] = useState('');
  const [cfUnitName, setCfUnitName] = useState('份');
  const [cfUnitGrams, setCfUnitGrams] = useState('100');

  // Plan switcher / editor modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanKcal, setNewPlanKcal] = useState('2000');
  const [newPlanCarb, setNewPlanCarb] = useState('200');
  const [newPlanProtein, setNewPlanProtein] = useState('150');
  const [newPlanFat, setNewPlanFat] = useState('60');

  useEffect(() => {
    void getOrCreateDailySummary(dateKey);
  }, [dateKey]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const summary = useLiveQuery(() => db.dailySummary.get(dateKey), [dateKey]);
  const logs = useLiveQuery(
    () => db.dietLogs.where('date_key').equals(dateKey).sortBy('created_at'),
    [dateKey]
  );
  const foods = useLiveQuery(() => db.foods.orderBy('use_count').reverse().toArray(), []);
  const templates = useLiveQuery(() => db.mealTemplates.orderBy('use_count').reverse().toArray(), []);
  const nutritionPlans = useLiveQuery(() => db.nutritionPlans.toArray(), []);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (foods ?? []).filter((f) => {
      if (pickerTab === 'fav' && !f.is_favorite) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.pinyin_abbr.includes(q) ||
        f.pinyin_full.includes(q) ||
        f.brand.toLowerCase().includes(q)
      );
    });
    if (!q && pickerTab === 'all') {
      // Recently eaten first, then highest frequency
      return [...list].sort((a, b) => {
        if (b.last_used_at !== a.last_used_at) return b.last_used_at - a.last_used_at;
        return b.use_count - a.use_count;
      });
    }
    return list;
  }, [foods, search, pickerTab]);

  const logsByMeal = useMemo(() => {
    const map: Record<number, typeof logs> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const l of logs ?? []) {
      map[l.meal_type]?.push(l);
    }
    return map;
  }, [logs]);

  const applyNutritionPlan = async (plan: NutritionPlan) => {
    await getOrCreateDailySummary(dateKey);
    await db.dailySummary.update(dateKey, {
      nutrition_plan_id: plan.id,
      nutrition_plan_name: plan.name,
      target_kcal: plan.target_kcal,
      target_carb_g: plan.target_carb_g,
      target_protein_g: plan.target_protein_g,
      target_fat_g: plan.target_fat_g,
      updated_at: Date.now()
    });
    setShowPlanModal(false);
    showToast(`今日目标已切换为「${plan.name}」`);
  };

  const handleConfirmAddFood = async () => {
    if (!selectedFood || pickerMeal === null) return;
    const grams = useGramMode ? portionQty : portionQty * selectedFood.unit_grams;
    if (grams <= 0) return;
    const factor = grams / 100;
    await addDietEntry({
      date_key: dateKey,
      meal_type: pickerMeal,
      food_id: selectedFood.id,
      food_name: selectedFood.name,
      grams: Math.round(grams),
      unit_name: useGramMode ? '克' : selectedFood.default_unit_name,
      unit_qty: Number(portionQty.toFixed(1)),
      kcal: Math.round(selectedFood.kcal_per_100g * factor),
      carb_g: Number((selectedFood.carb_per_100g * factor).toFixed(1)),
      protein_g: Number((selectedFood.protein_per_100g * factor).toFixed(1)),
      fat_g: Number((selectedFood.fat_per_100g * factor).toFixed(1))
    });
    setSelectedFood(null);
    setPickerMeal(null);
    setSearch('');
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfName.trim() || !cfKcal) return;
    const newId = (await db.foods.add({
      name: cfName.trim(),
      brand: '自定义',
      pinyin_full: cfName.trim().toLowerCase(),
      pinyin_abbr: cfName.trim().toLowerCase(),
      category: 'meal' as FoodCategory,
      barcode: '',
      kcal_per_100g: parseFloat(cfKcal) || 0,
      carb_per_100g: parseFloat(cfCarb) || 0,
      protein_per_100g: parseFloat(cfProtein) || 0,
      fat_per_100g: parseFloat(cfFat) || 0,
      fiber_per_100g: 0,
      default_unit_name: cfUnitName.trim() || '份',
      unit_grams: parseFloat(cfUnitGrams) || 100,
      is_custom: 1,
      is_favorite: 1,
      use_count: 1,
      last_used_at: Date.now()
    })) as number;
    const created = await db.foods.get(newId);
    if (created) {
      setSelectedFood(created);
      setUseGramMode(false);
      setPortionQty(1);
    }
    setCfName('');
    setCfKcal('');
    setCfCarb('');
    setCfProtein('');
    setCfFat('');
    setPickerTab('all');
  };

  const openSaveTemplateModal = (mealType: MealType) => {
    const mealLogs = logsByMeal[mealType] ?? [];
    if (mealLogs.length === 0) return;
    setTplNameDraft(`我的${MEAL_LABELS[mealType]}套餐`);
    setSavingTplMeal(mealType);
  };

  const handleConfirmSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingTplMeal === null || !tplNameDraft.trim()) return;
    const mealLogs = logsByMeal[savingTplMeal] ?? [];
    if (mealLogs.length === 0) return;
    await db.mealTemplates.add({
      name: tplNameDraft.trim(),
      meal_type: savingTplMeal,
      items: mealLogs.map((l) => ({
        food_id: l.food_id,
        food_name: l.food_name,
        grams: l.grams,
        unit_name: l.unit_name,
        unit_qty: l.unit_qty,
        kcal: l.kcal,
        carb_g: l.carb_g,
        protein_g: l.protein_g,
        fat_g: l.fat_g
      })),
      total_kcal: Math.round(mealLogs.reduce((s, x) => s + x.kcal, 0)),
      use_count: 1,
      created_at: Date.now()
    });
    const savedName = tplNameDraft.trim();
    setSavingTplMeal(null);
    showToast(`已保存套餐「${savedName}」`);
  };

  const handleApplyTemplate = async (tpl: MealTemplate) => {
    if (pickerMeal === null) return;
    for (const item of tpl.items) {
      await addDietEntry({
        date_key: dateKey,
        meal_type: pickerMeal,
        food_id: item.food_id,
        food_name: item.food_name,
        grams: item.grams,
        unit_name: item.unit_name,
        unit_qty: item.unit_qty,
        kcal: item.kcal,
        carb_g: item.carb_g,
        protein_g: item.protein_g,
        fat_g: item.fat_g
      });
    }
    if (tpl.id) {
      await db.mealTemplates.update(tpl.id, { use_count: tpl.use_count + 1 });
    }
    setPickerMeal(null);
    showToast(`已导入套餐「${tpl.name}」`);
  };

  const handleCopyYesterday = async (mealType: MealType) => {
    const count = await copyYesterdayMeal(dateKey, mealType);
    if (count === 0) showToast(`昨日${MEAL_LABELS[mealType]}没有记录`);
    else showToast(`已复制昨日${MEAL_LABELS[mealType]}（${count} 项）`);
  };

  const remainingKcal = Math.round((summary?.target_kcal ?? 2000) - (summary?.intake_kcal ?? 0));

  const visibleMeals: MealType[] = [
    ...PRIMARY_MEALS,
    ...EXTRA_MEALS.filter((m) => (logsByMeal[m]?.length ?? 0) > 0)
  ];

  const previewGrams = selectedFood
    ? useGramMode
      ? portionQty
      : portionQty * selectedFood.unit_grams
    : 0;

  return (
    <div className="space-y-4 pb-24">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      <CalendarBar
        dateKey={dateKey}
        onChange={onChangeDate}
        clock={clock}
        rightSlot={
          <button
            onClick={() => setShowPlanModal(true)}
            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 active:scale-95 transition"
          >
            <Sparkles className="w-3 h-3" />
            {summary?.nutrition_plan_name ?? '饮食方案'}
          </button>
        }
      />

      {/* Compact Daily Nutrition Summary */}
      <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-400">今日摄入 / 目标</div>
            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">
                {Math.round(summary?.intake_kcal ?? 0)}
              </span>
              <span className="text-xs text-slate-400">
                / {Math.round(summary?.target_kcal ?? 2000)} kcal
              </span>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-[11px] text-slate-400">
              {remainingKcal >= 0 ? '剩余额度' : '已超出'}
            </div>
            <div
              className={`text-lg font-bold ${
                remainingKcal >= 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {Math.abs(remainingKcal)} kcal
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          <MacroBar
            label="碳水"
            current={summary?.intake_carb_g ?? 0}
            target={summary?.target_carb_g ?? 200}
            colorClass="bg-amber-400"
          />
          <MacroBar
            label="蛋白"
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
      </section>

      {/* Meal Sections */}
      <div className="space-y-3">
        {visibleMeals.map((mealType) => {
          const items = logsByMeal[mealType] ?? [];
          const mealKcal = Math.round(items.reduce((s, x) => s + x.kcal, 0));
          return (
            <section
              key={mealType}
              className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {MEAL_LABELS[mealType]}
                  </h3>
                  <span className="text-xs font-medium text-slate-400 tabular-nums">
                    {mealKcal} kcal
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {items.length === 0 ? (
                    <button
                      onClick={() => void handleCopyYesterday(mealType)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-300 active:scale-95"
                      title="复制昨日同餐"
                    >
                      <Copy className="w-3 h-3" /> 昨日
                    </button>
                  ) : (
                    <button
                      onClick={() => openSaveTemplateModal(mealType)}
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-amber-500"
                      title="存为我的套餐模板"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setPickerMeal(mealType);
                      setSelectedFood(null);
                      setPickerTab('all');
                    }}
                    className="flex items-center gap-0.5 px-2.5 py-1 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-xs font-semibold active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" /> 添加
                  </button>
                </div>
              </div>

              {items.length > 0 && (
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/60">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                          {item.food_name}
                          <span className="ml-1.5 text-[10px] font-normal text-slate-400 tabular-nums">
                            {formatTimeHM(item.created_at)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {item.unit_qty}
                          {item.unit_name} ({item.grams}g) · 碳{item.carb_g} 蛋{item.protein_g} 脂
                          {item.fat_g}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                          {Math.round(item.kcal)}
                        </span>
                        <button
                          onClick={() => item.id && void deleteDietEntry(item.id, dateKey)}
                          className="p-1 text-slate-300 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {/* Quick Pills for Pre/Post-workout meals when empty */}
        <div className="flex items-center gap-2">
          {EXTRA_MEALS.filter((m) => (logsByMeal[m]?.length ?? 0) === 0).map((m) => (
            <button
              key={m}
              onClick={() => {
                setPickerMeal(m);
                setSelectedFood(null);
                setPickerTab('all');
              }}
              className="flex-1 py-2.5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-500 flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> 记{MEAL_LABELS[m]}加餐
            </button>
          ))}
        </div>
      </div>

      {/* Offline Ultra-Fast Food Picker Sheet */}
      {pickerMeal !== null && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md h-[84vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">
                添加到 · {MEAL_LABELS[pickerMeal]}
              </h3>
              <button
                onClick={() => {
                  setPickerMeal(null);
                  setSelectedFood(null);
                }}
                className="p-1.5 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Food Portion Step */}
            {selectedFood ? (
              <div className="flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
                    <div className="flex items-center justify-between">
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">
                        {selectedFood.name}
                      </h4>
                      <button
                        onClick={() => setSelectedFood(null)}
                        className="text-xs text-slate-400"
                      >
                        重选
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 tabular-nums mt-1">
                      每100g: {selectedFood.kcal_per_100g} kcal · 碳 {selectedFood.carb_per_100g}g ·
                      蛋 {selectedFood.protein_per_100g}g · 脂 {selectedFood.fat_per_100g}g
                    </p>
                  </div>

                  {/* Unit toggle */}
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                    <button
                      onClick={() => {
                        setUseGramMode(false);
                        setPortionQty(1);
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold ${
                        !useGramMode
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      按「{selectedFood.default_unit_name}」({selectedFood.unit_grams}g)
                    </button>
                    <button
                      onClick={() => {
                        setUseGramMode(true);
                        setPortionQty(100);
                      }}
                      className={`py-2 rounded-xl text-xs font-semibold ${
                        useGramMode
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500'
                      }`}
                    >
                      按克 (g)
                    </button>
                  </div>

                  {/* Amount input + Quick Chips */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <NumberInput
                        allowDecimal
                        min={0.1}
                        emptyFallback={useGramMode ? 100 : 1}
                        value={portionQty}
                        onChange={(v) => setPortionQty(v)}
                        className="flex-1 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xl font-bold text-center tabular-nums outline-none"
                      />
                      <span className="text-sm font-semibold text-slate-500 w-10">
                        {useGramMode ? '克' : selectedFood.default_unit_name}
                      </span>
                    </div>

                    <div className="flex gap-1.5">
                      {(useGramMode ? [50, 100, 150, 200, 300] : [0.5, 1, 1.5, 2, 3]).map((v) => (
                        <button
                          key={v}
                          onClick={() => setPortionQty(v)}
                          className={`flex-1 py-1.5 rounded-xl text-xs font-semibold tabular-nums ${
                            portionQty === v
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {v}
                          {useGramMode ? 'g' : ''}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Live Calculated Preview */}
                  <div className="grid grid-cols-4 gap-2 p-3.5 rounded-2xl bg-emerald-500/8 border border-emerald-500/20 text-center tabular-nums">
                    <div>
                      <div className="text-[11px] text-slate-400">热量</div>
                      <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        {Math.round((selectedFood.kcal_per_100g * previewGrams) / 100)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">碳水</div>
                      <div className="text-sm font-bold">
                        {((selectedFood.carb_per_100g * previewGrams) / 100).toFixed(1)}g
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">蛋白</div>
                      <div className="text-sm font-bold">
                        {((selectedFood.protein_per_100g * previewGrams) / 100).toFixed(1)}g
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">脂肪</div>
                      <div className="text-sm font-bold">
                        {((selectedFood.fat_per_100g * previewGrams) / 100).toFixed(1)}g
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => void handleConfirmAddFood()}
                  className="w-full py-3.5 rounded-2xl bg-slate-900 dark:bg-emerald-500 text-white text-sm font-semibold active:scale-98 transition"
                >
                  确认录入 ({Math.round(previewGrams)}g)
                </button>
              </div>
            ) : (
              <>
                {/* Search bar */}
                <div className="relative mb-2.5">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    autoFocus
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="离线秒搜食物名 / 拼音首字母 (如 jxr、bmf)"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                  />
                </div>

                {/* Picker Tabs */}
                <div className="grid grid-cols-4 gap-1 mb-2 text-xs">
                  {[
                    { id: 'all', label: '高频/全部' },
                    { id: 'fav', label: '常吃收藏' },
                    { id: 'templates', label: '我的套餐' },
                    { id: 'custom', label: '+ 新食物' }
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setPickerTab(t.id as typeof pickerTab)}
                      className={`py-1.5 rounded-xl font-semibold ${
                        pickerTab === t.id
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {pickerTab === 'custom' ? (
                  <form onSubmit={handleCreateCustomFood} className="space-y-3 overflow-y-auto pt-1">
                    <input
                      required
                      value={cfName}
                      onChange={(e) => setCfName(e.target.value)}
                      placeholder="食物名称（如 自制隔夜燕麦）"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        type="number"
                        value={cfKcal}
                        onChange={(e) => setCfKcal(e.target.value)}
                        placeholder="热量 (kcal/100g)"
                        className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                      />
                      <input
                        type="number"
                        step="0.1"
                        value={cfProtein}
                        onChange={(e) => setCfProtein(e.target.value)}
                        placeholder="蛋白质 (g/100g)"
                        className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                      />
                      <input
                        type="number"
                        step="0.1"
                        value={cfCarb}
                        onChange={(e) => setCfCarb(e.target.value)}
                        placeholder="碳水 (g/100g)"
                        className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                      />
                      <input
                        type="number"
                        step="0.1"
                        value={cfFat}
                        onChange={(e) => setCfFat(e.target.value)}
                        placeholder="脂肪 (g/100g)"
                        className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={cfUnitName}
                        onChange={(e) => setCfUnitName(e.target.value)}
                        placeholder="常用单位 (碗/个/份)"
                        className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                      />
                      <input
                        type="number"
                        value={cfUnitGrams}
                        onChange={(e) => setCfUnitGrams(e.target.value)}
                        placeholder="每单位克数 (g)"
                        className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3 rounded-2xl bg-emerald-500 text-white text-sm font-semibold"
                    >
                      保存并立即录入
                    </button>
                  </form>
                ) : pickerTab === 'templates' ? (
                  <div className="flex-1 overflow-y-auto space-y-2 pt-1">
                    {!templates || templates.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-400">
                        暂无套餐模板。记录一顿餐后，点餐次右上角书签图标即可存为套餐。
                      </div>
                    ) : (
                      templates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{tpl.name}</div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {tpl.total_kcal} kcal · {tpl.items.map((i) => i.food_name).join(' + ')}
                            </div>
                          </div>
                          <button
                            onClick={() => void handleApplyTemplate(tpl)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-semibold shrink-0"
                          >
                            一键导入
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredFoods.map((food) => (
                      <div
                        key={food.id}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <button
                          onClick={() => {
                            setSelectedFood(food);
                            setUseGramMode(false);
                            setPortionQty(1);
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {food.name}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                            {food.kcal_per_100g} kcal/100g · 1{food.default_unit_name}≈
                            {food.unit_grams}g · 蛋{food.protein_per_100g}g
                          </div>
                        </button>
                        <button
                          onClick={async () => {
                            if (!food.id) return;
                            await db.foods.update(food.id, {
                              is_favorite: food.is_favorite ? 0 : 1
                            });
                          }}
                          className="p-1.5 text-slate-300"
                          aria-label="收藏"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              food.is_favorite ? 'fill-amber-400 text-amber-400' : ''
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Save Meal Template Modal (replaces native prompt) */}
      {savingTplMeal !== null && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmSaveTemplate}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111827] p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">存为我的套餐模板</h3>
              <button
                type="button"
                onClick={() => setSavingTplMeal(null)}
                className="text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              autoFocus
              required
              value={tplNameDraft}
              onChange={(e) => setTplNameDraft(e.target.value)}
              placeholder="套餐名称（如 减脂高蛋白早餐）"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-2xl bg-emerald-500 text-white text-sm font-semibold"
            >
              保存套餐
            </button>
          </form>
        </div>
      )}

      {/* Nutrition Plan / Carb Cycling Switcher Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
          <div className="w-full max-w-md max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#111827] p-5 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-500" />
                饮食计划与碳水循环
              </h3>
              <button onClick={() => setShowPlanModal(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {(nutritionPlans ?? []).map((p) => {
                const active = summary?.nutrition_plan_id === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => void applyNutritionPlan(p)}
                    className={`w-full p-3.5 rounded-2xl border text-left transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/8'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{p.name}</span>
                      <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {p.target_kcal} kcal
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 tabular-nums mt-1">
                      碳水 {p.target_carb_g}g · 蛋白 {p.target_protein_g}g · 脂肪 {p.target_fat_g}g
                    </div>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPlanName.trim()) return;
                await db.nutritionPlans.add({
                  name: newPlanName.trim(),
                  day_type: 0,
                  target_kcal: Number(newPlanKcal) || 2000,
                  target_carb_g: Number(newPlanCarb) || 200,
                  target_protein_g: Number(newPlanProtein) || 150,
                  target_fat_g: Number(newPlanFat) || 60,
                  is_default: 0,
                  created_at: Date.now()
                });
                setNewPlanName('');
                showToast('新饮食方案已创建');
              }}
              className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
            >
              <div className="text-xs font-semibold text-slate-500">新增自定义方案</div>
              <input
                required
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                placeholder="方案名（如 增肌高碳日）"
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm outline-none"
              />
              <div className="grid grid-cols-4 gap-1.5 text-xs">
                <input
                  type="number"
                  value={newPlanKcal}
                  onChange={(e) => setNewPlanKcal(e.target.value)}
                  placeholder="热量"
                  className="px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-center tabular-nums"
                />
                <input
                  type="number"
                  value={newPlanCarb}
                  onChange={(e) => setNewPlanCarb(e.target.value)}
                  placeholder="碳水g"
                  className="px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-center tabular-nums"
                />
                <input
                  type="number"
                  value={newPlanProtein}
                  onChange={(e) => setNewPlanProtein(e.target.value)}
                  placeholder="蛋白g"
                  className="px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-center tabular-nums"
                />
                <input
                  type="number"
                  value={newPlanFat}
                  onChange={(e) => setNewPlanFat(e.target.value)}
                  placeholder="脂肪g"
                  className="px-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-center tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white text-xs font-semibold"
              >
                保存方案
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
