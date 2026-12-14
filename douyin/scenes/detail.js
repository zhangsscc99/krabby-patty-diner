// 详情页经营主玩法场景（与 scenes/feed.js 严格拆分）。
// 竖屏四区域自上而下不重叠：顶部状态条 → 顾客区（派大星/蟹老板/章鱼哥 + 竖排订单卡）→ 灶台操作区（煎锅 + 餐盘 + 海绵宝宝主厨）→ 底部食材托盘。
// 遵循 container.md：
//   - 所有可点热区 ≥ 88×88 且落在安全区 app.box 内，box 外触点不接（留给宿主返回/个人页手势）
//   - 不使用 ctx.clip()、不弹出业务弹窗/Toast、无玩家文本输入、零外链/零图片素材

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
  drawBurgerStack,
  drawChefSpongeBob,
  drawClockIcon,
  drawCustomerAvatar,
  drawGuideGlow,
  drawIngredientGlyph,
  drawOceanBackground,
  drawStarIcon,
  drawText,
  drawThumbIcon,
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
  let animTime = 0;
  let flashBtnId = null;
  let flashTimer = 0;
  let cachedBox = null;
  let cachedPhase = null;
  let cachedIsTutorial = null;
  let cachedLayout = null;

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
            drawOceanBackground(bctx, bgCache.canvas.width, bgCache.canvas.height, 'detail');
          },
          null,
          null
        );
      } else {
        bgCache.restore(ctx, null);
      }
    } else {
      drawOceanBackground(ctx, cw, ch, 'detail');
    }
  }

  // ==================== 区域 1：顶部状态条（倒计时 / 满意度评分 / 顾客队列） ====================
  function renderStatusBar(ctx, font, bar, level) {
    drawWoodPanel(ctx, bar.x, bar.y, bar.w, bar.h, 16, 'bar');
    const padX = 10;
    const innerH = bar.h - 16;
    const midY = bar.y + bar.h / 2;

    // 左：小闹钟 + 倒计时/教学标签
    const leftW = Math.floor(bar.w * 0.27);
    const leftX = bar.x + padX;
    fillRoundRect(ctx, leftX, midY - innerH / 2, leftW, innerH, 12, '#5a2e14', '#d99b52', 2);
    const clockR = Math.min(14, innerH * 0.34);
    drawClockIcon(ctx, leftX + clockR + 6, midY, clockR);
    const timeText = level.isTutorial ? '教学∞' : Math.ceil(gameState.timeLeft || 0) + 's';
    const timeColor = !level.isTutorial && gameState.timeLeft <= 15 ? '#fca5a5' : '#fff8e1';
    drawText(ctx, font, timeText, leftX + clockR * 2 + 12, midY, Math.min(20, innerH * 0.48), timeColor, 'left', leftW - clockR * 2 - 16);

    // 中：点赞大拇指 + 满意度星级进度条 + 金币
    const rightW = Math.floor(bar.w * 0.25);
    const midX = leftX + leftW + 8;
    const midW = bar.w - padX * 2 - leftW - rightW - 16;
    fillRoundRect(ctx, midX, midY - innerH / 2, midW, innerH, 12, '#5a2e14', '#d99b52', 2);
    const thumbR = Math.min(13, innerH * 0.33);
    drawThumbIcon(ctx, midX + thumbR + 5, midY, thumbR);

    const progressRatio = Math.max(0, Math.min(1, gameState.servedCount / Math.max(1, level.orderCount)));
    const starsLit =
      gameState.servedCount >= level.orderCount
        ? 3
        : gameState.servedCount >= Math.ceil(level.orderCount * 0.66)
        ? 2
        : gameState.servedCount >= 1
        ? 1
        : 0;
    const trackX = midX + thumbR * 2 + 10;
    const coinAreaW = Math.min(62, midW * 0.34);
    const trackW = Math.max(36, midW - thumbR * 2 - coinAreaW - 14);
    const trackH = Math.max(10, innerH * 0.32);
    fillRoundRect(ctx, trackX, midY - trackH / 2 - 4, trackW, trackH, 5, '#3b1c0a');
    if (progressRatio > 0) {
      fillRoundRect(ctx, trackX, midY - trackH / 2 - 4, Math.max(10, trackW * progressRatio), trackH, 5, '#40c057');
    }
    const starR = Math.min(7.5, innerH * 0.2);
    for (let s = 0; s < 3; s++) {
      drawStarIcon(ctx, trackX + (trackW * (s + 0.5)) / 3, midY + innerH * 0.22, starR, s < starsLit);
    }
    drawText(ctx, font, gameState.coins + '金', midX + midW - 6, midY, Math.min(20, innerH * 0.46), '#fde047', 'right', coinAreaW);

    // 右：顾客队列（当前第几单）
    const rightX = bar.x + bar.w - padX - rightW;
    fillRoundRect(ctx, rightX, midY - innerH / 2, rightW, innerH, 12, '#5a2e14', '#d99b52', 2);
    drawText(
      ctx,
      font,
      '顾客 ' + Math.min(level.orderCount, gameState.servedCount + 1) + '/' + level.orderCount,
      rightX + rightW / 2,
      midY,
      Math.min(19, innerH * 0.44),
      '#fef3c7',
      'center',
      rightW - 10
    );
  }

  // ==================== 区域 2：顾客区（当前顾客面向下 + 奶油白竖排订单卡） ====================
  function renderCustomerZone(ctx, font, layout, order, level) {
    const z = layout.customerZoneRect;
    // 蟹堡王暖木窗景底板
    fillRoundRect(ctx, z.x, z.y, z.w, z.h, 20, '#8ad3df', '#5c2f15', 3.5);
    // 顶部暖木门楣与左上角海底圆舷窗装饰（错开顾客头顶，让角色轮廓清晰突出）
    fillRoundRect(ctx, z.x + 4, z.y + 4, z.w - 8, 22, 12, '#b86b35');
    const portholeR = Math.min(26, z.h * 0.12);
    const portCx = z.x + portholeR + 18;
    const portCy = z.y + 32 + portholeR;
    ctx.fillStyle = '#53b7cb';
    ctx.beginPath();
    ctx.arc(portCx, portCy, portholeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9e5828';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 底部柜台前沿木梁（清晰分隔上方顾客侧与下方灶台主厨侧）
    const railH = 16;
    fillRoundRect(ctx, z.x + 3, z.y + z.h - railH - 3, z.w - 6, railH, 8, '#a65c28', '#42200a', 2.5);

    if (!order) return;

    const moodRatio =
      typeof order.patience === 'number' && order.maxPatience > 0
        ? order.patience / order.maxPatience
        : 1;

    // 左侧当前顾客（派大星 / 蟹老板 / 章鱼哥，面向下看着柜台）
    const cr = layout.customerRect;
    const custCx = cr.x + cr.w / 2;
    const tagH = Math.min(32, Math.max(24, cr.h * 0.13));
    const custR = Math.min(cr.w * 0.39, (cr.h - tagH - 18) * 0.44, 78);
    const custCy = cr.y + (cr.h - tagH) * 0.54;
    drawCustomerAvatar(ctx, custCx, custCy, custR, order.customerKind, moodRatio, animTime);

    // 顾客名牌（贴于柜台前，直接标出派大星/蟹老板/章鱼哥）
    const tagW = Math.min(cr.w - 8, 128);
    const tagX = custCx - tagW / 2;
    const tagY = cr.y + cr.h - tagH - 2;
    fillRoundRect(ctx, tagX, tagY, tagW, tagH, tagH / 2, '#fff9eb', '#7c3f18', 2.5);
    drawText(ctx, font, order.customerName, custCx, tagY + tagH / 2, Math.min(20, tagH * 0.68), '#42200a', 'center', tagW - 12);

    // 右侧竖排订单卡（仿 ui-ref.jpg：奶油白圆角竖卡 + 向左指尖 + 右缘竖向耐心条）
    const oc = layout.orderCardRect;
    // 指向顾客的小尖角
    ctx.fillStyle = '#fffdf4';
    ctx.strokeStyle = '#8f4f24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(oc.x + 4, oc.y + oc.h * 0.44);
    ctx.lineTo(oc.x - 10, oc.y + oc.h * 0.5);
    ctx.lineTo(oc.x + 4, oc.y + oc.h * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    fillRoundRect(ctx, oc.x, oc.y, oc.w, oc.h, 18, '#fffdf4', '#8f4f24', 3.5);

    // 卡片头部：汉堡名 + 金币价签
    const headH = Math.max(28, Math.min(36, oc.h * 0.18));
    const priceW = Math.min(68, oc.w * 0.3);
    drawText(
      ctx,
      font,
      order.title,
      oc.x + 12,
      oc.y + headH * 0.58,
      Math.min(21, oc.w * 0.092),
      '#4a2511',
      'left',
      oc.w - priceW - 22
    );
    fillRoundRect(ctx, oc.x + oc.w - priceW - 10, oc.y + 8, priceW, headH - 8, 11, '#fef08a', '#ca8a04', 2);
    drawText(
      ctx,
      font,
      '+' + order.price + '金',
      oc.x + oc.w - priceW / 2 - 10,
      oc.y + 8 + (headH - 8) / 2,
      Math.min(16, (headH - 8) * 0.65),
      '#854d0e',
      'center',
      priceW - 8
    );

    // 右侧竖向耐心条（呼应 ui-ref.jpg 竖卡右侧状态条）
    const barW = 12;
    const barX = oc.x + oc.w - barW - 10;
    const barY = oc.y + headH + 8;
    const barH = Math.max(40, oc.h - headH - 18);
    fillRoundRect(ctx, barX, barY, barW, barH, 6, '#e2e8f0', '#94a3b8', 1.5);
    const fillRatio = level.isTutorial ? 1 : Math.max(0.08, moodRatio);
    const fillH = Math.max(10, barH * fillRatio);
    const barColor = level.isTutorial ? '#22c55e' : moodRatio > 0.5 ? '#22c55e' : moodRatio > 0.25 ? '#f59e0b' : '#ef4444';
    fillRoundRect(ctx, barX, barY + barH - fillH, barW, fillH, 6, barColor);

    // 卡片正文：竖排逐层列出要加的配料（正面写清 + 图标 + ✓ 完成状态）
    const listX = oc.x + 10;
    const listW = barX - listX - 8;
    const listY = oc.y + headH + 6;
    const listH = oc.h - headH - 14;
    const req = order.required;
    const itemGap = 5;
    const rowH = Math.max(24, (listH - itemGap * (req.length - 1)) / req.length);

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
        10,
        done ? '#dcfce7' : '#fff8e6',
        done ? '#16a34a' : '#d99b52',
        2
      );
      const glyphSize = Math.min(rowH * 0.72, 26);
      drawIngredientGlyph(ctx, id, listX + glyphSize * 0.75 + 6, ry + rowH / 2, glyphSize);
      drawText(
        ctx,
        font,
        (i + 1) + '.' + info.short,
        listX + glyphSize * 1.45 + 10,
        ry + rowH / 2,
        Math.min(18, rowH * 0.58),
        done ? '#15803d' : '#4a2511',
        'left',
        listW - glyphSize * 1.6 - 34
      );
      if (done) {
        drawText(ctx, font, '✓', listX + listW - 14, ry + rowH / 2, Math.min(20, rowH * 0.68), '#16a34a', 'center', 24);
      }
    }
  }

  // ==================== 区域 3：灶台操作区（引导条 + 煎锅 / 汉堡餐盘 / 主厨海绵宝宝） ====================
  function renderGrill(ctx, font, r, guideAction) {
    const isPressed = flashBtnId === 'grill' && flashTimer > 0;
    const pad = isPressed ? 3 : 0;
    const status = gameState.grill.status;
    const hasDouble = gameState.unlockedEquipment.indexOf('double_grill') !== -1;
    const borderColor = status === 'ready' ? '#facc15' : hasDouble ? '#fb923c' : '#475569';

    fillRoundRect(ctx, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 18, '#334155', borderColor, 3.5);
    fillRoundRect(ctx, r.x + 8, r.y + 8, r.w - 16, r.h - 16, 13, '#1e293b');
    const grillCx = r.x + r.w / 2;
    const grillCy = r.y + r.h * 0.44;
    const panRx = Math.min(r.w * 0.36, 52);
    const panRy = Math.min(r.h * 0.19, 32);

    // 圆形铸铁煎锅
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(grillCx, grillCy, panRx, panRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (status === 'empty') {
      ctx.fillStyle = 'rgba(201, 111, 91, 0.28)';
      ctx.beginPath();
      ctx.ellipse(grillCx, grillCy, panRx * 0.72, panRy * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      drawText(ctx, font, '煎锅', grillCx, r.y + 24, 18, '#cbd5e1', 'center', r.w - 16);
      drawText(ctx, font, '点此煎肉饼', grillCx, r.y + r.h - 24, 18, '#fef3c7', 'center', r.w - 14);
    } else if (status === 'cooking') {
      const p = gameState.grill.progress;
      ctx.fillStyle = p < 0.5 ? '#c96f5b' : '#9c522d';
      ctx.beginPath();
      ctx.ellipse(grillCx, grillCy, panRx * 0.78, panRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a2511';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      const barW = r.w - 24;
      const barX = r.x + 12;
      const barY = r.y + r.h - 34;
      fillRoundRect(ctx, barX, barY, barW, 14, 7, '#0f172a', '#475569', 1.5);
      fillRoundRect(ctx, barX, barY, Math.max(8, barW * p), 14, 7, '#fb923c');
      drawText(ctx, font, '滋滋煎烤…', grillCx, barY - 14, 16, '#fed7aa', 'center', r.w - 14);
    } else {
      ctx.fillStyle = '#7a3b1e';
      ctx.beginPath();
      ctx.ellipse(grillCx, grillCy, panRx * 0.8, panRy * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#4a1d0b';
      ctx.fillRect(grillCx - panRx * 0.36, grillCy - 3, panRx * 0.24, 5);
      ctx.fillRect(grillCx + panRx * 0.1, grillCy - 3, panRx * 0.24, 5);
      drawText(ctx, font, '熟了!点装盘', grillCx, r.y + r.h - 24, 18, '#fef08a', 'center', r.w - 12);
    }

    if (hasDouble) {
      fillRoundRect(ctx, r.x + 8, r.y + 8, 56, 20, 8, '#ea580c');
      drawText(ctx, font, '2x炉', r.x + 36, r.y + 18, 13, '#fff7ed', 'center', 50);
    }

    if (guideAction === 'grill') {
      drawGuideGlow(ctx, r, animTime);
    }
  }

  function renderPlate(ctx, font, r) {
    // 暖浅木砧板 + 白盘装汉堡
    fillRoundRect(ctx, r.x, r.y, r.w, r.h, 18, '#f6dfb3', '#8f4f24', 3);
    drawText(ctx, font, '汉堡餐盘', r.x + r.w / 2, r.y + 22, 18, '#78350f', 'center', r.w - 12);

    const burgerW = Math.min(r.w * 0.76, r.h * 0.56, 152);
    const baseY = r.y + r.h * 0.76;
    drawBurgerStack(ctx, r.x + r.w / 2, baseY, burgerW, gameState.plate, 1);

    if (gameState.plate.length === 0 && !gameState.lastServedPop) {
      drawText(ctx, font, '先点底面包', r.x + r.w / 2, r.y + r.h * 0.46, 18, '#9a5b25', 'center', r.w - 14);
    }

    if (gameState.lastServedPop) {
      const t = 1 - gameState.lastServedPop.timer / 1.1;
      const py = r.y + r.h * 0.42 - t * 44;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, gameState.lastServedPop.timer * 1.4));
      drawText(ctx, font, gameState.lastServedPop.text, r.x + r.w / 2, py, 28, '#d97706', 'center', r.w - 10);
      ctx.restore();
    }
  }

  function renderStoveZone(ctx, font, layout, guide, guideAction) {
    const st = layout.stoveZoneRect;
    drawWoodPanel(ctx, st.x, st.y, st.w, st.h, 20, 'stove');

    // 顶部内嵌引导条（教学关分步高亮提示 / 错误即时拦截提示）
    const banner = layout.guideBannerRect;
    const hasUrgentFeedback = gameState.feedback && gameState.feedback.timer > 0 && gameState.feedback.kind === 'error';
    const bannerText = hasUrgentFeedback
      ? gameState.feedback.text
      : guide
      ? guide.hint
      : gameState.feedback
      ? gameState.feedback.text
      : shopConfig.shopName;
    const bannerFill = hasUrgentFeedback
      ? '#b91c1c'
      : guide
      ? '#7c3f18'
      : '#5a2e14';
    const bannerStroke = hasUrgentFeedback ? '#fca5a5' : guide ? '#fde047' : '#d99b52';
    fillRoundRect(ctx, banner.x, banner.y, banner.w, banner.h, 12, bannerFill, bannerStroke, 2.5);
    drawText(ctx, font, bannerText, banner.x + banner.w / 2, banner.y + banner.h / 2, Math.min(21, banner.h * 0.54), '#fffbeb', 'center', banner.w - 18);

    // 同一横向带：左煎锅 / 中餐盘 / 右主厨海绵宝宝（三者互不重叠）
    renderGrill(ctx, font, layout.grillRect, guideAction);
    renderPlate(ctx, font, layout.plateRect);

    // 主厨海绵宝宝站位背景轻框 + 矢量主厨（灶台侧常驻可见）
    const cr = layout.chefRect;
    fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 18, 'rgba(255, 248, 225, 0.28)', 'rgba(124, 63, 24, 0.4)', 2);
    const chefMood =
      gameState.chefMoodTimer > 0
        ? gameState.chefMood
        : gameState.grill.status === 'cooking'
        ? 'cooking'
        : 'idle';
    drawChefSpongeBob(ctx, cr, animTime, chefMood, font);
  }

  // ==================== 区域 4：底部食材托盘 ====================
  function renderTrayZone(ctx, font, layout, guideAction) {
    const tz = layout.trayZoneRect;
    drawWoodPanel(ctx, tz.x, tz.y, tz.w, tz.h, 18, 'tray');
    const burgerReady = isBurgerComplete(gameState);

    for (let i = 0; i < layout.trayButtons.length; i++) {
      const btn = layout.trayButtons[i];
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      const pad = pressed ? 3 : 0;

      if (btn.kind === 'topping') {
        const info = INGREDIENTS[btn.toppingId];
        const unlocked = gameState.unlockedToppings.indexOf(btn.toppingId) !== -1;
        const needed = Boolean(
          gameState.currentOrder &&
            gameState.currentOrder.toppings.indexOf(btn.toppingId) !== -1 &&
            gameState.plate.indexOf(btn.toppingId) === -1
        );
        const bg = !unlocked ? '#334155' : needed ? '#fffbeb' : '#f1f5f9';
        const border = !unlocked ? '#64748b' : needed ? '#f59e0b' : '#94a3b8';
        fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 15, bg, border, needed ? 3.5 : 2.5);

        if (unlocked) {
          drawIngredientGlyph(ctx, btn.toppingId, btn.x + btn.w / 2, btn.y + btn.h * 0.36, Math.min(btn.w, btn.h) * 0.44);
          drawText(ctx, font, info.short, btn.x + btn.w / 2, btn.y + btn.h * 0.78, Math.min(22, btn.h * 0.24), '#3b2010', 'center', btn.w - 10);
        } else {
          drawText(ctx, font, info.short, btn.x + btn.w / 2, btn.y + btn.h * 0.38, 20, '#94a3b8', 'center', btn.w - 10);
          drawText(ctx, font, '未解锁', btn.x + btn.w / 2, btn.y + btn.h * 0.72, 16, '#cbd5e1', 'center', btn.w - 10);
        }
      } else {
        let bg = '#fff8e6';
        let border = '#d97706';
        let textColor = '#78350f';

        if (btn.id === 'clear') {
          bg = '#fee2e2';
          border = '#ef4444';
          textColor = '#991b1b';
        } else if (btn.id === 'serve') {
          bg = burgerReady ? '#16a34a' : '#64748b';
          border = burgerReady ? '#bbf7d0' : '#94a3b8';
          textColor = '#ffffff';
        }

        fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 15, bg, border, 3.5);
        if (btn.id === 'bun_bottom' || btn.id === 'bun_top') {
          drawIngredientGlyph(ctx, btn.id, btn.x + btn.w / 2, btn.y + btn.h * 0.36, Math.min(btn.w, btn.h) * 0.44);
          drawText(ctx, font, btn.label, btn.x + btn.w / 2, btn.y + btn.h * 0.78, Math.min(22, btn.h * 0.24), textColor, 'center', btn.w - 10);
        } else {
          drawText(ctx, font, btn.label, btn.x + btn.w / 2, btn.y + btn.h * 0.5, Math.min(26, btn.h * 0.3), textColor, 'center', btn.w - 10);
        }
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

    renderStatusBar(ctx, font, layout.statusBarRect, level);
    renderCustomerZone(ctx, font, layout, gameState.currentOrder, level);
    renderStoveZone(ctx, font, layout, guide, guideAction);
    renderTrayZone(ctx, font, layout, guideAction);
  }

  // ==================== 通关/出餐结算画面（主厨海绵宝宝右侧常驻庆祝、不被遮挡） ====================
  function renderLevelClear(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;
    fillRoundRect(ctx, s.x, s.y, s.w, s.h, 22, '#fff9eb', '#d97706', 4);

    const headline =
      layout.phase === 'all_clear'
        ? '蟹黄堡大满贯通关！'
        : level.isTutorial
        ? '教学关顺利通关！'
        : level.shortName + ' 过关！';
    drawText(ctx, font, headline, s.x + s.w / 2, s.y + s.h * 0.2, Math.min(30, s.w * 0.1), '#92400e', 'center', s.w - 20);

    // 三颗通关金星
    const starY = s.y + s.h * 0.43;
    const starR = Math.min(18, s.h * 0.11);
    for (let i = -1; i <= 1; i++) {
      drawStarIcon(ctx, s.x + s.w / 2 + i * (starR * 2.5), starY, starR, true);
    }

    drawText(
      ctx,
      font,
      '本关赚了 +' + gameState.levelCoins + ' 金币',
      s.x + s.w / 2,
      s.y + s.h * 0.66,
      Math.min(22, s.w * 0.072),
      '#78350f',
      'center',
      s.w - 20
    );
    drawText(
      ctx,
      font,
      '总金币 ' + gameState.coins + ' · 出餐 ' + gameState.totalServed + ' 单',
      s.x + s.w / 2,
      s.y + s.h * 0.85,
      Math.min(18, s.w * 0.062),
      '#b45309',
      'center',
      s.w - 20
    );

    // 右侧主厨海绵宝宝庆祝区（与结算卡不重叠、常驻可见）
    const cr = layout.chefRect;
    drawWoodPanel(ctx, cr.x, cr.y, cr.w, cr.h, 22, 'stove');
    drawChefSpongeBob(ctx, cr, animTime, 'happy', font);

    const st = layout.shopTitleRect;
    drawText(ctx, font, '店面升级（可用金币解锁更多配料）', st.x + st.w / 2, st.y + st.h / 2, 22, '#fef08a', 'center', st.w);

    for (let i = 0; i < layout.upgradeButtons.length; i++) {
      const btn = layout.upgradeButtons[i];
      const u = UPGRADES[i];
      const unlocked = isUpgradeUnlocked(gameState, u.id);
      const canBuy = !unlocked && gameState.coins >= u.cost;
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      const pad = pressed ? 3 : 0;

      const bg = unlocked ? '#dcfce7' : canBuy ? '#fef3c7' : 'rgba(30, 41, 59, 0.78)';
      const border = unlocked ? '#16a34a' : canBuy ? '#f59e0b' : '#64748b';
      fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 18, bg, border, 3.5);

      drawText(ctx, font, u.label, btn.x + btn.w / 2, btn.y + btn.h * 0.28, 24, unlocked ? '#166534' : canBuy ? '#78350f' : '#e2e8f0', 'center', btn.w - 16);
      drawText(ctx, font, u.desc, btn.x + btn.w / 2, btn.y + btn.h * 0.56, 18, unlocked ? '#15803d' : canBuy ? '#92400e' : '#cbd5e1', 'center', btn.w - 16);
      const tag = unlocked ? '已解锁' : canBuy ? u.cost + ' 金币 · 点此解锁' : '需 ' + u.cost + ' 金币';
      drawText(ctx, font, tag, btn.x + btn.w / 2, btn.y + btn.h * 0.82, 19, unlocked ? '#16a34a' : canBuy ? '#d97706' : '#94a3b8', 'center', btn.w - 16);
    }

    const nextBtn = layout.nextBtn;
    const restartBtn = layout.restartBtn;
    fillRoundRect(ctx, nextBtn.x, nextBtn.y, nextBtn.w, nextBtn.h, 20, '#16a34a', '#bbf7d0', 3.5);
    drawText(
      ctx,
      font,
      layout.phase === 'all_clear' ? '再玩一轮' : '继续下一关',
      nextBtn.x + nextBtn.w / 2,
      nextBtn.y + nextBtn.h / 2,
      28,
      '#ffffff',
      'center',
      nextBtn.w - 16
    );

    fillRoundRect(ctx, restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 20, '#b45309', '#fde68a', 3.5);
    drawText(ctx, font, '重玩教学关', restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2, 28, '#fffbeb', 'center', restartBtn.w - 16);
  }

  function renderLevelFail(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;
    fillRoundRect(ctx, s.x, s.y, s.w, s.h, 22, '#fff1f2', '#ef4444', 4);
    drawText(ctx, font, level.shortName + ' 未达标', s.x + s.w / 2, s.y + s.h * 0.26, 30, '#991b1b', 'center', s.w - 20);
    drawText(ctx, font, gameState.failReason || '别灰心，再来一局吧', s.x + s.w / 2, s.y + s.h * 0.54, 22, '#7f1d1d', 'center', s.w - 22);
    drawText(
      ctx,
      font,
      '已完成 ' + gameState.servedCount + '/' + level.orderCount + ' 单',
      s.x + s.w / 2,
      s.y + s.h * 0.78,
      20,
      '#b91c1c',
      'center',
      s.w - 20
    );

    const cr = layout.chefRect;
    drawWoodPanel(ctx, cr.x, cr.y, cr.w, cr.h, 22, 'stove');
    drawChefSpongeBob(ctx, cr, animTime, 'idle', font);

    const retryBtn = layout.retryBtn;
    const restartBtn = layout.restartBtn;
    fillRoundRect(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 20, '#ea580c', '#fed7aa', 3.5);
    drawText(ctx, font, '重玩本关', retryBtn.x + retryBtn.w / 2, retryBtn.y + retryBtn.h / 2, 28, '#ffffff', 'center', retryBtn.w - 16);

    fillRoundRect(ctx, restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 20, '#475569', '#cbd5e1', 3.5);
    drawText(ctx, font, '重玩教学关', restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2, 28, '#ffffff', 'center', restartBtn.w - 16);
  }

  return {
    mount(hostApp) {
      app = hostApp;
      bgCache = app.createLayerCache({ scope: 'scene' });
      animTime = 0;
      flashBtnId = null;
      flashTimer = 0;
      cachedBox = null;
      cachedPhase = null;
      cachedIsTutorial = null;
      cachedLayout = null;
    },

    unmount() {
      flashBtnId = null;
      flashTimer = 0;
      cachedBox = null;
      cachedPhase = null;
      cachedIsTutorial = null;
      cachedLayout = null;
      bgCache?.dispose();
      bgCache = null;
      app = null;
    },

    onLayout() {
      cachedBox = null;
      cachedLayout = null;
      bgCache?.invalidate();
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
      // 详情页持续运行以驱动海绵宝宝呼吸/翻铲动效、教学引导金框与煎锅进度
      return true;
    },

    // 单指点击全部操作：仅响应 app.box 安全区内的点击，不吞宿主边缘手势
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
