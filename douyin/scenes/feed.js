// Feed 推荐流首屏场景（与 scenes/detail.js 严格拆分）。
// 遵循 container.md 规范：
//   - 仅支持独立单击（禁止双击、连击、滑动、拖动、长按）
//   - 与详情页统一暖木樱花手绘厚涂完整场景风格：一眼看懂「海绵宝宝主厨的蟹黄堡餐厅」
//   - 所有可点热区 ≥ 88×88 且落在安全区 app.box 内，不遮挡宿主右侧互动列与底部平台主按钮
//   - 零 ctx.clip()、零 shadowBlur、每帧零新建渐变

import { FEED_DEMO_RECIPE, gameState, tapFeedBuild, tickGame } from '../krabby-core.js';
import { computeFeedLayout, hitRect } from '../krabby-layout.js';
import {
  bakeEateryBackground,
  bakeParchmentSlip,
  bakeWoodPlaque,
  createArtAtlas,
  drawBurgerStack,
  drawChefSpongeBob,
  drawCustomerAvatar,
  drawText,
  drawTextWithShadow,
  fillRoundRect,
} from '../krabby-render.js';

const TAP_SLOP = 22;
const TAP_TIME = 750;

export function createScene() {
  let app = null;
  let bgCache = null;
  let stageCache = null;
  let artAtlas = null;
  let press = null;
  let popAnim = 0;
  let animTime = 0;
  let cachedBox = null;
  let cachedLayout = null;
  let bakedKey = '';

  function getLayout() {
    if (!app || !app.box) return null;
    if (cachedBox === app.box && cachedLayout) return cachedLayout;
    cachedBox = app.box;
    cachedLayout = computeFeedLayout(app.box);
    if (stageCache) stageCache.invalidate();
    return cachedLayout;
  }

  function hitAction(p, layout) {
    if (!layout) return false;
    return hitRect(p, layout.buildBtn) || hitRect(p, layout.stage);
  }

  function drawStaticBg(ctx) {
    const cw = app.canvas.width;
    const ch = app.canvas.height;
    const logicalW = Math.max(1, window.innerWidth || Math.round(cw / app.dpr));
    const logicalH = Math.max(1, window.innerHeight || Math.round(ch / app.dpr));
    if (bgCache) {
      bgCache.resize(logicalW, logicalH, app.dpr);
      if (bgCache.dirty) {
        bgCache.render(
          ctx,
          function (bctx) {
            bakeEateryBackground(bctx, bgCache.canvas.width, bgCache.canvas.height, 'feed');
          },
          null,
          null
        );
      } else {
        bgCache.restore(ctx, null);
      }
    } else {
      bakeEateryBackground(ctx, cw, ch, 'feed');
    }
  }

  function drawStaticStage(ctx, layout) {
    const cw = app.canvas.width;
    const ch = app.canvas.height;
    const logicalW = Math.max(1, window.innerWidth || Math.round(cw / app.dpr));
    const logicalH = Math.max(1, window.innerHeight || Math.round(ch / app.dpr));
    const key =
      Math.round(layout.box.left) +
      ',' +
      Math.round(layout.box.top) +
      ',' +
      Math.round(layout.box.right) +
      ',' +
      Math.round(layout.box.bottom);

    function paintChrome(sctx) {
      const header = layout.header;
      const stage = layout.stage;
      bakeWoodPlaque(sctx, header.x, header.y, header.w, header.h, 24, 'ribbon');

      // 连续木质吧台（下半，无大框套小框）
      const topH = Math.floor(stage.h * 0.42);
      const deckY = stage.y + topH;
      const deckH = stage.h - topH;
      bakeWoodPlaque(sctx, stage.x, deckY, stage.w, deckH, 24, 'stove');

      const custR = Math.min(48, stage.w * 0.12, topH * 0.38);
      const custX = stage.x + 24 + custR;
      const bubbleX = custX + custR + 12;
      const bubbleW = Math.max(120, stage.x + stage.w - bubbleX - 16);
      const bubbleH = Math.max(58, topH * 0.56);
      const bubbleY = stage.y + (topH - bubbleH) / 2;
      bakeParchmentSlip(sctx, { x: bubbleX, y: bubbleY, w: bubbleW, h: bubbleH }, true);
    }

    if (stageCache) {
      stageCache.resize(logicalW, logicalH, app.dpr);
      if (stageCache.dirty || bakedKey !== key) {
        bakedKey = key;
        stageCache.invalidate();
        stageCache.render(
          ctx,
          function (sctx) {
            sctx.setTransform(1, 0, 0, 1, 0, 0);
            sctx.clearRect(0, 0, stageCache.canvas.width, stageCache.canvas.height);
            app.applyDesignTransform(sctx);
            paintChrome(sctx);
          },
          null,
          null
        );
      } else {
        stageCache.restore(ctx, null);
      }
    } else {
      app.applyDesignTransform(ctx);
      paintChrome(ctx);
    }
  }

  return {
    mount(hostApp) {
      app = hostApp;
      bgCache = app.createLayerCache({ scope: 'scene' });
      stageCache = app.createLayerCache({ scope: 'scene' });
      artAtlas = createArtAtlas(app.createLayerCache);
      artAtlas.ensureBaked();
      press = null;
      popAnim = 0;
      animTime = 0;
      cachedBox = null;
      cachedLayout = null;
      bakedKey = '';
    },

    unmount() {
      press = null;
      popAnim = 0;
      animTime = 0;
      cachedBox = null;
      cachedLayout = null;
      bakedKey = '';
      bgCache?.dispose();
      stageCache?.dispose();
      artAtlas?.dispose();
      bgCache = null;
      stageCache = null;
      artAtlas = null;
      app = null;
    },

    onLayout(sizeChanged) {
      if (sizeChanged) press = null;
      cachedBox = null;
      cachedLayout = null;
      bakedKey = '';
      bgCache?.invalidate();
      stageCache?.invalidate();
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
      drawStaticBg(ctx);
      const layout = getLayout();
      if (!layout) return;
      drawStaticStage(ctx, layout);

      const font = app.font;
      const header = layout.header;
      const stage = layout.stage;
      const messageRect = layout.messageRect;
      const buildBtn = layout.buildBtn;
      const cx = layout.cx;

      app.applyDesignTransform(ctx);

      drawTextWithShadow(ctx, font, '蟹黄堡餐厅', cx, header.y + header.h * 0.38, Math.min(44, header.h * 0.35), '#fff8dc', '#3b1206', 'center', header.w - 28, 2.5);
      drawTextWithShadow(
        ctx,
        font,
        '海绵宝宝主厨 · 新手教学关 · 金币 ' + gameState.coins,
        cx,
        header.y + header.h * 0.74,
        Math.min(23, header.h * 0.19),
        '#fde68a',
        '#3b1206',
        'center',
        header.w - 24,
        1.5
      );

      const pressed = Boolean(press && !press.moved);
      const topH = Math.floor(stage.h * 0.42);
      const custR = Math.min(48, stage.w * 0.12, topH * 0.38);
      const custX = stage.x + 24 + custR;
      const custY = stage.y + topH * 0.62;
      drawCustomerAvatar(ctx, custX, custY, custR, 'patrick', 1, animTime, artAtlas);

      const bubbleX = custX + custR + 12;
      const bubbleW = Math.max(120, stage.x + stage.w - bubbleX - 16);
      const bubbleH = Math.max(58, topH * 0.56);
      const bubbleY = stage.y + (topH - bubbleH) / 2;
      drawText(
        ctx,
        font,
        gameState.feedStack.length >= FEED_DEMO_RECIPE.length ? '太香啦！再来一个！' : '派大星：要简易蟹黄堡！',
        bubbleX + bubbleW / 2,
        bubbleY + bubbleH / 2 + 4,
        Math.min(22, bubbleH * 0.34),
        '#4a200a',
        'center',
        bubbleW - 18
      );

      const deckY = stage.y + topH + 6;
      const deckH = stage.h - topH - 42;
      const chefW = Math.min(182, Math.max(120, Math.floor((stage.w - 28) * 0.40)));
      const chefRect = {
        x: stage.x + stage.w - 10 - chefW,
        y: deckY,
        w: chefW,
        h: Math.max(110, deckH),
      };
      drawChefSpongeBob(ctx, chefRect, animTime, gameState.feedCelebrate > 0 ? 'happy' : 'idle', font, artAtlas);

      const burgerAreaW = chefRect.x - (stage.x + 12) - 8;
      const burgerCx = stage.x + 12 + burgerAreaW / 2;
      const burgerW = Math.min(burgerAreaW * 0.78, deckH * 0.62, 186);
      const burgerBaseY = deckY + deckH * 0.74;
      const popScale = pressed ? 0.96 : 1 + popAnim * 0.08;
      drawBurgerStack(ctx, burgerCx, burgerBaseY, burgerW, gameState.feedStack, popScale, artAtlas);

      fillRoundRect(ctx, stage.x + 18, stage.y + stage.h - 32, stage.w - 36, 24, 12, '#421a08', '#e2a858', 1.4, 0.82);
      drawText(
        ctx,
        font,
        '简易蟹黄堡 ' + gameState.feedStack.length + '/' + FEED_DEMO_RECIPE.length + (gameState.feedBurgersMade > 0 ? ' · 已做 ' + gameState.feedBurgersMade + ' 个' : ''),
        cx,
        stage.y + stage.h - 20,
        18,
        '#fef3c7',
        'center',
        stage.w - 48
      );

      fillRoundRect(ctx, messageRect.x, messageRect.y + 3, messageRect.w, messageRect.h, 16, '#220a02', null, 0, 0.36);
      fillRoundRect(ctx, messageRect.x, messageRect.y, messageRect.w, messageRect.h, 16, gameState.feedCelebrate > 0 ? '#8c3712' : '#5e2310', gameState.feedCelebrate > 0 ? '#fde047' : '#d99a4e', 2.4);
      drawTextWithShadow(
        ctx,
        font,
        gameState.feedMessage,
        cx,
        messageRect.y + messageRect.h / 2,
        Math.min(24, messageRect.h * 0.48),
        gameState.feedCelebrate > 0 ? '#fef08a' : '#fffbeb',
        '#2c0e04',
        'center',
        messageRect.w - 20,
        1.5
      );

      const pad = pressed ? 3 : 0;
      fillRoundRect(ctx, buildBtn.x + pad, buildBtn.y + pad + 4, buildBtn.w - pad * 2, buildBtn.h - pad * 2, 22, '#2a0e04', null, 0, 0.45);
      fillRoundRect(ctx, buildBtn.x + pad, buildBtn.y + pad, buildBtn.w - pad * 2, buildBtn.h - pad * 2, 22, pressed ? '#ba5616' : '#9a3e12', '#f7cf7e', 3, 0.9);
      const btnText =
        gameState.feedStack.length >= FEED_DEMO_RECIPE.length
          ? '点一下 · 再做一个'
          : gameState.feedStack.length === FEED_DEMO_RECIPE.length - 1
          ? '点一下 · 盖顶面包'
          : '点一下 · 加一层料';
      drawTextWithShadow(
        ctx,
        font,
        btnText,
        buildBtn.x + buildBtn.w / 2,
        buildBtn.y + buildBtn.h / 2,
        Math.min(32, buildBtn.h * 0.35),
        '#fffbeb',
        '#3b1204',
        'center',
        buildBtn.w - 24,
        2
      );
    },
  };
}
