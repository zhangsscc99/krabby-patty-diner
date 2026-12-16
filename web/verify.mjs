#!/usr/bin/env node
// 蟹黄堡餐厅 Web 版 — 零依赖真实无头 Chrome (390×844@2x) 全项验收脚本
// 验收项目：
//   1. 截图保存（默认 docs/screens/web-r1.png，支持 --out 与 --side 并排对比图）
//   2. 单幅断言：四象限两两平均像素差均 > 20
//   3. 性能断言：稳定 3 秒后连续 5 秒墙钟内 TaskDuration 增量 ≤ 2.0s，JS 求值 < 1.0s
//   4. 美术量化：调用 scripts/detail-metrics.mjs 对比 docs/refs/ui-ref.jpg
//   5. 可玩 E2E：真实指针点击验证跳步被拦 + 走通教学关（底面包→烤肉饼→生菜→顶面包→出餐）断言金币增加

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from './dev.mjs';
import { analyzePair, decodePng } from '../scripts/detail-metrics.mjs';
import { createSeededRng, pickRandomCustomer, CUSTOMERS } from './core.js';
import { computeLayout, MIN_HIT, rectsOverlap } from './layout.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const REF_PATH = path.join(REPO_ROOT, 'docs', 'refs', 'ui-ref.jpg');
const CHROME_BIN =
  process.env.CHROME_BIN ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseArgs(argv) {
  const out = {
    outPng: path.join(REPO_ROOT, 'docs', 'screens', 'web-r1.png'),
    sidePng: null,
    port: 3080,
    seed: 20261216,
    skipPerf: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') out.outPng = path.resolve(REPO_ROOT, argv[++i]);
    else if (argv[i] === '--side') out.sidePng = path.resolve(REPO_ROOT, argv[++i]);
    else if (argv[i] === '--port') out.port = Number(argv[++i]);
    else if (argv[i] === '--seed') out.seed = Number(argv[++i]);
    else if (argv[i] === '--skip-perf') out.skipPerf = true;
  }
  return out;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'krabby-chrome-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-sync',
    '--disable-extensions',
    '--disable-default-apps',
    '--disable-translate',
    '--mute-audio',
    '--hide-scrollbars',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];
  const proc = spawn(CHROME_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'] });

  let wsBrowserUrl = '';
  const deadline = Date.now() + 15000;
  await new Promise((resolve, reject) => {
    let stderrBuf = '';
    const onData = (chunk) => {
      stderrBuf += chunk.toString();
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        wsBrowserUrl = m[1];
        resolve();
      }
    };
    proc.stderr.on('data', onData);
    proc.on('exit', (code) => {
      if (!wsBrowserUrl) reject(new Error(`Chrome 提前退出 (${code}): ${stderrBuf}`));
    });
    const timer = setInterval(() => {
      if (wsBrowserUrl) clearInterval(timer);
      else if (Date.now() > deadline) {
        clearInterval(timer);
        reject(new Error(`等待 Chrome DevTools 超时: ${stderrBuf}`));
      }
    }, 100);
  });

  const port = Number(new URL(wsBrowserUrl).port);
  const targetsRes = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('未找到 Chrome page target');
  }
  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.ready;

  return {
    cdp,
    close() {
      cdp.close();
      try {
        proc.kill('SIGTERM');
      } catch {}
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {}
    },
  };
}

function computeQuadrantDiffs(pngPath) {
  const img = decodePng(pngPath);
  const hw = Math.floor(img.width / 2);
  const hh = Math.floor(img.height / 2);
  const quads = [
    { name: 'TL', x0: 0, y0: 0 },
    { name: 'TR', x0: hw, y0: 0 },
    { name: 'BL', x0: 0, y0: hh },
    { name: 'BR', x0: hw, y0: hh },
  ];
  const pairs = [];
  let minDiff = Infinity;
  for (let i = 0; i < quads.length; i++) {
    for (let j = i + 1; j < quads.length; j++) {
      const a = quads[i];
      const b = quads[j];
      let sum = 0;
      let cnt = 0;
      for (let y = 0; y < hh; y += 2) {
        for (let x = 0; x < hw; x += 2) {
          const ia = ((a.y0 + y) * img.width + (a.x0 + x)) * img.bpp;
          const ib = ((b.y0 + y) * img.width + (b.x0 + x)) * img.bpp;
          sum +=
            (Math.abs(img.data[ia] - img.data[ib]) +
              Math.abs(img.data[ia + 1] - img.data[ib + 1]) +
              Math.abs(img.data[ia + 2] - img.data[ib + 2])) /
            3;
          cnt++;
        }
      }
      const mean = sum / Math.max(1, cnt);
      if (mean < minDiff) minDiff = mean;
      pairs.push({ pair: `${a.name}-${b.name}`, diff: Number(mean.toFixed(2)) });
    }
  }
  return {
    width: img.width,
    height: img.height,
    pairs,
    minDiff: Number(minDiff.toFixed(2)),
    pass: minDiff > 20,
  };
}

function checkStaticLayoutInvariants() {
  const layout = computeLayout();
  const { grill, griddle, assembly, sauce } = layout.stations;
  const monotonicX = grill.x < griddle.x && griddle.x < assembly.x && assembly.x < sauce.x;

  let minW = Infinity;
  let minH = Infinity;
  const overlaps = [];
  for (let i = 0; i < layout.hitboxes.length; i++) {
    const a = layout.hitboxes[i];
    if (a.w < minW) minW = a.w;
    if (a.h < minH) minH = a.h;
    for (let j = i + 1; j < layout.hitboxes.length; j++) {
      const b = layout.hitboxes[j];
      if (rectsOverlap(a, b)) {
        overlaps.push(`${a.id}<->${b.id}`);
      }
    }
  }

  // 随机顾客抽样检查（连续 30 单必须涵盖派大星 / 蟹老板 / 章鱼哥全部三位）
  const rng = createSeededRng(20261216);
  const seen = new Set();
  let prev = null;
  for (let i = 0; i < 30; i++) {
    const c = pickRandomCustomer(rng, prev);
    seen.add(c.kind);
    prev = c.kind;
  }

  return {
    aspectRatio: Number((layout.width / layout.height).toFixed(4)),
    monotonicX,
    minHitW: minW,
    minHitH: minH,
    hitSizeOk: minW >= MIN_HIT && minH >= MIN_HIT,
    overlaps,
    noOverlaps: overlaps.length === 0,
    customerPoolCount: CUSTOMERS.length,
    customerSampleSeen: [...seen],
    customerRandomOk: seen.size === 3,
  };
}

async function clickPoint(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await sleep(160);
}

async function evalJson(cdp, expr) {
  const t0 = performance.now();
  const res = await cdp.send('Runtime.evaluate', {
    expression: `JSON.stringify(${expr})`,
    returnByValue: true,
  });
  const ms = performance.now() - t0;
  if (res.exceptionDetails) {
    throw new Error(`JS 异常: ${JSON.stringify(res.exceptionDetails)}`);
  }
  return { value: JSON.parse(res.result.value), ms };
}

async function buildSideBySideImage(cdp, refPath, oursPath, sideOutPath) {
  const refB64 = fs.readFileSync(refPath).toString('base64');
  const oursB64 = fs.readFileSync(oursPath).toString('base64');
  const html = `<!doctype html><html><body style="margin:0;background:#1e120a;padding:24px;display:flex;gap:24px;align-items:center;justify-content:center;font-family:-apple-system,PingFang SC,sans-serif;color:#ffeec9;">
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px;">
      <div style="font-size:22px;font-weight:700;">参考图 docs/refs/ui-ref.jpg</div>
      <img src="data:image/jpeg;base64,${refB64}" style="height:844px;width:auto;border-radius:16px;box-shadow:0 12px 32px rgba(0,0,0,.5);object-fit:contain;background:#000;" />
    </div>
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px;">
      <div style="font-size:22px;font-weight:700;">我方 Web 版 (390×844@2x)</div>
      <img src="data:image/png;base64,${oursB64}" style="height:844px;width:390px;border-radius:16px;box-shadow:0 12px 32px rgba(0,0,0,.5);" />
    </div>
  </body></html>`;

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1760,
    height: 940,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send('Page.setDocumentContent', {
    frameId: (await cdp.send('Page.getFrameTree')).frameTree.frame.id,
    html,
  });
  await sleep(300);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(sideOutPath), { recursive: true });
  fs.writeFileSync(sideOutPath, Buffer.from(shot.data, 'base64'));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const server = await startServer(opts.port);
  const chrome = await launchChrome();

  try {
    const { cdp } = chrome;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Performance.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });

    const url = `http://127.0.0.1:${opts.port}/?seed=${opts.seed}`;
    await cdp.send('Page.navigate', { url });
    await sleep(900);

    // 1. 截首屏图（390×844@2x -> 780×1688）
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(opts.outPng), { recursive: true });
    fs.writeFileSync(opts.outPng, Buffer.from(shot.data, 'base64'));

    // 读取布局与初始状态
    const { value: layoutInfo, ms: evalMs } = await evalJson(cdp, 'window.__KRABBY_WEB__.getLayout()');
    const { value: initState } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');

    // 2. 单幅四象限互差检查
    const quadrant = computeQuadrantDiffs(opts.outPng);

    // 3. 性能测量：稳定 3s 后连续 5s 墙钟内 TaskDuration 增量
    let perf = { skipped: true };
    if (!opts.skipPerf) {
      await sleep(3000);
      const m0 = (await cdp.send('Performance.getMetrics')).metrics;
      const getVal = (arr, name) => arr.find((m) => m.name === name)?.value ?? 0;
      const t0 = performance.now();
      const task0 = getVal(m0, 'TaskDuration');
      const script0 = getVal(m0, 'ScriptDuration');

      await sleep(5000);
      const m1 = (await cdp.send('Performance.getMetrics')).metrics;
      const wallSec = (performance.now() - t0) / 1000;
      const taskDelta = getVal(m1, 'TaskDuration') - task0;
      const scriptDelta = getVal(m1, 'ScriptDuration') - script0;

      const evalProbe = await evalJson(cdp, '({ ok: true, sum: 1 + 1 })');

      perf = {
        wallSec: Number(wallSec.toFixed(3)),
        taskDurationDeltaSec: Number(taskDelta.toFixed(4)),
        scriptDurationDeltaSec: Number(scriptDelta.toFixed(4)),
        cpuRatioPct: Number(((taskDelta / wallSec) * 100).toFixed(1)),
        evalReturnMs: Number(evalProbe.ms.toFixed(2)),
        pass: taskDelta <= 2.0 && evalProbe.ms < 1000,
      };
    }

    // 4. 美术量化（严格使用 scripts/detail-metrics.mjs）
    const artMetrics = analyzePair(REF_PATH, opts.outPng, layoutInfo.normalizedCharBoxes);
    const artSummary = {
      longStraightEdgesRef: artMetrics.full.ref.longStraightEdges,
      longStraightEdgesOurs: artMetrics.full.ours.longStraightEdges,
      longEdgesOk: artMetrics.checks.longEdgesOk,
      bands: artMetrics.bands.map((b, idx) => ({
        id: b.id,
        name: b.name,
        edgeRef: Number(b.ref.edgeDensity.toFixed(4)),
        edgeOurs: Number(b.ours.edgeDensity.toFixed(4)),
        edgeGapPct: Number(b.gaps.edgeDensityPct.toFixed(1)),
        edgeOk: artMetrics.checks.bands[idx].edgeOk,
        colorsRef: b.ref.uniqueColors5bit,
        colorsOurs: b.ours.uniqueColors5bit,
        colorsGapPct: Number(b.gaps.uniqueColorsPct.toFixed(1)),
        colorsOk: artMetrics.checks.bands[idx].colorsOk,
        largeFlatRefPct: Number((b.ref.largeFlatRatio * 100).toFixed(1)),
        largeFlatOursPct: Number((b.ours.largeFlatRatio * 100).toFixed(1)),
        flatOk: artMetrics.checks.bands[idx].flatOk,
      })),
      chefChar: {
        edgePct: Number(((artMetrics.characters.oursChef.metrics.edgeDensity / artMetrics.characters.refMedian.edgeDensity) * 100).toFixed(1)),
        lumaVarPct: Number(((artMetrics.characters.oursChef.metrics.lumaVar / artMetrics.characters.refMedian.lumaVar) * 100).toFixed(1)),
        colorsPct: Number(((artMetrics.characters.oursChef.metrics.uniqueColors5bit / artMetrics.characters.refMedian.uniqueColors5bit) * 100).toFixed(1)),
        ok: artMetrics.checks.chefCharOk,
      },
      custChar: {
        edgePct: Number(((artMetrics.characters.oursCust.metrics.edgeDensity / artMetrics.characters.refMedian.edgeDensity) * 100).toFixed(1)),
        lumaVarPct: Number(((artMetrics.characters.oursCust.metrics.lumaVar / artMetrics.characters.refMedian.lumaVar) * 100).toFixed(1)),
        colorsPct: Number(((artMetrics.characters.oursCust.metrics.uniqueColors5bit / artMetrics.characters.refMedian.uniqueColors5bit) * 100).toFixed(1)),
        ok: artMetrics.checks.custCharOk,
      },
    };
    artSummary.allPass =
      artSummary.longEdgesOk &&
      artSummary.bands.every((b) => b.edgeOk && b.colorsOk && b.flatOk) &&
      Object.values(artSummary.chefChar.ok).every(Boolean) &&
      Object.values(artSummary.custChar.ok).every(Boolean);

    // 5. 可玩 E2E：真实点击验证跳步被拦 + 完整走通教学关并断言金币增加
    const findCell = (id) => layoutInfo.trayCells.find((c) => c.id === id);

    // 5a. 跳步被拦：先点肉饼（应被拦）再点出餐（应被拦）
    await clickPoint(cdp, layoutInfo.stations.grill.x, layoutInfo.stations.grill.y);
    const { value: afterSkipPatty } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');
    await clickPoint(cdp, findCell('serve').x, findCell('serve').y);
    const { value: afterSkipServe } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');

    const skipBlocked =
      afterSkipPatty.assembly.length === 0 &&
      afterSkipServe.coins === 0 &&
      afterSkipServe.currentOrder?.id === initState.currentOrder?.id;

    // 5b. 按教学关配方依次点击：底面包 → 烤肉饼架 → 生菜 → 顶面包 → 成品托盘出餐
    await clickPoint(cdp, findCell('bun_bottom').x, findCell('bun_bottom').y);
    const { value: s1 } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');
    await clickPoint(cdp, layoutInfo.stations.grill.x, layoutInfo.stations.grill.y);
    const { value: s2 } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');
    await clickPoint(cdp, findCell('lettuce').x, findCell('lettuce').y);
    const { value: s3 } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');
    await clickPoint(cdp, findCell('bun_top').x, findCell('bun_top').y);
    const { value: s4 } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');
    await clickPoint(cdp, findCell('serve').x, findCell('serve').y);
    const { value: s5 } = await evalJson(cdp, 'window.__KRABBY_WEB__.getState()');

    const e2e = {
      initialTutorialOk:
        initState.isTutorial === true &&
        initState.recipeCount === 1 &&
        initState.maxSteps <= 5 &&
        initState.timeLimit === null,
      skipBlocked,
      stepsTrace: [
        s1.assembly.join(','),
        s2.assembly.join(','),
        s3.assembly.join(','),
        s4.assembly.join(','),
      ],
      coinsBefore: initState.coins,
      coinsAfter: s5.coins,
      servedCountAfter: s5.levelServed,
      nextCustomer: s5.currentOrder?.customer,
      pass:
        skipBlocked &&
        s1.assembly.length === 1 &&
        s2.assembly.length === 2 &&
        s3.assembly.length === 3 &&
        s4.assembly.length === 4 &&
        s5.coins > initState.coins &&
        s5.levelServed === 1,
    };

    // 可选：生成并排对比图
    if (opts.sidePng) {
      await buildSideBySideImage(cdp, REF_PATH, opts.outPng, opts.sidePng);
    }

    const layoutInv = checkStaticLayoutInvariants();

    const report = {
      screenshot: path.relative(REPO_ROOT, opts.outPng),
      sideImage: opts.sidePng ? path.relative(REPO_ROOT, opts.sidePng) : null,
      evalInitMs: Number(evalMs.toFixed(2)),
      layoutInvariants: layoutInv,
      quadrant,
      perf,
      artMetrics: artSummary,
      e2e,
    };

    console.log(JSON.stringify(report, null, 2));
  } finally {
    chrome.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
