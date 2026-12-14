// Feed 推荐流首屏场景（与 scenes/detail.js 严格拆分）。
// 遵循 container.md 规范：
//   - 仅支持独立单击（禁止双击、连击、滑动、拖动、长按）
//   - 一眼看懂是「海绵宝宝主厨的蟹黄堡餐厅」平涂手绘汉堡经营游戏
//   - 所有可点热区 ≥ 88×88 且落在安全区 app.box 内，不遮挡宿主右侧互动列与底部平台主按钮
//   - 不自建「进入详情」按钮、无业务弹窗/Toast，点击状态即时画在画面内

import { FEED_DEMO_RECIPE, gameState, tapFeedBuild, tickGame } from '../krabby-core.js';
import { computeFeedLayout, hitRect } from '../krabby-layout.js';
import {
  drawBurgerStack,
  drawChefSpongeBob,
  drawCustomerAvatar,
  drawOceanBackground,
  drawText,
  drawWoodPanel,
  fillRoundRect,
} from '../krabby-render.js';

const TAP_SLOP = 22;
const TAP_TIME = 750;

export function createScene() {
  let app = null;
  let press = null;
  let popAnim = 0;
  let animTime = 0;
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
      animTime = 0;
      cachedBox = null;
      cachedLayout = null;
    },

    unmount() {
      press = null;
      popAnim = 0;
      animTime = 0;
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
      animTime += dt;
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

      // 店招暖木牌（一眼看懂是海绵宝宝主厨的蟹黄堡餐厅）
      drawWoodPanel(ctx, header.x, header.y, header.w, header.h, 22, 'bar');
      drawText(ctx, font, '蟹黄堡餐厅', cx, header.y + header.h * 0.38, Math.min(46, header.h * 0.36), '#fff8e1', 'center', header.w - 28);
      drawText(
        ctx,
        font,
        '海绵宝宝主厨 · 新手教学关 · 金币 ' + gameState.coins,
        cx,
        header.y + header.h * 0.75,
        Math.min(24, header.h * 0.2),
        '#fde68a',
        'center',
        header.w - 24
      );

      // 中央暖木展示台：上方顾客（派大星）+ 下方木台大蟹黄堡与海绵宝宝主厨
      const pressed = Boolean(press && !press.moved);
      drawWoodPanel(ctx, stage.x, stage.y, stage.w, stage.h, 24, 'stove');
      if (gameState.feedCelebrate > 0) {
        fillRoundRect(ctx, stage.x + 3, stage.y + 3, stage.w - 6, stage.h - 6, 22, null, '#ffd43b', 4);
      }

      // 上半顾客窗景（派大星面向下等待蟹黄堡）
      const topH = Math.floor(stage.h * 0.36);
      fillRoundRect(ctx, stage.x + 12, stage.y + 12, stage.w - 24, topH, 16, '#8ad3df', '#5c2f15', 3);
      const custR = Math.min(44, stage.w * 0.11, topH * 0.36);
      const custX = stage.x + 26 + custR;
      const custY = stage.y + 12 + topH * 0.54;
      drawCustomerAvatar(ctx, custX, custY, custR, 'patrick', 1, animTime);

      const bubbleX = custX + custR + 12;
      const bubbleW = Math.max(120, stage.x + stage.w - bubbleX - 24);
      const bubbleH = Math.max(54, topH * 0.56);
      const bubbleY = stage.y + 12 + (topH - bubbleH) / 2;
      fillRoundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 15, '#fffdf4', '#8f4f24', 3);
      drawText(
        ctx,
        font,
        gameState.feedStack.length >= FEED_DEMO_RECIPE.length ? '太香啦！再来一个！' : '派大星：要简易蟹黄堡！',
        bubbleX + bubbleW / 2,
        bubbleY + bubbleH / 2,
        Math.min(23, bubbleH * 0.38),
        '#4a2511',
        'center',
        bubbleW - 16
      );

      // 下半木台：左侧汉堡装盘 + 右侧海绵宝宝主厨
      const deckY = stage.y + 12 + topH + 10;
      const deckH = stage.y + stage.h - deckY - 36;
      const chefW = Math.min(168, Math.max(114, Math.floor((stage.w - 34) * 0.38)));
      const chefRect = {
        x: stage.x + stage.w - 14 - chefW,
        y: deckY,
        w: chefW,
        h: Math.max(110, deckH),
      };
      fillRoundRect(ctx, chefRect.x, chefRect.y, chefRect.w, chefRect.h, 16, 'rgba(255, 248, 225, 0.28)', 'rgba(124, 63, 24, 0.35)', 2);
      drawChefSpongeBob(ctx, chefRect, animTime, gameState.feedCelebrate > 0 ? 'happy' : 'idle', font);

      const burgerAreaW = chefRect.x - (stage.x + 14) - 10;
      const burgerCx = stage.x + 14 + burgerAreaW / 2;
      const burgerW = Math.min(burgerAreaW * 0.78, deckH * 0.62, 186);
      const burgerBaseY = deckY + deckH * 0.76;
      const popScale = pressed ? 0.96 : 1 + popAnim * 0.08;
      drawBurgerStack(ctx, burgerCx, burgerBaseY, burgerW, gameState.feedStack, popScale);

      drawText(
        ctx,
        font,
        '简易蟹黄堡 ' + gameState.feedStack.length + '/' + FEED_DEMO_RECIPE.length + (gameState.feedBurgersMade > 0 ? ' · 已做 ' + gameState.feedBurgersMade + ' 个' : ''),
        cx,
        stage.y + stage.h - 18,
        21,
        '#4a2511',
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
        15,
        gameState.feedCelebrate > 0 ? '#92400e' : '#5a2e14',
        gameState.feedCelebrate > 0 ? '#ffd43b' : '#d99b52',
        2.5
      );
      drawText(
        ctx,
        font,
        gameState.feedMessage,
        cx,
        messageRect.y + messageRect.h / 2,
        Math.min(25, messageRect.h * 0.5),
        gameState.feedCelebrate > 0 ? '#fef08a' : '#fffbeb',
        'center',
        messageRect.w - 20
      );

      // 次级试玩单击按钮（半透明暖棕细边样式，弱于平台侧主按钮）
      const pad = pressed ? 3 : 0;
      fillRoundRect(
        ctx,
        buildBtn.x + pad,
        buildBtn.y + pad,
        buildBtn.w - pad * 2,
        buildBtn.h - pad * 2,
        20,
        pressed ? 'rgba(217, 119, 6, 0.88)' : 'rgba(180, 83, 9, 0.76)',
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
        Math.min(34, buildBtn.h * 0.36),
        '#fffbeb',
        'center',
        buildBtn.w - 24
      );
    },
  };
}
