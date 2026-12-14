import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  INGREDIENTS,
  INGREDIENT_IDS,
  LEVELS,
  STATION_IDS,
  TOPPING_IDS,
  createGameState,
  createSeededRng,
  generateOrder,
  getActiveStations,
  getCookDuration,
  isBurgerComplete,
  startLevel,
  tapAssembly,
  tapBunBottom,
  tapBunTop,
  tapDrink,
  tapGriddle,
  tapGrill,
  tapRegister,
  tapSauce,
  tapTopping,
  tapWindow,
  tickGame,
} from '../douyin/krabby-core.js';

import {
  MIN_HIT,
  computeDetailLayout,
  rectInsideBox,
  rectsOverlap,
} from '../douyin/krabby-layout.js';

import { INGREDIENT_ART_KEYS } from '../douyin/krabby-render.js';
import { analyzePair, decodePng } from '../scripts/detail-metrics.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const REF_PATH = path.join(REPO_ROOT, 'docs', 'refs', 'ui-ref.jpg');
const SCREENS_DIR = path.join(REPO_ROOT, 'docs', 'screens');

const TEST_BOXES = [
  { name: '保守安全区 FALLBACK', box: { left: 56, top: 196, right: 576, bottom: 1170 } },
  { name: '标准详情安全区', box: { left: 32, top: 150, right: 644, bottom: 1420 } },
  { name: '模拟器实测详情安全区', box: { left: 55, top: 200, right: 639, bottom: 1523 } },
  { name: '紧凑小屏安全区', box: { left: 40, top: 200, right: 440, bottom: 960 } },
];

test('16. TASK-05 工位断言：六工位 grill/griddle/assembly/sauce/drink/register 与窗口 window 均存在、不重叠、安全区内且热区 ≥ 88×88', () => {
  const requiredStations = ['grill', 'griddle', 'assembly', 'sauce', 'drink', 'register', 'window'];
  for (const id of requiredStations) {
    assert.ok(STATION_IDS.includes(id), `STATION_IDS 缺少 ${id}`);
  }

  for (const item of TEST_BOXES) {
    for (const isTutorial of [true, false]) {
      const layout = computeDetailLayout(item.box, 'playing', { isTutorial });
      assert.ok(layout.stations, `${item.name} 必须暴露 layout.stations`);
      const rects = [];
      for (const id of requiredStations) {
        const r = layout.stations[id];
        assert.ok(r, `${item.name}(tut=${isTutorial}) 缺少工位 ${id}`);
        assert.ok(r.w >= MIN_HIT, `${item.name} 工位 ${id} 宽度 ${r.w} < ${MIN_HIT}`);
        assert.ok(r.h >= MIN_HIT, `${item.name} 工位 ${id} 高度 ${r.h} < ${MIN_HIT}`);
        assert.equal(rectInsideBox(r, item.box), true, `${item.name} 工位 ${id} 超出安全区`);
        assert.ok(
          layout.hitboxes.some((hb) => hb.id === r.id),
          `${item.name} 工位 ${id} 必须进入可点热区集合`
        );
        rects.push({ id, r });
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          assert.equal(
            rectsOverlap(rects[i].r, rects[j].r),
            false,
            `${item.name} 工位 ${rects[i].id} 与 ${rects[j].id} 重叠`
          );
        }
      }
    }
  }
});

test('17. TASK-05 产线顺序与角色分区断言：grill.x < griddle.x < assembly.x < sauce.x、window.y < assembly.y、顾客仅在窗口带、主厨仅在工作带', () => {
  for (const item of TEST_BOXES) {
    const layout = computeDetailLayout(item.box, 'playing', { isTutorial: true });
    const { grill, griddle, assembly, sauce, window: win } = layout.stations;

    assert.ok(grill.x < griddle.x, `${item.name}: grill.x(${grill.x}) 应 < griddle.x(${griddle.x})`);
    assert.ok(griddle.x < assembly.x, `${item.name}: griddle.x(${griddle.x}) 应 < assembly.x(${assembly.x})`);
    assert.ok(assembly.x < sauce.x, `${item.name}: assembly.x(${assembly.x}) 应 < sauce.x(${sauce.x})`);
    assert.ok(win.y < assembly.y, `${item.name}: window.y(${win.y}) 应 < assembly.y(${assembly.y})`);

    const customer = layout.actors.find((a) => a.role === 'customer');
    const chef = layout.actors.find((a) => a.role === 'chef');
    const winZone = layout.zones.customerZone;
    const workZone = layout.zones.stoveZone;

    // 顾客只在窗口带，不进入工作带
    assert.ok(customer.rect.y >= winZone.y - 0.01 && customer.rect.y + customer.rect.h <= winZone.y + winZone.h + 0.01);
    assert.equal(rectsOverlap(customer.rect, workZone), false, '顾客不得进入工作带');

    // 主厨只在工作带且锚定于组装台正后方
    assert.ok(chef.rect.y >= workZone.y - 0.01 && chef.rect.y + chef.rect.h <= workZone.y + workZone.h + 0.01);
    assert.equal(rectsOverlap(chef.rect, winZone), false, '主厨不得进入窗口带');
    assert.ok(
      chef.rect.x < assembly.x + assembly.w && chef.rect.x + chef.rect.w > assembly.x,
      '主厨应横向锚定在组装操作台区域'
    );
  }
});

test('18. TASK-05 全量配料库断言：配料集合 ⊇ {底面包, 顶面包, 肉饼, 芝士, 番茄片, 生菜/蔬菜, 酱汁}，每种有独立绘制与 ≥88×88 独立热区', () => {
  const requiredIngredients = ['bun_bottom', 'bun_top', 'patty', 'cheese', 'tomato', 'lettuce', 'sauce'];
  for (const id of requiredIngredients) {
    assert.ok(INGREDIENTS[id], `INGREDIENTS 缺少配料 ${id}`);
    assert.ok(INGREDIENT_IDS.includes(id), `INGREDIENT_IDS 缺少配料 ${id}`);
    assert.ok(INGREDIENT_ART_KEYS[id], `INGREDIENT_ART_KEYS 缺少独立绘制键 ${id}`);
  }

  // 每种配料的绘制 sprite key 必须彼此独立（不许复用同一图形换色）
  const layerKeys = new Set(requiredIngredients.map((id) => INGREDIENT_ART_KEYS[id].layer));
  const vesselKeys = new Set(requiredIngredients.map((id) => INGREDIENT_ART_KEYS[id].vessel));
  const medallionKeys = new Set(requiredIngredients.map((id) => INGREDIENT_ART_KEYS[id].medallion));
  assert.equal(layerKeys.size, requiredIngredients.length, '7 种配料必须有 7 个独立叠层绘制键');
  assert.equal(vesselKeys.size, requiredIngredients.length, '7 种配料必须有 7 个独立器皿绘制键');
  assert.equal(medallionKeys.size, requiredIngredients.length, '7 种配料必须有 7 个独立订单图标键');

  // 布局上 7 种配料各有独立 ≥88×88 且互不重叠的安全区热区
  for (const item of TEST_BOXES) {
    const layout = computeDetailLayout(item.box, 'playing', { isTutorial: true });
    const hitList = [];
    for (const id of requiredIngredients) {
      const hb = layout.ingredientHitboxes[id];
      assert.ok(hb, `${item.name} 缺少配料独立热区 ${id}`);
      assert.ok(hb.w >= MIN_HIT && hb.h >= MIN_HIT, `${item.name} 配料 ${id} 热区 < 88×88`);
      assert.equal(rectInsideBox(hb, item.box), true, `${item.name} 配料 ${id} 热区超出安全区`);
      hitList.push({ id, hb });
    }
    for (let i = 0; i < hitList.length; i++) {
      for (let j = i + 1; j < hitList.length; j++) {
        assert.equal(
          rectsOverlap(hitList[i].hb, hitList[j].hb),
          false,
          `${item.name} 配料热区 ${hitList[i].id} 与 ${hitList[j].id} 重叠`
        );
      }
    }
  }

  // 订单结构支持全量配料组合与忌口/少加表达
  const rng = createSeededRng(2026);
  const fullLevel = LEVELS[LEVELS.length - 1];
  const seenToppings = new Set();
  for (let i = 0; i < fullLevel.orderCount; i++) {
    const o = generateOrder(fullLevel, TOPPING_IDS, i, i + 1, rng);
    assert.ok(Array.isArray(o.required) && o.required.length >= 4);
    assert.ok(Array.isArray(o.omitted), '订单需支持 omitted 表达忌口/不加项');
    for (const t of o.toppings) seenToppings.add(t);
  }
  for (const t of TOPPING_IDS) {
    assert.ok(seenToppings.has(t), `正式关订单组合应覆盖全部配料 ${t}`);
  }
});

test('19. TASK-05 步骤可达与跳步拦截断言：六工位与出餐窗口在正确步骤点亮可用、跳步全部被拦且不消耗订单', () => {
  const state = createGameState();
  // 解锁全部配料并进入第 4 关测试全工位（含 sauce）可达性
  state.unlockedToppings = TOPPING_IDS.slice();
  startLevel(state, 3);
  // 强制构造包含全配料的订单以一次验证所有 6 工位 + 窗口
  state.currentOrder.toppings = ['lettuce', 'cheese', 'tomato', 'sauce'];
  state.currentOrder.required = ['bun_bottom', 'patty', 'lettuce', 'cheese', 'tomato', 'sauce', 'bun_top'];
  const uid = state.currentOrder.uid;

  // 跳步测试：空盘时点组装台/酱汁/饮料/出餐窗口/收银机全部被拦且不消耗订单
  assert.equal(tapAssembly(state).ok, false);
  assert.equal(tapSauce(state).ok, false);
  assert.equal(tapDrink(state).ok, false);
  assert.equal(tapWindow(state).ok, false);
  assert.equal(tapRegister(state).ok, false);
  assert.equal(state.currentOrder.uid, uid, '所有跳步拦截均不得消耗订单');

  // 铁板先预热，但在无底面包时二次施加香烤被拦
  assert.equal(tapGriddle(state).ok, true);
  assert.equal(tapGriddle(state).ok, false);
  assert.equal(tapGriddle(state).reason, 'need_bun_bottom');

  // 第 1 步：底面包 + 施加铁板香烤 + 顺手接可乐/雪碧冰饮
  assert.ok(getActiveStations(state).includes('bun_bottom'));
  assert.equal(tapBunBottom(state).ok, true);
  assert.ok(getActiveStations(state).includes('griddle'));
  assert.equal(tapGriddle(state).ok, true);
  assert.ok(getActiveStations(state).includes('drink'));
  assert.equal(tapDrink(state, 'cola').ok, true);
  assert.equal(tapDrink(state, 'sprite').ok, false, '重复接饮应被拦');

  // 第 2 步：烤肉饼架
  assert.ok(getActiveStations(state).includes('grill'));
  assert.equal(tapGrill(state).ok, true);
  const cookT = getCookDuration(state);
  for (let t = 0; t < cookT + 0.5; t += 0.1) tickGame(state, 0.1);
  assert.equal(tapGrill(state).ok, true);

  // 第 3 步：生菜 + 芝士 + 番茄 + 酱汁小台
  assert.equal(tapTopping(state, 'lettuce').ok, true);
  assert.equal(tapTopping(state, 'cheese').ok, true);
  assert.equal(tapTopping(state, 'tomato').ok, true);
  assert.ok(getActiveStations(state).includes('sauce'));
  assert.equal(tapSauce(state).ok, true);

  // 第 4 步：顶面包
  assert.equal(tapBunTop(state).ok, true);
  assert.equal(isBurgerComplete(state), true);

  // 第 5 步：组装台打包 + 出餐窗口递餐 + 收银机收小费
  const activeReady = getActiveStations(state);
  assert.ok(activeReady.includes('assembly'));
  assert.ok(activeReady.includes('window'));
  assert.ok(activeReady.includes('register'));
  assert.equal(tapAssembly(state).ok, true);
  const coinsBefore = state.coins;
  const serveRes = tapWindow(state);
  assert.equal(serveRes.ok, true);
  // 订单原价 + 铁板香烤(+2) + 冰饮(+3)
  assert.equal(serveRes.earned, state.levelCoins);
  assert.ok(state.coins > coinsBefore);
  // 收银机收顾客柜台小费
  const tipRes = tapRegister(state);
  assert.equal(tipRes.ok, true);
  assert.equal(tipRes.action, 'collect_tip');
  assert.equal(tapRegister(state).ok, false, '小费收完且下单未做好时收银机再次拦截');
});

test('20. TASK-05 反格子化与三轮量化差距达标断言（scene-r1..r3 + scene-side + scripts/detail-metrics.mjs 全项达标）', () => {
  const deliverables = ['scene-r1.png', 'scene-r2.png', 'scene-r3.png', 'scene-side.png'];
  for (const name of deliverables) {
    const full = path.join(SCREENS_DIR, name);
    assert.ok(fs.existsSync(full), '缺少交付截图: ' + name);
    const img = decodePng(full);
    assert.ok(img.width >= 400 && img.height >= 400, `${name} 分辨率异常: ${img.width}x${img.height}`);
    if (name === 'scene-side.png') {
      assert.ok(img.width > img.height * 2, 'scene-side.png 应为左参考右我方并排宽图');
    }
  }

  const res = analyzePair(REF_PATH, path.join(SCREENS_DIR, 'scene-r3.png'), {
    chef: { x: 0.4256, y: 0.3863, w: 0.3018, h: 0.2344 },
    cust: { x: 0.0839, y: 0.0814, w: 0.2903, h: 0.1714 },
  });

  // 1. 反格子化：长直边（> 屏宽 25%）数量不得高于参考图同比例值
  assert.ok(
    res.full.ours.longStraightEdges <= res.full.ref.longStraightEdges,
    `长直边数量 ${res.full.ours.longStraightEdges} 超过参考图 ${res.full.ref.longStraightEdges}`
  );

  // 2. 四横带每带边缘密度与 5-bit 独立色数差距 ≤ 25%，大色块占比 ≤ 参考图 1.5 倍
  for (let i = 0; i < res.bands.length; i++) {
    const b = res.bands[i];
    const chk = res.checks.bands[i];
    assert.equal(
      chk.edgeOk,
      true,
      `${b.name} 边缘密度差距 ${b.gaps.edgeDensityPct.toFixed(1)}% 超过 ±25%`
    );
    assert.equal(
      chk.colorsOk,
      true,
      `${b.name} 5-bit 独立色数差距 ${b.gaps.uniqueColorsPct.toFixed(1)}% 超过 ±25%`
    );
    assert.equal(
      chk.flatOk,
      true,
      `${b.name} 大色块占比 ${(b.ours.largeFlatRatio * 100).toFixed(1)}% 超标`
    );
  }

  // 3. 角色专项（主厨与顾客）：边缘密度、明度方差、独立色数均 ≥ 参考图中位值 70%
  assert.equal(res.checks.chefCharOk.edgeOk, true, '主厨边缘密度低于参考中位值 70%');
  assert.equal(res.checks.chefCharOk.lumaVarOk, true, '主厨明度方差低于参考中位值 70%');
  assert.equal(res.checks.chefCharOk.colorsOk, true, '主厨独立色数低于参考中位值 70%');
  assert.equal(res.checks.custCharOk.edgeOk, true, '顾客边缘密度低于参考中位值 70%');
  assert.equal(res.checks.custCharOk.lumaVarOk, true, '顾客明度方差低于参考中位值 70%');
  assert.equal(res.checks.custCharOk.colorsOk, true, '顾客独立色数低于参考中位值 70%');
});
