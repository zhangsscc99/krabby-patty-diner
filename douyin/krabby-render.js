// 蟹黄堡餐厅 — 运行时轻量 Canvas 2D 合成渲染模块（每帧零渐变新建、零 ctx.clip()、零 shadowBlur）
// 静态背景、连续实木厨房场景与厚涂图集均由 krabby-bake.js 离屏烘焙，运行时仅做 drawImage 合成与轻量动效叠加。

import {
  bakeBottomTrayLedge,
  bakeEateryBackground,
  bakeKitchenWorkStage,
  bakeParchmentSlip,
  bakeServingWindowStage,
  bakeStatusPlaques,
  bakeWoodPlaque,
  buildArtAtlas,
} from './krabby-bake.js';

export {
  bakeBottomTrayLedge,
  bakeEateryBackground,
  bakeKitchenWorkStage,
  bakeParchmentSlip,
  bakeServingWindowStage,
  bakeStatusPlaques,
  bakeWoodPlaque,
};

// 全量 7 种配料独立图集键清单（供断言校验每种配料均有独立绘制）
export const INGREDIENT_ART_KEYS = Object.freeze({
  bun_bottom: Object.freeze({ layer: 'layer:bun_bottom', vessel: 'vessel:bun_bottom', medallion: 'medallion:bun_bottom' }),
  bun_top: Object.freeze({ layer: 'layer:bun_top', vessel: 'vessel:bun_top', medallion: 'medallion:bun_top' }),
  patty: Object.freeze({ layer: 'layer:patty', vessel: 'layer:patty', medallion: 'medallion:patty' }),
  cheese: Object.freeze({ layer: 'layer:cheese', vessel: 'vessel:cheese', medallion: 'medallion:cheese' }),
  tomato: Object.freeze({ layer: 'layer:tomato', vessel: 'vessel:tomato', medallion: 'medallion:tomato' }),
  lettuce: Object.freeze({ layer: 'layer:lettuce', vessel: 'vessel:lettuce', medallion: 'medallion:lettuce' }),
  sauce: Object.freeze({ layer: 'layer:sauce', vessel: 'vessel:sauce', medallion: 'medallion:sauce' }),
});

export function createArtAtlas(createLayerCache) {
  const baked = buildArtAtlas(createLayerCache);
  function drawRegion(ctx, key, dx, dy, dw, dh) {
    baked.ensureBaked();
    const r = baked.getRegion(key);
    if (!r) return false;
    ctx.drawImage(baked.canvas, r.x, r.y, r.w, r.h, dx, dy, dw, dh);
    return true;
  }
  return {
    ensureBaked: baked.ensureBaked,
    drawRegion: drawRegion,
    getRegion: baked.getRegion,
    get canvas() {
      return baked.canvas;
    },
    dispose: baked.dispose,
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

export function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth, alpha) {
  ctx.save();
  if (typeof alpha === 'number') ctx.globalAlpha = alpha;
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 2.4;
    ctx.stroke();
  }
  ctx.restore();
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
  drawText(ctx, font, str, x, y + dy, size, shadowColor || '#2e1408', align, maxWidth);
  drawText(ctx, font, str, x, y, size, color, align, maxWidth);
}

// 实体小木标牌（短圆胶囊贴片，避免长直边）
export function drawWoodenTag(ctx, font, text, cx, cy, maxW, h, bgHex, borderHex, textHex) {
  const tagH = h || 22;
  const tagW = Math.min(maxW, Math.max(66, text.length * (tagH * 0.72) + 20));
  const x = cx - tagW / 2;
  const y = cy - tagH / 2;
  fillRoundRect(ctx, x, y + 2, tagW, tagH, tagH / 2, '#2a1004', null, 0, 0.34);
  fillRoundRect(ctx, x, y, tagW, tagH, tagH / 2, bgHex || '#5c2c12', borderHex || '#ecc278', 1.5);
  drawText(ctx, font, text, cx, cy + 0.5, Math.min(15, tagH * 0.66), textHex || '#fff8e1', 'center', tagW - 10);
}

// 叠层立体蟹黄堡（青花白瓷餐盘 + 7 种独立厚涂切片）
export function drawBurgerStack(ctx, cx, baseY, width, layers, popScale, atlas) {
  const s = popScale || 1;
  const w = width * s;

  if (atlas) {
    const pw = w * 1.48;
    const ph = pw * (132 / 240);
    atlas.drawRegion(ctx, 'prop:porcelain_plate', cx - pw / 2, baseY - ph * 0.46, pw, ph);
  }

  if (!layers || layers.length === 0) return;

  let curY = baseY - w * 0.03;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const stepH =
      layer === 'bun_top'
        ? w * 0.33
        : layer === 'patty'
        ? w * 0.19
        : layer === 'bun_bottom'
        ? w * 0.18
        : w * 0.135;

    if (atlas) {
      const sw = w * 1.18;
      const sh = sw;
      const drawY = layer === 'bun_top' ? curY - sh * 0.72 : curY - sh * 0.58;
      atlas.drawRegion(ctx, 'layer:' + layer, cx - sw / 2, drawY, sw, sh);
    }
    curY -= stepH;
  }
}

// 立体完整主厨海绵宝宝（站在组装操作台正后方，呼吸起伏 + 旋转金属锅铲臂，无框自然融入后厨！）
export function drawChefSpongeBob(ctx, rect, animTime, mood, font, atlas) {
  const t = animTime || 0;
  const currentMood = mood || 'idle';
  const hop =
    currentMood === 'happy'
      ? -Math.abs(Math.sin(t * 9)) * Math.min(8, rect.h * 0.04)
      : Math.sin(t * 3.4) * Math.min(2.6, rect.h * 0.014);

  const labelH = font ? Math.min(24, Math.max(18, rect.h * 0.11)) : 0;
  const availH = Math.max(76, rect.h - labelH - 4);
  const cx = rect.x + rect.w * 0.54;
  const cy = rect.y + availH * 0.54 + hop;

  if (atlas) {
    const bodyReg = atlas.getRegion('chef:body');
    const spatReg = atlas.getRegion('chef:spatula');
    const scale = Math.min((rect.w * 0.98) / bodyReg.w, (availH * 1.02) / bodyReg.h) * 1.24;
    const dw = bodyReg.w * scale;
    const dh = bodyReg.h * scale;

    const flipAngle =
      currentMood === 'cooking'
        ? -0.24 + Math.sin(t * 11) * 0.16
        : currentMood === 'happy'
        ? -0.34 + Math.sin(t * 8) * 0.14
        : -0.22 + Math.sin(t * 3.4) * 0.08;

    const unitPx = bodyReg.unit * scale;
    const shoulderX = cx - unitPx * 0.45;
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
  }

  if (font && labelH > 0) {
    drawWoodenTag(ctx, font, '海绵宝宝主厨', rect.x + rect.w * 0.5, rect.y + rect.h - labelH * 0.52, Math.min(rect.w - 4, 126), labelH, '#f8de92', '#7e4018', '#52240a');
  }
}

// 窗外立体顾客（倚靠出餐窗口前沿，自然微呼吸动效）
export function drawCustomerAvatar(ctx, cx, cy, r, kind, moodRatio, animTime, atlas) {
  const ratio = typeof moodRatio === 'number' ? moodRatio : 1;
  const impatient = ratio <= 0.35;
  const bob = Math.sin((animTime || 0) * 3.2) * Math.min(2.6, r * 0.04);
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
    }
  }
}

export function drawIngredientGlyph(ctx, id, cx, cy, size, atlas) {
  if (!atlas) return;
  const key = 'medallion:' + id;
  const reg = atlas.getRegion(key);
  if (!reg) return;
  const dw = size * 1.54;
  const dh = dw * (reg.h / reg.w);
  ctx.drawImage(atlas.canvas, reg.x, reg.y, reg.w, reg.h, cx - dw / 2, cy - dh / 2, dw, dh);
}

// 底部带自由器皿/饮料机绘制（去卡片格子框！器皿与饮料机直接立在红布木架上，底嵌小木标牌）
export function drawOpenTrayItem(ctx, font, btn, opts, atlas) {
  const pressed = Boolean(opts && opts.pressed);
  const unlocked = opts ? opts.unlocked !== false : true;
  const needed = Boolean(opts && opts.needed);
  const burgerReady = Boolean(opts && opts.burgerReady);
  const drinkReady = Boolean(opts && opts.drinkReady);
  const drinkFlavor = opts && opts.drinkFlavor;
  const pressScale = pressed ? 0.93 : 1;

  const cx = btn.x + btn.w / 2;
  const labelH = Math.min(22, Math.max(18, btn.h * 0.22));
  const artAreaH = btn.h - labelH;
  const artCy = btn.y + artAreaH * 0.5;

  // 若为当前订单需要配料或已就绪，底托画柔和椭圆暖光晕（绝不用矩形按钮盒！）
  if (needed || (btn.id === 'serve' && burgerReady) || (btn.id === 'drink' && drinkReady)) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = btn.id === 'drink' && drinkReady ? '#38bdf8' : '#fde047';
    ctx.beginPath();
    ctx.ellipse(cx, artCy + 4, btn.w * 0.44, artAreaH * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  let spriteKey = null;
  if (btn.id === 'drink') spriteKey = 'vessel:drink';
  else if (btn.kind === 'topping') spriteKey = 'vessel:' + btn.toppingId;
  else if (btn.id === 'bun_bottom' || btn.id === 'bun_top' || btn.id === 'clear') spriteKey = 'vessel:' + btn.id;
  else if (btn.id === 'serve') spriteKey = burgerReady ? 'vessel:serve_ready' : 'vessel:serve_idle';

  const artSize = Math.min(btn.w * 1.14, artAreaH * 1.40) * pressScale;
  if (atlas && spriteKey) {
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.94;
    atlas.drawRegion(ctx, spriteKey, cx - artSize / 2, artCy - artSize * 0.54, artSize, artSize);
    ctx.restore();
  }

  // 自动饮料机就绪小气泡标记
  if (btn.id === 'drink' && drinkReady) {
    drawWoodenTag(ctx, font, drinkFlavor === 'sprite' ? '雪碧✓' : '可乐✓', cx, btn.y + 10, btn.w - 8, 18, '#166534', '#bbf7d0', '#ffffff');
  }

  // 未解锁右上角精巧黄铜锁徽（保持配料厚涂原画满饱和度可见）
  if (!unlocked) {
    const lkX = btn.x + btn.w - 16;
    const lkY = btn.y + 14;
    ctx.fillStyle = '#4c260e';
    ctx.beginPath();
    ctx.arc(lkX, lkY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5c84c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    drawText(ctx, font, '锁', lkX, lkY + 0.5, 11, '#fde047', 'center', 16);
    drawWoodenTag(ctx, font, opts.label || btn.label, cx, btn.y + btn.h - labelH * 0.5, btn.w - 4, labelH, '#4e3528', '#d4a66a', '#f6e8d8');
    return;
  }

  const tagBg =
    btn.id === 'serve'
      ? burgerReady
        ? '#1d7a3a'
        : '#4c4e56'
      : btn.id === 'clear'
      ? '#7c2420'
      : needed
      ? '#8a3e10'
      : '#5a2b12';
  const tagBorder = btn.id === 'serve' && burgerReady ? '#fde047' : needed ? '#facc15' : '#e6b874';
  drawWoodenTag(ctx, font, opts.label || btn.label, cx, btn.y + btn.h - labelH * 0.52, btn.w - 4, labelH, tagBg, tagBorder, '#fff9e6');
}

// 烤肉饼架动态内容（生熟肉饼 + 炭火热气 + 火候进度）
export function drawGrillDynamic(ctx, font, r, grill, hasDouble, animTime, atlas) {
  const cx = r.x + r.w * 0.5;
  const cy = r.y + r.h * 0.48;
  const status = grill.status;

  drawWoodenTag(ctx, font, hasDouble ? '2x烤架' : '烤肉饼架', cx, r.y + 10, r.w - 4, 20, '#5a2810', '#e6b870', '#fef3c7');

  if (status === 'empty') {
    drawWoodenTag(ctx, font, '点烤肉饼', cx, r.y + r.h - 11, r.w - 4, 20, '#6a2e12', '#f2c87e', '#fff8e1');
    return;
  }

  const pulse = 0.5 + 0.5 * Math.sin((animTime || 0) * 10);
  ctx.save();
  ctx.globalAlpha = 0.55 + pulse * 0.35;
  ctx.strokeStyle = status === 'ready' ? '#facc15' : '#f97316';
  ctx.lineWidth = status === 'ready' ? 3.5 : 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.min(r.w * 0.38, 46), Math.min(r.h * 0.24, 34), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const pattyW = Math.min(r.w * 0.78, r.h * 0.54, 88);
  if (atlas) {
    atlas.drawRegion(ctx, 'layer:patty', cx - pattyW / 2, cy - pattyW * 0.52, pattyW, pattyW);
  }

  if (status === 'cooking') {
    const p = grill.progress || 0;
    for (let k = 0; k < 3; k++) {
      const ph = ((animTime || 0) * 1.6 + k * 0.33) % 1;
      const sx = cx + (k - 1) * 16 + Math.sin(ph * 6 + k) * 4;
      const sy = cy - 10 - ph * 26;
      ctx.save();
      ctx.globalAlpha = (1 - ph) * 0.42;
      ctx.fillStyle = '#fff9ee';
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + ph * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const barW = Math.max(44, r.w - 14);
    const barX = cx - barW / 2;
    const barY = r.y + r.h - 18;
    fillRoundRect(ctx, barX, barY, barW, 12, 6, '#34190a', '#e5b46e', 1.4);
    fillRoundRect(ctx, barX + 2, barY + 2, Math.max(6, (barW - 4) * p), 8, 4, '#f28228');
  } else {
    drawWoodenTag(ctx, font, '熟了!点装盘', cx, r.y + r.h - 11, r.w - 2, 20, '#b85c18', '#fef08a', '#fffbeb');
  }
}

// 煎蛋与面包胚铁板动态内容（热气 + 香烤就绪状态）
export function drawGriddleDynamic(ctx, font, r, griddle, animTime) {
  const cx = r.x + r.w * 0.5;
  drawWoodenTag(ctx, font, '煎蛋铁板', cx, r.y + 10, r.w - 4, 20, '#4c3420', '#e5b870', '#fef3c7');

  const st = griddle ? griddle.status : 'empty';
  if (st === 'ready' || st === 'applied') {
    for (let k = 0; k < 2; k++) {
      const ph = ((animTime || 0) * 1.4 + k * 0.5) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - ph) * 0.42;
      ctx.fillStyle = '#fff9ee';
      ctx.beginPath();
      ctx.arc(cx + (k === 0 ? -12 : 12), r.y + r.h * 0.44 - ph * 24, 4 + ph * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tagText = st === 'applied' ? '香烤+2✓' : st === 'ready' ? '点加香烤' : '煎蛋烘胚';
  const tagBg = st === 'applied' ? '#166534' : st === 'ready' ? '#b85c18' : '#5e3618';
  drawWoodenTag(ctx, font, tagText, cx, r.y + r.h - 11, r.w - 4, 20, tagBg, '#f2c87e', '#fff8e1');
}

// 酱汁小台动态标牌（与全量配料 sauce 绑定）
export function drawSauceStationDynamic(ctx, font, r, unlocked, needed) {
  const cx = r.x + r.w * 0.5;
  drawWoodenTag(ctx, font, '酱汁小台', cx, r.y + 10, r.w - 4, 20, '#5a2810', '#e6b870', '#fef3c7');
  const txt = !unlocked ? '酱汁·待解锁' : needed ? '点淋秘制酱' : '秘制酱汁';
  const bg = !unlocked ? '#3f2d24' : needed ? '#b84a14' : '#5e2c14';
  drawWoodenTag(ctx, font, txt, cx, r.y + r.h - 11, r.w - 4, 20, bg, needed ? '#fde047' : '#e6b870', '#fff8e1');
}

// 复古收银机动态渲染（机身精灵 + 叮咚金额跳动 + 小费光圈）
export function drawCashRegisterDynamic(ctx, font, r, regState, burgerReady, animTime, atlas) {
  const cx = r.x + r.w * 0.5;
  const ring = regState && regState.ringTimer > 0;
  const hasTip = regState && regState.pendingTip > 0;
  const bounce = ring ? -Math.abs(Math.sin((animTime || 0) * 16)) * 5 : 0;

  if (atlas) {
    const aw = Math.min(r.w * 0.96, 122);
    const ah = aw * (192 / 160);
    const drawH = Math.min(ah, r.h - 22);
    const drawW = drawH * (160 / 192);
    atlas.drawRegion(ctx, 'prop:register', cx - drawW / 2, r.y + r.h - 22 - drawH + bounce, drawW, drawH);
  }

  const label = hasTip ? '收小费+2' : burgerReady ? '收银结账' : '收银机';
  const bg = hasTip || burgerReady ? '#1b7a3c' : '#2c5c58';
  drawWoodenTag(ctx, font, label, cx, r.y + r.h - 10, r.w - 2, 20, bg, hasTip || burgerReady ? '#fde047' : '#a7f3d0', '#fffbeb');
}

// 柔和有机椭圆脉冲高亮引导（圆润光环，绝不画直角矩形框产生长直边！）
export function drawGuideGlow(ctx, r, phase) {
  const pulse = 0.5 + 0.5 * Math.sin((phase || 0) * 6.5);
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const rx = r.w * 0.5 + 3 + pulse * 3;
  const ry = r.h * 0.5 + 3 + pulse * 3;
  ctx.save();
  const rings = [
    [5, 7, 0.24 + pulse * 0.14, '#e59a24'],
    [2, 4.5, 0.50 + pulse * 0.2, '#fae066'],
    [0, 2.5, 0.88 + pulse * 0.12, '#fffdf0'],
  ];
  for (let i = 0; i < rings.length; i++) {
    const pad = rings[i][0];
    ctx.strokeStyle = rings[i][3];
    ctx.globalAlpha = rings[i][2];
    ctx.lineWidth = rings[i][1];
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + pad, ry + pad, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
