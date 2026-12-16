// 蟹黄堡餐厅 Web 版 — 9:16 竖屏连续场景布局与热区几何（780×1688 对应 390×844@2x）
// 四条视觉横带自上而下严格对应 detail-metrics.mjs 的比例带，同时保持一整张连续手绘透视插画：
//   Band 0 (0.00–0.11): 顶部木雕招牌 & HUD 状态条
//   Band 1 (0.11–0.43): 出餐窗口带（左窗外海底顾客 + 中窗框挂单卡 + 右窗旁收银机 + 窗口递餐木台）
//   Band 2 (0.43–0.80): 中部后厨工作带（后厨木墙+油烟机+海绵宝宝主厨站立于组装台后 + 从左到右单向产线：烤肉饼架 < 煎蛋面包铁板 < 组装操作台 < 酱汁小台）
//   Band 3 (0.80–1.00): 底部备料台带（2×4 拇指热区：上排 底面包/生菜/芝士/番茄；下排 饮料机/顶面包/清理/成品托盘出餐）
// 所有交互热区均 ≥ 88×88（实际 156×136 以上），互不重叠，主厨与顾客包围盒完整可见且不被面板遮挡。

export const DESIGN_W = 780;
export const DESIGN_H = 1688;
export const MIN_HIT = 88;

export function hitRect(p, r) {
  if (!p || !r) return false;
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function computeLayout() {
  const W = DESIGN_W;
  const H = DESIGN_H;

  // 四主带 y 区间（严格对齐 detail-metrics.mjs 比例带 0.00 / 0.11 / 0.43 / 0.80 / 1.00）
  const bands = {
    hud: { x: 0, y: 0, w: W, h: 186 }, // 0.000 - 0.110
    window: { x: 0, y: 186, w: W, h: 540 }, // 0.110 - 0.430
    work: { x: 0, y: 726, w: W, h: 624 }, // 0.430 - 0.800
    bottom: { x: 0, y: 1350, w: W, h: 338 }, // 0.800 - 1.000
  };

  // Band 0: 顶部 HUD 木雕胶囊（计时/模式、星级+金币、顾客进度）
  const hudY = 58;
  const hudH = 74;
  const hud = {
    timerPill: { x: 24, y: hudY, w: 196, h: hudH },
    coinPill: { x: 236, y: hudY, w: 308, h: hudH },
    queuePill: { x: 560, y: hudY, w: 196, h: hudH },
    guideBanner: { x: 44, y: 710, w: W - 88, h: 48 }, // 夹在窗台与后厨过渡木梁上的步骤提示条
  };

  // Band 1: 出餐窗口带（连续远景+窗框+递餐木台）
  const windowZone = {
    frame: { x: 26, y: 192, w: W - 52, h: 472 },
    // 顾客完整上半身站位（左侧窗口内，面向下）
    customerBox: { x: 34, y: 214, w: 282, h: 368 },
    // 订单卡挂在木窗框上（中偏右）
    orderCard: { x: 326, y: 206, w: 234, h: 396 },
    // 窗外递餐口热区（靠近左侧窗台）
    windowPass: { id: 'window', x: 52, y: 586, w: 248, h: 112 },
    // 窗口右侧收银机
    register: { id: 'register', x: 572, y: 422, w: 178, h: 254 },
  };

  // Band 2: 中部后厨工作带
  // 上半：海绵宝宝主厨站位（在组装操作台正后方，完整上半身+双臂+厨师帽+表情，与工作台形成自然前后遮挡）
  // 下半：从左到右单向产线 x 严格递增：grill < griddle < assembly < sauce
  const chefBox = { x: 248, y: 760, w: 286, h: 274 };

  const counterTopY = 1006;
  const counterH = 334;
  const stGap = 14;
  const stPadX = 24;
  // 4 个工位不等宽但都远大于 88×88，组装台最宽凸显主厨核心区
  const grillW = 160;
  const griddleW = 164;
  const assemblyW = 212;
  const sauceW = 154;
  // 24 + 160 + 14 + 164 + 14 + 212 + 14 + 154 + 24 = 780!
  const stY = 1044;
  const stH = 266;

  const grillX = stPadX;
  const griddleX = grillX + grillW + stGap;
  const assemblyX = griddleX + griddleW + stGap;
  const sauceX = assemblyX + assemblyW + stGap;

  const stations = {
    counter: { x: 0, y: counterTopY, w: W, h: counterH },
    grill: { id: 'patty', station: 'grill', label: '烤肉饼架', x: grillX, y: stY, w: grillW, h: stH },
    griddle: { id: 'griddle', station: 'griddle', label: '煎蛋铁板', x: griddleX, y: stY, w: griddleW, h: stH },
    assembly: { id: 'assembly', station: 'assembly', label: '组装台', x: assemblyX, y: stY, w: assemblyW, h: stH },
    sauce: { id: 'sauce', station: 'sauce', label: '酱汁小台', x: sauceX, y: stY, w: sauceW, h: stH },
  };

  // Band 3: 底部备料台带（2 行 × 4 列，所有热区 168×142，远超 88×88 且互不重叠）
  const trayPadX = 26;
  const trayGapX = 18;
  const trayGapY = 16;
  const cellW = Math.floor((W - trayPadX * 2 - trayGapX * 3) / 4); // (780-52-54)/4 = 168
  const cellH = 142;
  const row1Y = 1368;
  const row2Y = row1Y + cellH + trayGapY; // 1526 -> bottom 1668 (within 1688)

  function makeCell(col, row, id, label, kind) {
    return {
      id,
      label,
      kind,
      x: trayPadX + col * (cellW + trayGapX),
      y: row === 0 ? row1Y : row2Y,
      w: cellW,
      h: cellH,
    };
  }

  const trayCells = [
    // Row 0: 4 种独立配料碗/木盘
    makeCell(0, 0, 'bun_bottom', '底面包', 'ingredient'),
    makeCell(1, 0, 'lettuce', '生菜', 'ingredient'),
    makeCell(2, 0, 'cheese', '芝士', 'ingredient'),
    makeCell(3, 0, 'tomato', '番茄片', 'ingredient'),
    // Row 1: 可乐/雪碧饮料机（靠左窗口侧）、顶面包、清理垃圾桶、成品托盘出餐
    makeCell(0, 1, 'drink', '可乐/雪碧', 'drink'),
    makeCell(1, 1, 'bun_top', '顶面包', 'ingredient'),
    makeCell(2, 1, 'clear', '清理', 'clear'),
    makeCell(3, 1, 'serve', '成品托盘', 'serve'),
  ];

  // 通关弹层按钮（仅在 level_clear / all_clear 显示）
  const overlay = {
    card: { x: 84, y: 490, w: W - 168, h: 520 },
    nextBtn: { id: 'next_level', x: 124, y: 868, w: 254, h: 100 },
    restartBtn: { id: 'restart_game', x: 402, y: 868, w: 254, h: 100 },
  };

  // 所有活跃玩法期可点击热区集合（用于点击命中与单元测试）
  const hitboxes = [
    windowZone.windowPass,
    windowZone.register,
    stations.grill,
    stations.griddle,
    stations.assembly,
    stations.sauce,
    ...trayCells,
  ];

  // 归一化角色框（供 scripts/detail-metrics.mjs 专项检测）
  const normalizedCharBoxes = {
    chef: {
      x: chefBox.x / W,
      y: chefBox.y / H,
      w: chefBox.w / W,
      h: chefBox.h / H,
    },
    cust: {
      x: windowZone.customerBox.x / W,
      y: windowZone.customerBox.y / H,
      w: windowZone.customerBox.w / W,
      h: windowZone.customerBox.h / H,
    },
  };

  return {
    width: W,
    height: H,
    bands,
    hud,
    windowZone,
    chefBox,
    stations,
    trayCells,
    overlay,
    hitboxes,
    normalizedCharBoxes,
  };
}
