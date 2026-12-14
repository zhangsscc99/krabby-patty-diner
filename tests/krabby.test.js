import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BASE_COOK_SECONDS,
  DOUBLE_GRILL_COOK_SECONDS,
  INGREDIENTS,
  LEVELS,
  TOPPING_IDS,
  UPGRADES,
  advanceToNextLevel,
  buyUpgrade,
  clearPlate,
  createGameState,
  generateOrder,
  getCookDuration,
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
  MIN_HIT,
  computeDetailLayout,
  computeFeedLayout,
  rectInsideBox,
  rectsOverlap,
} from '../douyin/krabby-layout.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DOUYIN_DIR = path.join(REPO_ROOT, 'douyin');

// 辅助函数：按当前订单一步步做出完整汉堡并出餐
function completeCurrentOrder(state) {
  const order = state.currentOrder;
  assert.ok(order, '应存在当前订单');
  assert.equal(tapBunBottom(state).ok, true);
  assert.equal(tapGrill(state).ok, true);
  // 推进煎锅直到肉饼熟透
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

test('1. 订单数据结构：每单 required 非空，正面写清要加什么', () => {
  for (const level of LEVELS) {
    for (let seq = 0; seq < level.orderCount; seq++) {
      const order = generateOrder(level, TOPPING_IDS, seq, seq + 1);
      assert.ok(Array.isArray(order.required), 'required 必须是数组');
      assert.ok(order.required.length >= 4, '至少包含底面包、肉饼、1种配料、顶面包');
      assert.equal(order.required[0], 'bun_bottom');
      assert.equal(order.required[1], 'patty');
      assert.equal(order.required[order.required.length - 1], 'bun_top');
      assert.ok(order.toppings.length >= 1, '必须至少有 1 种中间配料');
      assert.ok(order.price > 0, '单价必须为正数');
      // 每一项都在 INGREDIENTS 中有明确的正面中文名称
      for (const id of order.required) {
        assert.ok(INGREDIENTS[id], '配料必须在 INGREDIENTS 表中: ' + id);
        assert.ok(typeof INGREDIENTS[id].label === 'string' && INGREDIENTS[id].label.length > 0);
      }
      // 订单里不得出现未解锁的配料
      const restrictedOrder = generateOrder(level, ['lettuce'], seq, 100 + seq);
      for (const top of restrictedOrder.toppings) {
        assert.equal(top, 'lettuce', '仅解锁生菜时不得生成未解锁配料');
      }
    }
  }
});

test('2. 步骤顺序与忌口校验：做错必须被拦，且拦截不消耗订单', () => {
  const state = createGameState();
  // 解锁芝士以便测试第 1 关（只点生菜）时的忌口拦截
  state.unlockedToppings.push('cheese');
  const firstOrderUid = state.currentOrder.uid;
  const initialServed = state.servedCount;

  // 2.1 空盘时先加生菜 / 顶面包 / 出餐 → 全拦
  assert.equal(tapTopping(state, 'lettuce').ok, false);
  assert.equal(tapBunTop(state).ok, false);
  assert.equal(tapServe(state).ok, false);
  assert.equal(state.currentOrder.uid, firstOrderUid, '拦截不得消耗订单');
  assert.equal(state.servedCount, initialServed);

  // 2.2 煎熟肉饼但未放底面包 → 装盘被拦且熟肉饼保留在锅中
  assert.equal(tapGrill(state).ok, true);
  for (let i = 0; i < 20; i++) tickGame(state, 0.1);
  assert.equal(state.grill.status, 'ready');
  const earlyPatty = tapGrill(state);
  assert.equal(earlyPatty.ok, false);
  assert.equal(earlyPatty.reason, 'need_bun_bottom');
  assert.equal(state.grill.status, 'ready', '被拦后熟肉饼不应丢失');
  assert.equal(state.currentOrder.uid, firstOrderUid);

  // 2.3 放底面包但还没放肉饼 → 加生菜/盖顶面包被拦
  assert.equal(tapBunBottom(state).ok, true);
  const noPattyLettuce = tapTopping(state, 'lettuce');
  assert.equal(noPattyLettuce.ok, false);
  assert.equal(noPattyLettuce.reason, 'need_patty');
  assert.equal(tapBunTop(state).ok, false);

  // 2.4 放熟肉饼后，加顾客没点的芝士（忌口）→ 被拦，不放上盘也不消耗订单
  assert.equal(tapGrill(state).ok, true);
  const unwanted = tapTopping(state, 'cheese');
  assert.equal(unwanted.ok, false);
  assert.equal(unwanted.reason, 'unwanted_ingredient');
  assert.equal(state.plate.includes('cheese'), false);
  assert.equal(state.currentOrder.uid, firstOrderUid);

  // 2.5 还没加生菜就盖顶面包 → 被拦
  const missingTop = tapBunTop(state);
  assert.equal(missingTop.ok, false);
  assert.equal(missingTop.reason, 'missing_toppings');
  assert.equal(state.currentOrder.uid, firstOrderUid);

  // 2.6 加生菜后再重复加生菜 → 被拦
  assert.equal(tapTopping(state, 'lettuce').ok, true);
  const dup = tapTopping(state, 'lettuce');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_ingredient');
  assert.equal(state.currentOrder.uid, firstOrderUid);

  // 2.7 没封顶就出餐 → 被拦
  assert.equal(tapServe(state).ok, false);
  assert.equal(state.currentOrder.uid, firstOrderUid);
  assert.equal(state.coins, 0);
});

test('3. 出餐结算：金币按订单价值单调增加，重复出餐不能重复加钱', () => {
  const state = createGameState();
  let prevCoins = state.coins;
  const firstOrder = state.currentOrder;
  const expectedPrice = firstOrder.price;

  const serve1 = completeCurrentOrder(state);
  assert.equal(serve1.ok, true);
  assert.equal(serve1.earned, expectedPrice);
  assert.equal(state.coins, prevCoins + expectedPrice, '金币应精确增加订单价值');
  assert.ok(state.coins > prevCoins, '金币应单调增加');
  assert.equal(firstOrder.served, true);

  // 立刻再次点出餐（餐盘已空）→ 拒绝且不加钱
  const coinsAfterFirst = state.coins;
  const dupTap = tapServe(state);
  assert.equal(dupTap.ok, false);
  assert.equal(state.coins, coinsAfterFirst, '空盘重复点出餐不能加钱');

  // 极端防重：即使外部把已出餐订单重新指回 currentOrder 并补满餐盘，也不得重复加钱
  state.currentOrder = firstOrder;
  state.plate = firstOrder.required.slice();
  const replayServe = tapServe(state);
  assert.equal(replayServe.ok, false);
  assert.equal(replayServe.reason, 'already_served');
  assert.equal(state.coins, coinsAfterFirst, '已出餐订单绝不能重复加钱');
});

test('4. 关卡难度曲线：第 N+1 关单数与配料种类均不弱于第 N 关，且首关为无惩罚教学关', () => {
  assert.ok(LEVELS.length >= 3, '应至少包含 3 关形成经营递增体验');
  assert.equal(LEVELS[0].isTutorial, true, '第 1 关必须是教学关');
  assert.equal(LEVELS[0].timeLimit, null, '教学关不设时间失败惩罚');
  assert.equal(LEVELS[0].patienceLimit, null, '教学关不设顾客流失惩罚');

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

  // 验证教学关长时间空等不会失败
  const tutState = createGameState();
  for (let i = 0; i < 600; i++) tickGame(tutState, 0.1);
  assert.equal(tutState.phase, 'playing', '教学关挂机不应触发失败');
});

test('5. 状态复位：重开一局后金币、煎锅、餐盘、解锁、订单全部回到初始值', () => {
  const state = createGameState();
  // 先玩一关并买升级、留半成品在锅和盘子里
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

  // 执行全量复位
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

  // 同时验证正式关失败后 retryCurrentLevel 可正确复位本关
  startLevel(state, 1);
  tickGame(state, 10);
  for (let i = 0; i < 1000 && state.phase === 'playing'; i++) tickGame(state, 0.1);
  assert.equal(state.phase, 'level_fail', '正式关超时应进入 level_fail');
  retryCurrentLevel(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.grill.status, 'empty');
  assert.deepEqual(state.plate, []);
  assert.equal(state.servedCount, 0);
  assert.equal(state.timeLeft, LEVELS[1].timeLimit);
});

test('6. 布局断言：所有可点热区 ≥ 88×88 且落在安全区内、互不重叠', () => {
  const testBoxes = [
    { name: '保守安全区 FALLBACK', box: { left: 56, top: 196, right: 576, bottom: 1170 } },
    { name: '标准详情安全区', box: { left: 32, top: 150, right: 644, bottom: 1420 } },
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
        const other = hitboxes[j];
        assert.equal(
          rectsOverlap(r, other),
          false,
          `${label} 热区 ${r.id} 与 ${other.id} 发生重叠`
        );
      }
    }
  }

  for (const item of testBoxes) {
    const feedLayout = computeFeedLayout(item.box);
    assertValidHitboxes(feedLayout.hitboxes, item.box, `Feed/${item.name}`);

    for (const phase of ['playing', 'level_clear', 'all_clear', 'level_fail']) {
      const detailLayout = computeDetailLayout(item.box, phase);
      assertValidHitboxes(detailLayout.hitboxes, item.box, `Detail(${phase})/${item.name}`);
    }
  }
});

test('7. 一局可玩通端到端模拟：教学关 → 解锁配料与设备 → 正式关通关不卡死', () => {
  const state = createGameState();

  // 第 1 关（教学关）：验证引导步骤完全指向正确操作
  assert.equal(getNextGuidedAction(state).action, 'bun_bottom');
  assert.equal(tapBunBottom(state).ok, true);
  assert.equal(getNextGuidedAction(state).action, 'grill');
  assert.equal(tapGrill(state).ok, true);
  assert.equal(getNextGuidedAction(state).action, 'grill_wait');
  for (let i = 0; i < 18; i++) tickGame(state, 0.1);
  assert.equal(getNextGuidedAction(state).action, 'grill');
  assert.equal(tapGrill(state).ok, true);
  assert.equal(getNextGuidedAction(state).action, 'topping:lettuce');
  assert.equal(tapTopping(state, 'lettuce').ok, true);
  assert.equal(getNextGuidedAction(state).action, 'bun_top');
  assert.equal(tapBunTop(state).ok, true);
  assert.equal(getNextGuidedAction(state).action, 'serve');
  const firstRes = tapServe(state);
  assert.equal(firstRes.ok, true);
  assert.equal(state.coins, 15);

  // 完成第 1 关剩余 2 单
  for (let i = 1; i < LEVELS[0].orderCount; i++) {
    const r = completeCurrentOrder(state);
    assert.equal(r.ok, true);
  }
  assert.equal(state.phase, 'level_clear');
  assert.equal(state.coins, 45);

  // 用赚到的金币解锁芝士配料（30 金币）
  const buyCheese = buyUpgrade(state, 'cheese');
  assert.equal(buyCheese.ok, true);
  assert.equal(state.coins, 15);
  assert.ok(state.unlockedToppings.includes('cheese'));

  // 进入第 2 关并完整打通，顺便验证清空盘子不卡死
  advanceToNextLevel(state);
  assert.equal(state.levelIndex, 1);
  tapBunBottom(state);
  assert.equal(clearPlate(state).ok, true);
  assert.deepEqual(state.plate, []);

  for (let i = 0; i < LEVELS[1].orderCount; i++) {
    assert.equal(completeCurrentOrder(state).ok, true);
  }
  assert.equal(state.phase, 'level_clear');

  // 解锁番茄与双火煎炉（如果金币够）并打通第 3、4 关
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
  assert.equal(state.phase, 'all_clear', '应顺利打通全部关卡不卡死');

  // 验证 Feed 单击叠层体验与云存档快照合并
  const beforeCoins = state.coins;
  let completedFeed = false;
  for (let k = 0; k < 6; k++) {
    const r = tapFeedBuild(state);
    if (r.completed) completedFeed = true;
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

test('8. 静态约束守卫：双场景拆分、零 ctx.clip()、业务代码零外链', () => {
  assert.ok(fs.existsSync(path.join(DOUYIN_DIR, 'scenes', 'feed.js')));
  assert.ok(fs.existsSync(path.join(DOUYIN_DIR, 'scenes', 'detail.js')));

  const jsFiles = [
    'main.js',
    'krabby-core.js',
    'krabby-layout.js',
    'krabby-render.js',
    'cloud-progress.js',
    'pointer-coordinates.js',
    'layer-cache.js',
    'scenes/feed.js',
    'scenes/detail.js',
  ];

  for (const rel of jsFiles) {
    const raw = fs.readFileSync(path.join(DOUYIN_DIR, rel), 'utf8');
    // 去掉单行与多行注释后再检查可执行代码，避免注释说明触发误报
    const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    assert.equal(/\.\s*clip\s*\(/.test(codeOnly), false, `${rel} 禁止调用 ctx.clip()`);
    assert.equal(/https?:\/\//.test(raw), false, `${rel} 禁止外链 URL`);
  }
});
