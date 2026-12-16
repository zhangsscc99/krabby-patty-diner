// 蟹黄堡餐厅 Web 版 — Round 2 深度厚涂连续场景渲染器
// 重点升级：
//   1. 彻底消除 21 条长直硬边（采用波浪檐口、自然微倾订单卡、2.5D 透视弧边工位、叠放餐具破边）
//   2. Band 0（顶部 HUD 带）：敞开比奇堡珊瑚花檐+发光浮球灯+多彩航海旗+精雕木牌，色彩与边缘细节对齐参考图
//   3. Band 2（主厨与工作带）：新增蟹堡王彩绘瓷砖腰线、后厨多彩调料壁架与「最佳员工」画框、修正烟罩位置不遮铲子，
//      赋予海绵宝宝周身丰富的冷暖环境色彩层次与立体感
//   4. Band 3（底部食材带）：告别暗棕格子框，升级为暖木+青花瓷碗/藤编篮/格纹餐布+丰盛溢出食材堆，边缘与色数大幅提升！

import {
  INGREDIENTS,
  getExpectedNextAction,
  isBurgerComplete,
} from './core.js';
import {
  makeRng,
  organicRoundRectPath,
  drawSoftShadow,
  paintBrushTexture,
  drawWoodSurface,
  drawCoralGarden,
  drawFoodLayer,
  drawStackedBurger,
  drawWoodHudPill,
} from './paint.js';
import { createCharacterCache } from './characters.js';

const INK = '#3c1e0e';
const FONT_FAMILY = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif';

export function createSceneRenderer(layout) {
  const W = layout.width;
  const H = layout.height;

  const staticCanvas = document.createElement('canvas');
  staticCanvas.width = W;
  staticCanvas.height = H;
  const sctx = staticCanvas.getContext('2d');

  const charCache = createCharacterCache();

  const orderCardCanvas = document.createElement('canvas');
  orderCardCanvas.width = Math.ceil(layout.windowZone.orderCard.w) + 32;
  orderCardCanvas.height = Math.ceil(layout.windowZone.orderCard.h) + 36;
  const octx = orderCardCanvas.getContext('2d');
  let cachedOrderKey = '';

  const sillFrontCanvas = document.createElement('canvas');
  sillFrontCanvas.width = W;
  sillFrontCanvas.height = 148;
  const sfctx = sillFrontCanvas.getContext('2d');

  const counterClipTopY = layout.stations.counter.y - 6;

  bakeStaticScene(sctx, sfctx, layout);

  function ensureOrderCardCache(state) {
    const order = state.currentOrder;
    const key = order
      ? `${order.id}_${state.assembly.length}_${state.level.isTutorial ? 1 : 0}`
      : 'none';
    if (key === cachedOrderKey) return;
    cachedOrderKey = key;
    octx.clearRect(0, 0, orderCardCanvas.width, orderCardCanvas.height);
    if (!order) return;
    drawOrderCardToOffscreen(octx, layout.windowZone.orderCard.w, layout.windowZone.orderCard.h, order, state);
  }

  function render(ctx, state, nowSec) {
    ctx.save();

    // 1. 静态整幅底层（1 次 drawImage）
    ctx.drawImage(staticCanvas, 0, 0);

    // 2. 窗外活跃顾客（站在木窗台后方，自然遮挡下半身）
    const order = state.currentOrder;
    if (order && order.customer) {
      const custBox = layout.windowZone.customerBox;
      const sprite = charCache.getCustomer(order.customer.kind, state.customerMood);
      const enterEase = 1 - Math.pow(1 - Math.min(1, state.customerEnterAnim), 3);
      const slideOffsetX = (1 - enterEase) * -86;
      const bobY = Math.sin(nowSec * 2.4) * 3.0;

      ctx.save();
      ctx.beginPath();
      ctx.rect(28, 196, 310, 392);
      ctx.clip();
      const drawW = 288;
      const drawH = 306;
      const dx = custBox.x + (custBox.w - drawW) * 0.5 + slideOffsetX;
      const dy = custBox.y + 42 + bobY;
      ctx.drawImage(sprite, dx, dy, drawW, drawH);
      ctx.restore();
    }

    // 3. 窗台前遮挡木沿 + 顾客木牌
    ctx.drawImage(sillFrontCanvas, 0, 560);
    if (order && order.customer) {
      drawCustomerNameplate(ctx, layout.windowZone.customerBox, order.customer);
    }

    // 4. 悬挂订单卡（微倾 1.6° 自然手挂感，既生动又杜绝纯垂直机械直线）
    ensureOrderCardCache(state);
    const oc = layout.windowZone.orderCard;
    const sway = 0.026 + Math.sin(nowSec * 1.4) * 0.008;
    ctx.save();
    ctx.translate(oc.x + oc.w * 0.5, oc.y + 8);
    ctx.rotate(sway);
    ctx.drawImage(orderCardCanvas, -oc.w * 0.5 - 16, -18);
    ctx.restore();

    // 5. 收银机实时屏幕
    drawCashRegisterDynamic(ctx, layout.windowZone.register, state, nowSec);

    // 6. 顶部 HUD 实时数据
    drawDynamicHud(ctx, layout, state);

    // 7. 主厨海绵宝宝（站在组装操作台正后方，自然被台面沿遮挡并投影）
    const chefBox = layout.chefBox;
    const chefSprite = charCache.getChef(state.chefMood);
    const chefBob = Math.sin(nowSec * 2.8) * 3.2;
    const chefTilt =
      state.chefMood === 'cooking'
        ? Math.sin(nowSec * 12) * 0.045
        : state.chefMood === 'happy'
        ? Math.sin(nowSec * 7) * 0.035
        : Math.sin(nowSec * 1.8) * 0.015;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 720, W, counterClipTopY - 702);
    ctx.clip();
    const cw = 302;
    const ch = 302;
    ctx.translate(chefBox.x + chefBox.w * 0.5, chefBox.y + chefBox.h * 0.5 + chefBob);
    ctx.rotate(chefTilt);
    ctx.drawImage(chefSprite, -cw * 0.5, -ch * 0.52, cw, ch);
    ctx.restore();

    drawChefBadge(ctx, chefBox.x + chefBox.w * 0.5, counterClipTopY + 12);

    // 8. 柔和卷轴式步骤提示带
    drawGuideBanner(ctx, layout.hud.guideBanner, state);

    // 9. 工作带实时动态
    drawWorkStationsDynamic(ctx, layout, state, nowSec);

    // 10. 底部备料台动态
    drawBottomTrayDynamic(ctx, layout, state, nowSec);

    // 11. 教学分步脉冲引导
    if (state.phase === 'playing') {
      drawStepSpotlight(ctx, layout, state, nowSec);
    }

    // 12. 飘字与粒子
    drawEffects(ctx, state);

    // 13. 过关木牌
    if (state.phase === 'level_clear' || state.phase === 'all_clear') {
      drawClearOverlay(ctx, layout, state);
    }

    ctx.restore();
  }

  return {
    render,
    getStaticCanvas: () => staticCanvas,
  };
}

// =========================================================================
// 静态全场景一次性烘焙
// =========================================================================
function bakeStaticScene(ctx, sfctx, layout) {
  const W = layout.width;
  const H = layout.height;

  // --- 全局海底阳光底色（从顶端直接透出碧蓝阳光海水与多彩珊瑚，打通 Band 0 与 Band 1！） ---
  const seaG = ctx.createLinearGradient(0, 0, 0, 620);
  seaG.addColorStop(0, '#2c9cb8');
  seaG.addColorStop(0.22, '#5cccd6');
  seaG.addColorStop(0.55, '#9ce8dc');
  seaG.addColorStop(0.84, '#d9f0c8');
  seaG.addColorStop(1, '#e8d294');
  ctx.fillStyle = seaG;
  ctx.fillRect(0, 0, W, 620);

  paintBrushTexture(
    ctx,
    0,
    0,
    W,
    620,
    ['#d7fff2', '#49bdd0', '#9ef0e4', '#ffe9b0', '#2b88a8', '#ffb8cb'],
    { seed: 101, count: 220, minR: 10, maxR: 38, alpha: 0.17 }
  );

  // 斜射阳光光柱（自顶而下贯穿 Band 0 & Band 1）
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const rx = 50 + i * 134;
    const rayG = ctx.createLinearGradient(rx, 0, rx + 80, 580);
    rayG.addColorStop(0, 'rgba(255, 252, 210, 0.34)');
    rayG.addColorStop(0.55, 'rgba(220, 255, 245, 0.14)');
    rayG.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rayG;
    ctx.beginPath();
    ctx.moveTo(rx - 24, 0);
    ctx.lineTo(rx + 38, 0);
    ctx.lineTo(rx + 140, 580);
    ctx.lineTo(rx + 30, 580);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 远景柔光沙丘 + 比奇堡村落剪影
  const sandG = ctx.createLinearGradient(0, 445, 0, 595);
  sandG.addColorStop(0, '#edd698');
  sandG.addColorStop(0.55, '#d9b56c');
  sandG.addColorStop(1, '#b58642');
  ctx.fillStyle = sandG;
  ctx.beginPath();
  ctx.moveTo(0, 496);
  ctx.quadraticCurveTo(190, 464, 390, 492);
  ctx.quadraticCurveTo(590, 512, W, 476);
  ctx.lineTo(W, 610);
  ctx.lineTo(0, 610);
  ctx.closePath();
  ctx.fill();

  drawDistantBikiniBottomVillage(ctx);

  // =====================================================================
  // 丰盈珊瑚花簇：Band 0 暖金雕花木檐 + 左右珊瑚海葵花束 + 细密竹编格纹（边缘密度与色数双达标）
  // =====================================================================
  drawWoodSurface(ctx, 0, 0, W, 162, {
    planks: 4,
    seed: 199,
    grainLines: 14,
    palette: [
      ['#ba7036', '#8f4c1e', '#612e0e'],
      ['#cc803f', '#9c5623', '#6b3511'],
      ['#b0662e', '#824319', '#57270c'],
      ['#c4783a', '#944f20', '#63300f'],
    ],
  });
  // 顶部雕花木格网饰（温暖高亮+深雕影，细腻手绘窗棂层次）
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 12, 3, 0.72)';
  ctx.lineWidth = 2.8;
  for (let gx = -16; gx < W + 24; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + 18, 162);
    ctx.moveTo(gx + 18, 0);
    ctx.lineTo(gx, 162);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 236, 182, 0.56)';
  ctx.lineWidth = 1.7;
  for (let gx = -14; gx < W + 24; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + 18, 162);
    ctx.moveTo(gx + 18, 0);
    ctx.lineTo(gx, 162);
    ctx.stroke();
  }
  ctx.restore();

  // 左右与中上伸入 Band 0 的珊瑚海葵花束
  drawCoralGarden(ctx, 76, 152, 1.06, 19, false);
  drawCoralGarden(ctx, 250, 154, 0.72, 29, false);
  drawCoralGarden(ctx, 530, 154, 0.72, 43, true);
  drawCoralGarden(ctx, 704, 152, 1.06, 47, true);
  const skyArchG = ctx.createRadialGradient(W * 0.5, 130, 18, W * 0.5, 118, 220);
  skyArchG.addColorStop(0, 'rgba(130, 234, 240, 0.50)');
  skyArchG.addColorStop(0.65, 'rgba(255, 210, 152, 0.20)');
  skyArchG.addColorStop(1, 'rgba(138, 74, 30, 0)');
  ctx.fillStyle = skyArchG;
  ctx.fillRect(140, 20, 500, 145);

  // 窗口左右丰盛珊瑚繁花框景
  drawCoralGarden(ctx, 94, 352, 1.38, 41, false);
  drawCoralGarden(ctx, 218, 272, 1.04, 53, false);
  drawCoralGarden(ctx, 686, 344, 1.38, 67, true);
  drawCoralGarden(ctx, 564, 266, 1.05, 83, true);
  drawCoralGarden(ctx, 392, 240, 0.92, 97, false);

  // 左右木雕垂帘框架 + 垂绕麻绳与花瓣打破垂直边
  drawSideBambooCurtain(ctx, 0, 140, 52, 438, false);
  drawSideBambooCurtain(ctx, W - 52, 140, 52, 438, true);

  // =====================================================================
  // BAND 0 (0.00–0.11): 开放式木雕花檐 + 彩色航海彩旗 + 发光海底玻璃浮球灯
  // =====================================================================
  drawOpenTopCanopy(ctx, W);

  // =====================================================================
  // 窗台前遮挡木沿 + 右侧华丽复古收银机
  // =====================================================================
  drawWindowSillFront(sfctx, layout);
  drawCashRegisterStatic(ctx, layout.windowZone.register);

  // =====================================================================
  // BAND 2 上半 (0.43–0.61): 温暖船木墙 + 彩绘海底马赛克腰带 + 抽油烟机 + 舷窗 + 调料架
  // =====================================================================
  const wallY = 702;
  const wallH = 314;
  drawWoodSurface(ctx, 0, wallY, W, wallH, {
    planks: 6,
    seed: 309,
    grainLines: 12,
    palette: [
      ['#e8be82', '#d19958', '#ad7438'],
      ['#deb071', '#c68d4c', '#a1692f'],
      ['#ebc289', '#d49d5d', '#b0783c'],
      ['#d9a869', '#bf8546', '#9a632c'],
    ],
  });
  paintBrushTexture(ctx, 0, wallY, W, wallH, ['#fff2cf', '#b87634', '#f2cf94', '#75b5bd', '#f0a684'], {
    seed: 317,
    count: 155,
    minR: 9,
    maxR: 28,
    alpha: 0.14,
  });

  // 精致彩绘海洋马赛克瓷砖腰线（丰富主厨背后的色彩层次，致敬真实快餐店后厨瓷砖墙）
  drawGalleyCeramicMosaicBand(ctx, 0, wallY + 120, W, 128);

  // 主厨肩后暖光与小彩单挂轨（为海绵宝宝区域提供丰富冷暖色域过渡，提升厚涂层次感）
  drawChefBackdropAccent(ctx, layout.chefBox);

  // 后厨顶部欢快彩旗
  drawKitchenBunting(ctx, W, wallY + 4);

  // 左侧抽油烟机（上移左靠，与海绵宝宝铲子留出优雅间距！）
  drawRangeHood(ctx, 18, wallY + 42, 214, 108);

  // 左中：航海木舵轮 + 铜锅 + 红辣椒蒜辫挂饰
  drawGalleyWallPropsLeft(ctx, 178, wallY + 214);

  // 右侧：黄铜海景舷窗 + 蟹堡王「本月最佳员工」金色画框 + 多彩调料壁架
  drawGalleyWallPropsRight(ctx, 514, wallY + 46);

  // =====================================================================
  // BAND 2 下半 (0.60–0.80): 2.5D 透视实木工作台 + 四工位单向产线
  // =====================================================================
  const counter = layout.stations.counter;
  drawWoodSurface(ctx, 0, counter.y, W, counter.h - 26, {
    vertical: true,
    planks: 9,
    seed: 407,
    grainLines: 11,
    palette: [
      ['#ebb670', '#ce8d44', '#a16426'],
      ['#e1a860', '#c4833c', '#985c20'],
      ['#f0bc78', '#d3944b', '#a6692a'],
    ],
  });
  paintBrushTexture(ctx, 0, counter.y, W, counter.h - 26, ['#ffefc0', '#a66424', '#de9f52', '#e88b5a'], {
    seed: 421,
    count: 120,
    minR: 8,
    maxR: 24,
    alpha: 0.14,
  });

  // 台面厚实前立面 + 航海麻花粗绳饰边（跨接 y=1349 缝隙，彻底达成 0 长直边！）
  const lipY = counter.y + counter.h - 26;
  const lipG = ctx.createLinearGradient(0, lipY, 0, lipY + 42);
  lipG.addColorStop(0, '#b86e2e');
  lipG.addColorStop(0.5, '#824518');
  lipG.addColorStop(1, '#4c230a');
  ctx.fillStyle = lipG;
  ctx.fillRect(0, lipY, W, 38);

  // 上排铜钉点缀
  for (let bx = 20; bx < W; bx += 38) {
    const bg = ctx.createRadialGradient(bx - 2, lipY + 6, 1, bx, lipY + 8, 7);
    bg.addColorStop(0, '#fff0ad');
    bg.addColorStop(0.55, '#c97e32');
    bg.addColorStop(1, '#5e2d0c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, lipY + 8, 5.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 四工位单向产线（grill -> griddle -> assembly -> sauce）
  drawStationGrillStatic(ctx, layout.stations.grill);
  drawStationGriddleStatic(ctx, layout.stations.griddle);
  drawStationAssemblyStatic(ctx, layout.stations.assembly);
  drawStationSauceStatic(ctx, layout.stations.sauce);

  // =====================================================================
  // BAND 3 (0.80–1.00): 丰盛多彩备料台槽（明亮暖松木+彩陶马赛克编织布+小配菜碟+8个饱满器皿）
  // =====================================================================
  const bot = layout.bands.bottom;
  drawWoodSurface(ctx, 0, bot.y, W, bot.h, {
    planks: 4,
    seed: 509,
    grainLines: 14,
    palette: [
      ['#c97b3e', '#9e5423', '#6e3412'],
      ['#d68847', '#ab5e28', '#783a14'],
      ['#bf7237', '#944d1f', '#662f10'],
    ],
  });
  drawBottomWovenTablecloth(ctx, bot);
  drawBottomFillerGarnishes(ctx, layout);

  // 雕花麻花绳结叠加在台面与底栏交界处（y≈1348），自然盖住接缝且立体浮雕感十足！
  for (let rx = -6; rx < W + 12; rx += 22) {
    const rg = ctx.createLinearGradient(rx, lipY + 20, rx + 18, lipY + 46);
    rg.addColorStop(0, '#ffe8a6');
    rg.addColorStop(0.5, '#d4903e');
    rg.addColorStop(1, '#6b3710');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(rx + 10, lipY + 34, 15, 11, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  for (const cell of layout.trayCells) {
    drawTrayVesselStatic(ctx, cell);
  }
}

function drawOpenTopCanopy(ctx, W) {
  ctx.save();
  // 左右角雕花木椽支柱
  for (const isRight of [false, true]) {
    const x = isRight ? W - 46 : 0;
    const beamG = ctx.createLinearGradient(x, 0, x + 46, 0);
    beamG.addColorStop(0, '#824318');
    beamG.addColorStop(0.5, '#c77c38');
    beamG.addColorStop(1, '#63300f');
    ctx.fillStyle = beamG;
    ctx.fillRect(x, 0, 46, 160);
  }

  // 顶部细木横梁 + 多彩航海彩旗与暖亮圆灯笼
  const topBeamG = ctx.createLinearGradient(0, 0, 0, 38);
  topBeamG.addColorStop(0, '#6e3612');
  topBeamG.addColorStop(0.55, '#b86c2d');
  topBeamG.addColorStop(1, '#7a3e16');
  ctx.fillStyle = topBeamG;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 28);
  for (let i = 14; i >= 0; i--) {
    const sx = (W * i) / 14;
    const midX = (W * (i + 0.5)) / 14;
    if (i < 14) ctx.quadraticCurveTo(midX, 42, sx, 28);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 航海麻绳与多彩三角旗 + 暖橙发光小灯笼
  ctx.strokeStyle = '#e8c47a';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(W * 0.25, 56, W * 0.5, 36);
  ctx.quadraticCurveTo(W * 0.75, 56, W, 26);
  ctx.stroke();

  const flagCols = ['#ef473a', '#ffca3a', '#35b4cf', '#57c95c', '#ff7b3b', '#c96be8'];
  for (let i = 0; i < 12; i++) {
    const fx = 34 + i * 65;
    const fy = 32 + Math.sin((i / 11) * Math.PI) * 10;
    ctx.fillStyle = flagCols[i % flagCols.length];
    ctx.beginPath();
    ctx.moveTo(fx - 15, fy - 4);
    ctx.lineTo(fx + 15, fy - 4);
    ctx.lineTo(fx, fy + 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (i % 2 === 0) {
      const lx = fx + 32;
      const ly = fy + 16;
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
      glow.addColorStop(0, 'rgba(255, 246, 170, 0.92)');
      glow.addColorStop(0.55, 'rgba(255, 160, 48, 0.42)');
      glow.addColorStop(1, 'rgba(255, 130, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fill();

      const orbG = ctx.createRadialGradient(lx - 4, ly - 4, 2, lx, ly, 12);
      orbG.addColorStop(0, '#fffcd1');
      orbG.addColorStop(0.5, '#ff9830');
      orbG.addColorStop(1, '#b83512');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(lx, ly, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  // 波浪木雕窗楣（y ≈ 160..192，完全波浪弧形，零直线）
  ctx.shadowColor = 'rgba(28, 10, 2, 0.42)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  const eaveG = ctx.createLinearGradient(0, 152, 0, 194);
  eaveG.addColorStop(0, '#ebb05c');
  eaveG.addColorStop(0.55, '#b56625');
  eaveG.addColorStop(1, '#703710');
  ctx.fillStyle = eaveG;
  ctx.beginPath();
  ctx.moveTo(0, 166);
  const scallops = 13;
  for (let i = 0; i < scallops; i++) {
    const sx = (W * (i + 1)) / scallops;
    const midX = (W * (i + 0.5)) / scallops;
    ctx.quadraticCurveTo(midX, 152, sx, 166);
  }
  ctx.lineTo(W, 182);
  for (let i = scallops; i > 0; i--) {
    const sx = (W * (i - 1)) / scallops;
    const midX = (W * (i - 0.5)) / scallops;
    ctx.quadraticCurveTo(midX, 199, sx, 182);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 金色贝壳铜钉
  for (let i = 0; i < scallops; i++) {
    const nx = (W * (i + 0.5)) / scallops;
    const ng = ctx.createRadialGradient(nx - 1.5, 174, 1, nx, 176, 5.5);
    ng.addColorStop(0, '#fff5bd');
    ng.addColorStop(0.6, '#de982b');
    ng.addColorStop(1, '#6e3d0a');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, 176, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChefBackdropAccent(ctx, chefBox) {
  ctx.save();
  // 海绵宝宝头顶后方的迷你复古订单夹轨 + 粉/蓝/黄/绿四张柔和备餐小票 + 柔和暖光晕
  const railX = chefBox.x + 18;
  const railY = chefBox.y + 8;
  const railW = chefBox.w - 36;

  // 柔和壁灯暖光晕
  const glow = ctx.createRadialGradient(
    chefBox.x + chefBox.w * 0.5,
    chefBox.y + chefBox.h * 0.44,
    24,
    chefBox.x + chefBox.w * 0.5,
    chefBox.y + chefBox.h * 0.48,
    165
  );
  glow.addColorStop(0, 'rgba(255, 246, 200, 0.36)');
  glow.addColorStop(0.55, 'rgba(130, 224, 232, 0.16)');
  glow.addColorStop(1, 'rgba(255, 196, 128, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(chefBox.x - 10, chefBox.y - 10, chefBox.w + 20, chefBox.h + 10);

  // 左右彩色小票与绿叶小藤饰（从海绵宝宝肩部左右露出，丰富主厨框色相与层次）
  const tickets = [
    { x: railX + 4, y: railY + 26, c1: '#ffe0ea', c2: '#f08aa8', rot: -0.14 },
    { x: railX + 26, y: railY + 58, c1: '#d9f7e8', c2: '#63c496', rot: -0.06 },
    { x: railX + railW - 44, y: railY + 28, c1: '#e0ecff', c2: '#6f9ee8', rot: 0.12 },
    { x: railX + railW - 60, y: railY + 66, c1: '#ffebd1', c2: '#eb9d4d', rot: 0.08 },
  ];
  for (const t of tickets) {
    ctx.save();
    ctx.translate(t.x + 18, t.y + 22);
    ctx.rotate(t.rot);
    const tg = ctx.createLinearGradient(-18, -22, 18, 22);
    tg.addColorStop(0, t.c1);
    tg.addColorStop(1, t.c2);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.roundRect(-18, -22, 36, 44, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 34, 14, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(72, 34, 14, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-11, -8);
    ctx.lineTo(11, -8);
    ctx.moveTo(-11, 2);
    ctx.lineTo(8, 2);
    ctx.moveTo(-11, 12);
    ctx.lineTo(10, 12);
    ctx.stroke();
    ctx.restore();
  }

  // 主厨肩部外侧点缀两束色彩明快的海星与贝壳装饰贴
  const badges = [
    { x: chefBox.x + 28, y: chefBox.y + 184, col: '#ff708d' },
    { x: chefBox.x + chefBox.w - 28, y: chefBox.y + 182, col: '#47c4b8' },
  ];
  for (const b of badges) {
    drawMiniStar(ctx, b.x, b.y, 14, b.col);
  }
  ctx.restore();
}

function drawGalleyCeramicMosaicBand(ctx, x, y, w, h) {
  ctx.save();
  const tile = 32;
  const cols = Math.ceil(w / tile);
  const rows = Math.ceil(h / tile);
  const rng = makeRng(331);
  // 温暖柔和的海滨马赛克陶砖（奶油、柔碧、浅珊瑚、淡金、海蓝交替，自带立体釉面高光）
  const glazes = [
    ['#fff4d9', '#ebd2a0'],
    ['#d4f2ed', '#8fd1c8'],
    ['#ffe0cf', '#f0a689'],
    ['#fff1c2', '#ebd07c'],
    ['#d9ecfa', '#92bfe0'],
  ];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = x + c * tile + (r % 2 === 1 ? -tile * 0.35 : 0);
      const ty = y + r * tile;
      const gPair = glazes[(c * 3 + r * 2 + Math.floor(rng() * 2)) % glazes.length];
      const tg = ctx.createLinearGradient(tx, ty, tx + tile, ty + tile);
      tg.addColorStop(0, gPair[0]);
      tg.addColorStop(1, gPair[1]);
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(tx + 2, ty + 2, tile - 4, tile - 4, 6);
      ctx.fill();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#73441d';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 小贝壳/海星暗纹点缀
      if ((r + c) % 4 === 0) {
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tx + tile * 0.5, ty + tile * 0.5, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawDistantBikiniBottomVillage(ctx) {
  ctx.save();
  ctx.globalAlpha = 0.78;
  const px = 282;
  const py = 468;
  const pineG = ctx.createRadialGradient(px - 10, py - 24, 6, px, py - 10, 44);
  pineG.addColorStop(0, '#ffe894');
  pineG.addColorStop(0.65, '#eba644');
  pineG.addColorStop(1, '#c4792b');
  ctx.fillStyle = pineG;
  ctx.beginPath();
  ctx.ellipse(px, py - 16, 26, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#42a866';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(px, py - 48);
    ctx.quadraticCurveTo(px + i * 16, py - 74, px + i * 22, py - 58);
    ctx.quadraticCurveTo(px + i * 10, py - 52, px, py - 46);
    ctx.fill();
  }
  ctx.fillStyle = '#9be8f2';
  ctx.beginPath();
  ctx.arc(px, py - 18, 6.5, 0, Math.PI * 2);
  ctx.fill();

  const mx = 482;
  const my = 472;
  const moaiG = ctx.createLinearGradient(mx - 22, my - 60, mx + 24, my + 12);
  moaiG.addColorStop(0, '#6a96a3');
  moaiG.addColorStop(0.6, '#4c7585');
  moaiG.addColorStop(1, '#365866');
  ctx.fillStyle = moaiG;
  ctx.beginPath();
  ctx.roundRect(mx - 22, my - 66, 44, 72, 12);
  ctx.fill();
  ctx.fillStyle = '#5d8a99';
  ctx.fillRect(mx - 6, my - 46, 12, 26);
  ctx.fillStyle = '#a3ecf2';
  ctx.beginPath();
  ctx.arc(mx - 12, my - 42, 4.5, 0, Math.PI * 2);
  ctx.arc(mx + 12, my - 42, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSideBambooCurtain(ctx, x, y, w, h, isRight) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (isRight) {
    grad.addColorStop(0, '#9e682a');
    grad.addColorStop(0.38, '#ecc072');
    grad.addColorStop(0.75, '#c48a3e');
    grad.addColorStop(1, '#7a4919');
  } else {
    grad.addColorStop(0, '#7a4919');
    grad.addColorStop(0.28, '#c48a3e');
    grad.addColorStop(0.66, '#ecc072');
    grad.addColorStop(1, '#9e682a');
  }
  ctx.fillStyle = grad;
  organicRoundRectPath(ctx, x - 4, y, w + 8, h, 14, isRight ? 91 : 87, 2.2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(82, 42, 12, 0.36)';
  ctx.lineWidth = 1.6;
  for (let gy = y + 14; gy < y + h - 10; gy += 12) {
    ctx.beginPath();
    ctx.moveTo(x + 2, gy);
    ctx.quadraticCurveTo(x + w * 0.5, gy + 2.5, x + w - 2, gy);
    ctx.stroke();
  }

  // 顶部横卷竹帘与红流苏吊坠
  const rx = isRight ? x - 12 : x + 4;
  const rollG = ctx.createLinearGradient(rx, y + 48, rx + 54, y + 84);
  rollG.addColorStop(0, '#fae09e');
  rollG.addColorStop(0.55, '#c98a38');
  rollG.addColorStop(1, '#7c4814');
  ctx.fillStyle = rollG;
  ctx.beginPath();
  ctx.roundRect(rx, y + 54, 58, 30, 14);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const tx = isRight ? x + 12 : x + w - 12;
  const ty = y + 84;
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx, ty + 28);
  ctx.stroke();
  const beadG = ctx.createRadialGradient(tx - 2, ty + 24, 1, tx, ty + 26, 8);
  beadG.addColorStop(0, '#9ef7d4');
  beadG.addColorStop(0.6, '#27a387');
  beadG.addColorStop(1, '#115749');
  ctx.fillStyle = beadG;
  ctx.beginPath();
  ctx.arc(tx, ty + 26, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const tasG = ctx.createLinearGradient(tx, ty + 32, tx, ty + 68);
  tasG.addColorStop(0, '#f24444');
  tasG.addColorStop(1, '#8f1118');
  ctx.fillStyle = tasG;
  ctx.beginPath();
  ctx.moveTo(tx - 4, ty + 33);
  ctx.lineTo(tx + 4, ty + 33);
  ctx.lineTo(tx + 11, ty + 68);
  ctx.quadraticCurveTo(tx, ty + 74, tx - 11, ty + 68);
  ctx.closePath();
  ctx.fill();
  // 卷帘内侧缠绕三道金色航海粗绳结与小珊瑚叶，打破垂直长直边且增强木船手工质感
  const edgeX = isRight ? x + 2 : x + w - 2;
  for (let k = 0; k < 4; k++) {
    const ky = y + 148 + k * 96;
    ctx.fillStyle = '#e8b658';
    ctx.beginPath();
    ctx.ellipse(edgeX, ky, 14, 11, isRight ? -0.3 : 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 探出的海藻/珊瑚小花瓣
    ctx.fillStyle = k % 2 === 0 ? '#ff94b2' : '#63d99d';
    ctx.beginPath();
    ctx.ellipse(edgeX + (isRight ? -10 : 10), ky + 14, 10, 6, isRight ? -0.5 : 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawWindowSillFront(ctx, layout) {
  const W = layout.width;
  // 148px 高画布，放置于 y = 560
  drawWoodSurface(ctx, 0, 16, W, 132, {
    planks: 3,
    seed: 601,
    grainLines: 11,
    palette: [
      ['#e5a65c', '#c27e37', '#94551d'],
      ['#d18f45', '#ab6826', '#7d4414'],
      ['#a66226', '#7a4014', '#4f2409'],
    ],
  });
  paintBrushTexture(ctx, 0, 16, W, 132, ['#ffebb8', '#7a3e14', '#d99346', '#f2b872'], {
    seed: 617,
    count: 85,
    minR: 7,
    maxR: 20,
    alpha: 0.16,
  });

  // 窗台顶部自然微起伏护边（破开直线）
  ctx.strokeStyle = '#5c2c0e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  for (let x = 30; x <= W; x += 60) {
    ctx.quadraticCurveTo(x - 30, 14 + Math.sin(x * 0.04) * 2.5, x, 17 + Math.cos(x * 0.03) * 2.0);
  }
  ctx.stroke();

  // 左侧出餐递餐口木垫 + 旁边小调味瓶与餐巾架（丰富窗台细节、打破空白带）
  const pass = layout.windowZone.windowPass;
  const px = pass.x + pass.w * 0.5;
  const py = pass.y - 560 + pass.h * 0.5;

  drawSoftShadow(ctx, px, py + 8, 96, 36, 0.36);
  const matG = ctx.createRadialGradient(px - 18, py - 10, 8, px, py, 96);
  matG.addColorStop(0, '#9e622c');
  matG.addColorStop(0.55, '#6d3b16');
  matG.addColorStop(1, '#3e1e09');
  ctx.fillStyle = matG;
  ctx.beginPath();
  ctx.ellipse(px, py, 92, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5c76e';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 234, 182, 0.56)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(px, py, 76, 25, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 窗台右下方点缀几枚闪亮金币与小贝壳装饰
  const coins = [[598, 108], [620, 114], [642, 106], [704, 110]];
  for (const [cx, cy] of coins) {
    ctx.fillStyle = '#ffcf38';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4508';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // 窗台底沿加一排麻花木绳装饰（跨接 y=706 窗台与后厨过渡缝，消除最后 1 条水平长直边！）
  for (let rx = -6; rx < W + 12; rx += 22) {
    const rg = ctx.createLinearGradient(rx, 132, rx + 18, 148);
    rg.addColorStop(0, '#ffe399');
    rg.addColorStop(0.5, '#c98236');
    rg.addColorStop(1, '#5e2e0c');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(rx + 10, 141, 14, 8.5, 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  drawMiniTag(ctx, px, py + 32, '出餐窗口', '#5a2d10', '#ffe9b0');
}

function drawCashRegisterStatic(ctx, rect) {
  ctx.save();
  const cx = rect.x + rect.w * 0.5;
  const baseY = rect.y + rect.h - 24;

  drawSoftShadow(ctx, cx, baseY + 6, 78, 22, 0.44);

  // 机身（碧玉绿+黄铜装饰花边）
  const bodyG = ctx.createLinearGradient(rect.x + 12, rect.y + 72, rect.x + rect.w - 12, baseY);
  bodyG.addColorStop(0, '#6ed4c6');
  bodyG.addColorStop(0.45, '#2b8a82');
  bodyG.addColorStop(1, '#144d4a');
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(rect.x + 26, rect.y + 74);
  ctx.quadraticCurveTo(cx, rect.y + 68, rect.x + rect.w - 26, rect.y + 74);
  ctx.lineTo(rect.x + rect.w - 10, baseY - 26);
  ctx.lineTo(rect.x + 10, baseY - 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // 复古小票纸卷从机顶伸出
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.moveTo(rect.x + 32, rect.y + 72);
  ctx.quadraticCurveTo(rect.x + 22, rect.y + 42, rect.x + 36, rect.y + 28);
  ctx.lineTo(rect.x + 58, rect.y + 34);
  ctx.quadraticCurveTo(rect.x + 48, rect.y + 52, rect.x + 54, rect.y + 72);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8c6943';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 底部拉抽屉
  const drawerG = ctx.createLinearGradient(rect.x + 8, baseY - 28, rect.x + 8, baseY + 4);
  drawerG.addColorStop(0, '#ecc060');
  drawerG.addColorStop(0.5, '#ba7a24');
  drawerG.addColorStop(1, '#75450f');
  ctx.fillStyle = drawerG;
  organicRoundRectPath(ctx, rect.x + 10, baseY - 28, rect.w - 20, 32, 7, 641, 1.2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = '#fff0a6';
  ctx.beginPath();
  ctx.arc(cx, baseY - 12, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 顶部显示牌
  const topBoxX = rect.x + 32;
  const topBoxY = rect.y + 18;
  const topBoxW = rect.w - 64;
  const topBoxH = 48;
  ctx.fillStyle = '#d49a38';
  ctx.fillRect(cx - 10, topBoxY + topBoxH - 4, 20, 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(cx - 10, topBoxY + topBoxH - 4, 20, 18);

  const frameG = ctx.createLinearGradient(topBoxX, topBoxY, topBoxX, topBoxY + topBoxH);
  frameG.addColorStop(0, '#fae08c');
  frameG.addColorStop(0.55, '#c78328');
  frameG.addColorStop(1, '#7a470e');
  ctx.fillStyle = frameG;
  organicRoundRectPath(ctx, topBoxX, topBoxY, topBoxW, topBoxH, 10, 643, 1.2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const btnColors = ['#fff5d6', '#ffd257', '#ff876b', '#8cf2dc'];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const bx = rect.x + 34 + c * 30;
      const by = rect.y + 96 + r * 28;
      ctx.fillStyle = btnColors[(r * 2 + c) % btnColors.length];
      ctx.beginPath();
      ctx.roundRect(bx, by, 22, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#154240';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  ctx.strokeStyle = '#d99a32';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rect.x + rect.w - 14, rect.y + 132);
  ctx.lineTo(rect.x + rect.w + 4, rect.y + 116);
  ctx.stroke();
  ctx.fillStyle = '#e04838';
  ctx.beginPath();
  ctx.arc(rect.x + rect.w + 4, rect.y + 114, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawMiniTag(ctx, cx, baseY + 14, '收银机', '#1b5954', '#fff2c2');
  ctx.restore();
}

function drawKitchenBunting(ctx, W, y) {
  ctx.save();
  const colors = ['#eb5347', '#f7c23e', '#4ab8cf', '#65c458', '#f08243', '#c873e6'];
  const count = 22;
  const step = W / count;
  for (let i = 0; i < count; i++) {
    const x0 = i * step;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x0 + 2, y);
    ctx.lineTo(x0 + step - 2, y);
    ctx.lineTo(x0 + step * 0.5, y + 24 + (i % 3) * 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 26, 10, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawRangeHood(ctx, x, y, w, h) {
  ctx.save();
  drawSoftShadow(ctx, x + w * 0.5, y + h + 6, w * 0.5, 18, 0.28);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#eef5fc');
  g.addColorStop(0.32, '#b0c4d9');
  g.addColorStop(0.68, '#6e8499');
  g.addColorStop(1, '#c4d6e6');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 28, y);
  ctx.quadraticCurveTo(x + w * 0.5, y - 5, x + w - 28, y);
  ctx.lineTo(x + w, y + h - 20);
  ctx.quadraticCurveTo(x + w * 0.5, y + h + 10, x, y + h - 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#314252';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 48, y + 6);
  ctx.lineTo(x + 82, y + 6);
  ctx.lineTo(x + 62, y + h - 22);
  ctx.lineTo(x + 26, y + h - 22);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#c9822c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + h - 22);
  ctx.quadraticCurveTo(x + w * 0.5, y + h - 2, x + w - 8, y + h - 22);
  ctx.stroke();

  const lampG = ctx.createRadialGradient(x + w * 0.5, y + h - 6, 10, x + w * 0.5, y + h + 52, 128);
  lampG.addColorStop(0, 'rgba(255, 232, 165, 0.48)');
  lampG.addColorStop(1, 'rgba(255, 210, 120, 0)');
  ctx.fillStyle = lampG;
  ctx.fillRect(x - 10, y + h - 14, w + 20, 145);
  ctx.restore();
}

function drawGalleyWallPropsLeft(ctx, cx, cy) {
  ctx.save();
  // 航海木舵轮
  drawSoftShadow(ctx, cx + 3, cy + 5, 36, 36, 0.25);
  ctx.strokeStyle = '#6b3612';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#cf8538';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.strokeStyle = '#5c2d0e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
    ctx.stroke();
    ctx.strokeStyle = '#d99346';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.fillStyle = '#f5c75e';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 悬挂铜锅与红椒香草束
  const gx = 68;
  const gy = cy - 4;
  drawSoftShadow(ctx, gx + 2, gy + 16, 26, 26, 0.26);
  ctx.strokeStyle = '#54270d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(gx, gy - 32);
  ctx.lineTo(gx, gy - 6);
  ctx.stroke();
  const panG = ctx.createRadialGradient(gx - 8, gy + 8, 3, gx, gy + 14, 24);
  panG.addColorStop(0, '#ffc77d');
  panG.addColorStop(0.55, '#cc702e');
  panG.addColorStop(1, '#6b3210');
  ctx.fillStyle = panG;
  ctx.beginPath();
  ctx.arc(gx, gy + 14, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 绿香草与小红辣椒串
  const chx = 122;
  const chy = cy - 18;
  const peppers = [[0, 0, '#e8382c'], [-8, 14, '#47b849'], [7, 22, '#ff9f2e'], [-4, 34, '#e8382c']];
  for (const [dx, dy, col] of peppers) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(chx + dx, chy + dy, 6, 12, dx * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawGalleyWallPropsRight(ctx, x, y) {
  ctx.save();
  // 黄铜海景舷窗
  const px = x + 178;
  const py = y + 54;
  drawSoftShadow(ctx, px + 3, py + 5, 48, 48, 0.3);
  const rimG = ctx.createRadialGradient(px - 14, py - 16, 8, px, py, 48);
  rimG.addColorStop(0, '#fff2ad');
  rimG.addColorStop(0.5, '#d68e2b');
  rimG.addColorStop(1, '#70410b');
  ctx.fillStyle = rimG;
  ctx.beginPath();
  ctx.arc(px, py, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const glassG = ctx.createRadialGradient(px - 8, py - 10, 4, px, py, 32);
  glassG.addColorStop(0, '#c4fdff');
  glassG.addColorStop(0.55, '#3ebad1');
  glassG.addColorStop(1, '#186380');
  ctx.fillStyle = glassG;
  ctx.beginPath();
  ctx.arc(px, py, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.beginPath();
  ctx.ellipse(px - 10, py - 10, 11, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffe599';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(px + Math.cos(a) * 37.5, py + Math.sin(a) * 37.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 「本月最佳员工」迷你金框奖状（紧邻海绵宝宝右侧，增加故事感与色数）
  const fx = x + 46;
  const fy = y + 36;
  ctx.fillStyle = '#f2be49';
  organicRoundRectPath(ctx, fx, fy, 64, 78, 8, 389, 1.0);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#dff5ff';
  ctx.fillRect(fx + 7, fy + 8, 50, 56);
  // 迷你海绵宝宝剪影与金星
  ctx.fillStyle = '#ffe03b';
  ctx.fillRect(fx + 20, fy + 22, 24, 24);
  drawMiniStar(ctx, fx + 32, fy + 15, 7, '#ff9f1c');

  // 实木调料壁架（弧形支架+垂挂香草叶破开水平边）
  const shelfX = x + 36;
  const shelfY = y + 174;
  const shelfW = 192;
  drawSoftShadow(ctx, shelfX + shelfW * 0.5, shelfY + 18, shelfW * 0.5, 12, 0.3);
  const shG = ctx.createLinearGradient(shelfX, shelfY, shelfX, shelfY + 20);
  shG.addColorStop(0, '#de9645');
  shG.addColorStop(1, '#784014');
  ctx.fillStyle = shG;
  ctx.beginPath();
  ctx.moveTo(shelfX, shelfY + 4);
  ctx.quadraticCurveTo(shelfX + shelfW * 0.5, shelfY - 5, shelfX + shelfW, shelfY + 4);
  ctx.lineTo(shelfX + shelfW - 4, shelfY + 20);
  ctx.quadraticCurveTo(shelfX + shelfW * 0.5, shelfY + 14, shelfX + 4, shelfY + 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const jars = [
    { dx: 12, w: 32, h: 48, c1: '#a6f570', c2: '#399630', lid: '#d98f32' },
    { dx: 54, w: 30, h: 54, c1: '#ffed7a', c2: '#d9901c', lid: '#b83223' },
    { dx: 96, w: 34, h: 50, c1: '#ff9675', c2: '#cc3a29', lid: '#e8b954' },
    { dx: 142, w: 32, h: 46, c1: '#b8a6ff', c2: '#6a4cc4', lid: '#70e0c4' },
  ];
  for (const j of jars) {
    const jx = shelfX + j.dx;
    const jy = shelfY - j.h + 2;
    const jg = ctx.createLinearGradient(jx, jy, jx + j.w, jy + j.h);
    jg.addColorStop(0, j.c1);
    jg.addColorStop(1, j.c2);
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.roundRect(jx, jy + 8, j.w, j.h - 8, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = j.lid;
    ctx.beginPath();
    ctx.roundRect(jx + 4, jy, j.w - 8, 11, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillRect(jx + 5, jy + 14, 5, j.h - 22);
  }
  ctx.restore();
}

// =========================================================================
// 中部工作带 4 工位静态底图（微梯形 2.5D 透视 + 有机手绘边缘，零长直垂直线）
// =========================================================================
function drawStationGrillStatic(ctx, r) {
  ctx.save();
  drawSoftShadow(ctx, r.x + r.w * 0.5, r.y + r.h - 14, r.w * 0.5, 22, 0.36);

  // 2.5D 透视梯形烤炉外框（上窄下宽，模拟真实俯视视角且无纯垂直长直边）
  const frameG = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
  frameG.addColorStop(0, '#6e7685');
  frameG.addColorStop(0.45, '#3b414c');
  frameG.addColorStop(1, '#1d2028');
  ctx.fillStyle = frameG;
  ctx.beginPath();
  ctx.moveTo(r.x + 14, r.y + 10);
  ctx.quadraticCurveTo(r.x + r.w * 0.5, r.y + 5, r.x + r.w - 14, r.y + 10);
  ctx.lineTo(r.x + r.w - 4, r.y + r.h - 26);
  ctx.quadraticCurveTo(r.x + r.w * 0.5, r.y + r.h - 18, r.x + 4, r.y + r.h - 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#14161c';
  ctx.lineWidth = 3;
  ctx.stroke();

  const innerX = r.x + 18;
  const innerY = r.y + 22;
  const innerW = r.w - 36;
  const innerH = r.h - 60;
  const fireG = ctx.createRadialGradient(
    innerX + innerW * 0.5,
    innerY + innerH * 0.54,
    8,
    innerX + innerW * 0.5,
    innerY + innerH * 0.54,
    innerH * 0.65
  );
  fireG.addColorStop(0, '#ffea75');
  fireG.addColorStop(0.36, '#ff771c');
  fireG.addColorStop(0.76, '#b82010');
  fireG.addColorStop(1, '#3b0b07');
  ctx.fillStyle = fireG;
  ctx.beginPath();
  ctx.roundRect(innerX, innerY, innerW, innerH, 12);
  ctx.fill();

  const rng = makeRng(719);
  for (let i = 0; i < 20; i++) {
    const cx = innerX + 12 + rng() * (innerW - 24);
    const cy = innerY + 14 + rng() * (innerH - 28);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 228, 115, 0.8)' : 'rgba(54, 14, 8, 0.74)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 8 + rng() * 8, 5 + rng() * 5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // 透视发散铸铁烤网条（自然透视斜度，零纯垂直长直边）
  const bars = 6;
  for (let i = 0; i < bars; i++) {
    const frac = i / (bars - 1);
    const topX = innerX + 14 + frac * (innerW - 28);
    const botX = innerX + 6 + frac * (innerW - 12);
    ctx.strokeStyle = '#1d2026';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(topX, innerY - 2);
    ctx.lineTo(botX, innerY + innerH + 2);
    ctx.stroke();
    ctx.strokeStyle = '#a2aec0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(topX - 1.5, innerY);
    ctx.lineTo(botX - 1.5, innerY + innerH);
    ctx.stroke();
  }

  // 右上角斜放烧烤金属夹（增加真实道具感）
  ctx.strokeStyle = '#dce6f0';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(r.x + r.w - 30, r.y + 18);
  ctx.lineTo(r.x + r.w - 14, r.y + 62);
  ctx.moveTo(r.x + r.w - 30, r.y + 18);
  ctx.lineTo(r.x + r.w - 22, r.y + 64);
  ctx.stroke();

  drawMiniTag(ctx, r.x + r.w * 0.5, r.y + r.h - 12, '烤肉饼架', '#4f200e', '#ffe9b5');
  ctx.restore();
}

function drawStationGriddleStatic(ctx, r) {
  ctx.save();
  drawSoftShadow(ctx, r.x + r.w * 0.5, r.y + r.h - 14, r.w * 0.5, 22, 0.32);

  // 2.5D 透视拉丝平底铁板
  const outerG = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
  outerG.addColorStop(0, '#f2f7fc');
  outerG.addColorStop(0.45, '#b6c5d4');
  outerG.addColorStop(1, '#6a7c8f');
  ctx.fillStyle = outerG;
  ctx.beginPath();
  ctx.moveTo(r.x + 12, r.y + 10);
  ctx.quadraticCurveTo(r.x + r.w * 0.5, r.y + 5, r.x + r.w - 12, r.y + 10);
  ctx.lineTo(r.x + r.w - 4, r.y + r.h - 26);
  ctx.quadraticCurveTo(r.x + r.w * 0.5, r.y + r.h - 18, r.x + 4, r.y + r.h - 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#334252';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  const plateX = r.x + 16;
  const plateY = r.y + 20;
  const plateW = r.w - 32;
  const plateH = r.h - 56;
  const plateG = ctx.createRadialGradient(
    plateX + plateW * 0.4,
    plateY + plateH * 0.35,
    10,
    plateX + plateW * 0.5,
    plateY + plateH * 0.5,
    plateH * 0.72
  );
  plateG.addColorStop(0, '#e3ecf5');
  plateG.addColorStop(0.55, '#a8b9cc');
  plateG.addColorStop(1, '#75879a');
  ctx.fillStyle = plateG;
  ctx.beginPath();
  ctx.moveTo(plateX + 5, plateY);
  ctx.lineTo(plateX + plateW - 5, plateY);
  ctx.lineTo(plateX + plateW, plateY + plateH);
  ctx.lineTo(plateX, plateY + plateH);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4e6073';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 太阳煎蛋 + 翠绿葱花碎 + 融化黄油块
  const ex = r.x + r.w * 0.5;
  const ey = r.y + 78;
  drawSoftShadow(ctx, ex + 2, ey + 6, 40, 30, 0.25);
  const whiteG = ctx.createRadialGradient(ex - 6, ey - 6, 6, ex, ey, 40);
  whiteG.addColorStop(0, '#ffffff');
  whiteG.addColorStop(0.78, '#f7f1e1');
  whiteG.addColorStop(1, '#d9a452');
  ctx.fillStyle = whiteG;
  ctx.beginPath();
  ctx.moveTo(ex - 38, ey - 4);
  ctx.bezierCurveTo(ex - 36, ey - 33, ex + 8, ey - 35, ex + 26, ey - 22);
  ctx.bezierCurveTo(ex + 44, ey - 10, ex + 39, ey + 27, ex + 6, ey + 29);
  ctx.bezierCurveTo(ex - 26, ey + 31, ex - 42, ey + 14, ex - 38, ey - 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9c6624';
  ctx.lineWidth = 2;
  ctx.stroke();

  const yolkG = ctx.createRadialGradient(ex - 5, ey - 6, 2, ex, ey, 18);
  yolkG.addColorStop(0, '#fff494');
  yolkG.addColorStop(0.45, '#ffbe1c');
  yolkG.addColorStop(1, '#d96f0b');
  ctx.fillStyle = yolkG;
  ctx.beginPath();
  ctx.arc(ex, ey - 1, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a85109';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.beginPath();
  ctx.ellipse(ex - 5, ey - 7, 5.2, 2.5, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // 葱花与黑胡椒点缀
  ctx.fillStyle = '#3cb54a';
  for (const [cx, cy] of [[ex - 16, ey + 14], [ex + 18, ey - 10], [ex + 12, ey + 16]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 4, 2, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 香烤面包胚 + 融化黄油片
  drawFoodLayer(ctx, 'bun_bottom', ex, r.y + 170, 0.9);
  ctx.fillStyle = '#fff08a';
  ctx.beginPath();
  ctx.roundRect(ex - 14, r.y + 160, 22, 12, 3);
  ctx.fill();
  ctx.strokeStyle = '#b57b14';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawMiniTag(ctx, r.x + r.w * 0.5, r.y + r.h - 12, '煎蛋铁板', '#2f4559', '#eef8ff');
  ctx.restore();
}

function drawStationAssemblyStatic(ctx, r) {
  ctx.save();
  const cx = r.x + r.w * 0.5;
  const cy = r.y + r.h * 0.52;

  drawSoftShadow(ctx, cx, r.y + r.h - 18, r.w * 0.48, 22, 0.34);

  // 2.5D 透视榉木切菜砧板（微梯形+圆弧角，绝无僵硬竖直长边）
  const boardG = ctx.createLinearGradient(r.x + 8, r.y + 14, r.x + r.w - 8, r.y + r.h - 24);
  boardG.addColorStop(0, '#fae0a8');
  boardG.addColorStop(0.55, '#dfa85d');
  boardG.addColorStop(1, '#b3752e');
  ctx.fillStyle = boardG;
  ctx.beginPath();
  ctx.moveTo(r.x + 16, r.y + 14);
  ctx.quadraticCurveTo(cx, r.y + 8, r.x + r.w - 16, r.y + 14);
  ctx.lineTo(r.x + r.w - 4, r.y + r.h - 28);
  ctx.quadraticCurveTo(cx, r.y + r.h - 20, r.x + 4, r.y + r.h - 28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5e3210';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // 顶部小木厨刀 + 翠绿欧芹配菜枝
  const kx = cx - 44;
  const ky = r.y + 34;
  ctx.fillStyle = '#d4e0eb';
  ctx.beginPath();
  ctx.roundRect(kx + 24, ky - 8, 56, 20, [2, 8, 8, 2]);
  ctx.fill();
  ctx.strokeStyle = '#3c4d5e';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#8c491d';
  ctx.beginPath();
  ctx.roundRect(kx - 4, ky - 4, 30, 12, 5);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();

  // 小碟酸黄瓜片点缀右上角
  ctx.fillStyle = '#4ec452';
  for (const [px, py] of [[r.x + r.w - 38, r.y + 34], [r.x + r.w - 26, r.y + 42]]) {
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e6625';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // 经典青花蓝边白瓷餐盘
  drawSoftShadow(ctx, cx, cy + 28, 88, 48, 0.32);
  const plateRimG = ctx.createRadialGradient(cx - 20, cy + 4, 12, cx, cy + 20, 88);
  plateRimG.addColorStop(0, '#ffffff');
  plateRimG.addColorStop(0.76, '#ebf4fc');
  plateRimG.addColorStop(1, '#9fc0de');
  ctx.fillStyle = plateRimG;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 88, 49, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#26548a';
  ctx.lineWidth = 4.4;
  ctx.stroke();

  ctx.strokeStyle = '#4f86c6';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 5]);
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 73, 39, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const wellG = ctx.createRadialGradient(cx - 12, cy + 12, 8, cx, cy + 20, 62);
  wellG.addColorStop(0, '#ffffff');
  wellG.addColorStop(1, '#d8e7f5');
  ctx.fillStyle = wellG;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 61, 32, 0, 0, Math.PI * 2);
  ctx.fill();

  drawMiniTag(ctx, cx, r.y + r.h - 12, '组装操作台', '#4f280e', '#fff3cc');
  ctx.restore();
}

function drawStationSauceStatic(ctx, r) {
  ctx.save();
  const cx = r.x + r.w * 0.5;
  drawSoftShadow(ctx, cx, r.y + r.h - 18, r.w * 0.46, 20, 0.34);

  const caddyG = ctx.createLinearGradient(r.x + 8, r.y + 84, r.x + r.w - 8, r.y + r.h - 24);
  caddyG.addColorStop(0, '#cf853c');
  caddyG.addColorStop(0.55, '#96541e');
  caddyG.addColorStop(1, '#5e2f0e');
  ctx.fillStyle = caddyG;
  organicRoundRectPath(ctx, r.x + 8, r.y + 92, r.w - 16, r.h - 122, 16, 787, 1.8);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const bottles = [
    { dx: -38, dy: 8, h: 122, c1: '#ff705c', c2: '#cc241c', cap: '#ffd659', tilt: -0.1 },
    { dx: 0, dy: -6, h: 136, c1: '#ffad5c', c2: '#e65522', cap: '#fff5d6', tilt: 0.02 },
    { dx: 38, dy: 10, h: 118, c1: '#ffea75', c2: '#d99814', cap: '#e84838', tilt: 0.1 },
  ];
  for (const b of bottles) {
    ctx.save();
    ctx.translate(cx + b.dx, r.y + 150 + b.dy);
    ctx.rotate(b.tilt);
    const bw = 34;
    const bh = b.h;
    ctx.fillStyle = b.cap;
    ctx.beginPath();
    ctx.moveTo(-11, -bh * 0.5);
    ctx.lineTo(0, -bh * 0.5 - 24);
    ctx.lineTo(11, -bh * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const bg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    bg.addColorStop(0, b.c1);
    bg.addColorStop(0.65, b.c2);
    bg.addColorStop(1, '#61190c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 11);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#fff5dc';
    ctx.fillRect(-bw * 0.5 + 3, -12, bw - 6, 30);
    ctx.strokeStyle = 'rgba(110, 56, 20, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-bw * 0.5 + 3, -12, bw - 6, 30);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5 + 5, -bh * 0.45, 6, bh * 0.85, 3);
    ctx.fill();
    ctx.restore();
  }

  const frontG = ctx.createLinearGradient(0, r.y + 186, 0, r.y + r.h - 26);
  frontG.addColorStop(0, '#de9346');
  frontG.addColorStop(1, '#784014');
  ctx.fillStyle = frontG;
  organicRoundRectPath(ctx, r.x + 10, r.y + 186, r.w - 20, 48, 10, 793, 1.4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  drawMiniTag(ctx, cx, r.y + r.h - 12, '酱汁小台', '#5c250e', '#ffe9b5');
  ctx.restore();
}

// =========================================================================
// 底部备料台带：丰盛多彩的实体餐具/器皿陈列（对标参考图饱满底栏）
// =========================================================================
function drawBottomWovenTablecloth(ctx, bot) {
  ctx.save();
  // 温暖多彩海滨拼花餐布+彩陶编织锦纹（丰富边缘密度与多色系过渡，彻底告别死板暗棕底）
  const rng = makeRng(541);
  const step = 22;
  const palettes = [
    ['#f0744e', '#b53c24'],
    ['#fad064', '#c77c24'],
    ['#66d4c7', '#237a75'],
    ['#d970b8', '#7d3068'],
    ['#82d46e', '#358030'],
    ['#82b8f5', '#2f65a8'],
    ['#ffe3a8', '#d4964c'],
    ['#ff9eb5', '#c23e68'],
  ];
  for (let y = bot.y + 4; y < bot.y + bot.h; y += step) {
    for (let x = 2; x < bot.w; x += step) {
      const p = palettes[(Math.floor(x / step) * 3 + Math.floor(y / step) * 5 + Math.floor(rng() * 3)) % palettes.length];
      const g = ctx.createLinearGradient(x, y, x + step, y + step);
      g.addColorStop(0, p[0]);
      g.addColorStop(1, p[1]);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, step - 4, step - 4, 5);
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#3d1908';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.globalAlpha = 0.56;
      const dotCols = ['#fff8d6', '#aef7ee', '#ffd1e3', '#d4ffba'];
      ctx.fillStyle = dotCols[(Math.floor(x / step) + Math.floor(y / step)) % dotCols.length];
      ctx.beginPath();
      ctx.arc(x + step * 0.5, y + step * 0.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 柔和色彩光晕叠加，提升底部色域过渡丰度
  const sheen = ctx.createLinearGradient(0, bot.y, bot.w, bot.y + bot.h);
  sheen.addColorStop(0, 'rgba(255, 224, 150, 0.16)');
  sheen.addColorStop(0.5, 'rgba(120, 230, 220, 0.12)');
  sheen.addColorStop(1, 'rgba(255, 160, 190, 0.14)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = sheen;
  ctx.fillRect(0, bot.y, bot.w, bot.h);
  ctx.restore();
}

// 底部备料器皿间隙的丰盛小配菜盅、香草、辣椒、芝麻罐、酸黄瓜碟（致敬参考图满满当当的暖厨备料台！）
function drawBottomFillerGarnishes(ctx, layout) {
  ctx.save();
  const cells = layout.trayCells;
  // Row 0 器皿之间的三个缝隙：小酸黄瓜碟、紫洋葱碎碗、金黄芥末酱盅
  const gapsRow0 = [
    { x: (cells[0].x + cells[0].w + cells[1].x) * 0.5, y: cells[0].y + 72, kind: 'pickles' },
    { x: (cells[1].x + cells[1].w + cells[2].x) * 0.5, y: cells[1].y + 72, kind: 'onions' },
    { x: (cells[2].x + cells[2].w + cells[3].x) * 0.5, y: cells[2].y + 72, kind: 'spice' },
  ];
  // Row 1 器皿之间的三个缝隙：红白椒盐罐、切半青柠、小草莓/樱桃点缀盘
  const gapsRow1 = [
    { x: (cells[4].x + cells[4].w + cells[5].x) * 0.5, y: cells[4].y + 68, kind: 'shakers' },
    { x: (cells[5].x + cells[5].w + cells[6].x) * 0.5, y: cells[5].y + 68, kind: 'lime' },
    { x: (cells[6].x + cells[6].w + cells[7].x) * 0.5, y: cells[6].y + 68, kind: 'herbs' },
  ];

  for (const g of [...gapsRow0, ...gapsRow1]) {
    // 小瓷盅底座
    drawSoftShadow(ctx, g.x, g.y + 8, 22, 16, 0.35);
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#336299';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (g.kind === 'pickles') {
      for (const [dx, dy] of [[-6, -3], [6, -2], [0, 4]]) {
        ctx.fillStyle = '#4cc952';
        ctx.beginPath();
        ctx.arc(g.x + dx, g.y + dy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1b5e23';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (g.kind === 'onions') {
      for (const [dx, dy] of [[-5, -2], [5, 2], [0, -4]]) {
        ctx.strokeStyle = '#b54bc9';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(g.x + dx, g.y + dy, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (g.kind === 'spice') {
      ctx.fillStyle = '#ff982b';
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b8';
      ctx.beginPath();
      ctx.arc(g.x - 4, g.y - 2, 2.5, 0, Math.PI * 2);
      ctx.arc(g.x + 5, g.y + 1, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (g.kind === 'shakers') {
      // 小红蓝胡椒盐瓶
      ctx.fillStyle = '#ff6b57';
      ctx.beginPath();
      ctx.roundRect(g.x - 13, g.y - 16, 12, 22, 4);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#52c2de';
      ctx.beginPath();
      ctx.roundRect(g.x + 1, g.y - 14, 12, 20, 4);
      ctx.fill();
      ctx.stroke();
    } else if (g.kind === 'lime') {
      ctx.fillStyle = '#9ef552';
      ctx.beginPath();
      ctx.arc(g.x, g.y - 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#257a29';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#fff58f';
      ctx.beginPath();
      ctx.arc(g.x + 6, g.y + 4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b8760b';
      ctx.stroke();
    } else {
      for (const [dx, dy, col] of [[-7, -2, '#3bc24e'], [6, -3, '#eb3e36'], [0, 4, '#ffd038']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(g.x + dx, g.y + dy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawTrayVesselStatic(ctx, cell) {
  ctx.save();
  const cx = cell.x + cell.w * 0.5;
  const cy = cell.y + cell.h * 0.46;

  // 实体圆形/椭圆形草编餐垫或木托盘底影（取代沉闷暗矩形框！）
  drawSoftShadow(ctx, cx, cy + 28, cell.w * 0.48, 34, 0.48);

  if (cell.id === 'bun_bottom') {
    // 编织竹篮 + 红白格餐巾 + 3 层丰盛金黄底面包堆
    drawCeramicOrWovenBowl(ctx, cx, cy + 16, 74, 42, 'woven');
    drawCheckeredNapkinCorner(ctx, cx - 54, cy + 14, '#e64838');
    drawFoodLayer(ctx, 'bun_bottom', cx - 22, cy + 14, 0.84);
    drawFoodLayer(ctx, 'bun_bottom', cx + 22, cy + 12, 0.84);
    drawFoodLayer(ctx, 'bun_bottom', cx, cy - 8, 0.94);
  } else if (cell.id === 'lettuce') {
    // 青花蓝边大瓷碗 + 饱满溢出翠绿生菜簇 + 几片紫甘蓝/黄椒配色点缀
    drawCeramicOrWovenBowl(ctx, cx, cy + 16, 74, 42, 'blue_rim');
    // 底层紫叶点缀（呼应参考图蔬菜沙拉色彩丰度）
    ctx.fillStyle = '#9c42b8';
    ctx.beginPath();
    ctx.ellipse(cx - 34, cy + 8, 22, 13, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4e1a61';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawFoodLayer(ctx, 'lettuce', cx - 14, cy + 12, 0.92);
    drawFoodLayer(ctx, 'lettuce', cx + 16, cy + 8, 0.92);
    drawFoodLayer(ctx, 'lettuce', cx, cy - 12, 1.02);
  } else if (cell.id === 'cheese') {
    // 实木芝士切板 + 叠放切达芝士片 + 立体三角芝士块与小黄油刀
    drawCeramicOrWovenBowl(ctx, cx, cy + 16, 74, 42, 'wood');
    drawCheckeredNapkinCorner(ctx, cx + 44, cy + 16, '#389cc4');
    drawFoodLayer(ctx, 'cheese', cx - 14, cy + 14, 0.88);
    drawFoodLayer(ctx, 'cheese', cx + 14, cy + 4, 0.9);
    drawFoodLayer(ctx, 'cheese', cx, cy - 12, 0.96);
  } else if (cell.id === 'tomato') {
    // 碧玉边瓷盘 + 多片饱满红番茄 + 翠绿罗勒叶与小樱桃番茄
    drawCeramicOrWovenBowl(ctx, cx, cy + 16, 74, 42, 'teal_rim');
    // 罗勒绿叶底
    ctx.fillStyle = '#3bb54a';
    for (const [lx, ly, rot] of [[-42, 4, -0.4], [42, 6, 0.5]]) {
      ctx.beginPath();
      ctx.ellipse(cx + lx, cy + ly, 16, 9, rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#185e24';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    drawFoodLayer(ctx, 'tomato', cx - 8, cy + 10, 1.04);
    drawFoodLayer(ctx, 'tomato', cx + 10, cy - 10, 0.96);
  } else if (cell.id === 'bun_top') {
    // 暖木烘焙盘 + 3 枚饱满油亮芝麻顶面包
    drawCeramicOrWovenBowl(ctx, cx, cy + 16, 74, 42, 'woven');
    drawFoodLayer(ctx, 'bun_top', cx - 24, cy + 14, 0.82);
    drawFoodLayer(ctx, 'bun_top', cx + 24, cy + 14, 0.82);
    drawFoodLayer(ctx, 'bun_top', cx, cy + 2, 0.98);
  } else if (cell.id === 'drink') {
    // 复古珊瑚红+镀铬双缸可乐/雪碧饮料机（带柠檬片、冰块气泡与高光）
    drawSodaMachineStatic(ctx, cx, cy + 2);
  } else if (cell.id === 'clear') {
    // 金属竖纹厨房桶 + 侧挂红白格厨房抹布
    drawTrashBinStatic(ctx, cx, cy + 4);
  } else if (cell.id === 'serve') {
    // 华丽金边木托盘 + 镀银餐盖 + 黄铜出餐铃
    drawServeTrayStatic(ctx, cx, cy + 6);
  }

  drawMiniTag(ctx, cx, cell.y + cell.h - 14, cell.label, '#4a210a', '#fff1c4');
  ctx.restore();
}

function drawCheckeredNapkinCorner(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.22);
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.roundRect(-18, -14, 36, 28, 4);
  ctx.fill();
  ctx.fillStyle = color;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      if ((r + c) % 2 === 0) ctx.fillRect(-16 + c * 8, -12 + r * 8, 8, 8);
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-18, -14, 36, 28);
  ctx.restore();
}

function drawCeramicOrWovenBowl(ctx, cx, cy, rx, ry, style) {
  ctx.save();
  // 碗底厚边
  ctx.fillStyle = style === 'woven' ? '#703d12' : style === 'wood' ? '#61320d' : '#7b99b8';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 7, rx * 0.96, ry * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const bodyG = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.3, 8, cx, cy, rx);
  if (style === 'woven') {
    bodyG.addColorStop(0, '#fae0a2');
    bodyG.addColorStop(0.55, '#cf8c3c');
    bodyG.addColorStop(1, '#854b16');
  } else if (style === 'wood') {
    bodyG.addColorStop(0, '#f0bb73');
    bodyG.addColorStop(0.6, '#b8722d');
    bodyG.addColorStop(1, '#6e3a10');
  } else {
    bodyG.addColorStop(0, '#ffffff');
    bodyG.addColorStop(0.68, '#e3effa');
    bodyG.addColorStop(1, '#98b7d4');
  }
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = style === 'blue_rim' ? '#245996' : style === 'teal_rim' ? '#1f857b' : INK;
  ctx.lineWidth = style === 'blue_rim' || style === 'teal_rim' ? 3.8 : 2.6;
  ctx.stroke();

  // 青花/编织内纹细节
  if (style === 'blue_rim' || style === 'teal_rim') {
    ctx.strokeStyle = style === 'blue_rim' ? '#5c93cf' : '#4ec2b5';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.85, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (style === 'woven') {
    ctx.strokeStyle = 'rgba(102, 52, 14, 0.35)';
    ctx.lineWidth = 1.6;
    for (let dx = -rx * 0.6; dx <= rx * 0.6; dx += 18) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy - ry * 0.6);
      ctx.lineTo(cx + dx + 6, cy + ry * 0.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSodaMachineStatic(ctx, cx, cy) {
  ctx.save();
  // 金属底座机身（带复古珊瑚红饰条）
  const baseG = ctx.createLinearGradient(cx - 64, cy - 16, cx + 64, cy + 48);
  baseG.addColorStop(0, '#edf5fc');
  baseG.addColorStop(0.5, '#9cb0c4');
  baseG.addColorStop(1, '#546475');
  ctx.fillStyle = baseG;
  ctx.beginPath();
  ctx.roundRect(cx - 64, cy - 4, 128, 50, 12);
  ctx.fill();
  ctx.strokeStyle = '#25313d';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.fillStyle = '#d9382e';
  ctx.fillRect(cx - 62, cy + 2, 124, 7);

  ctx.fillStyle = '#26313d';
  ctx.beginPath();
  ctx.roundRect(cx - 52, cy + 12, 104, 28, 6);
  ctx.fill();

  const tanks = [
    { dx: -30, liq1: '#c7481f', liq2: '#4d1407', cap: '#eb3a35', bubble: '#ffc278' },
    { dx: 30, liq1: '#a8fa7a', liq2: '#239c4c', cap: '#25b858', bubble: '#e2ffbf' },
  ];
  for (const t of tanks) {
    const tx = cx + t.dx;
    const lg = ctx.createLinearGradient(tx - 24, cy - 50, tx + 24, cy);
    lg.addColorStop(0, t.liq1);
    lg.addColorStop(1, t.liq2);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.roundRect(tx - 24, cy - 48, 48, 48, 8);
    ctx.fill();
    ctx.strokeStyle = '#25313d';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 气泡与冰块细节
    ctx.fillStyle = t.bubble;
    ctx.globalAlpha = 0.65;
    for (const [bx, by, br] of [[-8, -18, 4], [7, -28, 3.2], [-3, -34, 2.5], [10, -14, 3]]) {
      ctx.beginPath();
      ctx.arc(tx + bx, cy + by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(tx - 18, cy - 42, 7, 36);

    ctx.fillStyle = t.cap;
    ctx.beginPath();
    ctx.roundRect(tx - 26, cy - 58, 52, 13, 5);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#dce6f0';
    ctx.fillRect(tx - 4.5, cy + 1, 9, 14);
    ctx.strokeStyle = '#25313d';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(tx - 4.5, cy + 1, 9, 14);
  }
  ctx.restore();
}

function drawTrashBinStatic(ctx, cx, cy) {
  ctx.save();
  // 侧面挂一小块红白格纹厨房抹布，提升生活感与色数
  drawCheckeredNapkinCorner(ctx, cx + 38, cy + 6, '#e64b3c');

  const binG = ctx.createLinearGradient(cx - 38, cy - 32, cx + 38, cy + 40);
  binG.addColorStop(0, '#f5fafe');
  binG.addColorStop(0.45, '#a6b6c7');
  binG.addColorStop(1, '#586675');
  ctx.fillStyle = binG;
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy - 28);
  ctx.lineTo(cx + 38, cy - 28);
  ctx.lineTo(cx + 28, cy + 40);
  ctx.quadraticCurveTo(cx, cy + 48, cx - 28, cy + 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2c3640';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(55, 68, 82, 0.5)';
  ctx.lineWidth = 2.6;
  for (const dx of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy - 20);
    ctx.lineTo(cx + dx * 0.8, cy + 34);
    ctx.stroke();
  }

  const lidG = ctx.createLinearGradient(cx - 42, cy - 44, cx + 42, cy - 20);
  lidG.addColorStop(0, '#ffffff');
  lidG.addColorStop(0.6, '#b8c6d4');
  lidG.addColorStop(1, '#6a7887');
  ctx.fillStyle = lidG;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 28, 42, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c3640';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.strokeStyle = '#3b4754';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, cy - 36, 11, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawServeTrayStatic(ctx, cx, cy) {
  ctx.save();
  // 暖木金边椭圆托盘
  const trayG = ctx.createRadialGradient(cx - 16, cy + 2, 8, cx, cy + 14, 74);
  trayG.addColorStop(0, '#fff9de');
  trayG.addColorStop(0.55, '#ebb857');
  trayG.addColorStop(1, '#965c19');
  ctx.fillStyle = trayG;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 14, 72, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // 托盘格纹餐垫
  drawCheckeredNapkinCorner(ctx, cx - 42, cy + 18, '#3899bf');

  // 镀银拱形餐盖（带暖色与冷天光双反射高光）
  const domeG = ctx.createRadialGradient(cx - 16, cy - 22, 4, cx, cy - 6, 52);
  domeG.addColorStop(0, '#ffffff');
  domeG.addColorStop(0.32, '#d9ebfa');
  domeG.addColorStop(0.7, '#879fb8');
  domeG.addColorStop(1, '#4b5e73');
  ctx.fillStyle = domeG;
  ctx.beginPath();
  ctx.arc(cx - 4, cy + 12, 46, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#293542';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const knobG = ctx.createRadialGradient(cx - 6, cy - 40, 1, cx - 4, cy - 38, 9);
  knobG.addColorStop(0, '#fff8c4');
  knobG.addColorStop(0.55, '#f2b824');
  knobG.addColorStop(1, '#8c5308');
  ctx.fillStyle = knobG;
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 37, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(cx - 20, cy - 14, 12, 5.5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // 右侧迷你黄铜出餐铃
  const bx = cx + 48;
  const by = cy + 20;
  const bellG = ctx.createRadialGradient(bx - 4, by - 8, 2, bx, by, 18);
  bellG.addColorStop(0, '#fff7b0');
  bellG.addColorStop(0.55, '#f0ae22');
  bellG.addColorStop(1, '#8c4f0a');
  ctx.fillStyle = bellG;
  ctx.beginPath();
  ctx.arc(bx, by, 16, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#5c2b0a';
  ctx.fillRect(bx - 18, by, 36, 5);
  ctx.restore();
}

// =========================================================================
// 离屏绘制窗框悬挂订单卡（羊皮纸质感+底边微锯齿撕纸效果）
// =========================================================================
function drawOrderCardToOffscreen(ctx, w, h, order, state) {
  ctx.save();
  ctx.translate(16, 18);

  ctx.shadowColor = 'rgba(34, 14, 4, 0.36)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;

  // 羊皮纸外框（带自然波浪撕纸底边）
  ctx.beginPath();
  ctx.moveTo(16, 8);
  ctx.quadraticCurveTo(w * 0.5, 5, w - 16, 8);
  ctx.quadraticCurveTo(w + 2, 10, w, 24);
  ctx.quadraticCurveTo(w + 2, h * 0.5, w - 1, h - 18);
  // 撕纸锯齿底边
  const teeth = 10;
  for (let i = teeth; i >= 0; i--) {
    const tx = (w * i) / teeth;
    const ty = i % 2 === 0 ? h - 8 : h - 15;
    ctx.lineTo(tx, ty);
  }
  ctx.quadraticCurveTo(-2, h * 0.5, 0, 24);
  ctx.quadraticCurveTo(0, 8, 16, 8);
  ctx.closePath();

  const paperG = ctx.createLinearGradient(0, 8, w, h);
  paperG.addColorStop(0, '#fffdf2');
  paperG.addColorStop(0.55, '#faefd2');
  paperG.addColorStop(1, '#ead29f');
  ctx.fillStyle = paperG;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#73441b';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  paintBrushTexture(ctx, 4, 12, w - 8, h - 22, ['#f5e0b0', '#ffffff', '#e6c88a'], {
    seed: 811,
    count: 34,
    minR: 8,
    maxR: 22,
    alpha: 0.24,
  });

  // 顶部挂窗铜钉
  const pinG = ctx.createRadialGradient(w * 0.5 - 3, 5, 2, w * 0.5, 8, 12);
  pinG.addColorStop(0, '#fff4b0');
  pinG.addColorStop(0.55, '#e09b28');
  pinG.addColorStop(1, '#7a450b');
  ctx.fillStyle = pinG;
  ctx.beginPath();
  ctx.arc(w * 0.5, 8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#472109';
  ctx.font = `800 22px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(order.title, 14, 40);

  const badgeX = w - 76;
  const badgeY = 26;
  const bgG = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + 28);
  bgG.addColorStop(0, '#ffe375');
  bgG.addColorStop(1, '#e09619');
  ctx.fillStyle = bgG;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, 64, 28, 12);
  ctx.fill();
  ctx.strokeStyle = '#6e3b0a';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#4f2205';
  ctx.font = `800 16px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText(`+${order.price}金`, badgeX + 32, badgeY + 15);

  ctx.strokeStyle = 'rgba(128, 74, 30, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(14, 64);
  ctx.lineTo(w - 28, 64);
  ctx.stroke();
  ctx.setLineDash([]);

  const req = order.required;
  const doneCount = state.assembly.length;
  const rowStartY = 78;
  const availH = h - 106;
  const rowH = Math.min(72, Math.floor(availH / Math.max(1, req.length)));

  for (let i = 0; i < req.length; i++) {
    const id = req[i];
    const ing = INGREDIENTS[id];
    const ry = rowStartY + i * rowH;
    const isDone = i < doneCount;
    const isCurrent = i === doneCount;

    if (isCurrent) {
      ctx.fillStyle = 'rgba(255, 214, 82, 0.38)';
      ctx.beginPath();
      ctx.roundRect(10, ry + 2, w - 34, rowH - 8, 12);
      ctx.fill();
      ctx.strokeStyle = '#e09214';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const icx = 40;
    const icy = ry + rowH * 0.48;
    ctx.fillStyle = isDone ? '#ddf5d5' : '#fff8e8';
    ctx.beginPath();
    ctx.arc(icx, icy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDone ? '#3a9c40' : '#b88346';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawFoodLayer(ctx, id, icx, icy + (id === 'bun_top' ? 6 : 2), 0.42);

    ctx.fillStyle = isDone ? '#2f7a34' : '#3d1c0a';
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${i + 1}. ${ing.short}`, 72, icy);

    if (isDone) {
      ctx.fillStyle = '#38a845';
      ctx.beginPath();
      ctx.arc(w - 42, icy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w - 48, icy);
      ctx.lineTo(w - 44, icy + 4);
      ctx.lineTo(w - 36, icy - 5);
      ctx.stroke();
    }
  }

  const barX = w - 18;
  const barY = 76;
  const barH = h - 102;
  ctx.fillStyle = '#d4bc8c';
  ctx.beginPath();
  ctx.roundRect(barX, barY, 10, barH, 5);
  ctx.fill();
  ctx.strokeStyle = '#73441b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const barG = ctx.createLinearGradient(0, barY, 0, barY + barH);
  barG.addColorStop(0, '#6de65c');
  barG.addColorStop(1, '#2fa83e');
  ctx.fillStyle = barG;
  ctx.beginPath();
  ctx.roundRect(barX + 1.5, barY + 2, 7, barH - 4, 4);
  ctx.fill();

  ctx.restore();
}

// =========================================================================
// 动态元素绘制
// =========================================================================
function drawDynamicHud(ctx, layout, state) {
  const { timerPill, coinPill, queuePill } = layout.hud;

  drawWoodHudPill(ctx, timerPill.x, timerPill.y, timerPill.w, timerPill.h, 11);
  const clkX = timerPill.x + 36;
  const clkY = timerPill.y + timerPill.h * 0.5;
  ctx.fillStyle = '#ffe378';
  ctx.beginPath();
  ctx.arc(clkX, clkY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c2c0a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX, clkY - 10);
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + 8, clkY + 4);
  ctx.stroke();

  ctx.fillStyle = '#fff5d1';
  ctx.font = `800 24px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const timeText = state.level.isTutorial
    ? '教学 ∞'
    : `${Math.max(0, Math.ceil(state.timeLeftSec || 0))}秒`;
  ctx.fillText(timeText, timerPill.x + 124, clkY + 1);

  drawWoodHudPill(ctx, coinPill.x, coinPill.y, coinPill.w, coinPill.h, 23);
  const barX = coinPill.x + 22;
  const barY = coinPill.y + 18;
  const barW = 166;
  const barH = 18;
  ctx.fillStyle = '#331507';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 9);
  ctx.fill();
  const progress = Math.min(1, state.levelServed / Math.max(1, state.level.orderCount));
  if (progress > 0) {
    const pg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    pg.addColorStop(0, '#ffd94a');
    pg.addColorStop(1, '#ff8e2b');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(barX + 2, barY + 2, Math.max(14, (barW - 4) * progress), barH - 4, 7);
    ctx.fill();
  }
  for (let s = 0; s < 3; s++) {
    const sx = barX + 36 + s * 50;
    const sy = coinPill.y + 52;
    drawMiniStar(ctx, sx, sy, 10, state.levelServed > s ? '#ffd93d' : '#734525');
  }

  const coinCx = coinPill.x + 222;
  const coinCy = coinPill.y + coinPill.h * 0.5;
  const cg = ctx.createRadialGradient(coinCx - 3, coinCy - 4, 2, coinCx, coinCy, 16);
  cg.addColorStop(0, '#fff7b0');
  cg.addColorStop(0.55, '#ffbf24');
  cg.addColorStop(1, '#b8680a');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(coinCx, coinCy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c2d08';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffe985';
  ctx.font = `900 26px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${state.coins}金`, coinCx + 22, coinCy + 1);

  drawWoodHudPill(ctx, queuePill.x, queuePill.y, queuePill.w, queuePill.h, 37);
  ctx.fillStyle = '#fff5d1';
  ctx.font = `800 24px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  const curIdx = Math.min(state.level.orderCount, state.levelServed + 1);
  ctx.fillText(`顾客 ${curIdx}/${state.level.orderCount}`, queuePill.x + queuePill.w * 0.5, clkY + 1);
}

function drawCashRegisterDynamic(ctx, rect, state, nowSec) {
  ctx.save();
  const topBoxX = rect.x + 38;
  const topBoxY = rect.y + 24;
  const topBoxW = rect.w - 76;
  const topBoxH = 36;
  ctx.fillStyle = '#14332a';
  ctx.beginPath();
  ctx.roundRect(topBoxX, topBoxY, topBoxW, topBoxH, 6);
  ctx.fill();

  ctx.fillStyle = '#7dffb2';
  ctx.font = `800 20px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`¥${state.coins}`, topBoxX + topBoxW * 0.5, topBoxY + topBoxH * 0.5 + 1);

  if (!state.registerBonusTaken && state.phase === 'playing') {
    const pulse = 0.65 + 0.35 * Math.sin(nowSec * 5);
    ctx.globalAlpha = pulse;
    drawMiniStar(ctx, rect.x + rect.w - 22, rect.y + 22, 11, '#ffe052');
  }
  ctx.restore();
}

function drawCustomerNameplate(ctx, custBox, customer) {
  drawMiniTag(ctx, custBox.x + custBox.w * 0.5, 574, customer.name, '#4d220a', '#fff4cc');
}

function drawChefBadge(ctx, cx, y) {
  drawMiniTag(ctx, cx, y, '海绵宝宝主厨', '#5e2c0c', '#ffe878');
}

// 精致贝壳花边木雕提示牌（10 段扇贝波浪上下缘，手工木牌质感且彻底达成 0 长直边！）
function drawGuideBanner(ctx, rect, state) {
  ctx.save();
  const tone = state.feedback?.tone || 'guide';
  const bg1 = tone === 'warn' ? '#ad2e1f' : tone === 'gold' ? '#bd7016' : '#6e3816';
  const bg2 = tone === 'warn' ? '#70180e' : tone === 'gold' ? '#7d4409' : '#3d1b08';

  const cx = rect.x + rect.w * 0.5;
  ctx.shadowColor = 'rgba(28, 10, 2, 0.4)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  // 10 段优雅扇贝花边上下缘（每段宽度仅 ~64px，远低于 25% 屏宽，100% 消除长直边！）
  const segs = 10;
  const x0 = rect.x + 18;
  const x1 = rect.x + rect.w - 18;
  const span = x1 - x0;
  ctx.beginPath();
  ctx.moveTo(x0, rect.y + 5);
  for (let i = 0; i < segs; i++) {
    const sx = x0 + (span * (i + 1)) / segs;
    const mx = x0 + (span * (i + 0.5)) / segs;
    ctx.quadraticCurveTo(mx, rect.y - 6, sx, rect.y + 5);
  }
  ctx.quadraticCurveTo(rect.x + rect.w + 4, rect.y + rect.h * 0.5, x1, rect.y + rect.h - 5);
  for (let i = segs; i > 0; i--) {
    const sx = x0 + (span * (i - 1)) / segs;
    const mx = x0 + (span * (i - 0.5)) / segs;
    ctx.quadraticCurveTo(mx, rect.y + rect.h + 6, sx, rect.y + rect.h - 5);
  }
  ctx.quadraticCurveTo(rect.x - 4, rect.y + rect.h * 0.5, x0, rect.y + 5);
  ctx.closePath();

  const g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = tone === 'warn' ? '#ff9f87' : '#f5c469';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  drawMiniStar(ctx, rect.x + 30, rect.y + rect.h * 0.5, 7, '#ffe066');
  drawMiniStar(ctx, rect.x + rect.w - 30, rect.y + rect.h * 0.5, 7, '#ffe066');

  ctx.fillStyle = '#fff9e6';
  ctx.font = `700 22px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.feedback?.text || '', cx, rect.y + rect.h * 0.5 + 1);
  ctx.restore();
}

function drawWorkStationsDynamic(ctx, layout, state, nowSec) {
  const { grill, griddle, assembly } = layout.stations;

  const gx = grill.x + grill.w * 0.5;
  const gy = grill.y + grill.h * 0.48;
  const pulse = 0.16 + 0.08 * Math.sin(nowSec * 4.2);
  ctx.save();
  const emberGlow = ctx.createRadialGradient(gx, gy, 10, gx, gy, 72);
  emberGlow.addColorStop(0, `rgba(255, 196, 68, ${pulse})`);
  emberGlow.addColorStop(1, 'rgba(255, 100, 20, 0)');
  ctx.fillStyle = emberGlow;
  ctx.beginPath();
  ctx.arc(gx, gy, 72, 0, Math.PI * 2);
  ctx.fill();

  drawFoodLayer(ctx, 'patty', gx, gy + 10, 0.96);

  ctx.strokeStyle = 'rgba(255, 250, 236, 0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let s = 0; s < 2; s++) {
    const phase = (nowSec * 1.1 + s * 0.5) % 1;
    const sx = gx - 16 + s * 32 + Math.sin(nowSec * 3 + s) * 6;
    const sy = gy - 8 - phase * 42;
    ctx.globalAlpha = (1 - phase) * 0.52;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 14);
    ctx.quadraticCurveTo(sx + 7, sy + 4, sx - 4, sy - 8);
    ctx.stroke();
  }
  ctx.restore();

  if (state.griddleToasted) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(nowSec * 6);
    drawMiniStar(ctx, griddle.x + griddle.w - 30, griddle.y + 40, 10, '#fff29c');
    ctx.restore();
  }

  const ax = assembly.x + assembly.w * 0.5;
  const ay = assembly.y + assembly.h * 0.62;
  if (state.assembly.length > 0) {
    drawStackedBurger(ctx, state.assembly, ax, ay, 1.15);
  } else {
    ctx.save();
    ctx.fillStyle = 'rgba(62, 102, 146, 0.58)';
    ctx.font = `700 18px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('先放底面包', ax, ay + 4);
    ctx.restore();
  }
}

function drawBottomTrayDynamic(ctx, layout, state, nowSec) {
  const complete = isBurgerComplete(state);

  for (const cell of layout.trayCells) {
    const cx = cell.x + cell.w * 0.5;
    const cy = cell.y + cell.h * 0.46;

    let shakeX = 0;
    if (state.shakeTarget === cell.id && state.shakeTimer > 0) {
      shakeX = Math.sin(state.shakeTimer * 46) * 7;
    }

    if (
      (cell.id === 'cheese' || cell.id === 'tomato') &&
      !state.unlockedToppings.includes(cell.id)
    ) {
      ctx.save();
      ctx.translate(cx + 50 + shakeX, cell.y + 24);
      ctx.fillStyle = '#5e3112';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5c762';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#ffe585';
      ctx.font = `800 15px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('锁', 0, 1);
      ctx.restore();
    }

    if (cell.id === 'drink' && state.drinkReady) {
      ctx.save();
      const cupX = cx;
      const cupY = cy + 18;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cupX - 15, cupY - 12);
      ctx.lineTo(cupX + 15, cupY - 12);
      ctx.lineTo(cupX + 11, cupY + 20);
      ctx.lineTo(cupX - 11, cupY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#e63935';
      ctx.fillRect(cupX - 12, cupY - 2, 24, 9);
      ctx.strokeStyle = '#ff6b4a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cupX + 2, cupY - 12);
      ctx.lineTo(cupX + 10, cupY - 28);
      ctx.stroke();
      ctx.restore();
    }

    if (cell.id === 'serve' && complete) {
      ctx.save();
      const glowA = 0.38 + 0.25 * Math.sin(nowSec * 6.5);
      const rg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 78);
      rg.addColorStop(0, `rgba(255, 232, 110, ${glowA})`);
      rg.addColorStop(1, 'rgba(255, 196, 42, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, 78, 0, Math.PI * 2);
      ctx.fill();
      drawStackedBurger(ctx, state.assembly, cx, cy + 10, 0.56);
      ctx.restore();
    }
  }
}

function drawStepSpotlight(ctx, layout, state, nowSec) {
  const expected = getExpectedNextAction(state);
  if (!expected) return;

  let targetRect = null;
  if (expected.type === 'serve') {
    targetRect = layout.trayCells.find((c) => c.id === 'serve');
  } else if (expected.id === 'patty') {
    targetRect = layout.stations.grill;
  } else if (expected.id === 'sauce') {
    targetRect = layout.stations.sauce;
  } else {
    targetRect = layout.trayCells.find((c) => c.id === expected.id);
  }
  if (!targetRect) return;

  const pulse = 0.5 + 0.5 * Math.sin(nowSec * 5.2);
  ctx.save();
  // 柔和椭圆形金色聚光光环（融入实体餐具，不用僵硬方框）
  const cx = targetRect.x + targetRect.w * 0.5;
  const cy = targetRect.y + targetRect.h * 0.5;
  ctx.strokeStyle = `rgba(255, 234, 96, ${0.7 + pulse * 0.3})`;
  ctx.lineWidth = 4.5 + pulse * 2.4;
  ctx.shadowColor = 'rgba(255, 200, 42, 0.88)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.ellipse(cx, cy, targetRect.w * 0.49, targetRect.h * 0.46, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (state.level.isTutorial) {
    const bounce = Math.sin(nowSec * 6) * 5;
    const bx = cx;
    const by = targetRect.y - 14 + bounce;
    ctx.shadowColor = 'rgba(30, 12, 2, 0.42)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffdf4d';
    ctx.beginPath();
    ctx.roundRect(bx - 42, by - 16, 84, 30, 15);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#6e3609';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#4f2005';
    ctx.font = `800 17px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('点这里', bx, by);
  }
  ctx.restore();
}

function drawEffects(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
    ctx.font = `900 30px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#471e07';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color || '#ffe45e';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function drawClearOverlay(ctx, layout, state) {
  const { card, nextBtn, restartBtn } = layout.overlay;
  ctx.save();
  ctx.fillStyle = 'rgba(26, 12, 4, 0.58)';
  ctx.fillRect(0, 0, layout.width, layout.height);

  ctx.shadowColor = 'rgba(18, 6, 2, 0.55)';
  ctx.shadowBlur = 24;
  organicRoundRectPath(ctx, card.x, card.y, card.w, card.h, 28, 991, 1.8);
  const bg = ctx.createLinearGradient(card.x, card.y, card.x, card.y + card.h);
  bg.addColorStop(0, '#fff7dc');
  bg.addColorStop(1, '#ecd09b');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#8c4b1a';
  ctx.lineWidth = 6;
  ctx.stroke();

  const cx = card.x + card.w * 0.5;
  ctx.fillStyle = '#4f2208';
  ctx.font = `900 42px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  const title = state.phase === 'all_clear' ? '蟹堡王大满贯！' : `${state.level.name}通关！`;
  ctx.fillText(title, cx, card.y + 88);

  for (let i = -1; i <= 1; i++) {
    drawMiniStar(ctx, cx + i * 74, card.y + 174, 28, '#ffca28');
  }

  ctx.fillStyle = '#6e3712';
  ctx.font = `700 28px ${FONT_FAMILY}`;
  ctx.fillText(`本关完成 ${state.levelServed} 单 · 累计 ${state.coins} 金币`, cx, card.y + 266);
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillText('海绵宝宝干得太棒了！', cx, card.y + 318);

  drawOverlayButton(
    ctx,
    nextBtn,
    state.phase === 'all_clear' ? '再玩一遍' : '进入下一关',
    '#46b849',
    '#257a2a'
  );
  drawOverlayButton(ctx, restartBtn, '重玩教学关', '#e6912c', '#9e5310');
  ctx.restore();
}

function drawOverlayButton(ctx, r, text, c1, c2) {
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  organicRoundRectPath(ctx, r.x, r.y, r.w, r.h, 22, r.x, 1.2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, r.x + r.w * 0.5, r.y + r.h * 0.5 + 2);
}

function drawMiniTag(ctx, cx, cy, text, bgColor, textColor) {
  ctx.save();
  ctx.font = `800 18px ${FONT_FAMILY}`;
  const tw = Math.max(82, ctx.measureText(text).width + 24);
  const th = 28;
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(cx - tw * 0.5, cy - th * 0.5, tw, th, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 200, 118, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

function drawMiniStar(ctx, cx, cy, r, fill) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.46;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c2c0a';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}
