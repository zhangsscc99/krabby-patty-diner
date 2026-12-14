// 蟹黄堡餐厅 — 共享布局与热区几何计算模块（纯计算，零 DOM/Canvas 依赖）
// 9:16 竖屏设计坐标（720×1560，宽高比 0.4615 ≤ 0.70）：
//   四区域自上而下严格堆叠不重叠：
//     1. statusBar（顶部状态条：倒计时 / 满意度与评分 / 顾客队列）
//     2. customerZone（顾客区：当前顾客面向下 + 竖排订单卡）
//     3. stoveZone（灶台操作区：引导条 + 煎锅 / 汉堡装盘 / 主厨海绵宝宝同横向带，主厨面向上）
//     4. trayZone（底部食材托盘：教学关精简单排 4 格，正式关双排 8 格）
// 保证所有可点热区 ≥ 88×88、落在安全区内且互不重叠；主厨与顾客包围盒不与热区、订单卡或托盘重叠。

import { CHEF_ACTOR_INFO, TOPPING_IDS, UPGRADES } from './krabby-core.js';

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

// 详情页经营主玩法布局（竖屏四区域自上而下堆叠，主厨海绵宝宝全状态常驻可见）
export function computeDetailLayout(box, phase, options) {
  const currentPhase = phase || 'playing';
  const opts = options || {};
  const isTutorial = opts.isTutorial !== false; // 默认教学关精简版式
  const bw = box.right - box.left;
  const bh = box.bottom - box.top;
  const cx = (box.left + box.right) / 2;
  const padX = bw >= 440 ? 10 : 4;
  const padY = Math.max(6, Math.min(12, Math.floor(bh * 0.011)));
  const uw = Math.max(MIN_HIT, bw - padX * 2);
  const innerLeft = box.left + padX;
  const gapX = bw >= 440 ? 10 : 6;
  const rowGap = Math.max(8, Math.min(14, Math.floor(bh * 0.013)));

  // 通关/全通结算态：顶部左侧结算卡 + 右侧海绵宝宝主厨庆祝区（互不遮挡，常驻可见）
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

    const hitboxes = upgradeButtons.concat([nextBtn, restartBtn]);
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
      hitboxes: hitboxes,
    };
  }

  // 失败结算态（仅正式关可能触发）：主厨同样在右侧保持可见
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

  // ==================== playing 态：竖屏四区域严格自上而下排布 ====================
  const zoneGap = Math.max(8, Math.min(14, Math.floor(bh * 0.012)));

  // 区域 1：顶部状态条（倒计时 / 满意度与评分 / 顾客队列）
  const statusH = Math.max(54, Math.min(72, Math.floor(bh * 0.068)));
  const statusBarRect = {
    id: 'zone_status_bar',
    x: innerLeft,
    y: box.top + padY,
    w: uw,
    h: statusH,
  };

  // 区域 4：底部食材托盘（先从底部锁定热区高度，确保全部按钮 ≥ 88×88 且在安全区内）
  const trayPadX = bw >= 440 ? 10 : 4;
  const trayBtnGapX = bw >= 440 ? 8 : 6;
  const trayColW = (uw - trayPadX * 2 - trayBtnGapX * 3) / 4;
  const trayButtons = [];
  let toppingButtons = [];
  let actionButtons = [];
  let trayZoneRect = null;

  if (isTutorial) {
    // 教学关：单排 4 大格极简托盘（底面包 / 生菜 / 顶面包 / 出餐），零未解锁干扰
    const btnH = Math.max(MIN_HIT, Math.min(112, Math.floor(bh * 0.11)));
    const trayPadTop = 16;
    const trayPadBottom = 8;
    const trayH = trayPadTop + btnH + trayPadBottom;
    const trayY = box.bottom - padY - trayH;
    trayZoneRect = {
      id: 'zone_tray',
      x: innerLeft,
      y: trayY,
      w: uw,
      h: trayH,
    };

    const specs = [
      { id: 'bun_bottom', label: '底面包', kind: 'action' },
      { id: 'topping:lettuce', toppingId: 'lettuce', label: '生菜', kind: 'topping' },
      { id: 'bun_top', label: '顶面包', kind: 'action' },
      { id: 'serve', label: '出餐', kind: 'action' },
    ];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const rect = {
        id: sp.id,
        label: sp.label,
        toppingId: sp.toppingId || null,
        kind: sp.kind,
        x: innerLeft + trayPadX + i * (trayColW + trayBtnGapX),
        y: trayY + trayPadTop,
        w: trayColW,
        h: btnH,
      };
      trayButtons.push(rect);
      if (sp.kind === 'topping') toppingButtons.push(rect);
      else actionButtons.push(rect);
    }
  } else {
    // 正式多关卡：双排 8 格托盘（上排 4 配料，下排 底面包/顶面包/重做/出餐）
    const btnH = Math.max(MIN_HIT, Math.min(96, Math.floor(bh * 0.095)));
    const innerRowGap = 6;
    const trayPadTop = 10;
    const trayPadBottom = 6;
    const trayH = trayPadTop + btnH * 2 + innerRowGap + trayPadBottom;
    const trayY = box.bottom - padY - trayH;
    trayZoneRect = {
      id: 'zone_tray',
      x: innerLeft,
      y: trayY,
      w: uw,
      h: trayH,
    };
    const row1Y = trayY + trayPadTop;
    const row2Y = row1Y + btnH + innerRowGap;

    toppingButtons = TOPPING_IDS.map(function (id, idx) {
      return {
        id: 'topping:' + id,
        toppingId: id,
        kind: 'topping',
        x: innerLeft + trayPadX + idx * (trayColW + trayBtnGapX),
        y: row1Y,
        w: trayColW,
        h: btnH,
      };
    });
    const actionSpecs = [
      { id: 'bun_bottom', label: '底面包' },
      { id: 'bun_top', label: '顶面包' },
      { id: 'clear', label: '重做' },
      { id: 'serve', label: '出餐' },
    ];
    actionButtons = actionSpecs.map(function (spec, idx) {
      return {
        id: spec.id,
        label: spec.label,
        kind: 'action',
        x: innerLeft + trayPadX + idx * (trayColW + trayBtnGapX),
        y: row2Y,
        w: trayColW,
        h: btnH,
      };
    });
    for (let i = 0; i < toppingButtons.length; i++) trayButtons.push(toppingButtons[i]);
    for (let i = 0; i < actionButtons.length; i++) trayButtons.push(actionButtons[i]);
  }

  // 中间可用高度分配给区域 2（顾客区）与区域 3（灶台操作区）
  const midTop = statusBarRect.y + statusBarRect.h + zoneGap;
  const midBottom = trayZoneRect.y - zoneGap;
  const availMidH = Math.max(360, midBottom - midTop - zoneGap);

  // 区域 2：顾客区（左侧当前顾客面向下 + 右侧竖排订单卡）
  const custH = Math.max(185, Math.min(420, Math.floor(availMidH * 0.44)));
  const customerZoneRect = {
    id: 'zone_customer',
    x: innerLeft,
    y: midTop,
    w: uw,
    h: custH,
  };

  const custInnerPadX = bw >= 440 ? 12 : 8;
  const custInnerPadY = 10;
  const custInnerGap = bw >= 440 ? 12 : 8;
  const custInnerW = uw - custInnerPadX * 2 - custInnerGap;
  const custActorW = Math.floor(custInnerW * 0.46);
  const orderCardW = custInnerW - custActorW;
  const custInnerH = custH - custInnerPadY * 2;

  const customerRect = {
    id: 'customer',
    x: innerLeft + custInnerPadX,
    y: customerZoneRect.y + custInnerPadY,
    w: custActorW,
    h: custInnerH,
  };
  const orderCardRect = {
    id: 'order_card',
    x: customerRect.x + customerRect.w + custInnerGap,
    y: customerZoneRect.y + custInnerPadY,
    w: orderCardW,
    h: custInnerH,
  };

  // 区域 3：灶台操作区（顶部分步引导条 + 同横向带：煎锅 / 汉堡餐盘 / 主厨海绵宝宝）
  const stoveTop = customerZoneRect.y + customerZoneRect.h + zoneGap;
  const stoveH = Math.max(180, midBottom - stoveTop);
  const stoveZoneRect = {
    id: 'zone_stove',
    x: innerLeft,
    y: stoveTop,
    w: uw,
    h: stoveH,
  };

  const stovePadX = bw >= 440 ? 10 : 6;
  const stovePadY = 10;
  const bannerH = Math.max(34, Math.min(44, Math.floor(stoveH * 0.13)));
  const guideBannerRect = {
    id: 'guide_banner',
    x: innerLeft + stovePadX,
    y: stoveTop + stovePadY,
    w: uw - stovePadX * 2,
    h: bannerH,
  };

  const deckTop = guideBannerRect.y + guideBannerRect.h + 10;
  const deckBottom = stoveZoneRect.y + stoveZoneRect.h - stovePadY;
  const deckH = Math.max(MIN_HIT, deckBottom - deckTop);
  const deckGap = bw >= 440 ? 10 : 6;
  const deckW = uw - stovePadX * 2;

  const grillW = Math.max(MIN_HIT, Math.floor((deckW - deckGap * 2) * 0.30));
  const plateW = Math.max(MIN_HIT, Math.floor((deckW - deckGap * 2) * 0.37));
  const chefW = Math.max(MIN_HIT, deckW - deckGap * 2 - grillW - plateW);

  const grillH = Math.max(MIN_HIT, Math.min(deckH, 340));
  const plateH = Math.max(MIN_HIT, Math.min(deckH, 350));
  const chefH = Math.max(MIN_HIT, Math.min(deckH, 350));

  const grillRect = {
    id: 'grill',
    x: innerLeft + stovePadX,
    y: deckTop + Math.floor((deckH - grillH) / 2),
    w: grillW,
    h: grillH,
  };
  const plateRect = {
    id: 'plate',
    x: grillRect.x + grillRect.w + deckGap,
    y: deckTop + Math.floor((deckH - plateH) / 2),
    w: plateW,
    h: plateH,
  };
  // 主厨海绵宝宝位于灶台后侧（与煎锅/餐盘同横向带，靠下微贴厨师站位线，面向柜台/顾客）
  const chefRect = {
    id: CHEF_ACTOR_INFO.id,
    x: plateRect.x + plateRect.w + deckGap,
    y: deckTop + Math.floor((deckH - chefH) / 2),
    w: chefW,
    h: chefH,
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

  // 所有可点热区均 ≥ 88×88、落在安全区内、互不重叠，且不与主厨/顾客包围盒重叠
  const hitboxes = [grillRect].concat(trayButtons);

  return {
    phase: 'playing',
    isTutorial: isTutorial,
    designWidth: DESIGN_W,
    designHeight: DESIGN_H,
    box: box,
    cx: cx,
    zones: zones,
    // 兼容旧字段名同时提供清晰的新字段
    hudRect: statusBarRect,
    statusBarRect: statusBarRect,
    customerZoneRect: customerZoneRect,
    customerRect: customerRect,
    orderRect: orderCardRect,
    orderCardRect: orderCardRect,
    stoveZoneRect: stoveZoneRect,
    stationRect: stoveZoneRect,
    bannerRect: guideBannerRect,
    guideBannerRect: guideBannerRect,
    grillRect: grillRect,
    plateRect: plateRect,
    chefRect: chefRect,
    trayZoneRect: trayZoneRect,
    trayButtons: trayButtons,
    toppingButtons: toppingButtons,
    actionButtons: actionButtons,
    actors: actors,
    hitboxes: hitboxes,
  };
}
