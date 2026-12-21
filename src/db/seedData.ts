import type { ExerciseItem, FoodItem, NutritionPlan, UserProfile } from './types';

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: 1,
  nickname: '自律训练者',
  gender: 'male',
  birthYear: 1996,
  heightCm: 175,
  activityLevel: 1.55,
  goalMode: 'cut',
  targetWeightKg: 70,
  targetWaterMl: 2500,
  bmiStandard: 'cn',
  weightUnit: 'kg',
  theme: 'system',
  enableSupplements: true,
  enableFasting: false,
  enableRecovery: true,
  supplementsList: ['肌酸 5g', '维生素 D3', '鱼油'],
  fastingGoalHours: 16,
  fastingStartedAt: null
};

export const SEED_NUTRITION_PLANS: Omit<NutritionPlan, 'id'>[] = [
  {
    name: '标准减脂日',
    day_type: 0,
    target_kcal: 2050,
    target_carb_g: 210,
    target_protein_g: 155,
    target_fat_g: 62,
    is_default: 1,
    created_at: Date.now()
  },
  {
    name: '高碳训练日',
    day_type: 1,
    target_kcal: 2350,
    target_carb_g: 285,
    target_protein_g: 160,
    target_fat_g: 58,
    is_default: 0,
    created_at: Date.now()
  },
  {
    name: '低碳休息日',
    day_type: 3,
    target_kcal: 1800,
    target_carb_g: 130,
    target_protein_g: 160,
    target_fat_g: 68,
    is_default: 0,
    created_at: Date.now()
  }
];

export const SEED_EXERCISES: Omit<ExerciseItem, 'id'>[] = [
  // Chest
  { name: '平板杠铃卧推', pinyin_full: 'pingbanganglingwotui', pinyin_abbr: 'pbglwt', muscle_group: 'chest', equipment: 'barbell', record_mode: 0, default_rest_s: 120, personal_note: '肩胛骨收紧下沉，杠铃落至下胸线', is_custom: 0, is_archived: 0, use_count: 15 },
  { name: '上斜哑铃卧推', pinyin_full: 'shangxieyalingwotui', pinyin_abbr: 'sxylwt', muscle_group: 'chest', equipment: 'dumbbell', record_mode: 0, default_rest_s: 90, personal_note: '凳面30度角，避免三角肌前束过多代偿', is_custom: 0, is_archived: 0, use_count: 12 },
  { name: '坐姿器械推胸', pinyin_full: 'zuoziqixietuixiong', pinyin_abbr: 'zzqxtx', muscle_group: 'chest', equipment: 'machine', record_mode: 0, default_rest_s: 90, personal_note: '', is_custom: 0, is_archived: 0, use_count: 8 },
  { name: '龙门架绳索夹胸', pinyin_full: 'longmenjiashengsuojiaxiong', pinyin_abbr: 'lmjssjx', muscle_group: 'chest', equipment: 'cable', record_mode: 0, default_rest_s: 60, personal_note: '顶峰收缩停顿1秒', is_custom: 0, is_archived: 0, use_count: 10 },
  { name: '双杠臂屈伸', pinyin_full: 'shuanggangbiqushen', pinyin_abbr: 'sgbqs', muscle_group: 'chest', equipment: 'bodyweight', record_mode: 0, default_rest_s: 90, personal_note: '身体微前倾侧重下胸', is_custom: 0, is_archived: 0, use_count: 7 },
  // Back
  { name: '引体向上', pinyin_full: 'yintixiangshang', pinyin_abbr: 'ytxs', muscle_group: 'back', equipment: 'bodyweight', record_mode: 0, default_rest_s: 120, personal_note: '沉肩启动，下巴过杠', is_custom: 0, is_archived: 0, use_count: 14 },
  { name: '高位下拉', pinyin_full: 'gaoweixiala', pinyin_abbr: 'gwxl', muscle_group: 'back', equipment: 'cable', record_mode: 0, default_rest_s: 90, personal_note: '肘部向下找髋部', is_custom: 0, is_archived: 0, use_count: 13 },
  { name: '俯身杠铃划船', pinyin_full: 'fushenganglinghuachuan', pinyin_abbr: 'fsglhc', muscle_group: 'back', equipment: 'barbell', record_mode: 0, default_rest_s: 120, personal_note: '核心绷紧，拉向下腹', is_custom: 0, is_archived: 0, use_count: 11 },
  { name: '坐姿窄距划船', pinyin_full: 'zuozizhaijuhuachuan', pinyin_abbr: 'zzzjhc', muscle_group: 'back', equipment: 'cable', record_mode: 0, default_rest_s: 90, personal_note: '', is_custom: 0, is_archived: 0, use_count: 9 },
  { name: '单臂哑铃划船', pinyin_full: 'danbiyalinghuachuan', pinyin_abbr: 'dbylhc', muscle_group: 'back', equipment: 'dumbbell', record_mode: 0, default_rest_s: 75, personal_note: '', is_custom: 0, is_archived: 0, use_count: 8 },
  { name: '传统硬拉', pinyin_full: 'chuantongyingla', pinyin_abbr: 'ctyl', muscle_group: 'back', equipment: 'barbell', record_mode: 0, default_rest_s: 150, personal_note: '杠铃贴紧小腿，蹬地发力', is_custom: 0, is_archived: 0, use_count: 10 },
  // Legs
  { name: '杠铃深蹲', pinyin_full: 'ganglingshendun', pinyin_abbr: 'glsd', muscle_group: 'legs', equipment: 'barbell', record_mode: 0, default_rest_s: 150, personal_note: '膝盖顺脚尖方向，蹲至髋低于膝', is_custom: 0, is_archived: 0, use_count: 16 },
  { name: '罗马尼亚硬拉 (RDL)', pinyin_full: 'luomaniyayingla', pinyin_abbr: 'lmnyyl', muscle_group: 'legs', equipment: 'barbell', record_mode: 0, default_rest_s: 120, personal_note: '屈髋后移感受腘绳肌拉伸', is_custom: 0, is_archived: 0, use_count: 12 },
  { name: '倒蹬腿举', pinyin_full: 'daodengtuiju', pinyin_abbr: 'ddtj', muscle_group: 'legs', equipment: 'machine', record_mode: 0, default_rest_s: 120, personal_note: '膝盖勿锁死，下背贴紧靠垫', is_custom: 0, is_archived: 0, use_count: 11 },
  { name: '保加利亚分腿蹲', pinyin_full: 'baojialiyafentuidun', pinyin_abbr: 'bjlyftd', muscle_group: 'legs', equipment: 'dumbbell', record_mode: 0, default_rest_s: 90, personal_note: '', is_custom: 0, is_archived: 0, use_count: 9 },
  { name: '坐姿腿屈伸', pinyin_full: 'zuozituiqushen', pinyin_abbr: 'zztqs', muscle_group: 'legs', equipment: 'machine', record_mode: 0, default_rest_s: 60, personal_note: '', is_custom: 0, is_archived: 0, use_count: 10 },
  { name: '俯卧腿弯举', pinyin_full: 'fuwotuiwanju', pinyin_abbr: 'fwtwj', muscle_group: 'legs', equipment: 'machine', record_mode: 0, default_rest_s: 60, personal_note: '', is_custom: 0, is_archived: 0, use_count: 9 },
  { name: '站姿提踵', pinyin_full: 'zhanzitizhong', pinyin_abbr: 'zztz', muscle_group: 'legs', equipment: 'machine', record_mode: 0, default_rest_s: 60, personal_note: '底部充分拉伸1秒', is_custom: 0, is_archived: 0, use_count: 6 },
  // Shoulders
  { name: '坐姿哑铃推举', pinyin_full: 'zuoziyalingtuiju', pinyin_abbr: 'zzyltj', muscle_group: 'shoulders', equipment: 'dumbbell', record_mode: 0, default_rest_s: 90, personal_note: '', is_custom: 0, is_archived: 0, use_count: 12 },
  { name: '哑铃侧平举', pinyin_full: 'yalingcepingju', pinyin_abbr: 'ylcpj', muscle_group: 'shoulders', equipment: 'dumbbell', record_mode: 0, default_rest_s: 60, personal_note: '微前倾，手肘略高于手腕', is_custom: 0, is_archived: 0, use_count: 14 },
  { name: '绳索面拉', pinyin_full: 'shengsuomianla', pinyin_abbr: 'ssml', muscle_group: 'shoulders', equipment: 'cable', record_mode: 0, default_rest_s: 60, personal_note: '拉向眉心并外旋肩关节', is_custom: 0, is_archived: 0, use_count: 10 },
  { name: '反向蝴蝶机飞鸟', pinyin_full: 'fanxianghudiejifeiniao', pinyin_abbr: 'fxhdjfn', muscle_group: 'shoulders', equipment: 'machine', record_mode: 0, default_rest_s: 60, personal_note: '', is_custom: 0, is_archived: 0, use_count: 8 },
  // Arms
  { name: '杠铃弯举', pinyin_full: 'ganglingwanju', pinyin_abbr: 'glwj', muscle_group: 'arms', equipment: 'barbell', record_mode: 0, default_rest_s: 60, personal_note: '大臂贴紧身体不借力晃动', is_custom: 0, is_archived: 0, use_count: 11 },
  { name: '哑铃锤式弯举', pinyin_full: 'yalingchuishiwanju', pinyin_abbr: 'ylcswj', muscle_group: 'arms', equipment: 'dumbbell', record_mode: 0, default_rest_s: 60, personal_note: '', is_custom: 0, is_archived: 0, use_count: 9 },
  { name: '绳索三头下压', pinyin_full: 'shengsuosantouxiaya', pinyin_abbr: 'ssstxy', muscle_group: 'arms', equipment: 'cable', record_mode: 0, default_rest_s: 60, personal_note: '底部向两侧掰开绳索', is_custom: 0, is_archived: 0, use_count: 12 },
  { name: '仰卧杠铃臂屈伸', pinyin_full: 'yangwoganglingbiqushen', pinyin_abbr: 'ywglbqs', muscle_group: 'arms', equipment: 'barbell', record_mode: 0, default_rest_s: 75, personal_note: '', is_custom: 0, is_archived: 0, use_count: 7 },
  // Core
  { name: '悬垂举腿', pinyin_full: 'xuanchuijutui', pinyin_abbr: 'xcjt', muscle_group: 'core', equipment: 'bodyweight', record_mode: 1, default_rest_s: 60, personal_note: '卷骨盆向上，不只是抬腿', is_custom: 0, is_archived: 0, use_count: 9 },
  { name: '跪姿绳索卷腹', pinyin_full: 'guizishengsuojuanfu', pinyin_abbr: 'gzssjf', muscle_group: 'core', equipment: 'cable', record_mode: 0, default_rest_s: 60, personal_note: '', is_custom: 0, is_archived: 0, use_count: 8 },
  { name: '平板支撑', pinyin_full: 'pingbanzhicheng', pinyin_abbr: 'pbzc', muscle_group: 'core', equipment: 'bodyweight', record_mode: 3, default_rest_s: 60, personal_note: '', is_custom: 0, is_archived: 0, use_count: 7 },
  // Cardio
  { name: '跑步机爬坡走', pinyin_full: 'paobujipapozou', pinyin_abbr: 'pbjppz', muscle_group: 'cardio', equipment: 'cardio', record_mode: 2, default_rest_s: 0, personal_note: '坡度12%，速度4.5km/h', is_custom: 0, is_archived: 0, use_count: 11 },
  { name: '户外/室内慢跑', pinyin_full: 'huwaishineimanpao', pinyin_abbr: 'hwsnmp', muscle_group: 'cardio', equipment: 'cardio', record_mode: 2, default_rest_s: 0, personal_note: '心率维持在 Zone 2', is_custom: 0, is_archived: 0, use_count: 9 },
  { name: '椭圆机/动感单车', pinyin_full: 'tuoyuanjidonggandanche', pinyin_abbr: 'tyjdgdc', muscle_group: 'cardio', equipment: 'cardio', record_mode: 2, default_rest_s: 0, personal_note: '', is_custom: 0, is_archived: 0, use_count: 6 }
];

export const SEED_FOODS: Omit<FoodItem, 'id'>[] = [
  // Protein
  { name: '鸡胸肉（熟/水煮）', brand: '', pinyin_full: 'jixiongrou', pinyin_abbr: 'jxr', category: 'protein', barcode: '', kcal_per_100g: 133, carb_per_100g: 1.2, protein_per_100g: 27.5, fat_per_100g: 1.9, fiber_per_100g: 0, default_unit_name: '块', unit_grams: 150, is_custom: 0, is_favorite: 1, use_count: 25, last_used_at: 0 },
  { name: '去皮鸡腿肉（熟）', brand: '', pinyin_full: 'jituiruo', pinyin_abbr: 'jtr', category: 'protein', barcode: '', kcal_per_100g: 165, carb_per_100g: 0, protein_per_100g: 25.0, fat_per_100g: 7.0, fiber_per_100g: 0, default_unit_name: '个', unit_grams: 120, is_custom: 0, is_favorite: 0, use_count: 14, last_used_at: 0 },
  { name: '瘦牛肉 / 牛腱子（熟）', brand: '', pinyin_full: 'shouniuroujianzi', pinyin_abbr: 'snrjz', category: 'protein', barcode: '', kcal_per_100g: 158, carb_per_100g: 0.5, protein_per_100g: 26.5, fat_per_100g: 5.5, fiber_per_100g: 0, default_unit_name: '份', unit_grams: 150, is_custom: 0, is_favorite: 1, use_count: 20, last_used_at: 0 },
  { name: '水煮鸡蛋（全蛋）', brand: '', pinyin_full: 'shuizhujidan', pinyin_abbr: 'szjd', category: 'protein', barcode: '', kcal_per_100g: 144, carb_per_100g: 1.1, protein_per_100g: 12.6, fat_per_100g: 9.8, fiber_per_100g: 0, default_unit_name: '个', unit_grams: 55, is_custom: 0, is_favorite: 1, use_count: 30, last_used_at: 0 },
  { name: '鸡蛋白 / 蛋清', brand: '', pinyin_full: 'jidanbaidanqing', pinyin_abbr: 'jdbdq', category: 'protein', barcode: '', kcal_per_100g: 52, carb_per_100g: 0.7, protein_per_100g: 11.0, fat_per_100g: 0.2, fiber_per_100g: 0, default_unit_name: '个', unit_grams: 35, is_custom: 0, is_favorite: 0, use_count: 15, last_used_at: 0 },
  { name: '基围虾 / 虾仁（熟）', brand: '', pinyin_full: 'jiweixiaxiaren', pinyin_abbr: 'jwx', category: 'protein', barcode: '', kcal_per_100g: 99, carb_per_100g: 0.2, protein_per_100g: 21.5, fat_per_100g: 1.1, fiber_per_100g: 0, default_unit_name: '份', unit_grams: 100, is_custom: 0, is_favorite: 0, use_count: 12, last_used_at: 0 },
  { name: '三文鱼（生/煎）', brand: '', pinyin_full: 'sanwenyu', pinyin_abbr: 'swy', category: 'protein', barcode: '', kcal_per_100g: 208, carb_per_100g: 0, protein_per_100g: 20.4, fat_per_100g: 13.4, fiber_per_100g: 0, default_unit_name: '块', unit_grams: 120, is_custom: 0, is_favorite: 0, use_count: 10, last_used_at: 0 },
  { name: '巴沙鱼柳 / 龙利鱼', brand: '', pinyin_full: 'bashayuliu', pinyin_abbr: 'bsy', category: 'protein', barcode: '', kcal_per_100g: 88, carb_per_100g: 0, protein_per_100g: 18.0, fat_per_100g: 1.5, fiber_per_100g: 0, default_unit_name: '块', unit_grams: 150, is_custom: 0, is_favorite: 0, use_count: 9, last_used_at: 0 },
  { name: '猪里脊肉（瘦）', brand: '', pinyin_full: 'zhulijirou', pinyin_abbr: 'zlj', category: 'protein', barcode: '', kcal_per_100g: 143, carb_per_100g: 0, protein_per_100g: 21.0, fat_per_100g: 6.2, fiber_per_100g: 0, default_unit_name: '份', unit_grams: 100, is_custom: 0, is_favorite: 0, use_count: 8, last_used_at: 0 },
  { name: '北豆腐 / 卤水豆腐', brand: '', pinyin_full: 'beidoufu', pinyin_abbr: 'bdf', category: 'protein', barcode: '', kcal_per_100g: 98, carb_per_100g: 2.0, protein_per_100g: 10.5, fat_per_100g: 5.2, fiber_per_100g: 0.5, default_unit_name: '块', unit_grams: 150, is_custom: 0, is_favorite: 0, use_count: 10, last_used_at: 0 },
  { name: '乳清蛋白粉（1勺30g）', brand: '通用', pinyin_full: 'ruqingdanbaifen', pinyin_abbr: 'rqdbf', category: 'protein', barcode: '', kcal_per_100g: 390, carb_per_100g: 9.0, protein_per_100g: 76.0, fat_per_100g: 5.5, fiber_per_100g: 1.0, default_unit_name: '勺', unit_grams: 30, is_custom: 0, is_favorite: 1, use_count: 22, last_used_at: 0 },

  // Carbs
  { name: '白米饭（蒸熟）', brand: '', pinyin_full: 'baimifan', pinyin_abbr: 'bmf', category: 'carb', barcode: '', kcal_per_100g: 116, carb_per_100g: 25.9, protein_per_100g: 2.6, fat_per_100g: 0.3, fiber_per_100g: 0.3, default_unit_name: '碗', unit_grams: 150, is_custom: 0, is_favorite: 1, use_count: 35, last_used_at: 0 },
  { name: '杂粮饭 / 糙米饭（熟）', brand: '', pinyin_full: 'zaliangfancaomifan', pinyin_abbr: 'zlf', category: 'carb', barcode: '', kcal_per_100g: 111, carb_per_100g: 23.5, protein_per_100g: 2.8, fat_per_100g: 0.9, fiber_per_100g: 1.8, default_unit_name: '碗', unit_grams: 150, is_custom: 0, is_favorite: 1, use_count: 18, last_used_at: 0 },
  { name: '即食燕麦片（干）', brand: '', pinyin_full: 'jishiyanmaipian', pinyin_abbr: 'ymp', category: 'carb', barcode: '', kcal_per_100g: 377, carb_per_100g: 66.0, protein_per_100g: 13.5, fat_per_100g: 6.5, fiber_per_100g: 10.0, default_unit_name: '份', unit_grams: 50, is_custom: 0, is_favorite: 1, use_count: 20, last_used_at: 0 },
  { name: '全麦吐司面包', brand: '', pinyin_full: 'quanmaitusimianbao', pinyin_abbr: 'qmts', category: 'carb', barcode: '', kcal_per_100g: 247, carb_per_100g: 43.0, protein_per_100g: 10.5, fat_per_100g: 3.4, fiber_per_100g: 6.0, default_unit_name: '片', unit_grams: 45, is_custom: 0, is_favorite: 1, use_count: 19, last_used_at: 0 },
  { name: '蒸红薯 / 紫薯', brand: '', pinyin_full: 'zhenghongshuzishu', pinyin_abbr: 'hs', category: 'carb', barcode: '', kcal_per_100g: 86, carb_per_100g: 20.1, protein_per_100g: 1.6, fat_per_100g: 0.1, fiber_per_100g: 3.0, default_unit_name: '个', unit_grams: 180, is_custom: 0, is_favorite: 0, use_count: 16, last_used_at: 0 },
  { name: '甜玉米 / 糯玉米（熟）', brand: '', pinyin_full: 'tianyuminuoyumi', pinyin_abbr: 'ym', category: 'carb', barcode: '', kcal_per_100g: 112, carb_per_100g: 22.8, protein_per_100g: 4.0, fat_per_100g: 1.2, fiber_per_100g: 2.9, default_unit_name: '根', unit_grams: 200, is_custom: 0, is_favorite: 0, use_count: 14, last_used_at: 0 },
  { name: '蒸土豆 / 马铃薯', brand: '', pinyin_full: 'zhengtudou', pinyin_abbr: 'td', category: 'carb', barcode: '', kcal_per_100g: 77, carb_per_100g: 17.5, protein_per_100g: 2.0, fat_per_100g: 0.1, fiber_per_100g: 2.2, default_unit_name: '个', unit_grams: 150, is_custom: 0, is_favorite: 0, use_count: 11, last_used_at: 0 },
  { name: '贝果面包（原味）', brand: '', pinyin_full: 'beiguomianbao', pinyin_abbr: 'bg', category: 'carb', barcode: '', kcal_per_100g: 257, carb_per_100g: 50.5, protein_per_100g: 10.0, fat_per_100g: 1.6, fiber_per_100g: 2.3, default_unit_name: '个', unit_grams: 95, is_custom: 0, is_favorite: 0, use_count: 12, last_used_at: 0 },
  { name: '荞麦面（干）', brand: '', pinyin_full: 'qiaomaimian', pinyin_abbr: 'qmm', category: 'carb', barcode: '', kcal_per_100g: 340, carb_per_100g: 70.0, protein_per_100g: 11.5, fat_per_100g: 1.8, fiber_per_100g: 4.5, default_unit_name: '把', unit_grams: 80, is_custom: 0, is_favorite: 0, use_count: 10, last_used_at: 0 },
  { name: '白馒头', brand: '', pinyin_full: 'baimantou', pinyin_abbr: 'mt', category: 'carb', barcode: '', kcal_per_100g: 223, carb_per_100g: 47.0, protein_per_100g: 7.0, fat_per_100g: 1.1, fiber_per_100g: 1.3, default_unit_name: '个', unit_grams: 100, is_custom: 0, is_favorite: 0, use_count: 9, last_used_at: 0 },

  // Vegetables & Fruits
  { name: '西兰花（水煮）', brand: '', pinyin_full: 'xilanhua', pinyin_abbr: 'xlh', category: 'veg', barcode: '', kcal_per_100g: 34, carb_per_100g: 6.6, protein_per_100g: 2.8, fat_per_100g: 0.4, fiber_per_100g: 2.6, default_unit_name: '份', unit_grams: 150, is_custom: 0, is_favorite: 1, use_count: 20, last_used_at: 0 },
  { name: '生菜 / 油麦菜', brand: '', pinyin_full: 'shengcaiyoumaicai', pinyin_abbr: 'sc', category: 'veg', barcode: '', kcal_per_100g: 15, carb_per_100g: 2.9, protein_per_100g: 1.4, fat_per_100g: 0.2, fiber_per_100g: 1.3, default_unit_name: '份', unit_grams: 150, is_custom: 0, is_favorite: 0, use_count: 15, last_used_at: 0 },
  { name: '黄瓜', brand: '', pinyin_full: 'huanggua', pinyin_abbr: 'hg', category: 'veg', barcode: '', kcal_per_100g: 16, carb_per_100g: 3.6, protein_per_100g: 0.7, fat_per_100g: 0.1, fiber_per_100g: 0.5, default_unit_name: '根', unit_grams: 150, is_custom: 0, is_favorite: 0, use_count: 14, last_used_at: 0 },
  { name: '圣女果 / 小番茄', brand: '', pinyin_full: 'shengnvguoxiaofanqie', pinyin_abbr: 'sng', category: 'veg', barcode: '', kcal_per_100g: 22, carb_per_100g: 4.5, protein_per_100g: 0.9, fat_per_100g: 0.2, fiber_per_100g: 1.2, default_unit_name: '份', unit_grams: 150, is_custom: 0, is_favorite: 0, use_count: 12, last_used_at: 0 },
  { name: '香蕉（去皮）', brand: '', pinyin_full: 'xiangjiao', pinyin_abbr: 'xj', category: 'fruit', barcode: '', kcal_per_100g: 89, carb_per_100g: 22.8, protein_per_100g: 1.1, fat_per_100g: 0.3, fiber_per_100g: 2.6, default_unit_name: '根', unit_grams: 120, is_custom: 0, is_favorite: 1, use_count: 22, last_used_at: 0 },
  { name: '苹果', brand: '', pinyin_full: 'pingguo', pinyin_abbr: 'pg', category: 'fruit', barcode: '', kcal_per_100g: 52, carb_per_100g: 13.8, protein_per_100g: 0.3, fat_per_100g: 0.2, fiber_per_100g: 2.4, default_unit_name: '个', unit_grams: 200, is_custom: 0, is_favorite: 0, use_count: 14, last_used_at: 0 },
  { name: '蓝莓', brand: '', pinyin_full: 'lanmei', pinyin_abbr: 'lm', category: 'fruit', barcode: '', kcal_per_100g: 57, carb_per_100g: 14.5, protein_per_100g: 0.7, fat_per_100g: 0.3, fiber_per_100g: 2.4, default_unit_name: '盒', unit_grams: 125, is_custom: 0, is_favorite: 0, use_count: 10, last_used_at: 0 },

  // Dairy & Healthy Fats & Drinks & Common Dining Out
  { name: '纯牛奶（全脂）', brand: '', pinyin_full: 'chunniunai', pinyin_abbr: 'nn', category: 'dairy', barcode: '', kcal_per_100g: 64, carb_per_100g: 4.8, protein_per_100g: 3.3, fat_per_100g: 3.6, fiber_per_100g: 0, default_unit_name: '盒', unit_grams: 250, is_custom: 0, is_favorite: 1, use_count: 21, last_used_at: 0 },
  { name: '脱脂牛奶', brand: '', pinyin_full: 'tuozhiniunai', pinyin_abbr: 'tznn', category: 'dairy', barcode: '', kcal_per_100g: 34, carb_per_100g: 5.0, protein_per_100g: 3.4, fat_per_100g: 0.1, fiber_per_100g: 0, default_unit_name: '盒', unit_grams: 250, is_custom: 0, is_favorite: 0, use_count: 13, last_used_at: 0 },
  { name: '无糖希腊酸奶', brand: '', pinyin_full: 'wutangxilasuannai', pinyin_abbr: 'xlsn', category: 'dairy', barcode: '', kcal_per_100g: 65, carb_per_100g: 4.0, protein_per_100g: 9.5, fat_per_100g: 1.2, fiber_per_100g: 0, default_unit_name: '杯', unit_grams: 120, is_custom: 0, is_favorite: 0, use_count: 12, last_used_at: 0 },
  { name: '无糖豆浆', brand: '', pinyin_full: 'wutangdoujiang', pinyin_abbr: 'dj', category: 'drink', barcode: '', kcal_per_100g: 31, carb_per_100g: 1.2, protein_per_100g: 3.0, fat_per_100g: 1.6, fiber_per_100g: 0.5, default_unit_name: '杯', unit_grams: 300, is_custom: 0, is_favorite: 0, use_count: 11, last_used_at: 0 },
  { name: '冰美式咖啡（无糖）', brand: '', pinyin_full: 'bingmeishikafei', pinyin_abbr: 'mskf', category: 'drink', barcode: '', kcal_per_100g: 2, carb_per_100g: 0, protein_per_100g: 0.1, fat_per_100g: 0, fiber_per_100g: 0, default_unit_name: '杯', unit_grams: 350, is_custom: 0, is_favorite: 1, use_count: 24, last_used_at: 0 },
  { name: '冰拿铁（无糖）', brand: '', pinyin_full: 'bingnatie', pinyin_abbr: 'nt', category: 'drink', barcode: '', kcal_per_100g: 42, carb_per_100g: 3.5, protein_per_100g: 2.3, fat_per_100g: 2.1, fiber_per_100g: 0, default_unit_name: '杯', unit_grams: 350, is_custom: 0, is_favorite: 0, use_count: 15, last_used_at: 0 },
  { name: '牛油果（果肉）', brand: '', pinyin_full: 'niuyouguo', pinyin_abbr: 'nyg', category: 'fat', barcode: '', kcal_per_100g: 160, carb_per_100g: 8.5, protein_per_100g: 2.0, fat_per_100g: 14.7, fiber_per_100g: 6.7, default_unit_name: '半个', unit_grams: 75, is_custom: 0, is_favorite: 0, use_count: 10, last_used_at: 0 },
  { name: '原味巴旦木 / 混合坚果', brand: '', pinyin_full: 'badanmujianguo', pinyin_abbr: 'jg', category: 'fat', barcode: '', kcal_per_100g: 580, carb_per_100g: 21.0, protein_per_100g: 21.0, fat_per_100g: 49.0, fiber_per_100g: 12.0, default_unit_name: '小包', unit_grams: 25, is_custom: 0, is_favorite: 0, use_count: 12, last_used_at: 0 },
  { name: '橄榄油 / 食用油', brand: '', pinyin_full: 'ganlanyoushiyongyou', pinyin_abbr: 'gly', category: 'fat', barcode: '', kcal_per_100g: 884, carb_per_100g: 0, protein_per_100g: 0, fat_per_100g: 100, fiber_per_100g: 0, default_unit_name: '勺', unit_grams: 10, is_custom: 0, is_favorite: 0, use_count: 9, last_used_at: 0 },
  { name: '轻食鸡肉能量碗（外食估算）', brand: '外食', pinyin_full: 'qingshijirouwan', pinyin_abbr: 'qs', category: 'meal', barcode: '', kcal_per_100g: 128, carb_per_100g: 12.0, protein_per_100g: 11.5, fat_per_100g: 3.8, fiber_per_100g: 2.0, default_unit_name: '份', unit_grams: 380, is_custom: 0, is_favorite: 0, use_count: 13, last_used_at: 0 },
  { name: '赛百味 6寸火鸡/鸡胸（估算）', brand: '外食', pinyin_full: 'saibaiwei', pinyin_abbr: 'sbw', category: 'meal', barcode: '', kcal_per_100g: 145, carb_per_100g: 20.5, protein_per_100g: 9.5, fat_per_100g: 2.5, fiber_per_100g: 2.0, default_unit_name: '个', unit_grams: 230, is_custom: 0, is_favorite: 0, use_count: 8, last_used_at: 0 },
  { name: '清汤麻辣烫（肉菜均衡估算）', brand: '外食', pinyin_full: 'qingtangmalatang', pinyin_abbr: 'mlt', category: 'meal', barcode: '', kcal_per_100g: 95, carb_per_100g: 9.0, protein_per_100g: 7.5, fat_per_100g: 3.2, fiber_per_100g: 1.5, default_unit_name: '碗', unit_grams: 550, is_custom: 0, is_favorite: 0, use_count: 10, last_used_at: 0 }
];
