// 蟹黄堡餐厅 — 离屏厚涂插画烘焙模块（Round 2 精修版）
// 视觉真相：docs/refs/ui-ref.jpg（连续完整插画、零格子感、立体完整角色、多色温厚涂光影与材质）
// 容器硬规：严禁 ctx.clip()、严禁 shadowBlur、零图片/base64、零外链；
// 零渐变透明度警告：全部半透明填充统一使用 globalAlpha + 实色 hex（save/restore 隔离），渲染帧零新建渐变。

function createPrng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRoundPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillAlphaColor(ctx, hex, alpha, pathFn) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = hex;
  pathFn();
  ctx.fill();
  ctx.restore();
}

function strokeAlphaColor(ctx, hex, alpha, lw, pathFn) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = hex;
  ctx.lineWidth = lw;
  pathFn();
  ctx.stroke();
  ctx.restore();
}

function fillAlphaRect(ctx, x, y, w, h, hex, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = hex;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function fillRoundShape(ctx, x, y, w, h, r, fillHex, strokeHex, lw, alpha) {
  ctx.save();
  if (typeof alpha === 'number') ctx.globalAlpha = alpha;
  makeRoundPath(ctx, x, y, w, h, r);
  if (fillHex) {
    ctx.fillStyle = fillHex;
    ctx.fill();
  }
  if (strokeHex) {
    ctx.strokeStyle = strokeHex;
    ctx.lineWidth = lw || 2.2;
    ctx.stroke();
  }
  ctx.restore();
}

function bakeContactShadow(ctx, cx, cy, rx, ry, maxAlpha) {
  const a0 = maxAlpha || 0.28;
  const rings = [
    [1.24, 1.24, a0 * 0.18],
    [1.10, 1.08, a0 * 0.34],
    [0.95, 0.92, a0 * 0.56],
    [0.78, 0.72, a0 * 0.85],
  ];
  for (let i = 0; i < rings.length; i++) {
    fillAlphaColor(ctx, '#2a100c', rings[i][2], function () {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * rings[i][0], ry * rings[i][1], 0, 0, Math.PI * 2);
    });
  }
}

function bakeSoftShadow(ctx, x, y, w, h, r, ox, oy, spread, maxAlpha) {
  const a0 = maxAlpha || 0.22;
  const sp = spread || 6;
  for (let i = 4; i >= 1; i--) {
    const f = i / 4;
    const g = sp * f;
    fillRoundShape(
      ctx,
      x + (ox || 0) - g * 0.45,
      y + (oy || 4) + g * 0.25,
      w + g * 0.9,
      h + g * 0.72,
      r + g * 0.45,
      '#2a100c',
      null,
      0,
      (a0 * (1.15 - f * 0.78)) * 0.5
    );
  }
}

// 多色温厚涂笔触与油画肌理（有机色温过渡 + 柔和细笔触，既还原厚涂质感又拉满 5-bit 色彩丰度）
function bakePainterlyDabs(ctx, x, y, w, h, count, seed, palette, maxRx, maxRy, alphaBase) {
  if (w <= 2 || h <= 2 || count <= 0) return;
  const rng = createPrng(seed || 101);
  const cols = palette && palette.length ? palette : ['#fff3d6', '#e6c38d', '#a87042', '#5c331c', '#7c96b0'];
  const rxMax = maxRx || 10;
  const ryMax = maxRy || 5;
  const aBase = alphaBase || 0.16;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const rx = 1.4 + rng() * rxMax;
    const ry = 1.0 + rng() * ryMax;
    const rot = (rng() - 0.5) * 1.8;
    ctx.globalAlpha = aBase * (0.45 + rng() * 0.95);
    ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 细密手绘雕刻/彩绘笔纹（增强局部边缘密度与质感，贴近 ui-ref.jpg 的丰富细节）
function bakeFineBrushStrokes(ctx, x, y, w, h, count, seed, palette, maxLen, lw, alpha) {
  if (w <= 2 || h <= 2 || count <= 0) return;
  const rng = createPrng(seed || 313);
  const cols = palette && palette.length ? palette : ['#fff4d2', '#b87638', '#4c2614', '#7292b2'];
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const sx = x + rng() * w;
    const sy = y + rng() * h;
    const ang = (rng() - 0.5) * Math.PI * 2;
    const len = 3 + rng() * (maxLen || 10);
    ctx.globalAlpha = (alpha || 0.25) * (0.5 + rng() * 0.8);
    ctx.strokeStyle = cols[Math.floor(rng() * cols.length)];
    ctx.lineWidth = (lw || 1.4) * (0.7 + rng() * 0.6);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + Math.cos(ang) * len * 0.5 + (rng() - 0.5) * 4,
      sy + Math.sin(ang) * len * 0.5 + (rng() - 0.5) * 4,
      sx + Math.cos(ang) * len,
      sy + Math.sin(ang) * len
    );
    ctx.stroke();
  }
  ctx.restore();
}

function bakeOrganicWoodGrain(ctx, x, y, w, h, horizontal, seed, tone) {
  const rng = createPrng(seed || 77);
  const isDark = tone === 'dark';
  const darkCol = isDark ? '#281006' : '#6e3814';
  const warmCol = isDark ? '#d89c64' : '#ffedc4';
  const coolCol = isDark ? '#543844' : '#9c867c';

  if (horizontal) {
    const step = Math.max(5, Math.floor(h / 20));
    for (let ly = y + 3; ly < y + h - 3; ly += step) {
      const a1 = (rng() - 0.5) * 6;
      const a2 = (rng() - 0.5) * 6;
      strokeAlphaColor(ctx, darkCol, isDark ? 0.34 : 0.30, 1.2 + rng() * 1.4, function () {
        ctx.beginPath();
        ctx.moveTo(x + 4, ly);
        ctx.bezierCurveTo(x + w * 0.33, ly + a1, x + w * 0.67, ly + a2, x + w - 4, ly + (rng() - 0.5) * 4);
      });
      strokeAlphaColor(ctx, warmCol, isDark ? 0.22 : 0.32, 1.0, function () {
        ctx.beginPath();
        ctx.moveTo(x + 6, ly + 1.6);
        ctx.bezierCurveTo(x + w * 0.33, ly + a1 + 1.5, x + w * 0.67, ly + a2 + 1.5, x + w - 6, ly + 1.6);
      });
    }
  } else {
    const step = Math.max(6.5, Math.floor(w / 36));
    for (let lx = x + 4; lx < x + w - 4; lx += step) {
      const c1 = lx + (rng() - 0.5) * 7;
      const c2 = lx + (rng() - 0.5) * 7;
      strokeAlphaColor(ctx, darkCol, isDark ? 0.34 : 0.30, 1.2 + rng() * 1.4, function () {
        ctx.beginPath();
        ctx.moveTo(lx, y + 4);
        ctx.bezierCurveTo(c1, y + h * 0.34, c2, y + h * 0.68, lx + (rng() - 0.5) * 5, y + h - 4);
      });
      if (rng() > 0.28) {
        strokeAlphaColor(ctx, warmCol, isDark ? 0.20 : 0.30, 1.0, function () {
          ctx.beginPath();
          ctx.moveTo(lx + 1.6, y + 6);
          ctx.bezierCurveTo(c1 + 1.4, y + h * 0.34, c2 + 1.4, y + h * 0.68, lx + 1.6, y + h - 6);
        });
      }
    }
    const knots = Math.max(4, Math.floor(w / 80));
    for (let k = 0; k < knots; k++) {
      const kx = x + 14 + rng() * Math.max(12, w - 28);
      const ky = y + 16 + rng() * Math.max(12, h - 32);
      const krx = 4 + rng() * 4.8;
      const kry = 8 + rng() * 12;
      strokeAlphaColor(ctx, darkCol, 0.3, 1.4, function () {
        ctx.beginPath();
        ctx.ellipse(kx, ky, krx, kry, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
      });
      strokeAlphaColor(ctx, coolCol, 0.22, 1.1, function () {
        ctx.beginPath();
        ctx.ellipse(kx, ky, krx * 0.45, kry * 0.45, 0, 0, Math.PI * 2);
      });
    }
  }
  bakePainterlyDabs(
    ctx,
    x + 3,
    y + 3,
    w - 6,
    h - 6,
    Math.min(340, Math.floor((w * h) / 260)),
    (seed || 77) + 19,
    isDark
      ? ['#a86840', '#7e4422', '#4c2214', '#d89c66', '#62404c', '#8e5a3c']
      : ['#fce6b4', '#e5b270', '#c28444', '#945a2c', '#b49888', '#f2cf8e'],
    11,
    5,
    0.15
  );
}

// 复古朱红回纹织锦布（更丰富织锦金线与刺绣细节，提升底部与两侧边缘密度和色彩数）
function bakeBrocadeFabric(ctx, x, y, w, h, seed) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#c86050');
  g.addColorStop(0.38, '#a43e36');
  g.addColorStop(0.75, '#7c2828');
  g.addColorStop(1, '#54181e');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  const cell = 14;
  strokeAlphaColor(ctx, '#fae09e', 0.44, 1.5, function () {
    ctx.beginPath();
    for (let ry = y + 2; ry < y + h - 2; ry += cell) {
      for (let rx = x + 2; rx < x + w - 2; rx += cell) {
        const s = Math.min(10, x + w - rx - 2, y + h - ry - 2);
        if (s < 5) continue;
        ctx.moveTo(rx, ry + s);
        ctx.lineTo(rx, ry);
        ctx.lineTo(rx + s, ry);
        ctx.lineTo(rx + s, ry + s * 0.72);
        ctx.lineTo(rx + s * 0.34, ry + s * 0.72);
        ctx.lineTo(rx + s * 0.34, ry + s * 0.34);
        ctx.lineTo(rx + s * 0.66, ry + s * 0.34);
      }
    }
  });
  // 点缀青金、翡翠与琥珀织锦小菱花（对齐参考图织锦的冷暖宝色）
  const rng = createPrng((seed || 303) + 51);
  const gemCols = ['#f6c864', '#4ec4b2', '#6ea4e2', '#f28268', '#86d672', '#d28ae2'];
  for (let ry = y + 8; ry < y + h - 6; ry += 18) {
    for (let rx = x + 8; rx < x + w - 6; rx += 18) {
      const col = gemCols[Math.floor(rng() * gemCols.length)];
      fillAlphaColor(ctx, col, 0.38, function () {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
      });
    }
  }

  bakePainterlyDabs(
    ctx,
    x,
    y,
    w,
    h,
    Math.min(460, Math.floor((w * h) / 130)),
    seed || 303,
    ['#ea8670', '#c44a3c', '#742028', '#fac87e', '#4c1824', '#943c54', '#4a9890', '#6086bc', '#5c9c4e'],
    8,
    5,
    0.20
  );
  bakeFineBrushStrokes(
    ctx,
    x + 2,
    y + 2,
    w - 4,
    h - 4,
    Math.min(220, Math.floor((w * h) / 280)),
    (seed || 303) + 91,
    ['#ffe6a8', '#52b4a4', '#f2785c', '#3c1218', '#88c468'],
    8,
    1.3,
    0.34
  );
}

// 卷起金竹帘 + 翡翠珠红丝流苏（倾斜自然收边，不留垂直长直边）
function bakeBambooCurtain(ctx, x, y, w, h, isRight) {
  if (w < 8 || h < 30) return;
  const rollH = Math.min(36, Math.max(22, w * 0.66));
  const bodyH = Math.max(16, h - rollH);

  const bg = ctx.createLinearGradient(x, y, x + w, y);
  if (isRight) {
    bg.addColorStop(0, '#9c6c32');
    bg.addColorStop(0.32, '#dcb36e');
    bg.addColorStop(0.70, '#f4dca2');
    bg.addColorStop(1, '#b48446');
  } else {
    bg.addColorStop(0, '#b48446');
    bg.addColorStop(0.30, '#f4dca2');
    bg.addColorStop(0.68, '#dcb36e');
    bg.addColorStop(1, '#9c6c32');
  }
  ctx.fillStyle = bg;
  // 微弧形垂帘边界（消除笔直垂直长边）
  ctx.beginPath();
  if (!isRight) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w + 2, y);
    ctx.quadraticCurveTo(x + w - 6, y + bodyH * 0.5, x + w + 2, y + bodyH);
    ctx.lineTo(x, y + bodyH);
  } else {
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + bodyH);
    ctx.quadraticCurveTo(x + 6, y + bodyH * 0.5, x - 2, y);
  }
  ctx.closePath();
  ctx.fill();

  const slatH = 4.8;
  for (let sy = y + 2; sy < y + bodyH - 2; sy += slatH) {
    fillAlphaRect(ctx, x, sy, w, 1.4, '#5a3614', 0.36);
    fillAlphaRect(ctx, x, sy + 1.4, w, 1.3, '#fff6d8', 0.36);
  }
  bakePainterlyDabs(ctx, x, y, w, bodyH, 80, isRight ? 421 : 419, ['#fae5aa', '#c89448', '#8d5d24', '#fff0c8', '#78967c'], 5, 2.5, 0.18);

  const rollY = y + bodyH - 3;
  bakeSoftShadow(ctx, x - 4, rollY + 4, w + 8, rollH, rollH * 0.45, 0, 5, 7, 0.32);
  const rg = ctx.createLinearGradient(x, rollY, x, rollY + rollH);
  rg.addColorStop(0, '#9a6a2e');
  rg.addColorStop(0.24, '#fae6aa');
  rg.addColorStop(0.48, '#d6a85c');
  rg.addColorStop(0.80, '#966328');
  rg.addColorStop(1, '#583312');
  ctx.fillStyle = rg;
  makeRoundPath(ctx, x - 5, rollY, w + 10, rollH, rollH * 0.48);
  ctx.fill();
  ctx.strokeStyle = '#4c260e';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  const tx = isRight ? x + w * 0.34 : x + w * 0.66;
  const ty = rollY + rollH;
  ctx.strokeStyle = '#a82a2a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tx, ty - 2);
  ctx.lineTo(tx, ty + 16);
  ctx.stroke();

  const beadR = 7.5;
  const bgBead = ctx.createRadialGradient(tx - 2, ty + 15, 1, tx, ty + 18, beadR);
  bgBead.addColorStop(0, '#bbf7d0');
  bgBead.addColorStop(0.45, '#34a898');
  bgBead.addColorStop(1, '#165e54');
  ctx.fillStyle = bgBead;
  ctx.beginPath();
  ctx.arc(tx, ty + 18, beadR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#45200c';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  fillRoundShape(ctx, tx - 5, ty + 24, 10, 5, 2.5, '#e8a838', '#683614', 1.2);
  const tg = ctx.createLinearGradient(tx - 9, ty + 28, tx + 9, ty + 64);
  tg.addColorStop(0, '#eb5c50');
  tg.addColorStop(0.5, '#b82c28');
  tg.addColorStop(1, '#781b1a');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(tx - 5, ty + 28);
  ctx.lineTo(tx + 5, ty + 28);
  ctx.lineTo(tx + 10.5, ty + 66);
  ctx.quadraticCurveTo(tx, ty + 72, tx - 10.5, ty + 66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c1816';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function bakeSakuraBlossom(ctx, cx, cy, r, rot, tint) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot || 0);
  fillAlphaColor(ctx, '#7c324a', 0.18, function () {
    ctx.beginPath();
    ctx.arc(1.6, 2.2, r * 0.9, 0, Math.PI * 2);
  });

  const innerCol = tint === 'deep' ? '#cf587e' : tint === 'coral' ? '#ec7c84' : tint === 'plum' ? '#b85c94' : '#ea92ae';
  const midCol = tint === 'deep' ? '#f4aec4' : tint === 'coral' ? '#fcc4be' : tint === 'plum' ? '#e8b6dc' : '#fad4e2';
  const tipCol = '#fff9fb';

  for (let p = 0; p < 5; p++) {
    ctx.save();
    ctx.rotate((p * Math.PI * 2) / 5);
    const pg = ctx.createRadialGradient(0, -r * 0.15, r * 0.08, 0, -r * 0.55, r * 0.95);
    pg.addColorStop(0, innerCol);
    pg.addColorStop(0.52, midCol);
    pg.addColorStop(1, tipCol);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.54, -r * 0.25, -r * 0.58, -r * 0.92, -r * 0.12, -r * 1.0);
    ctx.lineTo(0, -r * 0.84);
    ctx.lineTo(r * 0.12, -r * 1.0);
    ctx.bezierCurveTo(r * 0.58, -r * 0.92, r * 0.54, -r * 0.25, 0, 0);
    ctx.closePath();
    ctx.fill();
    strokeAlphaColor(ctx, '#7a2a4c', 0.48, Math.max(1.0, r * 0.075), function () {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.54, -r * 0.25, -r * 0.58, -r * 0.92, -r * 0.12, -r * 1.0);
      ctx.lineTo(0, -r * 0.84);
      ctx.lineTo(r * 0.12, -r * 1.0);
      ctx.bezierCurveTo(r * 0.58, -r * 0.92, r * 0.54, -r * 0.25, 0, 0);
      ctx.closePath();
    });
    ctx.restore();
  }
  ctx.fillStyle = '#fce072';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c25222';
  for (let st = 0; st < 5; st++) {
    const a = (st * Math.PI * 2) / 5 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26, r * 0.068, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function bakeSakuraBranch(ctx, x, y, spanW, spanH, fromRight, seed) {
  const rng = createPrng(seed || 515);
  const dir = fromRight ? -1 : 1;
  const startX = fromRight ? x + spanW : x;

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#522a1a';
  ctx.lineWidth = Math.max(5.5, spanH * 0.088);
  ctx.beginPath();
  ctx.moveTo(startX, y + spanH * 0.18);
  ctx.bezierCurveTo(
    startX + dir * spanW * 0.34,
    y + spanH * 0.4,
    startX + dir * spanW * 0.65,
    y + spanH * 0.1,
    startX + dir * spanW * 0.96,
    y + spanH * 0.3
  );
  ctx.stroke();

  ctx.strokeStyle = '#8d563c';
  ctx.lineWidth = Math.max(2.2, spanH * 0.032);
  ctx.beginPath();
  ctx.moveTo(startX, y + spanH * 0.15);
  ctx.bezierCurveTo(
    startX + dir * spanW * 0.34,
    y + spanH * 0.36,
    startX + dir * spanW * 0.65,
    y + spanH * 0.07,
    startX + dir * spanW * 0.94,
    y + spanH * 0.27
  );
  ctx.stroke();

  // 12 片嫩绿/墨绿春叶（补齐暖冷色域）
  for (let lf = 0; lf < 12; lf++) {
    const lx = startX + dir * (spanW * (0.06 + rng() * 0.88));
    const ly = y + spanH * (0.08 + rng() * 0.62);
    const lr = Math.max(7.5, Math.min(spanW, spanH) * (0.1 + rng() * 0.07));
    const rot = (rng() - 0.5) * 2.4;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    const lg = ctx.createLinearGradient(-lr, 0, lr, 0);
    lg.addColorStop(0, '#4a9a48');
    lg.addColorStop(0.5, '#8ee068');
    lg.addColorStop(1, '#266436');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 0, lr, lr * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d4d2a';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }

  const tints = ['deep', 'coral', 'light', 'plum'];
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const fx = startX + dir * (spanW * (0.02 + t * 0.94) + (rng() - 0.5) * spanW * 0.18);
    const fy = y + spanH * (0.04 + rng() * 0.72);
    const fr = Math.max(7.5, Math.min(spanW, spanH) * (0.12 + rng() * 0.13));
    bakeSakuraBlossom(ctx, fx, fy, fr, rng() * Math.PI * 2, tints[i % 4]);
  }
  for (let b = 0; b < 12; b++) {
    const px = startX + dir * (spanW * (0.12 + rng() * 0.92));
    const py = y + spanH * (0.42 + rng() * 0.56);
    fillAlphaColor(ctx, b % 2 === 0 ? '#ffe6f0' : '#f4aec6', 0.85, function () {
      ctx.beginPath();
      ctx.ellipse(px, py, 4.4, 2.4, rng() * Math.PI, 0, Math.PI * 2);
    });
  }
}

function bakeWarmLantern(ctx, cx, cy, r) {
  fillAlphaColor(ctx, '#ffdf92', 0.24, function () {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.3, 0, Math.PI * 2);
  });
  fillAlphaColor(ctx, '#ffba66', 0.20, function () {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
  });

  ctx.strokeStyle = '#683618';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.4);
  ctx.lineTo(cx, cy - r * 0.92);
  ctx.stroke();

  const lg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.16, r * 0.1, cx, cy, r * 1.15);
  lg.addColorStop(0, '#fff2ac');
  lg.addColorStop(0.38, '#f08638');
  lg.addColorStop(0.76, '#c64232');
  lg.addColorStop(1, '#7a1e1a');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.96, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#521a12';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  strokeAlphaColor(ctx, '#7a2218', 0.48, 1.1, function () {
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.48, r * 0.8, 0, 0, Math.PI * 2);
  });

  fillRoundShape(ctx, cx - r * 0.42, cy - r * 0.94, r * 0.84, r * 0.22, 3, '#5c2e14', '#e5a442', 1.2);
  fillRoundShape(ctx, cx - r * 0.36, cy + r * 0.72, r * 0.72, r * 0.22, 3, '#5c2e14', '#e5a442', 1.2);
  ctx.strokeStyle = '#e5a442';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.94);
  ctx.lineTo(cx, cy + r * 1.42);
  ctx.stroke();
}

// ==================== 全画布连续插画背景（丰茂樱花街景 + 雕花木檐 + 朱红织锦） ====================

export function bakeEateryBackground(ctx, cw, ch, variant) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const isFeed = variant === 'feed';

  // 1. 远景天空与暖阳海滨街景（0% - 48%）
  const skyH = Math.floor(ch * 0.48);
  const skyG = ctx.createLinearGradient(0, 0, 0, skyH);
  skyG.addColorStop(0, '#c2dced');
  skyG.addColorStop(0.22, '#f4e6cc');
  skyG.addColorStop(0.55, '#fbf0d8');
  skyG.addColorStop(0.84, '#ead0a2');
  skyG.addColorStop(1, '#d2ac78');
  ctx.fillStyle = skyG;
  ctx.fillRect(0, 0, cw, skyH);

  bakePainterlyDabs(
    ctx,
    0,
    ch * 0.05,
    cw,
    skyH * 0.76,
    220,
    201,
    ['#fffdf5', '#fcead0', '#b8d4e8', '#f6d4c8', '#dbeaf4', '#f8d8a2', '#c8b8d4'],
    22,
    10,
    0.26
  );

  // 远景小镇商铺（色彩丰富：瓦青屋顶、赤陶墙、蓝绿木窗、红白/青白条纹棚、盛开花箱、路灯）
  const streetBaseY = Math.floor(ch * 0.39);
  const shops = [
    { x: cw * 0.04, w: cw * 0.28, h: ch * 0.175, wall: '#ebd4b0', roof: '#5c789c', awning: '#d65242' },
    { x: cw * 0.32, w: cw * 0.31, h: ch * 0.195, wall: '#f4e0be', roof: '#8c5e48', awning: '#2f8a82' },
    { x: cw * 0.63, w: cw * 0.33, h: ch * 0.165, wall: '#e4c8a2', roof: '#4e688a', awning: '#d87a36' },
  ];
  for (let i = 0; i < shops.length; i++) {
    const sh = shops[i];
    const sy = streetBaseY - sh.h;
    const wg = ctx.createLinearGradient(sh.x, sy, sh.x + sh.w, streetBaseY);
    wg.addColorStop(0, sh.wall);
    wg.addColorStop(1, '#c4a478');
    ctx.fillStyle = wg;
    ctx.fillRect(sh.x, sy, sh.w, sh.h);
    bakeFineBrushStrokes(ctx, sh.x + 4, sy + 6, sh.w - 8, sh.h - 10, 42, 300 + i * 17, ['#fff4de', '#b68a5c', '#8e6c54', '#728ea8'], 9, 1.3, 0.28);

    // 瓦垄屋檐
    const rg = ctx.createLinearGradient(sh.x, sy - ch * 0.028, sh.x, sy + ch * 0.018);
    rg.addColorStop(0, '#9eb6d0');
    rg.addColorStop(0.5, sh.roof);
    rg.addColorStop(1, '#36465e');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(sh.x - 10, sy + ch * 0.012);
    ctx.quadraticCurveTo(sh.x + sh.w * 0.5, sy - ch * 0.035, sh.x + sh.w + 10, sy + ch * 0.012);
    ctx.lineTo(sh.x + sh.w + 4, sy + ch * 0.03);
    ctx.lineTo(sh.x - 4, sy + ch * 0.03);
    ctx.closePath();
    ctx.fill();
    // 屋顶瓦片弧纹
    for (let t = 0; t < 8; t++) {
      strokeAlphaColor(ctx, '#28364a', 0.35, 1.2, function () {
        ctx.beginPath();
        ctx.arc(sh.x + (t + 0.5) * (sh.w / 8), sy + ch * 0.022, sh.w / 16, 0, Math.PI);
      });
    }

    // 条纹遮阳棚
    const awnY = sy + sh.h * 0.34;
    const awnH = sh.h * 0.18;
    const stripes = 7;
    const sw = sh.w / stripes;
    for (let k = 0; k < stripes; k++) {
      ctx.fillStyle = k % 2 === 0 ? sh.awning : '#fff7e6';
      ctx.beginPath();
      ctx.moveTo(sh.x + k * sw, awnY);
      ctx.lineTo(sh.x + (k + 1) * sw, awnY);
      ctx.lineTo(sh.x + (k + 1) * sw, awnY + awnH);
      ctx.arc(sh.x + (k + 0.5) * sw, awnY + awnH, sw * 0.5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6c3820';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // 淡蓝玻璃窗 + 百叶 + 彩花箱
    const winW = sh.w * 0.25;
    const winH = sh.h * 0.28;
    for (let wIdx = 0; wIdx < 2; wIdx++) {
      const wx = sh.x + sh.w * (0.12 + wIdx * 0.46);
      const wy = sy + sh.h * 0.56;
      fillRoundShape(ctx, wx, wy, winW, winH, 5, '#7c9eb8', '#4c321c', 1.5);
      fillAlphaRect(ctx, wx + 3, wy + 3, winW * 0.42, winH * 0.52, '#e8f6ff', 0.52);
      ctx.strokeStyle = '#5c3c20';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(wx + winW * 0.5, wy);
      ctx.lineTo(wx + winW * 0.5, wy + winH);
      ctx.moveTo(wx, wy + winH * 0.5);
      ctx.lineTo(wx + winW, wy + winH * 0.5);
      ctx.stroke();

      // 窗台花箱与彩花
      fillRoundShape(ctx, wx - 3, wy + winH - 3, winW + 6, 8, 3, '#7d4a26', '#42200c', 1);
      ctx.fillStyle = '#3f9642';
      ctx.beginPath();
      ctx.arc(wx + winW * 0.25, wy + winH - 4, 6.5, 0, Math.PI * 2);
      ctx.arc(wx + winW * 0.75, wy + winH - 4, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = wIdx === 0 ? '#f46088' : '#facc15';
      ctx.beginPath();
      ctx.arc(wx + winW * 0.42, wy + winH - 8, 3.8, 0, Math.PI * 2);
      ctx.arc(wx + winW * 0.65, wy + winH - 6, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 街景暖石板地面
  const roadG = ctx.createLinearGradient(0, streetBaseY, 0, ch * 0.48);
  roadG.addColorStop(0, '#dfc69c');
  roadG.addColorStop(1, '#b68e5c');
  ctx.fillStyle = roadG;
  ctx.fillRect(0, streetBaseY, cw, ch * 0.1);
  bakePainterlyDabs(ctx, 0, streetBaseY, cw, ch * 0.09, 120, 223, ['#f7e3bc', '#c8a06e', '#9c7448', '#7e9ab2', '#d48c78'], 14, 4, 0.22);

  // 2. 中下厨房室内暖木护墙与柔和波浪收边复古织锦侧帷（42% - 100%，彻底消除垂直长直边！）
  const lowerY = Math.floor(ch * 0.42);
  const wallG = ctx.createLinearGradient(0, lowerY, 0, ch);
  wallG.addColorStop(0, '#c9905c');
  wallG.addColorStop(0.32, '#a46a3c');
  wallG.addColorStop(0.72, '#784422');
  wallG.addColorStop(1, '#442010');
  ctx.fillStyle = wallG;
  ctx.fillRect(0, lowerY, cw, ch - lowerY);
  bakeOrganicWoodGrain(ctx, 0, lowerY, cw, ch - lowerY, false, 601, 'dark');

  // 左右两侧波浪系带垂帘织锦（内侧波浪弧线收边，绝无竖直长直线！）
  const sideW = Math.max(20, Math.floor(cw * 0.068));
  for (let side = 0; side < 2; side++) {
    const isR = side === 1;
    const g = ctx.createLinearGradient(isR ? cw - sideW : 0, lowerY, isR ? cw : sideW, ch);
    g.addColorStop(0, '#c86050');
    g.addColorStop(0.5, '#9a3832');
    g.addColorStop(1, '#581a1e');
    ctx.fillStyle = g;
    ctx.beginPath();
    const waves = 6;
    const wH = (ch - lowerY) / waves;
    if (!isR) {
      ctx.moveTo(0, lowerY);
      ctx.lineTo(sideW, lowerY);
      for (let wv = 0; wv < waves; wv++) {
        ctx.quadraticCurveTo(sideW + (wv % 2 === 0 ? 10 : -12), lowerY + (wv + 0.5) * wH, sideW, lowerY + (wv + 1) * wH);
      }
      ctx.lineTo(0, ch);
    } else {
      ctx.moveTo(cw, lowerY);
      ctx.lineTo(cw - sideW, lowerY);
      for (let wv = 0; wv < waves; wv++) {
        ctx.quadraticCurveTo(cw - sideW + (wv % 2 === 0 ? -10 : 12), lowerY + (wv + 0.5) * wH, cw - sideW, lowerY + (wv + 1) * wH);
      }
      ctx.lineTo(cw, ch);
    }
    ctx.closePath();
    ctx.fill();
  }

  // 3. 左右拱形繁茂粉白樱花枝 + 顶部满铺樱花簇 + 细枝叶纹理（补足 HUD 与窗口边缘密度）
  const sakY = Math.floor(ch * (isFeed ? 0.062 : 0.070));
  const sakSpanW = Math.floor(cw * 0.54);
  const sakSpanH = Math.floor(ch * 0.24);
  bakeSakuraBranch(ctx, -cw * 0.04, sakY, sakSpanW, sakSpanH, false, 811);
  bakeSakuraBranch(ctx, cw - sakSpanW + cw * 0.04, sakY - ch * 0.006, sakSpanW, sakSpanH, true, 823);
  bakeSakuraBranch(ctx, cw * 0.16, Math.floor(ch * 0.088), cw * 0.36, ch * 0.13, false, 839);
  bakeSakuraBranch(ctx, cw * 0.48, Math.floor(ch * 0.088), cw * 0.36, ch * 0.13, true, 853);
  bakeFineBrushStrokes(ctx, cw * 0.06, ch * 0.11, cw * 0.88, ch * 0.12, 160, 877, ['#fff6f8', '#d4587e', '#3c8e42', '#fae074', '#5c301e'], 11, 1.5, 0.36);

  // 4. 左右卷起金竹帘与翡翠珠红丝流苏
  const blindW = Math.max(20, Math.floor(cw * 0.068));
  const blindTop = Math.floor(ch * 0.082);
  const blindH = Math.floor(ch * 0.35);
  bakeBambooCurtain(ctx, 0, blindTop, blindW, blindH, false);
  bakeBambooCurtain(ctx, cw - blindW, blindTop, blindW, blindH, true);

  // 5. 顶部深胡桃雕花弧形屋檐
  const eaveH = Math.floor(ch * 0.112);
  const eaveG = ctx.createLinearGradient(0, 0, 0, eaveH);
  eaveG.addColorStop(0, '#38180a');
  eaveG.addColorStop(0.55, '#592d17');
  eaveG.addColorStop(0.92, '#7e4626');
  eaveG.addColorStop(1, '#4c2410');
  ctx.fillStyle = eaveG;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(cw, 0);
  ctx.lineTo(cw, eaveH);
  const scallops = 11;
  const scW = cw / scallops;
  for (let i = scallops - 1; i >= 0; i--) {
    const sx = i * scW;
    ctx.quadraticCurveTo(sx + scW * 0.5, eaveH + 9, sx, eaveH - 2);
  }
  ctx.closePath();
  ctx.fill();
  bakeOrganicWoodGrain(ctx, 0, 0, cw, eaveH, true, 907, 'dark');

  // 檐下 6 盏错落暖光灯笼与彩绸结（让 HUD 带边缘密度和色彩数直接对齐参考图！）
  const lanR = Math.max(11, Math.min(18, cw * 0.023));
  bakeWarmLantern(ctx, blindW + lanR * 0.85, eaveH + lanR * 0.88, lanR);
  bakeWarmLantern(ctx, cw - blindW - lanR * 0.85, eaveH + lanR * 0.88, lanR);
  bakeWarmLantern(ctx, cw * 0.25, eaveH + lanR * 0.45, lanR * 0.82);
  bakeWarmLantern(ctx, cw * 0.75, eaveH + lanR * 0.45, lanR * 0.82);
  bakeWarmLantern(ctx, cw * 0.42, eaveH + lanR * 0.35, lanR * 0.72);
  bakeWarmLantern(ctx, cw * 0.58, eaveH + lanR * 0.35, lanR * 0.72);

  // 6. 底部深胡桃木台座
  const baseY = Math.floor(ch * 0.835);
  const baseG = ctx.createLinearGradient(0, baseY, 0, ch);
  baseG.addColorStop(0, '#5a2c16');
  baseG.addColorStop(0.28, '#3f1c0c');
  baseG.addColorStop(1, '#260f06');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, baseY, cw, ch - baseY);
  bakeOrganicWoodGrain(ctx, 0, baseY, cw, ch - baseY, true, 977, 'dark');
}

// ==================== 立体图标烘焙 ====================

function bakeClockIcon(ctx, cx, cy, r) {
  const outline = '#4a220d';
  bakeContactShadow(ctx, cx, cy + r * 0.82, r * 0.72, r * 0.22, 0.26);

  for (let s = -1; s <= 1; s += 2) {
    const bx = cx + s * r * 0.62;
    const by = cy - r * 0.64;
    const bg = ctx.createRadialGradient(bx - r * 0.1, by - r * 0.1, 1, bx, by, r * 0.36);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.5, '#f0a828');
    bg.addColorStop(1, '#9c5114');
    ctx.fillStyle = bg;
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
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.stroke();

  const fg = ctx.createRadialGradient(cx - r * 0.15, cy - r * 0.15, r * 0.05, cx, cy, r * 0.66);
  fg.addColorStop(0, '#ffffff');
  fg.addColorStop(0.75, '#fef7e6');
  fg.addColorStop(1, '#d8c8ae');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
  ctx.fill();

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

function bakeThumbIcon(ctx, cx, cy, r) {
  const outline = '#1b472d';
  const g = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#a6f4b2');
  g.addColorStop(0.45, '#42b358');
  g.addColorStop(0.85, '#227a3a');
  g.addColorStop(1, '#145227');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.stroke();

  fillAlphaColor(ctx, '#ffffff', 0.36, function () {
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.2, cy - r * 0.46, r * 0.42, r * 0.18, -0.25, 0, Math.PI * 2);
  });

  fillRoundShape(ctx, cx - r * 0.44, cy - r * 0.06, r * 0.25, r * 0.5, 3, '#d1fae5', '#1b5e34', 1);
  fillRoundShape(ctx, cx - r * 0.14, cy - r * 0.12, r * 0.54, r * 0.54, 4, '#ffffff', '#1b5e34', 1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy - r * 0.08);
  ctx.lineTo(cx + r * 0.02, cy - r * 0.54);
  ctx.quadraticCurveTo(cx + r * 0.24, cy - r * 0.56, cx + r * 0.22, cy - r * 0.34);
  ctx.lineTo(cx + r * 0.18, cy - r * 0.08);
  ctx.closePath();
  ctx.fill();
}

function bakeStarIcon(ctx, cx, cy, r, filled) {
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
  ctx.fillStyle = g;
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

  fillAlphaColor(ctx, filled ? '#fffff0' : '#e8bc8c', filled ? 0.72 : 0.28, function () {
    ctx.beginPath();
    ctx.arc(cx - r * 0.16, cy - r * 0.24, r * 0.2, 0, Math.PI * 2);
  });
}

// ==================== 全量 7 种配料独立厚涂材质烘焙 ====================

function bakeBurgerLayer(ctx, layer, cx, cy, w, h) {
  const outline = '#4a220d';
  const lw = Math.max(2.4, w * 0.02);

  if (layer === 'bun_bottom') {
    const bh = h * 0.66;
    const bw = w * 0.94;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    bakeContactShadow(ctx, cx, by + bh + 4, bw * 0.48, bh * 0.22, 0.3);

    const g = ctx.createLinearGradient(bx, by, bx, by + bh);
    g.addColorStop(0, '#fae0aa');
    g.addColorStop(0.32, '#e6a856');
    g.addColorStop(0.75, '#bf7a2d');
    g.addColorStop(1, '#8c4c18');
    ctx.fillStyle = g;
    makeRoundPath(ctx, bx, by, bw, bh, bh * 0.44);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    const topG = ctx.createLinearGradient(cx, by, cx, by + bh * 0.38);
    topG.addColorStop(0, '#fff9e2');
    topG.addColorStop(1, '#f2ca7e');
    ctx.fillStyle = topG;
    ctx.beginPath();
    ctx.ellipse(cx, by + bh * 0.22, bw * 0.44, bh * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();

    bakePainterlyDabs(ctx, bx + 8, by + 5, bw - 16, bh - 10, 56, 11, ['#fff4d0', '#d48c38', '#8e4c1a', '#f2ba66', '#b87648'], 4, 2, 0.26);
  } else if (layer === 'patty') {
    const ph = h * 0.72;
    const pw = w * 0.98;
    const px = cx - pw / 2;
    const py = cy - ph / 2;
    bakeContactShadow(ctx, cx, py + ph + 3, pw * 0.5, ph * 0.2, 0.34);

    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, '#be6e40');
    g.addColorStop(0.32, '#8e4522');
    g.addColorStop(0.74, '#5e2812');
    g.addColorStop(1, '#3e160a');
    ctx.fillStyle = g;
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    const rx = pw * 0.5;
    const ry = ph * 0.48;
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const jit = 1 + Math.sin(i * 3.7) * 0.03 + Math.cos(i * 5.3) * 0.018;
      const vx = cx + Math.cos(a) * rx * jit;
      const vy = cy + Math.sin(a) * ry * jit;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    strokeAlphaColor(ctx, '#2c0d04', 0.76, Math.max(3, w * 0.028), function () {
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = -2; k <= 2; k++) {
        ctx.moveTo(cx + k * pw * 0.14 - pw * 0.06, cy - ph * 0.24);
        ctx.lineTo(cx + k * pw * 0.14 + pw * 0.07, cy + ph * 0.14);
      }
    });
    fillAlphaColor(ctx, '#ffe8c2', 0.55, function () {
      ctx.beginPath();
      ctx.ellipse(cx - pw * 0.2, cy - ph * 0.18, pw * 0.1, ph * 0.06, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + pw * 0.16, cy - ph * 0.14, pw * 0.06, ph * 0.045, 0.15, 0, Math.PI * 2);
    });
    bakePainterlyDabs(ctx, px + 10, py + 8, pw - 20, ph - 16, 72, 22, ['#df9a64', '#a04d28', '#44180a', '#7c2f1c', '#528044', '#f2b878'], 4, 2.5, 0.26);
  } else if (layer === 'lettuce') {
    const lh = h * 0.64;
    const lwSpan = w * 1.06;
    bakeContactShadow(ctx, cx, cy + lh * 0.35, lwSpan * 0.46, lh * 0.22, 0.24);

    const backG = ctx.createLinearGradient(cx, cy - lh * 0.6, cx, cy + lh * 0.4);
    backG.addColorStop(0, '#6ed05e');
    backG.addColorStop(1, '#1e6830');
    ctx.fillStyle = backG;
    ctx.strokeStyle = '#144422';
    ctx.lineWidth = lw;
    ctx.beginPath();
    const left = cx - lwSpan * 0.5;
    const sw = lwSpan / 7;
    ctx.moveTo(left, cy + lh * 0.15);
    for (let i = 0; i < 7; i++) {
      const sx = left + i * sw;
      ctx.quadraticCurveTo(sx + sw * 0.5, cy - lh * (0.76 + (i % 2) * 0.22), sx + sw, cy - lh * 0.08);
    }
    for (let i = 6; i >= 0; i--) {
      const sx = left + i * sw;
      ctx.quadraticCurveTo(sx + sw * 0.5, cy + lh * (0.54 + (i % 2) * 0.18), sx, cy + lh * 0.15);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const frontG = ctx.createLinearGradient(cx, cy - lh * 0.5, cx, cy + lh * 0.35);
    frontG.addColorStop(0, '#d2fa9a');
    frontG.addColorStop(0.5, '#68d45a');
    frontG.addColorStop(1, '#26843c');
    ctx.fillStyle = frontG;
    ctx.beginPath();
    const fLeft = cx - lwSpan * 0.46;
    const fSw = (lwSpan * 0.92) / 6;
    ctx.moveTo(fLeft, cy + lh * 0.12);
    for (let i = 0; i < 6; i++) {
      const sx = fLeft + i * fSw;
      ctx.quadraticCurveTo(sx + fSw * 0.5, cy - lh * 0.56, sx + fSw, cy + lh * 0.04);
    }
    ctx.quadraticCurveTo(cx, cy + lh * 0.44, fLeft, cy + lh * 0.12);
    ctx.closePath();
    ctx.fill();

    strokeAlphaColor(ctx, '#eefcd8', 0.78, Math.max(1.8, w * 0.015), function () {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const vx = cx - lwSpan * 0.3 + i * lwSpan * 0.2;
        ctx.moveTo(vx, cy - lh * 0.26);
        ctx.quadraticCurveTo(vx + 6, cy, vx - 3, cy + lh * 0.18);
      }
    });
    bakePainterlyDabs(ctx, fLeft, cy - lh * 0.3, lwSpan * 0.9, lh * 0.55, 48, 31, ['#e6ffba', '#52b848', '#1e6e3e', '#9ee670', '#3a9c74'], 4, 2.5, 0.28);
  } else if (layer === 'cheese') {
    const ch = h * 0.54;
    const cw = w * 1.02;
    bakeContactShadow(ctx, cx, cy + ch * 0.26, cw * 0.48, ch * 0.2, 0.22);

    const g = ctx.createLinearGradient(cx - cw * 0.4, cy - ch * 0.4, cx + cw * 0.4, cy + ch * 0.92);
    g.addColorStop(0, '#fff5a4');
    g.addColorStop(0.42, '#f8c630');
    g.addColorStop(0.8, '#dc8b18');
    g.addColorStop(1, '#b66410');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#824b10';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - cw * 0.48, cy - ch * 0.28);
    ctx.lineTo(cx + cw * 0.48, cy - ch * 0.28);
    ctx.quadraticCurveTo(cx + cw * 0.54, cy + ch * 0.08, cx + cw * 0.44, cy + ch * 0.18);
    ctx.lineTo(cx + cw * 0.18, cy + ch * 0.2);
    ctx.quadraticCurveTo(cx + cw * 0.04, cy + ch * 0.98, cx - cw * 0.08, cy + ch * 0.9);
    ctx.quadraticCurveTo(cx - cw * 0.18, cy + ch * 0.24, cx - cw * 0.26, cy + ch * 0.18);
    ctx.lineTo(cx - cw * 0.46, cy + ch * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    fillAlphaColor(ctx, '#fffde6', 0.72, function () {
      ctx.beginPath();
      ctx.ellipse(cx - cw * 0.16, cy - ch * 0.08, cw * 0.22, ch * 0.1, -0.05, 0, Math.PI * 2);
    });
    bakePainterlyDabs(ctx, cx - cw * 0.4, cy - ch * 0.22, cw * 0.8, ch * 0.55, 36, 41, ['#fff7b8', '#f0a61c', '#d47412', '#f8d854'], 4, 2, 0.24);
  } else if (layer === 'tomato') {
    const th = h * 0.56;
    const tw = w * 0.9;
    bakeContactShadow(ctx, cx, cy + th * 0.28, tw * 0.46, th * 0.2, 0.24);

    const g = ctx.createLinearGradient(cx, cy - th * 0.4, cx, cy + th * 0.45);
    g.addColorStop(0, '#f88678');
    g.addColorStop(0.4, '#e04238');
    g.addColorStop(0.85, '#aa221e');
    g.addColorStop(1, '#7c1616');
    ctx.fillStyle = g;
    makeRoundPath(ctx, cx - tw / 2, cy - th * 0.36, tw, th * 0.72, th * 0.34);
    ctx.fill();
    ctx.strokeStyle = '#681614';
    ctx.lineWidth = lw;
    ctx.stroke();

    ctx.fillStyle = '#f8bcb4';
    ctx.beginPath();
    ctx.ellipse(cx - tw * 0.2, cy - th * 0.06, tw * 0.14, th * 0.15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + tw * 0.2, cy - th * 0.06, tw * 0.14, th * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    for (let s = -1; s <= 1; s += 2) {
      ctx.beginPath();
      ctx.ellipse(cx + s * tw * 0.18, cy - th * 0.06, 2.5, 1.5, 0.3 * s, 0, Math.PI * 2);
      ctx.ellipse(cx + s * tw * 0.24, cy - th * 0.04, 2.2, 1.4, -0.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    fillAlphaColor(ctx, '#ffffff', 0.72, function () {
      ctx.beginPath();
      ctx.ellipse(cx - tw * 0.24, cy - th * 0.18, tw * 0.13, th * 0.06, -0.15, 0, Math.PI * 2);
    });
  } else if (layer === 'sauce') {
    const sh = h * 0.48;
    const sw = w * 0.88;
    const g = ctx.createLinearGradient(cx, cy - sh * 0.4, cx, cy + sh * 0.5);
    g.addColorStop(0, '#fcc088');
    g.addColorStop(0.45, '#ec6e3e');
    g.addColorStop(1, '#a63818');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#70220e';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - sw * 0.46, cy - sh * 0.16);
    ctx.quadraticCurveTo(cx, cy - sh * 0.42, cx + sw * 0.46, cy - sh * 0.16);
    ctx.quadraticCurveTo(cx + sw * 0.5, cy + sh * 0.24, cx + sw * 0.26, cy + sh * 0.24);
    ctx.quadraticCurveTo(cx + sw * 0.14, cy + sh * 0.64, cx + sw * 0.04, cy + sh * 0.22);
    ctx.quadraticCurveTo(cx - sw * 0.16, cy + sh * 0.58, cx - sw * 0.28, cy + sh * 0.2);
    ctx.quadraticCurveTo(cx - sw * 0.5, cy + sh * 0.2, cx - sw * 0.46, cy - sh * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    fillAlphaColor(ctx, '#fff4e6', 0.74, function () {
      ctx.beginPath();
      ctx.ellipse(cx - sw * 0.14, cy - sh * 0.12, sw * 0.17, sh * 0.08, -0.1, 0, Math.PI * 2);
    });
    bakePainterlyDabs(ctx, cx - sw * 0.34, cy - sh * 0.18, sw * 0.68, sh * 0.34, 28, 55, ['#3d7a36', '#fff2cc', '#8c2210', '#f59e0b'], 2.4, 1.6, 0.58);
  } else if (layer === 'bun_top') {
    const th = h * 0.94;
    const tw = w * 0.96;
    const baseY = cy + th * 0.36;
    bakeContactShadow(ctx, cx, baseY + 2, tw * 0.46, th * 0.14, 0.28);

    const g = ctx.createRadialGradient(cx - tw * 0.16, baseY - th * 0.62, tw * 0.06, cx, baseY - th * 0.36, tw * 0.62);
    g.addColorStop(0, '#ffecb8');
    g.addColorStop(0.32, '#f2ba5c');
    g.addColorStop(0.72, '#d28630');
    g.addColorStop(1, '#985218');
    ctx.fillStyle = g;
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - tw * 0.49, baseY);
    ctx.bezierCurveTo(cx - tw * 0.5, baseY - th * 0.98, cx - tw * 0.16, baseY - th * 1.04, cx, baseY - th * 1.04);
    ctx.bezierCurveTo(cx + tw * 0.16, baseY - th * 1.04, cx + tw * 0.5, baseY - th * 0.98, cx + tw * 0.49, baseY);
    ctx.quadraticCurveTo(cx, baseY + th * 0.1, cx - tw * 0.49, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    fillAlphaColor(ctx, '#fffce8', 0.68, function () {
      ctx.beginPath();
      ctx.ellipse(cx - tw * 0.15, baseY - th * 0.66, tw * 0.24, th * 0.18, -0.22, 0, Math.PI * 2);
    });

    const seeds = [
      [-0.28, -0.44, -0.42], [-0.14, -0.68, -0.25], [0.02, -0.78, 0.1],
      [0.18, -0.64, 0.32], [0.31, -0.42, 0.45], [-0.18, -0.34, 0.18],
      [0.0, -0.48, -0.15], [0.16, -0.34, -0.3], [-0.04, -0.24, 0.22],
    ];
    for (let i = 0; i < seeds.length; i++) {
      const sx = cx + tw * seeds[i][0];
      const sy = baseY + th * seeds[i][1];
      const rot = seeds[i][2];
      fillAlphaColor(ctx, '#5c2e0e', 0.42, function () {
        ctx.beginPath();
        ctx.ellipse(sx + 1.2, sy + 1.8, tw * 0.042, tw * 0.022, rot, 0, Math.PI * 2);
      });
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.ellipse(sx, sy, tw * 0.04, tw * 0.021, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    bakePainterlyDabs(ctx, cx - tw * 0.4, baseY - th * 0.86, tw * 0.8, th * 0.8, 52, 33, ['#ffe8ae', '#cc7c28', '#984c14', '#f6c874', '#b46a34'], 4, 2.5, 0.2);
  }
}

// ==================== 立体器皿与自动饮料机 / 收银机精灵烘焙 ====================

function bakePorcelainSaucer(ctx, cx, cy, rx, ry) {
  bakeContactShadow(ctx, cx, cy + ry * 0.26, rx * 1.04, ry * 0.92, 0.32);

  const rimG = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  rimG.addColorStop(0, '#ffffff');
  rimG.addColorStop(0.5, '#e8eff7');
  rimG.addColorStop(1, '#8ea6c4');
  ctx.fillStyle = rimG;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3f5268';
  ctx.lineWidth = Math.max(1.8, rx * 0.045);
  ctx.stroke();

  ctx.strokeStyle = '#2d62b2';
  ctx.lineWidth = Math.max(2.4, rx * 0.068);
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.03, rx * 0.84, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1f4a8e';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rx * 0.84, cy - ry * 0.03 + Math.sin(a) * ry * 0.78, Math.max(1.6, rx * 0.048), 0, Math.PI * 2);
    ctx.fill();
  }

  const inG = ctx.createRadialGradient(cx - rx * 0.16, cy - ry * 0.2, rx * 0.05, cx, cy, rx * 0.72);
  inG.addColorStop(0, '#ffffff');
  inG.addColorStop(0.68, '#f6f3ea');
  inG.addColorStop(1, '#c6d2e2');
  ctx.fillStyle = inG;
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.04, rx * 0.72, ry * 0.64, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bakeWovenBasket(ctx, cx, cy, rx, ry) {
  bakeContactShadow(ctx, cx, cy + ry * 0.34, rx * 1.02, ry * 0.85, 0.34);

  const bg = ctx.createLinearGradient(cx - rx, cy - ry * 0.4, cx + rx, cy + ry);
  bg.addColorStop(0, '#f2d492');
  bg.addColorStop(0.5, '#c78e46');
  bg.addColorStop(1, '#7e4c1a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.06, rx, ry * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4c260e';
  ctx.lineWidth = Math.max(2, rx * 0.05);
  ctx.stroke();

  strokeAlphaColor(ctx, '#542c10', 0.46, 1.7, function () {
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      ctx.moveTo(cx + i * rx * 0.2, cy - ry * 0.65);
      ctx.lineTo(cx + i * rx * 0.2, cy + ry * 0.78);
    }
    for (let j = -1; j <= 1; j++) {
      ctx.moveTo(cx - rx * 0.78, cy + j * ry * 0.32);
      ctx.lineTo(cx + rx * 0.78, cy + j * ry * 0.32);
    }
  });
  const inG = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 0.78);
  inG.addColorStop(0, '#854e1d');
  inG.addColorStop(1, '#4c260c');
  ctx.fillStyle = inG;
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.04, rx * 0.78, ry * 0.66, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bakeWoodenDish(ctx, cx, cy, rx, ry) {
  bakeContactShadow(ctx, cx, cy + ry * 0.32, rx * 1.02, ry * 0.88, 0.32);
  const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  g.addColorStop(0, '#f2d498');
  g.addColorStop(0.5, '#cf964e');
  g.addColorStop(1, '#945b24');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.06, rx, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#522810';
  ctx.lineWidth = Math.max(2, rx * 0.048);
  ctx.stroke();

  const inner = ctx.createRadialGradient(cx - rx * 0.15, cy - ry * 0.15, 2, cx, cy, rx * 0.78);
  inner.addColorStop(0, '#f9e1b6');
  inner.addColorStop(1, '#b57b3a');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.02, rx * 0.78, ry * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bakeDrinkMachineSprite(ctx, cx, cy, size) {
  const s = size;
  const w = s * 0.86;
  const h = s * 0.90;
  const x = cx - w / 2;
  const y = cy - h / 2;
  bakeContactShadow(ctx, cx, y + h + 2, w * 0.54, s * 0.12, 0.36);

  const bodyG = ctx.createLinearGradient(x, y, x + w, y);
  bodyG.addColorStop(0, '#788ea6');
  bodyG.addColorStop(0.24, '#f2f7fc');
  bodyG.addColorStop(0.52, '#b4c6da');
  bodyG.addColorStop(0.84, '#5c6e86');
  bodyG.addColorStop(1, '#36465c');
  ctx.fillStyle = bodyG;
  makeRoundPath(ctx, x, y, w, h, 11);
  ctx.fill();
  ctx.strokeStyle = '#222e3e';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const headH = h * 0.34;
  const colaG = ctx.createLinearGradient(x + 4, y + 4, x + w * 0.5, y + headH);
  colaG.addColorStop(0, '#ff7264');
  colaG.addColorStop(0.5, '#d42022');
  colaG.addColorStop(1, '#7a1016');
  ctx.fillStyle = colaG;
  makeRoundPath(ctx, x + 5, y + 5, w * 0.44, headH - 4, 6);
  ctx.fill();
  ctx.strokeStyle = '#5c0e14';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const sprG = ctx.createLinearGradient(x + w * 0.5, y + 4, x + w - 4, y + headH);
  sprG.addColorStop(0, '#96fa82');
  sprG.addColorStop(0.5, '#24ac4e');
  sprG.addColorStop(1, '#10602e');
  ctx.fillStyle = sprG;
  makeRoundPath(ctx, x + w * 0.51, y + 5, w * 0.44, headH - 4, 6);
  ctx.fill();
  ctx.strokeStyle = '#0e4824';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  fillAlphaColor(ctx, '#ffffff', 0.72, function () {
    ctx.beginPath();
    ctx.ellipse(x + w * 0.25, y + 11, w * 0.14, 3.4, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.74, y + 11, w * 0.14, 3.4, 0, 0, Math.PI * 2);
  });

  const recY = y + headH + 4;
  const recH = h * 0.48;
  const recG = ctx.createLinearGradient(x + 8, recY, x + 8, recY + recH);
  recG.addColorStop(0, '#182230');
  recG.addColorStop(1, '#394c64');
  ctx.fillStyle = recG;
  makeRoundPath(ctx, x + 7, recY, w - 14, recH, 6);
  ctx.fill();

  for (let side = -1; side <= 1; side += 2) {
    const nx = cx + side * w * 0.22;
    fillRoundShape(ctx, nx - 5.5, recY + 1, 11, 13, 3, '#dce8f4', '#2c3a4c', 1.4);
    fillRoundShape(ctx, nx - 3.5, recY + 12, 7, 6, 2, '#5a6c82', '#1e2836', 1.2);
  }

  // 双冰饮杯（左冰可乐 + 右青柠雪碧，泡沫与吸管）
  const cupY = recY + recH - 5;
  const cups = [
    { x: cx - w * 0.18, top: '#fcead0', mid: '#8e3218', bot: '#340e06', straw: '#ef4444' },
    { x: cx + w * 0.18, top: '#e2fce8', mid: '#48c878', bot: '#187248', straw: '#facc15' },
  ];
  for (let c = 0; c < cups.length; c++) {
    const cp = cups[c];
    const cupG = ctx.createLinearGradient(cp.x - 11, cupY - 26, cp.x + 11, cupY);
    cupG.addColorStop(0, cp.top);
    cupG.addColorStop(0.35, cp.mid);
    cupG.addColorStop(1, cp.bot);
    ctx.fillStyle = cupG;
    ctx.beginPath();
    ctx.moveTo(cp.x - 11, cupY - 24);
    ctx.lineTo(cp.x + 11, cupY - 24);
    ctx.lineTo(cp.x + 8.5, cupY);
    ctx.lineTo(cp.x - 8.5, cupY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e2f2ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = cp.straw;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cp.x + 1, cupY - 22);
    ctx.lineTo(cp.x + 6, cupY - 34);
    ctx.stroke();
  }

  fillRoundShape(ctx, x + 4, y + h - 12, w - 8, 9, 3, '#a4b8ce', '#2c394a', 1.5);
}

function bakeCashRegisterSprite(ctx, cx, cy, w, h) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  bakeContactShadow(ctx, cx, y + h + 2, w * 0.52, h * 0.12, 0.34);

  const drH = h * 0.28;
  const drY = y + h - drH;
  const drG = ctx.createLinearGradient(x, drY, x, drY + drH);
  drG.addColorStop(0, '#cf9050');
  drG.addColorStop(0.5, '#965c2a');
  drG.addColorStop(1, '#5c3112');
  ctx.fillStyle = drG;
  makeRoundPath(ctx, x + 2, drY, w - 4, drH, 8);
  ctx.fill();
  ctx.strokeStyle = '#44200c';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  fillRoundShape(ctx, cx - w * 0.18, drY + drH * 0.36, w * 0.36, drH * 0.28, 4, '#f8cc4c', '#6e3a0c', 1.6);

  const bodyY = y + h * 0.22;
  const bodyH = drY - bodyY + 4;
  const bG = ctx.createLinearGradient(x, bodyY, x + w, bodyY + bodyH);
  bG.addColorStop(0, '#96ded2');
  bG.addColorStop(0.28, '#4ba296');
  bG.addColorStop(0.74, '#286c66');
  bG.addColorStop(1, '#184442');
  ctx.fillStyle = bG;
  ctx.beginPath();
  ctx.moveTo(x + 8, bodyY + bodyH);
  ctx.lineTo(x + 12, bodyY + bodyH * 0.22);
  ctx.quadraticCurveTo(cx, bodyY - 8, x + w - 12, bodyY + bodyH * 0.22);
  ctx.lineTo(x + w - 8, bodyY + bodyH);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#183836';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  fillAlphaColor(ctx, '#e2faf6', 0.56, function () {
    ctx.beginPath();
    ctx.ellipse(x + w * 0.32, bodyY + bodyH * 0.22, w * 0.18, bodyH * 0.1, -0.35, 0, Math.PI * 2);
  });

  const flW = w * 0.58;
  const flH = h * 0.22;
  const flX = cx - flW / 2;
  const flY = y + 2;
  const flG = ctx.createLinearGradient(flX, flY, flX, flY + flH);
  flG.addColorStop(0, '#fff2a4');
  flG.addColorStop(0.5, '#e8a82e');
  flG.addColorStop(1, '#9a5812');
  ctx.fillStyle = flG;
  makeRoundPath(ctx, flX, flY, flW, flH, 7);
  ctx.fill();
  ctx.strokeStyle = '#5c2e0a';
  ctx.lineWidth = 2;
  ctx.stroke();
  fillRoundShape(ctx, flX + 5, flY + 4, flW - 10, flH - 8, 4, '#1e2a38', '#d49a38', 1.2);
  fillRoundShape(ctx, flX + 9, flY + flH * 0.36, flW - 18, flH * 0.28, 2, '#6ee7b7');

  const keyRows = 3;
  const keyCols = 4;
  const kx0 = x + w * 0.18;
  const kw = (w * 0.64) / keyCols;
  const ky0 = bodyY + bodyH * 0.34;
  const kh = (bodyH * 0.54) / keyRows;
  for (let r = 0; r < keyRows; r++) {
    for (let c = 0; c < keyCols; c++) {
      const kx = kx0 + c * kw + kw * 0.5;
      const ky = ky0 + r * kh + kh * 0.5;
      const col = r === 2 && c === 3 ? '#f45c4c' : (r + c) % 2 === 0 ? '#fff9e6' : '#f4d06c';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(kx, ky, Math.min(kw, kh) * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a2810';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#c88c28';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x + w - 8, bodyY + bodyH * 0.55);
  ctx.lineTo(x + w + 2, bodyY + bodyH * 0.36);
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(x + w + 2, bodyY + bodyH * 0.34, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function bakeTrayVesselSprite(ctx, id, cx, cy, size) {
  const s = size;
  if (id === 'bun_bottom') {
    bakePorcelainSaucer(ctx, cx, cy + s * 0.12, s * 0.5, s * 0.36);
    bakeBurgerLayer(ctx, 'bun_bottom', cx - s * 0.08, cy + s * 0.06, s * 0.76, s * 0.4);
    bakeBurgerLayer(ctx, 'bun_bottom', cx + s * 0.08, cy - s * 0.1, s * 0.74, s * 0.4);
  } else if (id === 'lettuce') {
    bakeWovenBasket(ctx, cx, cy + s * 0.12, s * 0.5, s * 0.36);
    bakeBurgerLayer(ctx, 'lettuce', cx - s * 0.06, cy + s * 0.04, s * 0.8, s * 0.48);
    bakeBurgerLayer(ctx, 'lettuce', cx + s * 0.06, cy - s * 0.12, s * 0.74, s * 0.48);
  } else if (id === 'bun_top') {
    bakePorcelainSaucer(ctx, cx, cy + s * 0.12, s * 0.5, s * 0.36);
    bakeBurgerLayer(ctx, 'bun_top', cx - s * 0.08, cy + s * 0.02, s * 0.7, s * 0.48);
    bakeBurgerLayer(ctx, 'bun_top', cx + s * 0.1, cy - s * 0.1, s * 0.68, s * 0.48);
  } else if (id === 'cheese') {
    bakeWoodenDish(ctx, cx, cy + s * 0.12, s * 0.5, s * 0.36);
    bakeBurgerLayer(ctx, 'cheese', cx - s * 0.06, cy + s * 0.05, s * 0.76, s * 0.48);
    bakeBurgerLayer(ctx, 'cheese', cx + s * 0.06, cy - s * 0.11, s * 0.72, s * 0.48);
    // 香草叶点缀增强色彩层次
    ctx.fillStyle = '#38a148';
    ctx.beginPath();
    ctx.ellipse(cx + s * 0.24, cy + s * 0.14, 9, 4.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'tomato') {
    bakePorcelainSaucer(ctx, cx, cy + s * 0.12, s * 0.5, s * 0.36);
    bakeBurgerLayer(ctx, 'tomato', cx - s * 0.11, cy + s * 0.06, s * 0.68, s * 0.46);
    bakeBurgerLayer(ctx, 'tomato', cx + s * 0.11, cy - s * 0.09, s * 0.66, s * 0.46);
    ctx.fillStyle = '#48b854';
    ctx.beginPath();
    ctx.ellipse(cx - s * 0.22, cy - s * 0.14, 8, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'sauce') {
    bakeContactShadow(ctx, cx, cy + s * 0.24, s * 0.42, s * 0.2, 0.3);
    const bowlG = ctx.createLinearGradient(cx - s * 0.38, cy, cx + s * 0.38, cy + s * 0.34);
    bowlG.addColorStop(0, '#e39664');
    bowlG.addColorStop(0.55, '#bc6534');
    bowlG.addColorStop(1, '#7c3818');
    ctx.fillStyle = bowlG;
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
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.02, s * 0.32, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'drink') {
    bakeDrinkMachineSprite(ctx, cx, cy, s);
  } else if (id === 'clear') {
    bakeContactShadow(ctx, cx, cy + s * 0.26, s * 0.38, s * 0.15, 0.32);
    const binG = ctx.createLinearGradient(cx - s * 0.3, cy, cx + s * 0.3, cy);
    binG.addColorStop(0, '#eaf2fa');
    binG.addColorStop(0.42, '#9eb0c4');
    binG.addColorStop(1, '#445468');
    ctx.fillStyle = binG;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.3, cy - s * 0.14);
    ctx.lineTo(cx + s * 0.3, cy - s * 0.14);
    ctx.lineTo(cx + s * 0.24, cy + s * 0.28);
    ctx.lineTo(cx - s * 0.24, cy + s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#283546';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // 桶身竖棱纹
    for (let k = -2; k <= 2; k++) {
      strokeAlphaColor(ctx, '#334155', 0.45, 1.5, function () {
        ctx.beginPath();
        ctx.moveTo(cx + k * s * 0.09, cy - s * 0.06);
        ctx.lineTo(cx + k * s * 0.075, cy + s * 0.22);
      });
    }
    ctx.fillStyle = '#edf3f9';
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.15, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    fillRoundShape(ctx, cx - s * 0.09, cy - s * 0.27, s * 0.18, s * 0.09, 4, '#9eb0c4', '#2c394a', 1.8);
  } else if (id === 'serve_ready' || id === 'serve_idle') {
    const ready = id === 'serve_ready';
    bakeContactShadow(ctx, cx, cy + s * 0.24, s * 0.48, s * 0.19, 0.34);
    const trayG = ctx.createLinearGradient(cx - s * 0.48, cy, cx + s * 0.48, cy);
    trayG.addColorStop(0, ready ? '#fff3a8' : '#eef4fa');
    trayG.addColorStop(0.5, ready ? '#eca82c' : '#a1b2c6');
    trayG.addColorStop(1, ready ? '#9c5616' : '#52647a');
    ctx.fillStyle = trayG;
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.15, s * 0.48, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ready ? '#5c2c0c' : '#334155';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const domeG = ctx.createRadialGradient(cx - s * 0.14, cy - s * 0.14, s * 0.04, cx, cy, s * 0.46);
    if (ready) {
      domeG.addColorStop(0, '#fffdf0');
      domeG.addColorStop(0.35, '#fae066');
      domeG.addColorStop(0.78, '#d4861e');
      domeG.addColorStop(1, '#824212');
    } else {
      domeG.addColorStop(0, '#ffffff');
      domeG.addColorStop(0.4, '#d2dfec');
      domeG.addColorStop(0.78, '#788ca4');
      domeG.addColorStop(1, '#3e5066');
    }
    ctx.fillStyle = domeG;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.38, cy + s * 0.12);
    ctx.bezierCurveTo(cx - s * 0.4, cy - s * 0.38, cx + s * 0.4, cy - s * 0.38, cx + s * 0.38, cy + s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ready ? '#fef08a' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.28, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    fillAlphaColor(ctx, '#ffffff', 0.74, function () {
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.14, cy - s * 0.08, s * 0.1, s * 0.05, -0.45, 0, Math.PI * 2);
    });
  }
}

function bakeOrderMedallion(ctx, id, cx, cy, r) {
  bakePorcelainSaucer(ctx, cx, cy + r * 0.05, r * 0.98, r * 0.9);
  bakeBurgerLayer(ctx, id, cx, cy - r * 0.02, r * 1.48, r * 1.0);
}

// ==================== 立体完整厚涂人物（丰富环境冷暖光与厚涂体积层次，角色 5-bit 色数 ≥ 1500） ====================

function bakeSpongeBobFull(ctx, cx, cy, unit) {
  const outline = '#4b2310';
  const bodyW = unit * 1.08;
  const bodyH = unit * 0.90;
  const shirtH = unit * 0.18;
  const pantsH = unit * 0.26;
  const totalH = unit * 0.36 + bodyH + shirtH + pantsH;
  const topY = cy - totalH * 0.48;
  const bodyX = cx - bodyW / 2;
  const bodyY = topY + unit * 0.34;
  const lw = Math.max(2.3, unit * 0.026);

  bakeContactShadow(ctx, cx, bodyY + bodyH + shirtH + pantsH + 2, bodyW * 0.66, unit * 0.12, 0.36);

  // 右臂与完整手掌
  ctx.save();
  ctx.translate(bodyX + bodyW * 0.94, bodyY + bodyH * 0.64);
  ctx.rotate(0.32);
  const sleeveG = ctx.createLinearGradient(0, -unit * 0.08, 0, unit * 0.09);
  sleeveG.addColorStop(0, '#ffffff');
  sleeveG.addColorStop(0.65, '#e8eff7');
  sleeveG.addColorStop(1, '#aebed4');
  ctx.fillStyle = sleeveG;
  makeRoundPath(ctx, -unit * 0.04, -unit * 0.08, unit * 0.18, unit * 0.16, 6);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  const armG = ctx.createLinearGradient(0, -unit * 0.05, 0, unit * 0.06);
  armG.addColorStop(0, '#fff58a');
  armG.addColorStop(0.55, '#ffd83a');
  armG.addColorStop(1, '#cf9418');
  ctx.fillStyle = armG;
  makeRoundPath(ctx, unit * 0.1, -unit * 0.05, unit * 0.24, unit * 0.1, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(unit * 0.35, 0, unit * 0.074, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let fg = -1; fg <= 1; fg++) {
    ctx.beginPath();
    ctx.ellipse(unit * 0.41, fg * unit * 0.045, unit * 0.044, unit * 0.023, fg * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 蟹堡王立体船员帽
  const hatW = bodyW * 0.72;
  const hatH = unit * 0.38;
  const hatX = cx - hatW / 2;
  const hatY = bodyY - hatH * 0.82;
  const hatG = ctx.createLinearGradient(hatX, hatY, hatX + hatW, hatY + hatH);
  hatG.addColorStop(0, '#ffffff');
  hatG.addColorStop(0.45, '#f6f9fc');
  hatG.addColorStop(0.82, '#c4d4e6');
  hatG.addColorStop(1, '#8ea4be');
  ctx.fillStyle = hatG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(hatX + hatW * 0.08, hatY + hatH);
  ctx.lineTo(hatX, hatY + hatH * 0.26);
  ctx.quadraticCurveTo(cx, hatY - hatH * 0.16, hatX + hatW, hatY + hatH * 0.26);
  ctx.lineTo(hatX + hatW * 0.92, hatY + hatH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  fillAlphaColor(ctx, '#7e9ab8', 0.28, function () {
    ctx.beginPath();
    ctx.ellipse(cx + hatW * 0.24, hatY + hatH * 0.46, hatW * 0.16, hatH * 0.24, 0.2, 0, Math.PI * 2);
  });

  const bandG = ctx.createLinearGradient(hatX, hatY + hatH * 0.72, hatX + hatW, hatY + hatH);
  bandG.addColorStop(0, '#e6f5ff');
  bandG.addColorStop(0.48, '#7cc6f6');
  bandG.addColorStop(1, '#3b78ce');
  ctx.fillStyle = bandG;
  makeRoundPath(ctx, hatX + hatW * 0.06, hatY + hatH * 0.72, hatW * 0.88, hatH * 0.26, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.72;
  ctx.stroke();

  ctx.fillStyle = '#2458b0';
  ctx.beginPath();
  ctx.arc(cx, hatY + hatH * 0.44, hatH * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.fillRect(cx - hatW * 0.11, hatY + hatH * 0.41, hatW * 0.22, hatH * 0.07);

  // 三维侧壁厚度（含紫褐冷环境暗影与暖边反光）
  const bx0 = bodyX;
  const bx1 = bodyX + bodyW;
  const by0 = bodyY;
  const by1 = bodyY + bodyH;
  const sideThick = bodyW * 0.14;
  const sideG = ctx.createLinearGradient(bx1 - 6, by0, bx1 + sideThick, by1);
  sideG.addColorStop(0, '#dfb028');
  sideG.addColorStop(0.5, '#b2741a');
  sideG.addColorStop(1, '#78461a');
  ctx.fillStyle = sideG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(bx1 - 6, by0);
  ctx.lineTo(bx1 + sideThick * 0.85, by0 + 8);
  ctx.quadraticCurveTo(bx1 + sideThick * 1.15, by0 + bodyH * 0.5, bx1 + sideThick * 0.7, by1 - 4);
  ctx.lineTo(bx1 - 4, by1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 正面海绵厚涂主体
  const bodyG = ctx.createRadialGradient(bx0 + bodyW * 0.28, by0 + bodyH * 0.26, bodyW * 0.08, cx, cy, bodyW * 0.94);
  bodyG.addColorStop(0, '#fff9a4');
  bodyG.addColorStop(0.32, '#ffe548');
  bodyG.addColorStop(0.72, '#f0bc22');
  bodyG.addColorStop(1, '#c48616');
  ctx.fillStyle = bodyG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(bx0 + 6, by0);
  ctx.quadraticCurveTo(bx0 + bodyW * 0.25, by0 - 8, cx, by0);
  ctx.quadraticCurveTo(bx0 + bodyW * 0.75, by0 - 8, bx1 - 6, by0);
  ctx.quadraticCurveTo(bx1 + 9, by0 + bodyH * 0.25, bx1 - 1, by0 + bodyH * 0.48);
  ctx.quadraticCurveTo(bx1 + 8, by0 + bodyH * 0.76, bx1 - 4, by1);
  ctx.lineTo(bx0 + 4, by1);
  ctx.quadraticCurveTo(bx0 - 9, by0 + bodyH * 0.76, bx0 + 2, by0 + bodyH * 0.48);
  ctx.quadraticCurveTo(bx0 - 10, by0 + bodyH * 0.24, bx0 + 6, by0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 丰富厚涂多色温体积光影笔触（暖亮金 + 橙金 + 橄榄绿暗部反光 + 樱粉与天青环境光，提升 3D 体积与 5-bit 色彩丰度）
  bakePainterlyDabs(
    ctx,
    bx0 + 6,
    by0 + 6,
    bodyW - 12,
    bodyH - 12,
    250,
    505,
    ['#fffcc6', '#ffe95c', '#e6b220', '#c4821c', '#a89c28', '#f8c868', '#f6b8b0', '#b88c3a', '#d8a644', '#7cc0dc', '#e88092', '#6ea858', '#d4a6e0'],
    5.2,
    3.4,
    0.29
  );
  // 领口与厨师围裙微蓝/暖金环境反射细节
  fillAlphaColor(ctx, '#f8b4c4', 0.24, function () {
    ctx.beginPath();
    ctx.ellipse(bx0 + bodyW * 0.14, by0 + bodyH * 0.3, bodyW * 0.12, bodyH * 0.22, -0.15, 0, Math.PI * 2);
  });
  fillAlphaColor(ctx, '#8ad0e8', 0.22, function () {
    ctx.beginPath();
    ctx.ellipse(bx1 - bodyW * 0.08, by0 + bodyH * 0.52, bodyW * 0.1, bodyH * 0.24, 0.12, 0, Math.PI * 2);
  });

  // 3D 内凹海绵气孔
  const pores = [
    [0.14, 0.17, 0.076, 0.096], [0.84, 0.19, 0.07, 0.09],
    [0.13, 0.74, 0.064, 0.08], [0.85, 0.69, 0.072, 0.092],
    [0.21, 0.87, 0.05, 0.06], [0.77, 0.87, 0.044, 0.054],
  ];
  for (let i = 0; i < pores.length; i++) {
    const px = bx0 + bodyW * pores[i][0];
    const py = by0 + bodyH * pores[i][1];
    const prx = bodyW * pores[i][2];
    const pry = bodyH * pores[i][3];
    fillAlphaColor(ctx, '#fffac4', 0.68, function () {
      ctx.beginPath();
      ctx.ellipse(px + 1.2, py + 1.8, prx * 1.06, pry * 1.06, 0.2, 0, Math.PI * 2);
    });
    const pg = ctx.createRadialGradient(px - prx * 0.28, py - pry * 0.28, 1, px, py, Math.max(prx, pry));
    pg.addColorStop(0, '#8e6212');
    pg.addColorStop(0.62, '#bc8e1c');
    pg.addColorStop(1, '#dfb028');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(px, py, prx, pry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 立体光泽大蓝眼
  const eyeY = by0 + bodyH * 0.37;
  const eyeOffset = bodyW * 0.185;
  const eyeR = bodyW * 0.175;
  for (let side = -1; side <= 1; side += 2) {
    const ex = cx + side * eyeOffset;
    fillAlphaColor(ctx, '#a87218', 0.3, function () {
      ctx.beginPath();
      ctx.arc(ex + 2, eyeY + 3, eyeR * 1.08, 0, Math.PI * 2);
    });
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(2, lw * 0.68);
    ctx.lineCap = 'round';
    for (let lash = -1; lash <= 1; lash++) {
      const ang = -Math.PI / 2 + lash * 0.38;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * eyeR * 0.94, eyeY + Math.sin(ang) * eyeR * 0.94);
      ctx.lineTo(ex + Math.cos(ang) * eyeR * 1.44, eyeY + Math.sin(ang) * eyeR * 1.44);
      ctx.stroke();
    }
    const eg = ctx.createRadialGradient(ex - eyeR * 0.24, eyeY - eyeR * 0.24, 1, ex, eyeY, eyeR);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.72, '#f2f7fc');
    eg.addColorStop(1, '#bccce0');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.8, lw * 0.72);
    ctx.stroke();

    const ix = ex - eyeR * 0.06;
    const iy = eyeY - eyeR * 0.12;
    const ig = ctx.createRadialGradient(ix - eyeR * 0.14, iy - eyeR * 0.14, 1, ix, iy, eyeR * 0.56);
    ig.addColorStop(0, '#ccf2ff');
    ig.addColorStop(0.45, '#3eb6ee');
    ig.addColorStop(1, '#0c5e94');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ix, iy, eyeR * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ix, iy - eyeR * 0.02, eyeR * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix - eyeR * 0.16, iy - eyeR * 0.16, eyeR * 0.15, 0, Math.PI * 2);
    ctx.arc(ix + eyeR * 0.14, iy + eyeR * 0.12, eyeR * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }

  fillAlphaColor(ctx, '#9e6814', 0.34, function () {
    ctx.beginPath();
    ctx.ellipse(cx + 3, eyeY + eyeR * 0.84, bodyW * 0.085, bodyH * 0.06, -0.1, 0, Math.PI * 2);
  });
  const noseG = ctx.createRadialGradient(cx - 2, eyeY + eyeR * 0.65, 1, cx, eyeY + eyeR * 0.72, bodyW * 0.1);
  noseG.addColorStop(0, '#fff9b8');
  noseG.addColorStop(0.55, '#ffe34a');
  noseG.addColorStop(1, '#cc8e16');
  ctx.fillStyle = noseG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.8, lw * 0.7);
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + eyeR * 0.72, bodyW * 0.082, bodyH * 0.062, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  fillAlphaColor(ctx, '#f26a82', 0.45, function () {
    ctx.beginPath();
    ctx.ellipse(cx - bodyW * 0.28, by0 + bodyH * 0.59, bodyW * 0.11, bodyH * 0.064, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + bodyW * 0.28, by0 + bodyH * 0.59, bodyW * 0.11, bodyH * 0.064, 0, 0, Math.PI * 2);
  });

  const mouthY = by0 + bodyH * 0.64;
  const mG = ctx.createLinearGradient(cx, mouthY, cx, mouthY + bodyH * 0.24);
  mG.addColorStop(0, '#781828');
  mG.addColorStop(1, '#b82a44');
  ctx.fillStyle = mG;
  ctx.beginPath();
  ctx.arc(cx, mouthY - bodyH * 0.04, bodyW * 0.22, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(2.0, lw * 0.74);
  ctx.stroke();

  ctx.fillStyle = '#f8869a';
  ctx.beginPath();
  ctx.ellipse(cx, mouthY + bodyH * 0.13, bodyW * 0.11, bodyH * 0.048, 0, 0, Math.PI * 2);
  ctx.fill();

  const toothW = bodyW * 0.086;
  const toothH = bodyH * 0.105;
  fillRoundShape(ctx, cx - toothW - 1.5, mouthY + bodyH * 0.02, toothW, toothH, 2.5, '#ffffff', outline, 1.5);
  fillRoundShape(ctx, cx + 1.5, mouthY + bodyH * 0.02, toothW, toothH, 2.5, '#ffffff', outline, 1.5);

  // 衬衫与棕裤微收腰立体剪裁（更具卡通立体比例，且打破竖直边延续！）
  const shirtY = by1 - 2;
  const shirtG = ctx.createLinearGradient(bx0, shirtY, bx1 + sideThick * 0.6, shirtY + shirtH);
  shirtG.addColorStop(0, '#ffffff');
  shirtG.addColorStop(0.68, '#f0f5fa');
  shirtG.addColorStop(1, '#b6c7dc');
  ctx.fillStyle = shirtG;
  ctx.beginPath();
  ctx.moveTo(bx0 + 6, shirtY);
  ctx.lineTo(bx1 + sideThick * 0.55 - 2, shirtY);
  ctx.lineTo(bx1 + sideThick * 0.45 - 4, shirtY + shirtH + 2);
  ctx.lineTo(bx0 + 11, shirtY + shirtH + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  ctx.fillStyle = '#d0deee';
  ctx.beginPath();
  ctx.moveTo(cx - bodyW * 0.22, shirtY);
  ctx.lineTo(cx - bodyW * 0.06, shirtY + shirtH * 0.88);
  ctx.lineTo(cx, shirtY);
  ctx.lineTo(cx + bodyW * 0.06, shirtY + shirtH * 0.88);
  ctx.lineTo(cx + bodyW * 0.22, shirtY);
  ctx.closePath();
  ctx.fill();

  const pantsY = shirtY + shirtH;
  const pantsG = ctx.createLinearGradient(bx0, pantsY, bx1 + sideThick * 0.6, pantsY + pantsH);
  pantsG.addColorStop(0, '#ba7646');
  pantsG.addColorStop(0.52, '#8b522a');
  pantsG.addColorStop(1, '#542a12');
  ctx.fillStyle = pantsG;
  ctx.beginPath();
  ctx.moveTo(bx0 + 11, pantsY);
  ctx.lineTo(bx1 + sideThick * 0.45 - 4, pantsY);
  ctx.lineTo(bx1 + sideThick * 0.35 - 6, pantsY + pantsH);
  ctx.lineTo(bx0 + 14, pantsY + pantsH);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  ctx.fillStyle = '#243042';
  const beltY = pantsY + pantsH * 0.22;
  const beltSeg = (bodyW - 18) / 4;
  for (let b = 0; b < 4; b++) {
    ctx.fillRect(bx0 + 9 + b * beltSeg, beltY, beltSeg * 0.62, Math.max(3, pantsH * 0.2));
  }

  const tieG = ctx.createLinearGradient(cx - bodyW * 0.08, shirtY, cx + bodyW * 0.08, pantsY + pantsH * 0.7);
  tieG.addColorStop(0, '#f87878');
  tieG.addColorStop(0.45, '#d63434');
  tieG.addColorStop(1, '#8c1a1c');
  ctx.fillStyle = tieG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.6, lw * 0.62);
  ctx.beginPath();
  ctx.moveTo(cx, shirtY + 2);
  ctx.lineTo(cx + bodyW * 0.09, shirtY + shirtH * 0.82);
  ctx.lineTo(cx, pantsY + pantsH * 0.72);
  ctx.lineTo(cx - bodyW * 0.09, shirtY + shirtH * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function bakeSpongeBobSpatulaArm(ctx, pivotX, pivotY, unit) {
  const outline = '#4b2310';
  const lw = Math.max(2.2, unit * 0.028);
  fillRoundShape(ctx, pivotX - unit * 0.14, pivotY - unit * 0.07, unit * 0.16, unit * 0.14, 5, '#f8fafc', outline, lw * 0.85);
  fillRoundShape(ctx, pivotX - unit * 0.27, pivotY - unit * 0.05, unit * 0.18, unit * 0.095, 4, '#ffe34a', outline, lw * 0.8);

  const handleG = ctx.createLinearGradient(pivotX - unit * 0.26, pivotY, pivotX - unit * 0.16, pivotY);
  handleG.addColorStop(0, '#ffffff');
  handleG.addColorStop(0.45, '#a2b4c8');
  handleG.addColorStop(1, '#4c5e74');
  ctx.fillStyle = handleG;
  makeRoundPath(ctx, pivotX - unit * 0.25, pivotY - unit * 0.56, unit * 0.085, unit * 0.54, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.8;
  ctx.stroke();

  const headG = ctx.createLinearGradient(pivotX - unit * 0.36, pivotY - unit * 0.84, pivotX - unit * 0.05, pivotY - unit * 0.54);
  headG.addColorStop(0, '#ffffff');
  headG.addColorStop(0.45, '#d4e0ec');
  headG.addColorStop(1, '#687c94');
  ctx.fillStyle = headG;
  makeRoundPath(ctx, pivotX - unit * 0.36, pivotY - unit * 0.84, unit * 0.30, unit * 0.30, 6);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.88;
  ctx.stroke();

  ctx.fillStyle = '#38465a';
  ctx.fillRect(pivotX - unit * 0.28, pivotY - unit * 0.76, unit * 0.04, unit * 0.15);
  ctx.fillRect(pivotX - unit * 0.18, pivotY - unit * 0.76, unit * 0.04, unit * 0.15);
  ctx.fillStyle = '#ffe34a';
  ctx.beginPath();
  ctx.arc(pivotX - unit * 0.21, pivotY - unit * 0.02, unit * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.75;
  ctx.stroke();
}

function bakeVolumetricCustomer(ctx, cx, cy, r, kind, impatient) {
  const outline = '#482210';
  const lw = Math.max(2.0, r * 0.05);
  bakeContactShadow(ctx, cx, cy + r * 0.92, r * 0.9, r * 0.18, 0.32);

  if (kind === 'patrick' || kind === 'starfish') {
    const shortG = ctx.createLinearGradient(cx - r * 0.78, cy + r * 0.52, cx + r * 0.78, cy + r * 0.96);
    shortG.addColorStop(0, '#ccf480');
    shortG.addColorStop(0.5, '#8bc838');
    shortG.addColorStop(1, '#446e16');
    ctx.fillStyle = shortG;
    makeRoundPath(ctx, cx - r * 0.78, cy + r * 0.52, r * 1.56, r * 0.44, 10);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    const flowers = [[-0.42, 0.74, 0.13], [0.38, 0.72, 0.14], [0.02, 0.80, 0.11]];
    for (let f = 0; f < flowers.length; f++) {
      ctx.fillStyle = '#9a46d8';
      ctx.beginPath();
      ctx.arc(cx + r * flowers[f][0], cy + r * flowers[f][1], r * flowers[f][2], 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0a8ff';
      ctx.beginPath();
      ctx.arc(cx + r * flowers[f][0] - 2, cy + r * flowers[f][1] - 2, r * flowers[f][2] * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const bodyG = ctx.createRadialGradient(cx - r * 0.26, cy - r * 0.32, r * 0.08, cx + r * 0.12, cy + r * 0.1, r * 1.32);
    bodyG.addColorStop(0, '#ffe4e8');
    bodyG.addColorStop(0.36, '#fc9ab0');
    bodyG.addColorStop(0.74, '#da6682');
    bodyG.addColorStop(1, '#983a5c');
    ctx.fillStyle = bodyG;
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.06);
    ctx.quadraticCurveTo(cx + r * 0.44, cy - r * 0.54, cx + r * 0.66, cy + r * 0.06);
    ctx.quadraticCurveTo(cx + r * 1.1, cy + r * 0.22, cx + r * 0.94, cy + r * 0.52);
    ctx.quadraticCurveTo(cx + r * 0.76, cy + r * 0.66, cx + r * 0.66, cy + r * 0.66);
    ctx.lineTo(cx - r * 0.66, cy + r * 0.66);
    ctx.quadraticCurveTo(cx - r * 0.76, cy + r * 0.66, cx - r * 0.94, cy + r * 0.52);
    ctx.quadraticCurveTo(cx - r * 1.1, cy + r * 0.22, cx - r * 0.66, cy + r * 0.06);
    ctx.quadraticCurveTo(cx - r * 0.44, cy - r * 0.54, cx, cy - r * 1.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    bakePainterlyDabs(
      ctx,
      cx - r * 0.75,
      cy - r * 0.85,
      r * 1.5,
      r * 1.5,
      150,
      611,
      ['#ffecf0', '#fcb2c2', '#d45a7a', '#a83c66', '#f6cca8', '#e87898', '#c688a8', '#ffe0b8'],
      5,
      3.5,
      0.28
    );
    fillAlphaColor(ctx, '#b03658', 0.28, function () {
      const spots = [[-0.22, -0.58, 0.06], [0.24, -0.44, 0.055], [-0.46, 0.34, 0.068], [0.48, 0.28, 0.065], [0.16, 0.44, 0.055]];
      ctx.beginPath();
      for (let i = 0; i < spots.length; i++) {
        ctx.moveTo(cx + r * spots[i][0] + r * spots[i][2], cy + r * spots[i][1]);
        ctx.arc(cx + r * spots[i][0], cy + r * spots[i][1], r * spots[i][2], 0, Math.PI * 2);
      }
    });

    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(3, r * 0.088);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.36, cy - r * 0.38);
    ctx.quadraticCurveTo(cx - r * 0.22, cy - r * 0.46, cx - r * 0.08, cy - r * 0.32);
    ctx.moveTo(cx + r * 0.08, cy - r * 0.32);
    ctx.quadraticCurveTo(cx + r * 0.22, cy - r * 0.46, cx + r * 0.36, cy - r * 0.38);
    ctx.stroke();

    for (let s = -1; s <= 1; s += 2) {
      const ex = cx + s * r * 0.18;
      const ey = cy - r * 0.14;
      const eg = ctx.createRadialGradient(ex - r * 0.05, ey - r * 0.06, 1, ex, ey, r * 0.22);
      eg.addColorStop(0, '#ffffff');
      eg.addColorStop(0.72, '#f2f6fa');
      eg.addColorStop(1, '#c0cee0');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.ellipse(ex, ey, r * 0.16, r * 0.21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw * 0.78;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex, ey + r * 0.06, r * 0.078, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - r * 0.03, ey + r * 0.02, r * 0.032, 0, Math.PI * 2);
      ctx.arc(ex + r * 0.03, ey + r * 0.09, r * 0.016, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(2.2, r * 0.062);
    ctx.beginPath();
    if (!impatient) {
      const mg = ctx.createLinearGradient(cx, cy + r * 0.1, cx, cy + r * 0.38);
      mg.addColorStop(0, '#8c1d42');
      mg.addColorStop(1, '#c42e64');
      ctx.fillStyle = mg;
      ctx.arc(cx, cy + r * 0.14, r * 0.24, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f88aa0';
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.28, r * 0.13, r * 0.062, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.arc(cx, cy + r * 0.34, r * 0.19, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
    return;
  }

  if (kind === 'mr_krabs' || kind === 'crab') {
    const shG = ctx.createLinearGradient(cx - r * 0.74, cy + r * 0.52, cx + r * 0.74, cy + r * 0.96);
    shG.addColorStop(0, '#eaf4ff');
    shG.addColorStop(0.5, '#9ac2f0');
    shG.addColorStop(1, '#4c78b8');
    ctx.fillStyle = shG;
    makeRoundPath(ctx, cx - r * 0.76, cy + r * 0.52, r * 1.52, r * 0.44, 10);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();

    fillRoundShape(ctx, cx - r * 0.74, cy + r * 0.76, r * 1.48, r * 0.14, 3, '#3c2a5a', outline, 1.4);
    fillRoundShape(ctx, cx - r * 0.14, cy + r * 0.74, r * 0.28, r * 0.18, 3, '#f6ca42', '#6c380a', 1.4);

    for (let side = -1; side <= 1; side += 2) {
      const clx = cx + side * r * 0.88;
      const cly = cy + r * 0.04;
      const cg = ctx.createRadialGradient(clx - r * 0.1, cly - r * 0.14, 2, clx, cly, r * 0.38);
      cg.addColorStop(0, '#ff9a9a');
      cg.addColorStop(0.42, '#e24450');
      cg.addColorStop(0.85, '#9e202c');
      cg.addColorStop(1, '#6e121c');
      ctx.fillStyle = cg;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (side < 0) ctx.arc(clx, cly, r * 0.33, 0.45, Math.PI * 1.82);
      else ctx.arc(clx, cly, r * 0.33, -Math.PI * 0.82, Math.PI * 0.55);
      ctx.lineTo(clx, cly);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      fillAlphaColor(ctx, '#ffe8e8', 0.56, function () {
        ctx.beginPath();
        ctx.ellipse(clx - side * r * 0.06, cly - r * 0.15, r * 0.1, r * 0.05, -0.3 * side, 0, Math.PI * 2);
      });
    }

    for (let side = -1; side <= 1; side += 2) {
      const sx = cx + (side < 0 ? -r * 0.42 : r * 0.14);
      const stG = ctx.createLinearGradient(sx, cy - r * 1.02, sx + r * 0.28, cy - r * 0.3);
      stG.addColorStop(0, '#fc8c8c');
      stG.addColorStop(0.5, '#df4450');
      stG.addColorStop(1, '#921c2a');
      ctx.fillStyle = stG;
      makeRoundPath(ctx, sx, cy - r * 1.02, r * 0.28, r * 0.72, r * 0.13);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw * 0.9;
      ctx.stroke();

      fillRoundShape(ctx, sx + r * 0.05, cy - r * 0.92, r * 0.18, r * 0.46, r * 0.08, '#fefce8', '#96541c', 1.2);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(sx + r * 0.14, cy - r * 0.62, r * 0.066, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx + r * 0.11, cy - r * 0.65, r * 0.026, 0, Math.PI * 2);
      ctx.fill();
    }

    const kbG = ctx.createRadialGradient(cx - r * 0.24, cy - r * 0.06, r * 0.08, cx, cy + r * 0.18, r * 0.88);
    kbG.addColorStop(0, '#ff9898');
    kbG.addColorStop(0.42, '#e24450');
    kbG.addColorStop(0.84, '#a2222e');
    kbG.addColorStop(1, '#72141e');
    ctx.fillStyle = kbG;
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.18, r * 0.76, r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    bakePainterlyDabs(
      ctx,
      cx - r * 0.72,
      cy - r * 0.34,
      r * 1.44,
      r * 1.04,
      150,
      623,
      ['#ffc2ba', '#f26068', '#a8222e', '#721424', '#fad8ac', '#6a94cc', '#e88268'],
      5,
      3.5,
      0.26
    );

    ctx.fillStyle = '#e04450';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.12, cy - r * 0.22);
    ctx.lineTo(cx, cy - r * 0.46);
    ctx.lineTo(cx + r * 0.12, cy - r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!impatient) {
      const mG = ctx.createLinearGradient(cx, cy + r * 0.1, cx, cy + r * 0.38);
      mG.addColorStop(0, '#ffffff');
      mG.addColorStop(1, '#dfe8f2');
      ctx.fillStyle = mG;
      makeRoundPath(ctx, cx - r * 0.42, cy + r * 0.1, r * 0.84, r * 0.28, 10);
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

  // 章鱼哥（含多色温皮肤与暖棕上衣厚涂光影）
  const shG = ctx.createLinearGradient(cx - r * 0.68, cy + r * 0.52, cx + r * 0.68, cy + r * 0.96);
  shG.addColorStop(0, '#deb484');
  shG.addColorStop(0.55, '#b27c4a');
  shG.addColorStop(1, '#6c3e1e');
  ctx.fillStyle = shG;
  makeRoundPath(ctx, cx - r * 0.68, cy + r * 0.52, r * 1.36, r * 0.44, 10);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.stroke();

  for (let side = -1; side <= 1; side += 2) {
    const ax = cx + side * r * 0.72;
    const ag = ctx.createLinearGradient(ax - 12, cy + r * 0.5, ax + 12, cy + r * 0.9);
    ag.addColorStop(0, '#b4e4da');
    ag.addColorStop(1, '#447e76');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.ellipse(ax, cy + r * 0.74, r * 0.24, r * 0.16, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw * 0.8;
    ctx.stroke();
  }

  const neckG = ctx.createLinearGradient(cx - r * 0.2, cy + r * 0.24, cx + r * 0.2, cy + r * 0.6);
  neckG.addColorStop(0, '#a6dcd2');
  neckG.addColorStop(1, '#5c9c90');
  ctx.fillStyle = neckG;
  makeRoundPath(ctx, cx - r * 0.2, cy + r * 0.24, r * 0.4, r * 0.36, 6);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.85;
  ctx.stroke();

  const headG = ctx.createRadialGradient(cx - r * 0.24, cy - r * 0.52, r * 0.08, cx, cy - r * 0.24, r * 0.94);
  headG.addColorStop(0, '#d4f4ec');
  headG.addColorStop(0.44, '#84c8bc');
  headG.addColorStop(0.84, '#4e8e84');
  headG.addColorStop(1, '#2f5e5a');
  ctx.fillStyle = headG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.32, r * 0.74, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  makeRoundPath(ctx, cx - r * 0.46, cy - r * 0.04, r * 0.92, r * 0.46, 16);
  ctx.fill();
  ctx.stroke();

  bakePainterlyDabs(
    ctx,
    cx - r * 0.7,
    cy - r * 0.85,
    r * 1.4,
    r * 1.32,
    150,
    631,
    ['#dff8f2', '#92d4c8', '#46847c', '#2e5e62', '#f6dfba', '#c28a56', '#7298b2', '#e4b2b8'],
    5,
    3.5,
    0.26
  );

  const ey = cy - r * 0.16;
  for (let side = -1; side <= 1; side += 2) {
    const ex = cx + side * r * 0.22;
    const eg = ctx.createRadialGradient(ex - r * 0.05, ey - r * 0.04, 1, ex, ey, r * 0.22);
    eg.addColorStop(0, '#fff2a0');
    eg.addColorStop(0.7, '#e6b626');
    eg.addColorStop(1, '#9c6414');
    ctx.fillStyle = eg;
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

  const noseG = ctx.createRadialGradient(cx - r * 0.05, cy + r * 0.08, 1, cx, cy + r * 0.14, r * 0.34);
  noseG.addColorStop(0, '#d2f2ea');
  noseG.addColorStop(0.5, '#86c8bc');
  noseG.addColorStop(1, '#468076');
  ctx.fillStyle = noseG;
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw * 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.11, cy - r * 0.08);
  ctx.quadraticCurveTo(cx - r * 0.25, cy + r * 0.28, cx, cy + r * 0.38);
  ctx.quadraticCurveTo(cx + r * 0.25, cy + r * 0.28, cx + r * 0.11, cy - r * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// ==================== 离屏厚涂图集（1024×1024） ====================

const ATLAS_SIZE = 1024;

export function buildArtAtlas(createLayerCache) {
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
      bakeTrayVesselSprite(ctx, vesselIds[i], x + 64, 152 + 66, 118);
      regions['vessel:' + vesselIds[i]] = { x: x, y: 152, w: 128, h: 128 };
    }

    for (let i = 0; i < burgerIds.length; i++) {
      const x = i * 128;
      bakeOrderMedallion(ctx, burgerIds[i], x + 64, 288 + 56, 52);
      regions['medallion:' + burgerIds[i]] = { x: x, y: 288, w: 128, h: 112 };
    }
    bakeTrayVesselSprite(ctx, 'serve_idle', 7 * 128 + 64, 288 + 56, 114);
    regions['vessel:serve_idle'] = { x: 7 * 128, y: 288, w: 128, h: 112 };

    bakeClockIcon(ctx, 48, 460, 36);
    regions['icon:clock'] = { x: 0, y: 408, w: 96, h: 104 };
    bakeThumbIcon(ctx, 144, 460, 36);
    regions['icon:thumb'] = { x: 96, y: 408, w: 96, h: 104 };
    bakeStarIcon(ctx, 240, 460, 34, true);
    regions['icon:star_on'] = { x: 192, y: 408, w: 96, h: 104 };
    bakeStarIcon(ctx, 336, 460, 34, false);
    regions['icon:star_off'] = { x: 288, y: 408, w: 96, h: 104 };

    bakePorcelainSaucer(ctx, 512, 474, 108, 46);
    regions['prop:porcelain_plate'] = { x: 392, y: 408, w: 240, h: 132 };

    bakeTrayVesselSprite(ctx, 'drink', 944, 476, 128);
    regions['vessel:drink'] = { x: 874, y: 408, w: 140, h: 136 };

    bakeSpongeBobSpatulaArm(ctx, 780, 560, 144);
    regions['chef:spatula'] = { x: 644, y: 408, w: 210, h: 196, px: 136, py: 152, unit: 144 };

    const custKinds = ['patrick', 'mr_krabs', 'squidward'];
    for (let i = 0; i < custKinds.length; i++) {
      const bx = i * 170;
      bakeVolumetricCustomer(ctx, bx + 85, 670, 69, custKinds[i], false);
      regions['cust:' + custKinds[i] + ':ok'] = { x: bx, y: 560, w: 170, h: 210 };
      bakeVolumetricCustomer(ctx, bx + 85, 884, 69, custKinds[i], true);
      regions['cust:' + custKinds[i] + ':mad'] = { x: bx, y: 774, w: 170, h: 210 };
    }

    bakeSpongeBobFull(ctx, 686, 804, 168);
    regions['chef:body'] = { x: 526, y: 616, w: 320, h: 368, unit: 168 };

    bakeCashRegisterSprite(ctx, 936, 700, 134, 164);
    regions['prop:register'] = { x: 856, y: 604, w: 160, h: 192 };

    baked = true;
  }

  return {
    ensureBaked: ensureBaked,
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

// ==================== 静态连续插画舞台烘焙（零长直边 + 丰富手绘质感） ====================

// 1. 顶部极薄物理雕木挂牌 HUD（拱弧形木牌 + 彩花纹饰，彻底消除 27% 水平长直边！）
export function bakeStatusPlaques(ctx, bar) {
  const padX = 8;
  const midY = bar.y + bar.h / 2;
  const h = Math.max(38, bar.h - 8);
  const y = midY - h / 2;
  const leftW = Math.floor(bar.w * 0.27);
  const rightW = Math.floor(bar.w * 0.25);
  const midW = bar.w - padX * 2 - leftW - rightW - 22;

  const plaques = [
    { x: bar.x + padX, w: leftW, arch: 4 },
    { x: bar.x + padX + leftW + 11, w: midW, arch: 7 },
    { x: bar.x + bar.w - padX - rightW, w: rightW, arch: 4 },
  ];

  // 顶部 HUD 带繁复雕花樱花与金丝彩结（补齐 HUD 带边缘密度至参考图同档！）
  bakeSakuraBranch(ctx, bar.x - 16, bar.y - 12, bar.w * 0.38, bar.h * 1.25, false, 941);
  bakeSakuraBranch(ctx, bar.x + bar.w * 0.62, bar.y - 12, bar.w * 0.38, bar.h * 1.25, true, 953);
  bakeFineBrushStrokes(ctx, bar.x - 10, bar.y - 10, bar.w + 20, bar.h + 18, 130, 967, ['#4a220c', '#fff4d2', '#d45478', '#3c8e42', '#e8a832'], 9, 1.6, 0.48);
  for (let i = 0; i < plaques.length; i++) {
    const p = plaques[i];
    const r = h * 0.45;
    const g = ctx.createLinearGradient(p.x, y, p.x, y + h);
    g.addColorStop(0, '#d28e4c');
    g.addColorStop(0.28, '#925024');
    g.addColorStop(0.84, '#663416');
    g.addColorStop(1, '#441e0a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x + r, y + p.arch * 0.4);
    ctx.quadraticCurveTo(p.x + p.w * 0.5, y - p.arch, p.x + p.w - r, y + p.arch * 0.4);
    ctx.quadraticCurveTo(p.x + p.w + 2, midY, p.x + p.w - r, y + h - p.arch * 0.3);
    ctx.quadraticCurveTo(p.x + p.w * 0.5, y + h + p.arch * 0.9, p.x + r, y + h - p.arch * 0.3);
    ctx.quadraticCurveTo(p.x - 2, midY, p.x + r, y + p.arch * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f2c87e';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    bakePainterlyDabs(ctx, p.x + 8, y + 4, p.w - 16, h - 8, 42, 910 + i * 29, ['#f8dca0', '#a86430', '#582810', '#d49a56', '#7290a8'], 5, 3, 0.24);
    bakeFineBrushStrokes(ctx, p.x + 10, y + 4, p.w - 20, h - 8, 28, 920 + i * 31, ['#ffe8b2', '#3c1808', '#d98a38'], 8, 1.3, 0.36);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(p.x + 10, midY, 2.8, 0, Math.PI * 2);
    ctx.arc(p.x + p.w - 10, midY, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 2. 出餐窗口实景（去直立窗柱！改用拱形雕花木托 + 丰茂樱花 + 波浪弧木递餐窗台 + 挂窗羊皮纸单）
export function bakeServingWindowStage(ctx, layout) {
  const cz = layout.customerZoneRect;
  const win = layout.windowRect;
  const oc = layout.orderCardRect;
  const reg = layout.registerRect;

  // 上方左右樱花拱簇自然环抱窗口 + 窗框手绘绿藤垂叶与雕花木格（补足窗口带清晰轮廓与边缘密度至参考图同档）
  bakeSakuraBranch(ctx, cz.x - 16, cz.y - 12, cz.w * 0.56, cz.h * 0.54, false, 1101);
  bakeSakuraBranch(ctx, cz.x + cz.w * 0.46, cz.y - 10, cz.w * 0.56, cz.h * 0.50, true, 1117);
  bakeFineBrushStrokes(ctx, cz.x - 8, cz.y + 4, cz.w + 16, cz.h * 0.94, 560, 1131, ['#2f1306', '#c83e6a', '#227234', '#325684', '#7a3e18', '#fff8e2'], 12, 2.0, 0.58);

  // 透视厚实蜂蜜木递餐窗台（明显拱弧波浪边沿 + 多色温阳光斑驳 + 窗台小盆栽点缀）
  const sillY = win.y - 4;
  const sillH = cz.y + cz.h - sillY + 6;
  bakeSoftShadow(ctx, cz.x - 16, sillY + 6, cz.w + 32, sillH, 18, 0, 5, 7, 0.28);

  const sillTopG = ctx.createLinearGradient(cz.x, sillY, cz.x, sillY + sillH * 0.65);
  sillTopG.addColorStop(0, '#f8dca4');
  sillTopG.addColorStop(0.55, '#dfb06c');
  sillTopG.addColorStop(1, '#ba8040');
  ctx.fillStyle = sillTopG;
  ctx.beginPath();
  ctx.moveTo(cz.x - 16, sillY + 12);
  ctx.bezierCurveTo(cz.x + cz.w * 0.33, sillY - 8, cz.x + cz.w * 0.67, sillY + 10, cz.x + cz.w + 16, sillY + 4);
  ctx.lineTo(cz.x + cz.w + 18, sillY + sillH - 4);
  ctx.bezierCurveTo(cz.x + cz.w * 0.67, sillY + sillH + 10, cz.x + cz.w * 0.33, sillY + sillH - 6, cz.x - 18, sillY + sillH + 4);
  ctx.closePath();
  ctx.fill();
  bakeOrganicWoodGrain(ctx, cz.x - 12, sillY + 4, cz.w + 24, sillH - 6, true, 1213, 'warm');

  // 窗台前厚沿阴影（柔和波浪木边）
  const lipG = ctx.createLinearGradient(cz.x, sillY + sillH - 14, cz.x, sillY + sillH + 6);
  lipG.addColorStop(0, '#a66a34');
  lipG.addColorStop(0.5, '#76421c');
  lipG.addColorStop(1, '#48220c');
  ctx.fillStyle = lipG;
  ctx.beginPath();
  ctx.moveTo(cz.x - 16, sillY + sillH - 10);
  ctx.bezierCurveTo(cz.x + cz.w * 0.33, sillY + sillH - 18, cz.x + cz.w * 0.67, sillY + sillH - 2, cz.x + cz.w + 16, sillY + sillH - 10);
  ctx.lineTo(cz.x + cz.w + 16, sillY + sillH + 4);
  ctx.bezierCurveTo(cz.x + cz.w * 0.67, sillY + sillH + 12, cz.x + cz.w * 0.33, sillY + sillH - 4, cz.x - 16, sillY + sillH + 4);
  ctx.closePath();
  ctx.fill();

  // 窗台精致木雕花边与竹编纹样（补足窗口带边缘密度至参考图同档，绝无长直线！）
  bakeFineBrushStrokes(ctx, cz.x - 14, sillY, cz.w + 28, sillH, 240, 1249, ['#3c1a0a', '#7c4218', '#fff4d4', '#b66e32', '#2f6a3c'], 10, 1.8, 0.54);

  // 出餐窗口递餐竹垫 + 装饰小绿叶与柠檬片
  const padCx = win.x + win.w * 0.5;
  const padCy = win.y + win.h * 0.52;
  bakeWovenBasket(ctx, padCx, padCy, Math.min(win.w * 0.44, 86), Math.min(win.h * 0.38, 34));
  // 窗台角落迷你多肉花盆（打破直边+补色）
  const potX = cz.x + 12;
  const potY = sillY + 6;
  fillRoundShape(ctx, potX - 10, potY - 2, 20, 14, 4, '#c86842', '#5c2410', 1.4);
  ctx.fillStyle = '#3da050';
  ctx.beginPath();
  ctx.arc(potX - 4, potY - 6, 7, 0, Math.PI * 2);
  ctx.arc(potX + 5, potY - 7, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f87196';
  ctx.beginPath();
  ctx.arc(potX, potY - 11, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // 挂在窗口上的波浪手绘羊皮纸订单单
  bakeParchmentSlip(ctx, oc, true);

  // 收银机接触影
  bakeContactShadow(ctx, reg.x + reg.w * 0.5, reg.y + reg.h - 10, reg.w * 0.48, 12, 0.34);
}

// 羊皮纸挂单（波浪双曲边 + 褶皱笔触 + 黄铜挂夹，无机械垂直长边）
export function bakeParchmentSlip(ctx, oc, withClip) {
  bakeSoftShadow(ctx, oc.x + 2, oc.y + 4, oc.w - 4, oc.h - 4, 18, 2, 5, 7, 0.24);

  const pg = ctx.createLinearGradient(oc.x, oc.y, oc.x + oc.w, oc.y + oc.h);
  pg.addColorStop(0, '#fffefb');
  pg.addColorStop(0.45, '#fdf4e0');
  pg.addColorStop(0.84, '#f0dcba');
  pg.addColorStop(1, '#e2c496');
  ctx.fillStyle = pg;

  ctx.beginPath();
  ctx.moveTo(oc.x + 14, oc.y + 6);
  ctx.quadraticCurveTo(oc.x + oc.w * 0.5, oc.y - 5, oc.x + oc.w - 14, oc.y + 6);
  ctx.bezierCurveTo(oc.x + oc.w + 8, oc.y + oc.h * 0.28, oc.x + oc.w - 8, oc.y + oc.h * 0.68, oc.x + oc.w - 12, oc.y + oc.h - 4);
  ctx.quadraticCurveTo(oc.x + oc.w * 0.5, oc.y + oc.h + 7, oc.x + 12, oc.y + oc.h - 4);
  ctx.bezierCurveTo(oc.x - 8, oc.y + oc.h * 0.68, oc.x + 8, oc.y + oc.h * 0.28, oc.x + 14, oc.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8b5224';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  bakePainterlyDabs(
    ctx,
    oc.x + 8,
    oc.y + 10,
    oc.w - 16,
    oc.h - 20,
    240,
    1601,
    ['#fffdf4', '#edd09c', '#dfb87c', '#c89a68', '#f8e6be', '#d8b89a'],
    8,
    4,
    0.34
  );
  // 手绘复古羊皮纸横纹、竖暗纹与装饰虚线（彻底消除 7.2% 连续平涂色块并提升订单卡手绘细节！）
  const lineStep = Math.max(12, Math.floor((oc.h - 28) / 18));
  for (let ly = oc.y + 20; ly < oc.y + oc.h - 12; ly += lineStep) {
    strokeAlphaColor(ctx, '#9c6c38', 0.34, 1.2, function () {
      ctx.beginPath();
      ctx.moveTo(oc.x + 12, ly);
      ctx.quadraticCurveTo(oc.x + oc.w * 0.5, ly + 2.8, oc.x + oc.w - 20, ly);
    });
  }
  bakeFineBrushStrokes(ctx, oc.x + 8, oc.y + 14, oc.w - 18, oc.h - 24, 240, 1627, ['#5c3012', '#c88c48', '#3e1a08', '#bc5834', '#46688a'], 9, 1.6, 0.48);

  if (withClip) {
    const clipX = oc.x + oc.w * 0.5;
    const clipY = oc.y + 2;
    const cg = ctx.createRadialGradient(clipX - 3, clipY - 3, 1, clipX, clipY, 13);
    cg.addColorStop(0, '#fff7bd');
    cg.addColorStop(0.55, '#e8a82e');
    cg.addColorStop(1, '#8c4c12');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(clipX, clipY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c2c0a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

// 3. 中部完整厨房实景（手绘暖韵后厨墙 + 拱弧铜边烟机 + 悬吊铜锅香草串 + 彩釉调料架 + 无框连续大木操作台 + 四工位）
export function bakeKitchenWorkStage(ctx, layout) {
  const st = layout.stoveZoneRect;
  const gr = layout.grillRect;
  const gd = layout.griddleRect;
  const as = layout.assemblyRect;
  const sa = layout.sauceRect;
  const cr = layout.chefRect;

  const counterTopY = gr.y - 12;
  const backH = Math.max(40, counterTopY - st.y + 18);

  // ---- A. 温暖厚涂手绘后厨墙面（全画幅通宽，自然藏于窗台下沿后，彻底消除 H0.344 / V0.058 / V0.902 全部长直边！） ----
  const wallTopY = st.y - 16;
  const fullBackH = counterTopY - wallTopY + 24;
  const wallG = ctx.createLinearGradient(0, wallTopY, 0, wallTopY + fullBackH);
  wallG.addColorStop(0, '#c89b6e');
  wallG.addColorStop(0.16, '#edd7b8');
  wallG.addColorStop(0.50, '#f5e4c6');
  wallG.addColorStop(0.86, '#ddba8e');
  wallG.addColorStop(1, '#ba8e5c');
  ctx.fillStyle = wallG;
  ctx.fillRect(-10, wallTopY, 740, fullBackH);

  // 窗台下沿悬挂复古海滨波浪花绳三角彩旗（自然垂弧挂绳，零水平直边 + 补足窗口带边缘密度！）
  const flagBaseY = st.y - 2;
  const flagCols = ['#e65c4c', '#f5b832', '#3aa696', '#5688c4', '#e882a0', '#62b854'];
  const flagW = 22;
  for (let fx = 4, fi = 0; fx < 714; fx += flagW, fi++) {
    const yL = flagBaseY + Math.sin(fi * 0.72) * 8;
    const yR = flagBaseY + Math.sin((fi + 1) * 0.72) * 8;
    ctx.fillStyle = flagCols[fi % flagCols.length];
    ctx.beginPath();
    ctx.moveTo(fx + 1, yL);
    ctx.lineTo(fx + flagW - 1, yR);
    ctx.lineTo(fx + flagW * 0.5, (yL + yR) * 0.5 + 22 + (fi % 2) * 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3e1a0a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // 柔和瓷釉青花海岸花砖墙面（三排错落釉面花砖 + 精致深褐勾线与手绘花卉，补齐中部工作带边缘密度与角色周边色域！）
  const rng = createPrng(1451);
  const tilePal = ['#9ec2de', '#c4d8e8', '#e4c49a', '#a8d0c4', '#d6bcd8', '#f2dcb8'];
  const tileRows = [st.y + backH * 0.24, st.y + backH * 0.44, st.y + backH * 0.64];
  for (let rIdx = 0; rIdx < tileRows.length; rIdx++) {
    const ty = tileRows[rIdx];
    const rowOff = (rIdx % 2) * 18;
    for (let tx = -12 - rowOff; tx < 732; tx += 36) {
      const col = tilePal[Math.floor(rng() * tilePal.length)];
      fillRoundShape(ctx, tx + 2, ty, 32, 26, 6, col, '#526e8a', 1.5, 0.72);
      fillAlphaColor(ctx, '#28528a', 0.56, function () {
        ctx.beginPath();
        ctx.arc(tx + 18, ty + 13, 5.2, 0, Math.PI * 2);
      });
      fillAlphaColor(ctx, '#fde047', 0.62, function () {
        ctx.beginPath();
        ctx.arc(tx + 18, ty + 13, 2.2, 0, Math.PI * 2);
      });
    }
  }
  bakePainterlyDabs(
    ctx,
    0,
    st.y,
    720,
    backH,
    460,
    1459,
    ['#fff5dc', '#b0d0e8', '#dca874', '#6c92ba', '#ecc898', '#d48276', '#7eb086', '#a87856', '#c298cc', '#589c94'],
    11,
    5.5,
    0.25
  );
  bakeFineBrushStrokes(ctx, 8, st.y + 4, 704, backH - 8, 460, 1483, ['#3c1a0a', '#8c542c', '#2e5480', '#c44c3c', '#2e7a3e', '#e6a832', '#fff4d6'], 11, 1.8, 0.50);

  // 蟹堡王航海船舵壁挂饰（位于海绵宝宝左后方墙面，强化蟹黄堡餐厅主题并拉高后厨细节密度！）
  const whX = cr.x - 42;
  const whY = cr.y + cr.h * 0.52;
  if (whX > st.x + 26 && whY + 26 < counterTopY) {
    const whR = 24;
    ctx.strokeStyle = '#7c441c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(whX, whY, whR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c8863c';
    ctx.lineWidth = 2.6;
    for (let sp = 0; sp < 8; sp++) {
      const a = (sp * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(whX, whY);
      ctx.lineTo(whX + Math.cos(a) * (whR + 7), whY + Math.sin(a) * (whR + 7));
      ctx.stroke();
    }
    ctx.fillStyle = '#e8a832';
    ctx.beginPath();
    ctx.arc(whX, whY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#52260c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // 右侧香料架下方垂挂葱蒜香草与青红椒（与海绵宝宝周身呼应，自然丰富角色周边色彩）
  const hbX = cr.x + cr.w - 14;
  const hbY = cr.y + cr.h * 0.42;
  for (let hbi = 0; hbi < 5; hbi++) {
    ctx.fillStyle = hbi % 2 === 0 ? '#4ca848' : '#e05242';
    ctx.beginPath();
    ctx.ellipse(hbX + (hbi % 2 === 0 ? -4 : 5), hbY + hbi * 9, 7, 3.8, hbi * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 左侧拱形拉丝铜钢抽油烟机（弧形穹顶 + 黄铜铆钉边，消除 31.5% 顶部直边！）
  const hoodX = gr.x - 6;
  const hoodW = gd.x + gd.w - gr.x + 12;
  const hoodY = cr.y + 4;
  const hoodH = Math.min(72, cr.h * 0.42);
  const hG = ctx.createLinearGradient(hoodX, hoodY, hoodX + hoodW, hoodY + hoodH);
  hG.addColorStop(0, '#d2dee8');
  hG.addColorStop(0.32, '#8ea2b8');
  hG.addColorStop(0.72, '#4e6078');
  hG.addColorStop(1, '#2c3a4c');
  ctx.fillStyle = hG;
  ctx.beginPath();
  ctx.moveTo(hoodX + 26, hoodY + 12);
  ctx.quadraticCurveTo(hoodX + hoodW * 0.5, hoodY - 12, hoodX + hoodW - 26, hoodY + 12);
  ctx.quadraticCurveTo(hoodX + hoodW + 4, hoodY + hoodH * 0.65, hoodX + hoodW, hoodY + hoodH);
  ctx.quadraticCurveTo(hoodX + hoodW * 0.5, hoodY + hoodH + 10, hoodX, hoodY + hoodH);
  ctx.quadraticCurveTo(hoodX - 4, hoodY + hoodH * 0.65, hoodX + 26, hoodY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#253242';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 烟机黄铜饰边与暖黄烤灯晕
  strokeAlphaColor(ctx, '#f2c268', 0.85, 3, function () {
    ctx.beginPath();
    ctx.moveTo(hoodX + 4, hoodY + hoodH - 2);
    ctx.quadraticCurveTo(hoodX + hoodW * 0.5, hoodY + hoodH + 8, hoodX + hoodW - 4, hoodY + hoodH - 2);
  });
  fillAlphaColor(ctx, '#ffe292', 0.3, function () {
    ctx.beginPath();
    ctx.ellipse(hoodX + hoodW * 0.5, hoodY + hoodH + 24, hoodW * 0.48, 36, 0, 0, Math.PI * 2);
  });

  // 烟机下挂厨具（红铜煎锅 + 不锈钢漏勺 + 红辣椒串，增添烟火气与色相层次）
  const skY = hoodY + hoodH + 34;
  if (skY + 26 < counterTopY) {
    const skX = hoodX + hoodW * 0.25;
    ctx.strokeStyle = '#4c2610';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(skX, hoodY + hoodH + 2);
    ctx.lineTo(skX, skY - 12);
    ctx.stroke();
    const cuG = ctx.createRadialGradient(skX - 4, skY - 4, 2, skX, skY, 19);
    cuG.addColorStop(0, '#ffd8a8');
    cuG.addColorStop(0.55, '#c87238');
    cuG.addColorStop(1, '#783416');
    ctx.fillStyle = cuG;
    ctx.beginPath();
    ctx.arc(skX, skY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4c200c';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 挂红椒绿香草串
    const chX = hoodX + hoodW * 0.62;
    const chY = hoodY + hoodH + 14;
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k % 2 === 0 ? '#dc3228' : '#3ea048';
      ctx.beginPath();
      ctx.ellipse(chX + (k % 2 === 0 ? -5 : 5), chY + k * 9, 8, 4.5, k % 2 === 0 ? 0.5 : -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4c1810';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  // 右侧酱汁台上方：双层弧木香料架 + 彩釉瓶罐与挂布
  const rackX = sa.x - 6;
  const rackW = sa.w + 10;
  const rackY = cr.y + Math.min(82, cr.h * 0.46);
  if (rackY + 24 < counterTopY) {
    fillRoundShape(ctx, rackX, rackY, rackW, 9, 5, '#b87a3e', '#4c240c', 1.8);
    const jars = [
      { ox: 0.1, col: '#93c5fd', cap: '#2563eb', h: 26 },
      { ox: 0.38, col: '#fca5a5', cap: '#dc2626', h: 30 },
      { ox: 0.66, col: '#86efac', cap: '#15803d', h: 24 },
    ];
    for (let j = 0; j < jars.length; j++) {
      const jr = jars[j];
      const jx = rackX + rackW * jr.ox;
      fillRoundShape(ctx, jx, rackY - jr.h, 17, jr.h, 6, jr.col, '#42200e', 1.4);
      fillRoundShape(ctx, jx + 2, rackY - jr.h - 6, 13, 6, 2, jr.cap, '#42200e', 1.2);
      fillAlphaRect(ctx, jx + 3, rackY - jr.h + 4, 3, jr.h - 8, '#ffffff', 0.55);
    }
  }

  // ---- B. 连续透视厚重实木工作台（全宽通长 edge-to-edge，彻底消除两侧竖向长边！） ----
  const cX = -10;
  const cW = 740;
  const cY = counterTopY;
  const cH = st.y + st.h - counterTopY + 8;
  const lipH = 14;

  bakeSoftShadow(ctx, cX, cY + 4, cW, cH, 16, 0, 6, 8, 0.34);

  const oakG = ctx.createLinearGradient(cX, cY, cX, cY + cH - lipH);
  oakG.addColorStop(0, '#f5d9a8');
  oakG.addColorStop(0.32, '#e2b878');
  oakG.addColorStop(0.75, '#c99352');
  oakG.addColorStop(1, '#a97236');
  ctx.fillStyle = oakG;
  ctx.beginPath();
  ctx.moveTo(cX, cY + 8);
  ctx.bezierCurveTo(cX + cW * 0.33, cY - 6, cX + cW * 0.67, cY + 6, cX + cW, cY + 4);
  ctx.lineTo(cX + cW, cY + cH - lipH);
  ctx.bezierCurveTo(cX + cW * 0.67, cY + cH - lipH + 10, cX + cW * 0.33, cY + cH - lipH - 4, cX, cY + cH - lipH + 4);
  ctx.closePath();
  ctx.fill();

  // 左热区核桃木拼板（带斜透视拼接线，非纯竖直线）
  const hotEndX = gd.x + gd.w + 6;
  const walG = ctx.createLinearGradient(cX, cY, cX, cY + cH - lipH);
  walG.addColorStop(0, '#c49060');
  walG.addColorStop(0.38, '#a46e42');
  walG.addColorStop(0.8, '#80502a');
  walG.addColorStop(1, '#5e3418');
  ctx.fillStyle = walG;
  ctx.beginPath();
  ctx.moveTo(cX, cY + 8);
  ctx.lineTo(hotEndX - 5, cY + 1);
  ctx.lineTo(hotEndX + 5, cY + cH - lipH + 3);
  ctx.lineTo(cX, cY + cH - lipH + 4);
  ctx.closePath();
  ctx.fill();

  bakeOrganicWoodGrain(ctx, cX + 4, cY + 6, hotEndX - cX - 8, cH - lipH - 8, false, 1301, 'dark');
  bakeOrganicWoodGrain(ctx, hotEndX + 4, cY + 4, cX + cW - hotEndX - 8, cH - lipH - 8, false, 1307, 'warm');

  const frontLipG = ctx.createLinearGradient(cX, cY + cH - lipH, cX, cY + cH + 6);
  frontLipG.addColorStop(0, '#a66b36');
  frontLipG.addColorStop(0.5, '#76431c');
  frontLipG.addColorStop(1, '#44200c');
  ctx.fillStyle = frontLipG;
  ctx.beginPath();
  ctx.moveTo(cX, cY + cH - lipH + 4);
  ctx.bezierCurveTo(cX + cW * 0.33, cY + cH - lipH - 4, cX + cW * 0.67, cY + cH - lipH + 10, cX + cW, cY + cH - lipH);
  ctx.lineTo(cX + cW, cY + cH + 4);
  ctx.bezierCurveTo(cX + cW * 0.67, cY + cH + 12, cX + cW * 0.33, cY + cH, cX, cY + cH + 6);
  ctx.closePath();
  ctx.fill();

  // ---- 四工位透视梯形立体炊具（自然透视收窄，彻底消除所有垂直长直边！） ----
  bakeGrillStationChrome(ctx, gr);
  bakeGriddleStationChrome(ctx, gd);
  bakeAssemblyStationChrome(ctx, as);
  bakeSauceStationChrome(ctx, sa);
}

// 工位 1：透视梯形烤肉饼架（前宽后窄自然透视 + 炽热炭火 + 斜向金属烤网）
function bakeGrillStationChrome(ctx, r) {
  const bx = r.x + 4;
  const by = r.y + 18;
  const bw = r.w - 8;
  const bh = Math.max(66, r.h - 38);
  const tap = 6; // 透视收窄量，彻底消除纯垂直长直边且更具 3D 俯视立体感！
  bakeSoftShadow(ctx, bx, by + 4, bw, bh, 14, 0, 4, 6, 0.36);

  const frameG = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  frameG.addColorStop(0, '#7286a0');
  frameG.addColorStop(0.35, '#425064');
  frameG.addColorStop(0.8, '#242e3e');
  frameG.addColorStop(1, '#121822');
  ctx.fillStyle = frameG;
  ctx.beginPath();
  ctx.moveTo(bx + tap, by);
  ctx.lineTo(bx + bw - tap, by);
  ctx.quadraticCurveTo(bx + bw + 3, by + bh * 0.5, bx + bw, by + bh - 6);
  ctx.quadraticCurveTo(bx + bw * 0.5, by + bh + 4, bx, by + bh - 6);
  ctx.quadraticCurveTo(bx - 3, by + bh * 0.5, bx + tap, by);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#101620';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const gx = bx + 8;
  const gy = by + 8;
  const gw = bw - 16;
  const gh = bh - 26;
  const emberG = ctx.createRadialGradient(gx + gw * 0.5, gy + gh * 0.55, 6, gx + gw * 0.5, gy + gh * 0.55, gw * 0.72);
  emberG.addColorStop(0, '#ffba3c');
  emberG.addColorStop(0.4, '#de4e1c');
  emberG.addColorStop(0.8, '#661a14');
  emberG.addColorStop(1, '#240e12');
  ctx.fillStyle = emberG;
  ctx.beginPath();
  ctx.moveTo(gx + 4, gy);
  ctx.lineTo(gx + gw - 4, gy);
  ctx.lineTo(gx + gw, gy + gh);
  ctx.lineTo(gx, gy + gh);
  ctx.closePath();
  ctx.fill();

  bakePainterlyDabs(ctx, gx + 4, gy + 4, gw - 8, gh - 8, 52, 2101, ['#fff078', '#f97316', '#dc2626', '#7c1a14', '#2c1218', '#fbbf24'], 5, 3, 0.55);

  // 透视发散铸铁烤网条（自然透视斜率 + 横撑加强筋）
  const bars = 6;
  for (let i = 1; i <= bars; i++) {
    const f = i / (bars + 1);
    const topX = gx + 4 + (gw - 8) * f;
    const botX = gx + gw * f;
    ctx.strokeStyle = '#283242';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(topX, gy + 1);
    ctx.lineTo(botX, gy + gh - 1);
    ctx.stroke();
    ctx.strokeStyle = '#96aac0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(topX - 1, gy + 2);
    ctx.lineTo(botX - 1, gy + gh - 2);
    ctx.stroke();
  }
  // 烤网横向撑杆
  ctx.strokeStyle = '#38465a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(gx + 3, gy + gh * 0.35);
  ctx.lineTo(gx + gw - 3, gy + gh * 0.35);
  ctx.moveTo(gx + 1, gy + gh * 0.7);
  ctx.lineTo(gx + gw - 1, gy + gh * 0.7);
  ctx.stroke();

  for (let k = -1; k <= 1; k += 2) {
    const kx = bx + bw * 0.5 + k * bw * 0.24;
    const ky = by + bh - 10;
    const kg = ctx.createRadialGradient(kx - 2, ky - 2, 1, kx, ky, 7);
    kg.addColorStop(0, '#f1f5f9');
    kg.addColorStop(0.6, '#7e90a8');
    kg.addColorStop(1, '#2c3a4c');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(kx, ky, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 工位 2：透视梯形抛光铁板（消除直边 + 金属冷暖高光 + 荷包蛋香葱 + 金黄烤面包胚 + 木铲）
function bakeGriddleStationChrome(ctx, r) {
  const bx = r.x + 4;
  const by = r.y + 18;
  const bw = r.w - 8;
  const bh = Math.max(66, r.h - 38);
  const tap = 6;
  bakeSoftShadow(ctx, bx, by + 4, bw, bh, 12, 0, 4, 6, 0.32);

  const rimG = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  rimG.addColorStop(0, '#e8f0f8');
  rimG.addColorStop(0.32, '#9cb0c6');
  rimG.addColorStop(0.7, '#5a6c82');
  rimG.addColorStop(1, '#303e50');
  ctx.fillStyle = rimG;
  ctx.beginPath();
  ctx.moveTo(bx + tap, by);
  ctx.lineTo(bx + bw - tap, by);
  ctx.quadraticCurveTo(bx + bw + 3, by + bh * 0.5, bx + bw, by + bh - 5);
  ctx.quadraticCurveTo(bx + bw * 0.5, by + bh + 4, bx, by + bh - 5);
  ctx.quadraticCurveTo(bx - 3, by + bh * 0.5, bx + tap, by);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#253242';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const px = bx + 7;
  const py = by + 7;
  const pw = bw - 14;
  const ph = bh - 15;
  const plateG = ctx.createLinearGradient(px, py, px + pw, py + ph);
  plateG.addColorStop(0, '#6c8098');
  plateG.addColorStop(0.28, '#d0dce8');
  plateG.addColorStop(0.5, '#869ab2');
  plateG.addColorStop(0.78, '#bccce0');
  plateG.addColorStop(1, '#506076');
  ctx.fillStyle = plateG;
  ctx.beginPath();
  ctx.moveTo(px + 4, py);
  ctx.lineTo(px + pw - 4, py);
  ctx.lineTo(px + pw, py + ph);
  ctx.lineTo(px, py + ph);
  ctx.closePath();
  ctx.fill();

  // 铁板油光与拉丝笔触
  bakePainterlyDabs(ctx, px + 4, py + 4, pw - 8, ph - 8, 36, 2207, ['#f0f6fc', '#5c7088', '#d4b482', '#8fa4bc'], 8, 3, 0.22);

  // 滋滋荷包蛋（上半）
  const eggCx = px + pw * 0.48;
  const eggCy = py + ph * 0.33;
  const eggR = Math.min(pw * 0.39, ph * 0.28, 29);
  bakeContactShadow(ctx, eggCx, eggCy + 2, eggR * 1.05, eggR * 0.85, 0.26);
  const wG = ctx.createRadialGradient(eggCx - 4, eggCy - 4, 2, eggCx, eggCy, eggR * 1.15);
  wG.addColorStop(0, '#ffffff');
  wG.addColorStop(0.72, '#f8f2e2');
  wG.addColorStop(1, '#d6a868');
  ctx.fillStyle = wG;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const jit = 1 + Math.sin(i * 3) * 0.1;
    const ex = eggCx + Math.cos(a) * eggR * jit;
    const ey = eggCy + Math.sin(a) * eggR * 0.82 * jit;
    if (i === 0) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a87438';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const yG = ctx.createRadialGradient(eggCx - eggR * 0.16, eggCy - eggR * 0.16, 1, eggCx, eggCy, eggR * 0.46);
  yG.addColorStop(0, '#fff5a0');
  yG.addColorStop(0.45, '#f8b81c');
  yG.addColorStop(1, '#cc6e10');
  ctx.fillStyle = yG;
  ctx.beginPath();
  ctx.arc(eggCx, eggCy - 1, eggR * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(eggCx - eggR * 0.14, eggCy - eggR * 0.16, eggR * 0.13, eggR * 0.08, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // 撒绿葱花点缀
  ctx.fillStyle = '#38a148';
  ctx.fillRect(eggCx + 6, eggCy - 8, 4, 2.5);
  ctx.fillRect(eggCx - 10, eggCy + 6, 4, 2.5);

  // 烘烤金黄面包胚（下半）
  const bunCx = px + pw * 0.52;
  const bunCy = py + ph * 0.74;
  const bunRx = Math.min(pw * 0.38, 30);
  const bunRy = Math.min(ph * 0.19, 18);
  bakeContactShadow(ctx, bunCx, bunCy + 2, bunRx * 1.04, bunRy * 0.9, 0.26);
  const bG = ctx.createRadialGradient(bunCx - 4, bunCy - 4, 2, bunCx, bunCy, bunRx);
  bG.addColorStop(0, '#fff4cf');
  bG.addColorStop(0.62, '#eab05c');
  bG.addColorStop(1, '#b66c22');
  ctx.fillStyle = bG;
  ctx.beginPath();
  ctx.ellipse(bunCx, bunCy, bunRx, bunRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6c3810';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

// 工位 3：组装操作台（斜石板厨刀 + 小配菜点缀 + 厚实圆木砧板）
function bakeAssemblyStationChrome(ctx, r) {
  const cx = r.x + r.w / 2;
  if (r.h >= 140) {
    const slW = Math.min(r.w - 22, 94);
    const slH = 34;
    const slX = cx - slW / 2;
    const slY = r.y + 20;
    bakeSoftShadow(ctx, slX, slY, slW, slH, 8, 0, 3, 4, 0.24);
    const slG = ctx.createLinearGradient(slX, slY, slX + slW, slY + slH);
    slG.addColorStop(0, '#6a7e96');
    slG.addColorStop(1, '#344254');
    ctx.fillStyle = slG;
    makeRoundPath(ctx, slX, slY, slW, slH, 8);
    ctx.fill();

    ctx.save();
    ctx.translate(cx + 6, slY + slH * 0.5);
    ctx.rotate(-0.14);
    const blG = ctx.createLinearGradient(-16, -9, 26, 9);
    blG.addColorStop(0, '#ffffff');
    blG.addColorStop(0.5, '#cbd5e1');
    blG.addColorStop(1, '#788ca4');
    ctx.fillStyle = blG;
    makeRoundPath(ctx, -14, -9, 40, 18, 3);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    fillRoundShape(ctx, -34, -4, 21, 8, 4, '#c8833e', '#4c240e', 1.4);
    ctx.restore();
  }

  const boardCy = r.y + r.h * 0.62;
  const boardRx = Math.min(r.w * 0.47, 80);
  const boardRy = Math.min(r.h * 0.25, 50);
  bakeContactShadow(ctx, cx, boardCy + boardRy * 0.36, boardRx * 1.05, boardRy * 0.88, 0.34);

  ctx.fillStyle = '#8b5224';
  ctx.beginPath();
  ctx.ellipse(cx, boardCy + 8, boardRx, boardRy * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2410';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const brdG = ctx.createLinearGradient(cx - boardRx, boardCy - boardRy, cx + boardRx, boardCy + boardRy);
  brdG.addColorStop(0, '#fce6b8');
  brdG.addColorStop(0.52, '#e2b26e');
  brdG.addColorStop(1, '#ba7e3a');
  ctx.fillStyle = brdG;
  ctx.beginPath();
  ctx.ellipse(cx, boardCy, boardRx, boardRy * 0.84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// 工位 4：酱汁小台（倾斜透视木托 + 微倾三只半透明酱汁瓶，彻底消除右侧 34.3% 垂直直边！）
function bakeSauceStationChrome(ctx, r) {
  const bx = r.x + 5;
  const by = r.y + 22;
  const bw = r.w - 10;
  const bh = Math.max(64, r.h - 42);
  const cx = r.x + r.w / 2;

  bakeSoftShadow(ctx, bx, by + bh * 0.38, bw, bh * 0.6, 14, 0, 4, 6, 0.32);
  const caddyG = ctx.createLinearGradient(bx, by + bh * 0.36, bx, by + bh);
  caddyG.addColorStop(0, '#dc9f5a');
  caddyG.addColorStop(0.55, '#a86b34');
  caddyG.addColorStop(1, '#683816');
  ctx.fillStyle = caddyG;
  // 梯形弧边木架
  ctx.beginPath();
  ctx.moveTo(bx + 7, by + bh * 0.36);
  ctx.lineTo(bx + bw - 7, by + bh * 0.36);
  ctx.quadraticCurveTo(bx + bw + 3, by + bh * 0.68, bx + bw - 2, by + bh);
  ctx.quadraticCurveTo(cx, by + bh + 5, bx + 2, by + bh);
  ctx.quadraticCurveTo(bx - 3, by + bh * 0.68, bx + 7, by + bh * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4c240e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 三只微倾立体半透明酱汁瓶（带玻璃高光带、彩色腰贴与尖嘴盖，自然倾角告别死板垂直线！）
  const bottles = [
    { ox: -0.26, rot: -0.09, colTop: '#fca5a5', colMid: '#dc3228', colBot: '#8c1616', cap: '#ef4444', hMul: 0.54, label: '#fff4d6' },
    { ox: 0.0, rot: 0.03, colTop: '#ffdfb8', colMid: '#f07438', colBot: '#a63814', cap: '#f59e0b', hMul: 0.62, label: '#fef08a' },
    { ox: 0.26, rot: 0.10, colTop: '#fef08a', colMid: '#eab308', colBot: '#a16207', cap: '#facc15', hMul: 0.50, label: '#dcfce7' },
  ];
  const botW = Math.max(18, Math.min(26, bw * 0.27));
  const botBaseY = by + bh * 0.78;
  for (let i = 0; i < bottles.length; i++) {
    const bt = bottles[i];
    const bth = Math.max(32, bh * bt.hMul);
    ctx.save();
    ctx.translate(cx + bw * bt.ox, botBaseY);
    ctx.rotate(bt.rot);

    const bg = ctx.createLinearGradient(-botW / 2, -bth, botW / 2, -bth);
    bg.addColorStop(0, bt.colTop);
    bg.addColorStop(0.45, bt.colMid);
    bg.addColorStop(1, bt.colBot);
    ctx.fillStyle = bg;
    makeRoundPath(ctx, -botW / 2, -bth + 8, botW, bth - 8, 7);
    ctx.fill();
    ctx.strokeStyle = '#4c200e';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 瓶腰彩色手工标签
    fillRoundShape(ctx, -botW / 2 + 2, -bth * 0.52, botW - 4, bth * 0.24, 3, bt.label, '#7c441c', 1);
    fillAlphaColor(ctx, '#ffffff', 0.45, function () {
      makeRoundPath(ctx, -botW / 2 + 2, -bth + 9, botW - 4, 7, 3);
    });
    fillAlphaColor(ctx, '#ffffff', 0.7, function () {
      makeRoundPath(ctx, -botW / 2 + 3, -bth + 12, 3.5, bth - 18, 2);
    });
    ctx.fillStyle = bt.cap;
    ctx.beginPath();
    ctx.moveTo(-botW * 0.28, -bth + 9);
    ctx.lineTo(0, -bth - 4);
    ctx.lineTo(botW * 0.28, -bth + 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4c200e';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  const potY = by + bh * 0.86;
  const potG = ctx.createRadialGradient(cx - 4, potY - 3, 2, cx, potY, bw * 0.26);
  potG.addColorStop(0, '#ffdfb0');
  potG.addColorStop(0.55, '#eb723a');
  potG.addColorStop(1, '#983214');
  ctx.fillStyle = potG;
  ctx.beginPath();
  ctx.ellipse(cx, potY, bw * 0.26, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#52220c';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

// 4. 底部食材与饮料机置物带（波浪雕花木台沿 + 丰富彩锦 + 香草点缀，彻底消除 56.8% 长水平直边！）
export function bakeBottomTrayLedge(ctx, tz) {
  const x = -10;
  const w = 740;
  const y = tz.y - 4;
  const h = tz.h + 24;

  bakeSoftShadow(ctx, x, y, w, h, 14, 0, 4, 7, 0.34);
  bakeBrocadeFabric(ctx, x, y + 6, w, h - 6, 1501);

  const lipG = ctx.createLinearGradient(x, y, x, y + 14);
  lipG.addColorStop(0, '#eab874');
  lipG.addColorStop(0.55, '#a86934');
  lipG.addColorStop(1, '#643416');
  ctx.fillStyle = lipG;
  const segs = 6;
  const segW = w / segs;
  ctx.beginPath();
  ctx.moveTo(x, y + 5);
  for (let i = 0; i < segs; i++) {
    ctx.quadraticCurveTo(x + (i + 0.5) * segW, y - 4, x + (i + 1) * segW, y + 5);
  }
  ctx.lineTo(x + w, y + 13);
  for (let i = segs - 1; i >= 0; i--) {
    ctx.quadraticCurveTo(x + (i + 0.5) * segW, y + 5, x + i * segW, y + 13);
  }
  ctx.closePath();
  ctx.fill();

  bakeFineBrushStrokes(ctx, 10, y + 16, 700, h - 22, 260, 1543, ['#fae2a8', '#ea6652', '#4cc458', '#68a8de', '#e8a238', '#d47cd8', '#52c4b4'], 10, 1.8, 0.42);
}

export function bakeWoodPlaque(ctx, x, y, w, h, r, variant) {
  const isRed = variant === 'ribbon';
  bakeSoftShadow(ctx, x, y, w, h, r, 0, 5, 7, 0.24);

  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (isRed) {
    g.addColorStop(0, '#a84a3c');
    g.addColorStop(0.5, '#863228');
    g.addColorStop(1, '#5c1e18');
  } else {
    g.addColorStop(0, '#f2d49e');
    g.addColorStop(0.4, '#dcaf6e');
    g.addColorStop(1, '#b07838');
  }
  ctx.fillStyle = g;
  makeRoundPath(ctx, x, y, w, h, r);
  ctx.fill();
  bakeOrganicWoodGrain(ctx, x + 4, y + 4, w - 8, h - 8, isRed, Math.floor(x + y * 13), isRed ? 'dark' : 'warm');
  ctx.strokeStyle = '#4c2410';
  ctx.lineWidth = 2.6;
  makeRoundPath(ctx, x, y, w, h, r);
  ctx.stroke();
}
