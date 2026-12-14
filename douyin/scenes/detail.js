// 详情页经营主玩法场景（与 scenes/feed.js 严格拆分）。
// 连续竖屏插画场景：顶部物理 HUD 牌 → 出餐窗口带（顾客/递餐窗台/挂窗订单卡/收银机）→
// 中部工作带（主厨海绵宝宝站立于组装台后 + 烤肉饼架 → 煎蛋铁板 → 组装操作台 → 酱汁小台）→
// 底部带（全量配料器皿 + 自动可乐/雪碧饮料机 + 出餐托盘）。
// 容器硬规：热区 ≥ 88×88 且落在安全区 app.box 内，零 ctx.clip()、零 shadowBlur、每帧零新建渐变。

import {
  INGREDIENTS,
  UPGRADES,
  advanceToNextLevel,
  buyUpgrade,
  clearPlate,
  gameState,
  getCurrentLevel,
  getNextGuidedAction,
  isBurgerComplete,
  isUpgradeUnlocked,
  resetGame,
  retryCurrentLevel,
  tapAssembly,
  tapBunBottom,
  tapBunTop,
  tapDrink,
  tapGriddle,
  tapGrill,
  tapRegister,
  tapSauce,
  tapServe,
  tapTopping,
  tapWindow,
  tickGame,
} from '../krabby-core.js';
import { computeDetailLayout, hitRect } from '../krabby-layout.js';
import {
  bakeBottomTrayLedge,
  bakeEateryBackground,
  bakeKitchenWorkStage,
  bakeParchmentSlip,
  bakeServingWindowStage,
  bakeStatusPlaques,
  bakeWoodPlaque,
  createArtAtlas,
  drawBurgerStack,
  drawCashRegisterDynamic,
  drawChefSpongeBob,
  drawCustomerAvatar,
  drawGriddleDynamic,
  drawGrillDynamic,
  drawGuideGlow,
  drawIngredientGlyph,
  drawOpenTrayItem,
  drawSauceStationDynamic,
  drawText,
  drawTextWithShadow,
  drawWoodenTag,
  fillRoundRect,
} from '../krabby-render.js';

let shopConfig = { shopName: '蟹黄堡餐厅', version: 3, tutorialEnabled: true };

export async function prepareScene() {
  const response = await fetch('detail/assets/shop-config.json');
  if (!response.ok) throw new Error('详情餐厅配置读取失败');
  shopConfig = await response.json();
}

export function createScene() {
  let app = null;
  let bgCache = null;
  let stageCache = null;
  let artAtlas = null;
  let animTime = 0;
  let flashBtnId = null;
  let flashTimer = 0;
  let cachedBox = null;
  let cachedPhase = null;
  let cachedIsTutorial = null;
  let cachedLayout = null;
  let bakedStageKey = '';

  function getLayout() {
    if (!app || !app.box) return null;
    const level = getCurrentLevel(gameState);
    const isTut = Boolean(level && level.isTutorial);
    if (
      cachedBox === app.box &&
      cachedPhase === gameState.phase &&
      cachedIsTutorial === isTut &&
      cachedLayout
    ) {
      return cachedLayout;
    }
    cachedBox = app.box;
    cachedPhase = gameState.phase;
    cachedIsTutorial = isTut;
    cachedLayout = computeDetailLayout(app.box, gameState.phase, { isTutorial: isTut });
    if (stageCache) stageCache.invalidate();
    return cachedLayout;
  }

  function triggerFlash(id) {
    flashBtnId = id;
    flashTimer = 0.16;
  }

  function handleAction(id) {
    triggerFlash(id);
    let result = null;
    if (id === 'grill') {
      result = tapGrill(gameState);
    } else if (id === 'griddle') {
      result = tapGriddle(gameState);
    } else if (id === 'assembly') {
      result = tapAssembly(gameState);
      if (result.ok && result.earned) app.store.saveProgress();
    } else if (id === 'sauce') {
      result = tapSauce(gameState);
    } else if (id === 'drink') {
      result = tapDrink(gameState);
    } else if (id === 'window') {
      result = tapWindow(gameState);
      if (result.ok) app.store.saveProgress();
    } else if (id === 'register') {
      result = tapRegister(gameState);
      if (result.ok) app.store.saveProgress();
    } else if (id === 'bun_bottom') {
      result = tapBunBottom(gameState);
    } else if (id === 'bun_top') {
      result = tapBunTop(gameState);
    } else if (id === 'clear') {
      result = clearPlate(gameState);
    } else if (id === 'serve') {
      result = tapServe(gameState);
      if (result.ok) app.store.saveProgress();
    } else if (id.indexOf('topping:') === 0) {
      result = tapTopping(gameState, id.slice('topping:'.length));
    } else if (id.indexOf('upgrade:') === 0) {
      result = buyUpgrade(gameState, id.slice('upgrade:'.length));
      if (result.ok) app.store.saveProgress();
    } else if (id === 'next_level' || id === 'play_again_all') {
      advanceToNextLevel(gameState);
      result = { ok: true };
    } else if (id === 'retry_level') {
      retryCurrentLevel(gameState);
      result = { ok: true };
    } else if (id === 'restart_game') {
      resetGame(gameState);
      result = { ok: true };
    }
    if (result && result.ok) app.vibrate();
    cachedLayout = null;
    app.invalidate();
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
            bakeEateryBackground(bctx, bgCache.canvas.width, bgCache.canvas.height, 'detail');
          },
          null,
          null
        );
      } else {
        bgCache.restore(ctx, null);
      }
    } else {
      bakeEateryBackground(ctx, cw, ch, 'detail');
    }
  }

  function drawStaticStage(ctx, layout) {
    const cw = app.canvas.width;
    const ch = app.canvas.height;
    const logicalW = Math.max(1, window.innerWidth || Math.round(cw / app.dpr));
    const logicalH = Math.max(1, window.innerHeight || Math.round(ch / app.dpr));
    const stageKey =
      layout.phase +
      ':' +
      (layout.isTutorial ? '1' : '0') +
      ':' +
      Math.round(layout.box.left) +
      ',' +
      Math.round(layout.box.top) +
      ',' +
      Math.round(layout.box.right) +
      ',' +
      Math.round(layout.box.bottom);

    function paintChrome(sctx) {
      if (layout.phase === 'playing') {
        bakeStatusPlaques(sctx, layout.statusBarRect);
        bakeServingWindowStage(sctx, layout);
        bakeKitchenWorkStage(sctx, layout);
        bakeBottomTrayLedge(sctx, layout.trayZoneRect);
      } else {
        bakeParchmentSlip(sctx, layout.summaryRect, false);
        const cr = layout.chefRect;
        bakeWoodPlaque(sctx, cr.x, cr.y, cr.w, cr.h, 22, 'stove');
      }
    }

    if (stageCache) {
      stageCache.resize(logicalW, logicalH, app.dpr);
      if (stageCache.dirty || bakedStageKey !== stageKey) {
        bakedStageKey = stageKey;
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

  // ==================== 区域 1：极薄物理木牌 HUD ====================
  function renderStatusBarDynamic(ctx, font, bar, level) {
    const padX = 8;
    const innerH = Math.max(32, bar.h - 12);
    const midY = bar.y + bar.h / 2;
    const leftW = Math.floor(bar.w * 0.27);
    const rightW = Math.floor(bar.w * 0.25);
    const leftX = bar.x + padX;
    const midX = leftX + leftW + 11;
    const midW = bar.w - padX * 2 - leftW - rightW - 22;
    const rightX = bar.x + bar.w - padX - rightW;

    const clockSize = Math.min(34, innerH * 0.94);
    if (artAtlas) {
      artAtlas.drawRegion(ctx, 'icon:clock', leftX + 2, midY - clockSize / 2, clockSize, clockSize * (104 / 96));
    }
    const timeText = level.isTutorial ? '教学∞' : Math.ceil(gameState.timeLeft || 0) + 's';
    const timeColor = !level.isTutorial && gameState.timeLeft <= 15 ? '#fca5a5' : '#fff8e1';
    drawTextWithShadow(ctx, font, timeText, leftX + clockSize + 6, midY, Math.min(19, innerH * 0.5), timeColor, '#2a0f04', 'left', leftW - clockSize - 12, 1.5);

    const thumbSize = Math.min(32, innerH * 0.9);
    if (artAtlas) {
      artAtlas.drawRegion(ctx, 'icon:thumb', midX + 2, midY - thumbSize / 2, thumbSize, thumbSize * (104 / 96));
    }

    const progressRatio = Math.max(0, Math.min(1, gameState.servedCount / Math.max(1, level.orderCount)));
    const starsLit =
      gameState.servedCount >= level.orderCount
        ? 3
        : gameState.servedCount >= Math.ceil(level.orderCount * 0.66)
        ? 2
        : gameState.servedCount >= 1
        ? 1
        : 0;
    const trackX = midX + thumbSize + 6;
    const coinAreaW = Math.min(58, midW * 0.34);
    const trackW = Math.max(32, midW - thumbSize - coinAreaW - 14);
    const trackH = Math.max(9, innerH * 0.28);
    const trackY = midY - trackH / 2 - 5;
    fillRoundRect(ctx, trackX, trackY, trackW, trackH, 5, '#2b1206', '#7c441e', 1.2);
    if (progressRatio > 0) {
      const fw = Math.max(8, trackW * progressRatio);
      fillRoundRect(ctx, trackX + 1, trackY + 1, fw - 2, trackH - 2, 4, '#2fb344');
    }
    const starSize = Math.min(18, innerH * 0.46);
    for (let s = 0; s < 3; s++) {
      const sx = trackX + (trackW * (s + 0.5)) / 3;
      const sy = midY + innerH * 0.22;
      if (artAtlas) {
        artAtlas.drawRegion(ctx, s < starsLit ? 'icon:star_on' : 'icon:star_off', sx - starSize / 2, sy - starSize / 2, starSize, starSize);
      }
    }
    drawTextWithShadow(ctx, font, gameState.coins + '金', midX + midW - 10, midY, Math.min(19, innerH * 0.48), '#fde047', '#2c1205', 'right', coinAreaW, 1.5);

    drawTextWithShadow(
      ctx,
      font,
      '顾客 ' + Math.min(level.orderCount, gameState.servedCount + 1) + '/' + level.orderCount,
      rightX + rightW / 2,
      midY,
      Math.min(18, innerH * 0.46),
      '#fef3c7',
      '#2c1205',
      'center',
      rightW - 12,
      1.5
    );
  }

  // ==================== 区域 2：出餐窗口（顾客 + 窗口递餐口 + 挂窗羊皮纸单 + 收银机） ====================
  function renderWindowZoneDynamic(ctx, font, layout, order, level, burgerReady) {
    if (!order) return;

    const moodRatio =
      typeof order.patience === 'number' && order.maxPatience > 0
        ? order.patience / order.maxPatience
        : 1;

    // 1. 窗外立体顾客（倚靠窗口，更大更饱满）
    const cr = layout.customerRect;
    const custCx = cr.x + cr.w / 2;
    const tagH = Math.min(24, Math.max(18, cr.h * 0.13));
    const custR = Math.min(cr.w * 0.48, (cr.h - tagH) * 0.56, 92);
    const custCy = cr.y + cr.h - tagH - custR * 0.68;
    drawCustomerAvatar(ctx, custCx, custCy, custR, order.customerKind, moodRatio, animTime, artAtlas);
    drawWoodenTag(ctx, font, order.customerName, custCx, cr.y + cr.h - tagH * 0.5, Math.min(cr.w - 6, 112), tagH, '#fdf3dc', '#783b16', '#4a200a');

    // 2. 出餐窗口递餐台（windowRect）
    const wr = layout.windowRect;
    const winCx = wr.x + wr.w * 0.5;
    if (burgerReady) {
      drawGuideGlow(ctx, wr, animTime);
      drawBurgerStack(ctx, winCx, wr.y + wr.h * 0.58, Math.min(wr.w * 0.46, 74), gameState.plate, 0.85, artAtlas);
    } else if (gameState.windowFlash > 0) {
      ctx.save();
      ctx.globalAlpha = gameState.windowFlash * 0.45;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(winCx, wr.y + wr.h * 0.5, wr.w * 0.42, wr.h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const winLabel = burgerReady ? '点此递餐!' : '出餐窗口';
    drawWoodenTag(ctx, font, winLabel, winCx, wr.y + wr.h - 11, wr.w - 6, 20, burgerReady ? '#1e8a42' : '#6c3818', burgerReady ? '#fde047' : '#ecc278', '#fffbeb');

    // 3. 挂在窗口木框上的羊皮纸订单卡（去内部矩形行框！直接呈现大号青花圆碟配料厚涂图）
    const oc = layout.orderCardRect;
    const headH = Math.max(26, Math.min(34, oc.h * 0.14));
    const priceW = Math.min(58, oc.w * 0.34);

    drawText(ctx, font, order.title, oc.x + 12, oc.y + 14 + headH * 0.35, Math.min(17, oc.w * 0.088), '#54240b', 'left', oc.w - priceW - 18);
    fillRoundRect(ctx, oc.x + oc.w - priceW - 8, oc.y + 12, priceW, headH - 8, 9, '#facc15', '#92400e', 1.6);
    drawText(ctx, font, '+' + order.price + '金', oc.x + oc.w - priceW / 2 - 8, oc.y + 12 + (headH - 8) / 2, Math.min(13, (headH - 8) * 0.65), '#6b2d0a', 'center', priceW - 6);

    // 竖向分段宝石耐心珠列（打破 37.5% 竖向长直线，更有实体工艺感！）
    const barW = 11;
    const barX = oc.x + oc.w - barW - 8;
    const barY = oc.y + headH + 14;
    const barH = Math.max(36, oc.h - headH - 24);
    const fillRatio = level.isTutorial ? 1 : Math.max(0.08, moodRatio);
    const barColor = level.isTutorial ? '#2fb344' : moodRatio > 0.5 ? '#2fb344' : moodRatio > 0.25 ? '#f59e0b' : '#dc2626';
    const beads = 8;
    const beadGap = 4;
    const beadH = Math.max(6, (barH - beadGap * (beads - 1)) / beads);
    const litBeads = Math.max(1, Math.round(beads * fillRatio));
    for (let b = 0; b < beads; b++) {
      const by = barY + (beads - 1 - b) * (beadH + beadGap);
      const isLit = b < litBeads;
      fillRoundRect(ctx, barX, by, barW, beadH, barW / 2, isLit ? barColor : '#5c3a21', '#3b1e0c', 1.2);
      if (isLit) {
        fillRoundRect(ctx, barX + 2.5, by + 2, 2.5, Math.max(2, beadH * 0.45), 1.5, '#ffffff', null, 0, 0.55);
      }
    }

    const listX = oc.x + 10;
    const listW = barX - listX - 6;
    const listY = oc.y + headH + 12;
    const listH = oc.h - headH - 20;
    const req = order.required;
    const rowH = Math.max(24, listH / req.length);

    for (let i = 0; i < req.length; i++) {
      const id = req[i];
      const info = INGREDIENTS[id];
      const done = gameState.plate.indexOf(id) !== -1;
      const ry = listY + i * rowH;

      // 柔和圆角浅绿完成底色（无生硬网格线框）
      if (done) {
        fillRoundRect(ctx, listX, ry + 2, listW, rowH - 4, 12, '#dcfce7', '#22a346', 1.4, 0.85);
      }

      const medSize = Math.min(rowH * 0.92, 46);
      drawIngredientGlyph(ctx, id, listX + medSize * 0.62, ry + rowH / 2, medSize * 0.82, artAtlas);
      drawText(
        ctx,
        font,
        (i + 1) + '.' + info.short,
        listX + medSize * 1.22 + 4,
        ry + rowH / 2,
        Math.min(16, rowH * 0.42),
        done ? '#166534' : '#4f240c',
        'left',
        listW - medSize * 1.3 - 18
      );

      if (done) {
        const ckR = Math.min(9, rowH * 0.25);
        const ckX = listX + listW - ckR - 4;
        const ckY = ry + rowH / 2;
        ctx.fillStyle = '#22a346';
        ctx.beginPath();
        ctx.arc(ckX, ckY, ckR, 0, Math.PI * 2);
        ctx.fill();
        drawText(ctx, font, '✓', ckX, ckY + 0.5, ckR * 1.35, '#ffffff', 'center', ckR * 2);
      }
    }

    // 4. 窗口旁收银机（registerRect）
    drawCashRegisterDynamic(ctx, font, layout.registerRect, gameState.register, burgerReady, animTime, artAtlas);
    if (gameState.register.pendingTip > 0) {
      drawGuideGlow(ctx, layout.registerRect, animTime);
    }
  }

  // ==================== 区域 3：中部工作带（主厨海绵宝宝 + 四工位单向产线） ====================
  function renderWorkZoneDynamic(ctx, font, layout, guide, guideAction, burgerReady) {
    // 顶部波浪木质卷轴飘带指引条（大拱弧 + 顶中黄铜圆铃徽 + 两端圆钉，零机械长直线！）
    const banner = layout.guideBannerRect;
    const hasUrgent = gameState.feedback && gameState.feedback.timer > 0 && gameState.feedback.kind === 'error';
    const bannerText = hasUrgent
      ? gameState.feedback.text
      : guide
      ? guide.hint
      : gameState.feedback
      ? gameState.feedback.text
      : shopConfig.shopName;
    const pillW = Math.min(banner.w * 0.86, Math.max(224, bannerText.length * 17 + 36));
    const pillX = banner.x + (banner.w - pillW) / 2;
    const pillH = banner.h - 2;
    const arch = 14;
    const midX = banner.x + banner.w / 2;
    ctx.fillStyle = hasUrgent ? '#991b1b' : '#6b2814';
    ctx.strokeStyle = hasUrgent ? '#fca5a5' : '#f6cb64';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pillX + 16, banner.y + 6);
    ctx.bezierCurveTo(pillX + pillW * 0.3, banner.y - arch, pillX + pillW * 0.7, banner.y + arch * 0.35, pillX + pillW - 16, banner.y + 6);
    ctx.quadraticCurveTo(pillX + pillW + 4, banner.y + pillH * 0.5, pillX + pillW - 16, banner.y + pillH - 2);
    ctx.bezierCurveTo(pillX + pillW * 0.7, banner.y + pillH + arch * 0.85, pillX + pillW * 0.3, banner.y + pillH - arch * 0.25, pillX + 16, banner.y + pillH - 2);
    ctx.quadraticCurveTo(pillX - 4, banner.y + pillH * 0.5, pillX + 16, banner.y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 顶/底中轴小铜铃圆徽与两端铆钉（彻底打断底缘 26.3% 直线段 -> 0 长直边！）
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#5c280c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(midX, banner.y - 2, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(midX, banner.y + pillH + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pillX + 12, banner.y + pillH * 0.5, 3, 0, Math.PI * 2);
    ctx.arc(pillX + pillW - 12, banner.y + pillH * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();
    drawTextWithShadow(ctx, font, bannerText, midX, banner.y + pillH / 2 + 1, Math.min(16, banner.h * 0.48), '#fffbeb', '#2a0d04', 'center', pillW - 30, 1.4);

    // 主厨海绵宝宝站立于组装台正后方（无框、自然融入后厨！）
    const chefMood =
      gameState.chefMoodTimer > 0
        ? gameState.chefMood
        : gameState.grill.status === 'cooking'
        ? 'cooking'
        : 'idle';
    drawChefSpongeBob(ctx, layout.chefRect, animTime, chefMood, font, artAtlas);

    // 工位 1：烤肉饼架 grill
    const hasDouble = gameState.unlockedEquipment.indexOf('double_grill') !== -1;
    drawGrillDynamic(ctx, font, layout.grillRect, gameState.grill, hasDouble, animTime, artAtlas);
    if (guideAction === 'grill') {
      drawGuideGlow(ctx, layout.grillRect, animTime);
    }

    // 工位 2：煎蛋与面包胚铁板 griddle
    drawGriddleDynamic(ctx, font, layout.griddleRect, gameState.griddle, animTime);

    // 工位 3：组装操作台 assembly（青花瓷盘 + 实时厚涂叠层汉堡）
    const ar = layout.assemblyRect;
    drawWoodenTag(ctx, font, '组装操作台', ar.x + ar.w / 2, ar.y + 10, ar.w - 4, 20, '#5a2810', '#e6b870', '#fef3c7');
    const burgerW = Math.min(ar.w * 0.78, ar.h * 0.52, 128);
    const baseY = ar.y + ar.h * 0.62;
    drawBurgerStack(ctx, ar.x + ar.w / 2, baseY, burgerW, gameState.plate, 1, artAtlas);
    if (gameState.plate.length === 0 && !gameState.lastServedPop) {
      drawWoodenTag(ctx, font, '先点底面包', ar.x + ar.w / 2, ar.y + ar.h - 11, ar.w - 4, 20, '#5e3014', '#f2c87e', '#fff8e1');
    } else if (burgerReady) {
      drawWoodenTag(ctx, font, '已做好!可递餐', ar.x + ar.w / 2, ar.y + ar.h - 11, ar.w - 2, 20, '#1e8a42', '#fde047', '#fffbeb');
    }

    if (gameState.lastServedPop) {
      const t = 1 - gameState.lastServedPop.timer / 1.1;
      const py = ar.y + ar.h * 0.36 - t * 44;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, gameState.lastServedPop.timer * 1.4));
      drawTextWithShadow(ctx, font, gameState.lastServedPop.text, ar.x + ar.w / 2, py, 26, '#fef08a', '#7c2d12', 'center', ar.w + 30, 2.2);
      ctx.restore();
    }

    // 工位 4：酱汁小台 sauce
    const sauceUnlocked = gameState.unlockedToppings.indexOf('sauce') !== -1;
    const sauceNeeded = Boolean(
      gameState.currentOrder &&
        gameState.currentOrder.toppings.indexOf('sauce') !== -1 &&
        gameState.plate.indexOf('sauce') === -1
    );
    drawSauceStationDynamic(ctx, font, layout.sauceRect, sauceUnlocked, sauceNeeded);
    if (guideAction === 'topping:sauce') {
      drawGuideGlow(ctx, layout.sauceRect, animTime);
    }
  }

  // ==================== 区域 4：底部自由器皿与自动饮料机带 ====================
  function renderTrayZoneDynamic(ctx, font, layout, guideAction, burgerReady) {
    for (let i = 0; i < layout.trayButtons.length; i++) {
      const btn = layout.trayButtons[i];
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      if (btn.kind === 'topping') {
        const info = INGREDIENTS[btn.toppingId];
        const unlocked = gameState.unlockedToppings.indexOf(btn.toppingId) !== -1;
        const needed = Boolean(
          gameState.currentOrder &&
            gameState.currentOrder.toppings.indexOf(btn.toppingId) !== -1 &&
            gameState.plate.indexOf(btn.toppingId) === -1
        );
        drawOpenTrayItem(ctx, font, btn, { pressed: pressed, unlocked: unlocked, needed: needed, label: info.short }, artAtlas);
      } else if (btn.id === 'drink') {
        drawOpenTrayItem(
          ctx,
          font,
          btn,
          {
            pressed: pressed,
            unlocked: true,
            drinkReady: gameState.drink && gameState.drink.status === 'ready',
            drinkFlavor: gameState.drink && gameState.drink.flavor,
            label: '可乐/雪碧',
          },
          artAtlas
        );
      } else {
        drawOpenTrayItem(ctx, font, btn, { pressed: pressed, unlocked: true, burgerReady: burgerReady, label: btn.label }, artAtlas);
      }

      if (guideAction === btn.id) {
        drawGuideGlow(ctx, btn, animTime);
      }
    }
  }

  function renderPlaying(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const guide = level.isTutorial ? getNextGuidedAction(gameState) : null;
    const guideAction = guide ? guide.action : null;
    const burgerReady = isBurgerComplete(gameState);

    renderStatusBarDynamic(ctx, font, layout.statusBarRect, level);
    renderWindowZoneDynamic(ctx, font, layout, gameState.currentOrder, level, burgerReady);
    renderWorkZoneDynamic(ctx, font, layout, guide, guideAction, burgerReady);
    renderTrayZoneDynamic(ctx, font, layout, guideAction, burgerReady);
  }

  // ==================== 通关/失败结算画面（主厨常驻可见） ====================
  function renderLevelClear(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;
    const headline =
      layout.phase === 'all_clear'
        ? '蟹黄堡大满贯通关！'
        : level.isTutorial
        ? '教学关顺利通关！'
        : level.shortName + ' 过关！';
    drawTextWithShadow(ctx, font, headline, s.x + s.w / 2, s.y + s.h * 0.2, Math.min(26, s.w * 0.092), '#7c2d12', '#fff0c8', 'center', s.w - 22, 1.5);

    const starY = s.y + s.h * 0.43;
    const starSize = Math.min(40, s.h * 0.24);
    for (let i = -1; i <= 1; i++) {
      if (artAtlas) {
        artAtlas.drawRegion(ctx, 'icon:star_on', s.x + s.w / 2 + i * (starSize * 1.15) - starSize / 2, starY - starSize / 2, starSize, starSize);
      }
    }

    drawText(ctx, font, '本关赚了 +' + gameState.levelCoins + ' 金币', s.x + s.w / 2, s.y + s.h * 0.67, Math.min(22, s.w * 0.072), '#6b2c0c', 'center', s.w - 20);
    drawText(ctx, font, '总金币 ' + gameState.coins + ' · 出餐 ' + gameState.totalServed + ' 单', s.x + s.w / 2, s.y + s.h * 0.85, Math.min(18, s.w * 0.062), '#9a4a16', 'center', s.w - 20);

    drawChefSpongeBob(ctx, layout.chefRect, animTime, 'happy', font, artAtlas);

    const st = layout.shopTitleRect;
    fillRoundRect(ctx, st.x, st.y, st.w, st.h, 14, '#481a0a', '#d99a4e', 1.6, 0.88);
    drawText(ctx, font, '店面升级（可用金币解锁更多配料）', st.x + st.w / 2, st.y + st.h / 2, 20, '#fef08a', 'center', st.w - 16);

    for (let i = 0; i < layout.upgradeButtons.length; i++) {
      const btn = layout.upgradeButtons[i];
      const u = UPGRADES[i];
      const unlocked = isUpgradeUnlocked(gameState, u.id);
      const canBuy = !unlocked && gameState.coins >= u.cost;
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      const pad = pressed ? 3 : 0;

      const bg = unlocked ? '#dcfce7' : canBuy ? '#fdf2d4' : '#4a3529';
      const border = unlocked ? '#16a34a' : canBuy ? '#d97706' : '#8a6b56';
      fillRoundRect(ctx, btn.x + pad, btn.y + pad + 3, btn.w - pad * 2, btn.h - pad * 2, 18, '#200a02', null, 0, 0.34);
      fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 18, bg, border, 3);

      drawText(ctx, font, u.label, btn.x + btn.w / 2, btn.y + btn.h * 0.28, 22, unlocked ? '#166534' : canBuy ? '#6b2c0c' : '#efe3d6', 'center', btn.w - 16);
      drawText(ctx, font, u.desc, btn.x + btn.w / 2, btn.y + btn.h * 0.56, 17, unlocked ? '#15803d' : canBuy ? '#92400e' : '#cbb9a8', 'center', btn.w - 16);
      const tag = unlocked ? '已解锁' : canBuy ? u.cost + ' 金币 · 点此解锁' : '需 ' + u.cost + ' 金币';
      drawText(ctx, font, tag, btn.x + btn.w / 2, btn.y + btn.h * 0.82, 18, unlocked ? '#16a34a' : canBuy ? '#b45309' : '#a6907e', 'center', btn.w - 16);
    }

    const nextBtn = layout.nextBtn;
    const restartBtn = layout.restartBtn;
    fillRoundRect(ctx, nextBtn.x, nextBtn.y + 4, nextBtn.w, nextBtn.h, 20, '#14532d');
    fillRoundRect(ctx, nextBtn.x, nextBtn.y, nextBtn.w, nextBtn.h, 20, '#1e9e42', '#bbf7d0', 3);
    drawTextWithShadow(ctx, font, layout.phase === 'all_clear' ? '再玩一轮' : '继续下一关', nextBtn.x + nextBtn.w / 2, nextBtn.y + nextBtn.h / 2, 26, '#ffffff', '#14532d', 'center', nextBtn.w - 16, 2);

    fillRoundRect(ctx, restartBtn.x, restartBtn.y + 4, restartBtn.w, restartBtn.h, 20, '#5c2408');
    fillRoundRect(ctx, restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 20, '#b85c19', '#fde68a', 3);
    drawTextWithShadow(ctx, font, '重玩教学关', restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2, 26, '#fffbeb', '#4a1c06', 'center', restartBtn.w - 16, 2);
  }

  function renderLevelFail(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;
    drawText(ctx, font, level.shortName + ' 未达标', s.x + s.w / 2, s.y + s.h * 0.26, 28, '#991b1b', 'center', s.w - 20);
    drawText(ctx, font, gameState.failReason || '别灰心，再来一局吧', s.x + s.w / 2, s.y + s.h * 0.54, 21, '#7f1d1d', 'center', s.w - 22);
    drawText(ctx, font, '已完成 ' + gameState.servedCount + '/' + level.orderCount + ' 单', s.x + s.w / 2, s.y + s.h * 0.78, 19, '#b91c1c', 'center', s.w - 20);

    drawChefSpongeBob(ctx, layout.chefRect, animTime, 'idle', font, artAtlas);

    const retryBtn = layout.retryBtn;
    const restartBtn = layout.restartBtn;
    fillRoundRect(ctx, retryBtn.x, retryBtn.y + 4, retryBtn.w, retryBtn.h, 20, '#7c2d12');
    fillRoundRect(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 20, '#dc5a1c', '#fed7aa', 3);
    drawTextWithShadow(ctx, font, '重玩本关', retryBtn.x + retryBtn.w / 2, retryBtn.y + retryBtn.h / 2, 26, '#ffffff', '#631d09', 'center', retryBtn.w - 16, 2);

    fillRoundRect(ctx, restartBtn.x, restartBtn.y + 4, restartBtn.w, restartBtn.h, 20, '#3b2416');
    fillRoundRect(ctx, restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 20, '#6e4730', '#e2c4a8', 3);
    drawTextWithShadow(ctx, font, '重玩教学关', restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2, 26, '#fffbeb', '#2e160a', 'center', restartBtn.w - 16, 2);
  }

  return {
    mount(hostApp) {
      app = hostApp;
      bgCache = app.createLayerCache({ scope: 'scene' });
      stageCache = app.createLayerCache({ scope: 'scene' });
      artAtlas = createArtAtlas(app.createLayerCache);
      artAtlas.ensureBaked();
      animTime = 0;
      flashBtnId = null;
      flashTimer = 0;
      cachedBox = null;
      cachedPhase = null;
      cachedIsTutorial = null;
      cachedLayout = null;
      bakedStageKey = '';
    },

    unmount() {
      flashBtnId = null;
      flashTimer = 0;
      cachedBox = null;
      cachedPhase = null;
      cachedIsTutorial = null;
      cachedLayout = null;
      bakedStageKey = '';
      bgCache?.dispose();
      stageCache?.dispose();
      artAtlas?.dispose();
      bgCache = null;
      stageCache = null;
      artAtlas = null;
      app = null;
    },

    onLayout() {
      cachedBox = null;
      cachedLayout = null;
      bakedStageKey = '';
      bgCache?.invalidate();
      stageCache?.invalidate();
    },

    cancelPress() {
      flashBtnId = null;
      flashTimer = 0;
    },

    update(dt) {
      animTime += dt;
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        if (flashTimer === 0) flashBtnId = null;
      }
      tickGame(gameState, dt);
      return true;
    },

    onPointer(type, p) {
      if (!app || !app.box || type !== 'pointerdown') return;
      const box = app.box;
      if (p.x < box.left || p.x > box.right || p.y < box.top || p.y > box.bottom) return;

      const layout = getLayout();
      if (!layout) return;
      for (let i = 0; i < layout.hitboxes.length; i++) {
        const rect = layout.hitboxes[i];
        if (hitRect(p, rect)) {
          handleAction(rect.id);
          app.invalidate();
          return;
        }
      }
    },

    render(ctx) {
      if (!app) return;
      drawStaticBg(ctx);
      const layout = getLayout();
      if (!layout) return;
      drawStaticStage(ctx, layout);

      app.applyDesignTransform(ctx);
      if (layout.phase === 'playing') {
        renderPlaying(ctx, app.font, layout);
      } else if (layout.phase === 'level_clear' || layout.phase === 'all_clear') {
        renderLevelClear(ctx, app.font, layout);
      } else {
        renderLevelFail(ctx, app.font, layout);
      }
    },
  };
}
