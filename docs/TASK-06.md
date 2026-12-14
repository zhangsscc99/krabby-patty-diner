# TASK-06：修复线上两处致命问题（画面平铺 2×2 + 主线程满载）

线上实测（真实 Chrome，390×844@2x，README 里的部署地址）发现两个必须修的问题，lane/l5 交付的 `b0411f5` 目前**不能上线**：

1. **画面被平铺**：整幅画面在画布上重复了 2×2（四象限几乎完全一致：象限间平均像素差仅约 3/255），
   象限之间还露出木纹背景。典型的 `ctx.createPattern(离屏场景, 'repeat')` 或分层缓存把整张场景当重复纹理贴了，
   也可能是绘制循环重复调用了整场渲染。**必须是单幅**：同一时刻画布上只画一份场景。
2. **主线程满载**：`Performance.getMetrics` 实测 5 秒墙钟内 `TaskDuration` 增量 5.0 秒、`ScriptDuration` 4.8 秒
   （即 100% 占用），页面里一次 `Runtime.evaluate` 要等 5 秒以上并超时。手机端会直接卡死。

## 修复要求

- 找出平铺来源（先 `grep -n "createPattern\|repeat\|for (let i = 0; i < 2" douyin/*.js`），改成只画一份场景；
  若确实需要纹理平铺，只允许用在**材质层**（木纹/砖墙），绝不允许平铺整张场景。
- 降低每帧成本：静态层用离屏 canvas **只画一次**并整层 `drawImage` 一次；动态元素单独小面积重绘；
  避免每帧重建 gradient / 阴影 / 文字测量；必要时把画面拆成「静态整层 + 动态小层」两张离屏位图。
- 保持 `b0411f5` 已实现的玩法与美术（出餐窗口、六工位产线、全量配料、插画感绘制）不变，不要回退到旧版。

## 验收（必须自己跑，真实浏览器 + 你自己的 preview 双重验证，数字贴 `docs/REPORT-L6.md`）

1. **单幅断言**：把画布四象限两两比较，平均像素差（0–255）**必须 > 20**；并新增到 `npm test`（读自己产出的截图做像素统计即可）。
2. **性能断言**：真实无头 Chrome 打开详情页，稳定 3 秒后取 `Performance.getMetrics`，连续 5 秒墙钟内
   `TaskDuration` 增量 **≤ 3.0 秒**（≤60%），`ScriptDuration` ≤ 2.5 秒；同时页面内 `Runtime.evaluate` 能在 1 秒内返回。
   把测量脚本落到 `scripts/perf-probe.mjs`（零依赖，用 CDP 或 puppeteer 均可，不要在测试里下载新包）。
3. `npm test` 全绿（现有 20 条 + 新增两条断言不许变红）；`check --json` errors 0。
4. 截图 `docs/screens/fix-r1.png`（修复后单幅）与 `docs/screens/fix-quadrant.json`（四个象限互差数字）。

## 红线

不引入图片素材、不投稿、不 push、不动 main、不 rebase。commit 用仓库属主身份 Yuting Wang <yw4554@nyu.edu>。
