// 蟹黄堡餐厅 Web 版 — 核心玩法规则与状态机（零 DOM/Canvas 依赖，便于后续移植到 douyin/）

export const INGREDIENTS = Object.freeze({
  bun_bottom: Object.freeze({
    id: 'bun_bottom',
    label: '底面包',
    short: '底面包',
    station: 'tray',
    bonus: 0,
    color: '#e59a42',
  }),
  patty: Object.freeze({
    id: 'patty',
    label: '蟹黄肉饼',
    short: '肉饼',
    station: 'grill',
    bonus: 0,
    color: '#7a3b1e',
  }),
  lettuce: Object.freeze({
    id: 'lettuce',
    label: '生菜',
    short: '生菜',
    station: 'tray',
    bonus: 0,
    color: '#4ec953',
  }),
  cheese: Object.freeze({
    id: 'cheese',
    label: '芝士',
    short: '芝士',
    station: 'tray',
    bonus: 6,
    color: '#ffcc29',
  }),
  tomato: Object.freeze({
    id: 'tomato',
    label: '番茄片',
    short: '番茄',
    station: 'tray',
    bonus: 7,
    color: '#e83e36',
  }),
  sauce: Object.freeze({
    id: 'sauce',
    label: '秘制酱',
    short: '酱汁',
    station: 'sauce',
    bonus: 9,
    color: '#ff6f3c',
  }),
  bun_top: Object.freeze({
    id: 'bun_top',
    label: '顶面包',
    short: '顶面包',
    station: 'tray',
    bonus: 0,
    color: '#eba446',
  }),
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

// 固定三位海底顾客：派大星 / 蟹老板 / 章鱼哥（一次一位、随机刷新）
export const CUSTOMERS = Object.freeze([
  Object.freeze({
    id: 'patrick',
    kind: 'patrick',
    name: '派大星',
    greeting: '我要吃香喷喷的蟹黄堡！',
    happyText: '哇！太好吃啦！',
    accent: '#ff8da1',
  }),
  Object.freeze({
    id: 'mr_krabs',
    kind: 'mr_krabs',
    name: '蟹老板',
    greeting: '海绵宝宝，来个招牌蟹黄堡！',
    happyText: '真香！金币滚滚来！',
    accent: '#e63946',
  }),
  Object.freeze({
    id: 'squidward',
    kind: 'squidward',
    name: '章鱼哥',
    greeting: '快点，来一份简单的蟹黄堡。',
    happyText: '哼…味道还算不错。',
    accent: '#6dc4b5',
  }),
]);

export const CHEF_INFO = Object.freeze({
  id: 'chef_spongebob',
  name: '海绵宝宝',
  role: 'chef',
});

// 教学关唯一极简配方：配方数 = 1，步骤数 = 5（≤ 5）
export const TUTORIAL_RECIPE = Object.freeze({
  id: 'simple_krabby_patty',
  title: '简易蟹黄堡',
  required: Object.freeze(['bun_bottom', 'patty', 'lettuce', 'bun_top']),
  steps: Object.freeze(['bun_bottom', 'patty', 'lettuce', 'bun_top', 'serve']),
});

export const UPGRADES = Object.freeze([
  Object.freeze({ id: 'cheese', type: 'topping', label: '解锁芝士', cost: 25, bonus: 6 }),
  Object.freeze({ id: 'tomato', type: 'topping', label: '解锁番茄', cost: 45, bonus: 7 }),
  Object.freeze({ id: 'sauce', type: 'topping', label: '解锁秘制酱', cost: 65, bonus: 9 }),
]);

export const LEVELS = Object.freeze([
  Object.freeze({
    id: 1,
    name: '教学关',
    subtitle: '简易蟹黄堡',
    isTutorial: true,
    orderCount: 3,
    recipeCount: 1,
    maxSteps: 5,
    allowedToppings: Object.freeze(['lettuce']),
    timeLimit: null, // 教学关超时不判负
    basePrice: 18,
  }),
  Object.freeze({
    id: 2,
    name: '第2关',
    subtitle: '芝士双层热卖',
    isTutorial: false,
    orderCount: 5,
    recipeCount: 2,
    maxSteps: 6,
    allowedToppings: Object.freeze(['lettuce', 'cheese', 'tomato']),
    timeLimit: 90,
    basePrice: 24,
  }),
  Object.freeze({
    id: 3,
    name: '第3关',
    subtitle: '蟹黄堡高峰期',
    isTutorial: false,
    orderCount: 7,
    recipeCount: 3,
    maxSteps: 7,
    allowedToppings: Object.freeze(['lettuce', 'cheese', 'tomato', 'sauce']),
    timeLimit: 110,
    basePrice: 30,
  }),
]);

export function createSeededRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandomCustomer(rng, prevKind) {
  const fn = typeof rng === 'function' ? rng : Math.random;
  let chosen = CUSTOMERS[Math.floor(Math.min(0.999999, Math.max(0, fn())) * CUSTOMERS.length)];
  // 若连续两次抽到同一人，有 65% 概率重抽一次，让体验更活泼同时保持真随机分布
  if (prevKind && chosen.kind === prevKind && fn() < 0.65) {
    chosen = CUSTOMERS[Math.floor(Math.min(0.999999, Math.max(0, fn())) * CUSTOMERS.length)];
  }
  return chosen;
}

export function buildOrderForLevel(level, unlockedToppings, rng, prevCustomerKind, orderIndex) {
  const customer = pickRandomCustomer(rng, prevCustomerKind);
  if (level.isTutorial) {
    return {
      id: `L${level.id}-O${orderIndex + 1}`,
      title: TUTORIAL_RECIPE.title,
      customer,
      required: [...TUTORIAL_RECIPE.required],
      price: level.basePrice,
      served: false,
      patience: 1, // 教学关不扣减、永不判负
    };
  }

  const pool = level.allowedToppings.filter((t) => unlockedToppings.includes(t));
  const toppings = ['lettuce'];
  for (const extra of pool) {
    if (extra !== 'lettuce' && rng() > 0.35 && toppings.length < 3) {
      toppings.push(extra);
    }
  }
  const required = ['bun_bottom', 'patty', ...toppings, 'bun_top'];
  let price = level.basePrice;
  for (const t of toppings) {
    price += INGREDIENTS[t]?.bonus || 0;
  }
  return {
    id: `L${level.id}-O${orderIndex + 1}`,
    title: toppings.length >= 3 ? '豪华蟹黄堡' : toppings.includes('cheese') ? '芝士蟹黄堡' : '招牌蟹黄堡',
    customer,
    required,
    price,
    served: false,
    patience: 1,
  };
}

export function createInitialState(options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed : 20261216;
  const rng = createSeededRng(seed);
  const levelIndex = Number.isFinite(options.levelIndex) ? options.levelIndex : 0;
  const level = LEVELS[levelIndex] || LEVELS[0];
  const unlockedToppings = level.isTutorial ? ['lettuce'] : ['lettuce', 'cheese', 'tomato', 'sauce'];
  const order = buildOrderForLevel(level, unlockedToppings, rng, null, 0);

  return {
    seed,
    rng,
    levelIndex,
    level,
    phase: 'playing', // 'playing' | 'level_clear' | 'all_clear'
    coins: 0,
    totalServed: 0,
    levelServed: 0,
    combo: 0,
    elapsedSec: 0,
    timeLeftSec: level.timeLimit,
    unlockedToppings,
    currentOrder: order,
    assembly: [], // 已按序叠放的配料 id 数组
    griddleToasted: false,
    drinkReady: false,
    registerBonusTaken: false,
    chefMood: 'idle', // 'idle' | 'cooking' | 'happy' | 'oops'
    customerMood: 'waiting', // 'waiting' | 'happy' | 'impatient'
    customerEnterAnim: 1, // 0..1 入场动画
    feedback: {
      text: getStepHint(order, []),
      tone: 'guide', // 'guide' | 'ok' | 'warn' | 'gold'
      timer: 0,
    },
    particles: [],
    floatingTexts: [],
    shakeTarget: null,
    shakeTimer: 0,
    serveAnimTimer: 0,
    dirty: true,
  };
}

export function getExpectedNextAction(state) {
  if (!state || state.phase !== 'playing' || !state.currentOrder) return null;
  const req = state.currentOrder.required;
  const stepIdx = state.assembly.length;
  if (stepIdx < req.length) {
    return {
      type: 'ingredient',
      id: req[stepIdx],
      stepIndex: stepIdx + 1,
      totalSteps: req.length + 1,
    };
  }
  return {
    type: 'serve',
    id: 'serve',
    stepIndex: req.length + 1,
    totalSteps: req.length + 1,
  };
}

export function getStepHint(order, assembly) {
  if (!order) return '准备迎接下一位顾客！';
  const req = order.required;
  const idx = assembly.length;
  if (idx < req.length) {
    const nextId = req[idx];
    const ing = INGREDIENTS[nextId];
    const stepNo = idx + 1;
    if (nextId === 'patty') {
      return `第${stepNo}步：点击左侧【烤肉饼架】夹入烤肉饼`;
    }
    if (nextId === 'sauce') {
      return `第${stepNo}步：点击右侧【酱汁小台】挤上秘制酱`;
    }
    return `第${stepNo}步：点击底部【${ing.short}】放到组装台`;
  }
  return `第${req.length + 1}步：汉堡完成！点击【成品托盘】或【出餐窗口】出餐`;
}

export function isBurgerComplete(state) {
  if (!state || !state.currentOrder) return false;
  const req = state.currentOrder.required;
  if (state.assembly.length !== req.length) return false;
  for (let i = 0; i < req.length; i++) {
    if (state.assembly[i] !== req[i]) return false;
  }
  return true;
}

export function applyIngredientAction(state, ingredientId) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  const ing = INGREDIENTS[ingredientId];
  if (!ing) {
    return { ok: false, reason: 'unknown_ingredient' };
  }

  // 检查是否未解锁（芝士/番茄/酱汁在教学关处于锁定展示态）
  if (
    ['cheese', 'tomato', 'sauce'].includes(ingredientId) &&
    !state.unlockedToppings.includes(ingredientId)
  ) {
    state.chefMood = 'oops';
    state.shakeTarget = ingredientId;
    state.shakeTimer = 0.35;
    state.feedback = {
      text: `【${ing.short}】将在后续关卡解锁，本单按订单卡顺序来！`,
      tone: 'warn',
      timer: 1.8,
    };
    state.dirty = true;
    return { ok: false, reason: 'locked', blocked: true };
  }

  const expected = getExpectedNextAction(state);
  if (!expected || expected.type !== 'ingredient') {
    state.chefMood = 'oops';
    state.shakeTarget = ingredientId;
    state.shakeTimer = 0.35;
    state.feedback = {
      text: '汉堡已经做好啦！直接点【成品托盘】出餐吧！',
      tone: 'warn',
      timer: 1.8,
    };
    state.dirty = true;
    return { ok: false, reason: 'already_complete', blocked: true };
  }

  // 严格顺序校验：跳步必须被拦，且不消耗订单
  if (expected.id !== ingredientId) {
    const want = INGREDIENTS[expected.id];
    state.chefMood = 'oops';
    state.shakeTarget = ingredientId;
    state.shakeTimer = 0.38;
    state.feedback = {
      text: `顺序不对哦！请先放【${want.short}】（当前第${expected.stepIndex}步）`,
      tone: 'warn',
      timer: 2.0,
    };
    state.dirty = true;
    return { ok: false, reason: 'wrong_order', expected: expected.id, blocked: true };
  }

  // 成功叠放一层
  state.assembly.push(ingredientId);
  state.chefMood = 'cooking';
  state.feedback = {
    text: getStepHint(state.currentOrder, state.assembly),
    tone: 'ok',
    timer: 1.5,
  };
  state.dirty = true;
  return {
    ok: true,
    added: ingredientId,
    assemblyLength: state.assembly.length,
    complete: isBurgerComplete(state),
  };
}

export function applyGriddleAction(state) {
  if (state.phase !== 'playing') return { ok: false };
  state.griddleToasted = true;
  state.chefMood = 'cooking';
  state.feedback = {
    text: '铁板香烤滋滋作响！香气+1，继续完成订单吧',
    tone: 'ok',
    timer: 1.4,
  };
  state.dirty = true;
  return { ok: true };
}

export function applyDrinkAction(state) {
  if (state.phase !== 'playing') return { ok: false };
  state.drinkReady = !state.drinkReady;
  state.feedback = {
    text: state.drinkReady ? '冰爽可乐/雪碧已备好（本单出餐额外 +2 金币）' : '饮料杯已收起',
    tone: 'ok',
    timer: 1.5,
  };
  state.dirty = true;
  return { ok: true, drinkReady: state.drinkReady };
}

export function applyRegisterAction(state) {
  if (state.phase !== 'playing') return { ok: false };
  if (!state.registerBonusTaken) {
    state.registerBonusTaken = true;
    state.coins += 2;
    state.feedback = {
      text: '叮咚！收银机整理零钱小费 +2 金币',
      tone: 'gold',
      timer: 1.5,
    };
    state.dirty = true;
    return { ok: true, coinsAdded: 2 };
  }
  state.feedback = {
    text: '收银机已准备就绪，等汉堡出餐收款！',
    tone: 'guide',
    timer: 1.2,
  };
  state.dirty = true;
  return { ok: true, coinsAdded: 0 };
}

export function applyClearAction(state) {
  if (state.phase !== 'playing') return { ok: false };
  if (state.assembly.length === 0) {
    state.feedback = {
      text: '组装台还是空的，直接按订单加料即可！',
      tone: 'guide',
      timer: 1.2,
    };
    state.dirty = true;
    return { ok: false, reason: 'empty' };
  }
  state.assembly = [];
  state.chefMood = 'idle';
  state.feedback = {
    text: `已清理组装台。${getStepHint(state.currentOrder, state.assembly)}`,
    tone: 'guide',
    timer: 1.8,
  };
  state.dirty = true;
  return { ok: true };
}

export function applyServeAction(state) {
  if (state.phase !== 'playing' || !state.currentOrder) {
    return { ok: false, reason: 'not_playing' };
  }
  if (state.currentOrder.served) {
    return { ok: false, reason: 'already_served', blocked: true };
  }
  if (!isBurgerComplete(state)) {
    const expected = getExpectedNextAction(state);
    const want = expected && expected.type === 'ingredient' ? INGREDIENTS[expected.id] : null;
    state.chefMood = 'oops';
    state.shakeTarget = 'serve';
    state.shakeTimer = 0.35;
    state.feedback = {
      text: want ? `汉堡还没做完！还需要先放【${want.short}】` : '汉堡还没准备好！',
      tone: 'warn',
      timer: 1.8,
    };
    state.dirty = true;
    return { ok: false, reason: 'incomplete', blocked: true };
  }

  // 防重复出餐结算
  state.currentOrder.served = true;
  const drinkBonus = state.drinkReady ? 2 : 0;
  const earned = state.currentOrder.price + drinkBonus;
  state.coins += earned;
  state.totalServed += 1;
  state.levelServed += 1;
  state.combo += 1;
  state.chefMood = 'happy';
  state.customerMood = 'happy';
  state.serveAnimTimer = 0.75;

  const servedCustomer = state.currentOrder.customer;

  // 清空操作台并决定是否进入下一单或过关
  state.assembly = [];
  state.drinkReady = false;
  state.griddleToasted = false;
  state.registerBonusTaken = false;

  if (state.levelServed >= state.level.orderCount) {
    state.phase = state.levelIndex >= LEVELS.length - 1 ? 'all_clear' : 'level_clear';
    state.feedback = {
      text: `${servedCustomer.name}：${servedCustomer.happyText} (+${earned}金) 关卡完成！`,
      tone: 'gold',
      timer: 3.0,
    };
  } else {
    state.currentOrder = buildOrderForLevel(
      state.level,
      state.unlockedToppings,
      state.rng,
      servedCustomer.kind,
      state.levelServed
    );
    state.customerEnterAnim = 0;
    state.feedback = {
      text: `${servedCustomer.name}满意离开 +${earned}金！新顾客【${state.currentOrder.customer.name}】来了`,
      tone: 'gold',
      timer: 2.2,
    };
  }

  state.dirty = true;
  return {
    ok: true,
    earned,
    totalCoins: state.coins,
    phase: state.phase,
  };
}

export function advanceToNextLevel(state) {
  const nextIdx = Math.min(LEVELS.length - 1, state.levelIndex + 1);
  const nextLevel = LEVELS[nextIdx];
  state.levelIndex = nextIdx;
  state.level = nextLevel;
  state.phase = 'playing';
  state.levelServed = 0;
  state.timeLeftSec = nextLevel.timeLimit;
  state.assembly = [];
  state.drinkReady = false;
  state.griddleToasted = false;
  state.registerBonusTaken = false;
  // 自动解锁该关主打配料或允许已买配料
  for (const t of nextLevel.allowedToppings) {
    if (!state.unlockedToppings.includes(t)) {
      state.unlockedToppings.push(t);
    }
  }
  state.currentOrder = buildOrderForLevel(
    nextLevel,
    state.unlockedToppings,
    state.rng,
    state.currentOrder?.customer?.kind || null,
    0
  );
  state.chefMood = 'idle';
  state.customerMood = 'waiting';
  state.customerEnterAnim = 0;
  state.feedback = {
    text: `${nextLevel.name}开始！${getStepHint(state.currentOrder, [])}`,
    tone: 'guide',
    timer: 2.2,
  };
  state.dirty = true;
  return state;
}

export function resetGame(state) {
  const fresh = createInitialState({ seed: state.seed, levelIndex: 0 });
  Object.assign(state, fresh);
  return state;
}
