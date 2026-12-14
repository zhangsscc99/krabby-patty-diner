// 详情页经营主玩法场景（与 scenes/feed.js 严格拆分）。
// 竖屏四区域自上而下不重叠：顶部状态条 → 顾客区（派大星/蟹老板/章鱼哥 + 竖排订单卡）→ 灶台操作区（煎锅 + 餐盘 + 海绵宝宝主厨）→ 底部食材托盘。
// 遵循 container.md：
//   - 所有可点热区 ≥ 88×88 且落在安全区 app.box 内，box 外触点不接（留给宿主返回/个人页手势）
//   - 不使用 ctx.clip()、不使用 shadowBlur、不弹出业务弹窗/Toast、无玩家文本输入、零外链/零图片素材
//   - 静态背景、木台底板与厚涂图集均通过 createLayerCache 离屏烘焙，渲染帧零渐变开销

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
  tapBunBottom,
  tapBunTop,
  tapGrill,
  tapServe,
  tapTopping,
  tickGame,
} from '../krabby-core.js';
import { computeDetailLayout, hitRect } from '../krabby-layout.js';
import {
  createArtAtlas,
  drawBurgerStack,
  drawChefSpongeBob,
  drawCustomerAvatar,
  drawCustomerWindowChrome,
  drawEateryBackground,
  drawGuideGlow,
  drawIngredientGlyph,
  drawParchmentCard,
  drawSkilletContents,
  drawStatusBarChrome,
  drawStoveCounterChrome,
  drawText,
  drawTextWithShadow,
  drawTrayShelfChrome,
  drawTraySlotButton,
  drawWoodPanel,
  fillRoundRect,
} from '../krabby-render.js';

let shopConfig = { shopName: '蟹黄堡餐厅', version: 2, tutorialEnabled: true };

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
            drawEateryBackground(bctx, bgCache.canvas.width, bgCache.canvas.height, 'detail');
          },
          null,
          null
        );
      } else {
        bgCache.restore(ctx, null);
      }
    } else {
      drawEateryBackground(ctx, cw, ch, 'detail');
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
        drawStatusBarChrome(sctx, layout.statusBarRect);
        drawCustomerWindowChrome(sctx, layout.customerZoneRect);
        drawParchmentCard(sctx, layout.orderCardRect, true);
        drawStoveCounterChrome(sctx, layout);
        drawTrayShelfChrome(sctx, layout.trayZoneRect);
      } else {
        drawParchmentCard(sctx, layout.summaryRect, false);
        const cr = layout.chefRect;
        drawWoodPanel(sctx, cr.x, cr.y, cr.w, cr.h, 22, 'stove');
        fillRoundRect(sctx, cr.x + 8, cr.y + 8, cr.w - 16, cr.h - 16, 16, '#6e3716', '#421d09', 2);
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

  // ==================== 区域 1：顶部状态条动态内容 ====================
  function renderStatusBarDynamic(ctx, font, bar, level) {
    const padX = 10;
    const innerH = bar.h - 16;
    const midY = bar.y + bar.h / 2;

    // 左：立体小闹钟 + 倒计时/教学标签
    const leftW = Math.floor(bar.w * 0.27);
    const leftX = bar.x + padX;
    const clockSize = Math.min(34, innerH * 0.86);
    if (artAtlas) {
      artAtlas.drawRegion(ctx, 'icon:clock', leftX + 2, midY - clockSize / 2, clockSize, clockSize * (104 / 96));
    }
    const timeText = level.isTutorial ? '教学∞' : Math.ceil(gameState.timeLeft || 0) + 's';
    const timeColor = !level.isTutorial && gameState.timeLeft <= 15 ? '#fca5a5' : '#fff8e1';
    drawTextWithShadow(
      ctx,
      font,
      timeText,
      leftX + clockSize + 6,
      midY,
      Math.min(20, innerH * 0.48),
      timeColor,
      '#2a0f04',
      'left',
      leftW - clockSize - 10,
      1.5
    );

    // 中：立体绿点赞 + 玻璃光泽进度条 + 3 颗浮雕金星 + 金币
    const rightW = Math.floor(bar.w * 0.25);
    const midX = leftX + leftW + 8;
    const midW = bar.w - padX * 2 - leftW - rightW - 16;
    const thumbSize = Math.min(32, innerH * 0.82);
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
    const coinAreaW = Math.min(62, midW * 0.34);
    const trackW = Math.max(36, midW - thumbSize - coinAreaW - 12);
    const trackH = Math.max(10, innerH * 0.3);
    const trackY = midY - trackH / 2 - 5;
    fillRoundRect(ctx, trackX, trackY, trackW, trackH, 5, '#2b1206', '#7c441e', 1.2);
    if (progressRatio > 0) {
      const fw = Math.max(10, trackW * progressRatio);
      fillRoundRect(ctx, trackX + 1, trackY + 1, fw - 2, trackH - 2, 4, '#2fb344');
      fillRoundRect(ctx, trackX + 2, trackY + 2, Math.max(4, fw - 4), Math.max(2, trackH * 0.34), 2, 'rgba(220, 252, 231, 0.55)');
    }
    const starSize = Math.min(19, innerH * 0.46);
    for (let s = 0; s < 3; s++) {
      const sx = trackX + (trackW * (s + 0.5)) / 3;
      const sy = midY + innerH * 0.22;
      if (artAtlas) {
        artAtlas.drawRegion(ctx, s < starsLit ? 'icon:star_on' : 'icon:star_off', sx - starSize / 2, sy - starSize / 2, starSize, starSize);
      }
    }
    drawTextWithShadow(
      ctx,
      font,
      gameState.coins + '金',
      midX + midW - 6,
      midY,
      Math.min(20, innerH * 0.46),
      '#fde047',
      '#2c1205',
      'right',
      coinAreaW,
      1.5
    );

    // 右：顾客队列
    const rightX = bar.x + bar.w - padX - rightW;
    drawTextWithShadow(
      ctx,
      font,
      '顾客 ' + Math.min(level.orderCount, gameState.servedCount + 1) + '/' + level.orderCount,
      rightX + rightW / 2,
      midY,
      Math.min(19, innerH * 0.44),
      '#fef3c7',
      '#2c1205',
      'center',
      rightW - 10,
      1.5
    );
  }

  // ==================== 区域 2：顾客与羊皮纸竖排订单卡动态内容 ====================
  function renderCustomerZoneDynamic(ctx, font, layout, order, level) {
    if (!order) return;

    const moodRatio =
      typeof order.patience === 'number' && order.maxPatience > 0
        ? order.patience / order.maxPatience
        : 1;

    // 左侧当前顾客（更大、贴近柜台前沿站位，与参考图 NPC 站位比例一致）
    const cr = layout.customerRect;
    const custCx = cr.x + cr.w / 2;
    const tagH = Math.min(30, Math.max(24, cr.h * 0.12));
    const custR = Math.min(cr.w * 0.45, (cr.h - tagH) * 0.49, 92);
    const custCy = cr.y + cr.h - tagH - custR * 0.82;
    drawCustomerAvatar(ctx, custCx, custCy, custR, order.customerKind, moodRatio, animTime, artAtlas);

    // 精致雕木羊皮顾客铭牌（贴于柜台前）
    const tagW = Math.min(cr.w - 8, 132);
    const tagX = custCx - tagW / 2;
    const tagY = cr.y + cr.h - tagH - 2;
    fillRoundRect(ctx, tagX, tagY + 2, tagW, tagH, tagH / 2, 'rgba(42, 16, 4, 0.36)');
    fillRoundRect(ctx, tagX, tagY, tagW, tagH, tagH / 2, '#fdf3dc', '#783b16', 2.4);
    fillRoundRect(ctx, tagX + 4, tagY + 2, tagW - 8, tagH * 0.32, tagH * 0.2, 'rgba(255, 255, 250, 0.72)');
    drawText(ctx, font, order.customerName, custCx, tagY + tagH / 2 + 0.5, Math.min(20, tagH * 0.66), '#4a200a', 'center', tagW - 12);

    // 右侧羊皮纸竖排订单卡内容
    const oc = layout.orderCardRect;
    const headH = Math.max(30, Math.min(38, oc.h * 0.17));
    const priceW = Math.min(68, oc.w * 0.3);

    // 顶部暖金装饰横带
    fillRoundRect(ctx, oc.x + 8, oc.y + 7, oc.w - 16, headH - 4, 11, '#f3d9a4', '#c28538', 1.4);
    drawText(
      ctx,
      font,
      order.title,
      oc.x + 16,
      oc.y + 7 + (headH - 4) / 2,
      Math.min(20, oc.w * 0.088),
      '#54240b',
      'left',
      oc.w - priceW - 30
    );
    fillRoundRect(ctx, oc.x + oc.w - priceW - 12, oc.y + 10, priceW, headH - 10, 10, '#facc15', '#92400e', 1.8);
    fillRoundRect(ctx, oc.x + oc.w - priceW - 9, oc.y + 12, priceW - 6, 5, 3, 'rgba(255, 253, 232, 0.55)');
    drawText(
      ctx,
      font,
      '+' + order.price + '金',
      oc.x + oc.w - priceW / 2 - 12,
      oc.y + 10 + (headH - 10) / 2,
      Math.min(15, (headH - 10) * 0.65),
      '#6b2d0a',
      'center',
      priceW - 8
    );

    // 右侧立体玻璃管竖向耐心条（呼应 ui-ref.jpg 订单卡右侧竖条！）
    const barW = 13;
    const barX = oc.x + oc.w - barW - 10;
    const barY = oc.y + headH + 9;
    const barH = Math.max(40, oc.h - headH - 20);
    fillRoundRect(ctx, barX, barY, barW, barH, 6.5, '#5c3a21', '#3b1e0c', 1.5);
    const fillRatio = level.isTutorial ? 1 : Math.max(0.08, moodRatio);
    const fillH = Math.max(10, (barH - 4) * fillRatio);
    const barColor = level.isTutorial ? '#2fb344' : moodRatio > 0.5 ? '#2fb344' : moodRatio > 0.25 ? '#f59e0b' : '#dc2626';
    fillRoundRect(ctx, barX + 2, barY + barH - 2 - fillH, barW - 4, fillH, 4.5, barColor);
    // 玻璃管高光竖条
    fillRoundRect(ctx, barX + 3, barY + barH - 1 - fillH, 2.5, Math.max(4, fillH - 2), 1.5, 'rgba(255, 255, 255, 0.45)');

    // 竖排圆碟美食图标 + 清晰标签 + 完成徽章（视觉重心转向饱满圆盘厚涂图标！）
    const listX = oc.x + 10;
    const listW = barX - listX - 8;
    const listY = oc.y + headH + 8;
    const listH = oc.h - headH - 16;
    const req = order.required;
    const itemGap = 5;
    const rowH = Math.max(26, (listH - itemGap * (req.length - 1)) / req.length);

    for (let i = 0; i < req.length; i++) {
      const id = req[i];
      const info = INGREDIENTS[id];
      const done = gameState.plate.indexOf(id) !== -1;
      const ry = listY + i * (rowH + itemGap);

      fillRoundRect(
        ctx,
        listX,
        ry,
        listW,
        rowH,
        12,
        done ? '#e3f7e8' : 'rgba(255, 249, 232, 0.84)',
        done ? '#228b3b' : '#d29c57',
        done ? 2 : 1.5
      );

      // 放大的立体青花圆碟配料厚涂图（呼应参考图饱满圆碟食物图标）
      const medSize = Math.min(rowH * 0.94, 56);
      drawIngredientGlyph(ctx, id, listX + medSize * 0.66 + 4, ry + rowH / 2, medSize * 0.86, artAtlas);

      drawText(
        ctx,
        font,
        (i + 1) + '.' + info.short,
        listX + medSize * 1.32 + 8,
        ry + rowH / 2,
        Math.min(18, rowH * 0.44),
        done ? '#166534' : '#4f240c',
        'left',
        listW - medSize * 1.42 - 28
      );

      if (done) {
        const ckR = Math.min(11, rowH * 0.28);
        const ckX = listX + listW - ckR - 7;
        const ckY = ry + rowH / 2;
        ctx.fillStyle = '#22a346';
        ctx.beginPath();
        ctx.arc(ckX, ckY, ckR, 0, Math.PI * 2);
        ctx.fill();
        drawText(ctx, font, '✓', ckX, ckY + 0.5, ckR * 1.4, '#ffffff', 'center', ckR * 2);
      }
    }
  }

  // ==================== 区域 3：灶台操作区动态内容 ====================
  function renderPlateDynamic(ctx, font, r) {
    // 顶部砧板标牌文字
    drawText(ctx, font, '汉堡餐盘', r.x + r.w / 2, r.y + 16, 16, '#fef3c7', 'center', r.w - 18);

    const burgerW = Math.min(r.w * 0.78, r.h * 0.56, 152);
    // 与木圆砧板（r.y + r.h * 0.67）完美同心对齐！
    const baseY = r.y + r.h * 0.67;
    drawBurgerStack(ctx, r.x + r.w / 2, baseY, burgerW, gameState.plate, 1, artAtlas);

    if (gameState.plate.length === 0 && !gameState.lastServedPop) {
      const pw = Math.min(r.w - 12, 120);
      fillRoundRect(ctx, r.x + (r.w - pw) / 2, r.y + r.h - 30, pw, 26, 13, 'rgba(94, 48, 20, 0.84)', '#f2c87e', 1.4);
      drawText(ctx, font, '先点底面包', r.x + r.w / 2, r.y + r.h - 17, 16, '#fff8e1', 'center', pw - 8);
    }

    if (gameState.lastServedPop) {
      const t = 1 - gameState.lastServedPop.timer / 1.1;
      const py = r.y + r.h * 0.4 - t * 44;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, gameState.lastServedPop.timer * 1.4));
      drawTextWithShadow(ctx, font, gameState.lastServedPop.text, r.x + r.w / 2, py, 28, '#fef08a', '#7c2d12', 'center', r.w - 10, 2.5);
      ctx.restore();
    }
  }

  function renderStoveZoneDynamic(ctx, font, layout, guide, guideAction) {
    // 顶部雕木匾额引导条
    const banner = layout.guideBannerRect;
    const hasUrgentFeedback = gameState.feedback && gameState.feedback.timer > 0 && gameState.feedback.kind === 'error';
    const bannerText = hasUrgentFeedback
      ? gameState.feedback.text
      : guide
      ? guide.hint
      : gameState.feedback
      ? gameState.feedback.text
      : shopConfig.shopName;
    const bannerFill = hasUrgentFeedback ? '#991b1b' : guide ? '#6b2514' : '#4f1e0e';
    const bannerStroke = hasUrgentFeedback ? '#fca5a5' : guide ? '#facc15' : '#d99a4e';
    fillRoundRect(ctx, banner.x, banner.y + 2, banner.w, banner.h, 12, 'rgba(34, 10, 2, 0.36)');
    fillRoundRect(ctx, banner.x, banner.y, banner.w, banner.h, 12, bannerFill, bannerStroke, 2.2);
    fillRoundRect(ctx, banner.x + 5, banner.y + 3, banner.w - 10, 5, 3, 'rgba(255, 226, 172, 0.2)');
    drawTextWithShadow(
      ctx,
      font,
      bannerText,
      banner.x + banner.w / 2,
      banner.y + banner.h / 2 + 0.5,
      Math.min(20, banner.h * 0.52),
      '#fffbeb',
      '#2a0d04',
      'center',
      banner.w - 18,
      1.5
    );

    // 左：铸铁煎锅动态内容（生熟肉饼 + 热气 + 火候条）
    const gr = layout.grillRect;
    const hasDouble = gameState.unlockedEquipment.indexOf('double_grill') !== -1;
    drawSkilletContents(ctx, font, gr, gameState.grill, hasDouble, animTime, artAtlas);
    if (flashBtnId === 'grill' && flashTimer > 0) {
      fillRoundRect(ctx, gr.x + 4, gr.y + 4, gr.w - 8, gr.h - 8, 16, 'rgba(255, 240, 190, 0.16)');
    }
    if (guideAction === 'grill') {
      drawGuideGlow(ctx, gr, animTime);
    }

    // 中：木砧板青花盘 + 叠层厚涂蟹黄堡
    renderPlateDynamic(ctx, font, layout.plateRect);

    // 右：厚涂海绵宝宝主厨（在暖胡桃木壁龛前常驻可见，无丑白框）
    const chefMood =
      gameState.chefMoodTimer > 0
        ? gameState.chefMood
        : gameState.grill.status === 'cooking'
        ? 'cooking'
        : 'idle';
    drawChefSpongeBob(ctx, layout.chefRect, animTime, chefMood, font, artAtlas);
  }

  // ==================== 区域 4：底部食材托盘动态器皿按钮 ====================
  function renderTrayZoneDynamic(ctx, font, layout, guideAction) {
    const burgerReady = isBurgerComplete(gameState);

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
        drawTraySlotButton(
          ctx,
          font,
          btn,
          { pressed: pressed, unlocked: unlocked, needed: needed, label: info.short },
          artAtlas
        );
      } else {
        drawTraySlotButton(
          ctx,
          font,
          btn,
          { pressed: pressed, unlocked: true, burgerReady: burgerReady, label: btn.label },
          artAtlas
        );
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

    renderStatusBarDynamic(ctx, font, layout.statusBarRect, level);
    renderCustomerZoneDynamic(ctx, font, layout, gameState.currentOrder, level);
    renderStoveZoneDynamic(ctx, font, layout, guide, guideAction);
    renderTrayZoneDynamic(ctx, font, layout, guideAction);
  }

  // ==================== 通关/失败结算画面（保持主厨常驻可见、暖木厚涂统一） ====================
  function renderLevelClear(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;

    const headline =
      layout.phase === 'all_clear'
        ? '蟹黄堡大满贯通关！'
        : level.isTutorial
        ? '教学关顺利通关！'
        : level.shortName + ' 过关！';
    drawTextWithShadow(ctx, font, headline, s.x + s.w / 2, s.y + s.h * 0.2, Math.min(28, s.w * 0.095), '#7c2d12', 'rgba(255, 240, 200, 0.7)', 'center', s.w - 22, 1.5);

    const starY = s.y + s.h * 0.43;
    const starSize = Math.min(40, s.h * 0.24);
    for (let i = -1; i <= 1; i++) {
      if (artAtlas) {
        artAtlas.drawRegion(ctx, 'icon:star_on', s.x + s.w / 2 + i * (starSize * 1.15) - starSize / 2, starY - starSize / 2, starSize, starSize);
      }
    }

    drawText(ctx, font, '本关赚了 +' + gameState.levelCoins + ' 金币', s.x + s.w / 2, s.y + s.h * 0.67, Math.min(22, s.w * 0.072), '#6b2c0c', 'center', s.w - 20);
    drawText(ctx, font, '总金币 ' + gameState.coins + ' · 出餐 ' + gameState.totalServed + ' 单', s.x + s.w / 2, s.y + s.h * 0.85, Math.min(18, s.w * 0.062), '#9a4a16', 'center', s.w - 20);

    // 右侧厚涂主厨海绵宝宝庆祝区
    drawChefSpongeBob(ctx, layout.chefRect, animTime, 'happy', font, artAtlas);

    const st = layout.shopTitleRect;
    fillRoundRect(ctx, st.x, st.y, st.w, st.h, 12, 'rgba(72, 26, 10, 0.85)', '#d99a4e', 1.6);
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
      fillRoundRect(ctx, btn.x + pad, btn.y + pad + 3, btn.w - pad * 2, btn.h - pad * 2, 18, 'rgba(32, 10, 2, 0.34)');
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
    drawTextWithShadow(
      ctx,
      font,
      layout.phase === 'all_clear' ? '再玩一轮' : '继续下一关',
      nextBtn.x + nextBtn.w / 2,
      nextBtn.y + nextBtn.h / 2,
      26,
      '#ffffff',
      '#14532d',
      'center',
      nextBtn.w - 16,
      2
    );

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
