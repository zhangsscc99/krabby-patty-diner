// 蟹黄堡餐厅 — 共享布局与热区几何计算模块（纯计算，零 DOM/Canvas 依赖）
// 绘制与命中共用同一套设计坐标（720×1560），保证所有可点热区 ≥ 88×88、落在安全区内且互不重叠。

import { TOPPING_IDS, UPGRADES } from './krabby-core.js';

export const MIN_HIT = 88;

export function hitRect(p, r) {
  if (!p || !r) return false;
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function rectsOverlap(a, b) {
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

  const headerH = Math.max(96, Math.min(148, Math.floor(bh * 0.16)));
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

// 详情页经营主玩法布局：按当前 phase 返回对应可见布局与可点热区列表
export function computeDetailLayout(box, phase) {
  const currentPhase = phase || 'playing';
  const bw = box.right - box.left;
  const bh = box.bottom - box.top;
  const cx = (box.left + box.right) / 2;
  const padX = bw >= 440 ? 10 : 4;
  const padY = Math.max(6, Math.min(12, Math.floor(bh * 0.012)));
  const uw = Math.max(MIN_HIT, bw - padX * 2);
  const innerLeft = box.left + padX;
  const gapX = bw >= 440 ? 10 : 6;
  const rowGap = Math.max(8, Math.min(14, Math.floor(bh * 0.013)));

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

    const upgH = Math.max(MIN_HIT, Math.min(122, Math.floor(bh * 0.125)));
    const upgRow2Y = footerY - rowGap * 1.4 - upgH;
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

    const shopTitleH = 38;
    const shopTitleRect = {
      x: innerLeft,
      y: upgRow1Y - shopTitleH - 6,
      w: uw,
      h: shopTitleH,
    };

    const summaryY = box.top + padY;
    const summaryH = Math.max(120, shopTitleRect.y - rowGap - summaryY);
    const summaryRect = { x: innerLeft, y: summaryY, w: uw, h: summaryH };

    const hitboxes = upgradeButtons.concat([nextBtn, restartBtn]);
    return {
      phase: currentPhase,
      box: box,
      cx: cx,
      summaryRect: summaryRect,
      shopTitleRect: shopTitleRect,
      upgradeButtons: upgradeButtons,
      nextBtn: nextBtn,
      restartBtn: restartBtn,
      hitboxes: hitboxes,
    };
  }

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
    const summaryY = box.top + padY + 24;
    const summaryH = Math.max(180, footerY - rowGap * 2 - summaryY);
    const summaryRect = { x: innerLeft, y: summaryY, w: uw, h: summaryH };

    return {
      phase: currentPhase,
      box: box,
      cx: cx,
      summaryRect: summaryRect,
      retryBtn: retryBtn,
      restartBtn: restartBtn,
      hitboxes: [retryBtn, restartBtn],
    };
  }

  // playing 态主操作台布局
  const btnRowH = Math.max(MIN_HIT, Math.min(102, Math.floor(bh * 0.104)));
  const colW = (uw - gapX * 3) / 4;

  const row2Y = box.bottom - padY - btnRowH;
  const row1Y = row2Y - rowGap - btnRowH;

  // 第一排（4 个配料按钮：生菜 / 芝士 / 番茄 / 秘制酱）
  const toppingButtons = TOPPING_IDS.map(function (id, idx) {
    return {
      id: 'topping:' + id,
      toppingId: id,
      x: innerLeft + idx * (colW + gapX),
      y: row1Y,
      w: colW,
      h: btnRowH,
    };
  });

  // 第二排（4 个核心操作按钮：底面包 / 顶面包 / 重做 / 出餐）
  const actionSpecs = [
    { id: 'bun_bottom', label: '底面包' },
    { id: 'bun_top', label: '顶面包' },
    { id: 'clear', label: '重做' },
    { id: 'serve', label: '出餐' },
  ];
  const actionButtons = actionSpecs.map(function (spec, idx) {
    return {
      id: spec.id,
      label: spec.label,
      x: innerLeft + idx * (colW + gapX),
      y: row2Y,
      w: colW,
      h: btnRowH,
    };
  });

  const hudH = Math.max(54, Math.min(72, Math.floor(bh * 0.072)));
  const hudRect = { x: innerLeft, y: box.top + padY, w: uw, h: hudH };

  const midTop = hudRect.y + hudRect.h + rowGap;
  const midBottom = row1Y - rowGap;
  const midH = Math.max(260, midBottom - midTop);

  const orderH = Math.max(122, Math.min(196, Math.floor(midH * 0.34)));
  const orderRect = { x: innerLeft, y: midTop, w: uw, h: orderH };

  const bannerH = Math.max(36, Math.min(50, Math.floor(midH * 0.09)));
  const bannerRect = { x: innerLeft, y: orderRect.y + orderRect.h + rowGap, w: uw, h: bannerH };

  const stationTop = bannerRect.y + bannerRect.h + rowGap;
  const stationH = Math.max(MIN_HIT, midBottom - stationTop);
  const stationRect = { x: innerLeft, y: stationTop, w: uw, h: stationH };

  // 制作台左半：煎锅热区（≥ 88×88）；右半：汉堡装盘展示区
  const grillW = Math.max(MIN_HIT, Math.floor((uw - gapX) * 0.45));
  const grillH = Math.max(MIN_HIT, Math.min(stationH, 210));
  const grillRect = {
    id: 'grill',
    x: innerLeft,
    y: stationTop + Math.floor((stationH - grillH) / 2),
    w: grillW,
    h: grillH,
  };
  const plateRect = {
    x: grillRect.x + grillRect.w + gapX,
    y: stationTop,
    w: uw - grillRect.w - gapX,
    h: stationH,
  };

  const hitboxes = [grillRect].concat(toppingButtons, actionButtons);

  return {
    phase: 'playing',
    box: box,
    cx: cx,
    hudRect: hudRect,
    orderRect: orderRect,
    bannerRect: bannerRect,
    stationRect: stationRect,
    grillRect: grillRect,
    plateRect: plateRect,
    toppingButtons: toppingButtons,
    actionButtons: actionButtons,
    hitboxes: hitboxes,
  };
}
