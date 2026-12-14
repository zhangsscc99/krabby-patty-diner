import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

import {
  BASE_COOK_SECONDS,
  CUSTOMERS,
  CUSTOMER_NAMES,
  DOUBLE_GRILL_COOK_SECONDS,
  INGREDIENTS,
  LEVELS,
  TOPPING_IDS,
  TUTORIAL_RECIPE,
  UPGRADES,
  advanceToNextLevel,
  buyUpgrade,
  clearPlate,
  createGameState,
  createSeededRng,
  generateOrder,
  getCookDuration,
  getCurrentLevel,
  getNextGuidedAction,
  isBurgerComplete,
  mergeCloudProgress,
  resetGame,
  retryCurrentLevel,
  serializeProgress,
  startLevel,
  tapBunBottom,
  tapBunTop,
  tapFeedBuild,
  tapGrill,
  tapServe,
  tapTopping,
  tickGame,
} from '../douyin/krabby-core.js';

import {
  DESIGN_H,
  DESIGN_W,
  MAX_PORTRAIT_ASPECT,
  MIN_HIT,
  computeDetailLayout,
  computeFeedLayout,
  rectInsideBox,
  rectInsideCanvas,
  rectsOverlap,
} from '../douyin/krabby-layout.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DOUYIN_DIR = path.join(REPO_ROOT, 'douyin');
const SCREENS_DIR = path.join(REPO_ROOT, 'docs', 'screens');

// 主厨可见性像素门禁阈值（详细理由见 docs/REPORT-L2.md）
const CHEF_NON_BG_MIN_RATIO = 0.25;
const CHEF_YELLOW_MIN_RATIO = 0.05;

// 辅助函数：按当前订单一步步做出完整汉堡并出餐
function completeCurrentOrder(state) {
  const order = state.currentOrder;
  assert.ok(order, '应存在当前订单');
  assert.equal(tapBunBottom(state).ok, true);
  assert.equal(tapGrill(state).ok, true);
  const cookTime = getCookDuration(state);
  let elapsed = 0;
  while (state.grill.status === 'cooking' && elapsed < cookTime + 1) {
    tickGame(state, 0.1);
    elapsed += 0.1;
  }
  assert.equal(state.grill.status, 'ready', '肉饼应在规定时间内煎熟');
  assert.equal(tapGrill(state).ok, true, '熟肉饼应成功装盘');
  for (const topping of order.toppings) {
    const res = tapTopping(state, topping);
    assert.equal(res.ok, true, '按订单加配料 ' + topping + ' 应成功');
  }
  assert.equal(tapBunTop(state).ok, true, '加齐配料后盖顶面包应成功');
  assert.equal(isBurgerComplete(state), true, '汉堡应处于可出餐状态');
  return tapServe(state);
}

// 零外部依赖 PNG 解码器（供主厨可见性像素门禁使用）
function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = buf.subarray(0, 8);
  assert.deepEqual(Array.from(sig), [137, 80, 78, 71, 13, 10, 26, 10], '应为有效 PNG 文件: ' + filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25];
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 4;
  const chunks = [];
  let pos = 8;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (type === 'IDAT') chunks.push(buf.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[rowStart + x];
      const a = x >= bpp ? out[outStart + x - bpp] : 0;
      const b = y > 0 ? out[outStart - stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[outStart - stride + x - bpp] : 0;
      let recon = v;
      if (filter === 1) recon = (v + a) & 255;
      else if (filter === 2) recon = (v + b) & 255;
      else if (filter === 3) recon = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        recon = (v + pr) & 255;
      }
      out[outStart + x] = recon;
    }
  }
  return { width, height, bpp, data: out };
}

test('1. 订单数据结构：每单 required 非空，正面写清要加什么', () => {
  const rng = createSeededRng(42);
  for (const level of LEVELS) {
    for (let seq = 0; seq < level.orderCount; seq++) {
      const order = generateOrder(level, TOPPING_IDS, seq, seq + 1, rng);
      assert.ok(Array.isArray(order.required), 'required 必须是数组');
      assert.ok(order.required.length >= 4, '至少包含底面包、肉饼、1种配料、顶面包');
      assert.equal(order.required[0], 'bun_bottom');
      assert.equal(order.required[1], 'patty');
      assert.equal(order.required[order.required.length - 1], 'bun_top');
      assert.ok(order.toppings.length >= 1, '必须至少有 1 种中间配料');
      assert.ok(order.price > 0, '单价必须为正数');
      assert.ok(CUSTOMER_NAMES.includes(order.customerName), '订单必须关联固定三位顾客之一');
      for (const id of order.required) {
        assert.ok(INGREDIENTS[id], '配料必须在 INGREDIENTS 表中: ' + id);
        assert.ok(typeof INGREDIENTS[id].label === 'string' && INGREDIENTS[id].label.length > 0);
      }
      const restrictedOrder = generateOrder(level, ['lettuce'], seq, 100 + seq, rng);
      for (const top of restrictedOrder.toppings) {
        assert.equal(top, 'lettuce', '仅解锁生菜时不得生成未解锁配料');
      }
    }
  }
});

test('2. 步骤顺序与忌口校验：做错必须被拦，且拦截不消耗订单', () => {
  const state = createGameState();
  state.unlockedToppings.push('cheese');
  const firstOrderUid = state.currentOrder.uid;
  const initialServed = state.servedCount;

  assert.equal(tapTopping(state, 'lettuce').ok, false);
  assert.equal(tapBunTop(state).ok, false);
  assert.equal(tapServe(state).ok, false);
  assert.equal(state.currentOrder.uid, firstOrderUid, '拦截不得消耗订单');
  assert.equal(state.servedCount, initialServed);

  assert.equal(tapGrill(state).ok, true);
  for (let i = 0; i < 20; i++) tickGame(state, 0.1);
  assert.equal(state.grill.status, 'ready');
  const earlyPatty = tapGrill(state);
  assert.equal(earlyPatty.ok, false);
  assert.equal(earlyPatty.reason, 'need_bun_bottom');
  assert.equal(state.grill.status, 'ready', '被拦后熟肉饼不应丢失');
  assert.equal(state.currentOrder.uid, firstOrderUid);

  assert.equal(tapBunBottom(state).ok, true);
  const noPattyLettuce = tapTopping(state, 'lettuce');
  assert.equal(noPattyLettuce.ok, false);
  assert.equal(noPattyLettuce.reason, 'need_patty');
  assert.equal(tapBunTop(state).ok, false);

  assert.equal(tapGrill(state).ok, true);
  const unwanted = tapTopping(state, 'cheese');
  assert.equal(unwanted.ok, false);
  assert.equal(unwanted.reason, 'unwanted_ingredient');
  assert.equal(state.plate.includes('cheese'), false);
  assert.equal(state.currentOrder.uid, firstOrderUid);

  const missingTop = tapBunTop(state);
  assert.equal(missingTop.ok, false);
  assert.equal(missingTop.reason, 'missing_toppings');
  assert.equal(state.currentOrder.uid, firstOrderUid);

  assert.equal(tapTopping(state, 'lettuce').ok, true);
  const dup = tapTopping(state, 'lettuce');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_ingredient');
  assert.equal(state.currentOrder.uid, firstOrderUid);

  assert.equal(tapServe(state).ok, false);
  assert.equal(state.currentOrder.uid, firstOrderUid);
  assert.equal(state.coins, 0);
});

test('3. 出餐结算：金币按订单价值单调增加，重复出餐不能重复加钱', () => {
  const state = createGameState();
  const prevCoins = state.coins;
  const firstOrder = state.currentOrder;
  const expectedPrice = firstOrder.price;

  const serve1 = completeCurrentOrder(state);
  assert.equal(serve1.ok, true);
  assert.equal(serve1.earned, expectedPrice);
  assert.equal(state.coins, prevCoins + expectedPrice, '金币应精确增加订单价值');
  assert.ok(state.coins > prevCoins, '金币应单调增加');
  assert.equal(firstOrder.served, true);

  const coinsAfterFirst = state.coins;
  assert.equal(tapServe(state).ok, false);
  assert.equal(state.coins, coinsAfterFirst, '空盘重复点出餐不能加钱');

  state.currentOrder = firstOrder;
  state.plate = firstOrder.required.slice();
  const replayServe = tapServe(state);
  assert.equal(replayServe.ok, false);
  assert.equal(replayServe.reason, 'already_served');
  assert.equal(state.coins, coinsAfterFirst, '已出餐订单绝不能重复加钱');
});

test('4. 关卡难度曲线：第 N+1 关单数与配料种类均不弱于第 N 关', () => {
  assert.ok(LEVELS.length >= 3, '应保留多关卡数据结构以支持经营递增');
  for (let i = 0; i < LEVELS.length - 1; i++) {
    const curr = LEVELS[i];
    const next = LEVELS[i + 1];
    assert.ok(next.orderCount >= curr.orderCount, `第${next.id}关单数不得弱于第${curr.id}关`);
    assert.ok(next.allowedToppings.length >= curr.allowedToppings.length, `第${next.id}关配料种类不得弱于第${curr.id}关`);
    assert.ok(
      next.orderCount > curr.orderCount || next.allowedToppings.length > curr.allowedToppings.length,
      `第${next.id}关至少有一项难度指标严格高于第${curr.id}关`
    );
    if (!curr.isTutorial && !next.isTutorial) {
      assert.ok(next.patienceLimit <= curr.patienceLimit, '正式关顾客耐心应逐关收紧');
    }
  }
});

test('5. 状态复位：重开一局后金币、煎锅、餐盘、解锁、订单全部回到初始值', () => {
  const state = createGameState();
  for (let i = 0; i < LEVELS[0].orderCount; i++) {
    completeCurrentOrder(state);
  }
  assert.equal(state.phase, 'level_clear');
  assert.equal(buyUpgrade(state, 'cheese').ok, true);
  advanceToNextLevel(state);
  tapBunBottom(state);
  tapGrill(state);
  tickGame(state, 0.5);
  assert.ok(state.coins > 0);
  assert.equal(state.levelIndex, 1);
  assert.equal(state.grill.status, 'cooking');
  assert.ok(state.plate.length > 0);

  resetGame(state);
  assert.equal(state.coins, 0);
  assert.equal(state.levelCoins, 0);
  assert.equal(state.levelIndex, 0);
  assert.equal(state.phase, 'playing');
  assert.deepEqual(state.unlockedToppings, ['lettuce']);
  assert.deepEqual(state.unlockedEquipment, []);
  assert.equal(state.grill.status, 'empty');
  assert.equal(state.grill.progress, 0);
  assert.deepEqual(state.plate, []);
  assert.equal(state.servedCount, 0);
  assert.equal(state.missedCount, 0);
  assert.ok(state.currentOrder && state.currentOrder.served === false);

  startLevel(state, 1);
  for (let i = 0; i < 1200 && state.phase === 'playing'; i++) tickGame(state, 0.1);
  assert.equal(state.phase, 'level_fail', '正式关超时应进入 level_fail');
  retryCurrentLevel(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.grill.status, 'empty');
  assert.deepEqual(state.plate, []);
  assert.equal(state.servedCount, 0);
  assert.equal(state.timeLeft, LEVELS[1].timeLimit);
});

test('6. 顾客池与随机刷新断言：恰为 {派大星, 蟹老板, 章鱼哥}，连续 20 单三位全出现且非固定循环', () => {
  const expectedSet = new Set(['派大星', '蟹老板', '章鱼哥']);
  const actualSet = new Set(CUSTOMERS.map((c) => c.name));
  assert.equal(CUSTOMERS.length, 3, '顾客池应恰有 3 位顾客');
  assert.deepEqual(actualSet, expectedSet, '顾客池名称集合必须恰为 {派大星, 蟹老板, 章鱼哥}');

  // 固定 seed 抽样 20 单
  const rng = createSeededRng(20261214);
  const seqNames = [];
  for (let i = 0; i < 20; i++) {
    const order = generateOrder(LEVELS[0], ['lettuce'], i, i + 1, rng);
    assert.ok(expectedSet.has(order.customerName), '生成顾客必须在指定 3 人池内');
    seqNames.push(order.customerName);
  }
  const seen = new Set(seqNames);
  assert.ok(seen.size >= 2, '连续 20 单应至少出现 2 种不同顾客');
  assert.deepEqual(seen, expectedSet, '连续 20 单应出现派大星、蟹老板、章鱼哥三位全部顾客');

  // 确认不是固定模 3 循环顺序
  let isFixedCycle = true;
  for (let i = 3; i < seqNames.length; i++) {
    if (seqNames[i] !== seqNames[i - 3]) {
      isFixedCycle = false;
      break;
    }
  }
  assert.equal(isFixedCycle, false, '顾客刷新应为随机而非固定 3 人循环');
});

test('7. 教学关断言：默认入口、配方数 === 1、步骤数 ≤ 5、超时不判失败、可一口气通关', () => {
  const state = createGameState();
  const tutorial = getCurrentLevel(state);
  assert.equal(state.levelIndex, 0, '默认入口必须是第 1 关（教学关）');
  assert.equal(tutorial.isTutorial, true);
  assert.equal(tutorial.recipeCount, 1, '教学关配方数必须 === 1');
  assert.ok(tutorial.maxSteps <= 5, '教学关步骤数必须 ≤ 5');
  assert.ok(TUTORIAL_RECIPE.steps.length <= 5, '教学关引导步骤数必须 ≤ 5');
  assert.ok(TUTORIAL_RECIPE.required.length <= 5, '教学关汉堡配料层数必须 ≤ 5');
  assert.equal(tutorial.timeLimit, null, '教学关不设总时长失败惩罚');
  assert.equal(tutorial.patienceLimit, null, '教学关不设耐心失败惩罚');

  // 连续生成 20 单教学订单，配方集合大小必须恒为 1 且每单步骤 ≤ 5
  const rng = createSeededRng(99);
  const recipeSignatures = new Set();
  for (let i = 0; i < 20; i++) {
    const order = generateOrder(tutorial, TOPPING_IDS, i, i + 1, rng);
    recipeSignatures.add(order.required.join('|'));
    assert.ok(order.stepCount <= 5, `教学单步骤数 ${order.stepCount} 不得超过 5`);
  }
  assert.equal(recipeSignatures.size, 1, '教学关所有订单必须为唯一一种简单汉堡配方');

  // 长时间超时挂机不判失败
  for (let i = 0; i < 1200; i++) tickGame(state, 0.1);
  assert.equal(state.phase, 'playing', '教学关挂机超时不得判失败');

  // 一口气按引导步骤通关教学关
  for (let i = 0; i < tutorial.orderCount; i++) {
    assert.equal(getNextGuidedAction(state).action, 'bun_bottom');
    const res = completeCurrentOrder(state);
    assert.equal(res.ok, true);
  }
  assert.equal(state.phase, 'level_clear', '教学关应能一口气顺利通关');
});

test('8. 竖屏比例、四区域自上而下不重叠与热区 ≥ 88×88 断言', () => {
  // 8.1 竖屏画布宽高比 <= 0.70，且与 main.js 常量一致
  assert.ok(DESIGN_W / DESIGN_H <= MAX_PORTRAIT_ASPECT, `逻辑画布宽高比 ${DESIGN_W / DESIGN_H} 必须 ≤ ${MAX_PORTRAIT_ASPECT}`);
  const mainSrc = fs.readFileSync(path.join(DOUYIN_DIR, 'main.js'), 'utf8');
  const wMatch = mainSrc.match(/const\s+W\s*=\s*(\d+)/);
  const hMatch = mainSrc.match(/const\s+H\s*=\s*(\d+)/);
  assert.ok(wMatch && hMatch, 'main.js 必须声明画布逻辑宽高 W/H');
  assert.equal(Number(wMatch[1]), DESIGN_W);
  assert.equal(Number(hMatch[1]), DESIGN_H);
  assert.ok(Number(wMatch[1]) / Number(hMatch[1]) <= 0.70, 'main.js 画布宽高比必须 ≤ 0.70');

  const testBoxes = [
    { name: '保守安全区 FALLBACK', box: { left: 56, top: 196, right: 576, bottom: 1170 } },
    { name: '标准详情安全区', box: { left: 32, top: 150, right: 644, bottom: 1420 } },
    { name: '模拟器实测详情安全区', box: { left: 55, top: 200, right: 639, bottom: 1523 } },
    { name: '紧凑小屏安全区', box: { left: 40, top: 200, right: 440, bottom: 960 } },
  ];

  function assertValidHitboxes(hitboxes, box, label) {
    assert.ok(hitboxes.length > 0, label + ' 至少应有 1 个可点热区');
    for (let i = 0; i < hitboxes.length; i++) {
      const r = hitboxes[i];
      assert.ok(r.w >= MIN_HIT, `${label} 热区 ${r.id} 宽度 ${r.w} < ${MIN_HIT}`);
      assert.ok(r.h >= MIN_HIT, `${label} 热区 ${r.id} 高度 ${r.h} < ${MIN_HIT}`);
      assert.equal(rectInsideBox(r, box), true, `${label} 热区 ${r.id} 超出安全区`);
      for (let j = i + 1; j < hitboxes.length; j++) {
        assert.equal(rectsOverlap(r, hitboxes[j]), false, `${label} 热区 ${r.id} 与 ${hitboxes[j].id} 重叠`);
      }
    }
  }

  for (const item of testBoxes) {
    const feedLayout = computeFeedLayout(item.box);
    assertValidHitboxes(feedLayout.hitboxes, item.box, `Feed/${item.name}`);

    for (const isTutorial of [true, false]) {
      const layout = computeDetailLayout(item.box, 'playing', { isTutorial });
      const tag = `Detail(playing,tut=${isTutorial})/${item.name}`;
      assertValidHitboxes(layout.hitboxes, item.box, tag);

      // 四区域存在且 y 区间自上而下严格递进不重叠（容差 ≤ 2px）
      const { statusBar, customerZone, stoveZone, trayZone } = layout.zones;
      assert.ok(statusBar && customerZone && stoveZone && trayZone, `${tag} 必须包含四个主区域`);
      assert.ok(statusBar.y + statusBar.h <= customerZone.y + 2, `${tag} 状态条与顾客区重叠`);
      assert.ok(customerZone.y + customerZone.h <= stoveZone.y + 2, `${tag} 顾客区与灶台区重叠`);
      assert.ok(stoveZone.y + stoveZone.h <= trayZone.y + 2, `${tag} 灶台区与底部托盘重叠`);

      // 禁止左右两主栏横版布局：四主区域满宽堆叠，且区域内横向元素宽度比 ≤ 3:1
      assert.equal(statusBar.w, customerZone.w);
      assert.equal(customerZone.w, stoveZone.w);
      assert.equal(stoveZone.w, trayZone.w);
      const custOrderRatio = Math.max(layout.orderCardRect.w / layout.customerRect.w, layout.customerRect.w / layout.orderCardRect.w);
      assert.ok(custOrderRatio <= 3, `${tag} 顾客与订单卡宽度比 ${custOrderRatio} 超过 3:1`);
      const stoveWidths = [layout.grillRect.w, layout.plateRect.w, layout.chefRect.w];
      const stoveRatio = Math.max(...stoveWidths) / Math.min(...stoveWidths);
      assert.ok(stoveRatio <= 3, `${tag} 灶台横向带宽度比 ${stoveRatio} 超过 3:1`);
    }

    for (const phase of ['level_clear', 'all_clear', 'level_fail']) {
      const settleLayout = computeDetailLayout(item.box, phase, { isTutorial: true });
      assertValidHitboxes(settleLayout.hitboxes, item.box, `Detail(${phase})/${item.name}`);
    }
  }
});

test('9. 角色与主厨布局断言：海绵宝宝在灶台侧常驻可见、顾客在柜台侧，均不与订单卡/托盘/热区重叠', () => {
  const testBoxes = [
    { name: '保守安全区', box: { left: 56, top: 196, right: 576, bottom: 1170 } },
    { name: '模拟器详情安全区', box: { left: 55, top: 200, right: 639, bottom: 1523 } },
    { name: '紧凑小屏安全区', box: { left: 40, top: 200, right: 440, bottom: 960 } },
  ];

  for (const item of testBoxes) {
    for (const isTutorial of [true, false]) {
      const layout = computeDetailLayout(item.box, 'playing', { isTutorial });
      const chef = layout.actors.find((a) => a.role === 'chef');
      const customer = layout.actors.find((a) => a.role === 'customer');
      assert.ok(chef, `${item.name} 详情页 Actor 集合必须包含主厨`);
      assert.ok(customer, `${item.name} 详情页 Actor 集合必须包含当前顾客`);
      assert.equal(chef.name, '海绵宝宝');
      assert.equal(chef.side, 'stove', '主厨必须位于灶台侧');
      assert.equal(chef.facing, 'up', '主厨必须面向上（面向柜台与顾客）');
      assert.equal(customer.side, 'counter', '顾客必须位于柜台侧');
      assert.equal(customer.facing, 'down', '顾客必须面向下（面向灶台与主厨）');

      // 空间相对位置：顾客在柜台上侧，主厨在灶台同横向带
      assert.ok(customer.rect.y + customer.rect.h < chef.rect.y, '顾客应严格位于灶台/主厨上方');
      assert.ok(chef.rect.y >= layout.zones.stoveZone.y - 0.01, '主厨必须在灶台横向带内');
      assert.ok(chef.rect.y + chef.rect.h <= layout.zones.stoveZone.y + layout.zones.stoveZone.h + 0.01);

      // 主厨包围盒完全在画布与安全区内，且不与订单卡、底部托盘、餐盘或任意可点热区重叠
      assert.equal(rectInsideCanvas(chef.rect, DESIGN_W, DESIGN_H), true, '主厨必须完全落在画布内');
      assert.equal(rectInsideBox(chef.rect, item.box), true, '主厨必须完全落在安全区内');
      assert.equal(rectsOverlap(chef.rect, layout.zones.trayZone), false, '主厨不得被底部食材托盘遮挡');
      assert.equal(rectsOverlap(chef.rect, layout.orderCardRect), false, '主厨不得与订单卡重叠');
      assert.equal(rectsOverlap(chef.rect, layout.plateRect), false, '主厨不得与汉堡餐盘重叠');
      assert.equal(rectsOverlap(customer.rect, layout.orderCardRect), false, '顾客不得与订单卡重叠');
      for (const hb of layout.hitboxes) {
        assert.equal(rectsOverlap(chef.rect, hb), false, `主厨不得压住可点热区 ${hb.id}`);
        assert.equal(rectsOverlap(customer.rect, hb), false, `顾客不得压住可点热区 ${hb.id}`);
      }
    }

    // 结算态主厨同样常驻可见、不被结算面板或按钮覆盖
    for (const phase of ['level_clear', 'all_clear', 'level_fail']) {
      const settle = computeDetailLayout(item.box, phase, { isTutorial: true });
      const chef = settle.actors.find((a) => a.role === 'chef');
      assert.ok(chef, `${phase} 结算态主厨必须依然在 Actor 集合中`);
      assert.equal(rectInsideCanvas(chef.rect, DESIGN_W, DESIGN_H), true);
      assert.equal(rectInsideBox(chef.rect, item.box), true);
      assert.equal(rectsOverlap(chef.rect, settle.summaryRect), false, `${phase} 结算面板不得覆盖主厨`);
      for (const hb of settle.hitboxes) {
        assert.equal(rectsOverlap(chef.rect, hb), false, `${phase} 按钮 ${hb.id} 不得覆盖主厨`);
      }
    }
  }
});

test('10. 主厨可见性像素门禁：详情页截图中海绵宝宝包围盒内非背景像素占比达标', () => {
  const detailShots = [
    path.join(SCREENS_DIR, '02-tutorial-step1.png'),
    path.join(SCREENS_DIR, '03-serve-settlement.png'),
  ];

  // 与模拟器详情视口（390×844, safeArea {30,108,346,824}）保持一致的映射
  const W = 390;
  const H = 844;
  const scale = Math.min(W / DESIGN_W, H / DESIGN_H);
  const ox = (W - DESIGN_W * scale) / 2;
  const oy = (H - DESIGN_H * scale) / 2;
  const toDesign = (x, y) => ({ x: (x - ox) / scale, y: (y - oy) / scale });
  const a = toDesign(30, 108);
  const b = toDesign(346, 824);
  const box = {
    left: Math.max(0, a.x),
    top: Math.max(0, a.y),
    right: Math.min(DESIGN_W, b.x),
    bottom: Math.min(DESIGN_H, b.y),
  };
  const layout = computeDetailLayout(box, 'playing', { isTutorial: true });
  const cr = layout.chefRect;

  for (const shotPath of detailShots) {
    assert.ok(fs.existsSync(shotPath), '缺少详情页验收截图: ' + shotPath);
    const img = decodePng(shotPath);
    // 定位模拟器手机视口在整张证据图中的边界
    let minX = img.width;
    let maxX = 0;
    let minY = img.height;
    let maxY = 0;
    const scanMaxY = Math.floor(img.height * 0.9);
    for (let y = 0; y < scanMaxY; y++) {
      for (let x = 0; x < img.width; x++) {
        const idx = (y * img.width + x) * img.bpp;
        if (img.data[idx] < 245 || img.data[idx + 1] < 245 || img.data[idx + 2] < 245) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const phoneW = maxX - minX + 1;
    const phoneH = maxY - minY + 1;
    assert.ok(phoneW / phoneH <= MAX_PORTRAIT_ASPECT, `截图手机视口比例 ${phoneW / phoneH} 必须为竖屏 ≤ ${MAX_PORTRAIT_ASPECT}`);

    const x0 = Math.round(minX + ((cr.x * scale + ox) / W) * phoneW);
    const y0 = Math.round(minY + ((cr.y * scale + oy) / H) * phoneH);
    const x1 = Math.round(minX + (((cr.x + cr.w) * scale + ox) / W) * phoneW);
    const y1 = Math.round(minY + (((cr.y + cr.h) * scale + oy) / H) * phoneH);

    // 取主厨框内左上角背景像素作为基准色
    const bgIdx = ((y0 + 12) * img.width + (x0 + 12)) * img.bpp;
    const bgR = img.data[bgIdx];
    const bgG = img.data[bgIdx + 1];
    const bgB = img.data[bgIdx + 2];

    let total = 0;
    let nonBg = 0;
    let yellowPx = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = (y * img.width + x) * img.bpp;
        const r = img.data[idx];
        const g = img.data[idx + 1];
        const bl = img.data[idx + 2];
        total++;
        if (Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(bl - bgB) > 36) nonBg++;
        if (r > 210 && g > 175 && bl < 115) yellowPx++;
      }
    }
    const nonBgRatio = nonBg / total;
    const yellowRatio = yellowPx / total;
    assert.ok(
      nonBgRatio >= CHEF_NON_BG_MIN_RATIO,
      `${path.basename(shotPath)} 主厨包围盒非背景像素占比 ${(nonBgRatio * 100).toFixed(2)}% 低于门禁阈值 ${CHEF_NON_BG_MIN_RATIO * 100}%`
    );
    assert.ok(
      yellowRatio >= CHEF_YELLOW_MIN_RATIO,
      `${path.basename(shotPath)} 主厨海绵宝宝标志性黄色像素占比 ${(yellowRatio * 100).toFixed(2)}% 低于阈值 ${CHEF_YELLOW_MIN_RATIO * 100}%`
    );
  }
});

test('11. 一局可玩通端到端模拟：教学关 → 解锁配料与设备 → 正式关通关 + Feed 单击与云存档', () => {
  const state = createGameState();
  for (let i = 0; i < LEVELS[0].orderCount; i++) {
    assert.equal(completeCurrentOrder(state).ok, true);
  }
  assert.equal(state.phase, 'level_clear');
  assert.equal(state.coins, 45);

  assert.equal(buyUpgrade(state, 'cheese').ok, true);
  assert.equal(state.coins, 15);
  assert.ok(state.unlockedToppings.includes('cheese'));

  advanceToNextLevel(state);
  assert.equal(state.levelIndex, 1);
  tapBunBottom(state);
  assert.equal(clearPlate(state).ok, true);
  assert.deepEqual(state.plate, []);

  for (let i = 0; i < LEVELS[1].orderCount; i++) {
    assert.equal(completeCurrentOrder(state).ok, true);
  }
  assert.equal(state.phase, 'level_clear');

  if (state.coins >= UPGRADES.find((u) => u.id === 'tomato').cost) {
    assert.equal(buyUpgrade(state, 'tomato').ok, true);
  }
  advanceToNextLevel(state);
  for (let i = 0; i < LEVELS[2].orderCount; i++) {
    assert.equal(completeCurrentOrder(state).ok, true);
  }
  assert.equal(state.phase, 'level_clear');

  assert.equal(buyUpgrade(state, 'double_grill').ok, true);
  assert.equal(getCookDuration(state), DOUBLE_GRILL_COOK_SECONDS);
  assert.ok(DOUBLE_GRILL_COOK_SECONDS < BASE_COOK_SECONDS);

  advanceToNextLevel(state);
  for (let i = 0; i < LEVELS[3].orderCount; i++) {
    assert.equal(completeCurrentOrder(state).ok, true);
  }
  assert.equal(state.phase, 'all_clear');

  const beforeCoins = state.coins;
  let completedFeed = false;
  for (let k = 0; k < 5; k++) {
    if (tapFeedBuild(state).completed) completedFeed = true;
  }
  assert.equal(completedFeed, true);
  assert.ok(state.coins > beforeCoins);

  const snap = serializeProgress(state);
  const restored = createGameState();
  mergeCloudProgress(restored, snap);
  assert.equal(restored.bestCoins, state.bestCoins);
  assert.equal(restored.highestClearedLevel, LEVELS.length);
  assert.ok(restored.unlockedEquipment.includes('double_grill'));
});

test('12. 静态约束守卫：双场景拆分、零 ctx.clip()、零外链、零图片素材与无玩家文本录入', () => {
  assert.ok(fs.existsSync(path.join(DOUYIN_DIR, 'scenes', 'feed.js')));
  assert.ok(fs.existsSync(path.join(DOUYIN_DIR, 'scenes', 'detail.js')));

  // 确认 douyin/ 下未引入任何图片素材文件（全部程序化矢量绘制）
  const imgExt = /\.(png|jpe?g|webp|gif|svg|bmp)$/i;
  function scanDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name === '.douyin-interact-bridge-cli' || ent.name === '.dy') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) scanDir(full);
      else assert.equal(imgExt.test(ent.name), false, '禁止引入图片素材文件: ' + full);
    }
  }
  scanDir(DOUYIN_DIR);

  const jsFiles = [
    'main.js',
    'krabby-core.js',
    'krabby-layout.js',
    'krabby-bake.js',
    'krabby-render.js',
    'cloud-progress.js',
    'pointer-coordinates.js',
    'layer-cache.js',
    'scenes/feed.js',
    'scenes/detail.js',
  ];

  for (const rel of jsFiles) {
    const raw = fs.readFileSync(path.join(DOUYIN_DIR, rel), 'utf8');
    const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    assert.equal(/\.\s*clip\s*\(/.test(codeOnly), false, `${rel} 禁止调用 ctx.clip()`);
    assert.equal(/https?:\/\//.test(raw), false, `${rel} 禁止外链 URL`);
    assert.equal(/prompt\s*\(|createElement\s*\(\s*['"](input|textarea)['"]\s*\)/i.test(codeOnly), false, `${rel} 禁止玩家文本录入`);
  }
});
