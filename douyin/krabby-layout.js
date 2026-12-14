// 蟹黄堡餐厅 — 共享布局与热区几何计算模块（纯计算，零 DOM/Canvas 依赖）
// 9:16 竖屏连续场景骨架（720×1560，宽高比 0.4615 ≤ 0.70）：
//   四主带自上而下严格递进不重叠，一条单向产线 + 一个对外出餐窗口：
//     1. statusBar（极薄物理 HUD 牌：计时 / 星级与金币 / 顾客队列）
//     2. customerZone（出餐窗口带：左侧窗外顾客 + 窗口递餐台 window + 挂窗订单卡 + 右侧收银机 register）
//     3. stoveZone（工作带：主厨海绵宝宝站立于组装台后 + 从左到右单向产线 grill < griddle < assembly < sauce）
//     4. trayZone（底部带：全量配料库热区 底面包/生菜/芝士/番茄 + 左下自动饮料机 drink / 顶面包 / 清理 / 出餐托盘）
// 保证六工位与窗口、七种配料热区均 ≥ 88×88、落在安全区内且互不重叠；主厨与顾客包围盒不与热区或订单卡重叠。

import { CHEF_ACTOR_INFO, UPGRADES } from './krabby-core.js';

export const DESIGN_W = 720;
export const DESIGN_H = 1560;
export const MAX_PORTRAIT_ASPECT = 0.70;
export const MIN_HIT = 88;

export function hitRect(p, r) {
  if (!p || !r) return false;
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectInsideBox(r, box) {
  const eps = 0.01;
  return (
    r.x >= box.left - eps &&
    r.y >= box.top - eps &&
    r.x + r.w <= box.right + eps &&
    r.y + r.h <= box.bottom + eps
  );
}

export function rectInsideCanvas(r, width, height) {
  const w = width || DESIGN_W;
  const h = height || DESIGN_H;
  const eps = 0.01;
  return r.x >= -eps && r.y >= -eps && r.x + r.w <= w + eps && r.y + r.h <= h + eps;
}

// Feed 首屏布局：完全在 box（安全区）内，给宿主右侧互动列与底部平台主按钮留足空间
export function computeFeedLayout(box) {
  const bw = box.right - box.left;
  const bh = box.bottom - box.top;
  const cx = (box.left + box.right) / 2;
  const padX = Math.max(6, Math.min(16, Math.floor(bw * 0.03)));
  const padY = Math.max(8, Math.min(16, Math.floor(bh * 0.016)));
  const uw = Math.max(MIN_HIT, bw - padX * 2);
  const innerLeft = box.left + padX;
  const gap = Math.max(12, Math.min(20, Math.floor(bh * 0.02)));

  const headerH = Math.max(96, Math.min(144, Math.floor(bh * 0.155)));
  const header = { x: innerLeft, y: box.top + padY, w: uw, h: headerH };

  const btnH = Math.max(MIN_HIT, Math.min(102, Math.floor(bh * 0.11)));
  const btnW = Math.max(MIN_HIT, Math.min(360, uw));
  const buildBtn = {
    id: 'feed_build_btn',
    x: cx - btnW / 2,
    y: box.bottom - padY - btnH,
    w: btnW,
    h: btnH,
  };

  const msgH = Math.max(40, Math.min(54, Math.floor(bh * 0.055)));
  const messageRect = {
    x: innerLeft,
    y: buildBtn.y - gap - msgH,
    w: uw,
    h: msgH,
  };

  const stageTop = header.y + header.h + gap;
  const stageBottom = messageRect.y - gap;
  const stageH = Math.max(MIN_HIT, stageBottom - stageTop);
  const stageW = Math.max(MIN_HIT, uw);
  const stage = {
    id: 'feed_burger_stage',
    x: innerLeft,
    y: stageTop,
    w: stageW,
    h: stageH,
  };

  const hitboxes = [stage, buildBtn];
  return {
    box: box,
    cx: cx,
    bw: bw,
    bh: bh,
    header: header,
    stage: stage,
    messageRect: messageRect,
    buildBtn: buildBtn,
    hitboxes: hitboxes,
  };
}

// 详情页经营主玩法布局（出餐窗口 + 六工位单向产线 + 全量 7 种配料独立热区 + 主厨海绵宝宝常驻锚点）
export function computeDetailLayout(box, phase, options) {
  const currentPhase = phase || 'playing';
  const opts = options || {};
  const isTutorial = opts.isTutorial !== false;
  const bw = box.right - box.left;
  const bh = box.bottom - box.top;
  const cx = (box.left + box.right) / 2;
  const compact = bw < 450 || bh < 840;
  const padX = compact ? 4 : 8;
  const padY = compact ? 4 : Math.max(6, Math.min(10, Math.floor(bh * 0.008)));
  const uw = Math.max(MIN_HIT, bw - padX * 2);
  const innerLeft = box.left + padX;
  const gapX = compact ? 6 : 10;
  const rowGap = Math.max(6, Math.min(12, Math.floor(bh * 0.011)));

  // 通关/全通结算态：主厨海绵宝宝在右侧常驻庆祝，不被结算牌或按钮遮挡
  if (currentPhase === 'level_clear' || currentPhase === 'all_clear') {
    const btnH = Math.max(MIN_HIT, Math.min(102, Math.floor(bh * 0.105)));
    const halfW = (uw - gapX) / 2;
    const footerY = box.bottom - padY - btnH;
    const nextBtn = {
      id: currentPhase === 'all_clear' ? 'play_again_all' : 'next_level',
      x: innerLeft,
      y: footerY,
      w: halfW,
      h: btnH,
    };
    const restartBtn = {
      id: 'restart_game',
      x: innerLeft + halfW + gapX,
      y: footerY,
      w: halfW,
      h: btnH,
    };

    const upgH = Math.max(MIN_HIT, Math.min(118, Math.floor(bh * 0.12)));
    const upgRow2Y = footerY - rowGap * 1.3 - upgH;
    const upgRow1Y = upgRow2Y - rowGap - upgH;
    const upgradeButtons = UPGRADES.map(function (u, i) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      return {
        id: 'upgrade:' + u.id,
        upgradeId: u.id,
        x: innerLeft + col * (halfW + gapX),
        y: row === 0 ? upgRow1Y : upgRow2Y,
        w: halfW,
        h: upgH,
      };
    });

    const shopTitleH = 34;
    const shopTitleRect = {
      x: innerLeft,
      y: upgRow1Y - shopTitleH - 6,
      w: uw,
      h: shopTitleH,
    };

    const topAreaY = box.top + padY;
    const topAreaH = Math.max(132, shopTitleRect.y - rowGap - topAreaY);
    const chefW = Math.max(114, Math.min(184, Math.floor((uw - gapX) * 0.34)));
    const summaryW = uw - chefW - gapX;
    const summaryRect = { x: innerLeft, y: topAreaY, w: summaryW, h: topAreaH };
    const chefRect = {
      id: CHEF_ACTOR_INFO.id,
      x: summaryRect.x + summaryRect.w + gapX,
      y: topAreaY,
      w: chefW,
      h: topAreaH,
    };

    const actors = [
      {
        id: CHEF_ACTOR_INFO.id,
        name: CHEF_ACTOR_INFO.name,
        role: 'chef',
        side: 'stove',
        facing: 'up',
        rect: chefRect,
      },
    ];

    return {
      phase: currentPhase,
      isTutorial: isTutorial,
      designWidth: DESIGN_W,
      designHeight: DESIGN_H,
      box: box,
      cx: cx,
      summaryRect: summaryRect,
      chefRect: chefRect,
      shopTitleRect: shopTitleRect,
      upgradeButtons: upgradeButtons,
      nextBtn: nextBtn,
      restartBtn: restartBtn,
      actors: actors,
      hitboxes: upgradeButtons.concat([nextBtn, restartBtn]),
    };
  }

  // 失败结算态（仅正式关可能触发）：主厨同样在右侧常驻可见
  if (currentPhase === 'level_fail') {
    const btnH = Math.max(MIN_HIT, Math.min(108, Math.floor(bh * 0.11)));
    const halfW = (uw - gapX) / 2;
    const footerY = box.bottom - padY - btnH;
    const retryBtn = {
      id: 'retry_level',
      x: innerLeft,
      y: footerY,
      w: halfW,
      h: btnH,
    };
    const restartBtn = {
      id: 'restart_game',
      x: innerLeft + halfW + gapX,
      y: footerY,
      w: halfW,
      h: btnH,
    };
    const topAreaY = box.top + padY + 18;
    const topAreaH = Math.max(180, footerY - rowGap * 2 - topAreaY);
    const chefW = Math.max(114, Math.min(184, Math.floor((uw - gapX) * 0.34)));
    const summaryW = uw - chefW - gapX;
    const summaryRect = { x: innerLeft, y: topAreaY, w: summaryW, h: topAreaH };
    const chefRect = {
      id: CHEF_ACTOR_INFO.id,
      x: summaryRect.x + summaryRect.w + gapX,
      y: topAreaY,
      w: chefW,
      h: topAreaH,
    };

    const actors = [
      {
        id: CHEF_ACTOR_INFO.id,
        name: CHEF_ACTOR_INFO.name,
        role: 'chef',
        side: 'stove',
        facing: 'up',
        rect: chefRect,
      },
    ];

    return {
      phase: currentPhase,
      isTutorial: isTutorial,
      designWidth: DESIGN_W,
      designHeight: DESIGN_H,
      box: box,
      cx: cx,
      summaryRect: summaryRect,
      chefRect: chefRect,
      retryBtn: retryBtn,
      restartBtn: restartBtn,
      actors: actors,
      hitboxes: [retryBtn, restartBtn],
    };
  }

  // ==================== playing 态：一条连续场景（出餐窗口 + 六工位产线 + 全量配料） ====================
  const zoneGap = compact ? 4 : Math.max(6, Math.min(10, Math.floor(bh * 0.007)));

  // 1. 顶部极薄物理 HUD 带
  const statusH = compact ? 46 : Math.max(54, Math.min(64, Math.floor(bh * 0.052)));
  const statusBarRect = {
    id: 'zone_status_bar',
    x: innerLeft,
    y: box.top + padY,
    w: uw,
    h: statusH,
  };

  // 4. 底部带（固定两排，确保全量配料库 + 自动饮料机 drink + 顶面包 + 重做 + 出餐托盘 全部存在且 ≥ 88×88）
  const trayPadX = compact ? 2 : 6;
  const trayBtnGapX = compact ? 4 : 8;
  const trayColW = (uw - trayPadX * 2 - trayBtnGapX * 3) / 4;
  const trayBtnH = compact ? MIN_HIT : Math.max(MIN_HIT, Math.min(104, Math.floor(bh * 0.082)));
  const innerRowGap = compact ? 4 : 8;
  const trayPadTop = compact ? 4 : 8;
  const trayPadBottom = compact ? 4 : 6;
  const trayH = trayPadTop + trayBtnH * 2 + innerRowGap + trayPadBottom;
  const trayY = box.bottom - padY - trayH;
  const trayZoneRect = {
    id: 'zone_tray',
    x: innerLeft,
    y: trayY,
    w: uw,
    h: trayH,
  };

  const row1Y = trayY + trayPadTop;
  const row2Y = row1Y + trayBtnH + innerRowGap;

  // Row 1：底面包 / 生菜(蔬菜) / 芝士 / 番茄片（每种独立绘制 + 独立热区 ≥ 88×88）
  const row1Specs = [
    { id: 'bun_bottom', ingredientId: 'bun_bottom', label: '底面包', kind: 'action' },
    { id: 'topping:lettuce', ingredientId: 'lettuce', toppingId: 'lettuce', label: '生菜', kind: 'topping' },
    { id: 'topping:cheese', ingredientId: 'cheese', toppingId: 'cheese', label: '芝士', kind: 'topping' },
    { id: 'topping:tomato', ingredientId: 'tomato', toppingId: 'tomato', label: '番茄', kind: 'topping' },
  ];
  // Row 2：可乐/雪碧自动饮料机(靠左侧/窗口侧) / 顶面包 / 清理桶 / 出餐托盘
  const row2Specs = [
    { id: 'drink', stationId: 'drink', label: '饮料机', kind: 'station' },
    { id: 'bun_top', ingredientId: 'bun_top', label: '顶面包', kind: 'action' },
    { id: 'clear', label: '清理', kind: 'action' },
    { id: 'serve', label: '出餐', kind: 'action' },
  ];

  const trayButtons = [];
  const toppingButtons = [];
  const actionButtons = [];
  let drinkRect = null;
  const ingredientHitboxes = {};

  for (let i = 0; i < row1Specs.length; i++) {
    const sp = row1Specs[i];
    const rect = {
      id: sp.id,
      label: sp.label,
      ingredientId: sp.ingredientId,
      toppingId: sp.toppingId || null,
      kind: sp.kind,
      x: innerLeft + trayPadX + i * (trayColW + trayBtnGapX),
      y: row1Y,
      w: trayColW,
      h: trayBtnH,
    };
    trayButtons.push(rect);
    if (sp.kind === 'topping') toppingButtons.push(rect);
    else actionButtons.push(rect);
    if (sp.ingredientId) ingredientHitboxes[sp.ingredientId] = rect;
  }

  for (let i = 0; i < row2Specs.length; i++) {
    const sp = row2Specs[i];
    const rect = {
      id: sp.id,
      label: sp.label,
      ingredientId: sp.ingredientId || null,
      stationId: sp.stationId || null,
      kind: sp.kind,
      x: innerLeft + trayPadX + i * (trayColW + trayBtnGapX),
      y: row2Y,
      w: trayColW,
      h: trayBtnH,
    };
    trayButtons.push(rect);
    if (sp.id === 'drink') drinkRect = rect;
    else actionButtons.push(rect);
    if (sp.ingredientId) ingredientHitboxes[sp.ingredientId] = rect;
  }

  // 中间可用高度分配给 区域 2（出餐窗口带）与 区域 3（中部工作带）
  const midTop = statusBarRect.y + statusBarRect.h + zoneGap;
  const midBottom = trayZoneRect.y - zoneGap;
  const availMidH = Math.max(460, midBottom - midTop - zoneGap);

  // 2. 出餐窗口带（顶部一带：窗外顾客 + 窗口递餐台 window + 挂窗订单卡 + 收银机 register）
  const custH = compact
    ? Math.max(192, Math.floor(availMidH * 0.39))
    : Math.max(250, Math.min(350, Math.floor(availMidH * 0.36)));
  const customerZoneRect = {
    id: 'zone_customer',
    x: innerLeft,
    y: midTop,
    w: uw,
    h: custH,
  };

  const czPadX = compact ? 2 : 6;
  const czPadY = compact ? 2 : 6;
  const czGap = compact ? 4 : 8;
  const czInnerW = uw - czPadX * 2 - czGap * 2;

  const registerW = Math.max(MIN_HIT, Math.min(132, Math.floor(czInnerW * 0.23)));
  const leftColW = Math.max(MIN_HIT, Math.floor((czInnerW - registerW) * 0.49));
  const orderCardW = Math.max(MIN_HIT, czInnerW - registerW - leftColW);

  const windowH = compact ? MIN_HIT : Math.max(MIN_HIT, Math.min(102, Math.floor(custH * 0.31)));
  const winGapY = compact ? 4 : 6;
  const custActorH = Math.max(92, custH - czPadY * 2 - windowH - winGapY);

  const customerRect = {
    id: 'customer',
    x: innerLeft + czPadX,
    y: customerZoneRect.y + czPadY,
    w: leftColW,
    h: custActorH,
  };
  const windowRect = {
    id: 'window',
    stationId: 'window',
    label: '出餐窗口',
    x: innerLeft + czPadX,
    y: customerRect.y + customerRect.h + winGapY,
    w: leftColW,
    h: windowH,
  };
  const orderCardRect = {
    id: 'order_card',
    x: customerRect.x + customerRect.w + czGap,
    y: customerZoneRect.y + czPadY,
    w: orderCardW,
    h: custH - czPadY * 2,
  };
  const registerH = Math.max(MIN_HIT, Math.min(custH - czPadY * 2, Math.floor(custH * 0.64)));
  const registerRect = {
    id: 'register',
    stationId: 'register',
    label: '收银机',
    x: orderCardRect.x + orderCardRect.w + czGap,
    y: customerZoneRect.y + custH - czPadY - registerH,
    w: registerW,
    h: registerH,
  };

  // 3. 中部工作带（主厨海绵宝宝站立于组装台后 + 从左到右单向流：grill -> griddle -> assembly -> sauce）
  const stoveTop = customerZoneRect.y + customerZoneRect.h + zoneGap;
  const stoveH = Math.max(240, midBottom - stoveTop);
  const stoveZoneRect = {
    id: 'zone_stove',
    x: innerLeft,
    y: stoveTop,
    w: uw,
    h: stoveH,
  };

  const stovePadX = compact ? 2 : 6;
  const stovePadY = compact ? 4 : 8;
  const bannerH = compact ? 26 : Math.max(32, Math.min(40, Math.floor(stoveH * 0.08)));
  const guideBannerRect = {
    id: 'guide_banner',
    x: innerLeft + stovePadX,
    y: stoveTop + stovePadY,
    w: uw - stovePadX * 2,
    h: bannerH,
  };

  const workTop = guideBannerRect.y + guideBannerRect.h + (compact ? 4 : 8);
  const workBottom = stoveZoneRect.y + stoveZoneRect.h - stovePadY;
  const workAvailH = Math.max(MIN_HIT * 2 + 8, workBottom - workTop);

  // 下半：连续木质操作台面，四工位从左到右严格递增 x：grill < griddle < assembly < sauce
  const stationRowH = compact
    ? Math.max(MIN_HIT, Math.min(102, Math.floor(workAvailH * 0.36)))
    : Math.max(MIN_HIT, Math.min(248, Math.floor(workAvailH * 0.44)));
  const stationRowY = workBottom - stationRowH;
  const deckGap = compact ? 4 : 8;
  const deckW = uw - stovePadX * 2;
  const availColsW = deckW - deckGap * 3;

  // 四工位均 ≥ 88，组装台略宽作为核心工作台锚点
  const baseUnitW = Math.max(MIN_HIT, Math.floor(availColsW * 0.235));
  const grillW = baseUnitW;
  const griddleW = baseUnitW;
  const sauceW = baseUnitW;
  const assemblyW = Math.max(MIN_HIT, availColsW - grillW - griddleW - sauceW);

  const grillRect = {
    id: 'grill',
    stationId: 'grill',
    ingredientId: 'patty',
    label: '烤肉饼架',
    x: innerLeft + stovePadX,
    y: stationRowY,
    w: grillW,
    h: stationRowH,
  };
  const griddleRect = {
    id: 'griddle',
    stationId: 'griddle',
    label: '煎蛋铁板',
    x: grillRect.x + grillRect.w + deckGap,
    y: stationRowY,
    w: griddleW,
    h: stationRowH,
  };
  const assemblyRect = {
    id: 'assembly',
    stationId: 'assembly',
    label: '组装台',
    x: griddleRect.x + griddleRect.w + deckGap,
    y: stationRowY,
    w: assemblyW,
    h: stationRowH,
  };
  const sauceRect = {
    id: 'sauce',
    stationId: 'sauce',
    ingredientId: 'sauce',
    toppingId: 'sauce',
    label: '酱汁台',
    x: assemblyRect.x + assemblyRect.w + deckGap,
    y: stationRowY,
    w: sauceW,
    h: stationRowH,
  };

  // 上半：主厨海绵宝宝站立于组装操作台后方（作为整个工作带的视觉锚点，严格不压住任何工位热区）
  const chefGapY = compact ? 4 : 6;
  const chefAvailH = Math.max(100, stationRowY - chefGapY - workTop);
  const chefW = Math.max(132, Math.min(220, Math.floor(deckW * 0.38)));
  const assemblyCenterX = assemblyRect.x + assemblyRect.w / 2;
  const chefX = Math.max(
    innerLeft + stovePadX,
    Math.min(innerLeft + uw - stovePadX - chefW, Math.round(assemblyCenterX - chefW / 2))
  );
  const chefRect = {
    id: CHEF_ACTOR_INFO.id,
    x: chefX,
    y: workTop,
    w: chefW,
    h: chefAvailH,
  };

  // 补齐 7 种配料独立热区映射（patty -> grill, sauce -> sauce, 其余 5 种在 trayZone）
  ingredientHitboxes.patty = grillRect;
  ingredientHitboxes.sauce = sauceRect;

  const stations = {
    grill: grillRect,
    griddle: griddleRect,
    assembly: assemblyRect,
    sauce: sauceRect,
    drink: drinkRect,
    register: registerRect,
    window: windowRect,
  };

  const zones = {
    statusBar: statusBarRect,
    customerZone: customerZoneRect,
    stoveZone: stoveZoneRect,
    trayZone: trayZoneRect,
  };

  const actors = [
    {
      id: 'customer',
      role: 'customer',
      side: 'counter',
      facing: 'down',
      rect: customerRect,
    },
    {
      id: CHEF_ACTOR_INFO.id,
      name: CHEF_ACTOR_INFO.name,
      role: 'chef',
      side: 'stove',
      facing: 'up',
      rect: chefRect,
    },
  ];

  // 所有可点热区均 ≥ 88×88、落在安全区内、互不重叠、且不与主厨/顾客/订单卡重叠
  const hitboxes = [
    windowRect,
    registerRect,
    grillRect,
    griddleRect,
    assemblyRect,
    sauceRect,
  ].concat(trayButtons);

  return {
    phase: 'playing',
    isTutorial: isTutorial,
    designWidth: DESIGN_W,
    designHeight: DESIGN_H,
    box: box,
    cx: cx,
    zones: zones,
    stations: stations,
    ingredientHitboxes: ingredientHitboxes,
    // 兼容既有字段名同时暴露清晰的六工位与窗口字段
    hudRect: statusBarRect,
    statusBarRect: statusBarRect,
    customerZoneRect: customerZoneRect,
    customerRect: customerRect,
    windowRect: windowRect,
    registerRect: registerRect,
    orderRect: orderCardRect,
    orderCardRect: orderCardRect,
    stoveZoneRect: stoveZoneRect,
    stationRect: stoveZoneRect,
    bannerRect: guideBannerRect,
    guideBannerRect: guideBannerRect,
    grillRect: grillRect,
    griddleRect: griddleRect,
    assemblyRect: assemblyRect,
    plateRect: assemblyRect,
    sauceRect: sauceRect,
    drinkRect: drinkRect,
    chefRect: chefRect,
    trayZoneRect: trayZoneRect,
    trayButtons: trayButtons,
    toppingButtons: toppingButtons,
    actionButtons: actionButtons,
    actors: actors,
    hitboxes: hitboxes,
  };
}
