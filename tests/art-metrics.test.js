import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { DESIGN_H, DESIGN_W, computeDetailLayout } from '../douyin/krabby-layout.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const REF_PATH = path.join(REPO_ROOT, 'docs', 'refs', 'ui-ref.jpg');
const SCREENS_DIR = path.join(REPO_ROOT, 'docs', 'screens');
const OURS_PATH = path.join(SCREENS_DIR, 'art-r2-ours.png');

// 指标阈值常量（详细依据写入 docs/REPORT-L3.md）：
// - 亮度均值、饱和度均值、暖色占比、色相直方图总变差距离：偏差 ≤ 25%
// - 暗部占比：允许相对下偏 ≤ 25%，上偏允许 +10 个百分点
const MAX_REL_DEVIATION = 0.25;
const MAX_HUE_TV_DISTANCE = 0.25;
const MIN_HUE_COSINE = 0.85;
const MAX_DARK_PLUS_PP = 0.10;

// 四区域独立 RGB 颜色数下限（对比 L2 平涂基线：状态条 1480 / 订单卡 1157 / 灶台 4902 / 托盘 1921，
// 要求厚涂渐变+木纹+颗粒+器皿插画将各区色彩层次提升至 L2 基线的 2.7×~3.9× 以上）
const ZONE_MIN_UNIQUE_COLORS = {
  statusBar: 4000,
  orderCard: 4500,
  stoveZone: 15000,
  trayZone: 8000,
};

// 零外部 npm 依赖 PNG 解码器（支持 RGB 与 RGBA）
function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = buf.subarray(0, 8);
  assert.deepEqual(Array.from(sig), [137, 80, 78, 71, 13, 10, 26, 10], '应为有效 PNG 文件: ' + filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25];
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 4;
  const chunks = [];
  let pos = 8;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (type === 'IDAT') chunks.push(buf.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[rowStart + x];
      const a = x >= bpp ? out[outStart + x - bpp] : 0;
      const b = y > 0 ? out[outStart - stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[outStart - stride + x - bpp] : 0;
      let recon = v;
      if (filter === 1) recon = (v + a) & 255;
      else if (filter === 2) recon = (v + b) & 255;
      else if (filter === 3) recon = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        recon = (v + pr) & 255;
      }
      out[outStart + x] = recon;
    }
  }
  return { width, height, bpp, data: out };
}

// 将参考图 JPEG 转为临时 PNG 并用纯 Node 解码（优先 macOS 原生 sips，回退 python3 PIL）
function decodeReferenceJpeg(jpegPath) {
  const tmpPng = path.join(os.tmpdir(), `ui-ref-metrics-${process.pid}.png`);
  try {
    try {
      execFileSync('sips', ['-s', 'format', 'png', jpegPath, '--out', tmpPng], { stdio: 'ignore' });
    } catch {
      execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(jpegPath)}).convert('RGB').save(${JSON.stringify(tmpPng)})`], {
        stdio: 'ignore',
      });
    }
    return decodePng(tmpPng);
  } finally {
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  }
}

function rgbToHsv(r, g, b) {
  const rf = r / 255;
  const gf = g / 255;
  const bf = b / 255;
  const max = Math.max(rf, gf, bf);
  const min = Math.min(rf, gf, bf);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === rf) h = ((gf - bf) / d) % 6;
    else if (max === gf) h = (bf - rf) / d + 2;
    else h = (rf - gf) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, v };
}

// 裁去参考图上下纯黑信箱边（行平均亮度 <= 15）
function detectRefActiveBounds(img) {
  let top = 0;
  let bottom = img.height - 1;
  for (let y = 0; y < img.height; y++) {
    let sum = 0;
    let cnt = 0;
    for (let x = 0; x < img.width; x += 8) {
      const idx = (y * img.width + x) * img.bpp;
      sum += 0.299 * img.data[idx] + 0.587 * img.data[idx + 1] + 0.114 * img.data[idx + 2];
      cnt++;
    }
    if (sum / cnt > 15) {
      top = y;
      break;
    }
  }
  for (let y = img.height - 1; y >= 0; y--) {
    let sum = 0;
    let cnt = 0;
    for (let x = 0; x < img.width; x += 8) {
      const idx = (y * img.width + x) * img.bpp;
      sum += 0.299 * img.data[idx] + 0.587 * img.data[idx + 1] + 0.114 * img.data[idx + 2];
      cnt++;
    }
    if (sum / cnt > 15) {
      bottom = y;
      break;
    }
  }
  return { x0: 0, y0: top, x1: img.width, y1: bottom + 1 };
}

// 定位模拟器证据图中的手机视口边界
function detectPhoneViewportBounds(img) {
  let minX = img.width;
  let maxX = 0;
  let minY = img.height;
  let maxY = 0;
  const scanMaxY = Math.floor(img.height * 0.9);
  for (let y = 0; y < scanMaxY; y++) {
    for (let x = 0; x < img.width; x++) {
      const idx = (y * img.width + x) * img.bpp;
      if (img.data[idx] < 245 || img.data[idx + 1] < 245 || img.data[idx + 2] < 245) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1 };
}

// 计算矩形区域内的美术核心指标（亮度均值、饱和度均值、暖色占比、12 桶色相直方图、暗部占比）
function computeArtMetrics(img, bounds) {
  const { x0, y0, x1, y1 } = bounds;
  let total = 0;
  let lumaSum = 0;
  let satSum = 0;
  let warmCount = 0;
  let darkCount = 0;
  const hueBins = new Array(12).fill(0);
  let hueTotal = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * img.width + x) * img.bpp;
      const r = img.data[idx];
      const g = img.data[idx + 1];
      const b = img.data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      lumaSum += luma / 255;
      if (luma < 64) darkCount++;

      const { h, s, v } = rgbToHsv(r, g, b);
      satSum += s;
      if (s >= 0.15 && v >= 0.12 && (h <= 65 || h >= 315)) {
        warmCount++;
      }
      if (s >= 0.12 && v >= 0.12) {
        hueBins[Math.floor(h / 30) % 12]++;
        hueTotal++;
      }
      total++;
    }
  }

  return {
    lumaMean: lumaSum / total,
    satMean: satSum / total,
    warmRatio: warmCount / total,
    darkRatio: darkCount / total,
    hueHist: hueBins.map((c) => c / Math.max(1, hueTotal)),
  };
}

function countUniqueRgb(img, x0, y0, x1, y1) {
  const seen = new Set();
  const cx0 = Math.max(0, Math.floor(x0));
  const cy0 = Math.max(0, Math.floor(y0));
  const cx1 = Math.min(img.width, Math.ceil(x1));
  const cy1 = Math.min(img.height, Math.ceil(y1));
  for (let y = cy0; y < cy1; y++) {
    for (let x = cx0; x < cx1; x++) {
      const idx = (y * img.width + x) * img.bpp;
      seen.add((img.data[idx] << 16) | (img.data[idx + 1] << 8) | img.data[idx + 2]);
    }
  }
  return seen.size;
}

test('13. 美术色彩基准对齐（对照 docs/refs/ui-ref.jpg）：亮度、饱和度、暖色占比、色相直方图与暗部占比均在阈值内', () => {
  assert.ok(fs.existsSync(REF_PATH), '缺少参考图 docs/refs/ui-ref.jpg');
  assert.ok(fs.existsSync(OURS_PATH), '缺少第二轮详情页截图 docs/screens/art-r2-ours.png');

  const refImg = decodeReferenceJpeg(REF_PATH);
  const refBounds = detectRefActiveBounds(refImg);
  const refM = computeArtMetrics(refImg, refBounds);

  const oursImg = decodePng(OURS_PATH);
  const oursBounds = detectPhoneViewportBounds(oursImg);
  const oursM = computeArtMetrics(oursImg, oursBounds);

  const lumaRel = Math.abs(oursM.lumaMean - refM.lumaMean) / refM.lumaMean;
  const satRel = Math.abs(oursM.satMean - refM.satMean) / refM.satMean;
  const warmRel = Math.abs(oursM.warmRatio - refM.warmRatio) / refM.warmRatio;

  // 色相直方图：总变差距离（L1 / 2）与余弦相似度
  let l1 = 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < 12; i++) {
    l1 += Math.abs(oursM.hueHist[i] - refM.hueHist[i]);
    dot += oursM.hueHist[i] * refM.hueHist[i];
    na += refM.hueHist[i] * refM.hueHist[i];
    nb += oursM.hueHist[i] * oursM.hueHist[i];
  }
  const tvDist = l1 / 2;
  const cosine = dot / (Math.sqrt(na) * Math.sqrt(nb));

  assert.ok(
    lumaRel <= MAX_REL_DEVIATION,
    `亮度均值偏差 ${(lumaRel * 100).toFixed(1)}% 超过 25% (ref=${refM.lumaMean.toFixed(4)}, ours=${oursM.lumaMean.toFixed(4)})`
  );
  assert.ok(
    satRel <= MAX_REL_DEVIATION,
    `饱和度均值偏差 ${(satRel * 100).toFixed(1)}% 超过 25% (ref=${refM.satMean.toFixed(4)}, ours=${oursM.satMean.toFixed(4)})`
  );
  assert.ok(
    warmRel <= MAX_REL_DEVIATION,
    `暖色像素占比偏差 ${(warmRel * 100).toFixed(1)}% 超过 25% (ref=${refM.warmRatio.toFixed(4)}, ours=${oursM.warmRatio.toFixed(4)})`
  );
  assert.ok(
    tvDist <= MAX_HUE_TV_DISTANCE,
    `色相直方图总变差距离 ${(tvDist * 100).toFixed(1)}% 超过 25%`
  );
  assert.ok(
    cosine >= MIN_HUE_COSINE,
    `色相直方图余弦相似度 ${cosine.toFixed(4)} 低于 ${MIN_HUE_COSINE}`
  );
  // 暗部占比：相对不低于 -25%，上偏不超过 +10 个百分点
  assert.ok(
    oursM.darkRatio >= refM.darkRatio * (1 - MAX_REL_DEVIATION),
    `暗部占比 ${oursM.darkRatio.toFixed(4)} 低于参考基准 -25% 下限 ${(refM.darkRatio * 0.75).toFixed(4)}`
  );
  assert.ok(
    oursM.darkRatio <= refM.darkRatio + MAX_DARK_PLUS_PP,
    `暗部占比 ${oursM.darkRatio.toFixed(4)} 超过参考基准 +10pp 上限 ${(refM.darkRatio + MAX_DARK_PLUS_PP).toFixed(4)}`
  );
});

test('14. 四区域材质层次门禁：状态条、订单卡、灶台与底部托盘独立颜色数均达到厚涂手绘下限', () => {
  const oursImg = decodePng(OURS_PATH);
  const vp = detectPhoneViewportBounds(oursImg);
  const phoneW = vp.x1 - vp.x0;
  const phoneH = vp.y1 - vp.y0;

  // 与模拟器详情视口（390×844, safeArea {30,108,346,824}）保持精确映射
  const W = 390;
  const H = 844;
  const scale = Math.min(W / DESIGN_W, H / DESIGN_H);
  const ox = (W - DESIGN_W * scale) / 2;
  const oy = (H - DESIGN_H * scale) / 2;
  const toDesign = (x, y) => ({ x: (x - ox) / scale, y: (y - oy) / scale });
  const a = toDesign(30, 108);
  const b = toDesign(346, 824);
  const box = {
    left: Math.max(0, a.x),
    top: Math.max(0, a.y),
    right: Math.min(DESIGN_W, b.x),
    bottom: Math.min(DESIGN_H, b.y),
  };
  const layout = computeDetailLayout(box, 'playing', { isTutorial: true });

  const zoneRects = {
    statusBar: layout.zones.statusBar,
    orderCard: layout.orderCardRect,
    stoveZone: layout.zones.stoveZone,
    trayZone: layout.zones.trayZone,
  };

  for (const [name, r] of Object.entries(zoneRects)) {
    const x0 = vp.x0 + ((r.x * scale + ox) / W) * phoneW;
    const y0 = vp.y0 + ((r.y * scale + oy) / H) * phoneH;
    const x1 = vp.x0 + (((r.x + r.w) * scale + ox) / W) * phoneW;
    const y1 = vp.y0 + (((r.y + r.h) * scale + oy) / H) * phoneH;
    const uniqueColors = countUniqueRgb(oursImg, x0, y0, x1, y1);
    const minReq = ZONE_MIN_UNIQUE_COLORS[name];
    assert.ok(
      uniqueColors >= minReq,
      `区域 ${name} 独立颜色数 ${uniqueColors} 低于厚涂层次下限 ${minReq}`
    );
  }
});

test('15. 两轮对比证据图齐全且均为有效非空白 PNG（art-r1-* 与 art-r2-*）', () => {
  const required = ['art-r1-ours.png', 'art-r1-side.png', 'art-r2-ours.png', 'art-r2-side.png'];
  for (const file of required) {
    const full = path.join(SCREENS_DIR, file);
    assert.ok(fs.existsSync(full), '缺少美术对比证据图: ' + file);
    const img = decodePng(full);
    assert.ok(img.width >= 400 && img.height >= 400, `${file} 尺寸异常: ${img.width}x${img.height}`);
    if (file.includes('-side.png')) {
      assert.ok(img.width > img.height * 2, `${file} 应为左参考右我们并排宽图`);
    }
  }
});
