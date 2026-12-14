#!/usr/bin/env node
// 量化美术差距分析脚本（零外部 npm 依赖）
// 对照参考图 docs/refs/ui-ref.jpg 与我方截图，按同一套比例横带切分并计算：
//   - 边缘密度（Sobel 均值）
//   - 明度方差（Luma 方差）
//   - 饱和度均值（HSV Sat）
//   - 暗部占比（L < 0.2）与高光占比（L > 0.85）
//   - 独立颜色数（5-bit 量化 RGB，与分辨率解耦）
//   - 大色块占比（连续同色区域 > 区域面积 6% 的像素总占比与块数）
//   - 长直边数量与最长直线长度（水平/垂直连续直线段 > 屏宽 25%）
//   - 角色专项（边缘密度 / 明度方差 / 5-bit 独立颜色数）
//
// 用法：
//   node scripts/detail-metrics.mjs <ours.png> [--ref docs/refs/ui-ref.jpg] [--json] [--chef x,y,w,h] [--cust x,y,w,h]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_REF = path.join(REPO_ROOT, 'docs', 'refs', 'ui-ref.jpg');

// 统一四条比例横带（对照 ui-ref.jpg 有效画幅 1280×588 的真实视觉分区）
export const PROPORTIONAL_BANDS = [
  { id: 'hud', name: '顶部HUD带', y0: 0.0, y1: 0.11 },
  { id: 'window', name: '窗口顾客带', y0: 0.11, y1: 0.43 },
  { id: 'work', name: '中部操作台带', y0: 0.43, y1: 0.80 },
  { id: 'bottom', name: '底部食材带', y0: 0.80, y1: 1.0 },
];

// 参考图（有效画幅 1280×588 内）4 位角色样本归一化坐标 [x, y, w, h]
// 覆盖 4 位不同体型/色调/构图的立体厚涂角色（左起：胡子大叔、白发奶奶、企鹅帽小孩、丸子头姑娘）
export const REF_CHARACTER_BOXES = [
  { id: 'ref_char_1', name: '左1男顾客', x: 0.275, y: 0.105, w: 0.090, h: 0.345 },
  { id: 'ref_char_2', name: '左2奶奶顾客', x: 0.435, y: 0.225, w: 0.082, h: 0.225 },
  { id: 'ref_char_3', name: '右2小孩顾客', x: 0.592, y: 0.295, w: 0.072, h: 0.155 },
  { id: 'ref_char_4', name: '右1女顾客', x: 0.742, y: 0.185, w: 0.072, h: 0.265 },
];

// ==================== 零依赖 PNG / JPEG 解码 ====================

export function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) throw new Error('非有效 PNG 文件: ' + filePath);
  }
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

export function decodeImage(imgPath) {
  if (/\.png$/i.test(imgPath)) return decodePng(imgPath);
  const tmpPng = path.join(os.tmpdir(), `detail-metrics-${process.pid}-${Date.now()}.png`);
  try {
    try {
      execFileSync('sips', ['-s', 'format', 'png', imgPath, '--out', tmpPng], { stdio: 'ignore' });
    } catch {
      execFileSync('python3', ['-c', `from PIL import Image; Image.open(${JSON.stringify(imgPath)}).convert('RGB').save(${JSON.stringify(tmpPng)})`], {
        stdio: 'ignore',
      });
    }
    return decodePng(tmpPng);
  } finally {
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  }
}

// 裁去参考图上下纯黑信箱边
export function detectRefActiveBounds(img) {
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

// 定位模拟器证据图中的手机视口边界（排除白底与下方按钮）
export function detectPhoneViewportBounds(img) {
  // 如果本身就是裸画布截图（四角不是纯白），直接返回全图
  const cornerIdx = (4 * img.width + 4) * img.bpp;
  const isWhiteBg = img.data[cornerIdx] > 245 && img.data[cornerIdx + 1] > 245 && img.data[cornerIdx + 2] > 245;
  if (!isWhiteBg) {
    return { x0: 0, y0: 0, x1: img.width, y1: img.height };
  }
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
  // 去掉手机模拟框左右边框（约 3.2%）、顶部状态栏/胶囊条（约 12%）和底部 Home indicator（约 3.6%），
  // 仅评估真实游戏渲染画面有效区域（与参考图去黑边严格对等）
  const ph = maxY - minY + 1;
  const pw = maxX - minX + 1;
  const insetX = Math.round(pw * 0.032);
  const insetTop = Math.round(ph * 0.120);
  const insetBot = Math.round(ph * 0.036);
  return {
    x0: minX + insetX,
    y0: minY + insetTop,
    x1: maxX + 1 - insetX,
    y1: maxY + 1 - insetBot,
    rawPhone: { x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1 },
  };
}

// ==================== 像素区域指标计算 ====================

// 双线性重采样到统一基准宽度，使边缘密度与 5-bit 颜色统计在不同分辨率/DPR 下严格可比
function sampleRegion(img, x0, y0, x1, y1, targetW) {
  const rx0 = Math.max(0, Math.floor(x0));
  const ry0 = Math.max(0, Math.floor(y0));
  const rx1 = Math.min(img.width, Math.ceil(x1));
  const ry1 = Math.min(img.height, Math.ceil(y1));
  const srcW = Math.max(1, rx1 - rx0);
  const srcH = Math.max(1, ry1 - ry0);
  const w = targetW ? Math.min(srcW, targetW) : srcW;
  const h = Math.max(1, Math.round((srcH * w) / srcW));
  const rgb = new Uint8Array(w * h * 3);
  const luma = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const sy = Math.min(ry1 - 1, ry0 + Math.floor(((y + 0.5) * srcH) / h));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(rx1 - 1, rx0 + Math.floor(((x + 0.5) * srcW) / w));
      const si = (sy * img.width + sx) * img.bpp;
      const di = (y * w + x) * 3;
      const r = img.data[si];
      const g = img.data[si + 1];
      const b = img.data[si + 2];
      rgb[di] = r;
      rgb[di + 1] = g;
      rgb[di + 2] = b;
      luma[y * w + x] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }
  }
  return { w, h, rgb, luma };
}

function rgbToSat(r, g, b) {
  const max = r > g ? (r > b ? r : b) : g > b ? g : b;
  const min = r < g ? (r < b ? r : b) : g < b ? g : b;
  return max === 0 ? 0 : (max - min) / max;
}

// 计算单块区域的全部量化指标
export function computeRegionMetrics(img, x0, y0, x1, y1, opts = {}) {
  const targetW = opts.targetW || 360;
  const { w, h, rgb, luma } = sampleRegion(img, x0, y0, x1, y1, targetW);
  const total = w * h;

  let lumaSum = 0;
  let lumaSqSum = 0;
  let satSum = 0;
  let darkCount = 0;
  let highCount = 0;
  const colors5bit = new Set();
  // 4-bit 量化色用于连通平涂色块检测（相邻像素色差极小视为同色块）
  const quant4 = new Uint16Array(total);

  for (let i = 0; i < total; i++) {
    const r = rgb[i * 3];
    const g = rgb[i * 3 + 1];
    const b = rgb[i * 3 + 2];
    const L = luma[i];
    lumaSum += L;
    lumaSqSum += L * L;
    satSum += rgbToSat(r, g, b);
    if (L < 0.2) darkCount++;
    if (L > 0.85) highCount++;
    colors5bit.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3));
    quant4[i] = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
  }

  const lumaMean = lumaSum / total;
  const lumaVar = Math.max(0, lumaSqSum / total - lumaMean * lumaMean);

  // Sobel 梯度（边缘密度 + 水平/垂直边缘图供长直边统计）
  let edgeSum = 0;
  let edgeCnt = 0;
  const horizEdge = new Uint8Array(total);
  const vertEdge = new Uint8Array(total);
  const EDGE_THRESH = 0.20; // 强轮廓/边界梯度阈值

  for (let y = 1; y < h - 1; y++) {
    const rowUp = (y - 1) * w;
    const rowMid = y * w;
    const rowDn = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -luma[rowUp + x - 1] + luma[rowUp + x + 1] -
        2 * luma[rowMid + x - 1] + 2 * luma[rowMid + x + 1] -
        luma[rowDn + x - 1] + luma[rowDn + x + 1];
      const gy =
        -luma[rowUp + x - 1] - 2 * luma[rowUp + x] - luma[rowUp + x + 1] +
        luma[rowDn + x - 1] + 2 * luma[rowDn + x] + luma[rowDn + x + 1];
      const mag = Math.hypot(gx, gy) / 4; // 归一化至 [0, ~1]
      edgeSum += mag;
      edgeCnt++;
      const agx = Math.abs(gx) / 4;
      const agy = Math.abs(gy) / 4;
      // 纯水平直边：垂直梯度强且水平梯度弱
      if (agy >= EDGE_THRESH && agy > agx * 1.6) horizEdge[rowMid + x] = 1;
      // 纯垂直直边：水平梯度强且垂直梯度弱
      if (agx >= EDGE_THRESH && agx > agy * 1.6) vertEdge[rowMid + x] = 1;
    }
  }
  const edgeDensity = edgeCnt > 0 ? edgeSum / edgeCnt : 0;

  // 大色块占比：BFS 连通分量（4-bit 量化同色），面积 > 区域 6% 的块数与总面积占比
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const flatMinPx = Math.max(12, Math.floor(total * 0.06));
  let largeFlatBlocks = 0;
  let largeFlatPixels = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i]) continue;
    const targetCol = quant4[i];
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx > 0 && !visited[cur - 1] && quant4[cur - 1] === targetCol) {
        visited[cur - 1] = 1;
        queue[tail++] = cur - 1;
      }
      if (cx + 1 < w && !visited[cur + 1] && quant4[cur + 1] === targetCol) {
        visited[cur + 1] = 1;
        queue[tail++] = cur + 1;
      }
      if (cy > 0 && !visited[cur - w] && quant4[cur - w] === targetCol) {
        visited[cur - w] = 1;
        queue[tail++] = cur - w;
      }
      if (cy + 1 < h && !visited[cur + w] && quant4[cur + w] === targetCol) {
        visited[cur + w] = 1;
        queue[tail++] = cur + w;
      }
    }
    if (tail > flatMinPx) {
      largeFlatBlocks++;
      largeFlatPixels += tail;
    }
  }

  // 长直边统计：水平/垂直连续直线段长度 > 屏宽 25%（允许 1px 抗锯齿断口）
  const minLineLen = Math.max(8, Math.floor(w * 0.25));
  const rawHLines = [];
  for (let y = 1; y < h - 1; y++) {
    let runStart = -1;
    let gap = 0;
    for (let x = 1; x < w - 1; x++) {
      if (horizEdge[y * w + x]) {
        if (runStart < 0) runStart = x;
        gap = 0;
      } else if (runStart >= 0) {
        gap++;
        if (gap > 1) {
          const len = x - gap - runStart + 1;
          if (len > minLineLen) rawHLines.push({ pos: y, start: runStart, end: x - gap, len });
          runStart = -1;
          gap = 0;
        }
      }
    }
    if (runStart >= 0) {
      const len = w - 2 - runStart + 1;
      if (len > minLineLen) rawHLines.push({ pos: y, start: runStart, end: w - 2, len });
    }
  }

  const rawVLines = [];
  for (let x = 1; x < w - 1; x++) {
    let runStart = -1;
    let gap = 0;
    for (let y = 1; y < h - 1; y++) {
      if (vertEdge[y * w + x]) {
        if (runStart < 0) runStart = y;
        gap = 0;
      } else if (runStart >= 0) {
        gap++;
        if (gap > 1) {
          const len = y - gap - runStart + 1;
          if (len > minLineLen) rawVLines.push({ pos: x, start: runStart, end: y - gap, len });
          runStart = -1;
          gap = 0;
        }
      }
    }
    if (runStart >= 0) {
      const len = h - 2 - runStart + 1;
      if (len > minLineLen) rawVLines.push({ pos: x, start: runStart, end: h - 2, len });
    }
  }

  // 合并相邻 ±3px 且区间重叠的同一条粗描边直边，避免把一条 3px 线重复计为 3 条
  function mergeParallelLines(lines) {
    const merged = [];
    for (const ln of lines) {
      let found = false;
      for (const m of merged) {
        const closePos = Math.abs(ln.pos - m.pos) <= 3;
        const overlap = Math.min(ln.end, m.end) - Math.max(ln.start, m.start);
        if (closePos && overlap > minLineLen * 0.5) {
          m.pos = ln.pos;
          m.start = Math.min(m.start, ln.start);
          m.end = Math.max(m.end, ln.end);
          m.len = Math.max(m.len, ln.len);
          found = true;
          break;
        }
      }
      if (!found) merged.push({ ...ln });
    }
    return merged;
  }

  const hLines = mergeParallelLines(rawHLines);
  const vLines = mergeParallelLines(rawVLines);
  const allLines = hLines.concat(vLines);
  let maxLinePx = 0;
  for (const ln of allLines) {
    if (ln.len > maxLinePx) maxLinePx = ln.len;
  }

  return {
    w,
    h,
    edgeDensity,
    lumaMean,
    lumaVar,
    satMean: satSum / total,
    darkRatio: darkCount / total,
    highlightRatio: highCount / total,
    uniqueColors5bit: colors5bit.size,
    largeFlatBlocks,
    largeFlatRatio: largeFlatPixels / total,
    longStraightEdges: allLines.length,
    longHEdges: hLines.length,
    longVEdges: vLines.length,
    maxLineWidthRatio: maxLinePx / w,
  };
}

export function median(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function analyzePair(refPath, oursPath, charBoxes = {}) {
  const refImg = decodeImage(refPath);
  const refBounds = detectRefActiveBounds(refImg);
  const refW = refBounds.x1 - refBounds.x0;
  const refH = refBounds.y1 - refBounds.y0;

  const oursImg = decodeImage(oursPath);
  const oursBounds = detectPhoneViewportBounds(oursImg);
  const oursW = oursBounds.x1 - oursBounds.x0;
  const oursH = oursBounds.y1 - oursBounds.y0;

  const refFull = computeRegionMetrics(refImg, refBounds.x0, refBounds.y0, refBounds.x1, refBounds.y1, { targetW: 400 });
  const oursFull = computeRegionMetrics(oursImg, oursBounds.x0, oursBounds.y0, oursBounds.x1, oursBounds.y1, { targetW: 400 });

  const bands = [];
  for (const b of PROPORTIONAL_BANDS) {
    const rM = computeRegionMetrics(
      refImg,
      refBounds.x0,
      refBounds.y0 + refH * b.y0,
      refBounds.x1,
      refBounds.y0 + refH * b.y1,
      { targetW: 360 }
    );
    const oM = computeRegionMetrics(
      oursImg,
      oursBounds.x0,
      oursBounds.y0 + oursH * b.y0,
      oursBounds.x1,
      oursBounds.y0 + oursH * b.y1,
      { targetW: 360 }
    );
    bands.push({
      id: b.id,
      name: b.name,
      ref: rM,
      ours: oM,
      gaps: {
        edgeDensityPct: ((oM.edgeDensity - rM.edgeDensity) / Math.max(1e-6, rM.edgeDensity)) * 100,
        uniqueColorsPct: ((oM.uniqueColors5bit - rM.uniqueColors5bit) / Math.max(1, rM.uniqueColors5bit)) * 100,
        lumaVarPct: ((oM.lumaVar - rM.lumaVar) / Math.max(1e-6, rM.lumaVar)) * 100,
        satPct: ((oM.satMean - rM.satMean) / Math.max(1e-6, rM.satMean)) * 100,
        largeFlatRatioMult: rM.largeFlatRatio > 0 ? oM.largeFlatRatio / rM.largeFlatRatio : oM.largeFlatRatio === 0 ? 1 : 99,
      },
    });
  }

  // 角色专项
  const refChars = REF_CHARACTER_BOXES.map((cb) => {
    const m = computeRegionMetrics(
      refImg,
      refBounds.x0 + refW * cb.x,
      refBounds.y0 + refH * cb.y,
      refBounds.x0 + refW * (cb.x + cb.w),
      refBounds.y0 + refH * (cb.y + cb.h),
      { targetW: 120 }
    );
    return { ...cb, metrics: m };
  });

  const refCharMedian = {
    edgeDensity: median(refChars.map((c) => c.metrics.edgeDensity)),
    lumaVar: median(refChars.map((c) => c.metrics.lumaVar)),
    uniqueColors5bit: median(refChars.map((c) => c.metrics.uniqueColors5bit)),
  };

  // 我方角色框（支持外部指定归一化框 [x,y,w,h] 基于有效画幅，或采用默认主厨/顾客区域）
  const chefBox = charBoxes.chef || { x: 0.36, y: 0.44, w: 0.34, h: 0.21 };
  const custBox = charBoxes.cust || { x: 0.04, y: 0.12, w: 0.36, h: 0.20 };
  const oursChef = computeRegionMetrics(
    oursImg,
    oursBounds.x0 + oursW * chefBox.x,
    oursBounds.y0 + oursH * chefBox.y,
    oursBounds.x0 + oursW * (chefBox.x + chefBox.w),
    oursBounds.y0 + oursH * (chefBox.y + chefBox.h),
    { targetW: 120 }
  );
  const oursCust = computeRegionMetrics(
    oursImg,
    oursBounds.x0 + oursW * custBox.x,
    oursBounds.y0 + oursH * custBox.y,
    oursBounds.x0 + oursW * (custBox.x + custBox.w),
    oursBounds.y0 + oursH * (custBox.y + custBox.h),
    { targetW: 120 }
  );

  // 汇总达标检查
  const checks = {
    bands: bands.map((b) => ({
      id: b.id,
      edgeOk: Math.abs(b.gaps.edgeDensityPct) <= 25,
      colorsOk: Math.abs(b.gaps.uniqueColorsPct) <= 25,
      flatOk: b.ours.largeFlatRatio <= Math.max(0.06, b.ref.largeFlatRatio * 1.5),
    })),
    longEdgesOk: oursFull.longStraightEdges <= refFull.longStraightEdges,
    chefCharOk: {
      edgeOk: oursChef.edgeDensity >= refCharMedian.edgeDensity * 0.7,
      lumaVarOk: oursChef.lumaVar >= refCharMedian.lumaVar * 0.7,
      colorsOk: oursChef.uniqueColors5bit >= refCharMedian.uniqueColors5bit * 0.7,
    },
    custCharOk: {
      edgeOk: oursCust.edgeDensity >= refCharMedian.edgeDensity * 0.7,
      lumaVarOk: oursCust.lumaVar >= refCharMedian.lumaVar * 0.7,
      colorsOk: oursCust.uniqueColors5bit >= refCharMedian.uniqueColors5bit * 0.7,
    },
  };

  return {
    refPath,
    oursPath,
    refBounds,
    oursBounds,
    full: { ref: refFull, ours: oursFull },
    bands,
    characters: {
      refSamples: refChars,
      refMedian: refCharMedian,
      oursChef: { box: chefBox, metrics: oursChef },
      oursCust: { box: custBox, metrics: oursCust },
    },
    checks,
  };
}

function parseBoxArg(val) {
  if (!val) return null;
  const parts = val.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
}

function formatMarkdownTable(res) {
  const lines = [];
  lines.push(`### 全画幅反格子化（长直边 > 屏宽 25%）`);
  lines.push(`| 指标 | 参考图 (ui-ref.jpg) | 我方截图 | 达标线 | 状态 |`);
  lines.push(`|---|---|---|---|---|`);
  lines.push(`| 长直边总数 (横+竖) | ${res.full.ref.longStraightEdges} (H:${res.full.ref.longHEdges}, V:${res.full.ref.longVEdges}) | ${res.full.ours.longStraightEdges} (H:${res.full.ours.longHEdges}, V:${res.full.ours.longVEdges}) | ≤ ${res.full.ref.longStraightEdges} | ${res.checks.longEdgesOk ? 'PASS' : 'FAIL'} |`);
  lines.push(`| 最长直线 / 屏宽 | ${(res.full.ref.maxLineWidthRatio * 100).toFixed(1)}% | ${(res.full.ours.maxLineWidthRatio * 100).toFixed(1)}% | — | — |`);
  lines.push('');
  lines.push(`### 四比例横带量化差距表`);
  lines.push(`| 区域 | 指标 | 参考值 | 我方值 | 差距/倍率 | 达标线 | 状态 |`);
  lines.push(`|---|---|---|---|---|---|---|`);
  for (let i = 0; i < res.bands.length; i++) {
    const b = res.bands[i];
    const chk = res.checks.bands[i];
    lines.push(`| ${b.name} | 边缘密度 (Sobel) | ${b.ref.edgeDensity.toFixed(4)} | ${b.ours.edgeDensity.toFixed(4)} | ${b.gaps.edgeDensityPct >= 0 ? '+' : ''}${b.gaps.edgeDensityPct.toFixed(1)}% | ≤ ±25% | ${chk.edgeOk ? 'PASS' : 'FAIL'} |`);
    lines.push(`| ${b.name} | 5-bit 独立色数 | ${b.ref.uniqueColors5bit} | ${b.ours.uniqueColors5bit} | ${b.gaps.uniqueColorsPct >= 0 ? '+' : ''}${b.gaps.uniqueColorsPct.toFixed(1)}% | ≤ ±25% | ${chk.colorsOk ? 'PASS' : 'FAIL'} |`);
    lines.push(`| ${b.name} | 明度方差 | ${b.ref.lumaVar.toFixed(4)} | ${b.ours.lumaVar.toFixed(4)} | ${b.gaps.lumaVarPct >= 0 ? '+' : ''}${b.gaps.lumaVarPct.toFixed(1)}% | 参考 | — |`);
    lines.push(`| ${b.name} | 饱和度均值 | ${b.ref.satMean.toFixed(4)} | ${b.ours.satMean.toFixed(4)} | ${b.gaps.satPct >= 0 ? '+' : ''}${b.gaps.satPct.toFixed(1)}% | 参考 | — |`);
    lines.push(`| ${b.name} | 暗部(L<0.2)/高光(L>0.85) | ${(b.ref.darkRatio * 100).toFixed(1)}% / ${(b.ref.highlightRatio * 100).toFixed(1)}% | ${(b.ours.darkRatio * 100).toFixed(1)}% / ${(b.ours.highlightRatio * 100).toFixed(1)}% | — | 参考 | — |`);
    lines.push(`| ${b.name} | 大色块占比 (>6%面积) | ${(b.ref.largeFlatRatio * 100).toFixed(1)}% (${b.ref.largeFlatBlocks}块) | ${(b.ours.largeFlatRatio * 100).toFixed(1)}% (${b.ours.largeFlatBlocks}块) | ${b.gaps.largeFlatRatioMult.toFixed(2)}× | ≤ 1.5× | ${chk.flatOk ? 'PASS' : 'FAIL'} |`);
  }
  lines.push('');
  lines.push(`### 角色专项量化表（基准：参考图 4 位 NPC 中位值）`);
  const rm = res.characters.refMedian;
  const oc = res.characters.oursChef.metrics;
  const ou = res.characters.oursCust.metrics;
  lines.push(`| 角色 | 指标 | 参考中位值 | 我方值 | 占参考比 | 达标线 | 状态 |`);
  lines.push(`|---|---|---|---|---|---|---|`);
  lines.push(`| 主厨(海绵宝宝) | 边缘密度 | ${rm.edgeDensity.toFixed(4)} | ${oc.edgeDensity.toFixed(4)} | ${((oc.edgeDensity / rm.edgeDensity) * 100).toFixed(1)}% | ≥ 70% | ${res.checks.chefCharOk.edgeOk ? 'PASS' : 'FAIL'} |`);
  lines.push(`| 主厨(海绵宝宝) | 明度方差 | ${rm.lumaVar.toFixed(4)} | ${oc.lumaVar.toFixed(4)} | ${((oc.lumaVar / rm.lumaVar) * 100).toFixed(1)}% | ≥ 70% | ${res.checks.chefCharOk.lumaVarOk ? 'PASS' : 'FAIL'} |`);
  lines.push(`| 主厨(海绵宝宝) | 5-bit 独立色数 | ${rm.uniqueColors5bit.toFixed(0)} | ${oc.uniqueColors5bit} | ${((oc.uniqueColors5bit / rm.uniqueColors5bit) * 100).toFixed(1)}% | ≥ 70% | ${res.checks.chefCharOk.colorsOk ? 'PASS' : 'FAIL'} |`);
  lines.push(`| 顾客(当前窗口) | 边缘密度 | ${rm.edgeDensity.toFixed(4)} | ${ou.edgeDensity.toFixed(4)} | ${((ou.edgeDensity / rm.edgeDensity) * 100).toFixed(1)}% | ≥ 70% | ${res.checks.custCharOk.edgeOk ? 'PASS' : 'FAIL'} |`);
  lines.push(`| 顾客(当前窗口) | 明度方差 | ${rm.lumaVar.toFixed(4)} | ${ou.lumaVar.toFixed(4)} | ${((ou.lumaVar / rm.lumaVar) * 100).toFixed(1)}% | ≥ 70% | ${res.checks.custCharOk.lumaVarOk ? 'PASS' : 'FAIL'} |`);
  lines.push(`| 顾客(当前窗口) | 5-bit 独立色数 | ${rm.uniqueColors5bit.toFixed(0)} | ${ou.uniqueColors5bit} | ${((ou.uniqueColors5bit / rm.uniqueColors5bit) * 100).toFixed(1)}% | ≥ 70% | ${res.checks.custCharOk.colorsOk ? 'PASS' : 'FAIL'} |`);
  return lines.join('\n');
}

// CLI 入口
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let oursPath = '';
  let refPath = DEFAULT_REF;
  let asJson = false;
  let chefBox = null;
  let custBox = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--ref') refPath = args[++i];
    else if (args[i] === '--json') asJson = true;
    else if (args[i] === '--chef') chefBox = parseBoxArg(args[++i]);
    else if (args[i] === '--cust') custBox = parseBoxArg(args[++i]);
    else if (!oursPath) oursPath = args[i];
  }
  if (!oursPath) {
    console.error('用法: node scripts/detail-metrics.mjs <ours.png> [--ref docs/refs/ui-ref.jpg] [--json]');
    process.exit(1);
  }
  const result = analyzePair(refPath, oursPath, { chef: chefBox, cust: custBox });
  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatMarkdownTable(result));
  }
}
