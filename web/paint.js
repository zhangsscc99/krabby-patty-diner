// 蟹黄堡餐厅 Web 版 — 手绘厚涂质感原语与食材/珊瑚/木纹绘制模块（Round 2 深度厚涂精绘版）
// 充分利用浏览器 Canvas 2D 能力（多段渐变、柔光投影、冷暖环境光、水彩厚涂笔触），零外链资源。

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 有机手绘圆角矩形路径（柔和微弧边，彻底消除冷硬几何长直线与控件感）
export function organicRoundRectPath(ctx, x, y, w, h, r, seed = 1, wobble = 2.4) {
  const rad = Math.min(r, w * 0.45, h * 0.45);
  const rng = makeRng(seed);
  const j = () => (rng() - 0.5) * 2 * wobble;
  ctx.beginPath();
  ctx.moveTo(x + rad, y + j());
  ctx.quadraticCurveTo(x + w * 0.33, y + j() * 1.4, x + w * 0.66, y + j() * 1.4);
  ctx.quadraticCurveTo(x + w - rad * 0.6, y + j(), x + w - rad, y + j());
  ctx.quadraticCurveTo(x + w + j() * 0.4, y, x + w + j(), y + rad);
  ctx.quadraticCurveTo(x + w + j() * 1.4, y + h * 0.5, x + w + j(), y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h + j() * 0.4, x + w - rad, y + h + j());
  ctx.quadraticCurveTo(x + w * 0.5, y + h + j() * 1.4, x + rad, y + h + j());
  ctx.quadraticCurveTo(x + j() * 0.4, y + h, x + j(), y + h - rad);
  ctx.quadraticCurveTo(x + j() * 1.4, y + h * 0.5, x + j(), y + rad);
  ctx.quadraticCurveTo(x, y + j() * 0.4, x + rad, y + j());
  ctx.closePath();
}

export function drawSoftShadow(ctx, cx, cy, rx, ry, alpha = 0.28, color = '42, 18, 6') {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, rx * 0.08, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, `rgba(${color}, ${alpha})`);
  g.addColorStop(0.65, `rgba(${color}, ${alpha * 0.48})`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 细腻手绘厚涂笔触（层次丰富的色彩过渡，消除平涂死板感）
export function paintBrushTexture(ctx, x, y, w, h, colors, opts = {}) {
  const rng = makeRng(opts.seed || 77);
  const count = opts.count || Math.floor((w * h) / 360);
  const minR = opts.minR || 6;
  const maxR = opts.maxR || 24;
  const alpha = opts.alpha ?? 0.16;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < count; i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const rx = minR + rng() * (maxR - minR);
    const ry = rx * (0.28 + rng() * 0.52);
    const rot = (rng() - 0.5) * 1.5;
    const col = colors[Math.floor(rng() * colors.length)];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha * (0.45 + rng() * 0.95);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// 温暖厚涂木板纹理（采用柔和波浪拼缝与自然木纹肌理，绝不产生机械长直黑线）
export function drawWoodSurface(ctx, x, y, w, h, opts = {}) {
  const vertical = !!opts.vertical;
  const plankCount = opts.planks || 6;
  const rng = makeRng(opts.seed || 303);
  const palette = opts.palette || [
    ['#dfa460', '#be7c3c', '#925523'],
    ['#d59956', '#b37235', '#874c1e'],
    ['#e3aa66', '#c28140', '#965926'],
    ['#cc8f4e', '#aa6a2e', '#7e461b'],
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  for (let i = 0; i < plankCount; i++) {
    const pal = palette[i % palette.length];
    const px = vertical ? x + (w * i) / plankCount : x;
    const py = vertical ? y : y + (h * i) / plankCount;
    const pw = vertical ? w / plankCount + 2 : w;
    const ph = vertical ? h : h / plankCount + 2;

    const grad = vertical
      ? ctx.createLinearGradient(px, py, px + pw, py + ph * 0.75)
      : ctx.createLinearGradient(px, py, px + pw * 0.35, py + ph);
    grad.addColorStop(0, pal[0]);
    grad.addColorStop(0.55, pal[1]);
    grad.addColorStop(1, pal[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, pw, ph);

    // 柔和木纹曲线纤维
    const grainLines = opts.grainLines || 11;
    for (let g = 0; g < grainLines; g++) {
      ctx.beginPath();
      const t = (g + 0.25 + rng() * 0.55) / grainLines;
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(66, 28, 8, 0.17)' : 'rgba(255, 228, 178, 0.16)';
      ctx.lineWidth = 1.1 + rng() * 2.1;
      if (vertical) {
        const gx = px + t * pw;
        ctx.moveTo(gx + (rng() - 0.5) * 6, py);
        ctx.bezierCurveTo(
          gx + (rng() - 0.5) * 18,
          py + ph * 0.33,
          gx + (rng() - 0.5) * 18,
          py + ph * 0.67,
          gx + (rng() - 0.5) * 10,
          py + ph
        );
      } else {
        const gy = py + t * ph;
        ctx.moveTo(px, gy + (rng() - 0.5) * 5);
        ctx.bezierCurveTo(
          px + pw * 0.33,
          gy + (rng() - 0.5) * 16,
          px + pw * 0.67,
          gy + (rng() - 0.5) * 16,
          px + pw,
          gy + (rng() - 0.5) * 8
        );
      }
      ctx.stroke();
    }

    // 木结年轮
    if (rng() > 0.3) {
      const kx = px + pw * (0.18 + rng() * 0.64);
      const ky = py + ph * (0.22 + rng() * 0.56);
      const krx = vertical ? 5 + rng() * 5 : 11 + rng() * 14;
      const kry = vertical ? 12 + rng() * 12 : 4 + rng() * 5;
      ctx.strokeStyle = 'rgba(72, 30, 10, 0.24)';
      ctx.lineWidth = 1.5;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.ellipse(kx, ky, krx * (1 - r * 0.26), kry * (1 - r * 0.26), (rng() - 0.5) * 0.25, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 柔和波动拼缝（非刚性直线，避免长直边）
    if (i > 0) {
      ctx.strokeStyle = 'rgba(56, 24, 7, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const segs = 9;
      if (vertical) {
        ctx.moveTo(px, py);
        for (let s = 1; s <= segs; s++) {
          ctx.lineTo(px + Math.sin(s * 1.7 + i) * 2.2, py + (ph * s) / segs);
        }
      } else {
        ctx.moveTo(px, py);
        for (let s = 1; s <= segs; s++) {
          ctx.lineTo(px + (pw * s) / segs, py + Math.sin(s * 1.9 + i) * 2.3);
        }
      }
      ctx.stroke();
    }
  }

  // 暖光漫反射 + 边缘暗角
  const lightGrad = ctx.createRadialGradient(x + w * 0.42, y + h * 0.2, 20, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.85);
  lightGrad.addColorStop(0, 'rgba(255, 242, 206, 0.20)');
  lightGrad.addColorStop(0.55, 'rgba(255, 215, 150, 0.02)');
  lightGrad.addColorStop(1, 'rgba(38, 14, 4, 0.26)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

// 绘制海底珊瑚与海草繁花簇（高色彩丰富度、层叠明暗、细腻花瓣与水珠高光）
export function drawCoralGarden(ctx, cx, cy, scale, seed, flipX = false) {
  const rng = makeRng(seed);
  ctx.save();
  ctx.translate(cx, cy);
  if (flipX) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  // 底层摇曳海带叶
  for (let k = 0; k < 6; k++) {
    const kx = -60 + k * 24 + (rng() - 0.5) * 12;
    const kh = 82 + rng() * 68;
    const bend = (rng() - 0.5) * 46;
    const g = ctx.createLinearGradient(kx, 22, kx + bend, 22 - kh);
    g.addColorStop(0, '#135750');
    g.addColorStop(0.5, '#299c80');
    g.addColorStop(1, '#84ebad');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(kx - 7, 24);
    ctx.bezierCurveTo(kx - 17, -kh * 0.3, kx + bend - 14, -kh * 0.7, kx + bend, -kh);
    ctx.bezierCurveTo(kx + bend + 14, -kh * 0.65, kx + 16, -kh * 0.2, kx + 7, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(14, 54, 48, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(215, 255, 228, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(kx, 18);
    ctx.quadraticCurveTo(kx + bend * 0.4, -kh * 0.45, kx + bend * 0.92, -kh * 0.88);
    ctx.stroke();
  }

  const coralPalettes = [
    ['#ffa6be', '#ed5580', '#9c204a'],
    ['#ffcb8f', '#f2784b', '#ad361f'],
    ['#e4b2ff', '#a25ad9', '#5c2b8f'],
    ['#ffe58a', '#efa034', '#ad5a16'],
    ['#9cf0e8', '#33a8b5', '#1a5f70'],
  ];

  function drawCoralBranch(bx, by, len, angle, depth, pal) {
    if (depth <= 0 || len < 11) return;
    const ex = bx + Math.cos(angle) * len;
    const ey = by + Math.sin(angle) * len;
    const mx = (bx + ex) * 0.5 + (rng() - 0.5) * 11;
    const my = (by + ey) * 0.5 + (rng() - 0.5) * 11;
    const thick = depth * 4.0 + 2.8;

    ctx.lineCap = 'round';
    ctx.strokeStyle = pal[2];
    ctx.lineWidth = thick + 2.8;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    const g = ctx.createLinearGradient(bx, by, ex, ey);
    g.addColorStop(0, pal[1]);
    g.addColorStop(1, pal[0]);
    ctx.strokeStyle = g;
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 238, 0.58)';
    ctx.beginPath();
    ctx.arc(ex - thick * 0.16, ey - thick * 0.16, thick * 0.28, 0, Math.PI * 2);
    ctx.fill();

    if (depth > 1) {
      drawCoralBranch(ex, ey, len * 0.73, angle - 0.44 + (rng() - 0.5) * 0.2, depth - 1, pal);
      drawCoralBranch(ex, ey, len * 0.69, angle + 0.42 + (rng() - 0.5) * 0.2, depth - 1, pal);
    }
  }

  for (let c = 0; c < 5; c++) {
    const pal = coralPalettes[c % coralPalettes.length];
    const startX = -52 + c * 26;
    const startY = 18 + (rng() - 0.5) * 14;
    const baseAngle = -Math.PI * 0.5 + (c - 2) * 0.25;
    drawCoralBranch(startX, startY, 34 + rng() * 14, baseAngle, 3, pal);
  }

  // 海葵花朵点缀（五瓣柔光渐变花瓣 + 暖金花蕊）
  for (let f = 0; f < 13; f++) {
    const fx = -70 + rng() * 145;
    const fy = -92 + rng() * 102;
    const fr = 7.5 + rng() * 9.5;
    const pal = coralPalettes[Math.floor(rng() * coralPalettes.length)];
    ctx.save();
    ctx.translate(fx, fy);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + rng() * 0.2;
      const px = Math.cos(a) * fr * 0.55;
      const py = Math.sin(a) * fr * 0.55;
      const pg = ctx.createRadialGradient(px - 1, py - 1, 1, px, py, fr * 0.62);
      pg.addColorStop(0, '#fff9ed');
      pg.addColorStop(0.45, pal[0]);
      pg.addColorStop(1, pal[1]);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, fr * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal[2];
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.arc(0, 0, fr * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 珠光气泡
  for (let b = 0; b < 8; b++) {
    const bx = -62 + rng() * 130;
    const by = -114 + rng() * 108;
    const br = 3.5 + rng() * 6.5;
    const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
    bg.addColorStop(0, 'rgba(255,255,255,0.9)');
    bg.addColorStop(0.6, 'rgba(185,244,255,0.32)');
    bg.addColorStop(1, 'rgba(95,215,245,0.68)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  ctx.restore();
}

// 精美 2.5D 食材绘制（用于组装台叠层、订单卡、底部配料碗）
export function drawFoodLayer(ctx, id, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const ink = '#42200e';

  if (id === 'bun_bottom') {
    drawSoftShadow(ctx, 0, 12, 54, 15, 0.3);
    const sideG = ctx.createLinearGradient(0, -4, 0, 20);
    sideG.addColorStop(0, '#e89c40');
    sideG.addColorStop(0.55, '#c97626');
    sideG.addColorStop(1, '#944d14');
    ctx.fillStyle = sideG;
    ctx.beginPath();
    ctx.moveTo(-48, -2);
    ctx.quadraticCurveTo(-48, 20, 0, 21);
    ctx.quadraticCurveTo(48, 20, 48, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const topG = ctx.createRadialGradient(-10, -7, 4, 0, -2, 50);
    topG.addColorStop(0, '#fff5cf');
    topG.addColorStop(0.7, '#f2ca7d');
    topG.addColorStop(1, '#d68834');
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.ellipse(0, -2, 48, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(176, 108, 40, 0.38)';
    const pores = [[-22, -3, 3.2], [-8, 3, 2.6], [10, -5, 3.4], [24, 1, 2.5], [0, -1, 2.3]];
    for (const [px, py, pr] of pores) {
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.4, pr * 0.7, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'patty') {
    drawSoftShadow(ctx, 0, 12, 52, 14, 0.36);
    const bodyG = ctx.createLinearGradient(0, -14, 0, 18);
    bodyG.addColorStop(0, '#9e4e26');
    bodyG.addColorStop(0.45, '#6e3015');
    bodyG.addColorStop(1, '#451a09');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.moveTo(-47, -2);
    ctx.bezierCurveTo(-50, 14, -28, 19, 0, 19);
    ctx.bezierCurveTo(28, 19, 50, 14, 47, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#301106';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const topG = ctx.createRadialGradient(-14, -8, 6, 0, -2, 48);
    topG.addColorStop(0, '#be6432');
    topG.addColorStop(0.55, '#82391a');
    topG.addColorStop(1, '#52200b');
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.ellipse(0, -3, 47, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#301106';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(42, 14, 4, 0.78)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 14 - 8, -11);
      ctx.lineTo(i * 14 + 8, 5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 226, 174, 0.68)';
    ctx.beginPath();
    ctx.ellipse(-18, -7, 7, 2.8, -0.25, 0, Math.PI * 2);
    ctx.ellipse(14, -6, 5, 2.2, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'lettuce') {
    drawSoftShadow(ctx, 0, 8, 56, 15, 0.25);
    const lobes = 10;
    const g = ctx.createRadialGradient(-12, -8, 5, 0, 0, 56);
    g.addColorStop(0, '#c4fa78');
    g.addColorStop(0.52, '#4ec748');
    g.addColorStop(1, '#1f732a');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i <= lobes * 2; i++) {
      const a = (i / (lobes * 2)) * Math.PI * 2;
      const radX = i % 2 === 0 ? 55 : 43;
      const radY = i % 2 === 0 ? 19 : 12.5;
      const px = Math.cos(a) * radX;
      const py = Math.sin(a) * radY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#195420';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(235, 255, 198, 0.78)';
    ctx.lineWidth = 1.9;
    for (let v = -3; v <= 3; v++) {
      ctx.beginPath();
      ctx.moveTo(v * 6, 0);
      ctx.quadraticCurveTo(v * 11, -6, v * 14, -9 + Math.abs(v));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(-24, -4, 3.0, 0, Math.PI * 2);
    ctx.arc(19, 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'cheese') {
    drawSoftShadow(ctx, 0, 9, 52, 14, 0.25);
    const g = ctx.createLinearGradient(-44, -14, 44, 18);
    g.addColorStop(0, '#fff291');
    g.addColorStop(0.45, '#ffd034');
    g.addColorStop(1, '#e68815');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(54, -2);
    ctx.quadraticCurveTo(38, 12, 22, 16);
    ctx.quadraticCurveTo(0, 12, -26, 17);
    ctx.quadraticCurveTo(-44, 10, -54, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#854708';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 252, 224, 0.7)';
    ctx.beginPath();
    ctx.ellipse(-10, -6, 18, 4.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'tomato') {
    drawSoftShadow(ctx, 0, 8, 48, 13, 0.28);
    const slices = [
      { x: -16, y: 1, rx: 30, ry: 12 },
      { x: 16, y: -2, rx: 30, ry: 12 },
    ];
    for (const sl of slices) {
      ctx.fillStyle = '#b51d1a';
      ctx.beginPath();
      ctx.ellipse(sl.x, sl.y + 4, sl.rx, sl.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#63100d';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const tg = ctx.createRadialGradient(sl.x - 5, sl.y - 3, 2, sl.x, sl.y, sl.rx);
      tg.addColorStop(0, '#ff9480');
      tg.addColorStop(0.6, '#eb362c');
      tg.addColorStop(1, '#ba1c18');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.ellipse(sl.x, sl.y, sl.rx - 2, sl.ry - 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe79e';
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.ellipse(sl.x + Math.cos(a) * 14, sl.y + Math.sin(a) * 5, 2.7, 1.4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(sl.x - 9, sl.y - 4, 6.2, 2.1, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'sauce') {
    ctx.strokeStyle = '#9e2b10';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-36, 3);
    ctx.bezierCurveTo(-22, -10, -10, 12, 2, -5);
    ctx.bezierCurveTo(14, -14, 24, 11, 36, -1);
    ctx.stroke();

    const sg = ctx.createLinearGradient(-36, -10, 36, 10);
    sg.addColorStop(0, '#ff9d57');
    sg.addColorStop(0.5, '#ff5f33');
    sg.addColorStop(1, '#e83d20');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 7.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 242, 214, 0.76)';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-32, 0);
    ctx.bezierCurveTo(-20, -11, -10, 9, 2, -7);
    ctx.bezierCurveTo(13, -15, 23, 8, 32, -3);
    ctx.stroke();
  } else if (id === 'bun_top') {
    drawSoftShadow(ctx, 0, 10, 52, 13, 0.28);
    const domeG = ctx.createRadialGradient(-16, -24, 6, 0, -6, 56);
    domeG.addColorStop(0, '#ffe8a3');
    domeG.addColorStop(0.38, '#f0a63e');
    domeG.addColorStop(0.82, '#c86f1e');
    domeG.addColorStop(1, '#8c440e');
    ctx.fillStyle = domeG;
    ctx.beginPath();
    ctx.moveTo(-48, 4);
    ctx.bezierCurveTo(-50, -30, -24, -38, 0, -38);
    ctx.bezierCurveTo(24, -38, 50, -30, 48, 4);
    ctx.quadraticCurveTo(0, 14, -48, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 224, 0.58)';
    ctx.beginPath();
    ctx.ellipse(-16, -22, 16, 6.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    const seeds = [
      [-22, -16, -0.4],
      [-8, -26, -0.15],
      [9, -25, 0.2],
      [23, -15, 0.45],
      [-14, -8, -0.25],
      [2, -14, 0.05],
      [16, -7, 0.3],
      [-28, -6, -0.5],
      [28, -5, 0.55],
    ];
    for (const [sx, sy, rot] of seeds) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(92, 42, 10, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0.8, 1.3, 4.2, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6d4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.0, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawStackedBurger(ctx, layers, cx, baseY, scale = 1) {
  const stepOffsets = {
    bun_bottom: 0,
    patty: 13,
    cheese: 8,
    lettuce: 9,
    tomato: 9,
    sauce: 7,
    bun_top: 16,
  };
  let y = baseY;
  for (let i = 0; i < layers.length; i++) {
    const id = layers[i];
    if (i > 0) y -= (stepOffsets[id] || 10) * scale;
    drawFoodLayer(ctx, id, cx, y, scale);
  }
}

// 温暖木雕+黄铜镶边 HUD 胶囊（内含细腻暖木纹与微拱弧边，无大色块与机械直线）
export function drawWoodHudPill(ctx, x, y, w, h, seed = 11) {
  ctx.save();
  ctx.shadowColor = 'rgba(30, 10, 2, 0.46)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // 微拱手绘木牌轮廓（中段自然拱起 4px，彻底避免水平长直边）
  const r = h * 0.45;
  const cx = x + w * 0.5;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 2);
  ctx.quadraticCurveTo(cx, y - 5, x + w - r, y + 2);
  ctx.arcTo(x + w, y + 2, x + w, y + h - 2, r);
  ctx.arcTo(x + w, y + h - 2, x + w - r, y + h - 2, r);
  ctx.quadraticCurveTo(cx, y + h + 5, x + r, y + h - 2);
  ctx.arcTo(x, y + h - 2, x, y + 2, r);
  ctx.arcTo(x, y + 2, x + r, y + 2, r);
  ctx.closePath();

  const rimG = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
  rimG.addColorStop(0, '#ffe39e');
  rimG.addColorStop(0.45, '#cf8436');
  rimG.addColorStop(1, '#753d12');
  ctx.fillStyle = rimG;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#472109';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 内陷木纹槽（叠加木纹曲线与光斑，消除单一暗棕平涂块）
  const pad = 5;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + pad, y + pad, w - pad * 2, h - pad * 2, (h - pad * 2) * 0.42);
  ctx.clip();
  const innerG = ctx.createLinearGradient(x, y + pad, x + w * 0.8, y + h - pad);
  innerG.addColorStop(0, '#85451d');
  innerG.addColorStop(0.45, '#5c2b10');
  innerG.addColorStop(1, '#3b1908');
  ctx.fillStyle = innerG;
  ctx.fillRect(x + pad, y + pad, w - pad * 2, h - pad * 2);

  // 细腻弧形木纹雕线（增强温暖手工雕刻细节）
  const rng = makeRng(seed + 19);
  for (let i = 0; i < 8; i++) {
    const gy = y + pad + 5 + i * 7.5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 228, 174, 0.28)' : 'rgba(22, 8, 2, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + pad, gy);
    ctx.quadraticCurveTo(cx, gy + (rng() - 0.5) * 8, x + w - pad, gy + (rng() - 0.5) * 4);
    ctx.stroke();
  }
  ctx.restore();

  // 内圈金色细雕花虚线框
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.roundRect(x + pad + 2, y + pad + 2, w - (pad + 2) * 2, h - (pad + 2) * 2, (h - pad * 2) * 0.4);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(255, 240, 198, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + 24, y + 5);
  ctx.quadraticCurveTo(cx, y - 1, x + w - 24, y + 5);
  ctx.stroke();

  ctx.restore();
}
