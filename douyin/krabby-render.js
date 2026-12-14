// 蟹黄堡餐厅 — 共享 2D 平涂手绘渲染模块（Feed 与详情页共用，严禁使用 ctx.clip()，零图片资源）
// 视觉风格对齐 docs/refs/ui-ref.jpg：平涂手绘色块 + 深棕描边 + 暖焦糖木纹柜台 + 奶油白竖排订单卡。

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 3;
    ctx.stroke();
  }
}

export function drawText(ctx, font, str, x, y, size, color, align, maxWidth) {
  ctx.fillStyle = color || '#ffffff';
  ctx.font = 'bold ' + Math.round(size) + 'px ' + font;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  if (maxWidth && maxWidth > 0) {
    ctx.fillText(str, x, y, maxWidth);
  } else {
    ctx.fillText(str, x, y);
  }
}

// 暖木色平涂面板（仿 ui-ref.jpg 木台/木框质感，零渐变、零 clip）
export function drawWoodPanel(ctx, x, y, w, h, r, variant) {
  const isDark = variant === 'tray';
  const isBar = variant === 'bar';
  const base = isDark ? '#5c2f15' : isBar ? '#9e5828' : '#c97d3d';
  const inner = isDark ? '#4a240e' : isBar ? '#82441c' : '#dda059';
  const hi = isDark ? '#7a421e' : isBar ? '#bf7238' : '#efc07d';
  const seam = isDark ? 'rgba(32, 14, 4, 0.35)' : 'rgba(92, 46, 16, 0.22)';
  const outline = '#42200a';

  fillRoundRect(ctx, x, y, w, h, r, base, outline, 3.5);
  fillRoundRect(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(4, r - 4), inner);

  // 顶部受光木沿
  fillRoundRect(ctx, x + 8, y + 5, w - 16, Math.max(5, Math.min(9, h * 0.06)), 4, hi);

  // 轻木板拼接线
  ctx.fillStyle = seam;
  if (!isBar && h >= 90) {
    const lines = isDark ? 2 : 3;
    for (let i = 1; i <= lines; i++) {
      const ly = y + Math.floor((h * i) / (lines + 1));
      ctx.fillRect(x + 10, ly, w - 20, 2);
    }
  }
}

// 海底蟹黄堡木屋背景（全屏色带 + 柔和光柱 + 气泡 + 暖木底边，零 createLinearGradient）
export function drawOceanBackground(ctx, cw, ch, variant) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const isDetail = variant === 'detail';
  const bands = isDetail
    ? ['#116885', '#177e9e', '#1f95b5', '#27a9c7', '#1c7c99']
    : ['#0e6482', '#157c9e', '#1e95b5', '#28aec9', '#197996'];
  const count = bands.length;
  for (let i = 0; i < count; i++) {
    const y0 = Math.floor((ch * i) / count);
    const y1 = i === count - 1 ? ch : Math.floor((ch * (i + 1)) / count);
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, y0, cw, y1 - y0);
  }

  // 柔和海底斜/竖光柱
  ctx.fillStyle = 'rgba(255, 250, 220, 0.06)';
  ctx.fillRect(cw * 0.1, 0, cw * 0.14, ch * 0.7);
  ctx.fillRect(cw * 0.62, 0, cw * 0.16, ch * 0.62);

  // 轻盈气泡装饰
  const bubbles = [
    [0.12, 0.12, 0.022],
    [0.25, 0.24, 0.013],
    [0.84, 0.14, 0.025],
    [0.9, 0.32, 0.014],
    [0.1, 0.56, 0.016],
    [0.88, 0.6, 0.02],
    [0.16, 0.84, 0.014],
  ];
  for (let i = 0; i < bubbles.length; i++) {
    const bx = cw * bubbles[i][0];
    const by = ch * bubbles[i][1];
    const br = Math.max(4, Math.min(cw, ch) * bubbles[i][2]);
    ctx.fillStyle = 'rgba(215, 248, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.28)';
    ctx.lineWidth = Math.max(1.5, br * 0.12);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // 底部暖木屋基座色带（呼应 ui-ref.jpg 暖木餐台氛围）
  const woodY = Math.floor(ch * 0.86);
  ctx.fillStyle = '#5c2f15';
  ctx.fillRect(0, woodY, cw, ch - woodY);
  ctx.fillStyle = '#9c5a2c';
  ctx.fillRect(0, woodY, cw, Math.max(5, Math.floor(ch * 0.008)));
}

// 顶部状态条图标：小闹钟（呼应 ui-ref.jpg 左上角倒计时图标）
export function drawClockIcon(ctx, cx, cy, r) {
  const outline = '#42200a';
  // 两只小铃铛耳
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - r * 0.62, cy - r * 0.65, r * 0.3, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.62, cy - r * 0.65, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 表壳
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 白色表盘
  ctx.fillStyle = '#fffdf4';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
  ctx.fill();

  // 指针
  ctx.strokeStyle = '#5c2f15';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - r * 0.42);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.34, cy + r * 0.1);
  ctx.stroke();
}

// 顶部状态条图标：点赞大拇指（呼应 ui-ref.jpg 中间满意度图标）
export function drawThumbIcon(ctx, cx, cy, r) {
  const outline = '#1b4332';
  // 绿底徽章
  ctx.fillStyle = '#40c057';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 白色竖大拇指简笔
  ctx.fillStyle = '#ffffff';
  fillRoundRect(ctx, cx - r * 0.44, cy - r * 0.08, r * 0.26, r * 0.52, 3, '#dcfce7');
  fillRoundRect(ctx, cx - r * 0.14, cy - r * 0.12, r * 0.56, r * 0.56, 4, '#ffffff');
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy - r * 0.1);
  ctx.lineTo(cx + r * 0.02, cy - r * 0.54);
  ctx.lineTo(cx + r * 0.24, cy - r * 0.48);
  ctx.lineTo(cx + r * 0.18, cy - r * 0.1);
  ctx.closePath();
  ctx.fill();
}

// 五角星（满意度/通关星级）
export function drawStarIcon(ctx, cx, cy, r, filled) {
  ctx.fillStyle = filled ? '#ffd43b' : '#633417';
  ctx.strokeStyle = filled ? '#a16207' : '#3d1e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.48;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// 2D 平涂手绘汉堡叠层（支持任意配料组合，居中自底向上叠放）
export function drawBurgerStack(ctx, cx, baseY, width, layers, popScale) {
  const s = popScale || 1;
  const w = width * s;
  const outline = '#4a2511';
  const strokeW = Math.max(2.5, w * 0.024);

  // 餐盘椭圆底座（木托板 + 白瓷盘）
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + w * 0.07, w * 0.62, w * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = strokeW;
  ctx.stroke();
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + w * 0.03, w * 0.5, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!layers || layers.length === 0) return;

  let curY = baseY;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (layer === 'bun_bottom') {
      const h = w * 0.2;
      fillRoundRect(ctx, cx - w * 0.48, curY - h, w * 0.96, h, h * 0.45, '#e8a246', outline, strokeW);
      fillRoundRect(ctx, cx - w * 0.38, curY - h + h * 0.18, w * 0.76, h * 0.25, h * 0.12, '#f5c06b');
      curY -= h * 0.86;
    } else if (layer === 'patty') {
      const h = w * 0.21;
      fillRoundRect(ctx, cx - w * 0.51, curY - h, w * 1.02, h, h * 0.46, '#7a3b1e', outline, strokeW);
      fillRoundRect(ctx, cx - w * 0.4, curY - h * 0.82, w * 0.8, h * 0.22, h * 0.11, '#9c522d');
      ctx.fillStyle = '#4f220e';
      ctx.fillRect(cx - w * 0.28, curY - h * 0.45, w * 0.14, h * 0.12);
      ctx.fillRect(cx - w * 0.05, curY - h * 0.45, w * 0.14, h * 0.12);
      ctx.fillRect(cx + w * 0.18, curY - h * 0.45, w * 0.12, h * 0.12);
      curY -= h * 0.84;
    } else if (layer === 'lettuce') {
      const h = w * 0.14;
      ctx.fillStyle = '#4cc95b';
      ctx.strokeStyle = '#1f6e2d';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      const left = cx - w * 0.54;
      const right = cx + w * 0.54;
      const segs = 6;
      const segW = (right - left) / segs;
      ctx.moveTo(left, curY - h * 0.3);
      for (let k = 0; k < segs; k++) {
        const sx = left + k * segW;
        ctx.quadraticCurveTo(sx + segW * 0.5, curY - h * 1.35, sx + segW, curY - h * 0.35);
      }
      ctx.lineTo(right, curY + h * 0.12);
      ctx.lineTo(left, curY + h * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      curY -= h * 0.78;
    } else if (layer === 'cheese') {
      const h = w * 0.12;
      fillRoundRect(ctx, cx - w * 0.52, curY - h, w * 1.04, h, h * 0.3, '#ffd43b', '#b57b07', strokeW);
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#b57b07';
      ctx.lineWidth = strokeW * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.22, curY - h * 0.1);
      ctx.lineTo(cx - w * 0.05, curY + h * 1.15);
      ctx.lineTo(cx + w * 0.14, curY - h * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      curY -= h * 0.76;
    } else if (layer === 'tomato') {
      const h = w * 0.13;
      fillRoundRect(ctx, cx - w * 0.45, curY - h, w * 0.9, h, h * 0.4, '#ef4444', '#8f1d1d', strokeW);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(cx - w * 0.28, curY - h * 0.65, w * 0.16, h * 0.22);
      ctx.fillRect(cx + w * 0.1, curY - h * 0.65, w * 0.16, h * 0.22);
      curY -= h * 0.82;
    } else if (layer === 'sauce') {
      const h = w * 0.11;
      fillRoundRect(ctx, cx - w * 0.44, curY - h, w * 0.88, h, h * 0.48, '#ff7b47', '#a83c12', strokeW);
      ctx.fillStyle = '#ffd0b8';
      ctx.beginPath();
      ctx.arc(cx - w * 0.2, curY - h * 0.5, h * 0.2, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.12, curY - h * 0.5, h * 0.2, 0, Math.PI * 2);
      ctx.fill();
      curY -= h * 0.75;
    } else if (layer === 'bun_top') {
      const h = w * 0.35;
      ctx.fillStyle = '#f2ab49';
      ctx.strokeStyle = outline;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.49, curY);
      ctx.quadraticCurveTo(cx - w * 0.49, curY - h * 1.15, cx, curY - h * 1.15);
      ctx.quadraticCurveTo(cx + w * 0.49, curY - h * 1.15, cx + w * 0.49, curY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fac978';
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.14, curY - h * 0.72, w * 0.18, h * 0.18, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9db';
      const seeds = [
        [-0.22, -0.58],
        [-0.04, -0.82],
        [0.16, -0.68],
        [-0.1, -0.36],
        [0.12, -0.38],
        [0.28, -0.42],
      ];
      for (let sIdx = 0; sIdx < seeds.length; sIdx++) {
        ctx.beginPath();
        ctx.ellipse(
          cx + w * seeds[sIdx][0],
          curY + h * seeds[sIdx][1],
          w * 0.036,
          w * 0.019,
          sIdx % 2 === 0 ? -0.35 : 0.35,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      curY -= h;
    }
  }
}

// ==================== 主厨海绵宝宝（程序化矢量平涂手绘，灶台侧常驻可见） ====================
// 站在灶台后侧、3/4 朝上微侧向煎锅与顾客（facing: 'up'），手握蟹黄堡锅铲，带呼吸与翻铲动效。
export function drawChefSpongeBob(ctx, rect, animTime, mood, font) {
  const t = animTime || 0;
  const currentMood = mood || 'idle';
  const outline = '#3b2010';
  const pad = 6;
  const innerW = Math.max(60, rect.w - pad * 2);
  const innerH = Math.max(80, rect.h - pad * 2);

  // 轻柔呼吸/庆祝弹跳（严格约束在 rect 内不越界）
  const hop =
    currentMood === 'happy'
      ? -Math.abs(Math.sin(t * 9)) * Math.min(7, innerH * 0.035)
      : Math.sin(t * 3.6) * Math.min(2.5, innerH * 0.012);

  // 主体尺寸按 rect 自适应，垂直居中于包围盒并严格约束手臂与锅铲不溢出 rect 边界
  const labelH = font ? Math.min(26, Math.max(20, rect.h * 0.1)) : 0;
  const charAvailH = Math.max(76, innerH - labelH - 6);
  const unit = Math.min(innerW * 0.64, charAvailH * 0.56);
  const bodyW = unit * 1.02;
  const bodyH = unit * 0.88;
  const cx = rect.x + rect.w * 0.54;
  const pantsH = unit * 0.22;
  const shirtH = unit * 0.14;
  const totalCharH = unit * 0.34 + bodyH + shirtH + pantsH;
  const topY = rect.y + pad + Math.max(2, (charAvailH - totalCharH) * 0.52) + hop;

  const bodyX = cx - bodyW / 2;
  const bodyY = topY + unit * 0.32;
  const lw = Math.max(2.5, unit * 0.032);

  // 厨师站位微弱地面阴影
  ctx.fillStyle = 'rgba(59, 32, 16, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, bodyY + bodyH + shirtH + pantsH + 2, bodyW * 0.52, unit * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 左手 + 蟹黄堡银蓝锅铲（紧贴身侧向上举起，严格保持在 rect 包围盒内）
  const flipAngle =
    currentMood === 'cooking'
      ? -0.14 + Math.sin(t * 11) * 0.14
      : currentMood === 'happy'
      ? -0.26 + Math.sin(t * 8) * 0.12
      : -0.08 + Math.sin(t * 3.6) * 0.06;
  ctx.save();
  ctx.translate(bodyX + bodyW * 0.05, bodyY + bodyH * 0.58);
  ctx.rotate(flipAngle);
  // 白袖口
  fillRoundRect(ctx, -unit * 0.14, -unit * 0.07, unit * 0.16, unit * 0.14, 5, '#ffffff', outline, lw * 0.85);
  // 黄色手臂
  fillRoundRect(ctx, -unit * 0.24, -unit * 0.05, unit * 0.15, unit * 0.09, 4, '#ffe047', outline, lw * 0.8);
  // 锅铲柄（向上举起，朝向柜台）
  fillRoundRect(ctx, -unit * 0.24, -unit * 0.54, unit * 0.08, unit * 0.52, 4, '#cbd5e1', outline, lw * 0.8);
  // 锅铲扁铲头（带两条镂空缝）
  fillRoundRect(ctx, -unit * 0.33, -unit * 0.78, unit * 0.27, unit * 0.26, 6, '#e2e8f0', outline, lw * 0.85);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-unit * 0.26, -unit * 0.71, unit * 0.035, unit * 0.13);
  ctx.fillRect(-unit * 0.17, -unit * 0.71, unit * 0.035, unit * 0.13);
  ctx.restore();

  // 右手（扶在腰侧/挥手，约束在 rect 内）
  const rightWave = currentMood === 'happy' ? -0.35 : 0.18;
  ctx.save();
  ctx.translate(bodyX + bodyW * 0.94, bodyY + bodyH * 0.62);
  ctx.rotate(rightWave);
  fillRoundRect(ctx, -unit * 0.02, -unit * 0.06, unit * 0.13, unit * 0.13, 5, '#ffffff', outline, lw * 0.85);
  fillRoundRect(ctx, unit * 0.07, -unit * 0.04, unit * 0.12, unit * 0.08, 4, '#ffe047', outline, lw * 0.8);
  ctx.restore();

  // 蟹堡王白色船员主厨帽（位于头顶正上方）
  const hatW = bodyW * 0.64;
  const hatH = unit * 0.34;
  const hatX = cx - hatW / 2;
  const hatY = bodyY - hatH * 0.82;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(hatX + hatW * 0.08, hatY + hatH);
  ctx.lineTo(hatX, hatY + hatH * 0.28);
  ctx.quadraticCurveTo(cx, hatY - hatH * 0.12, hatX + hatW, hatY + hatH * 0.28);
  ctx.lineTo(hatX + hatW * 0.92, hatY + hatH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 帽檐蓝条与小船锚标志
  fillRoundRect(ctx, hatX + hatW * 0.06, hatY + hatH * 0.72, hatW * 0.88, hatH * 0.26, 4, '#e0f2fe', outline, lw * 0.7);
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(cx, hatY + hatH * 0.44, hatH * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - hatW * 0.11, hatY + hatH * 0.41, hatW * 0.22, hatH * 0.07);

  // 标志性黄色波浪方块海绵躯干
  ctx.fillStyle = '#ffe047';
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  const bx0 = bodyX;
  const bx1 = bodyX + bodyW;
  const by0 = bodyY;
  const by1 = bodyY + bodyH;
  ctx.moveTo(bx0 + 6, by0);
  // 顶边波浪
  ctx.quadraticCurveTo(bx0 + bodyW * 0.25, by0 - 6, cx, by0);
  ctx.quadraticCurveTo(bx0 + bodyW * 0.75, by0 - 6, bx1 - 6, by0);
  // 右边波浪
  ctx.quadraticCurveTo(bx1 + 6, by0 + bodyH * 0.28, bx1, by0 + bodyH * 0.52);
  ctx.quadraticCurveTo(bx1 + 5, by0 + bodyH * 0.78, bx1 - 4, by1);
  // 底边
  ctx.lineTo(bx0 + 4, by1);
  // 左边波浪
  ctx.quadraticCurveTo(bx0 - 5, by0 + bodyH * 0.78, bx0, by0 + bodyH * 0.52);
  ctx.quadraticCurveTo(bx0 - 6, by0 + bodyH * 0.28, bx0 + 6, by0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 右侧轻暖黄明暗立面
  fillRoundRect(ctx, bx1 - bodyW * 0.13, by0 + 6, bodyW * 0.1, bodyH - 12, 4, '#f2c12e');

  // 海绵气孔（橄榄金椭圆）
  ctx.fillStyle = '#cfa319';
  const pores = [
    [0.14, 0.16, 0.075, 0.095],
    [0.84, 0.18, 0.065, 0.085],
    [0.13, 0.74, 0.06, 0.075],
    [0.86, 0.68, 0.07, 0.09],
    [0.2, 0.88, 0.045, 0.055],
  ];
  for (let i = 0; i < pores.length; i++) {
    ctx.beginPath();
    ctx.ellipse(
      bx0 + bodyW * pores[i][0],
      by0 + bodyH * pores[i][1],
      bodyW * pores[i][2],
      bodyH * pores[i][3],
      0.2,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // 大蓝眼睛（瞳孔微微向上偏，注视上方柜台/顾客）
  const eyeY = by0 + bodyH * 0.37;
  const eyeOffset = bodyW * 0.185;
  const eyeR = bodyW * 0.165;
  for (let side = -1; side <= 1; side += 2) {
    const ex = cx + side * eyeOffset;
    // 3 根睫毛
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.8, lw * 0.65);
    for (let lash = -1; lash <= 1; lash++) {
      const ang = -Math.PI / 2 + lash * 0.38;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * eyeR * 0.95, eyeY + Math.sin(ang) * eyeR * 0.95);
      ctx.lineTo(ex + Math.cos(ang) * eyeR * 1.4, eyeY + Math.sin(ang) * eyeR * 1.4);
      ctx.stroke();
    }
    // 眼白
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.8, lw * 0.7);
    ctx.stroke();
    // 亮天蓝虹膜（微微朝上左看顾客/灶台）
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(ex - eyeR * 0.08, eyeY - eyeR * 0.14, eyeR * 0.54, 0, Math.PI * 2);
    ctx.fill();
    // 黑瞳孔 + 高光点
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex - eyeR * 0.08, eyeY - eyeR * 0.16, eyeR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - eyeR * 0.2, eyeY - eyeR * 0.28, eyeR * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  // 俏皮小圆鼻子
  ctx.fillStyle = '#ffe047';
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, lw * 0.7);
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + eyeR * 0.72, bodyW * 0.075, bodyH * 0.055, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 粉嫩腮红
  ctx.fillStyle = 'rgba(255, 118, 138, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - bodyW * 0.28, by0 + bodyH * 0.59, bodyW * 0.09, bodyH * 0.055, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + bodyW * 0.28, by0 + bodyH * 0.59, bodyW * 0.09, bodyH * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  // 招牌露齿大笑 + 两颗白门牙
  const mouthY = by0 + bodyH * 0.64;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(2, lw * 0.75);
  ctx.beginPath();
  ctx.arc(cx, mouthY - bodyH * 0.05, bodyW * 0.23, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  // 两颗招牌门牙
  const toothW = bodyW * 0.085;
  const toothH = bodyH * 0.1;
  fillRoundRect(ctx, cx - toothW - 1.5, mouthY + bodyH * 0.12, toothW, toothH, 2, '#ffffff', outline, 1.5);
  fillRoundRect(ctx, cx + 1.5, mouthY + bodyH * 0.12, toothW, toothH, 2, '#ffffff', outline, 1.5);

  // 白衬衫 + 红领带 + 棕方块裤
  const shirtY = by1 - 2;
  fillRoundRect(ctx, bx0 + 3, shirtY, bodyW - 6, shirtH + 2, 3, '#ffffff', outline, lw * 0.85);
  // 衬衫小翻领
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(cx - bodyW * 0.22, shirtY);
  ctx.lineTo(cx - bodyW * 0.06, shirtY + shirtH * 0.85);
  ctx.lineTo(cx, shirtY);
  ctx.lineTo(cx + bodyW * 0.06, shirtY + shirtH * 0.85);
  ctx.lineTo(cx + bodyW * 0.22, shirtY);
  ctx.closePath();
  ctx.fill();

  const pantsY = shirtY + shirtH;
  fillRoundRect(ctx, bx0 + 3, pantsY, bodyW - 6, pantsH, 4, '#8c5228', outline, lw * 0.85);
  // 黑色皮带虚段
  ctx.fillStyle = '#1e293b';
  const beltY = pantsY + pantsH * 0.22;
  const beltSeg = (bodyW - 20) / 4;
  for (let b = 0; b < 4; b++) {
    ctx.fillRect(bx0 + 10 + b * beltSeg, beltY, beltSeg * 0.62, Math.max(3, pantsH * 0.2));
  }

  // 鲜红领带（跨衬衫延伸到裤腰）
  ctx.fillStyle = '#e63946';
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.5, lw * 0.6);
  ctx.beginPath();
  ctx.moveTo(cx, shirtY + 2);
  ctx.lineTo(cx + bodyW * 0.08, shirtY + shirtH * 0.82);
  ctx.lineTo(cx, pantsY + pantsH * 0.65);
  ctx.lineTo(cx - bodyW * 0.08, shirtY + shirtH * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 主厨名牌底标（在 rect 底端内部，清晰标明海绵宝宝主厨）
  if (font && labelH > 0) {
    const tagW = Math.min(rect.w - 8, 126);
    const tagX = rect.x + (rect.w - tagW) / 2;
    const tagY = rect.y + rect.h - pad - labelH;
    fillRoundRect(ctx, tagX, tagY, tagW, labelH, labelH / 2, '#fef08a', '#92400e', 2);
    drawText(ctx, font, '海绵宝宝主厨', tagX + tagW / 2, tagY + labelH / 2, Math.min(16, labelH * 0.66), '#78350f', 'center', tagW - 8);
  }
}

// ==================== 三位固定海底顾客（派大星 / 蟹老板 / 章鱼哥） ====================
// 站在柜台前、面向下（facing: 'down'）看着灶台与主厨。
export function drawCustomerAvatar(ctx, cx, cy, r, kind, moodRatio, animTime) {
  const ratio = typeof moodRatio === 'number' ? moodRatio : 1;
  const bob = Math.sin((animTime || 0) * 3.2) * Math.min(2.5, r * 0.045);
  const y = cy + bob;
  const stroke = '#3b2010';
  const lw = Math.max(2.4, r * 0.068);

  if (kind === 'patrick' || kind === 'starfish') {
    // ===== 派大星（粉色海星尖头 + 粗眉 + 绿紫花裤腰） =====
    // 底部绿短裤边（紧贴柜台上方）
    fillRoundRect(ctx, cx - r * 0.72, y + r * 0.56, r * 1.44, r * 0.36, 8, '#a3e635', stroke, lw);
    ctx.fillStyle = '#9333ea';
    ctx.beginPath();
    ctx.arc(cx - r * 0.34, y + r * 0.74, r * 0.1, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.32, y + r * 0.72, r * 0.11, 0, Math.PI * 2);
    ctx.fill();

    // 粉色胖海星身体+锥形头
    ctx.fillStyle = '#ff8da1';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx, y - r * 1.04);
    ctx.quadraticCurveTo(cx + r * 0.42, y - r * 0.56, cx + r * 0.62, y + r * 0.05);
    // 右胖手臂
    ctx.quadraticCurveTo(cx + r * 1.02, y + r * 0.2, cx + r * 0.88, y + r * 0.48);
    ctx.quadraticCurveTo(cx + r * 0.74, y + r * 0.62, cx + r * 0.66, y + r * 0.64);
    ctx.lineTo(cx - r * 0.66, y + r * 0.64);
    // 左胖手臂
    ctx.quadraticCurveTo(cx - r * 0.74, y + r * 0.62, cx - r * 0.88, y + r * 0.48);
    ctx.quadraticCurveTo(cx - r * 1.02, y + r * 0.2, cx - r * 0.62, y + r * 0.05);
    ctx.quadraticCurveTo(cx - r * 0.42, y - r * 0.56, cx, y - r * 1.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 柔和右侧粉红阴影
    ctx.fillStyle = '#f2708a';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.28, y - r * 0.12, r * 0.12, r * 0.36, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // 招牌粗黑波浪眉毛
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(3, r * 0.09);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.36, y - r * 0.38);
    ctx.lineTo(cx - r * 0.08, y - r * 0.32);
    ctx.moveTo(cx + r * 0.08, y - r * 0.32);
    ctx.lineTo(cx + r * 0.36, y - r * 0.38);
    ctx.stroke();

    // 椭圆大眼（瞳孔朝下看柜台）
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = lw * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.18, y - r * 0.14, r * 0.16, r * 0.21, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.18, y - r * 0.14, r * 0.16, r * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx - r * 0.17, y - r * 0.08, r * 0.075, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.17, y - r * 0.08, r * 0.075, 0, Math.PI * 2);
    ctx.fill();

    // 呆萌大嘴
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2.2, r * 0.065);
    ctx.beginPath();
    if (ratio > 0.35) {
      ctx.fillStyle = '#9d174d';
      ctx.arc(cx, y + r * 0.14, r * 0.22, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.arc(cx, y + r * 0.32, r * 0.18, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
    return;
  }

  if (kind === 'mr_krabs' || kind === 'crab') {
    // ===== 蟹老板（大红蟹身 + 双高耸眼柄 + 大钳子 + 浅蓝衬衫） =====
    // 浅蓝衬衫领
    fillRoundRect(ctx, cx - r * 0.68, y + r * 0.56, r * 1.36, r * 0.34, 8, '#93c5fd', stroke, lw);

    // 一对标志性红大钳子（抬在两侧）
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx - r * 0.86, y + r * 0.02, r * 0.3, 0.45, Math.PI * 1.82);
    ctx.lineTo(cx - r * 0.86, y + r * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + r * 0.86, y + r * 0.02, r * 0.3, -Math.PI * 0.82, Math.PI * 0.55);
    ctx.lineTo(cx + r * 0.86, y + r * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 两根高耸竖眼柄
    fillRoundRect(ctx, cx - r * 0.42, y - r * 1.02, r * 0.28, r * 0.72, r * 0.13, '#e63946', stroke, lw * 0.9);
    fillRoundRect(ctx, cx + r * 0.14, y - r * 1.02, r * 0.28, r * 0.72, r * 0.13, '#e63946', stroke, lw * 0.9);

    // 眼柄内白色竖眼（朝下看汉堡）
    fillRoundRect(ctx, cx - r * 0.37, y - r * 0.92, r * 0.18, r * 0.44, r * 0.08, '#fef9c3');
    fillRoundRect(ctx, cx + r * 0.19, y - r * 0.92, r * 0.18, r * 0.44, r * 0.08, '#fef9c3');
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - r * 0.28, y - r * 0.62, r * 0.065, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.28, y - r * 0.62, r * 0.065, 0, Math.PI * 2);
    ctx.fill();

    // 大红宽身体
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.ellipse(cx, y + r * 0.18, r * 0.74, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 招牌锯齿状红鼻子
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.12, y - r * 0.22);
    ctx.lineTo(cx, y - r * 0.44);
    ctx.lineTo(cx + r * 0.12, y - r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 宽阔露齿笑嘴
    if (ratio > 0.35) {
      fillRoundRect(ctx, cx - r * 0.42, y + r * 0.1, r * 0.84, r * 0.28, 10, '#ffffff', stroke, lw * 0.85);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.15, y + r * 0.1);
      ctx.lineTo(cx - r * 0.15, y + r * 0.38);
      ctx.moveTo(cx + r * 0.15, y + r * 0.1);
      ctx.lineTo(cx + r * 0.15, y + r * 0.38);
      ctx.stroke();
    } else {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, y + r * 0.42, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
    return;
  }

  // ===== 章鱼哥（青绿大圆脑门 + 半眯黄眼 + 标志性垂长梨形大鼻子 + 棕色衬衫） =====
  // 棕色小衬衫领
  fillRoundRect(ctx, cx - r * 0.58, y + r * 0.54, r * 1.16, r * 0.36, 8, '#b07d4f', stroke, lw);

  // 脖子
  fillRoundRect(ctx, cx - r * 0.2, y + r * 0.24, r * 0.4, r * 0.36, 6, '#7ec4b8', stroke, lw * 0.85);

  // 青绿色大圆额头与下颌
  ctx.fillStyle = '#7ec4b8';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cx, y - r * 0.32, r * 0.72, r * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  fillRoundRect(ctx, cx - r * 0.46, y - r * 0.04, r * 0.92, r * 0.46, 16, '#7ec4b8', stroke, lw);

  // 额头淡横纹
  ctx.strokeStyle = '#539489';
  ctx.lineWidth = Math.max(1.8, lw * 0.55);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.32, y - r * 0.58);
  ctx.lineTo(cx + r * 0.32, y - r * 0.58);
  ctx.stroke();

  // 半眯淡黄眼睛（经典厌世眼神，朝下看着柜台）
  const ey = y - r * 0.16;
  for (let side = -1; side <= 1; side += 2) {
    const ex = cx + side * r * 0.22;
    ctx.fillStyle = '#f4d35e';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw * 0.75;
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 0.17, r * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 红色/深棕竖瞳孔（朝下看）
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(ex - r * 0.045, ey - r * 0.02, r * 0.09, r * 0.14);
    // 半耷拉青绿上眼皮
    ctx.fillStyle = '#68b3a6';
    ctx.beginPath();
    ctx.ellipse(ex, ey - r * 0.11, r * 0.18, r * 0.1, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 平淡/微撇嘴巴
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(2, lw * 0.75);
  ctx.beginPath();
  if (ratio > 0.35) {
    ctx.moveTo(cx - r * 0.28, y + r * 0.28);
    ctx.quadraticCurveTo(cx, y + r * 0.34, cx + r * 0.28, y + r * 0.24);
  } else {
    ctx.moveTo(cx - r * 0.28, y + r * 0.32);
    ctx.quadraticCurveTo(cx, y + r * 0.18, cx + r * 0.28, y + r * 0.32);
  }
  ctx.stroke();

  // 标志性长垂梨形大鼻子（盖在嘴巴正中上方，极具辨识度）
  ctx.fillStyle = '#7ec4b8';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw * 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.11, y - r * 0.08);
  ctx.quadraticCurveTo(cx - r * 0.24, y + r * 0.26, cx, y + r * 0.34);
  ctx.quadraticCurveTo(cx + r * 0.24, y + r * 0.26, cx + r * 0.11, y - r * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// 绘制小配料图标（用于配料托盘与竖排订单卡）
export function drawIngredientGlyph(ctx, id, cx, cy, size) {
  const s = size;
  const outline = '#4a2511';
  if (id === 'bun_bottom') {
    fillRoundRect(ctx, cx - s * 0.55, cy - s * 0.14, s * 1.1, s * 0.4, s * 0.16, '#e8a246', outline, 2.5);
    fillRoundRect(ctx, cx - s * 0.38, cy - s * 0.06, s * 0.76, s * 0.12, s * 0.06, '#f6c873');
  } else if (id === 'bun_top') {
    ctx.fillStyle = '#f2ab49';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.55, cy + s * 0.24);
    ctx.quadraticCurveTo(cx - s * 0.55, cy - s * 0.46, cx, cy - s * 0.46);
    ctx.quadraticCurveTo(cx + s * 0.55, cy - s * 0.46, cx + s * 0.55, cy + s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(cx - s * 0.16, cy - s * 0.12, s * 0.055, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.14, cy - s * 0.14, s * 0.055, 0, Math.PI * 2);
    ctx.arc(cx, cy - s * 0.26, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'patty') {
    fillRoundRect(ctx, cx - s * 0.55, cy - s * 0.2, s * 1.1, s * 0.42, s * 0.18, '#7a3b1e', outline, 2.5);
    ctx.fillStyle = '#4f220e';
    ctx.fillRect(cx - s * 0.28, cy - s * 0.04, s * 0.18, s * 0.08);
    ctx.fillRect(cx + s * 0.08, cy - s * 0.04, s * 0.18, s * 0.08);
  } else if (id === 'lettuce') {
    ctx.fillStyle = '#4cc95b';
    ctx.strokeStyle = '#1f6e2d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx - s * 0.22, cy, s * 0.26, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.22, cy, s * 0.26, 0, Math.PI * 2);
    ctx.arc(cx, cy - s * 0.14, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'cheese') {
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#b57b07';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.5, cy + s * 0.2);
    ctx.lineTo(cx, cy - s * 0.34);
    ctx.lineTo(cx + s * 0.5, cy + s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'tomato') {
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#8f1d1d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(cx - s * 0.12, cy - s * 0.06, s * 0.07, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.12, cy + s * 0.06, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'sauce') {
    ctx.fillStyle = '#ff7b47';
    ctx.strokeStyle = '#a83c12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.38);
    ctx.quadraticCurveTo(cx + s * 0.4, cy + s * 0.06, cx, cy + s * 0.36);
    ctx.quadraticCurveTo(cx - s * 0.4, cy + s * 0.06, cx, cy - s * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// 教学高亮脉动金框（用于分步引导）
export function drawGuideGlow(ctx, r, phase) {
  const pulse = 0.5 + 0.5 * Math.sin(phase * 6.5);
  const pad = 3 + pulse * 4;
  ctx.save();
  roundRectPath(ctx, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, 18);
  ctx.strokeStyle = 'rgba(255, 224, 102, ' + (0.76 + pulse * 0.24).toFixed(2) + ')';
  ctx.lineWidth = 5 + pulse * 2.5;
  ctx.stroke();
  ctx.restore();
}
