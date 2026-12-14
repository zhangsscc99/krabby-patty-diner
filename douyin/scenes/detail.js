// 详情页经营主玩法场景（与 scenes/feed.js 严格拆分）。
// 完整经营循环：顾客上门 → 正面展示订单卡 → 煎肉饼与按步叠汉堡 → 出餐收金币 → 过关解锁新配料/设备。
// 遵循 container.md：
//   - 所有可点热区 ≥ 88×88 且落在安全区 app.box 内，box 外触点不接（留给宿主返回/个人页手势）
//   - 不使用 ctx.clip()、不弹出业务弹窗/Toast、无玩家文本输入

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
  drawCustomerAvatar,
  drawGuideGlow,
  drawIngredientGlyph,
  drawOceanBackground,
  drawText,
  fillRoundRect,
} from '../krabby-render.js';

let shopConfig = { shopName: '蟹黄堡餐厅', version: 1, tutorialEnabled: true };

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
  let cachedLayout = null;

  function getLayout() {
    if (!app || !app.box) return null;
    if (cachedBox === app.box && cachedPhase === gameState.phase && cachedLayout) {
      return cachedLayout;
    }
    cachedBox = app.box;
    cachedPhase = gameState.phase;
    cachedLayout = computeDetailLayout(app.box, gameState.phase);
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

  function renderOrderCard(ctx, font, orderRect, order, level) {
    fillRoundRect(ctx, orderRect.x, orderRect.y, orderRect.w, orderRect.h, 20, '#fff9eb', '#8f4f24', 3.5);
    if (!order) return;

    // 左侧顾客与耐心条
    const custColW = Math.min(136, orderRect.w * 0.27);
    const custCx = orderRect.x + custColW * 0.5 + 4;
    const custR = Math.min(40, custColW * 0.34, orderRect.h * 0.28);
    const custCy = orderRect.y + orderRect.h * 0.42;
    const moodRatio =
      typeof order.patience === 'number' && order.maxPatience > 0
        ? order.patience / order.maxPatience
        : 1;
    drawCustomerAvatar(ctx, custCx, custCy, custR, order.customerKind, moodRatio);

    // 耐心条或教学标签
    const barW = custColW - 18;
    const barH = 16;
    const barX = custCx - barW / 2;
    const barY = orderRect.y + orderRect.h - 32;
    if (level.isTutorial) {
      fillRoundRect(ctx, barX, barY - 4, barW, 24, 12, '#dcfce7', '#22c55e', 2);
      drawText(ctx, font, '慢慢做', custCx, barY + 8, 18, '#15803d', 'center', barW - 8);
    } else {
      fillRoundRect(ctx, barX, barY, barW, barH, 8, '#e2e8f0', '#94a3b8', 1.5);
      const fillW = Math.max(8, barW * moodRatio);
      const barColor = moodRatio > 0.5 ? '#22c55e' : moodRatio > 0.25 ? '#f59e0b' : '#ef4444';
      fillRoundRect(ctx, barX, barY, fillW, barH, 8, barColor);
    }

    // 右侧订单内容（正面写清要加什么）
    const cardX = orderRect.x + custColW + 8;
    const cardW = orderRect.x + orderRect.w - cardX - 12;
    const topY = orderRect.y + 24;

    drawText(ctx, font, order.title, cardX, topY, 26, '#4a2511', 'left', cardW - 96);
    fillRoundRect(ctx, cardX + cardW - 86, topY - 15, 86, 30, 14, '#fef08a', '#ca8a04', 2);
    drawText(ctx, font, '+' + order.price + '金', cardX + cardW - 43, topY, 20, '#854d0e', 'center', 78);

    drawText(ctx, font, '订单要加：', cardX, topY + 34, 21, '#7c2d12', 'left', cardW);

    // 正面列出每一项必加步骤徽章（带已完成 ✓ 状态）
    const req = order.required;
    const cols = req.length <= 4 ? req.length : 3;
    const rows = Math.ceil(req.length / cols);
    const chipGap = 6;
    const chipW = (cardW - chipGap * (cols - 1)) / cols;
    const chipsTop = topY + 52;
    const availH = orderRect.y + orderRect.h - chipsTop - 10;
    const chipH = Math.max(26, Math.min(38, (availH - chipGap * (rows - 1)) / rows));

    for (let i = 0; i < req.length; i++) {
      const id = req[i];
      const info = INGREDIENTS[id];
      const done = gameState.plate.indexOf(id) !== -1;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rx = cardX + col * (chipW + chipGap);
      const ry = chipsTop + row * (chipH + chipGap);
      fillRoundRect(
        ctx,
        rx,
        ry,
        chipW,
        chipH,
        10,
        done ? '#dcfce7' : '#ffffff',
        done ? '#16a34a' : info.color,
        2.5
      );
      const label = (done ? '✓' : '') + info.short;
      drawText(ctx, font, label, rx + chipW / 2, ry + chipH / 2, Math.min(20, chipH * 0.62), done ? '#15803d' : '#334155', 'center', chipW - 8);
    }
  }

  function renderGrill(ctx, font, r, guideAction) {
    const isPressed = flashBtnId === 'grill' && flashTimer > 0;
    const pad = isPressed ? 3 : 0;
    const status = gameState.grill.status;
    const hasDouble = gameState.unlockedEquipment.indexOf('double_grill') !== -1;
    const borderColor = status === 'ready' ? '#facc15' : hasDouble ? '#fb923c' : '#94a3b8';

    fillRoundRect(ctx, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 22, '#334155', borderColor, 4);
    // 铁板纹理
    fillRoundRect(ctx, r.x + 12, r.y + 12, r.w - 24, r.h - 24, 16, '#1e293b');
    const grillCx = r.x + r.w / 2;
    const grillCy = r.y + r.h * 0.44;
    const panRx = Math.min(r.w * 0.34, 66);
    const panRy = Math.min(r.h * 0.22, 36);

    // 圆形煎盘
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(grillCx, grillCy, panRx, panRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (status === 'empty') {
      // 虚线空锅轮廓 + 肉饼剪影提示
      ctx.fillStyle = 'rgba(201, 111, 91, 0.25)';
      ctx.beginPath();
      ctx.ellipse(grillCx, grillCy, panRx * 0.72, panRy * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      drawText(ctx, font, hasDouble ? '双火煎锅' : '点此煎肉饼', grillCx, r.y + r.h - 26, 24, '#e2e8f0', 'center', r.w - 20);
    } else if (status === 'cooking') {
      // 正在煎烤的肉饼
      const p = gameState.grill.progress;
      ctx.fillStyle = p < 0.5 ? '#c96f5b' : '#9c522d';
      ctx.beginPath();
      ctx.ellipse(grillCx, grillCy, panRx * 0.78, panRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a2511';
      ctx.lineWidth = 3;
      ctx.stroke();
      // 进度条
      const barW = r.w - 36;
      const barX = r.x + 18;
      const barY = r.y + r.h - 40;
      fillRoundRect(ctx, barX, barY, barW, 18, 9, '#0f172a', '#475569', 1.5);
      fillRoundRect(ctx, barX, barY, Math.max(10, barW * p), 18, 9, '#fb923c');
      drawText(ctx, font, '滋滋煎烤…', grillCx, barY - 14, 20, '#fed7aa', 'center', r.w - 20);
    } else {
      // 煎熟发光待夹取
      ctx.fillStyle = '#7a3b1e';
      ctx.beginPath();
      ctx.ellipse(grillCx, grillCy, panRx * 0.8, panRy * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.stroke();
      // 烤纹
      ctx.fillStyle = '#4a1d0b';
      ctx.fillRect(grillCx - panRx * 0.36, grillCy - 4, panRx * 0.24, 6);
      ctx.fillRect(grillCx + panRx * 0.1, grillCy - 4, panRx * 0.24, 6);
      drawText(ctx, font, '熟了！点此装盘', grillCx, r.y + r.h - 26, 24, '#fef08a', 'center', r.w - 18);
    }

    if (hasDouble) {
      fillRoundRect(ctx, r.x + 10, r.y + 8, 76, 24, 10, '#ea580c');
      drawText(ctx, font, '2x火候', r.x + 48, r.y + 20, 16, '#fff7ed', 'center', 70);
    }

    if (guideAction === 'grill') {
      drawGuideGlow(ctx, r, animTime);
    }
  }

  function renderPlate(ctx, font, r) {
    fillRoundRect(ctx, r.x, r.y + 8, r.w, r.h - 16, 20, 'rgba(255, 248, 225, 0.16)', 'rgba(255, 232, 163, 0.5)', 3);
    drawText(ctx, font, '汉堡装盘区', r.x + r.w / 2, r.y + 30, 22, '#fff3cd', 'center', r.w - 16);

    const burgerW = Math.min(r.w * 0.78, r.h * 0.56, 195);
    const baseY = r.y + r.h * 0.72;
    drawBurgerStack(ctx, r.x + r.w / 2, baseY, burgerW, gameState.plate, 1);

    if (gameState.plate.length === 0) {
      drawText(ctx, font, '点击下方【底面包】', r.x + r.w / 2, r.y + r.h * 0.46, 22, 'rgba(255,255,255,0.82)', 'center', r.w - 20);
    }

    if (gameState.lastServedPop) {
      const t = 1 - gameState.lastServedPop.timer / 1.1;
      const py = r.y + r.h * 0.42 - t * 48;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, gameState.lastServedPop.timer * 1.4));
      drawText(ctx, font, gameState.lastServedPop.text, r.x + r.w / 2, py, 34, '#fde047', 'center', r.w - 16);
      ctx.restore();
    }
  }

  function renderPlaying(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const guide = level.isTutorial ? getNextGuidedAction(gameState) : null;
    const guideAction = guide ? guide.action : null;

    // 1. 顶部 HUD 栏
    const hud = layout.hudRect;
    fillRoundRect(ctx, hud.x, hud.y, hud.w, hud.h, 18, 'rgba(8, 38, 54, 0.72)', 'rgba(255, 232, 163, 0.45)', 2.5);
    drawText(ctx, font, level.shortName, hud.x + 14, hud.y + hud.h * 0.34, 24, '#fef08a', 'left', hud.w * 0.48);
    drawText(
      ctx,
      font,
      '订单 ' + gameState.servedCount + '/' + level.orderCount,
      hud.x + 14,
      hud.y + hud.h * 0.74,
      21,
      '#bae6fd',
      'left',
      hud.w * 0.48
    );

    const timeText = level.isTutorial
      ? '教学不限时'
      : '剩余 ' + Math.ceil(gameState.timeLeft || 0) + ' 秒';
    drawText(ctx, font, '金币 ' + gameState.coins, hud.x + hud.w - 14, hud.y + hud.h * 0.34, 26, '#fde047', 'right', hud.w * 0.48);
    drawText(
      ctx,
      font,
      timeText,
      hud.x + hud.w - 14,
      hud.y + hud.h * 0.74,
      21,
      !level.isTutorial && gameState.timeLeft <= 15 ? '#fca5a5' : '#e0f2fe',
      'right',
      hud.w * 0.48
    );

    // 2. 顾客 + 订单卡
    renderOrderCard(ctx, font, layout.orderRect, gameState.currentOrder, level);

    // 3. 教学引导 / 实时反馈条（画布内嵌，非 Toast/弹窗）
    const banner = layout.bannerRect;
    const hasUrgentFeedback = gameState.feedback && gameState.feedback.timer > 0 && gameState.feedback.kind === 'error';
    const bannerText = hasUrgentFeedback
      ? gameState.feedback.text
      : guide
      ? guide.hint
      : gameState.feedback
      ? gameState.feedback.text
      : shopConfig.shopName;
    const bannerFill = hasUrgentFeedback
      ? 'rgba(185, 28, 28, 0.85)'
      : guide
      ? 'rgba(180, 83, 9, 0.86)'
      : 'rgba(12, 74, 110, 0.78)';
    const bannerStroke = hasUrgentFeedback ? '#fca5a5' : guide ? '#fde047' : '#7dd3fc';
    fillRoundRect(ctx, banner.x, banner.y, banner.w, banner.h, 14, bannerFill, bannerStroke, 2.5);
    drawText(ctx, font, bannerText, banner.x + banner.w / 2, banner.y + banner.h / 2, Math.min(25, banner.h * 0.56), '#ffffff', 'center', banner.w - 20);

    // 4. 制作台背景台面（左煎锅 + 右装盘）
    const st = layout.stationRect;
    fillRoundRect(ctx, st.x, st.y, st.w, st.h, 24, 'rgba(110, 61, 30, 0.42)', 'rgba(255, 232, 163, 0.32)', 2.5);
    renderGrill(ctx, font, layout.grillRect, guideAction);
    renderPlate(ctx, font, layout.plateRect);

    // 5. 第一排：4 个配料按钮（全部 ≥ 88×88）
    for (let i = 0; i < layout.toppingButtons.length; i++) {
      const btn = layout.toppingButtons[i];
      const info = INGREDIENTS[btn.toppingId];
      const unlocked = gameState.unlockedToppings.indexOf(btn.toppingId) !== -1;
      const needed = Boolean(
        gameState.currentOrder &&
          gameState.currentOrder.toppings.indexOf(btn.toppingId) !== -1 &&
          gameState.plate.indexOf(btn.toppingId) === -1
      );
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      const pad = pressed ? 3 : 0;

      const bg = !unlocked ? 'rgba(30, 41, 59, 0.72)' : needed ? '#fffbeb' : '#f1f5f9';
      const border = !unlocked ? '#64748b' : needed ? '#f59e0b' : '#94a3b8';
      fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 16, bg, border, needed ? 4 : 2.5);

      if (unlocked) {
        drawIngredientGlyph(ctx, btn.toppingId, btn.x + btn.w / 2, btn.y + btn.h * 0.36, Math.min(btn.w, btn.h) * 0.44);
        drawText(ctx, font, info.short, btn.x + btn.w / 2, btn.y + btn.h * 0.76, 24, '#1e293b', 'center', btn.w - 10);
      } else {
        drawText(ctx, font, info.short, btn.x + btn.w / 2, btn.y + btn.h * 0.38, 23, '#94a3b8', 'center', btn.w - 10);
        drawText(ctx, font, '未解锁', btn.x + btn.w / 2, btn.y + btn.h * 0.72, 19, '#cbd5e1', 'center', btn.w - 10);
      }

      if (guideAction === btn.id) {
        drawGuideGlow(ctx, btn, animTime);
      }
    }

    // 6. 第二排：底面包 / 顶面包 / 重做 / 出餐（全部 ≥ 88×88）
    const burgerReady = isBurgerComplete(gameState);
    for (let i = 0; i < layout.actionButtons.length; i++) {
      const btn = layout.actionButtons[i];
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      const pad = pressed ? 3 : 0;
      let bg = '#fef3c7';
      let border = '#d97706';
      let textColor = '#78350f';

      if (btn.id === 'clear') {
        bg = '#fee2e2';
        border = '#ef4444';
        textColor = '#991b1b';
      } else if (btn.id === 'serve') {
        bg = burgerReady ? '#16a34a' : '#475569';
        border = burgerReady ? '#bbf7d0' : '#94a3b8';
        textColor = '#ffffff';
      }

      fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 16, bg, border, 3.5);

      if (btn.id === 'bun_bottom' || btn.id === 'bun_top') {
        drawIngredientGlyph(ctx, btn.id, btn.x + btn.w / 2, btn.y + btn.h * 0.34, Math.min(btn.w, btn.h) * 0.44);
        drawText(ctx, font, btn.label, btn.x + btn.w / 2, btn.y + btn.h * 0.76, 24, textColor, 'center', btn.w - 10);
      } else {
        drawText(ctx, font, btn.label, btn.x + btn.w / 2, btn.y + btn.h * 0.5, 28, textColor, 'center', btn.w - 10);
      }

      if (guideAction === btn.id) {
        drawGuideGlow(ctx, btn, animTime);
      }
    }
  }

  function renderLevelClear(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;
    fillRoundRect(ctx, s.x, s.y, s.w, s.h, 24, '#fff9eb', '#f59e0b', 4);

    const headline = layout.phase === 'all_clear' ? '蟹黄堡大满贯通关！' : level.shortName + ' 顺利过关！';
    drawText(ctx, font, headline, s.x + s.w / 2, s.y + s.h * 0.24, Math.min(38, s.w * 0.08), '#92400e', 'center', s.w - 24);
    drawText(
      ctx,
      font,
      '本关收入 +' + gameState.levelCoins + ' 金币  ·  当前金币 ' + gameState.coins,
      s.x + s.w / 2,
      s.y + s.h * 0.54,
      Math.min(26, s.w * 0.055),
      '#78350f',
      'center',
      s.w - 24
    );
    drawText(
      ctx,
      font,
      '累计出餐 ' + gameState.totalServed + ' 单  ·  历史最高 ' + gameState.bestCoins + ' 金币',
      s.x + s.w / 2,
      s.y + s.h * 0.79,
      Math.min(22, s.w * 0.048),
      '#b45309',
      'center',
      s.w - 24
    );

    const st = layout.shopTitleRect;
    drawText(ctx, font, '店面升级（点击金币解锁新配料或设备）', st.x + st.w / 2, st.y + st.h / 2, 24, '#fef08a', 'center', st.w);

    for (let i = 0; i < layout.upgradeButtons.length; i++) {
      const btn = layout.upgradeButtons[i];
      const u = UPGRADES[i];
      const unlocked = isUpgradeUnlocked(gameState, u.id);
      const canBuy = !unlocked && gameState.coins >= u.cost;
      const pressed = flashBtnId === btn.id && flashTimer > 0;
      const pad = pressed ? 3 : 0;

      const bg = unlocked ? '#dcfce7' : canBuy ? '#fef3c7' : 'rgba(30, 41, 59, 0.72)';
      const border = unlocked ? '#16a34a' : canBuy ? '#f59e0b' : '#64748b';
      fillRoundRect(ctx, btn.x + pad, btn.y + pad, btn.w - pad * 2, btn.h - pad * 2, 18, bg, border, 3.5);

      drawText(ctx, font, u.label, btn.x + btn.w / 2, btn.y + btn.h * 0.28, 25, unlocked ? '#166534' : canBuy ? '#78350f' : '#e2e8f0', 'center', btn.w - 16);
      drawText(ctx, font, u.desc, btn.x + btn.w / 2, btn.y + btn.h * 0.56, 19, unlocked ? '#15803d' : canBuy ? '#92400e' : '#cbd5e1', 'center', btn.w - 16);
      const tag = unlocked ? '已解锁' : canBuy ? u.cost + ' 金币 · 点此解锁' : '需 ' + u.cost + ' 金币';
      drawText(ctx, font, tag, btn.x + btn.w / 2, btn.y + btn.h * 0.82, 20, unlocked ? '#16a34a' : canBuy ? '#d97706' : '#94a3b8', 'center', btn.w - 16);
    }

    const nextBtn = layout.nextBtn;
    const restartBtn = layout.restartBtn;
    fillRoundRect(ctx, nextBtn.x, nextBtn.y, nextBtn.w, nextBtn.h, 20, '#16a34a', '#bbf7d0', 3.5);
    drawText(
      ctx,
      font,
      layout.phase === 'all_clear' ? '再玩一轮' : '进入下一关',
      nextBtn.x + nextBtn.w / 2,
      nextBtn.y + nextBtn.h / 2,
      30,
      '#ffffff',
      'center',
      nextBtn.w - 16
    );

    fillRoundRect(ctx, restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 20, '#b45309', '#fde68a', 3.5);
    drawText(ctx, font, '重开商店', restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2, 30, '#fffbeb', 'center', restartBtn.w - 16);
  }

  function renderLevelFail(ctx, font, layout) {
    const level = getCurrentLevel(gameState);
    const s = layout.summaryRect;
    fillRoundRect(ctx, s.x, s.y, s.w, s.h, 24, '#fff1f2', '#ef4444', 4);
    drawText(ctx, font, level.shortName + ' 未达标', s.x + s.w / 2, s.y + s.h * 0.25, 38, '#991b1b', 'center', s.w - 24);
    drawText(ctx, font, gameState.failReason || '别灰心，再来一局吧', s.x + s.w / 2, s.y + s.h * 0.5, 26, '#7f1d1d', 'center', s.w - 28);
    drawText(
      ctx,
      font,
      '已完成 ' + gameState.servedCount + '/' + level.orderCount + ' 单  ·  当前金币 ' + gameState.coins,
      s.x + s.w / 2,
      s.y + s.h * 0.74,
      24,
      '#b91c1c',
      'center',
      s.w - 24
    );

    const retryBtn = layout.retryBtn;
    const restartBtn = layout.restartBtn;
    fillRoundRect(ctx, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h, 20, '#ea580c', '#fed7aa', 3.5);
    drawText(ctx, font, '重玩本关', retryBtn.x + retryBtn.w / 2, retryBtn.y + retryBtn.h / 2, 30, '#ffffff', 'center', retryBtn.w - 16);

    fillRoundRect(ctx, restartBtn.x, restartBtn.y, restartBtn.w, restartBtn.h, 20, '#475569', '#cbd5e1', 3.5);
    drawText(ctx, font, '重开商店', restartBtn.x + restartBtn.w / 2, restartBtn.y + restartBtn.h / 2, 30, '#ffffff', 'center', restartBtn.w - 16);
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
      cachedLayout = null;
    },

    unmount() {
      flashBtnId = null;
      flashTimer = 0;
      cachedBox = null;
      cachedPhase = null;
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
      // 游玩态持续推进煎锅/引导动画/倒计时，结算态仅在按钮闪烁时刷新
      return gameState.phase === 'playing' || flashTimer > 0;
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
