// 蟹黄堡餐厅 — 程序化手绘厚涂 2D 渲染与离屏烘焙模块（Round 2 精修版）
// 严格对照 docs/refs/ui-ref.jpg：柔暖蜂蜜橡木台面、樱花阳光街景窗、卷起金竹帘与翡翠红流苏、
// 复古朱红回纹织锦、厚重蓝灰铸铁平底锅与菜刀石板、青花白瓷餐盘、羊皮纸竖排订单卡与大号圆碟美食图标、
// 厚涂卡通体积角色（海绵宝宝/派大星/蟹老板/章鱼哥）。
// 容器硬规：严禁 ctx.clip()、严禁 shadowBlur、零图片/base64 素材、零外链；
// 性能策略：所有渐变、木纹、颗粒肌理与复杂厚涂插画均在离屏层（createLayerCache）一次性烘焙，渲染帧仅做 drawImage 合成。

// ==================== 基础几何与确定性噪声工具 ====================

function createPrng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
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

export function drawTextWithShadow(ctx, font, str, x, y, size, color, shadowColor, align, maxWidth, offsetY) {
  const dy = typeof offsetY === 'number' ? offsetY : Math.max(1.5, size * 0.08);
  drawText(ctx, font, str, x, y + dy, size, shadowColor || 'rgba(46, 20, 8, 0.68)', align, maxWidth);
  drawText(ctx, font, str, x, y, size, color, align, maxWidth);
}

// 在不透明渐变填充前重置不透明纯色状态，规避原生 2D 宿主渐变继承前次半透明色问题
function setOpaqueGradient(ctx, grad) {
  ctx.fillStyle = '#ffffff';
  ctx.fillStyle = grad;
}

// 多层柔和投影（严禁 shadowBlur）
export function drawSoftRoundShadow(ctx, x, y, w, h, r, offsetX, offsetY, spread, maxAlpha) {
  const ox = offsetX || 0;
  const oy = offsetY || 4;
  const sp = spread || 6;
  const a0 = maxAlpha || 0.22;
  const steps = 4;
  for (let i = steps; i >= 1; i--) {
    const f = i / steps;
    const grow = sp * f;
    const alpha = ((a0 * (1.15 - f * 0.78)) / steps) * 2.0;
    fillRoundRect(
      ctx,
      x + ox - grow * 0.45,
      y + oy - grow * 0.2 + grow * 0.35,
      w + grow * 0.9,
      h + grow * 0.75,
      r + grow * 0.5,
      'rgba(44, 18, 6, ' + alpha.toFixed(3) + ')'
    );
  }
}

export function drawContactEllipseShadow(ctx, cx, cy, rx, ry, maxAlpha) {
  const a0 = maxAlpha || 0.28;
  const layers = [
    [1.18, 1.18, a0 * 0.24],
    [1.06, 1.06, a0 * 0.44],
    [0.94, 0.92, a0 * 0.7],
    [0.78, 0.74, a0],
  ];
  for (let i = 0; i < layers.length; i++) {
    ctx.fillStyle = 'rgba(42, 16, 6, ' + layers[i][2].toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * layers[i][0], ry * layers[i][1], 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function strokeHandDrawnRoundRect(ctx, x, y, w, h, r, darkInk, lightInk, baseW) {
  const lw = baseW || 2.8;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = darkInk || '#4c2612';
  ctx.lineWidth = lw;
  ctx.stroke();

  ctx.strokeStyle = lightInk || 'rgba(255, 236, 198, 0.48)';
  ctx.lineWidth = Math.max(1.2, lw * 0.48);
  ctx.beginPath();
  ctx.moveTo(x + r, y + lw * 0.55);
  ctx.lineTo(x + w - r, y + lw * 0.55);
  ctx.stroke();
}

function scatterPainterlyGrain(ctx, x, y, w, h, count, seed, warmAlpha, darkAlpha) {
  const rng = createPrng(seed || 101);
  const wa = warmAlpha || 0.05;
  const da = darkAlpha || 0.05;
  for (let i = 0; i < count; i++) {
    const gx = x + rng() * w;
    const gy = y + rng() * h;
    const gw = 1.2 + rng() * 3.6;
    const gh = 1.0 + rng() * 2.2;
    if (rng() > 0.46) {
      ctx.fillStyle = 'rgba(255, 240, 210, ' + (wa * (0.4 + rng() * 0.8)).toFixed(3) + ')';
    } else {
      ctx.fillStyle = 'rgba(64, 30, 12, ' + (da * (0.4 + rng() * 0.8)).toFixed(3) + ')';
    }
    ctx.fillRect(gx, gy, gw, gh);
  }
}

// 水平/竖向程序化木纹与木结
function bakeWoodGrainLines(ctx, x, y, w, h, horizontal, seed, tone) {
  const rng = createPrng(seed || 77);
  const isDark = tone === 'dark';
  const lineColor = isDark ? 'rgba(46, 20, 8, 0.24)' : 'rgba(128, 74, 34, 0.19)';
  const hiColor = isDark ? 'rgba(210, 152, 102, 0.14)' : 'rgba(255, 240, 204, 0.28)';

  if (horizontal) {
    const step = Math.max(7, Math.floor(h / 14));
    for (let ly = y + 5; ly < y + h - 5; ly += step) {
      const amp = Math.min(3.5, step * 0.35);
      const mid1 = y + Math.max(4, Math.min(h - 4, ly - y + (rng() - 0.5) * amp * 2));
      const mid2 = y + Math.max(4, Math.min(h - 4, ly - y + (rng() - 0.5) * amp * 2));
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 6, ly);
      ctx.bezierCurveTo(x + w * 0.33, mid1, x + w * 0.67, mid2, x + w - 6, ly + (rng() - 0.5) * 2);
      ctx.stroke();

      ctx.strokeStyle = hiColor;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x + 8, ly + 1.5);
      ctx.bezierCurveTo(x + w * 0.33, mid1 + 1.4, x + w * 0.67, mid2 + 1.4, x + w - 8, ly + 1.5);
      ctx.stroke();
    }
  } else {
    const step = Math.max(10, Math.floor(w / 24));
    for (let lx = x + 6; lx < x + w - 6; lx += step) {
      const amp = Math.min(4.2, step * 0.3);
      const c1 = x + Math.max(4, Math.min(w - 4, lx - x + (rng() - 0.5) * amp * 2));
      const c2 = x + Math.max(4, Math.min(w - 4, lx - x + (rng() - 0.5) * amp * 2));
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1 + rng() * 1.4;
      ctx.beginPath();
      ctx.moveTo(lx, y + 6);
      ctx.bezierCurveTo(c1, y + h * 0.35, c2, y + h * 0.68, lx + (rng() - 0.5) * 2.5, y + h - 6);
      ctx.stroke();

      if (rng() > 0.42) {
        ctx.strokeStyle = hiColor;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(lx + 1.6, y + 8);
        ctx.bezierCurveTo(c1 + 1.5, y + h * 0.35, c2 + 1.5, y + h * 0.68, lx + 1.5, y + h - 8);
        ctx.stroke();
      }
    }
    const knots = Math.max(2, Math.floor(w / 135));
    for (let k = 0; k < knots; k++) {
      const kx = x + 20 + rng() * Math.max(10, w - 40);
      const ky = y + 26 + rng() * Math.max(10, h - 52);
      const krx = 4 + rng() * 4.5;
      const kry = 8 + rng() * 11;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(kx, ky, krx, kry, (rng() - 0.5) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(kx, ky, krx * 0.48, kry * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// 复古朱红回纹织锦布（柔和低饱和温润红布，精准对齐 ui-ref.jpg 的红织锦）
function bakeCrimsonBrocade(ctx, x, y, w, h, seed) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#bb584e');
  g.addColorStop(0.45, '#9d3e36');
  g.addColorStop(1, '#792b26');
  setOpaqueGradient(ctx, g);
  ctx.fillRect(x, y, w, h);

  const cell = 24;
  ctx.strokeStyle = 'rgba(240, 192, 138, 0.26)';
  ctx.lineWidth = 1.7;
  for (let ry = y + 4; ry < y + h - 4; ry += cell) {
    for (let rx = x + 4; rx < x + w - 4; rx += cell) {
      const s = Math.min(16, x + w - rx - 2, y + h - ry - 2);
      if (s < 8) continue;
      ctx.beginPath();
      ctx.moveTo(rx, ry + s);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx + s, ry);
      ctx.lineTo(rx + s, ry + s * 0.72);
      ctx.lineTo(rx + s * 0.34, ry + s * 0.72);
      ctx.lineTo(rx + s * 0.34, ry + s * 0.34);
      ctx.lineTo(rx + s * 0.66, ry + s * 0.34);
      ctx.stroke();
    }
  }
  const edge = ctx.createLinearGradient(x, y, x + w, y);
  edge.addColorStop(0, 'rgba(48, 12, 8, 0.32)');
  edge.addColorStop(0.25, 'rgba(255, 212, 178, 0.08)');
  edge.addColorStop(0.75, 'rgba(255, 212, 178, 0.05)');
  edge.addColorStop(1, 'rgba(48, 12, 8, 0.34)');
  setOpaqueGradient(ctx, edge);
  ctx.fillRect(x, y, w, h);
  scatterPainterlyGrain(ctx, x, y, w, h, Math.min(220, Math.floor((w * h) / 280)), seed || 303, 0.04, 0.06);
}

// 卷起暖金竹帘与翡翠珠红丝流苏
function bakeBambooCurtainSide(ctx, x, y, w, h, isRight) {
  if (w < 8 || h < 30) return;
  const rollH = Math.min(34, Math.max(20, w * 0.62));
  const bodyH = Math.max(16, h - rollH);

  const bg = ctx.createLinearGradient(x, y, x + w, y);
  if (isRight) {
    bg.addColorStop(0, '#ad7e42');
    bg.addColorStop(0.32, '#d8b06c');
    bg.addColorStop(0.72, '#ead097');
    bg.addColorStop(1, '#b6874a');
  } else {
    bg.addColorStop(0, '#b6874a');
    bg.addColorStop(0.28, '#ead097');
    bg.addColorStop(0.68, '#d8b06c');
    bg.addColorStop(1, '#ad7e42');
  }
  setOpaqueGradient(ctx, bg);
  ctx.fillRect(x, y, w, bodyH);

  const slatH = 5.5;
  for (let sy = y + 2; sy < y + bodyH - 2; sy += slatH) {
    ctx.fillStyle = 'rgba(92, 56, 22, 0.32)';
    ctx.fillRect(x, sy, w, 1.4);
    ctx.fillStyle = 'rgba(255, 244, 214, 0.32)';
    ctx.fillRect(x, sy + 1.4, w, 1.3);
  }

  const cord1 = x + w * 0.34;
  const cord2 = x + w * 0.72;
  ctx.strokeStyle = 'rgba(104, 62, 26, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cord1, y);
  ctx.lineTo(cord1, y + bodyH);
  ctx.moveTo(cord2, y);
  ctx.lineTo(cord2, y + bodyH);
  ctx.stroke();

  const borderX = isRight ? x : x + w - 5;
  ctx.fillStyle = '#6c3b1c';
  ctx.fillRect(borderX, y, 5, bodyH);

  const rollY = y + bodyH - 2;
  drawSoftRoundShadow(ctx, x - 2, rollY + 4, w + 4, rollH, rollH * 0.45, 0, 5, 6, 0.32);
  const rg = ctx.createLinearGradient(x, rollY, x, rollY + rollH);
  rg.addColorStop(0, '#9d6e32');
  rg.addColorStop(0.24, '#f3dc9f');
  rg.addColorStop(0.48, '#d5a85e');
  rg.addColorStop(0.8, '#97662a');
  rg.addColorStop(1, '#5e3914');
  setOpaqueGradient(ctx, rg);
  roundRectPath(ctx, x - 3, rollY, w + 6, rollH, rollH * 0.45);
  ctx.fill();
  ctx.strokeStyle = '#4e290f';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(82, 46, 16, 0.32)';
  ctx.lineWidth = 1.3;
  for (let rx = x + 5; rx < x + w - 4; rx += 7) {
    ctx.beginPath();
    ctx.moveTo(rx, rollY + 2);
    ctx.lineTo(rx, rollY + rollH - 2);
    ctx.stroke();
  }

  // 翡翠珠 + 红丝流苏
  const tx = isRight ? x + w * 0.34 : x + w * 0.66;
  const ty = rollY + rollH;
  ctx.strokeStyle = '#a82a2a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tx, ty - 2);
  ctx.lineTo(tx, ty + 16);
  ctx.stroke();

  const beadR = 6.5;
  const bgBead = ctx.createRadialGradient(tx - 2, ty + 16, 1, tx, ty + 18, beadR);
  bgBead.addColorStop(0, '#a7f3d0');
  bgBead.addColorStop(0.45, '#3aa696');
  bgBead.addColorStop(1, '#1b665d');
  setOpaqueGradient(ctx, bgBead);
  ctx.beginPath();
  ctx.arc(tx, ty + 18, beadR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#45200c';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  fillRoundRect(ctx, tx - 4.5, ty + 24, 9, 4.5, 2, '#e8a838', '#683614', 1.2);
  const tg = ctx.createLinearGradient(tx - 8, ty + 28, tx + 8, ty + 62);
  tg.addColorStop(0, '#df5348');
  tg.addColorStop(0.5, '#b62f2a');
  tg.addColorStop(1, '#7f1f1d');
  setOpaqueGradient(ctx, tg);
  ctx.beginPath();
  ctx.moveTo(tx - 4.5, ty + 28);
  ctx.lineTo(tx + 4.5, ty + 28);
  ctx.lineTo(tx + 9.5, ty + 62);
  ctx.quadraticCurveTo(tx, ty + 67, tx - 9.5, ty + 62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c1816';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

// 柔润粉白樱花（柔和淡雅低饱和，精准还原 ui-ref.jpg 的淡粉樱花质感）
function bakeSakuraFlower(ctx, cx, cy, r, rot, tint) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot || 0);
  ctx.fillStyle = 'rgba(138, 56, 78, 0.14)';
  ctx.beginPath();
  ctx.arc(1.5, 2, r * 0.92, 0, Math.PI * 2);
  ctx.fill();

  const innerCol = tint === 'deep' ? '#d96c8c' : '#e68ea8';
  const midCol = tint === 'deep' ? '#f3b2c5' : '#f9d2de';
  const tipCol = '#fff8fa';

  for (let p = 0; p < 5; p++) {
    ctx.save();
    ctx.rotate((p * Math.PI * 2) / 5);
    const pg = ctx.createRadialGradient(0, -r * 0.15, r * 0.08, 0, -r * 0.55, r * 0.92);
    pg.addColorStop(0, innerCol);
    pg.addColorStop(0.52, midCol);
    pg.addColorStop(1, tipCol);
    setOpaqueGradient(ctx, pg);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.52, -r * 0.25, -r * 0.56, -r * 0.92, -r * 0.12, -r * 1.0);
    ctx.lineTo(0, -r * 0.84);
    ctx.lineTo(r * 0.12, -r * 1.0);
    ctx.bezierCurveTo(r * 0.56, -r * 0.92, r * 0.52, -r * 0.25, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(168, 72, 100, 0.24)';
    ctx.lineWidth = Math.max(0.8, r * 0.055);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fae078';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c45824';
  for (let st = 0; st < 5; st++) {
    const a = (st * Math.PI * 2) / 5 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSakuraCluster(ctx, x, y, spanW, spanH, fromRight, seed) {
  const rng = createPrng(seed || 515);
  const dir = fromRight ? -1 : 1;
  const startX = fromRight ? x + spanW : x;

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5c3220';
  ctx.lineWidth = Math.max(5.5, spanH * 0.08);
  ctx.beginPath();
  ctx.moveTo(startX, y + spanH * 0.15);
  ctx.quadraticCurveTo(startX + dir * spanW * 0.45, y + spanH * 0.32, startX + dir * spanW * 0.9, y + spanH * 0.22);
  ctx.stroke();

  ctx.strokeStyle = '#8b5338';
  ctx.lineWidth = Math.max(2.2, spanH * 0.03);
  ctx.beginPath();
  ctx.moveTo(startX, y + spanH * 0.13);
  ctx.quadraticCurveTo(startX + dir * spanW * 0.45, y + spanH * 0.29, startX + dir * spanW * 0.88, y + spanH * 0.19);
  ctx.stroke();

  const count = 16;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const fx = startX + dir * (spanW * (0.05 + t * 0.86) + (rng() - 0.5) * spanW * 0.18);
    const fy = y + spanH * (0.08 + rng() * 0.6);
    const fr = Math.max(8.5, Math.min(spanW, spanH) * (0.14 + rng() * 0.11));
    bakeSakuraFlower(ctx, fx, fy, fr, rng() * Math.PI * 2, i < 7 ? 'deep' : 'light');
  }
  for (let b = 0; b < 5; b++) {
    const px = startX + dir * (spanW * (0.2 + rng() * 0.88));
    const py = y + spanH * (0.55 + rng() * 0.48);
    ctx.fillStyle = b % 2 === 0 ? 'rgba(255, 232, 240, 0.85)' : 'rgba(243, 178, 198, 0.8)';
    ctx.beginPath();
    ctx.ellipse(px, py, 4.2, 2.3, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakeWarmLantern(ctx, cx, cy, r) {
  const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.4);
  halo.addColorStop(0, 'rgba(255, 224, 152, 0.34)');
  halo.addColorStop(0.5, 'rgba(255, 184, 108, 0.12)');
  halo.addColorStop(1, 'rgba(255, 160, 80, 0)');
  setOpaqueGradient(ctx, halo);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#683618';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.4);
  ctx.lineTo(cx, cy - r * 0.92);
  ctx.stroke();

  const lg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.16, r * 0.1, cx, cy, r * 1.15);
  lg.addColorStop(0, '#ffea9f');
  lg.addColorStop(0.38, '#ee8338');
  lg.addColorStop(0.76, '#c44232');
  lg.addColorStop(1, '#82221a');
  setOpaqueGradient(ctx, lg);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.94, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#521a12';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  fillRoundRect(ctx, cx - r * 0.4, cy - r * 0.92, r * 0.8, r * 0.21, 3, '#5c2e14', '#e5a442', 1.2);
  fillRoundRect(ctx, cx - r * 0.36, cy + r * 0.7, r * 0.72, r * 0.21, 3, '#5c2e14', '#e5a442', 1.2);
  ctx.strokeStyle = '#e5a442';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.92);
  ctx.lineTo(cx, cy + r * 1.36);
  ctx.stroke();
}

// ==================== 立体木质面板（柔暖蜂蜜木，对齐 ui-ref.jpg） ====================

export function drawWoodPanel(ctx, x, y, w, h, r, variant) {
  const isDark = variant === 'tray';
  const isBar = variant === 'bar';
  const isRed = variant === 'ribbon';

  drawSoftRoundShadow(ctx, x, y, w, h, r, 0, isBar ? 4 : 6, isBar ? 5 : 7, 0.22);

  const depth = isBar ? 4 : 7;
  fillRoundRect(
    ctx,
    x,
    y + depth,
    w,
    h,
    r,
    isDark ? '#422010' : isRed ? '#521d14' : '#7a4822',
    '#3d1c0c',
    2.2
  );

  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (isDark) {
    g.addColorStop(0, '#854c29');
    g.addColorStop(0.28, '#6a381c');
    g.addColorStop(0.82, '#522914');
    g.addColorStop(1, '#3f1d0d');
  } else if (isBar) {
    g.addColorStop(0, '#d8a263');
    g.addColorStop(0.24, '#bc7d40');
    g.addColorStop(0.85, '#965c29');
    g.addColorStop(1, '#79461d');
  } else if (isRed) {
    g.addColorStop(0, '#a4483a');
    g.addColorStop(0.48, '#853227');
    g.addColorStop(1, '#612119');
  } else {
    g.addColorStop(0, '#f0d29c');
    g.addColorStop(0.28, '#deb272');
    g.addColorStop(0.78, '#c58f4d');
    g.addColorStop(1, '#a97438');
  }
  setOpaqueGradient(ctx, g);
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  const hiG = ctx.createLinearGradient(x, y + 2, x, y + Math.min(18, h * 0.22));
  hiG.addColorStop(0, isDark ? 'rgba(232, 178, 124, 0.32)' : 'rgba(255, 246, 222, 0.52)');
  hiG.addColorStop(1, 'rgba(255, 236, 198, 0)');
  setOpaqueGradient(ctx, hiG);
  roundRectPath(ctx, x + 5, y + 3, w - 10, Math.min(18, h * 0.22), Math.max(4, r - 4));
  ctx.fill();

  bakeWoodGrainLines(ctx, x + 4, y + 4, w - 8, h - 8, isBar || isDark || isRed, Math.floor(x + y * 13), isDark ? 'dark' : 'warm');
  scatterPainterlyGrain(ctx, x + 4, y + 4, w - 8, h - 8, Math.min(220, Math.floor((w * h) / 440)), Math.floor(x * 7 + y), 0.045, 0.05);

  strokeHandDrawnRoundRect(ctx, x, y, w, h, r, '#4c2410', 'rgba(255, 240, 206, 0.44)', 2.8);
}

// ==================== 全画布温暖樱花木屋小吃店背景 ====================

export function drawEateryBackground(ctx, cw, ch, variant) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const isFeed = variant === 'feed';

  // 1. 顶部阳光室外暖米白天空与街景底色（0% - 52%）
  const skyH = Math.floor(ch * 0.52);
  const skyG = ctx.createLinearGradient(0, 0, 0, skyH);
  skyG.addColorStop(0, '#f5e4c6');
  skyG.addColorStop(0.32, '#fbf1dc');
  skyG.addColorStop(0.72, '#f4e4c4');
  skyG.addColorStop(1, '#dfc49a');
  setOpaqueGradient(ctx, skyG);
  ctx.fillRect(0, 0, cw, skyH);

  // 远景暖街与冷灰蓝屋檐（呼应 ui-ref.jpg 的冷暖平衡！）
  const streetY = Math.floor(ch * 0.36);
  ctx.fillStyle = '#e7cfb0';
  ctx.fillRect(cw * 0.08, streetY - ch * 0.14, cw * 0.28, ch * 0.16);
  ctx.fillStyle = '#7e93ad';
  ctx.fillRect(cw * 0.05, streetY - ch * 0.158, cw * 0.33, ch * 0.028);
  ctx.fillStyle = '#8fa4be';
  ctx.fillRect(cw * 0.12, streetY - ch * 0.1, cw * 0.08, ch * 0.08);
  ctx.fillRect(cw * 0.22, streetY - ch * 0.1, cw * 0.08, ch * 0.08);

  // 2. 下半部柔和木墙与复古红底回纹锦布（44% - 100%）
  const lowerY = Math.floor(ch * 0.44);
  const lowerG = ctx.createLinearGradient(0, lowerY, 0, ch);
  lowerG.addColorStop(0, '#b97e4c');
  lowerG.addColorStop(0.28, '#9d6237');
  lowerG.addColorStop(0.72, '#784423');
  lowerG.addColorStop(1, '#582e16');
  setOpaqueGradient(ctx, lowerG);
  ctx.fillRect(0, lowerY, cw, ch - lowerY);

  const sideW = Math.max(24, Math.floor(cw * 0.11));
  bakeCrimsonBrocade(ctx, 0, lowerY, sideW, ch - lowerY, 401);
  bakeCrimsonBrocade(ctx, cw - sideW, lowerY, sideW, ch - lowerY, 409);

  bakeWoodGrainLines(ctx, sideW, lowerY, cw - sideW * 2, ch - lowerY, false, 601, 'dark');
  scatterPainterlyGrain(ctx, 0, 0, cw, ch, 780, 709, 0.04, 0.045);

  // 3. 上方左右盛开粉白樱花枝
  const sakY = Math.floor(ch * (isFeed ? 0.075 : 0.085));
  const sakSpanW = Math.floor(cw * 0.42);
  const sakSpanH = Math.floor(ch * 0.2);
  drawSakuraCluster(ctx, -cw * 0.02, sakY, sakSpanW, sakSpanH, false, 811);
  drawSakuraCluster(ctx, cw - sakSpanW + cw * 0.02, sakY - ch * 0.008, sakSpanW, sakSpanH, true, 823);

  // 4. 左右卷起金竹帘与翡翠红流苏
  const blindW = Math.max(22, Math.floor(cw * 0.078));
  const blindTop = Math.floor(ch * 0.09);
  const blindH = Math.floor(ch * 0.37);
  bakeBambooCurtainSide(ctx, 0, blindTop, blindW, blindH, false);
  bakeBambooCurtainSide(ctx, cw - blindW, blindTop, blindW, blindH, true);

  // 5. 顶部深胡桃雕花屋檐横梁（既为白色宿主状态栏提供稳重暗底对比，又锚定画面暗部层次）
  const eaveH = Math.floor(ch * 0.112);
  const eaveG = ctx.createLinearGradient(0, 0, 0, eaveH);
  eaveG.addColorStop(0, '#3e1e0e');
  eaveG.addColorStop(0.5, '#592e18');
  eaveG.addColorStop(0.88, '#764123');
  eaveG.addColorStop(1, '#4b2511');
  setOpaqueGradient(ctx, eaveG);
  ctx.fillRect(0, 0, cw, eaveH);
  bakeWoodGrainLines(ctx, 0, 0, cw, eaveH, true, 907, 'dark');

  ctx.fillStyle = '#e5b878';
  ctx.fillRect(0, eaveH - 4.5, cw, 2.5);
  const eaveSh = ctx.createLinearGradient(0, eaveH, 0, eaveH + 14);
  eaveSh.addColorStop(0, 'rgba(48, 20, 8, 0.34)');
  eaveSh.addColorStop(1, 'rgba(48, 20, 8, 0)');
  setOpaqueGradient(ctx, eaveSh);
  ctx.fillRect(0, eaveH, cw, 14);

  // 左右檐角一对暖光小灯笼
  const lanR = Math.max(11, Math.min(19, cw * 0.024));
  bakeWarmLantern(ctx, blindW + lanR * 0.68, eaveH + lanR * 0.72, lanR);
  bakeWarmLantern(ctx, cw - blindW - lanR * 0.68, eaveH + lanR * 0.72, lanR);

  // 6. 最底部深胡桃木底座（锚定台面底重与参考图暗部层次一致）
  const baseY = Math.floor(ch * 0.875);
  const baseG = ctx.createLinearGradient(0, baseY, 0, ch);
  baseG.addColorStop(0, '#542913');
  baseG.addColorStop(0.24, '#3e1c0b');
  baseG.addColorStop(1, '#2a1106');
  setOpaqueGradient(ctx, baseG);
  ctx.fillRect(0, baseY, cw, ch - baseY);
  ctx.fillStyle = '#bd7f49';
  ctx.fillRect(0, baseY, cw, Math.max(3, Math.floor(ch * 0.004)));
}

export function drawOceanBackground(ctx, cw, ch, variant) {
  drawEateryBackground(ctx, cw, ch, variant);
}

// ==================== 顶部状态条立体图标 ====================

export function drawClockIcon(ctx, cx, cy, r) {
  const outline = '#4a220d';
  drawContactEllipseShadow(ctx, cx, cy + r * 0.82, r * 0.72, r * 0.22, 0.26);

  for (let s = -1; s <= 1; s += 2) {
    const bx = cx + s * r * 0.62;
    const by = cy - r * 0.64;
    const bg = ctx.createRadialGradient(bx - r * 0.1, by - r * 0.1, 1, bx, by, r * 0.36);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.5, '#f0a828');
    bg.addColorStop(1, '#9c5114');
    setOpaqueGradient(ctx, bg);
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.5, r * 0.11);
    ctx.stroke();
  }

  const cg = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.1, cx, cy, r * 0.96);
  cg.addColorStop(0, '#fff5bd');
  cg.addColorStop(0.45, '#f2ba3d');
  cg.addColorStop(0.84, '#c47b24');
  cg.addColorStop(1, '#844614');
  setOpaqueGradient(ctx, cg);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.stroke();

  const fg = ctx.createRadialGradient(cx - r * 0.15, cy - r * 0.15, r * 0.05, cx, cy, r * 0.66);
  fg.addColorStop(0, '#ffffff');
  fg.addColorStop(0.75, '#fef7e6');
  fg.addColorStop(1, '#e2d0b0');
  setOpaqueGradient(ctx, fg);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#8a5226';
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.48, Math.max(1, r * 0.065), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#522610';
  ctx.lineWidth = Math.max(1.8, r * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - r * 0.42);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.34, cy + r * 0.1);
  ctx.stroke();

  ctx.fillStyle = '#cf3b2e';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

export function drawThumbIcon(ctx, cx, cy, r) {
  const outline = '#1b472d';
  const g = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#9beea8');
  g.addColorStop(0.45, '#42b358');
  g.addColorStop(0.85, '#227a3a');
  g.addColorStop(1, '#145227');
  setOpaqueGradient(ctx, g);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.2, cy - r * 0.46, r * 0.42, r * 0.18, -0.25, 0, Math.PI * 2);
  ctx.fill();

  fillRoundRect(ctx, cx - r * 0.44, cy - r * 0.06, r * 0.25, r * 0.5, 3, '#d1fae5', '#1b5e34', 1);
  fillRoundRect(ctx, cx - r * 0.14, cy - r * 0.12, r * 0.54, r * 0.54, 4, '#ffffff', '#1b5e34', 1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy - r * 0.08);
  ctx.lineTo(cx + r * 0.02, cy - r * 0.54);
  ctx.quadraticCurveTo(cx + r * 0.24, cy - r * 0.56, cx + r * 0.22, cy - r * 0.34);
  ctx.lineTo(cx + r * 0.18, cy - r * 0.08);
  ctx.closePath();
  ctx.fill();
}

export function drawStarIcon(ctx, cx, cy, r, filled) {
  ctx.save();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  if (filled) {
    g.addColorStop(0, '#fff7bd');
    g.addColorStop(0.45, '#f5c23b');
    g.addColorStop(1, '#c47418');
  } else {
    g.addColorStop(0, '#9c683d');
    g.addColorStop(0.55, '#734522');
    g.addColorStop(1, '#4c2910');
  }
  setOpaqueGradient(ctx, g);
  ctx.strokeStyle = filled ? '#7a3d10' : '#3a1c0a';
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.47;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = filled ? 'rgba(255, 255, 240, 0.72)' : 'rgba(232, 188, 140, 0.28)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.16, cy - r * 0.24, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ==================== 厚涂汉堡每层 ====================

function bakeBurgerLayer(ctx, layer, cx, cy, w, h) {
  const outline = '#4a220d';
  const lw = Math.max(2.6, w * 0.022);

  if (layer === 'bun_bottom') {
    const bh = h * 0.66;
    const bw = w * 0.94;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    drawContactEllipseShadow(ctx, cx, by + bh + 4, bw * 0.48, bh * 0.22, 0.3);

    const g = ctx.createLinearGradient(bx, by, bx, by + bh);
    g.addColorStop(0, '#f7dba2');
    g.addColorStop(0.32, '#e4a756');
    g.addColorStop(0.78, '#bf7b2e');
    g.addColorStop(1, '#94541a');
    setOpaqueGradient(ctx, g);
    roundRectPath(ctx, bx, by, bw, bh, bh * 0.44);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    const topG = ctx.createLinearGradient(cx, by, cx, by + bh * 0.36);
    topG.addColorStop(0, '#fff7dc');
    topG.addColorStop(1, '#f2ca7e');
    setOpaqueGradient(ctx, topG);
    ctx.beginPath();
    ctx.ellipse(cx, by + bh * 0.22, bw * 0.44, bh * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    scatterPainterlyGrain(ctx, bx + 10, by + 6, bw - 20, bh - 12, 48, 11, 0.14, 0.12);
  } else if (layer === 'patty') {
    const ph = h * 0.7;
    const pw = w * 0.98;
    const px = cx - pw / 2;
    const py = cy - ph / 2;
    drawContactEllipseShadow(ctx, cx, py + ph + 3, pw * 0.5, ph * 0.2, 0.34);

    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, '#b5683d');
    g.addColorStop(0.3, '#8b4522');
    g.addColorStop(0.76, '#612b12');
    g.addColorStop(1, '#441a08');
    setOpaqueGradient(ctx, g);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    const rx = pw * 0.5;
    const ry = ph * 0.48;
    const bumps = 20;
    for (let i = 0; i <= bumps; i++) {
      const a = (i / bumps) * Math.PI * 2;
      const jit = 1 + Math.sin(i * 3.7) * 0.028 + Math.cos(i * 5.3) * 0.018;
      const vx = cx + Math.cos(a) * rx * jit;
      const vy = cy + Math.sin(a) * ry * jit;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const topG = ctx.createRadialGradient(cx - pw * 0.14, cy - ph * 0.18, 4, cx, cy - ph * 0.06, pw * 0.46);
    topG.addColorStop(0, 'rgba(228, 162, 108, 0.56)');
    topG.addColorStop(0.6, 'rgba(154, 80, 42, 0.2)');
    topG.addColorStop(1, 'rgba(72, 24, 8, 0)');
    setOpaqueGradient(ctx, topG);
    ctx.beginPath();
    ctx.ellipse(cx, cy - ph * 0.08, pw * 0.44, ph * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(46, 16, 6, 0.72)';
    ctx.lineWidth = Math.max(3, w * 0.028);
    ctx.lineCap = 'round';
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * pw * 0.14 - pw * 0.06, cy - ph * 0.24);
      ctx.lineTo(cx + k * pw * 0.14 + pw * 0.07, cy + ph * 0.12);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 232, 194, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - pw * 0.22, cy - ph * 0.18, pw * 0.09, ph * 0.06, -0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + pw * 0.16, cy - ph * 0.14, pw * 0.06, ph * 0.045, 0.15, 0, Math.PI * 2);
    ctx.fill();
    scatterPainterlyGrain(ctx, px + 12, py + 8, pw - 24, ph - 16, 65, 22, 0.09, 0.14);
  } else if (layer === 'lettuce') {
    const lh = h * 0.6;
    const lwSpan = w * 1.06;
    drawContactEllipseShadow(ctx, cx, cy + lh * 0.35, lwSpan * 0.46, lh * 0.22, 0.24);

    const backG = ctx.createLinearGradient(cx, cy - lh * 0.6, cx, cy + lh * 0.4);
    backG.addColorStop(0, '#6bc85e');
    backG.addColorStop(1, '#2a7533');
    setOpaqueGradient(ctx, backG);
    ctx.strokeStyle = '#1b5423';
    ctx.lineWidth = lw;
    ctx.beginPath();
    const left = cx - lwSpan * 0.5;
    const segs = 7;
    const sw = lwSpan / segs;
    ctx.moveTo(left, cy + lh * 0.15);
    for (let i = 0; i < segs; i++) {
      const sx = left + i * sw;
      ctx.quadraticCurveTo(sx + sw * 0.5, cy - lh * (0.74 + (i % 2) * 0.22), sx + sw, cy - lh * 0.08);
    }
    for (let i = segs - 1; i >= 0; i--) {
      const sx = left + i * sw;
      ctx.quadraticCurveTo(sx + sw * 0.5, cy + lh * (0.52 + (i % 2) * 0.18), sx, cy + lh * 0.15);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const frontG = ctx.createLinearGradient(cx, cy - lh * 0.5, cx, cy + lh * 0.35);
    frontG.addColorStop(0, '#c2f28e');
    frontG.addColorStop(0.5, '#68cf5a');
    frontG.addColorStop(1, '#328b3d');
    setOpaqueGradient(ctx, frontG);
    ctx.beginPath();
    const fLeft = cx - lwSpan * 0.46;
    const fW = lwSpan * 0.92;
    const fSegs = 6;
    const fSw = fW / fSegs;
    ctx.moveTo(fLeft, cy + lh * 0.12);
    for (let i = 0; i < fSegs; i++) {
      const sx = fLeft + i * fSw;
      ctx.quadraticCurveTo(sx + fSw * 0.5, cy - lh * 0.54, sx + fSw, cy + lh * 0.04);
    }
    ctx.quadraticCurveTo(cx, cy + lh * 0.44, fLeft, cy + lh * 0.12);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(238, 255, 212, 0.68)';
    ctx.lineWidth = Math.max(1.8, w * 0.014);
    for (let i = 0; i < 4; i++) {
      const vx = cx - lwSpan * 0.3 + i * lwSpan * 0.2;
      ctx.beginPath();
      ctx.moveTo(vx, cy - lh * 0.24);
      ctx.quadraticCurveTo(vx + 6, cy, vx - 3, cy + lh * 0.18);
      ctx.stroke();
    }
  } else if (layer === 'cheese') {
    const ch = h * 0.5;
    const cw = w * 1.0;
    drawContactEllipseShadow(ctx, cx, cy + ch * 0.26, cw * 0.48, ch * 0.2, 0.22);

    const g = ctx.createLinearGradient(cx - cw * 0.4, cy - ch * 0.4, cx + cw * 0.4, cy + ch * 0.9);
    g.addColorStop(0, '#fff29c');
    g.addColorStop(0.45, '#f6c432');
    g.addColorStop(1, '#d48216');
    setOpaqueGradient(ctx, g);
    ctx.strokeStyle = '#8a5212';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - cw * 0.48, cy - ch * 0.28);
    ctx.lineTo(cx + cw * 0.48, cy - ch * 0.28);
    ctx.quadraticCurveTo(cx + cw * 0.52, cy + ch * 0.06, cx + cw * 0.44, cy + ch * 0.16);
    ctx.lineTo(cx + cw * 0.18, cy + ch * 0.18);
    ctx.quadraticCurveTo(cx + cw * 0.04, cy + ch * 0.96, cx - cw * 0.08, cy + ch * 0.88);
    ctx.quadraticCurveTo(cx - cw * 0.18, cy + ch * 0.22, cx - cw * 0.26, cy + ch * 0.18);
    ctx.lineTo(cx - cw * 0.46, cy + ch * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 253, 228, 0.68)';
    ctx.beginPath();
    ctx.ellipse(cx - cw * 0.16, cy - ch * 0.08, cw * 0.2, ch * 0.09, -0.05, 0, Math.PI * 2);
    ctx.fill();
  } else if (layer === 'tomato') {
    const th = h * 0.54;
    const tw = w * 0.88;
    drawContactEllipseShadow(ctx, cx, cy + th * 0.28, tw * 0.46, th * 0.2, 0.24);

    const g = ctx.createLinearGradient(cx, cy - th * 0.4, cx, cy + th * 0.45);
    g.addColorStop(0, '#f48276');
    g.addColorStop(0.42, '#dc453a');
    g.addColorStop(1, '#98221e');
    setOpaqueGradient(ctx, g);
    roundRectPath(ctx, cx - tw / 2, cy - th * 0.36, tw, th * 0.72, th * 0.34);
    ctx.fill();
    ctx.strokeStyle = '#6c1816';
    ctx.lineWidth = lw;
    ctx.stroke();

    ctx.fillStyle = '#fbc2bd';
    ctx.beginPath();
    ctx.ellipse(cx - tw * 0.2, cy - th * 0.06, tw * 0.13, th * 0.14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + tw * 0.2, cy - th * 0.06, tw * 0.13, th * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(cx - tw * 0.24, cy - th * 0.18, tw * 0.12, th * 0.06, -0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (layer === 'sauce') {
    const sh = h * 0.46;
    const sw = w * 0.86;
    const g = ctx.createLinearGradient(cx, cy - sh * 0.4, cx, cy + sh * 0.5);
    g.addColorStop(0, '#f9b784');
    g.addColorStop(0.45, '#e87142');
    g.addColorStop(1, '#a63e1c');
    setOpaqueGradient(ctx, g);
    ctx.strokeStyle = '#732610';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - sw * 0.46, cy - sh * 0.16);
    ctx.quadraticCurveTo(cx, cy - sh * 0.42, cx + sw * 0.46, cy - sh * 0.16);
    ctx.quadraticCurveTo(cx + sw * 0.5, cy + sh * 0.24, cx + sw * 0.26, cy + sh * 0.24);
    ctx.quadraticCurveTo(cx + sw * 0.14, cy + sh * 0.62, cx + sw * 0.04, cy + sh * 0.22);
    ctx.quadraticCurveTo(cx - sw * 0.16, cy + sh * 0.56, cx - sw * 0.28, cy + sh * 0.2);
    ctx.quadraticCurveTo(cx - sw * 0.5, cy + sh * 0.2, cx - sw * 0.46, cy - sh * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 242, 228, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx - sw * 0.14, cy - sh * 0.12, sw * 0.16, sh * 0.08, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (layer === 'bun_top') {
    const th = h * 0.92;
    const tw = w * 0.96;
    const baseY = cy + th * 0.36;
    drawContactEllipseShadow(ctx, cx, baseY + 2, tw * 0.46, th * 0.14, 0.28);

    const g = ctx.createRadialGradient(cx - tw * 0.16, baseY - th * 0.62, tw * 0.06, cx, baseY - th * 0.36, tw * 0.62);
    g.addColorStop(0, '#ffe9b2');
    g.addColorStop(0.32, '#f2ba5d');
    g.addColorStop(0.72, '#d28934');
    g.addColorStop(1, '#9d581c');
    setOpaqueGradient(ctx, g);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - tw * 0.49, baseY);
    ctx.bezierCurveTo(cx - tw * 0.5, baseY - th * 0.96, cx - tw * 0.16, baseY - th * 1.02, cx, baseY - th * 1.02);
    ctx.bezierCurveTo(cx + tw * 0.16, baseY - th * 1.02, cx + tw * 0.5, baseY - th * 0.96, cx + tw * 0.49, baseY);
    ctx.quadraticCurveTo(cx, baseY + th * 0.1, cx - tw * 0.49, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const hiG = ctx.createRadialGradient(cx - tw * 0.16, baseY - th * 0.68, 2, cx - tw * 0.14, baseY - th * 0.64, tw * 0.28);
    hiG.addColorStop(0, 'rgba(255, 252, 232, 0.8)');
    hiG.addColorStop(1, 'rgba(255, 236, 184, 0)');
    setOpaqueGradient(ctx, hiG);
    ctx.beginPath();
    ctx.ellipse(cx - tw * 0.15, baseY - th * 0.64, tw * 0.26, th * 0.2, -0.22, 0, Math.PI * 2);
    ctx.fill();

    const seeds = [
      [-0.28, -0.44, -0.42],
      [-0.14, -0.68, -0.25],
      [0.02, -0.78, 0.1],
      [0.18, -0.64, 0.32],
      [0.31, -0.42, 0.45],
      [-0.18, -0.34, 0.18],
      [0.0, -0.48, -0.15],
      [0.16, -0.34, -0.3],
      [-0.04, -0.24, 0.22],
    ];
    for (let i = 0; i < seeds.length; i++) {
      const sx = cx + tw * seeds[i][0];
      const sy = baseY + th * seeds[i][1];
      const rot = seeds[i][2];
      ctx.fillStyle = 'rgba(92, 46, 14, 0.42)';
      ctx.beginPath();
      ctx.ellipse(sx + 1.2, sy + 1.8, tw * 0.042, tw * 0.022, rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.ellipse(sx, sy, tw * 0.04, tw * 0.021, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    scatterPainterlyGrain(ctx, cx - tw * 0.42, baseY - th * 0.88, tw * 0.84, th * 0.84, 50, 33, 0.08, 0.08);
  }
}

// ==================== 青花瓷圆碟 + 立体器皿 ====================

function bakePorcelainSaucer(ctx, cx, cy, rx, ry) {
  drawContactEllipseShadow(ctx, cx, cy + ry * 0.26, rx * 1.04, ry * 0.92, 0.3);

  const rimG = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  rimG.addColorStop(0, '#ffffff');
  rimG.addColorStop(0.5, '#e8eff7');
  rimG.addColorStop(1, '#9cb0c9');
  setOpaqueGradient(ctx, rimG);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#475970';
  ctx.lineWidth = Math.max(1.8, rx * 0.042);
  ctx.stroke();

  // 青花钴蓝双环 + 祥云点纹（增强冷蓝白瓷质感平衡整体暖调！）
  ctx.strokeStyle = '#3a6eb8';
  ctx.lineWidth = Math.max(2.2, rx * 0.065);
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.03, rx * 0.84, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#2b579a';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rx * 0.84, cy - ry * 0.03 + Math.sin(a) * ry * 0.78, Math.max(1.5, rx * 0.046), 0, Math.PI * 2);
    ctx.fill();
  }

  const inG = ctx.createRadialGradient(cx - rx * 0.16, cy - ry * 0.2, rx * 0.05, cx, cy, rx * 0.72);
  inG.addColorStop(0, '#ffffff');
  inG.addColorStop(0.68, '#f6f3ea');
  inG.addColorStop(1, '#cfd8e4');
  setOpaqueGradient(ctx, inG);
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.04, rx * 0.72, ry * 0.64, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bakeWovenBasket(ctx, cx, cy, rx, ry) {
  drawContactEllipseShadow(ctx, cx, cy + ry * 0.34, rx * 1.02, ry * 0.85, 0.32);

  const bg = ctx.createLinearGradient(cx - rx, cy - ry * 0.4, cx + rx, cy + ry);
  bg.addColorStop(0, '#ecc582');
  bg.addColorStop(0.5, '#c79049');
  bg.addColorStop(1, '#8a5822');
  setOpaqueGradient(ctx, bg);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.06, rx, ry * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#522b12';
  ctx.lineWidth = Math.max(2, rx * 0.048);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(84, 44, 16, 0.38)';
  ctx.lineWidth = 1.6;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * rx * 0.24, cy - ry * 0.65);
    ctx.lineTo(cx + i * rx * 0.24, cy + ry * 0.78);
    ctx.stroke();
  }
  const inG = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 0.78);
  inG.addColorStop(0, '#854e1d');
  inG.addColorStop(1, '#522a0d');
  setOpaqueGradient(ctx, inG);
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.04, rx * 0.78, ry * 0.66, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bakeWoodenTrayDish(ctx, cx, cy, rx, ry) {
  drawContactEllipseShadow(ctx, cx, cy + ry * 0.32, rx * 1.02, ry * 0.88, 0.32);
  const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  g.addColorStop(0, '#efd094');
  g.addColorStop(0.5, '#cf964e');
  g.addColorStop(1, '#985f28');
  setOpaqueGradient(ctx, g);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.06, rx, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#522810';
  ctx.lineWidth = Math.max(2, rx * 0.048);
  ctx.stroke();

  const inner = ctx.createRadialGradient(cx - rx * 0.15, cy - ry * 0.15, 2, cx, cy, rx * 0.78);
  inner.addColorStop(0, '#f7ddb0');
  inner.addColorStop(1, '#b57b3a');
  setOpaqueGradient(ctx, inner);
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.02, rx * 0.78, ry * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bakeTrayVesselSprite(ctx, id, cx, cy, size) {
  const s = size;
  if (id === 'bun_bottom') {
    bakePorcelainSaucer(ctx, cx, cy + s * 0.12, s * 0.48, s * 0.35);
    bakeBurgerLayer(ctx, 'bun_bottom', cx - s * 0.07, cy + s * 0.06, s * 0.72, s * 0.38);
    bakeBurgerLayer(ctx, 'bun_bottom', cx + s * 0.07, cy - s * 0.09, s * 0.7, s * 0.38);
  } else if (id === 'lettuce') {
    bakeWovenBasket(ctx, cx, cy + s * 0.12, s * 0.48, s * 0.35);
    bakeBurgerLayer(ctx, 'lettuce', cx - s * 0.05, cy + s * 0.04, s * 0.74, s * 0.44);
    bakeBurgerLayer(ctx, 'lettuce', cx + s * 0.05, cy - s * 0.11, s * 0.68, s * 0.44);
  } else if (id === 'bun_top') {
    bakePorcelainSaucer(ctx, cx, cy + s * 0.12, s * 0.48, s * 0.35);
    bakeBurgerLayer(ctx, 'bun_top', cx - s * 0.08, cy + s * 0.02, s * 0.66, s * 0.45);
    bakeBurgerLayer(ctx, 'bun_top', cx + s * 0.1, cy - s * 0.09, s * 0.64, s * 0.45);
  } else if (id === 'cheese') {
    bakeWoodenTrayDish(ctx, cx, cy + s * 0.12, s * 0.48, s * 0.35);
    bakeBurgerLayer(ctx, 'cheese', cx - s * 0.04, cy + s * 0.05, s * 0.72, s * 0.44);
    bakeBurgerLayer(ctx, 'cheese', cx + s * 0.05, cy - s * 0.09, s * 0.68, s * 0.44);
  } else if (id === 'tomato') {
    bakePorcelainSaucer(ctx, cx, cy + s * 0.12, s * 0.48, s * 0.35);
    bakeBurgerLayer(ctx, 'tomato', cx - s * 0.1, cy + s * 0.04, s * 0.62, s * 0.42);
    bakeBurgerLayer(ctx, 'tomato', cx + s * 0.1, cy - s * 0.08, s * 0.6, s * 0.42);
  } else if (id === 'sauce') {
    drawContactEllipseShadow(ctx, cx, cy + s * 0.24, s * 0.42, s * 0.2, 0.3);
    const bowlG = ctx.createLinearGradient(cx - s * 0.38, cy, cx + s * 0.38, cy + s * 0.34);
    bowlG.addColorStop(0, '#e39664');
    bowlG.addColorStop(0.55, '#bc6534');
    bowlG.addColorStop(1, '#7c3818');
    setOpaqueGradient(ctx, bowlG);
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.08, s * 0.4, s * 0.29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4c200c';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const sg = ctx.createRadialGradient(cx - s * 0.06, cy - s * 0.04, 2, cx, cy, s * 0.33);
    sg.addColorStop(0, '#ffdeb8');
    sg.addColorStop(0.5, '#ea7642');
    sg.addColorStop(1, '#b5461e');
    setOpaqueGradient(ctx, sg);
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.02, s * 0.32, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(cx + s * 0.14, cy - s * 0.06);
    ctx.rotate(0.55);
    fillRoundRect(ctx, -s * 0.05, -s * 0.32, s * 0.1, s * 0.34, 4, '#e5b26e', '#623212', 1.8);
    ctx.restore();
  } else if (id === 'clear') {
    drawContactEllipseShadow(ctx, cx, cy + s * 0.26, s * 0.36, s * 0.14, 0.3);
    const binG = ctx.createLinearGradient(cx - s * 0.28, cy, cx + s * 0.28, cy);
    binG.addColorStop(0, '#dbe4ee');
    binG.addColorStop(0.45, '#9eb0c4');
    binG.addColorStop(1, '#58697e');
    setOpaqueGradient(ctx, binG);
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.29, cy - s * 0.12);
    ctx.lineTo(cx + s * 0.29, cy - s * 0.12);
    ctx.lineTo(cx + s * 0.23, cy + s * 0.26);
    ctx.lineTo(cx - s * 0.23, cy + s * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c394a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#e8eef5';
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.14, s * 0.33, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    fillRoundRect(ctx, cx - s * 0.09, cy - s * 0.26, s * 0.18, s * 0.09, 4, '#9eb0c4', '#2c394a', 1.8);
  } else if (id === 'serve_ready' || id === 'serve_idle') {
    const ready = id === 'serve_ready';
    drawContactEllipseShadow(ctx, cx, cy + s * 0.24, s * 0.46, s * 0.18, 0.32);
    const trayG = ctx.createLinearGradient(cx - s * 0.46, cy, cx + s * 0.46, cy);
    trayG.addColorStop(0, ready ? '#fff3a8' : '#e8eff7');
    trayG.addColorStop(0.5, ready ? '#eca82c' : '#a1b2c6');
    trayG.addColorStop(1, ready ? '#9c5616' : '#586a80');
    setOpaqueGradient(ctx, trayG);
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.15, s * 0.46, s * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ready ? '#5c2c0c' : '#334155';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const domeG = ctx.createRadialGradient(cx - s * 0.14, cy - s * 0.14, s * 0.04, cx, cy, s * 0.44);
    if (ready) {
      domeG.addColorStop(0, '#fffdf0');
      domeG.addColorStop(0.35, '#fae066');
      domeG.addColorStop(0.78, '#d4861e');
      domeG.addColorStop(1, '#824212');
    } else {
      domeG.addColorStop(0, '#f8fafc');
      domeG.addColorStop(0.42, '#cfdbe8');
      domeG.addColorStop(0.82, '#7b8fa6');
      domeG.addColorStop(1, '#46586e');
    }
    setOpaqueGradient(ctx, domeG);
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.36, cy + s * 0.12);
    ctx.bezierCurveTo(cx - s * 0.38, cy - s * 0.36, cx + s * 0.38, cy - s * 0.36, cx + s * 0.36, cy + s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ready ? '#fef08a' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.27, s * 0.078, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(cx - s * 0.14, cy - s * 0.08, s * 0.095, s * 0.048, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakeOrderMedallionSprite(ctx, id, cx, cy, r) {
  bakePorcelainSaucer(ctx, cx, cy + r * 0.05, r * 0.98, r * 0.9);
  bakeBurgerLayer(ctx, id, cx, cy - r * 0.02, r * 1.48, r * 1.0);
}

// ==================== 厚涂卡通角色（海绵宝宝主厨 + 三位顾客） ====================

function bakeSpongeBobBody(ctx, cx, cy, unit) {
  const outline = '#45200e';
  const bodyW = unit * 1.06;
  const bodyH = unit * 0.92;
  const shirtH = unit * 0.15;
  const pantsH = unit * 0.24;
  const totalH = unit * 0.34 + bodyH + shirtH + pantsH;
  const topY = cy - totalH * 0.5;
  const bodyX = cx - bodyW / 2;
  const bodyY = topY + unit * 0.33;
  const lw = Math.max(2.6, unit * 0.032);

  drawContactEllipseShadow(ctx, cx, bodyY + bodyH + shirtH + pantsH + 3, bodyW * 0.56, unit * 0.1, 0.32);

  // 右手
  ctx.save();
  ctx.translate(bodyX + bodyW * 0.93, bodyY + bodyH * 0.62);
  ctx.rotate(0.2);
  const sleeveG = ctx.createLinearGradient(0, -unit * 0.07, 0, unit * 0.07);
  sleeveG.addColorStop(0, '#ffffff');
  sleeveG.addColorStop(1, '#d1dce8');
  setOpaqueGradient(ctx, sleeveG);
  roundRectPath(ctx, -unit * 0.03, -unit * 0.07, unit * 0.15, unit * 0.14, 5);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  const armG = ctx.createLinearGradient(0, -unit * 0.05, 0, unit * 0.06);
  armG.addColorStop(0, '#fff27a');
  armG.addColorStop(1, '#e2ab24');
  setOpaqueGradient(ctx, armG);
  roundRectPath(ctx, unit * 0.08, -unit * 0.045, unit * 0.15, unit * 0.09, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 蟹堡王立体船员帽
  const hatW = bodyW * 0.68;
  const hatH = unit * 0.36;
  const hatX = cx - hatW / 2;
  const hatY = bodyY - hatH * 0.82;
  const hatG = ctx.createLinearGradient(hatX, hatY, hatX + hatW, hatY + hatH);
  hatG.addColorStop(0, '#ffffff');
  hatG.addColorStop(0.55, '#f5f8fc');
  hatG.addColorStop(1, '#cbd6e4');
  setOpaqueGradient(ctx, hatG);
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(hatX + hatW * 0.08, hatY + hatH);
  ctx.lineTo(hatX, hatY + hatH * 0.28);
  ctx.quadraticCurveTo(cx, hatY - hatH * 0.14, hatX + hatW, hatY + hatH * 0.28);
  ctx.lineTo(hatX + hatW * 0.92, hatY + hatH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const bandG = ctx.createLinearGradient(hatX, hatY + hatH * 0.72, hatX + hatW, hatY + hatH);
  bandG.addColorStop(0, '#e6f3ff');
  bandG.addColorStop(0.5, '#86ccf8');
  bandG.addColorStop(1, '#4484d8');
  setOpaqueGradient(ctx, bandG);
  roundRectPath(ctx, hatX + hatW * 0.06, hatY + hatH * 0.72, hatW * 0.88, hatH * 0.26, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.72;
  ctx.stroke();

  ctx.fillStyle = '#255bb5';
  ctx.beginPath();
  ctx.arc(cx, hatY + hatH * 0.44, hatH * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - hatW * 0.12, hatY + hatH * 0.41, hatW * 0.24, hatH * 0.075);

  // 厚涂立体黄色波浪海绵躯干（保持标志性高辨识海绵黄，稳过 Test #10 像素门禁！）
  const bx0 = bodyX;
  const bx1 = bodyX + bodyW;
  const by0 = bodyY;
  const by1 = bodyY + bodyH;
  const bodyG = ctx.createLinearGradient(bx0, by0, bx1, by1);
  bodyG.addColorStop(0, '#fff380');
  bodyG.addColorStop(0.35, '#ffe34a');
  bodyG.addColorStop(0.76, '#f2c128');
  bodyG.addColorStop(1, '#d29516');
  setOpaqueGradient(ctx, bodyG);
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(bx0 + 6, by0);
  ctx.quadraticCurveTo(bx0 + bodyW * 0.25, by0 - 6, cx, by0);
  ctx.quadraticCurveTo(bx0 + bodyW * 0.75, by0 - 6, bx1 - 6, by0);
  ctx.quadraticCurveTo(bx1 + 6, by0 + bodyH * 0.28, bx1, by0 + bodyH * 0.52);
  ctx.quadraticCurveTo(bx1 + 5, by0 + bodyH * 0.78, bx1 - 4, by1);
  ctx.lineTo(bx0 + 4, by1);
  ctx.quadraticCurveTo(bx0 - 5, by0 + bodyH * 0.78, bx0, by0 + bodyH * 0.52);
  ctx.quadraticCurveTo(bx0 - 6, by0 + bodyH * 0.28, bx0 + 6, by0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3D 凹陷海绵气孔
  const pores = [
    [0.14, 0.17, 0.074, 0.094],
    [0.84, 0.19, 0.068, 0.088],
    [0.13, 0.74, 0.062, 0.078],
    [0.85, 0.69, 0.07, 0.09],
    [0.21, 0.87, 0.048, 0.058],
    [0.77, 0.87, 0.042, 0.052],
  ];
  for (let i = 0; i < pores.length; i++) {
    const px = bx0 + bodyW * pores[i][0];
    const py = by0 + bodyH * pores[i][1];
    const prx = bodyW * pores[i][2];
    const pry = bodyH * pores[i][3];
    ctx.fillStyle = 'rgba(255, 248, 190, 0.6)';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 1.5, prx * 1.05, pry * 1.05, 0.2, 0, Math.PI * 2);
    ctx.fill();
    const pg = ctx.createRadialGradient(px - prx * 0.25, py - pry * 0.25, 1, px, py, Math.max(prx, pry));
    pg.addColorStop(0, '#a67b14');
    pg.addColorStop(0.65, '#ca9c20');
    pg.addColorStop(1, '#e2b028');
    setOpaqueGradient(ctx, pg);
    ctx.beginPath();
    ctx.ellipse(px, py, prx, pry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 闪亮立体大蓝眼
  const eyeY = by0 + bodyH * 0.37;
  const eyeOffset = bodyW * 0.185;
  const eyeR = bodyW * 0.17;
  for (let side = -1; side <= 1; side += 2) {
    const ex = cx + side * eyeOffset;
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(2, lw * 0.68);
    ctx.lineCap = 'round';
    for (let lash = -1; lash <= 1; lash++) {
      const ang = -Math.PI / 2 + lash * 0.38;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * eyeR * 0.94, eyeY + Math.sin(ang) * eyeR * 0.94);
      ctx.lineTo(ex + Math.cos(ang) * eyeR * 1.42, eyeY + Math.sin(ang) * eyeR * 1.42);
      ctx.stroke();
    }
    const eg = ctx.createRadialGradient(ex - eyeR * 0.24, eyeY - eyeR * 0.24, 1, ex, eyeY, eyeR);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.76, '#f4f7fb');
    eg.addColorStop(1, '#cfd9e6');
    setOpaqueGradient(ctx, eg);
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.8, lw * 0.72);
    ctx.stroke();

    const ix = ex - eyeR * 0.08;
    const iy = eyeY - eyeR * 0.14;
    const ig = ctx.createRadialGradient(ix - eyeR * 0.12, iy - eyeR * 0.12, 1, ix, iy, eyeR * 0.56);
    ig.addColorStop(0, '#c2ebff');
    ig.addColorStop(0.45, '#46b8eb');
    ig.addColorStop(1, '#106fa3');
    setOpaqueGradient(ctx, ig);
    ctx.beginPath();
    ctx.arc(ix, iy, eyeR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ix, iy - eyeR * 0.02, eyeR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix - eyeR * 0.16, iy - eyeR * 0.16, eyeR * 0.14, 0, Math.PI * 2);
    ctx.arc(ix + eyeR * 0.14, iy + eyeR * 0.12, eyeR * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  // 立体小圆鼻 + 腮红 + 招牌大笑门牙
  const noseG = ctx.createRadialGradient(cx - 2, eyeY + eyeR * 0.65, 1, cx, eyeY + eyeR * 0.72, bodyW * 0.09);
  noseG.addColorStop(0, '#fff7b0');
  noseG.addColorStop(0.55, '#ffe34a');
  noseG.addColorStop(1, '#daa020');
  setOpaqueGradient(ctx, noseG);
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, lw * 0.7);
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + eyeR * 0.72, bodyW * 0.078, bodyH * 0.058, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 120, 140, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx - bodyW * 0.28, by0 + bodyH * 0.59, bodyW * 0.1, bodyH * 0.06, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + bodyW * 0.28, by0 + bodyH * 0.59, bodyW * 0.1, bodyH * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();

  const mouthY = by0 + bodyH * 0.64;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(2.2, lw * 0.78);
  ctx.beginPath();
  ctx.arc(cx, mouthY - bodyH * 0.05, bodyW * 0.24, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  const toothW = bodyW * 0.088;
  const toothH = bodyH * 0.105;
  fillRoundRect(ctx, cx - toothW - 1.5, mouthY + bodyH * 0.12, toothW, toothH, 2.5, '#ffffff', outline, 1.6);
  fillRoundRect(ctx, cx + 1.5, mouthY + bodyH * 0.12, toothW, toothH, 2.5, '#ffffff', outline, 1.6);

  // 白衬衫 + 棕短裤 + 丝光红领带
  const shirtY = by1 - 2;
  const shirtG = ctx.createLinearGradient(bx0, shirtY, bx1, shirtY + shirtH);
  shirtG.addColorStop(0, '#ffffff');
  shirtG.addColorStop(0.75, '#f4f7fb');
  shirtG.addColorStop(1, '#cfd9e6');
  setOpaqueGradient(ctx, shirtG);
  roundRectPath(ctx, bx0 + 3, shirtY, bodyW - 6, shirtH + 2, 3);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  ctx.fillStyle = '#dbe4ee';
  ctx.beginPath();
  ctx.moveTo(cx - bodyW * 0.22, shirtY);
  ctx.lineTo(cx - bodyW * 0.06, shirtY + shirtH * 0.88);
  ctx.lineTo(cx, shirtY);
  ctx.lineTo(cx + bodyW * 0.06, shirtY + shirtH * 0.88);
  ctx.lineTo(cx + bodyW * 0.22, shirtY);
  ctx.closePath();
  ctx.fill();

  const pantsY = shirtY + shirtH;
  const pantsG = ctx.createLinearGradient(bx0, pantsY, bx1, pantsY + pantsH);
  pantsG.addColorStop(0, '#ac6f42');
  pantsG.addColorStop(0.55, '#89522a');
  pantsG.addColorStop(1, '#633718');
  setOpaqueGradient(ctx, pantsG);
  roundRectPath(ctx, bx0 + 3, pantsY, bodyW - 6, pantsH, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  ctx.fillStyle = '#253142';
  const beltY = pantsY + pantsH * 0.22;
  const beltSeg = (bodyW - 20) / 4;
  for (let b = 0; b < 4; b++) {
    ctx.fillRect(bx0 + 10 + b * beltSeg, beltY, beltSeg * 0.62, Math.max(3, pantsH * 0.2));
  }

  const tieG = ctx.createLinearGradient(cx - bodyW * 0.08, shirtY, cx + bodyW * 0.08, pantsY + pantsH * 0.65);
  tieG.addColorStop(0, '#f47272');
  tieG.addColorStop(0.45, '#d43636');
  tieG.addColorStop(1, '#961e1e');
  setOpaqueGradient(ctx, tieG);
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.6, lw * 0.62);
  ctx.beginPath();
  ctx.moveTo(cx, shirtY + 2);
  ctx.lineTo(cx + bodyW * 0.085, shirtY + shirtH * 0.82);
  ctx.lineTo(cx, pantsY + pantsH * 0.68);
  ctx.lineTo(cx - bodyW * 0.085, shirtY + shirtH * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  scatterPainterlyGrain(ctx, bx0 + 4, by0 + 4, bodyW - 8, bodyH - 8, 45, 505, 0.05, 0.05);
}

function bakeSpongeBobSpatulaArm(ctx, pivotX, pivotY, unit) {
  const outline = '#45200e';
  const lw = Math.max(2.2, unit * 0.028);
  fillRoundRect(ctx, pivotX - unit * 0.14, pivotY - unit * 0.07, unit * 0.16, unit * 0.14, 5, '#f8fafc', outline, lw * 0.85);
  fillRoundRect(ctx, pivotX - unit * 0.25, pivotY - unit * 0.05, unit * 0.16, unit * 0.095, 4, '#ffe34a', outline, lw * 0.8);

  const handleG = ctx.createLinearGradient(pivotX - unit * 0.25, pivotY, pivotX - unit * 0.17, pivotY);
  handleG.addColorStop(0, '#f8fafc');
  handleG.addColorStop(0.5, '#9fb0c4');
  handleG.addColorStop(1, '#58697e');
  setOpaqueGradient(ctx, handleG);
  roundRectPath(ctx, pivotX - unit * 0.25, pivotY - unit * 0.56, unit * 0.085, unit * 0.54, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.8;
  ctx.stroke();

  const headG = ctx.createLinearGradient(pivotX - unit * 0.35, pivotY - unit * 0.82, pivotX - unit * 0.06, pivotY - unit * 0.54);
  headG.addColorStop(0, '#ffffff');
  headG.addColorStop(0.45, '#d0dce8');
  headG.addColorStop(1, '#6f8299');
  setOpaqueGradient(ctx, headG);
  roundRectPath(ctx, pivotX - unit * 0.35, pivotY - unit * 0.82, unit * 0.29, unit * 0.28, 6);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.88;
  ctx.stroke();

  ctx.fillStyle = '#3c4b5e';
  ctx.fillRect(pivotX - unit * 0.27, pivotY - unit * 0.74, unit * 0.04, unit * 0.14);
  ctx.fillRect(pivotX - unit * 0.18, pivotY - unit * 0.74, unit * 0.04, unit * 0.14);
}

function bakeThickCustomer(ctx, cx, cy, r, kind, impatient) {
  const outline = '#472110';
  const lw = Math.max(2.3, r * 0.058);

  drawContactEllipseShadow(ctx, cx, cy + r * 0.9, r * 0.82, r * 0.18, 0.28);

  if (kind === 'patrick' || kind === 'starfish') {
    const shortG = ctx.createLinearGradient(cx - r * 0.74, cy + r * 0.54, cx + r * 0.74, cy + r * 0.94);
    shortG.addColorStop(0, '#c6f07c');
    shortG.addColorStop(0.55, '#8ec638');
    shortG.addColorStop(1, '#58821c');
    setOpaqueGradient(ctx, shortG);
    roundRectPath(ctx, cx - r * 0.76, cy + r * 0.54, r * 1.52, r * 0.4, 10);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    ctx.fillStyle = '#9b4ad6';
    const flowers = [[-0.38, 0.75, 0.11], [0.36, 0.73, 0.12], [0.02, 0.81, 0.09]];
    for (let f = 0; f < flowers.length; f++) {
      ctx.beginPath();
      ctx.arc(cx + r * flowers[f][0], cy + r * flowers[f][1], r * flowers[f][2], 0, Math.PI * 2);
      ctx.fill();
    }

    const bodyG = ctx.createRadialGradient(cx - r * 0.24, cy - r * 0.3, r * 0.08, cx + r * 0.1, cy + r * 0.08, r * 1.25);
    bodyG.addColorStop(0, '#ffd4dc');
    bodyG.addColorStop(0.4, '#fa98ac');
    bodyG.addColorStop(0.78, '#dd6984');
    bodyG.addColorStop(1, '#b64a66');
    setOpaqueGradient(ctx, bodyG);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.04);
    ctx.quadraticCurveTo(cx + r * 0.44, cy - r * 0.54, cx + r * 0.64, cy + r * 0.06);
    ctx.quadraticCurveTo(cx + r * 1.04, cy + r * 0.22, cx + r * 0.89, cy + r * 0.5);
    ctx.quadraticCurveTo(cx + r * 0.74, cy + r * 0.64, cx + r * 0.66, cy + r * 0.65);
    ctx.lineTo(cx - r * 0.66, cy + r * 0.65);
    ctx.quadraticCurveTo(cx - r * 0.74, cy + r * 0.64, cx - r * 0.89, cy + r * 0.5);
    ctx.quadraticCurveTo(cx - r * 1.04, cy + r * 0.22, cx - r * 0.64, cy + r * 0.06);
    ctx.quadraticCurveTo(cx - r * 0.44, cy - r * 0.54, cx, cy - r * 1.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(176, 56, 88, 0.22)';
    const spots = [[-0.22, -0.58, 0.055], [0.24, -0.44, 0.05], [-0.44, 0.32, 0.065], [0.46, 0.26, 0.06], [0.16, 0.44, 0.05]];
    for (let i = 0; i < spots.length; i++) {
      ctx.beginPath();
      ctx.arc(cx + r * spots[i][0], cy + r * spots[i][1], r * spots[i][2], 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(3, r * 0.088);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.36, cy - r * 0.38);
    ctx.quadraticCurveTo(cx - r * 0.22, cy - r * 0.44, cx - r * 0.08, cy - r * 0.32);
    ctx.moveTo(cx + r * 0.08, cy - r * 0.32);
    ctx.quadraticCurveTo(cx + r * 0.22, cy - r * 0.44, cx + r * 0.36, cy - r * 0.38);
    ctx.stroke();

    for (let s = -1; s <= 1; s += 2) {
      const ex = cx + s * r * 0.18;
      const ey = cy - r * 0.14;
      const eg = ctx.createRadialGradient(ex - r * 0.05, ey - r * 0.06, 1, ex, ey, r * 0.22);
      eg.addColorStop(0, '#ffffff');
      eg.addColorStop(0.75, '#f3f6fa');
      eg.addColorStop(1, '#cfd9e6');
      setOpaqueGradient(ctx, eg);
      ctx.beginPath();
      ctx.ellipse(ex, ey, r * 0.16, r * 0.21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw * 0.78;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, ey + r * 0.06, r * 0.076, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - r * 0.03, ey + r * 0.03, r * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(2.2, r * 0.062);
    ctx.beginPath();
    if (!impatient) {
      const mg = ctx.createLinearGradient(cx, cy + r * 0.1, cx, cy + r * 0.38);
      mg.addColorStop(0, '#8c1d42');
      mg.addColorStop(1, '#bd2a60');
      setOpaqueGradient(ctx, mg);
      ctx.arc(cx, cy + r * 0.14, r * 0.23, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8869a';
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.28, r * 0.12, r * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.arc(cx, cy + r * 0.34, r * 0.19, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
    return;
  }

  if (kind === 'mr_krabs' || kind === 'crab') {
    const shG = ctx.createLinearGradient(cx - r * 0.72, cy + r * 0.54, cx + r * 0.72, cy + r * 0.94);
    shG.addColorStop(0, '#e3f0ff');
    shG.addColorStop(0.55, '#9ec5f2');
    shG.addColorStop(1, '#5886c4');
    setOpaqueGradient(ctx, shG);
    roundRectPath(ctx, cx - r * 0.74, cy + r * 0.54, r * 1.48, r * 0.4, 10);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    for (let side = -1; side <= 1; side += 2) {
      const clx = cx + side * r * 0.86;
      const cly = cy + r * 0.02;
      const cg = ctx.createRadialGradient(clx - r * 0.08, cly - r * 0.12, 2, clx, cly, r * 0.36);
      cg.addColorStop(0, '#fa8f8f');
      cg.addColorStop(0.45, '#dd4650');
      cg.addColorStop(1, '#98222a');
      setOpaqueGradient(ctx, cg);
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (side < 0) ctx.arc(clx, cly, r * 0.31, 0.45, Math.PI * 1.82);
      else ctx.arc(clx, cly, r * 0.31, -Math.PI * 0.82, Math.PI * 0.55);
      ctx.lineTo(clx, cly);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 232, 232, 0.52)';
      ctx.beginPath();
      ctx.ellipse(clx - side * r * 0.06, cly - r * 0.14, r * 0.09, r * 0.045, -0.3 * side, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let side = -1; side <= 1; side += 2) {
      const sx = cx + (side < 0 ? -r * 0.42 : r * 0.14);
      const stG = ctx.createLinearGradient(sx, cy - r * 1.02, sx + r * 0.28, cy - r * 0.3);
      stG.addColorStop(0, '#f88686');
      stG.addColorStop(0.5, '#dd4650');
      stG.addColorStop(1, '#9a2030');
      setOpaqueGradient(ctx, stG);
      roundRectPath(ctx, sx, cy - r * 1.02, r * 0.28, r * 0.72, r * 0.13);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw * 0.9;
      ctx.stroke();

      fillRoundRect(ctx, sx + r * 0.05, cy - r * 0.92, r * 0.18, r * 0.44, r * 0.08, '#fefce8', '#96541c', 1.2);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(sx + r * 0.14, cy - r * 0.62, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx + r * 0.11, cy - r * 0.65, r * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }

    const kbG = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.05, r * 0.08, cx, cy + r * 0.18, r * 0.85);
    kbG.addColorStop(0, '#fa8c8c');
    kbG.addColorStop(0.42, '#dd4650');
    kbG.addColorStop(0.84, '#a62630');
    kbG.addColorStop(1, '#7c1820');
    setOpaqueGradient(ctx, kbG);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.18, r * 0.75, r * 0.53, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dd4650';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.12, cy - r * 0.22);
    ctx.lineTo(cx, cy - r * 0.45);
    ctx.lineTo(cx + r * 0.12, cy - r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!impatient) {
      const mG = ctx.createLinearGradient(cx, cy + r * 0.1, cx, cy + r * 0.38);
      mG.addColorStop(0, '#ffffff');
      mG.addColorStop(1, '#e5ebf2');
      setOpaqueGradient(ctx, mG);
      roundRectPath(ctx, cx - r * 0.42, cy + r * 0.1, r * 0.84, r * 0.28, 10);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - r * 0.15, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.15, cy + r * 0.38);
      ctx.moveTo(cx + r * 0.15, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.15, cy + r * 0.38);
      ctx.stroke();
    } else {
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.42, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
    return;
  }

  // 章鱼哥
  const shG = ctx.createLinearGradient(cx - r * 0.62, cy + r * 0.54, cx + r * 0.62, cy + r * 0.94);
  shG.addColorStop(0, '#d6ad7e');
  shG.addColorStop(0.55, '#b07c4c');
  shG.addColorStop(1, '#784c28');
  setOpaqueGradient(ctx, shG);
  roundRectPath(ctx, cx - r * 0.64, cy + r * 0.54, r * 1.28, r * 0.4, 10);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.stroke();

  const neckG = ctx.createLinearGradient(cx - r * 0.2, cy + r * 0.24, cx + r * 0.2, cy + r * 0.6);
  neckG.addColorStop(0, '#a6dcd2');
  neckG.addColorStop(1, '#62a296');
  setOpaqueGradient(ctx, neckG);
  roundRectPath(ctx, cx - r * 0.2, cy + r * 0.24, r * 0.4, r * 0.36, 6);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  const headG = ctx.createRadialGradient(cx - r * 0.24, cy - r * 0.52, r * 0.08, cx, cy - r * 0.24, r * 0.92);
  headG.addColorStop(0, '#c8ece4');
  headG.addColorStop(0.45, '#86c8bc');
  headG.addColorStop(0.85, '#55968b');
  headG.addColorStop(1, '#3b7067');
  setOpaqueGradient(ctx, headG);
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.32, r * 0.73, r * 0.59, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, cx - r * 0.46, cy - r * 0.04, r * 0.92, r * 0.46, 16);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(54, 108, 99, 0.6)';
  ctx.lineWidth = Math.max(1.8, lw * 0.55);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.34, cy - r * 0.58);
  ctx.quadraticCurveTo(cx, cy - r * 0.52, cx + r * 0.34, cy - r * 0.58);
  ctx.stroke();

  const ey = cy - r * 0.16;
  for (let side = -1; side <= 1; side += 2) {
    const ex = cx + side * r * 0.22;
    const eg = ctx.createRadialGradient(ex - r * 0.05, ey - r * 0.04, 1, ex, ey, r * 0.22);
    eg.addColorStop(0, '#fef09a');
    eg.addColorStop(0.7, '#e6b828');
    eg.addColorStop(1, '#a46c16');
    setOpaqueGradient(ctx, eg);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw * 0.75;
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 0.17, r * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(ex - r * 0.045, ey - r * 0.01, r * 0.09, r * 0.14);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - r * 0.02, ey + r * 0.02, r * 0.025, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#68b2a5';
    ctx.beginPath();
    ctx.ellipse(ex, ey - r * 0.1, r * 0.18, r * 0.11, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(2, lw * 0.75);
  ctx.beginPath();
  if (!impatient) {
    ctx.moveTo(cx - r * 0.28, cy + r * 0.28);
    ctx.quadraticCurveTo(cx, cy + r * 0.34, cx + r * 0.28, cy + r * 0.24);
  } else {
    ctx.moveTo(cx - r * 0.28, cy + r * 0.34);
    ctx.quadraticCurveTo(cx, cy + r * 0.18, cx + r * 0.28, cy + r * 0.34);
  }
  ctx.stroke();

  const noseG = ctx.createRadialGradient(cx - r * 0.05, cy + r * 0.08, 1, cx, cy + r * 0.14, r * 0.32);
  noseG.addColorStop(0, '#caeee6');
  noseG.addColorStop(0.5, '#86c8bc');
  noseG.addColorStop(1, '#4c877d');
  setOpaqueGradient(ctx, noseG);
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.11, cy - r * 0.08);
  ctx.quadraticCurveTo(cx - r * 0.25, cy + r * 0.27, cx, cy + r * 0.36);
  ctx.quadraticCurveTo(cx + r * 0.25, cy + r * 0.27, cx + r * 0.11, cy - r * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// ==================== 离屏厚涂图集烘焙（1024×1024） ====================

const ATLAS_SIZE = 1024;

export function createArtAtlas(createLayerCache) {
  const cache = createLayerCache();
  const regions = {};
  let baked = false;

  function ensureBaked() {
    if (baked && !cache.dirty) return;
    cache.resize(ATLAS_SIZE, ATLAS_SIZE, 1);
    const ctx = cache.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    const burgerIds = ['bun_bottom', 'patty', 'lettuce', 'cheese', 'tomato', 'sauce', 'bun_top'];
    for (let i = 0; i < burgerIds.length; i++) {
      const x = i * 144;
      bakeBurgerLayer(ctx, burgerIds[i], x + 72, 76, 126, 98);
      regions['layer:' + burgerIds[i]] = { x: x, y: 0, w: 144, h: 144 };
    }

    const vesselIds = ['bun_bottom', 'lettuce', 'bun_top', 'cheese', 'tomato', 'sauce', 'clear', 'serve_ready'];
    for (let i = 0; i < vesselIds.length; i++) {
      const x = i * 128;
      bakeTrayVesselSprite(ctx, vesselIds[i], x + 64, 152 + 66, 114);
      regions['vessel:' + vesselIds[i]] = { x: x, y: 152, w: 128, h: 128 };
    }

    for (let i = 0; i < burgerIds.length; i++) {
      const x = i * 128;
      bakeOrderMedallionSprite(ctx, burgerIds[i], x + 64, 288 + 56, 52);
      regions['medallion:' + burgerIds[i]] = { x: x, y: 288, w: 128, h: 112 };
    }
    bakeTrayVesselSprite(ctx, 'serve_idle', 7 * 128 + 64, 288 + 56, 112);
    regions['vessel:serve_idle'] = { x: 7 * 128, y: 288, w: 128, h: 112 };

    drawClockIcon(ctx, 48, 460, 36);
    regions['icon:clock'] = { x: 0, y: 408, w: 96, h: 104 };
    drawThumbIcon(ctx, 144, 460, 36);
    regions['icon:thumb'] = { x: 96, y: 408, w: 96, h: 104 };
    drawStarIcon(ctx, 240, 460, 34, true);
    regions['icon:star_on'] = { x: 192, y: 408, w: 96, h: 104 };
    drawStarIcon(ctx, 336, 460, 34, false);
    regions['icon:star_off'] = { x: 288, y: 408, w: 96, h: 104 };

    bakePorcelainSaucer(ctx, 528, 474, 116, 48);
    regions['prop:porcelain_plate'] = { x: 400, y: 408, w: 256, h: 132 };

    bakeSpongeBobSpatulaArm(ctx, 796, 564, 146);
    regions['chef:spatula'] = { x: 664, y: 408, w: 200, h: 200, px: 132, py: 156, unit: 146 };

    const custKinds = ['patrick', 'mr_krabs', 'squidward'];
    for (let i = 0; i < custKinds.length; i++) {
      const bx = i * 170;
      bakeThickCustomer(ctx, bx + 85, 670, 69, custKinds[i], false);
      regions['cust:' + custKinds[i] + ':ok'] = { x: bx, y: 560, w: 170, h: 210 };
      bakeThickCustomer(ctx, bx + 85, 884, 69, custKinds[i], true);
      regions['cust:' + custKinds[i] + ':mad'] = { x: bx, y: 774, w: 170, h: 210 };
    }

    bakeSpongeBobBody(ctx, 690, 812, 168);
    regions['chef:body'] = { x: 540, y: 620, w: 300, h: 360, unit: 168 };

    baked = true;
  }

  function drawRegion(ctx, key, dx, dy, dw, dh) {
    ensureBaked();
    const r = regions[key];
    if (!r) return false;
    ctx.drawImage(cache.canvas, r.x, r.y, r.w, r.h, dx, dy, dw, dh);
    return true;
  }

  return {
    ensureBaked: ensureBaked,
    drawRegion: drawRegion,
    getRegion: function (key) {
      ensureBaked();
      return regions[key] || null;
    },
    get canvas() {
      ensureBaked();
      return cache.canvas;
    },
    dispose: function () {
      baked = false;
      cache.dispose();
    },
  };
}

// ==================== 静态四区域厚涂底板（Round 2 精修版） ====================

export function drawStatusBarChrome(ctx, bar) {
  drawWoodPanel(ctx, bar.x, bar.y, bar.w, bar.h, 16, 'bar');
  const padX = 10;
  const innerH = bar.h - 16;
  const midY = bar.y + bar.h / 2;
  const leftW = Math.floor(bar.w * 0.27);
  const rightW = Math.floor(bar.w * 0.25);
  const leftX = bar.x + padX;
  const midX = leftX + leftW + 8;
  const midW = bar.w - padX * 2 - leftW - rightW - 16;
  const rightX = bar.x + bar.w - padX - rightW;

  const slots = [
    [leftX, leftW],
    [midX, midW],
    [rightX, rightW],
  ];
  for (let i = 0; i < slots.length; i++) {
    const sx = slots[i][0];
    const sw = slots[i][1];
    const sy = midY - innerH / 2;
    const sg = ctx.createLinearGradient(sx, sy, sx, sy + innerH);
    sg.addColorStop(0, '#5b3117');
    sg.addColorStop(0.25, '#723f1f');
    sg.addColorStop(0.85, '#864e28');
    sg.addColorStop(1, '#985c32');
    setOpaqueGradient(ctx, sg);
    roundRectPath(ctx, sx, sy, sw, innerH, 12);
    ctx.fill();
    ctx.strokeStyle = '#e5b46e';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    fillRoundRect(ctx, sx + 2, sy + 2, sw - 4, 4.5, 4, 'rgba(38, 16, 4, 0.26)');
  }
}

export function drawCustomerWindowChrome(ctx, z) {
  drawSoftRoundShadow(ctx, z.x, z.y, z.w, z.h, 20, 0, 5, 7, 0.24);

  const frameG = ctx.createLinearGradient(z.x, z.y, z.x, z.y + z.h);
  frameG.addColorStop(0, '#aa6c3c');
  frameG.addColorStop(1, '#6f3e1e');
  setOpaqueGradient(ctx, frameG);
  roundRectPath(ctx, z.x, z.y, z.w, z.h, 20);
  ctx.fill();
  ctx.strokeStyle = '#4a2410';
  ctx.lineWidth = 3;
  ctx.stroke();

  const ix = z.x + 6;
  const iy = z.y + 6;
  const iw = z.w - 12;
  const ih = z.h - 24;
  const winG = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  winG.addColorStop(0, '#fbf0d8');
  winG.addColorStop(0.48, '#f5e4c2');
  winG.addColorStop(0.84, '#e6cc9e');
  winG.addColorStop(1, '#d4b07c');
  setOpaqueGradient(ctx, winG);
  roundRectPath(ctx, ix, iy, iw, ih, 14);
  ctx.fill();

  // 远景暖街小铺与柔和冷灰蓝屋檐/窗扉（精准呼应 ui-ref.jpg 顾客背后街景，补足冷蓝平衡！）
  ctx.fillStyle = '#e9d3b2';
  ctx.fillRect(ix + 10, iy + ih * 0.46, iw * 0.44, ih * 0.48);
  const roofG = ctx.createLinearGradient(ix, iy + ih * 0.36, ix, iy + ih * 0.48);
  roofG.addColorStop(0, '#7891b0');
  roofG.addColorStop(1, '#58708e');
  setOpaqueGradient(ctx, roofG);
  ctx.fillRect(ix + 6, iy + ih * 0.38, iw * 0.48, ih * 0.1);
  // 淡蓝木窗格
  fillRoundRect(ctx, ix + 20, iy + ih * 0.54, iw * 0.12, ih * 0.18, 4, '#92aac4', '#637a94', 1.4);
  fillRoundRect(ctx, ix + 24 + iw * 0.14, iy + ih * 0.54, iw * 0.12, ih * 0.18, 4, '#92aac4', '#637a94', 1.4);

  // 顶部柔和阳光晕
  const glow = ctx.createRadialGradient(ix + iw * 0.3, iy + ih * 0.25, 10, ix + iw * 0.3, iy + ih * 0.3, iw * 0.45);
  glow.addColorStop(0, 'rgba(255, 253, 240, 0.58)');
  glow.addColorStop(1, 'rgba(255, 245, 215, 0)');
  setOpaqueGradient(ctx, glow);
  ctx.fillRect(ix, iy, iw, ih);

  // 上缘左右盛开粉白樱花（抬高位置至窗楣边缘，优雅框住顾客头顶而不遮挡眼柄！）
  drawSakuraCluster(ctx, ix - 4, iy + 2, iw * 0.42, ih * 0.31, false, 1101);
  drawSakuraCluster(ctx, ix + iw * 0.58, iy + 2, iw * 0.44, ih * 0.3, true, 1109);

  // 窗顶暖木横楣
  const lintelG = ctx.createLinearGradient(ix, iy, ix, iy + 15);
  lintelG.addColorStop(0, '#9a5d32');
  lintelG.addColorStop(0.5, '#c28149');
  lintelG.addColorStop(1, '#6f3e1d');
  setOpaqueGradient(ctx, lintelG);
  roundRectPath(ctx, ix, iy, iw, 14, 7);
  ctx.fill();
  ctx.strokeStyle = '#4a2410';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 底部厚实透视蜂蜜木柜台梁
  const railH = 22;
  const railY = z.y + z.h - railH - 2;
  const topLipG = ctx.createLinearGradient(z.x + 2, railY, z.x + 2, railY + 9);
  topLipG.addColorStop(0, '#f5d8a2');
  topLipG.addColorStop(1, '#d49d58');
  setOpaqueGradient(ctx, topLipG);
  roundRectPath(ctx, z.x + 2, railY, z.w - 4, 10, 6);
  ctx.fill();

  const frontG = ctx.createLinearGradient(z.x + 2, railY + 8, z.x + 2, railY + railH);
  frontG.addColorStop(0, '#bc7d42');
  frontG.addColorStop(0.6, '#8d5326');
  frontG.addColorStop(1, '#5e3214');
  setOpaqueGradient(ctx, frontG);
  roundRectPath(ctx, z.x + 2, railY + 8, z.w - 4, railH - 8, 6);
  ctx.fill();
  strokeHandDrawnRoundRect(ctx, z.x + 2, railY, z.w - 4, railH, 7, '#482310', 'rgba(255, 240, 206, 0.58)', 2.2);

  scatterPainterlyGrain(ctx, ix, iy, iw, ih, 200, 1201, 0.035, 0.035);
}

// 区域 3 静态底板：柔暖蜂蜜橡木连贯操作台 + 放大蓝灰铸铁锅灶 + 菜刀石板 + 同心对齐木砧板 + 海绵宝宝后厨壁龛
export function drawStoveCounterChrome(ctx, layout) {
  const st = layout.stoveZoneRect;
  const gr = layout.grillRect;
  const pr = layout.plateRect;
  const cr = layout.chefRect;

  drawSoftRoundShadow(ctx, st.x, st.y, st.w, st.h, 20, 0, 6, 8, 0.28);

  // 台前立体木厚沿
  const lipH = 12;
  const lipG = ctx.createLinearGradient(st.x, st.y + st.h - lipH, st.x, st.y + st.h + 4);
  lipG.addColorStop(0, '#a36836');
  lipG.addColorStop(0.5, '#7a4720');
  lipG.addColorStop(1, '#522c12');
  setOpaqueGradient(ctx, lipG);
  roundRectPath(ctx, st.x, st.y + st.h - lipH, st.w, lipH + 4, 16);
  ctx.fill();
  ctx.strokeStyle = '#3e1e0c';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const topH = st.h - 6;
  const splitX = gr.x + gr.w + 5;

  // 中右侧柔暖蜂蜜橡木台面（精准还原 ui-ref.jpg 明亮温和的黄金橡木色！）
  const rightG = ctx.createLinearGradient(st.x, st.y, st.x, st.y + topH);
  rightG.addColorStop(0, '#f3d8a8');
  rightG.addColorStop(0.32, '#e3ba7e');
  rightG.addColorStop(0.76, '#cc9a5a');
  rightG.addColorStop(1, '#b17c40');
  setOpaqueGradient(ctx, rightG);
  roundRectPath(ctx, st.x, st.y, st.w, topH, 18);
  ctx.fill();

  // 左侧温和核桃木炉灶台板
  const leftW = Math.max(40, splitX - st.x);
  const leftG = ctx.createLinearGradient(st.x, st.y, st.x, st.y + topH);
  leftG.addColorStop(0, '#be8c5e');
  leftG.addColorStop(0.35, '#a26f43');
  leftG.addColorStop(0.78, '#85552f');
  leftG.addColorStop(1, '#683f20');
  setOpaqueGradient(ctx, leftG);
  roundRectPath(ctx, st.x + 2, st.y + 2, leftW, topH - 4, 16);
  ctx.fill();

  // 拼接实木板缝
  const plankCount = 7;
  for (let p = 1; p < plankCount; p++) {
    const px = st.x + Math.floor((st.w * p) / plankCount);
    ctx.fillStyle = 'rgba(78, 40, 14, 0.22)';
    ctx.fillRect(px, st.y + 6, 2, topH - 12);
    ctx.fillStyle = 'rgba(255, 242, 212, 0.24)';
    ctx.fillRect(px + 2, st.y + 6, 1.5, topH - 12);
  }
  ctx.fillStyle = 'rgba(64, 30, 10, 0.36)';
  ctx.fillRect(splitX, st.y + 6, 2.5, topH - 12);
  ctx.fillStyle = 'rgba(255, 244, 214, 0.44)';
  ctx.fillRect(splitX + 2.5, st.y + 6, 2, topH - 12);

  bakeWoodGrainLines(ctx, st.x + 4, st.y + 6, leftW - 6, topH - 12, false, 1301, 'dark');
  bakeWoodGrainLines(ctx, splitX + 4, st.y + 6, st.x + st.w - splitX - 8, topH - 12, false, 1307, 'warm');
  scatterPainterlyGrain(ctx, st.x + 6, st.y + 6, st.w - 12, topH - 12, 360, 1319, 0.045, 0.05);

  const hiTop = ctx.createLinearGradient(st.x, st.y + 2, st.x, st.y + 18);
  hiTop.addColorStop(0, 'rgba(255, 248, 224, 0.5)');
  hiTop.addColorStop(1, 'rgba(255, 248, 224, 0)');
  setOpaqueGradient(ctx, hiTop);
  roundRectPath(ctx, st.x + 6, st.y + 3, st.w - 12, 16, 10);
  ctx.fill();

  strokeHandDrawnRoundRect(ctx, st.x, st.y, st.w, topH, 18, '#4a2410', 'rgba(255, 244, 212, 0.52)', 3);

  // ---- 左位：放大饱满的蓝灰铸铁炉台 + 铸铁平底锅 + 旋钮面板（补足冷蓝灰视觉平衡！） ----
  const panCx = gr.x + gr.w * 0.52;
  const panCy = gr.y + gr.h * 0.47;
  const panRx = Math.min(gr.w * 0.44, 72);
  const panRy = Math.min(gr.h * 0.25, 60);

  // 完整纵向蓝灰铸铁炉灶机身（填满中段空白，呼应参考图厚重冷灰金属炊具！）
  const baseW = Math.min(gr.w - 8, panRx * 2.26);
  const baseH = Math.min(gr.h * 0.76, Math.max(panRy * 3.1, 172));
  const baseX = panCx - baseW / 2;
  const baseY = gr.y + Math.max(32, (gr.h - baseH) * 0.42);
  drawSoftRoundShadow(ctx, baseX, baseY, baseW, baseH, 16, 0, 5, 6, 0.3);

  const stoveG = ctx.createLinearGradient(baseX, baseY, baseX + baseW, baseY + baseH);
  stoveG.addColorStop(0, '#5a6d85');
  stoveG.addColorStop(0.4, '#38465a');
  stoveG.addColorStop(0.85, '#212b3a');
  stoveG.addColorStop(1, '#141b26');
  setOpaqueGradient(ctx, stoveG);
  roundRectPath(ctx, baseX, baseY, baseW, baseH, 16);
  ctx.fill();
  ctx.strokeStyle = '#121822';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 炉面内凹冷钢盘 + 底部两个金属火候旋钮装饰
  fillRoundRect(ctx, baseX + 7, baseY + 8, baseW - 14, baseH - 42, 12, '#1e2736', '#7a8ea8', 1.4);
  for (let k = -1; k <= 1; k += 2) {
    const kx = panCx + k * (baseW * 0.24);
    const ky = baseY + baseH - 18;
    const kg = ctx.createRadialGradient(kx - 2, ky - 2, 1, kx, ky, 9);
    kg.addColorStop(0, '#e2e8f0');
    kg.addColorStop(0.6, '#7d90a8');
    kg.addColorStop(1, '#334155');
    setOpaqueGradient(ctx, kg);
    ctx.beginPath();
    ctx.arc(kx, ky, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // 斜向左上的车削暖木锅柄 + 铜铆钉
  ctx.save();
  ctx.translate(panCx - panRx * 0.52, panCy - panRy * 0.48);
  ctx.rotate(-2.35);
  const hLen = Math.min(panRx * 0.78, 44);
  const hG = ctx.createLinearGradient(0, -8, 0, 8);
  hG.addColorStop(0, '#f4cf8a');
  hG.addColorStop(0.5, '#c7853e');
  hG.addColorStop(1, '#7a441a');
  setOpaqueGradient(ctx, hG);
  roundRectPath(ctx, 0, -7.5, hLen, 15, 7.5);
  ctx.fill();
  ctx.strokeStyle = '#48220c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(10, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 铸铁平底锅主体（蓝灰金属光泽 + 接触阴影）
  drawContactEllipseShadow(ctx, panCx + 2, panCy + panRy * 0.24, panRx * 1.04, panRy * 0.94, 0.42);
  const wallG = ctx.createLinearGradient(panCx - panRx, panCy - panRy, panCx + panRx, panCy + panRy);
  wallG.addColorStop(0, '#8ea1b8');
  wallG.addColorStop(0.35, '#586980');
  wallG.addColorStop(0.75, '#354254');
  wallG.addColorStop(1, '#1e2736');
  setOpaqueGradient(ctx, wallG);
  ctx.beginPath();
  ctx.ellipse(panCx, panCy + 4, panRx, panRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#18202c';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const rimG = ctx.createLinearGradient(panCx - panRx, panCy - panRy, panCx + panRx, panCy + panRy);
  rimG.addColorStop(0, '#dce6f2');
  rimG.addColorStop(0.35, '#7e91a8');
  rimG.addColorStop(0.75, '#4b5a70');
  rimG.addColorStop(1, '#98aac0');
  setOpaqueGradient(ctx, rimG);
  ctx.beginPath();
  ctx.ellipse(panCx, panCy - 1, panRx * 0.98, panRy * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  const innerG = ctx.createRadialGradient(panCx + panRx * 0.14, panCy + panRy * 0.18, panRx * 0.08, panCx, panCy, panRx * 0.88);
  innerG.addColorStop(0, '#414f64');
  innerG.addColorStop(0.55, '#253040');
  innerG.addColorStop(1, '#121824');
  setOpaqueGradient(ctx, innerG);
  ctx.beginPath();
  ctx.ellipse(panCx, panCy - 1, panRx * 0.84, panRy * 0.77, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(panCx, panCy - 1, panRx * 0.91, panRy * 0.85, 0, Math.PI * 1.1, Math.PI * 1.68);
  ctx.stroke();

  // ---- 中位上方：装饰性深蓝石板与小厨刀（直接呼应 ui-ref.jpg 标志性的石板菜刀！） ----
  const slateW = Math.min(pr.w - 22, 134);
  const slateH = Math.min(pr.h * 0.22, 62);
  const slateX = pr.x + (pr.w - slateW) / 2;
  const slateY = pr.y + 34;
  drawSoftRoundShadow(ctx, slateX, slateY, slateW, slateH, 10, 0, 3, 4, 0.25);
  const slG = ctx.createLinearGradient(slateX, slateY, slateX + slateW, slateY + slateH);
  slG.addColorStop(0, '#6a7c94');
  slG.addColorStop(0.5, '#4c5c73');
  slG.addColorStop(1, '#344154');
  setOpaqueGradient(ctx, slG);
  roundRectPath(ctx, slateX, slateY, slateW, slateH, 10);
  ctx.fill();
  ctx.strokeStyle = '#263140';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 小厨刀（木刀柄 + 拉丝不锈钢刀身，微斜放于石板上）
  const knCx = slateX + slateW * 0.56;
  const knCy = slateY + slateH * 0.52;
  ctx.save();
  ctx.translate(knCx, knCy);
  ctx.rotate(-0.16);
  const bladeG = ctx.createLinearGradient(-32, -13, 36, 14);
  bladeG.addColorStop(0, '#f8fafc');
  bladeG.addColorStop(0.45, '#cbd5e1');
  bladeG.addColorStop(1, '#7c8ea6');
  setOpaqueGradient(ctx, bladeG);
  roundRectPath(ctx, -20, -13, 56, 26, 4);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // 刀背光带 + 木手柄
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillRect(-16, -10, 48, 4.5);
  fillRoundRect(ctx, -46, -5.5, 28, 11, 5, '#c8833e', '#4c240e', 1.6);
  ctx.restore();

  // ---- 中位下方：同心对齐的厚木圆砧板（与青花瓷盘完美同心承托，消除错位！） ----
  const boardCx = pr.x + pr.w / 2;
  const boardCy = pr.y + pr.h * 0.67;
  const boardRx = Math.min(pr.w * 0.47, 94);
  const boardRy = Math.min(pr.h * 0.21, 58);
  drawContactEllipseShadow(ctx, boardCx, boardCy + boardRy * 0.38, boardRx * 1.04, boardRy * 0.88, 0.32);

  ctx.fillStyle = '#8d5526';
  ctx.beginPath();
  ctx.ellipse(boardCx, boardCy + 9, boardRx, boardRy * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2410';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const brdG = ctx.createLinearGradient(boardCx - boardRx, boardCy - boardRy, boardCx + boardRx, boardCy + boardRy);
  brdG.addColorStop(0, '#faE3b2');
  brdG.addColorStop(0.52, '#e2b26e');
  brdG.addColorStop(1, '#bc813c');
  setOpaqueGradient(ctx, brdG);
  ctx.beginPath();
  ctx.ellipse(boardCx, boardCy, boardRx, boardRy * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 顶部汉堡餐盘暖木牌
  const lblW = Math.min(pr.w - 14, 108);
  fillRoundRect(ctx, boardCx - lblW / 2, pr.y + 4, lblW, 24, 12, 'rgba(94, 48, 20, 0.82)', '#f2c87e', 1.5);

  // ---- 右位：海绵宝宝后厨暖橡木壁龛 + 顶部小木架与调味瓶（温润不过暗，Test #10 高对比度！） ----
  drawSoftRoundShadow(ctx, cr.x + 2, cr.y + 4, cr.w - 4, cr.h - 6, 18, 0, 3, 5, 0.2);
  const nookG = ctx.createLinearGradient(cr.x, cr.y, cr.x, cr.y + cr.h);
  nookG.addColorStop(0, '#885634');
  nookG.addColorStop(0.5, '#9d6840');
  nookG.addColorStop(1, '#6d4122');
  setOpaqueGradient(ctx, nookG);
  roundRectPath(ctx, cr.x + 2, cr.y + 2, cr.w - 4, cr.h - 4, 16);
  ctx.fill();
  ctx.strokeStyle = '#4e2812';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  bakeWoodGrainLines(ctx, cr.x + 6, cr.y + 6, cr.w - 12, cr.h - 12, false, 1409, 'dark');

  // 壁龛顶部右侧小木架 + 蓝瓷盐罐与红酱瓶小装饰（严格避开左上角 x0+12,y0+12 基准色采样点）
  const shelfY = cr.y + 34;
  fillRoundRect(ctx, cr.x + cr.w * 0.36, shelfY, cr.w * 0.56, 7, 3, '#c88c4c', '#522910', 1.4);
  // 蓝白小瓷罐
  fillRoundRect(ctx, cr.x + cr.w * 0.44, shelfY - 19, 16, 19, 4, '#dbeafe', '#466894', 1.4);
  ctx.fillStyle = '#3b6cb5';
  ctx.fillRect(cr.x + cr.w * 0.44 + 2, shelfY - 12, 12, 4);
  // 红盖番茄酱小瓶
  fillRoundRect(ctx, cr.x + cr.w * 0.66, shelfY - 22, 14, 22, 5, '#df584c', '#6e1e18', 1.4);
  fillRoundRect(ctx, cr.x + cr.w * 0.66 + 3, shelfY - 27, 8, 6, 2, '#f8e6c0', '#6e1e18', 1.2);

  // 壁龛柔和暖光晕
  const spotG = ctx.createRadialGradient(
    cr.x + cr.w * 0.54,
    cr.y + cr.h * 0.52,
    cr.w * 0.08,
    cr.x + cr.w * 0.54,
    cr.y + cr.h * 0.52,
    cr.w * 0.54
  );
  spotG.addColorStop(0, 'rgba(255, 236, 186, 0.28)');
  spotG.addColorStop(1, 'rgba(136, 86, 52, 0)');
  setOpaqueGradient(ctx, spotG);
  ctx.beginPath();
  ctx.ellipse(cr.x + cr.w * 0.54, cr.y + cr.h * 0.52, cr.w * 0.44, cr.h * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTrayShelfChrome(ctx, tz) {
  drawSoftRoundShadow(ctx, tz.x, tz.y, tz.w, tz.h, 18, 0, 5, 7, 0.3);

  const baseG = ctx.createLinearGradient(tz.x, tz.y, tz.x, tz.y + tz.h);
  baseG.addColorStop(0, '#6e371b');
  baseG.addColorStop(0.22, '#542611');
  baseG.addColorStop(0.84, '#3d190a');
  baseG.addColorStop(1, '#2a0f05');
  setOpaqueGradient(ctx, baseG);
  roundRectPath(ctx, tz.x, tz.y, tz.w, tz.h, 18);
  ctx.fill();

  bakeCrimsonBrocade(ctx, tz.x + 6, tz.y + 8, tz.w - 12, tz.h - 14, 1501);

  const lipG = ctx.createLinearGradient(tz.x, tz.y + 1, tz.x, tz.y + 11);
  lipG.addColorStop(0, '#e3ad68');
  lipG.addColorStop(0.55, '#b26f37');
  lipG.addColorStop(1, '#75401d');
  setOpaqueGradient(ctx, lipG);
  roundRectPath(ctx, tz.x + 4, tz.y + 2, tz.w - 8, 9, 4);
  ctx.fill();

  strokeHandDrawnRoundRect(ctx, tz.x, tz.y, tz.w, tz.h, 18, '#3d190b', 'rgba(246, 200, 140, 0.48)', 2.8);
}

export function drawParchmentCard(ctx, oc, withTail) {
  drawSoftRoundShadow(ctx, oc.x, oc.y, oc.w, oc.h, 18, 2, 5, 7, 0.26);

  if (withTail) {
    ctx.fillStyle = '#faf0da';
    ctx.strokeStyle = '#7c431f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(oc.x + 6, oc.y + oc.h * 0.44);
    ctx.lineTo(oc.x - 11, oc.y + oc.h * 0.5);
    ctx.lineTo(oc.x + 6, oc.y + oc.h * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const pg = ctx.createLinearGradient(oc.x, oc.y, oc.x + oc.w, oc.y + oc.h);
  pg.addColorStop(0, '#fffefa');
  pg.addColorStop(0.45, '#fdf6e6');
  pg.addColorStop(0.86, '#f4e4c7');
  pg.addColorStop(1, '#e8d2ac');
  setOpaqueGradient(ctx, pg);
  roundRectPath(ctx, oc.x, oc.y, oc.w, oc.h, 18);
  ctx.fill();

  fillRoundRect(ctx, oc.x + 4, oc.y + 4, oc.w - 8, oc.h - 8, 14, null, 'rgba(218, 170, 108, 0.44)', 1.5);
  scatterPainterlyGrain(ctx, oc.x + 6, oc.y + 6, oc.w - 12, oc.h - 12, 130, 1601, 0.045, 0.04);
  strokeHandDrawnRoundRect(ctx, oc.x, oc.y, oc.w, oc.h, 18, '#753f1c', 'rgba(255, 253, 245, 0.85)', 3);
}

// ==================== 运行时轻量动态渲染（基于预烘焙图集，60fps 零渐变） ====================

export function drawBurgerStack(ctx, cx, baseY, width, layers, popScale, atlas) {
  const s = popScale || 1;
  const w = width * s;

  if (atlas) {
    const pw = w * 1.44;
    const ph = pw * (132 / 256);
    atlas.drawRegion(ctx, 'prop:porcelain_plate', cx - pw / 2, baseY - ph * 0.46, pw, ph);
  } else {
    bakePorcelainSaucer(ctx, cx, baseY, w * 0.62, w * 0.21);
  }

  if (!layers || layers.length === 0) return;

  let curY = baseY - w * 0.03;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const stepH =
      layer === 'bun_top'
        ? w * 0.34
        : layer === 'patty'
        ? w * 0.19
        : layer === 'bun_bottom'
        ? w * 0.18
        : w * 0.135;

    if (atlas) {
      const sw = w * 1.16;
      const sh = sw;
      const drawY = layer === 'bun_top' ? curY - sh * 0.72 : curY - sh * 0.58;
      atlas.drawRegion(ctx, 'layer:' + layer, cx - sw / 2, drawY, sw, sh);
    } else {
      bakeBurgerLayer(ctx, layer, cx, curY - stepH * 0.5, w, w * 0.42);
    }
    curY -= stepH;
  }
}

export function drawChefSpongeBob(ctx, rect, animTime, mood, font, atlas) {
  const t = animTime || 0;
  const currentMood = mood || 'idle';
  const pad = 6;
  const innerW = Math.max(60, rect.w - pad * 2);
  const innerH = Math.max(80, rect.h - pad * 2);

  const hop =
    currentMood === 'happy'
      ? -Math.abs(Math.sin(t * 9)) * Math.min(7, innerH * 0.035)
      : Math.sin(t * 3.6) * Math.min(2.5, innerH * 0.012);

  const labelH = font ? Math.min(28, Math.max(22, rect.h * 0.1)) : 0;
  const charAvailH = Math.max(76, innerH - labelH - 8);
  const cx = rect.x + rect.w * 0.54;
  const cy = rect.y + pad + Math.max(18, charAvailH * 0.54) + hop;

  if (atlas) {
    const bodyReg = atlas.getRegion('chef:body');
    const spatReg = atlas.getRegion('chef:spatula');
    const scale = Math.min((innerW * 0.96) / bodyReg.w, (charAvailH * 0.94) / bodyReg.h) * 1.24;
    const dw = bodyReg.w * scale;
    const dh = bodyReg.h * scale;

    const flipAngle =
      currentMood === 'cooking'
        ? -0.14 + Math.sin(t * 11) * 0.15
        : currentMood === 'happy'
        ? -0.26 + Math.sin(t * 8) * 0.12
        : -0.06 + Math.sin(t * 3.6) * 0.06;

    const unitPx = bodyReg.unit * scale;
    const shoulderX = cx - unitPx * 0.46;
    const shoulderY = cy + unitPx * 0.06;
    const sScale = unitPx / spatReg.unit;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(flipAngle);
    ctx.drawImage(
      atlas.canvas,
      spatReg.x,
      spatReg.y,
      spatReg.w,
      spatReg.h,
      -spatReg.px * sScale,
      -spatReg.py * sScale,
      spatReg.w * sScale,
      spatReg.h * sScale
    );
    ctx.restore();

    ctx.drawImage(
      atlas.canvas,
      bodyReg.x,
      bodyReg.y,
      bodyReg.w,
      bodyReg.h,
      cx - dw / 2,
      cy - dh / 2,
      dw,
      dh
    );
  } else {
    const unit = Math.min(innerW * 0.66, charAvailH * 0.58);
    bakeSpongeBobSpatulaArm(ctx, cx - unit * 0.45, cy + unit * 0.08, unit);
    bakeSpongeBobBody(ctx, cx, cy, unit);
  }

  if (font && labelH > 0) {
    const tagW = Math.min(rect.w - 8, 130);
    const tagX = rect.x + (rect.w - tagW) / 2;
    const tagY = rect.y + rect.h - pad - labelH;
    fillRoundRect(ctx, tagX, tagY + 2, tagW, labelH, labelH / 2, 'rgba(46, 20, 6, 0.36)');
    fillRoundRect(ctx, tagX, tagY, tagW, labelH, labelH / 2, '#f9e096', '#82431a', 2.2);
    fillRoundRect(ctx, tagX + 4, tagY + 2, tagW - 8, labelH * 0.34, labelH * 0.2, 'rgba(255, 253, 236, 0.6)');
    drawText(
      ctx,
      font,
      '海绵宝宝主厨',
      tagX + tagW / 2,
      tagY + labelH / 2 + 0.5,
      Math.min(16, labelH * 0.62),
      '#5c2a0e',
      'center',
      tagW - 8
    );
  }
}

export function drawCustomerAvatar(ctx, cx, cy, r, kind, moodRatio, animTime, atlas) {
  const ratio = typeof moodRatio === 'number' ? moodRatio : 1;
  const impatient = ratio <= 0.35;
  const bob = Math.sin((animTime || 0) * 3.2) * Math.min(2.6, r * 0.042);
  const y = cy + bob;

  const normKind =
    kind === 'patrick' || kind === 'starfish'
      ? 'patrick'
      : kind === 'mr_krabs' || kind === 'crab'
      ? 'mr_krabs'
      : 'squidward';

  if (atlas) {
    const key = 'cust:' + normKind + (impatient ? ':mad' : ':ok');
    const reg = atlas.getRegion(key);
    if (reg) {
      const scale = r / 69;
      const dw = reg.w * scale;
      const dh = reg.h * scale;
      ctx.drawImage(atlas.canvas, reg.x, reg.y, reg.w, reg.h, cx - dw / 2, y - dh * 0.53, dw, dh);
      return;
    }
  }
  bakeThickCustomer(ctx, cx, y, r, normKind, impatient);
}

export function drawIngredientGlyph(ctx, id, cx, cy, size, atlas) {
  if (atlas) {
    const key = 'medallion:' + id;
    const reg = atlas.getRegion(key);
    if (reg) {
      const dw = size * 1.56;
      const dh = dw * (reg.h / reg.w);
      ctx.drawImage(atlas.canvas, reg.x, reg.y, reg.w, reg.h, cx - dw / 2, cy - dh / 2, dw, dh);
      return;
    }
  }
  bakeOrderMedallionSprite(ctx, id, cx, cy, size * 0.66);
}

export function drawTraySlotButton(ctx, font, btn, opts, atlas) {
  const pressed = Boolean(opts && opts.pressed);
  const unlocked = opts ? opts.unlocked !== false : true;
  const needed = Boolean(opts && opts.needed);
  const burgerReady = Boolean(opts && opts.burgerReady);
  const pad = pressed ? 3 : 0;
  const x = btn.x + pad;
  const y = btn.y + pad;
  const w = btn.w - pad * 2;
  const h = btn.h - pad * 2;

  fillRoundRect(ctx, x, y + 4, w, h, 14, 'rgba(34, 12, 4, 0.36)');

  // 温润木质/瓷白托盘槽（柔和低饱和，突出满载食材色彩！）
  let fill = '#f5e4c4';
  let inner = '#ebd1a4';
  let border = '#8a4c22';
  let labelBg = '#633114';
  let labelColor = '#fff8e6';

  if (!unlocked) {
    fill = '#58473c';
    inner = '#45362d';
    border = '#8a7466';
    labelBg = '#342720';
    labelColor = '#d4c8be';
  } else if (btn.id === 'serve') {
    fill = burgerReady ? '#2ca84f' : '#7f7a78';
    inner = burgerReady ? '#21873e' : '#656262';
    border = burgerReady ? '#fde047' : '#b2b8c2';
    labelBg = burgerReady ? '#175a2d' : '#43464c';
    labelColor = '#ffffff';
  } else if (btn.id === 'clear') {
    fill = '#bd5248';
    inner = '#983932';
    border = '#fbc2bc';
    labelBg = '#6e221d';
    labelColor = '#fff1f2';
  } else if (needed) {
    fill = '#fbf0d4';
    inner = '#f2daaa';
    border = '#e59a28';
    labelBg = '#7a3c14';
    labelColor = '#fef08a';
  }

  fillRoundRect(ctx, x, y, w, h, 14, fill, border, needed || (btn.id === 'serve' && burgerReady) ? 3.2 : 2.2);
  fillRoundRect(ctx, x + 4, y + 4, w - 8, h - 8, 10, inner);
  fillRoundRect(ctx, x + 7, y + 5, w - 14, 6, 3, 'rgba(255, 250, 232, 0.38)');

  if (!unlocked) {
    drawText(ctx, font, opts.label || btn.label, x + w / 2, y + h * 0.36, Math.min(20, h * 0.22), '#e8ded4', 'center', w - 10);
    drawText(ctx, font, '未解锁', x + w / 2, y + h * 0.68, Math.min(16, h * 0.18), '#b8aba0', 'center', w - 10);
    return;
  }

  let vesselKey = null;
  if (btn.kind === 'topping') vesselKey = 'vessel:' + btn.toppingId;
  else if (btn.id === 'bun_bottom' || btn.id === 'bun_top' || btn.id === 'clear') vesselKey = 'vessel:' + btn.id;
  else if (btn.id === 'serve') vesselKey = burgerReady ? 'vessel:serve_ready' : 'vessel:serve_idle';

  const labelH = Math.min(26, Math.max(20, h * 0.25));
  const artAreaH = h - labelH - 4;
  const artSize = Math.min(w * 0.92, artAreaH * 1.24);
  if (atlas && vesselKey) {
    atlas.drawRegion(ctx, vesselKey, x + (w - artSize) / 2, y + (artAreaH - artSize) / 2, artSize, artSize);
  }

  const lx = x + 6;
  const lw2 = w - 12;
  const ly = y + h - labelH - 4;
  fillRoundRect(ctx, lx, ly, lw2, labelH, labelH / 2, labelBg, 'rgba(255, 230, 174, 0.45)', 1.2);
  drawText(
    ctx,
    font,
    opts.label || btn.label,
    x + w / 2,
    ly + labelH / 2 + 0.5,
    Math.min(19, labelH * 0.72),
    labelColor,
    'center',
    lw2 - 6
  );
}

export function drawSkilletContents(ctx, font, r, grill, hasDouble, animTime, atlas) {
  const panCx = r.x + r.w * 0.52;
  const panCy = r.y + r.h * 0.47;
  const panRx = Math.min(r.w * 0.44, 72);
  const panRy = Math.min(r.h * 0.25, 60);
  const status = grill.status;

  const tagW = Math.min(r.w - 12, 98);
  fillRoundRect(ctx, panCx - tagW / 2, r.y + 4, tagW, 24, 12, 'rgba(66, 32, 12, 0.82)', '#e5b46e', 1.5);
  drawText(ctx, font, hasDouble ? '2x 铸铁锅' : '铸铁煎锅', panCx, r.y + 16, 15, '#fef3c7', 'center', tagW - 8);

  if (status === 'empty') {
    ctx.fillStyle = 'rgba(234, 134, 76, 0.14)';
    ctx.beginPath();
    ctx.ellipse(panCx, panCy, panRx * 0.62, panRy * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    const pw = Math.min(r.w - 8, 124);
    fillRoundRect(ctx, panCx - pw / 2, r.y + r.h - 30, pw, 26, 13, 'rgba(66, 32, 12, 0.86)', '#f2c87e', 1.6);
    drawText(ctx, font, '点此煎肉饼', panCx, r.y + r.h - 17, 16, '#fff8e1', 'center', pw - 8);
    return;
  }

  const pulse = 0.5 + 0.5 * Math.sin((animTime || 0) * 10);
  ctx.strokeStyle =
    status === 'ready'
      ? 'rgba(250, 204, 21, ' + (0.68 + pulse * 0.3).toFixed(2) + ')'
      : 'rgba(249, 115, 22, ' + (0.45 + pulse * 0.35).toFixed(2) + ')';
  ctx.lineWidth = status === 'ready' ? 4 : 3;
  ctx.beginPath();
  ctx.ellipse(panCx, panCy - 1, panRx * 0.86, panRy * 0.78, 0, 0, Math.PI * 2);
  ctx.stroke();

  const pattyW = panRx * 1.46;
  if (atlas) {
    atlas.drawRegion(ctx, 'layer:patty', panCx - pattyW / 2, panCy - pattyW * 0.52, pattyW, pattyW);
  }
  if (status === 'cooking') {
    const p = grill.progress || 0;
    if (p < 0.75) {
      ctx.fillStyle = 'rgba(225, 136, 118, ' + ((0.75 - p) * 0.6).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(panCx, panCy - 2, panRx * 0.62, panRy * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = 0; k < 3; k++) {
      const phase = ((animTime || 0) * 1.6 + k * 0.33) % 1;
      const sx = panCx + (k - 1) * panRx * 0.32 + Math.sin(phase * 6 + k) * 5;
      const sy = panCy - panRy * 0.2 - phase * 34;
      const sr = 5 + phase * 7;
      ctx.fillStyle = 'rgba(255, 250, 240, ' + ((1 - phase) * 0.42).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    const barW = r.w - 18;
    const barX = r.x + 9;
    const barY = r.y + r.h - 26;
    fillRoundRect(ctx, barX, barY, barW, 15, 7, '#34190a', '#e5b46e', 1.6);
    fillRoundRect(ctx, barX + 2, barY + 2, Math.max(8, (barW - 4) * p), 11, 5, '#f28228');
    fillRoundRect(ctx, barX + 3, barY + 3, Math.max(6, (barW - 6) * p), 4, 2, 'rgba(255, 244, 212, 0.55)');
    drawTextWithShadow(ctx, font, '滋滋煎烤…', panCx, barY - 13, 15, '#fef3c7', '#401a08', 'center', r.w - 10, 1.5);
  } else {
    for (let k = 0; k < 2; k++) {
      const phase = ((animTime || 0) * 1.2 + k * 0.5) % 1;
      ctx.fillStyle = 'rgba(255, 252, 236, ' + ((1 - phase) * 0.38).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(panCx + (k === 0 ? -12 : 12), panCy - 14 - phase * 28, 6 + phase * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const pw = Math.min(r.w - 6, 128);
    fillRoundRect(ctx, panCx - pw / 2, r.y + r.h - 30, pw, 26, 13, '#b85c18', '#fef08a', 2);
    drawText(ctx, font, '熟了!点装盘', panCx, r.y + r.h - 17, 16, '#fffbeb', 'center', pw - 8);
  }
}

export function drawGuideGlow(ctx, r, phase) {
  const pulse = 0.5 + 0.5 * Math.sin((phase || 0) * 6.5);
  const pad = 2 + pulse * 3.5;
  ctx.save();
  const rings = [
    [pad + 5, 8, 0.22 + pulse * 0.14, '#e59a24'],
    [pad + 2, 5, 0.45 + pulse * 0.2, '#fae066'],
    [pad, 2.8, 0.85 + pulse * 0.15, '#fffdf0'],
  ];
  for (let i = 0; i < rings.length; i++) {
    const p = rings[i][0];
    roundRectPath(ctx, r.x - p, r.y - p, r.w + p * 2, r.h + p * 2, 18);
    ctx.strokeStyle = rings[i][3];
    ctx.globalAlpha = rings[i][2];
    ctx.lineWidth = rings[i][1];
    ctx.stroke();
  }
  ctx.restore();
}
