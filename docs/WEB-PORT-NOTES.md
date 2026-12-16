# `web/` 移植回 `douyin/`（抖音小站 CLI）技术清单

> 本文档供下一条车道将已验收的浏览器版 `web/`（`docs/screens/web-r3.png`）安全移植回 `douyin/` 时逐项对照执行，确保既保留本轮手绘厚涂美术与 `1.8%` CPU 性能，又 100% 通过 `douyin-interact-bridge-cli check . --json` 与现有 `npm test` 全部门禁。

---

## 1. 容器禁用 / 受限 Canvas 2D API 逐项替换表

抖音小站原生桥环境与现有仓库静态门禁（`tests/krabby.test.js` 第 12 条）对部分浏览器 Canvas API 有限制，移植时需按以下清单替换：

| API | `web/` 中出现位置 | 抖音容器限制说明 | 移植替换方案 |
|---|---|---|---|
| **`ctx.clip()`** | `web/paint.js:58, 94, 647`<br>`web/characters.js:205, 588`<br>`web/scene.js:86, 130` | **硬红线禁止**（原生桥不支持 `clip()`，且静态测试会直接报错）。 | 1. `paintBrushTexture` / `drawWoodSurface`：直接用坐标夹紧（`Math.max`/`Math.min`）把笔触与木纹控制在内缩矩形 `[x+rx, x+w-rx]` 内，无需 `clip()`。<br>2. `characters.js` 内海绵宝宝/派大星内部高光与斑点：先绘制在独立小离屏 `<canvas>` 上或直接按轮廓内缩坐标绘制，不用 `clip()`。<br>3. `scene.js` 中顾客与主厨被窗台/台面遮挡：直接依赖**画家算法绘制顺序**（先画顾客再贴 `sillFrontCanvas` 窗台前沿；先画海绵宝宝再贴工作台面离屏层 `counterCanvas`），彻底不需要 `ctx.clip()`！ |
| **`ctx.shadowBlur` / `shadowColor` / `shadowOffsetY`** | `web/paint.js:613-615`<br>`web/scene.js:520-522, 2122-2124, 2412-2414, 2609-2620, 2669` | 原生桥软件模糊开销高且部分端表现不一致，抖音版规范建议零 `shadowBlur`。 | 全部替换为 `drawSoftShadow()`（多层半透明渐变椭圆/圆角底影）或离屏烘焙时叠加 2–3 层偏移低透明深棕填充轮廓（零每帧模糊开销）。 |
| **`ctx.roundRect()`** | `web/scene.js` / `web/characters.js` / `web/paint.js`（约 30 处） | 部分旧版宿主内核或桥封装对 `ctx.roundRect` 兼容性不如标准 `arcTo`/`quadraticCurveTo`。 | 抽一个 10 行通用 `roundRectPath(ctx, x, y, w, h, r)`（兼容数字或 4 角数组），统一替换所有 `ctx.roundRect(...)`。 |
| **`ctx.setLineDash()`** | `web/paint.js:671`<br>`web/scene.js:1531, 1907, 2200` | 部分桥接 Canvas 实现对虚线状态还原有差异。 | 替换为循环绘制短圆点/短弧段（如餐盘青花虚线圈改 18 段短 `arc`，订单卡分隔线改短 `fillRect`），外观一致且更稳定。 |
| **`requestAnimationFrame` 无参/自由频率** | `web/app.js` | 抖音小站运行在 `douyin/main.js` 统一的生命周期回调中，需响应 `onPause` / `onResume` / `onDestroy`。 | 将渲染接入 `douyin/main.js` 的 scene `update(dt)` / `render(ctx)` 钩子，切后台自动停帧，切回重绘脏帧。 |

---

## 2. 防平铺与高性能离屏缓存移植要点（避免 TASK-06 回归）

`web/` 在真实 Chrome `390×844@2x` 上达成 `TaskDuration = 0.0887s / 5s`（`1.8%` CPU）且四象限最小差 `58.47`，移植回 `douyin/` 时务必保持以下三条铁律：

1. **禁止对整张场景使用 `createPattern(..., 'repeat')`**：静态层必须且只能通过 `ctx.drawImage(staticCanvas, 0, 0, dstW, dstH)` 单次整幅贴图。
2. **三层离屏缓存结构直接平移**：
   - `staticCanvas`：整幅静态餐厅场景（窗外海景、珊瑚、木梁、后厨墙、工作台底座、底部器皿），仅在 `resize` 时烘焙一次；
   - `charCache`：主厨海绵宝宝（按 `mood`）与三位顾客（按 `kind × mood`）预渲染为 `320×320` 精灵位图；
   - `orderCardCanvas`：仅当 `order.id` 或 `assembly.length` 变化时重绘订单卡。
3. **动态帧率节流 / 脏区更新**：每帧动态部分仅包含 1 次整图 `drawImage` + 2 次角色精灵 `drawImage` + 1 次订单卡 `drawImage` + 少量食材叠层与呼吸光环，杜绝在 `render()` 内循环重建复杂路径或几十个渐变。

---

## 3. 两场景拆分与 Feed / 详情分离规范

抖音小站要求严格双文件拆分（`douyin/scenes/feed.js` 与 `douyin/scenes/detail.js`）：

1. **`douyin/scenes/feed.js`（推荐流首屏）**：
   - 复用 `web/paint.js` + `web/characters.js` 同一套蟹堡王暖木珊瑚手绘视觉，展示「海绵宝宝主厨 + 蟹黄堡成品展示台 + 清晰玩法一句话 + 单个体验单击热区」。
   - **严格仅支持独立单击**：禁止双击、连击、长按、拖拽；点击后触发一次叠层/试玩反馈或引导点击平台主按钮进入详情页。
   - **不渲染完整经营 UI / 底部 8 格托盘**：避免在推荐流里与宿主右侧互动列、底部平台主按钮争夺空间。
2. **`douyin/scenes/detail.js`（详情页完整玩法）**：
   - 承接 `web/` 的完整四带连续场景（顶部 HUD → 出餐窗口/顾客/订单卡/收银机 → 后厨海绵宝宝 + 4 工位单向产线 → 底部饮料机/全量配料/清理/成品托盘）。
   - 保留 URL 参数 `?scene=detail` 直达详情页的 dev-only 能力，便于自动化回归验收。

---

## 4. 安全区（`app.box`）与竖屏适配改动

`web/` 采用固定 `780×1688` 全画幅逻辑坐标；移植到 `douyin/` 后，宿主顶部状态栏/胶囊条、底部 Home Indicator 以及 Feed 右侧互动列会占用边缘，需做以下适配：

1. **背景满屏出血 + 交互热区严格落入 `app.box`**：
   - 静态插画背景（木檐、海景珊瑚、木墙、底栏编织垫）继续铺满整个物理画布 `(0, 0, canvasW, canvasH)`，保证无黑边/白边；
   - 将 `web/layout.js` 的 `computeLayout()` 改为接收 `app.box = { left, top, right, bottom }`：
     - Band 0（顶部 HUD 胶囊）整体锚定在 `y = app.box.top + 8` 以下，绝不被胶囊按钮遮挡；
     - Band 1–3 在 `[app.box.top, app.box.bottom]` 高度区间内按比例分配（约 `0.10 / 0.31 / 0.37 / 0.22`），水平落在 `[app.box.left, app.box.right]` 内；
     - 所有可点击热区（含 7 种配料、6 工位、出餐窗口、清理、成品托盘）继续满足 `w ≥ 88 && h ≥ 88`（在 720×1560 或 780×1688 逻辑坐标系下）且互不重叠。
2. **输入坐标映射**：
   - 使用 `douyin/pointer-coordinates.js` 统一换算触点到逻辑画布坐标，兼容不同 DPR 与模拟器缩放。

---

## 5. 字体、云存档与桥检清单

1. **零外链与字体**：`web/` 已做到零外链（无 CDN、无 Google Fonts、无图片 URL）；移植进 `douyin/` 后继续复用 `douyin/fonts/` 现有打包字体或系统回退字体，避免出现中文方框。
2. **云存档接入**：将 `web/core.js` 的 `coins` / `unlockedToppings` / `levelIndex` 接到现有 `douyin/cloud-progress.js` 的读/写防抖接口。
3. **移植后必跑门禁**：
   - `douyin-interact-bridge-cli check douyin --json` → `ok: true, errors: []`
   - `npm test` → 原 20 条 + 单幅/性能测试全绿
   - `node scripts/detail-metrics.mjs` → 四横带边缘密度与色数差距 `≤ ±25%`、长直边 `≤ 0`、双角色 `≥ 70%`
   - 真实无头 Chrome `390×844@2x` 性能复测 → 5 秒 `TaskDuration ≤ 2.0s`、四象限互差 `> 20`。
