// 蟹黄堡餐厅 — 共享 2D 平涂手绘渲染模块（Feed 与详情页共用，严禁使用 ctx.clip()）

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

// 海底蟹黄堡木屋背景（全屏色带 + 气泡 + 木屋吧台底纹，不用 createLinearGradient 避免跨帧缓存失效）
export function drawOceanBackground(ctx, cw, ch, variant) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const isDetail = variant === 'detail';
  const bands = isDetail
    ? ['#0b4f6c', '#0e6385', '#12779c', '#188bb0', '#166e8e']
    : ['#0c5e7e', '#117499', '#168bb0', '#1fa0c2', '#177594'];
  const count = bands.length;
  for (let i = 0; i < count; i++) {
    const y0 = Math.floor((ch * i) / count);
    const y1 = i === count - 1 ? ch : Math.floor((ch * (i + 1)) / count);
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, y0, cw, y1 - y0);
  }

  // 柔和海底竖光柱
  ctx.fillStyle = 'rgba(255, 250, 220, 0.05)';
  ctx.fillRect(cw * 0.12, 0, cw * 0.14, ch * 0.72);
  ctx.fillRect(cw * 0.58, 0, cw * 0.18, ch * 0.65);

  // 轻盈气泡装饰
  const bubbles = [
    [0.12, 0.14, 0.024],
    [0.24, 0.28, 0.014],
    [0.82, 0.16, 0.028],
    [0.88, 0.34, 0.015],
    [0.14, 0.56, 0.018],
    [0.84, 0.62, 0.022],
    [0.2, 0.82, 0.016],
  ];
  for (let i = 0; i < bubbles.length; i++) {
    const bx = cw * bubbles[i][0];
    const by = ch * bubbles[i][1];
    const br = Math.max(4, Math.min(cw, ch) * bubbles[i][2]);
    ctx.fillStyle = 'rgba(205, 246, 255, 0.13)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 252, 255, 0.26)';
    ctx.lineWidth = Math.max(1.5, br * 0.12);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  // 底部木质吧台条纹装饰
  const woodY = Math.floor(ch * 0.86);
  ctx.fillStyle = isDetail ? '#6e3d1e' : '#7d4522';
  ctx.fillRect(0, woodY, cw, ch - woodY);
  ctx.fillStyle = '#9c5a2c';
  ctx.fillRect(0, woodY, cw, Math.max(4, Math.floor(ch * 0.008)));
}

// 2D 平涂手绘汉堡叠层（支持任意配料组合，居中自底向上叠放）
export function drawBurgerStack(ctx, cx, baseY, width, layers, popScale) {
  const s = popScale || 1;
  const w = width * s;
  const outline = '#4a2511';
  const strokeW = Math.max(2.5, w * 0.022);

  // 餐盘椭圆底座
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + w * 0.06, w * 0.62, w * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = strokeW;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + w * 0.03, w * 0.5, w * 0.095, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!layers || layers.length === 0) return;

  let curY = baseY;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (layer === 'bun_bottom') {
      const h = w * 0.19;
      fillRoundRect(ctx, cx - w * 0.48, curY - h, w * 0.96, h, h * 0.45, '#e8a246', outline, strokeW);
      // 轻高光
      fillRoundRect(ctx, cx - w * 0.38, curY - h + h * 0.18, w * 0.76, h * 0.25, h * 0.12, '#f5c06b');
      curY -= h * 0.86;
    } else if (layer === 'patty') {
      const h = w * 0.2;
      fillRoundRect(ctx, cx - w * 0.51, curY - h, w * 1.02, h, h * 0.46, '#7a3b1e', outline, strokeW);
      // 烤纹与高光
      ctx.fillStyle = '#9c522d';
      fillRoundRect(ctx, cx - w * 0.4, curY - h * 0.82, w * 0.8, h * 0.22, h * 0.11, '#9c522d');
      ctx.fillStyle = '#4f220e';
      ctx.fillRect(cx - w * 0.28, curY - h * 0.45, w * 0.14, h * 0.12);
      ctx.fillRect(cx - w * 0.05, curY - h * 0.45, w * 0.14, h * 0.12);
      ctx.fillRect(cx + w * 0.18, curY - h * 0.45, w * 0.12, h * 0.12);
      curY -= h * 0.84;
    } else if (layer === 'lettuce') {
      const h = w * 0.13;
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
      const h = w * 0.11;
      fillRoundRect(ctx, cx - w * 0.52, curY - h, w * 1.04, h, h * 0.3, '#ffd43b', '#b57b07', strokeW);
      // 融化垂角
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
      const h = w * 0.12;
      fillRoundRect(ctx, cx - w * 0.45, curY - h, w * 0.9, h, h * 0.4, '#ef4444', '#8f1d1d', strokeW);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(cx - w * 0.28, curY - h * 0.65, w * 0.16, h * 0.22);
      ctx.fillRect(cx + w * 0.1, curY - h * 0.65, w * 0.16, h * 0.22);
      curY -= h * 0.82;
    } else if (layer === 'sauce') {
      const h = w * 0.1;
      fillRoundRect(ctx, cx - w * 0.44, curY - h, w * 0.88, h, h * 0.48, '#ff7b47', '#a83c12', strokeW);
      ctx.fillStyle = '#ffd0b8';
      ctx.beginPath();
      ctx.arc(cx - w * 0.2, curY - h * 0.5, h * 0.2, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.12, curY - h * 0.5, h * 0.2, 0, Math.PI * 2);
      ctx.fill();
      curY -= h * 0.75;
    } else if (layer === 'bun_top') {
      const h = w * 0.34;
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
      // 顶部柔和亮面
      ctx.fillStyle = '#fac978';
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.14, curY - h * 0.72, w * 0.18, h * 0.18, -0.22, 0, Math.PI * 2);
      ctx.fill();
      // 白芝麻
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

// 2D 平涂可爱海底顾客（海星 / 章鱼 / 螃蟹 / 河豚）
export function drawCustomerAvatar(ctx, cx, cy, r, kind, moodRatio) {
  const ratio = typeof moodRatio === 'number' ? moodRatio : 1;
  const stroke = '#2b1b12';
  const lw = Math.max(2.5, r * 0.075);

  if (kind === 'starfish') {
    ctx.fillStyle = '#ff8fab';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / spikes;
      const rad = i % 2 === 0 ? r * 1.05 : r * 0.56;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'octopus') {
    // 底部小触手
    ctx.fillStyle = '#9b7ede';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    for (let t = -1; t <= 1; t++) {
      ctx.beginPath();
      ctx.arc(cx + t * r * 0.45, cy + r * 0.66, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.06, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'crab') {
    // 一对钳子
    ctx.fillStyle = '#ef476f';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx - r * 0.85, cy - r * 0.48, r * 0.28, 0.4, Math.PI * 1.85);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.85, cy - r * 0.48, r * 0.28, -Math.PI * 0.85, Math.PI * 0.6);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 身体
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.08, r * 0.88, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // 河豚
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 小侧鳍
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.92, cy + r * 0.08, r * 0.2, r * 0.13, -0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.92, cy + r * 0.08, r * 0.2, r * 0.13, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 眼睛
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.26, cy - r * 0.08, r * 0.17, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.26, cy - r * 0.08, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx - r * 0.24, cy - r * 0.08, r * 0.09, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.24, cy - r * 0.08, r * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // 腮红
  ctx.fillStyle = 'rgba(255, 107, 107, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.44, cy + r * 0.14, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + r * 0.44, cy + r * 0.14, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // 嘴巴随耐心变化
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath();
  if (ratio > 0.35) {
    ctx.arc(cx, cy + r * 0.16, r * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
  } else {
    ctx.arc(cx, cy + r * 0.34, r * 0.16, 1.15 * Math.PI, 1.85 * Math.PI);
  }
  ctx.stroke();
}

// 绘制小配料图标（用于配料按钮与订单徽章）
export function drawIngredientGlyph(ctx, id, cx, cy, size) {
  const s = size;
  const outline = '#4a2511';
  if (id === 'bun_bottom') {
    fillRoundRect(ctx, cx - s * 0.55, cy - s * 0.12, s * 1.1, s * 0.38, s * 0.16, '#e8a246', outline, 2.5);
  } else if (id === 'bun_top') {
    ctx.fillStyle = '#f2ab49';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.55, cy + s * 0.24);
    ctx.quadraticCurveTo(cx - s * 0.55, cy - s * 0.45, cx, cy - s * 0.45);
    ctx.quadraticCurveTo(cx + s * 0.55, cy - s * 0.45, cx + s * 0.55, cy + s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(cx - s * 0.16, cy - s * 0.12, s * 0.055, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.14, cy - s * 0.14, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'patty') {
    fillRoundRect(ctx, cx - s * 0.55, cy - s * 0.2, s * 1.1, s * 0.4, s * 0.18, '#7a3b1e', outline, 2.5);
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
  ctx.strokeStyle = 'rgba(255, 224, 102, ' + (0.72 + pulse * 0.28).toFixed(2) + ')';
  ctx.lineWidth = 5 + pulse * 2.5;
  ctx.stroke();
  ctx.restore();
}
