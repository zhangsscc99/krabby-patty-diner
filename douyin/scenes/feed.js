// Feed 推荐流首屏场景（与 scenes/detail.js 严格拆分）。
// 遵循 container.md 规范：
//   - 仅支持独立单击（禁止双击、连击、滑动、拖动、长按）
//   - 一眼看懂是海底「蟹黄堡餐厅」做汉堡经营游戏
//   - 所有可点热区 ≥ 88×88 且落在安全区 app.box 内，不遮挡宿主右侧互动列与底部平台主按钮
//   - 不自建「进入详情」按钮、无业务弹窗/Toast，点击状态即时画在画面内

import { FEED_DEMO_RECIPE, gameState, tapFeedBuild, tickGame } from '../krabby-core.js';
import { computeFeedLayout, hitRect } from '../krabby-layout.js';
import { drawBurgerStack, drawCustomerAvatar, drawOceanBackground, drawText, fillRoundRect } from '../krabby-render.js';

const TAP_SLOP = 22;
const TAP_TIME = 750;

export function createScene() {
  let app = null;
  let press = null;
  let popAnim = 0;
  let cachedBox = null;
  let cachedLayout = null;

  function getLayout() {
    if (!app || !app.box) return null;
    if (cachedBox === app.box && cachedLayout) return cachedLayout;
    cachedBox = app.box;
    cachedLayout = computeFeedLayout(app.box);
    return cachedLayout;
  }

  function hitAction(p, layout) {
    if (!layout) return false;
    return hitRect(p, layout.buildBtn) || hitRect(p, layout.stage);
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
      popAnim = 0;
      cachedBox = null;
      cachedLayout = null;
    },

    unmount() {
      press = null;
      popAnim = 0;
      cachedBox = null;
      cachedLayout = null;
      app = null;
    },

    onLayout(sizeChanged) {
      if (sizeChanged) press = null;
      cachedBox = null;
      cachedLayout = null;
    },

    cancelPress() {
      press = null;
    },

    update(dt) {
      tickGame(gameState, dt);
      if (popAnim > 0) popAnim = Math.max(0, popAnim - dt * 5);
      return popAnim > 0 || gameState.feedCelebrate > 0;
    },

    // Feed 只认独立单击：pointerdown 记录按下态，pointerup 未滑动且未超时才触发叠一层汉堡
    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const layout = getLayout();
      if (!layout) return;

      if (type === 'pointerdown') {
        if (!press || e.timeStamp - press.time > TAP_TIME) {
          if (hitAction(p, layout)) {
            press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false };
            app.invalidate();
          }
        }
        return;
      }

      if (!press || e.pointerId !== press.id) return;
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) {
        press.moved = true;
        app.invalidate();
      }

      if (type === 'pointerup' && !press.moved && e.timeStamp - press.time <= TAP_TIME && hitAction(p, layout)) {
        const res = tapFeedBuild(gameState);
        if (res.ok) {
          popAnim = 1;
          app.store.saveProgress();
          app.vibrate();
        }
      }

      if (type === 'pointerup' || type === 'pointercancel') {
        press = null;
        app.invalidate();
      }
    },

    render(ctx) {
      if (!app) return;
      drawOceanBackground(ctx, app.canvas.width, app.canvas.height, 'feed');
      const layout = getLayout();
      if (!layout) return;

      const font = app.font;
      const header = layout.header;
      const stage = layout.stage;
      const messageRect = layout.messageRect;
      const buildBtn = layout.buildBtn;
      const cx = layout.cx;

      app.applyDesignTransform(ctx);

      // 店招木牌（一眼看懂是蟹黄堡餐厅）
      fillRoundRect(ctx, header.x, header.y, header.w, header.h, 22, '#9c5221', '#ffe08a', 4);
      fillRoundRect(ctx, header.x + 8, header.y + 8, header.w - 16, header.h - 16, 16, '#b8642c');
      drawText(ctx, font, '蟹黄堡餐厅', cx, header.y + header.h * 0.38, Math.min(48, header.h * 0.36), '#fff8e1', 'center', header.w - 28);
      drawText(
        ctx,
        font,
        '现煎现叠蟹黄堡 · 金币 ' + gameState.coins,
        cx,
        header.y + header.h * 0.74,
        Math.min(28, header.h * 0.21),
        '#ffe8a3',
        'center',
        header.w - 28
      );

      // 展示台：海底顾客 + 实时可单击叠层的大号蟹黄堡
      const pressed = Boolean(press && !press.moved);
      fillRoundRect(
        ctx,
        stage.x,
        stage.y,
        stage.w,
        stage.h,
        28,
        pressed ? 'rgba(255, 248, 225, 0.22)' : 'rgba(255, 248, 225, 0.14)',
        gameState.feedCelebrate > 0 ? '#ffd43b' : 'rgba(255, 232, 163, 0.45)',
        4
      );

      // 顾客与对话气泡
      const custR = Math.min(44, stage.w * 0.11, stage.h * 0.14);
      const custX = stage.x + custR + 24;
      const custY = stage.y + custR + 20;
      drawCustomerAvatar(ctx, custX, custY, custR, 'crab', 1);

      const bubbleX = custX + custR + 14;
      const bubbleW = Math.max(120, stage.x + stage.w - bubbleX - 18);
      const bubbleH = Math.max(54, custR * 1.35);
      const bubbleY = custY - bubbleH / 2;
      fillRoundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 16, '#fffdf5', '#4a2511', 3);
      drawText(
        ctx,
        font,
        gameState.feedStack.length >= FEED_DEMO_RECIPE.length ? '太香啦！再来一个！' : '老板，来个蟹黄堡！',
        bubbleX + bubbleW / 2,
        bubbleY + bubbleH / 2,
        Math.min(28, bubbleH * 0.42),
        '#4a2511',
        'center',
        bubbleW - 18
      );

      // 居中大汉堡
      const burgerW = Math.min(stage.w * 0.62, stage.h * 0.52, 240);
      const burgerBaseY = stage.y + stage.h - Math.max(46, stage.h * 0.16);
      const popScale = pressed ? 0.96 : 1 + popAnim * 0.08;
      drawBurgerStack(ctx, cx, burgerBaseY, burgerW, gameState.feedStack, popScale);

      drawText(
        ctx,
        font,
        '层数 ' + gameState.feedStack.length + '/' + FEED_DEMO_RECIPE.length + (gameState.feedBurgersMade > 0 ? '  ·  已做 ' + gameState.feedBurgersMade + ' 个' : ''),
        cx,
        stage.y + stage.h - 20,
        24,
        '#fff3cd',
        'center',
        stage.w - 24
      );

      // 即时状态提示条（画在画面里，无弹窗无 Toast）
      fillRoundRect(
        ctx,
        messageRect.x,
        messageRect.y,
        messageRect.w,
        messageRect.h,
        16,
        gameState.feedCelebrate > 0 ? 'rgba(255, 212, 59, 0.28)' : 'rgba(8, 43, 60, 0.52)',
        gameState.feedCelebrate > 0 ? '#ffd43b' : 'rgba(255, 255, 255, 0.2)',
        2
      );
      drawText(
        ctx,
        font,
        gameState.feedMessage,
        cx,
        messageRect.y + messageRect.h / 2,
        Math.min(28, messageRect.h * 0.52),
        gameState.feedCelebrate > 0 ? '#fff3a1' : '#ffffff',
        'center',
        messageRect.w - 20
      );

      // 次级试玩单击按钮（半透明暖棕细边样式，明确弱于平台侧主按钮视觉权重）
      const pad = pressed ? 3 : 0;
      fillRoundRect(
        ctx,
        buildBtn.x + pad,
        buildBtn.y + pad,
        buildBtn.w - pad * 2,
        buildBtn.h - pad * 2,
        22,
        pressed ? 'rgba(217, 119, 6, 0.85)' : 'rgba(180, 83, 9, 0.72)',
        '#fde68a',
        3
      );
      const btnText =
        gameState.feedStack.length >= FEED_DEMO_RECIPE.length
          ? '点一下 · 再做一个'
          : gameState.feedStack.length === FEED_DEMO_RECIPE.length - 1
          ? '点一下 · 盖顶面包'
          : '点一下 · 加一层料';
      drawText(
        ctx,
        font,
        btnText,
        buildBtn.x + buildBtn.w / 2,
        buildBtn.y + buildBtn.h / 2,
        Math.min(36, buildBtn.h * 0.38),
        '#fffbeb',
        'center',
        buildBtn.w - 24
      );
    },
  };
}
