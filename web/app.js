// 蟹黄堡餐厅 Web 版 — 交互入口、低功耗动画循环与指针命中分发

import {
  createInitialState,
  applyIngredientAction,
  applyGriddleAction,
  applyDrinkAction,
  applyRegisterAction,
  applyClearAction,
  applyServeAction,
  advanceToNextLevel,
  resetGame,
  getExpectedNextAction,
} from './core.js';
import {
  DESIGN_W,
  DESIGN_H,
  computeLayout,
  hitRect,
} from './layout.js';
import { createSceneRenderer } from './scene.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

// 严格 780×1688 单幅分辨率（与 390×844@2x 1:1 像素对齐，绝不平铺）
canvas.width = DESIGN_W;
canvas.height = DESIGN_H;

const layout = computeLayout();
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const state = createInitialState({
  seed: Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261216,
  levelIndex: 0,
});
const renderer = createSceneRenderer(layout);

function spawnBurst(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const spd = 65 + Math.random() * 120;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 45,
      r: 4 + Math.random() * 5,
      color,
      life: 0.55,
      maxLife: 0.55,
    });
  }
}

function spawnFloatingText(x, y, text, color = '#ffe45e') {
  state.floatingTexts.push({
    x,
    y,
    vy: -68,
    text,
    color,
    life: 0.95,
    maxLife: 0.95,
  });
}

function handleDesignPoint(pt) {
  // 过关/通关弹层交互
  if (state.phase === 'level_clear' || state.phase === 'all_clear') {
    if (hitRect(pt, layout.overlay.nextBtn)) {
      if (state.phase === 'all_clear') resetGame(state);
      else advanceToNextLevel(state);
      return { action: 'next_level', ok: true };
    }
    if (hitRect(pt, layout.overlay.restartBtn)) {
      resetGame(state);
      return { action: 'restart', ok: true };
    }
    return { action: 'overlay_miss', ok: false };
  }

  // 1. 顶部窗台出餐口 / 收银机
  if (hitRect(pt, layout.windowZone.windowPass)) {
    const res = applyServeAction(state);
    if (res.ok) {
      spawnBurst(pt.x, pt.y, '#ffe45e', 16);
      spawnFloatingText(pt.x, pt.y - 24, `+${res.earned}金`, '#ffe866');
    }
    return { action: 'serve_window', ...res };
  }
  if (hitRect(pt, layout.windowZone.register)) {
    const res = applyRegisterAction(state);
    if (res.coinsAdded > 0) {
      spawnBurst(pt.x, pt.y, '#7dffb2', 10);
      spawnFloatingText(pt.x, pt.y - 16, `+${res.coinsAdded}金`, '#8affba');
    }
    return { action: 'register', ...res };
  }

  // 2. 工作带四工位（从左到右：烤肉饼架 / 煎蛋铁板 / 组装操作台 / 酱汁小台）
  if (hitRect(pt, layout.stations.grill)) {
    const res = applyIngredientAction(state, 'patty');
    if (res.ok) {
      spawnBurst(layout.stations.assembly.x + layout.stations.assembly.w * 0.5, layout.stations.assembly.y + 130, '#ffb454', 10);
      spawnFloatingText(pt.x, pt.y - 10, '+烤肉饼', '#ffd27a');
    }
    return { action: 'patty', ...res };
  }
  if (hitRect(pt, layout.stations.griddle)) {
    const res = applyGriddleAction(state);
    spawnBurst(pt.x, pt.y, '#ffe994', 8);
    return { action: 'griddle', ...res };
  }
  if (hitRect(pt, layout.stations.assembly)) {
    // 若汉堡已完成，点击组装台也可便捷触发出餐；否则提示下一步
    const exp = getExpectedNextAction(state);
    if (exp && exp.type === 'serve') {
      const res = applyServeAction(state);
      if (res.ok) {
        spawnBurst(pt.x, pt.y, '#ffe45e', 16);
        spawnFloatingText(pt.x, pt.y - 24, `+${res.earned}金`, '#ffe866');
      }
      return { action: 'serve_assembly', ...res };
    }
    return { action: 'assembly_tap', ok: false };
  }
  if (hitRect(pt, layout.stations.sauce)) {
    const res = applyIngredientAction(state, 'sauce');
    if (res.ok) {
      spawnBurst(layout.stations.assembly.x + layout.stations.assembly.w * 0.5, layout.stations.assembly.y + 120, '#ff7b47', 10);
      spawnFloatingText(pt.x, pt.y - 10, '+秘制酱', '#ff9b70');
    }
    return { action: 'sauce', ...res };
  }

  // 3. 底部备料带 8 个热区
  for (const cell of layout.trayCells) {
    if (!hitRect(pt, cell)) continue;
    if (cell.kind === 'ingredient') {
      const res = applyIngredientAction(state, cell.id);
      if (res.ok) {
        const ax = layout.stations.assembly.x + layout.stations.assembly.w * 0.5;
        const ay = layout.stations.assembly.y + 130;
        spawnBurst(ax, ay, '#a2f582', 9);
        spawnFloatingText(cell.x + cell.w * 0.5, cell.y - 8, `+${cell.label}`, '#fff3ad');
      }
      return { action: cell.id, ...res };
    }
    if (cell.kind === 'drink') {
      const res = applyDrinkAction(state);
      spawnBurst(pt.x, pt.y, '#88f2ff', 8);
      return { action: 'drink', ...res };
    }
    if (cell.kind === 'clear') {
      const res = applyClearAction(state);
      return { action: 'clear', ...res };
    }
    if (cell.kind === 'serve') {
      const res = applyServeAction(state);
      if (res.ok) {
        spawnBurst(pt.x, pt.y, '#ffe45e', 16);
        spawnFloatingText(pt.x, pt.y - 24, `+${res.earned}金`, '#ffe866');
      }
      return { action: 'serve', ...res };
    }
  }

  return { action: 'miss', ok: false };
}

function clientToDesignPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / Math.max(1, rect.width)) * DESIGN_W,
    y: ((clientY - rect.top) / Math.max(1, rect.height)) * DESIGN_H,
  };
}

canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  const pt = clientToDesignPoint(ev.clientX, ev.clientY);
  handleDesignPoint(pt);
});

// ==================== 低开销帧循环（约 24fps 节流，保障主线程充裕） ====================
let lastTs = performance.now();
let lastDrawTs = 0;
const FRAME_INTERVAL_MS = 42; // ~24 fps，静态烘焙层 + 轻量动效，CPU 极低且流畅

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - lastTs) / 1000);
  lastTs = now;

  // 状态推进（轻量数学运算）
  state.elapsedSec += dt;
  if (!state.level.isTutorial && state.phase === 'playing' && state.timeLeftSec !== null) {
    state.timeLeftSec = Math.max(0, state.timeLeftSec - dt);
  }
  if (state.customerEnterAnim < 1) {
    state.customerEnterAnim = Math.min(1, state.customerEnterAnim + dt * 3.2);
  }
  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.shakeTimer === 0) state.shakeTarget = null;
  }
  if (state.serveAnimTimer > 0) {
    state.serveAnimTimer = Math.max(0, state.serveAnimTimer - dt);
    if (state.serveAnimTimer === 0) {
      state.chefMood = 'idle';
      state.customerMood = 'waiting';
    }
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += ft.vy * dt;
    ft.life -= dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  // 节流渲染（有交互脏标或到帧间隔才画）
  if (!state.dirty && now - lastDrawTs < FRAME_INTERVAL_MS) {
    return;
  }
  lastDrawTs = now;
  state.dirty = false;
  renderer.render(ctx, state, now / 1000);
}

// 首帧立即绘制，避免白屏
renderer.render(ctx, state, 0);
requestAnimationFrame(tick);

// 暴露只读/验收检查句柄，便于 Chrome CDP 自动化 E2E 与几何断言
window.__KRABBY_WEB__ = {
  getState() {
    return {
      levelId: state.level.id,
      levelName: state.level.name,
      isTutorial: state.level.isTutorial,
      recipeCount: state.level.recipeCount,
      maxSteps: state.level.maxSteps,
      timeLimit: state.level.timeLimit,
      phase: state.phase,
      coins: state.coins,
      levelServed: state.levelServed,
      totalServed: state.totalServed,
      assembly: [...state.assembly],
      currentOrder: state.currentOrder
        ? {
            id: state.currentOrder.id,
            title: state.currentOrder.title,
            customer: state.currentOrder.customer.name,
            customerKind: state.currentOrder.customer.kind,
            required: [...state.currentOrder.required],
            price: state.currentOrder.price,
          }
        : null,
      expectedNext: getExpectedNextAction(state),
      feedback: state.feedback.text,
    };
  },
  getLayout() {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / DESIGN_W;
    const scaleY = rect.height / DESIGN_H;
    const toClient = (r) => ({
      id: r.id,
      x: rect.left + (r.x + r.w * 0.5) * scaleX,
      y: rect.top + (r.y + r.h * 0.5) * scaleY,
      designRect: r,
    });
    return {
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      clientRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      normalizedCharBoxes: layout.normalizedCharBoxes,
      stations: {
        grill: toClient(layout.stations.grill),
        griddle: toClient(layout.stations.griddle),
        assembly: toClient(layout.stations.assembly),
        sauce: toClient(layout.stations.sauce),
      },
      windowPass: toClient(layout.windowZone.windowPass),
      register: toClient(layout.windowZone.register),
      trayCells: layout.trayCells.map(toClient),
    };
  },
};
