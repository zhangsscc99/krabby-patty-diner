// 蟹黄堡餐厅 — 共享核心规则与状态模块（纯逻辑，零 DOM/Canvas 依赖）
// Feed 场景与详情页场景共用同一套配方、六工位产线、全量配料库、关卡、升级与状态复位逻辑。

export const INGREDIENTS = Object.freeze({
  bun_bottom: Object.freeze({ id: 'bun_bottom', label: '底面包', short: '底面包', color: '#e69d45', role: 'bun_bottom', bonus: 0, station: 'tray' }),
  patty: Object.freeze({ id: 'patty', label: '蟹黄肉饼', short: '肉饼', color: '#8b4520', role: 'patty', bonus: 0, station: 'grill' }),
  lettuce: Object.freeze({ id: 'lettuce', label: '生菜', short: '生菜', color: '#4cc95b', role: 'topping', bonus: 0, station: 'tray' }),
  cheese: Object.freeze({ id: 'cheese', label: '芝士', short: '芝士', color: '#ffd13b', role: 'topping', bonus: 6, station: 'tray' }),
  tomato: Object.freeze({ id: 'tomato', label: '番茄片', short: '番茄', color: '#ef4444', role: 'topping', bonus: 7, station: 'tray' }),
  sauce: Object.freeze({ id: 'sauce', label: '秘制酱', short: '酱汁', color: '#ff7b47', role: 'topping', bonus: 9, station: 'sauce' }),
  bun_top: Object.freeze({ id: 'bun_top', label: '顶面包', short: '顶面包', color: '#f0ab4b', role: 'bun_top', bonus: 0, station: 'tray' }),
});

export const INGREDIENT_IDS = Object.freeze([
  'bun_bottom',
  'bun_top',
  'patty',
  'cheese',
  'tomato',
  'lettuce',
  'sauce',
]);

export const TOPPING_IDS = Object.freeze(['lettuce', 'cheese', 'tomato', 'sauce']);

// 六工位 + 出餐窗口标识（单向产线：grill -> griddle -> assembly -> sauce，底部 drink，顶部 window + register）
export const STATION_IDS = Object.freeze([
  'grill',
  'griddle',
  'assembly',
  'sauce',
  'drink',
  'register',
  'window',
]);

// 固定三位海底顾客：派大星 / 蟹老板 / 章鱼哥（先后来到、一次一位、随机刷新）
export const CUSTOMERS = Object.freeze([
  Object.freeze({
    id: 'patrick',
    name: '派大星',
    kind: 'patrick',
    greeting: '我要吃蟹黄堡！',
    happyText: '太好吃啦！',
    accent: '#ff8da1',
  }),
  Object.freeze({
    id: 'mr_krabs',
    name: '蟹老板',
    kind: 'mr_krabs',
    greeting: '来个招牌蟹黄堡！',
    happyText: '香喷喷真值钱！',
    accent: '#e63946',
  }),
  Object.freeze({
    id: 'squidward',
    name: '章鱼哥',
    kind: 'squidward',
    greeting: '快点，来个简单的。',
    happyText: '嗯，还算不错。',
    accent: '#7ec4b8',
  }),
]);

export const CUSTOMER_KINDS = Object.freeze(CUSTOMERS.map(function (c) { return c.kind; }));
export const CUSTOMER_NAMES = Object.freeze(CUSTOMERS.map(function (c) { return c.name; }));

export const CHEF_ACTOR_INFO = Object.freeze({
  id: 'chef_spongebob',
  name: '海绵宝宝',
  role: 'chef',
  side: 'stove',
  facing: 'up',
});

// 教学关唯一极简汉堡配方（配方数 = 1，步骤数 = 5：底面包 → 烤肉饼 → 加生菜 → 盖顶面包 → 出餐；铁板香烤/冰饮/收银小费为可选加分项）
export const TUTORIAL_RECIPE = Object.freeze({
  id: 'simple_krabby_patty',
  title: '简易蟹黄堡',
  toppings: Object.freeze(['lettuce']),
  required: Object.freeze(['bun_bottom', 'patty', 'lettuce', 'bun_top']),
  steps: Object.freeze(['bun_bottom', 'patty', 'lettuce', 'bun_top', 'serve']),
});

export function createSeededRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandomCustomer(rng) {
  const fn = typeof rng === 'function' ? rng : Math.random;
  const r = fn();
  const clamped = Number.isFinite(r) ? Math.max(0, Math.min(0.999999, r)) : 0;
  const idx = Math.floor(clamped * CUSTOMERS.length);
  return CUSTOMERS[idx];
}

export function getCustomerByKind(kind) {
  for (let i = 0; i < CUSTOMERS.length; i++) {
    if (CUSTOMERS[i].kind === kind || CUSTOMERS[i].id === kind) return CUSTOMERS[i];
  }
  return CUSTOMERS[0];
}

export const UPGRADES = Object.freeze([
  Object.freeze({
    id: 'cheese',
    type: 'topping',
    targetId: 'cheese',
    label: '解锁芝士',
    short: '芝士',
    cost: 30,
    desc: '新配料 · 单价 +6',
  }),
  Object.freeze({
    id: 'tomato',
    type: 'topping',
    targetId: 'tomato',
    label: '解锁番茄',
    short: '番茄',
    cost: 55,
    desc: '新配料 · 单价 +7',
  }),
  Object.freeze({
    id: 'double_grill',
    type: 'equipment',
    targetId: 'double_grill',
    label: '双火煎炉',
    short: '双火炉',
    cost: 70,
    desc: '烤饼提速 2 倍',
  }),
  Object.freeze({
    id: 'sauce',
    type: 'topping',
    targetId: 'sauce',
    label: '解锁秘制酱',
    short: '秘制酱',
    cost: 90,
    desc: '招牌配料 · 单价 +9',
  }),
]);

export const LEVELS = Object.freeze([
  Object.freeze({
    id: 1,
    name: '教学关 · 简易蟹黄堡',
    shortName: '教学关',
    isTutorial: true,
    orderCount: 3,
    recipeCount: 1,
    maxSteps: TUTORIAL_RECIPE.steps.length,
    maxToppings: 1,
    allowedToppings: Object.freeze(['lettuce']),
    timeLimit: null,
    patienceLimit: null,
    maxMissed: null,
    basePrice: 15,
  }),
  Object.freeze({
    id: 2,
    name: '第2关 · 开业热身',
    shortName: '第2关·开业',
    isTutorial: false,
    orderCount: 4,
    recipeCount: 3,
    maxSteps: 6,
    maxToppings: 2,
    allowedToppings: Object.freeze(['lettuce', 'cheese']),
    timeLimit: 95,
    patienceLimit: 32,
    maxMissed: 2,
    basePrice: 16,
  }),
  Object.freeze({
    id: 3,
    name: '第3关 · 午市高峰',
    shortName: '第3关·高峰',
    isTutorial: false,
    orderCount: 5,
    recipeCount: 5,
    maxSteps: 7,
    maxToppings: 3,
    allowedToppings: Object.freeze(['lettuce', 'cheese', 'tomato']),
    timeLimit: 105,
    patienceLimit: 26,
    maxMissed: 2,
    basePrice: 18,
  }),
  Object.freeze({
    id: 4,
    name: '第4关 · 蟹黄招牌',
    shortName: '第4关·招牌',
    isTutorial: false,
    orderCount: 6,
    recipeCount: 6,
    maxSteps: 8,
    maxToppings: 4,
    allowedToppings: Object.freeze(['lettuce', 'cheese', 'tomato', 'sauce']),
    timeLimit: 115,
    patienceLimit: 22,
    maxMissed: 2,
    basePrice: 20,
  }),
]);

export const BASE_COOK_SECONDS = 1.2;
export const DOUBLE_GRILL_COOK_SECONDS = 0.6;
export const FEED_DEMO_RECIPE = Object.freeze(['bun_bottom', 'patty', 'lettuce', 'bun_top']);

function pickOrderToppings(level, unlockedToppings, seq) {
  const available = level.allowedToppings.filter(function (id) {
    return unlockedToppings.indexOf(id) !== -1;
  });
  const pool = available.length > 0 ? available : ['lettuce'];
  if (level.isTutorial || pool.length === 1) {
    return [pool[0]];
  }
  const maxCount = Math.min(level.maxToppings, pool.length);
  if (seq === 0 && pool.length >= 2) {
    return [pool[pool.length - 1]];
  }
  if (seq === level.orderCount - 1) {
    return pool.slice(0, maxCount);
  }
  const count = Math.min(maxCount, 1 + ((seq + 1) % maxCount));
  const picked = [];
  for (let i = 0; i < count; i++) {
    const id = pool[(seq + i) % pool.length];
    if (picked.indexOf(id) === -1) picked.push(id);
  }
  picked.sort(function (a, b) {
    return TOPPING_IDS.indexOf(a) - TOPPING_IDS.indexOf(b);
  });
  return picked;
}

function burgerTitle(toppings) {
  if (toppings.length >= 4) return '全料招牌蟹黄堡';
  if (toppings.indexOf('sauce') !== -1) return '秘制酱蟹黄堡';
  if (toppings.indexOf('tomato') !== -1 && toppings.indexOf('cheese') !== -1) return '番茄芝士蟹黄堡';
  if (toppings.indexOf('tomato') !== -1) return '鲜茄蟹黄堡';
  if (toppings.indexOf('cheese') !== -1 && toppings.indexOf('lettuce') !== -1) return '双料芝士蟹黄堡';
  if (toppings.indexOf('cheese') !== -1) return '芝士蟹黄堡';
  return '经典蟹黄堡';
}

export function generateOrder(level, unlockedToppings, seq, orderUid, rng) {
  const toppings = level.isTutorial
    ? TUTORIAL_RECIPE.toppings.slice()
    : pickOrderToppings(level, unlockedToppings, seq);
  const required = level.isTutorial
    ? TUTORIAL_RECIPE.required.slice()
    : ['bun_bottom', 'patty'].concat(toppings, ['bun_top']);
  const omitted = TOPPING_IDS.filter(function (id) {
    return toppings.indexOf(id) === -1;
  });
  let price = level.basePrice;
  for (let i = 0; i < toppings.length; i++) {
    const info = INGREDIENTS[toppings[i]];
    if (info) price += info.bonus;
  }
  const customer = pickRandomCustomer(rng);
  return {
    uid: orderUid,
    seq: seq,
    recipeId: level.isTutorial ? TUTORIAL_RECIPE.id : 'burger_' + toppings.join('_'),
    title: level.isTutorial ? TUTORIAL_RECIPE.title : burgerTitle(toppings),
    toppings: toppings,
    omitted: omitted,
    required: required,
    stepCount: required.length + 1,
    price: price,
    customerId: customer.id,
    customerName: customer.name,
    customerKind: customer.kind,
    customerGreeting: customer.greeting,
    patience: level.patienceLimit,
    maxPatience: level.patienceLimit,
    served: false,
  };
}

export function getCookDuration(state) {
  return state.unlockedEquipment.indexOf('double_grill') !== -1
    ? DOUBLE_GRILL_COOK_SECONDS
    : BASE_COOK_SECONDS;
}

export function createGameState() {
  const state = {
    coins: 0,
    bestCoins: 0,
    highestClearedLevel: 0,
    levelIndex: 0,
    levelCoins: 0,
    phase: 'playing', // 'playing' | 'level_clear' | 'level_fail' | 'all_clear'
    unlockedToppings: ['lettuce'],
    unlockedEquipment: [],
    grill: { status: 'empty', progress: 0 }, // 'empty' | 'cooking' | 'ready'
    griddle: { status: 'empty', progress: 0, bonusApplied: false }, // 'empty' | 'ready' | 'applied'
    assemblyPacked: false,
    drink: { status: 'empty', flavor: null }, // 'empty' | 'ready', flavor: 'cola' | 'sprite'
    register: { pendingTip: 0, ringTimer: 0, totalTips: 0 },
    windowFlash: 0,
    plate: [],
    currentOrder: null,
    nextOrderUid: 1,
    servedCount: 0,
    missedCount: 0,
    totalServed: 0,
    timeLeft: null,
    failReason: '',
    feedback: { text: '欢迎开业！按高亮提示做第 1 个蟹黄堡', kind: 'info', timer: 3.5 },
    lastServedPop: null,
    chefMood: 'idle', // 'idle' | 'cooking' | 'happy' | 'oops'
    chefMoodTimer: 0,
    satisfaction: 100,
    feedStack: ['bun_bottom', 'patty', 'lettuce'],
    feedBurgersMade: 0,
    feedMessage: '点一下盖上顶面包，帮海绵宝宝出餐！',
    feedCelebrate: 0,
  };
  startLevel(state, 0);
  return state;
}

export function getCurrentLevel(state) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, state.levelIndex));
  return LEVELS[idx];
}

export function setFeedback(state, text, kind, duration) {
  state.feedback = {
    text: text,
    kind: kind || 'info',
    timer: typeof duration === 'number' ? duration : 2.2,
  };
}

export function startLevel(state, levelIndex) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex | 0));
  const level = LEVELS[idx];
  state.levelIndex = idx;
  state.levelCoins = 0;
  state.phase = 'playing';
  state.grill = { status: 'empty', progress: 0 };
  state.griddle = { status: 'empty', progress: 0, bonusApplied: false };
  state.assemblyPacked = false;
  state.drink = { status: 'empty', flavor: null };
  state.register = { pendingTip: 0, ringTimer: 0, totalTips: 0 };
  state.windowFlash = 0;
  state.plate = [];
  state.servedCount = 0;
  state.missedCount = 0;
  state.timeLeft = level.timeLimit;
  state.failReason = '';
  state.lastServedPop = null;
  state.chefMood = 'idle';
  state.chefMoodTimer = 0;
  state.satisfaction = 100;
  state.currentOrder = generateOrder(level, state.unlockedToppings, 0, state.nextOrderUid++);
  setFeedback(
    state,
    level.isTutorial
      ? '教学关：按金框点【底面包】开始组装！'
      : level.shortName + '开始！按窗口订单顺产线出餐',
    'info',
    3.5
  );
  return state;
}

export function resetGame(state) {
  state.coins = 0;
  state.levelCoins = 0;
  state.levelIndex = 0;
  state.unlockedToppings = ['lettuce'];
  state.unlockedEquipment = [];
  state.totalServed = 0;
  state.nextOrderUid = 1;
  state.feedStack = ['bun_bottom', 'patty', 'lettuce'];
  state.feedBurgersMade = 0;
  state.feedMessage = '点一下盖上顶面包，帮海绵宝宝出餐！';
  state.feedCelebrate = 0;
  startLevel(state, 0);
  return state;
}

function missingToppings(state) {
  if (!state.currentOrder) return [];
  const list = [];
  const req = state.currentOrder.toppings;
  for (let i = 0; i < req.length; i++) {
    if (state.plate.indexOf(req[i]) === -1) list.push(req[i]);
  }
  return list;
}

export function isBurgerComplete(state) {
  const order = state.currentOrder;
  if (!order || order.served) return false;
  if (state.plate.length !== order.required.length) return false;
  if (state.plate[0] !== 'bun_bottom') return false;
  if (state.plate[1] !== 'patty') return false;
  if (state.plate[state.plate.length - 1] !== 'bun_top') return false;
  return missingToppings(state).length === 0;
}

export function getNextGuidedAction(state) {
  if (state.phase !== 'playing' || !state.currentOrder) return null;
  const order = state.currentOrder;
  if (state.plate.indexOf('bun_bottom') === -1) {
    return { action: 'bun_bottom', station: 'bun_bottom', hint: '第 1 步：点【底面包】放到组装台' };
  }
  if (state.plate.indexOf('patty') === -1) {
    if (state.grill.status === 'empty') {
      return { action: 'grill', station: 'grill', hint: '第 2 步：点【烤肉饼架】开始烤蟹黄肉饼' };
    }
    if (state.grill.status === 'cooking') {
      return { action: 'grill_wait', station: 'grill', hint: '肉饼炭火滋滋炙烤中，马上就熟…' };
    }
    return { action: 'grill', station: 'grill', hint: '肉饼烤好啦！再点【烤肉饼架】放上组装台' };
  }
  const missing = missingToppings(state);
  if (missing.length > 0) {
    const nextId = missing[0];
    const info = INGREDIENTS[nextId];
    return {
      action: 'topping:' + nextId,
      station: nextId === 'sauce' ? 'sauce' : 'topping:' + nextId,
      hint: '第 3 步：按订单点【' + info.label + '】',
    };
  }
  if (state.plate.indexOf('bun_top') === -1) {
    return { action: 'bun_top', station: 'bun_top', hint: '第 4 步：点【顶面包】盖上封顶' };
  }
  return {
    action: 'serve',
    station: 'window',
    hint: '第 5 步：点【出餐窗口】或【出餐】端给' + order.customerName + '！',
  };
}

// 返回当前步骤处于点亮/可用状态的工位集合（供视觉高亮与步骤可达断言使用）
export function getActiveStations(state) {
  if (state.phase !== 'playing' || !state.currentOrder) return [];
  const active = [];
  if (state.register && state.register.pendingTip > 0) active.push('register');

  if (state.plate.indexOf('bun_bottom') === -1) {
    active.push('bun_bottom');
    if (state.griddle && state.griddle.status === 'empty') active.push('griddle');
    return active;
  }
  if (state.griddle && state.griddle.status !== 'applied' && state.plate.indexOf('bun_top') === -1) {
    active.push('griddle');
  }
  if (state.drink && state.drink.status === 'empty') {
    active.push('drink');
  }
  if (state.plate.indexOf('patty') === -1) {
    active.push('grill');
    return active;
  }
  const missing = missingToppings(state);
  if (missing.length > 0) {
    for (let i = 0; i < missing.length; i++) {
      active.push(missing[i] === 'sauce' ? 'sauce' : 'topping:' + missing[i]);
    }
    return active;
  }
  if (state.plate.indexOf('bun_top') === -1) {
    active.push('bun_top');
    return active;
  }
  active.push('assembly', 'window', 'serve', 'register');
  return active;
}

export function tapBunBottom(state) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.plate.indexOf('bun_bottom') !== -1) {
    setFeedback(state, '组装台上已经有底面包啦', 'warn');
    return { ok: false, reason: 'already_has_bun_bottom' };
  }
  state.plate.push('bun_bottom');
  setFeedback(state, '底面包就位！接着去烤肉饼架烤肉饼', 'good', 1.8);
  return { ok: true, added: 'bun_bottom' };
}

export function tapGrill(state) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.grill.status === 'empty') {
    state.grill.status = 'cooking';
    state.grill.progress = 0;
    state.chefMood = 'cooking';
    state.chefMoodTimer = 1.4;
    setFeedback(state, '海绵宝宝上烤架啦！滋滋炙烤稍等就熟', 'info', 1.8);
    return { ok: true, action: 'start_cooking' };
  }
  if (state.grill.status === 'cooking') {
    setFeedback(state, '肉饼还没烤熟，再等一下下', 'warn', 1.5);
    return { ok: false, reason: 'still_cooking' };
  }
  if (state.plate.indexOf('bun_bottom') === -1) {
    setFeedback(state, '先点【底面包】铺底，再放烤肉饼！', 'error', 2.0);
    return { ok: false, reason: 'need_bun_bottom' };
  }
  if (state.plate.indexOf('patty') !== -1) {
    setFeedback(state, '这个汉堡已经有肉饼啦', 'warn', 1.8);
    return { ok: false, reason: 'already_has_patty' };
  }
  state.plate.push('patty');
  state.grill.status = 'empty';
  state.grill.progress = 0;
  setFeedback(state, '焦香肉饼装盘！按订单加配料', 'good', 1.8);
  return { ok: true, action: 'place_patty', added: 'patty' };
}

// 煎蛋与面包胚铁板：可选香烤/煎蛋加分工位（支持先热板、再加香烤，跳步被拦）
export function tapGriddle(state) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.plate.indexOf('bun_top') !== -1) {
    setFeedback(state, '汉堡已经封顶，铁板留给下一单吧！', 'warn', 1.8);
    return { ok: false, reason: 'already_closed' };
  }
  if (state.griddle.status === 'applied') {
    setFeedback(state, '这单已经加过铁板香烤煎蛋啦！', 'warn', 1.6);
    return { ok: false, reason: 'already_toasted' };
  }
  if (state.griddle.status === 'empty') {
    state.griddle.status = 'ready';
    state.griddle.progress = 1;
    state.chefMood = 'cooking';
    state.chefMoodTimer = 1.0;
    setFeedback(state, '铁板煎蛋与烘烤面包胚滋滋出香！再点可加香烤加分', 'good', 2.0);
    return { ok: true, action: 'griddle_toast' };
  }
  // griddle.status === 'ready' -> 需要先有底面包在组装台才能刷铁板香烤加分
  if (state.plate.indexOf('bun_bottom') === -1) {
    setFeedback(state, '先放【底面包】到组装台，再加铁板煎蛋香烤！', 'error', 2.0);
    return { ok: false, reason: 'need_bun_bottom' };
  }
  state.griddle.status = 'applied';
  state.griddle.bonusApplied = true;
  state.chefMood = 'happy';
  state.chefMoodTimer = 0.9;
  setFeedback(state, '铁板黄金煎蛋香烤加持！出餐额外 +2 金币', 'good', 2.0);
  return { ok: true, action: 'griddle_apply', bonus: 2 };
}

// 组装操作台：未做完点按被拦，做完点按打包待递出（或已打包则直接出餐）
export function tapAssembly(state) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (!isBurgerComplete(state)) {
    const guide = getNextGuidedAction(state);
    setFeedback(state, guide ? '组装未完成：' + guide.hint : '请按订单继续加配料', 'error', 2.0);
    return { ok: false, reason: 'burger_incomplete' };
  }
  if (!state.assemblyPacked) {
    state.assemblyPacked = true;
    state.chefMood = 'happy';
    state.chefMoodTimer = 0.8;
    setFeedback(state, '汉堡打包就绪！点【出餐窗口】或【收银机】交餐', 'good', 2.0);
    return { ok: true, action: 'pack_burger' };
  }
  return tapServe(state);
}

export function tapTopping(state, toppingId) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  const info = INGREDIENTS[toppingId];
  if (!info || info.role !== 'topping') {
    return { ok: false, reason: 'invalid_topping' };
  }
  if (state.unlockedToppings.indexOf(toppingId) === -1) {
    setFeedback(state, info.label + '还没解锁，过关后可用金币解锁', 'warn', 2.0);
    return { ok: false, reason: 'locked_topping' };
  }
  if (state.plate.indexOf('bun_bottom') === -1) {
    setFeedback(state, '先放【底面包】，再依次加料！', 'error', 2.0);
    return { ok: false, reason: 'need_bun_bottom' };
  }
  if (state.plate.indexOf('patty') === -1) {
    setFeedback(state, '先放烤好的【肉饼】，再加' + info.label + '！', 'error', 2.0);
    return { ok: false, reason: 'need_patty' };
  }
  if (state.plate.indexOf('bun_top') !== -1) {
    setFeedback(state, '汉堡已经封顶，直接点【出餐窗口】吧！', 'warn', 1.8);
    return { ok: false, reason: 'already_closed' };
  }
  if (state.currentOrder.toppings.indexOf(toppingId) === -1) {
    setFeedback(state, '顾客没点【' + info.label + '】，已帮你拦住！', 'error', 2.2);
    return { ok: false, reason: 'unwanted_ingredient' };
  }
  if (state.plate.indexOf(toppingId) !== -1) {
    setFeedback(state, '已经加过【' + info.label + '】啦', 'warn', 1.8);
    return { ok: false, reason: 'duplicate_ingredient' };
  }
  state.plate.push(toppingId);
  const left = missingToppings(state);
  if (left.length === 0) {
    setFeedback(state, '配料齐啦！点【顶面包】盖上', 'good', 1.8);
  } else {
    setFeedback(state, '已加' + info.label + '，还差' + INGREDIENTS[left[0]].label, 'good', 1.8);
  }
  return { ok: true, added: toppingId };
}

export function tapSauce(state) {
  return tapTopping(state, 'sauce');
}

// 自动饮料机（可乐/雪碧）：开工后可顺手接一杯冰饮作为可选加分（+3金），空盘跳步被拦
export function tapDrink(state, flavor) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.plate.length === 0) {
    setFeedback(state, '先放【底面包】开始做汉堡，出餐前再接冰饮！', 'error', 2.0);
    return { ok: false, reason: 'start_burger_first' };
  }
  if (state.drink.status === 'ready') {
    setFeedback(state, '冰爽饮料已经接好啦，随汉堡一起出餐！', 'warn', 1.6);
    return { ok: false, reason: 'drink_already_ready' };
  }
  const picked = flavor === 'cola' || flavor === 'sprite'
    ? flavor
    : state.currentOrder.uid % 2 === 0
    ? 'sprite'
    : 'cola';
  state.drink.status = 'ready';
  state.drink.flavor = picked;
  setFeedback(
    state,
    '接好冰' + (picked === 'cola' ? '可乐' : '雪碧') + '！随汉堡出餐额外 +3 金币',
    'good',
    2.0
  );
  return { ok: true, action: 'pour_drink', flavor: picked, bonus: 3 };
}

export function tapBunTop(state) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.plate.indexOf('bun_bottom') === -1) {
    setFeedback(state, '先放【底面包】铺底！', 'error', 2.0);
    return { ok: false, reason: 'need_bun_bottom' };
  }
  if (state.plate.indexOf('patty') === -1) {
    setFeedback(state, '还没放【肉饼】，不能封顶！', 'error', 2.0);
    return { ok: false, reason: 'need_patty' };
  }
  if (state.plate.indexOf('bun_top') !== -1) {
    setFeedback(state, '已经盖好顶面包，快点【出餐窗口】！', 'warn', 1.8);
    return { ok: false, reason: 'already_has_bun_top' };
  }
  const missing = missingToppings(state);
  if (missing.length > 0) {
    const names = missing.map(function (id) { return INGREDIENTS[id].label; }).join('、');
    setFeedback(state, '还差【' + names + '】没加！', 'error', 2.2);
    return { ok: false, reason: 'missing_toppings', missing: missing };
  }
  state.plate.push('bun_top');
  setFeedback(state, '蟹黄堡做好啦！点【出餐窗口】或【出餐】收金币', 'good', 2.0);
  return { ok: true, added: 'bun_top' };
}

export function clearPlate(state) {
  if (state.phase !== 'playing') return { ok: false, reason: 'not_playing' };
  if (state.plate.length === 0) {
    setFeedback(state, '组装台本来就是空的', 'info', 1.4);
    return { ok: false, reason: 'already_empty' };
  }
  state.plate = [];
  state.assemblyPacked = false;
  setFeedback(state, '已清空组装台，重新按订单制作', 'info', 1.8);
  return { ok: true };
}

export function tapServe(state) {
  if (state.phase !== 'playing') {
    return { ok: false, reason: 'not_playing' };
  }
  const order = state.currentOrder;
  if (!order) {
    return { ok: false, reason: 'no_order' };
  }
  if (order.served) {
    return { ok: false, reason: 'already_served' };
  }
  if (!isBurgerComplete(state)) {
    const guide = getNextGuidedAction(state);
    setFeedback(state, guide ? '还没做好：' + guide.hint : '汉堡还没做好，不能出餐', 'error', 2.0);
    return { ok: false, reason: 'burger_incomplete' };
  }
  // 幂等标记：同一订单只结算一次
  order.served = true;
  const optionalBonus =
    (state.griddle && state.griddle.bonusApplied ? 2 : 0) +
    (state.drink && state.drink.status === 'ready' ? 3 : 0);
  const earned = order.price + optionalBonus;
  state.coins += earned;
  state.levelCoins += earned;
  if (state.coins > state.bestCoins) state.bestCoins = state.coins;
  state.servedCount += 1;
  state.totalServed += 1;
  state.plate = [];
  state.griddle = { status: 'empty', progress: 0, bonusApplied: false };
  state.drink = { status: 'empty', flavor: null };
  state.assemblyPacked = false;
  state.windowFlash = 1.0;
  state.register.pendingTip = 2;
  state.register.ringTimer = 1.2;
  state.chefMood = 'happy';
  state.chefMoodTimer = 1.4;
  state.lastServedPop = { text: '+' + earned + ' 金币', timer: 1.1 };

  const level = getCurrentLevel(state);
  if (state.servedCount >= level.orderCount) {
    if (level.id > state.highestClearedLevel) {
      state.highestClearedLevel = level.id;
    }
    state.currentOrder = null;
    state.phase = state.levelIndex >= LEVELS.length - 1 ? 'all_clear' : 'level_clear';
    setFeedback(
      state,
      state.phase === 'all_clear'
        ? '恭喜通关全部关卡！本关赚了 ' + state.levelCoins + ' 金币'
        : level.shortName + '过关！赚了 ' + state.levelCoins + ' 金币，可解锁新品',
      'good',
      4.0
    );
    return { ok: true, earned: earned, levelCleared: true, phase: state.phase };
  }

  state.currentOrder = generateOrder(level, state.unlockedToppings, state.servedCount, state.nextOrderUid++);
  setFeedback(state, '出餐成功 +' + earned + ' 金币！下一位顾客到窗口啦', 'good', 2.0);
  return { ok: true, earned: earned, levelCleared: false, nextOrderUid: state.currentOrder.uid };
}

export function tapWindow(state) {
  return tapServe(state);
}

// 收银机工位：汉堡做好时可直接结账出餐；出餐后也可点收银机收柜台小费；未做好且无小费时跳步被拦
export function tapRegister(state) {
  if (state.phase !== 'playing') {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.currentOrder && isBurgerComplete(state)) {
    return tapServe(state);
  }
  if (state.register && state.register.pendingTip > 0) {
    const tip = state.register.pendingTip;
    state.register.pendingTip = 0;
    state.register.totalTips += tip;
    state.register.ringTimer = 1.0;
    state.coins += tip;
    state.levelCoins += tip;
    if (state.coins > state.bestCoins) state.bestCoins = state.coins;
    state.lastServedPop = { text: '小费 +' + tip + ' 金', timer: 1.0 };
    setFeedback(state, '叮咚！收银机收进顾客小费 +' + tip + ' 金币', 'good', 1.8);
    return { ok: true, action: 'collect_tip', earned: tip };
  }
  setFeedback(state, '先做好汉堡再在收银机结账收钱！', 'error', 2.0);
  return { ok: false, reason: 'nothing_to_checkout' };
}

export function isUpgradeUnlocked(state, upgradeId) {
  for (let i = 0; i < UPGRADES.length; i++) {
    const u = UPGRADES[i];
    if (u.id !== upgradeId) continue;
    if (u.type === 'topping') return state.unlockedToppings.indexOf(u.targetId) !== -1;
    return state.unlockedEquipment.indexOf(u.targetId) !== -1;
  }
  return false;
}

export function buyUpgrade(state, upgradeId) {
  let item = null;
  for (let i = 0; i < UPGRADES.length; i++) {
    if (UPGRADES[i].id === upgradeId) {
      item = UPGRADES[i];
      break;
    }
  }
  if (!item) return { ok: false, reason: 'unknown_upgrade' };
  if (isUpgradeUnlocked(state, upgradeId)) {
    setFeedback(state, item.short + '已经解锁过啦', 'info', 1.6);
    return { ok: false, reason: 'already_unlocked' };
  }
  if (state.coins < item.cost) {
    setFeedback(state, '金币还差 ' + (item.cost - state.coins) + '，再多做几单吧', 'warn', 2.0);
    return { ok: false, reason: 'insufficient_coins', needed: item.cost - state.coins };
  }
  state.coins -= item.cost;
  if (item.type === 'topping') {
    state.unlockedToppings.push(item.targetId);
  } else {
    state.unlockedEquipment.push(item.targetId);
  }
  setFeedback(state, '解锁成功：' + item.label + '！', 'good', 2.4);
  return { ok: true, upgrade: item };
}

export function advanceToNextLevel(state) {
  if (state.levelIndex < LEVELS.length - 1) {
    return startLevel(state, state.levelIndex + 1);
  }
  return startLevel(state, 0);
}

export function retryCurrentLevel(state) {
  return startLevel(state, state.levelIndex);
}

export function tickGame(state, dt) {
  const step = Math.max(0, Math.min(0.1, +dt || 0));
  if (state.feedback && state.feedback.timer > 0) {
    state.feedback.timer = Math.max(0, state.feedback.timer - step);
  }
  if (state.lastServedPop) {
    state.lastServedPop.timer -= step;
    if (state.lastServedPop.timer <= 0) state.lastServedPop = null;
  }
  if (state.windowFlash > 0) {
    state.windowFlash = Math.max(0, state.windowFlash - step * 1.4);
  }
  if (state.register && state.register.ringTimer > 0) {
    state.register.ringTimer = Math.max(0, state.register.ringTimer - step);
  }
  if (state.chefMoodTimer > 0) {
    state.chefMoodTimer = Math.max(0, state.chefMoodTimer - step);
    if (state.chefMoodTimer === 0) {
      state.chefMood = state.grill.status === 'cooking' ? 'cooking' : 'idle';
    }
  }
  if (state.feedCelebrate > 0) {
    state.feedCelebrate = Math.max(0, state.feedCelebrate - step);
  }
  if (state.phase !== 'playing') return;

  if (state.grill.status === 'cooking') {
    const cookSeconds = getCookDuration(state);
    state.grill.progress = Math.min(1, state.grill.progress + step / cookSeconds);
    if (state.grill.progress >= 1) {
      state.grill.status = 'ready';
      state.grill.progress = 1;
      setFeedback(state, '肉饼烤好啦！点【烤肉饼架】放上组装台', 'good', 2.0);
    }
  }

  const level = getCurrentLevel(state);
  if (level.isTutorial) return;

  if (typeof state.timeLeft === 'number') {
    state.timeLeft = Math.max(0, state.timeLeft - step);
    if (state.timeLeft <= 0) {
      state.phase = 'level_fail';
      state.failReason = '营业时间结束，还差 ' + (level.orderCount - state.servedCount) + ' 单达标';
      setFeedback(state, state.failReason, 'error', 4.0);
      return;
    }
  }

  if (state.currentOrder && typeof state.currentOrder.patience === 'number') {
    state.currentOrder.patience = Math.max(0, state.currentOrder.patience - step);
    if (state.currentOrder.patience <= 0) {
      state.missedCount += 1;
      state.satisfaction = Math.max(0, state.satisfaction - 30);
      state.plate = [];
      state.griddle = { status: 'empty', progress: 0, bonusApplied: false };
      state.drink = { status: 'empty', flavor: null };
      state.assemblyPacked = false;
      if (typeof level.maxMissed === 'number' && state.missedCount >= level.maxMissed) {
        state.phase = 'level_fail';
        state.failReason = '有 ' + state.missedCount + ' 位顾客等太久离开啦';
        setFeedback(state, state.failReason, 'error', 4.0);
        return;
      }
      state.currentOrder = generateOrder(level, state.unlockedToppings, state.servedCount + state.missedCount, state.nextOrderUid++);
      setFeedback(state, '顾客等急走啦！快接待下一位', 'error', 2.2);
    }
  }
}

export function tapFeedBuild(state) {
  if (state.feedStack.length >= FEED_DEMO_RECIPE.length) {
    state.feedStack = [FEED_DEMO_RECIPE[0]];
    state.feedMessage = '新汉堡开工！再点继续叠层';
    return { ok: true, completed: false, layer: FEED_DEMO_RECIPE[0], stackLen: 1 };
  }
  const nextLayer = FEED_DEMO_RECIPE[state.feedStack.length];
  state.feedStack.push(nextLayer);
  if (state.feedStack.length >= FEED_DEMO_RECIPE.length) {
    state.feedBurgersMade += 1;
    state.coins += 5;
    if (state.coins > state.bestCoins) state.bestCoins = state.coins;
    state.feedCelebrate = 1.4;
    state.feedMessage = '蟹黄堡完成！开业基金 +5 金币';
    return { ok: true, completed: true, layer: nextLayer, stackLen: state.feedStack.length, bonus: 5 };
  }
  const info = INGREDIENTS[nextLayer];
  state.feedMessage = '已加' + info.label + '（' + state.feedStack.length + '/' + FEED_DEMO_RECIPE.length + '层）';
  return { ok: true, completed: false, layer: nextLayer, stackLen: state.feedStack.length };
}

export function serializeProgress(state) {
  return {
    version: 1,
    bestCoins: state.bestCoins,
    highestClearedLevel: state.highestClearedLevel,
    unlockedToppings: state.unlockedToppings.slice(),
    unlockedEquipment: state.unlockedEquipment.slice(),
  };
}

export function mergeCloudProgress(state, record) {
  if (!record || typeof record !== 'object') throw new Error('无效云存档');
  if (typeof record.bestCoins !== 'number' || !Number.isFinite(record.bestCoins) || record.bestCoins < 0) {
    throw new Error('无效最高金币');
  }
  if (typeof record.highestClearedLevel !== 'number' || !Number.isFinite(record.highestClearedLevel) || record.highestClearedLevel < 0) {
    throw new Error('无效通关数');
  }
  const bestCoins = Math.floor(record.bestCoins);
  const highestClearedLevel = Math.min(LEVELS.length, Math.floor(record.highestClearedLevel));
  if (bestCoins > state.bestCoins) state.bestCoins = bestCoins;
  if (highestClearedLevel > state.highestClearedLevel) state.highestClearedLevel = highestClearedLevel;
  if (Array.isArray(record.unlockedToppings)) {
    for (let i = 0; i < record.unlockedToppings.length; i++) {
      const id = record.unlockedToppings[i];
      if (TOPPING_IDS.indexOf(id) !== -1 && state.unlockedToppings.indexOf(id) === -1) {
        state.unlockedToppings.push(id);
      }
    }
  }
  if (Array.isArray(record.unlockedEquipment)) {
    for (let i = 0; i < record.unlockedEquipment.length; i++) {
      const id = record.unlockedEquipment[i];
      if (id === 'double_grill' && state.unlockedEquipment.indexOf(id) === -1) {
        state.unlockedEquipment.push(id);
      }
    }
  }
}

export const gameState = createGameState();
