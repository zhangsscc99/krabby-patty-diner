# TASK-01 交付报告：蟹黄堡餐厅（L1）

> 工作分支：`lane/l1` · CLI 版本：`douyin-interact-bridge-cli 1.2.0`（SDK `3.0.0`）· Node.js `v22.23.5`
> 未修改 `docs/SPEC.md` 中的任何「已定死设定」。

---

## 1. 本轮完成了什么

将 `douyin/` 从空白点圆参考模板改造成**一局可完整玩通**的竖屏 Canvas 2D「蟹黄堡餐厅」经营互动内容，并建立零依赖自动化测试与无头预览自检闭环：

| 文件 | 职责 |
|---|---|
| `douyin/krabby-core.js` | 共享核心规则与状态层（纯 JS，零 DOM/Canvas 依赖）：配料/升级/关卡定义、订单生成、顺序与忌口校验、煎锅进度、出餐防重结算、教学关分步引导、全量/本关复位、云存档快照与合并 |
| `douyin/krabby-layout.js` | 共享布局与热区几何模块（纯计算，零 DOM/Canvas 依赖）：基于安全区 `app.box` 统一计算 Feed 与详情页（`playing` / `level_clear` / `all_clear` / `level_fail`）所有按钮与命中区，保证全部热区 ≥ 88×88、落在安全区内、互不重叠，绘制与命中共用同一套坐标 |
| `douyin/krabby-render.js` | 共享 2D 平涂手绘渲染模块：海底快餐店背景（色带 + 光束 + 气泡 + 木质吧台）、7 层汉堡平涂手绘（底面包、烤纹肉饼、波浪生菜、融化芝士、番茄片、秘制酱、芝麻顶面包）、4 种海底动物顾客（海星/章鱼/螃蟹/河豚）、配料图标与教学脉动金框；全程零 `ctx.clip()` |
| `douyin/scenes/feed.js` | Feed 推荐流独立场景文件：首帧即展示「蟹黄堡餐厅」木牌店招、海底螃蟹顾客与 4 层成型蟹黄堡；仅响应独立单击（`TAP_SLOP=22` / `TAP_TIME=750`），单击一次即可盖上顶面包完成 1 个蟹黄堡并获得 +5 开业金币，且金币无缝带入详情页；不自建「进入详情」按钮、无弹窗/Toast |
| `douyin/scenes/detail.js` | 详情页独立场景文件（通过 `openplay.json` 声明为 `detail` 分包入口，保留 `prepareScene()` 加载 `detail/assets/shop-config.json`）：单指点击完成全流程（顾客上门 → 订单卡正面列明必加项 → 铺底面包 → 煎锅煎熟肉饼并装盘 → 加订单配料 → 盖顶面包 → 出餐收金币 → 过关店面升级解锁新配料/设备 → 下一关/重玩/重开） |
| `douyin/main.js` | 入口与容器适配：走 `dy.deferFeedReady()`、`dy.onLifecycleChange`、`dy.getSafeArea()`/`dy.onSafeAreaChange`、`pointer-coordinates.js` 与 `cloud-progress.js`；新增浏览器 dev-only `?scene=detail` 查询参数入口（宿主提供 `state.scene` 或不带参数时行为与容器内完全一致）；使用 `scheduleFrame` 明确恢复帧循环 |
| `douyin/detail/assets/shop-config.json` | 详情分包餐厅配置（替换原模板 `arena.json`） |
| `package.json` + `tests/krabby.test.js` | 零外部依赖 `node --test` 单元测试套件（8 组测试，完整覆盖 SPEC §4.2 六类硬断言、§4.5 端到端通关模拟与静态红线守卫） |

---

## 2. 设计取舍与理由（对应 SPEC §3）

1. **美术风格与配色：2D 平涂手绘海底快餐店**
   - 选用深海蓝绿分带背景 + 暖焦糖木牌/吧台 + 高饱和度平涂食材（深棕描边 + 柔和亮面），不做 3D 渲染感，符合「海底蟹黄堡快餐店」直觉联想。
   - 背景刻意采用不透明分带色块替代每帧 `createLinearGradient`，规避安卓 Krypton/Skity 跨帧渐变缓存失效风险与频繁 GC；所有圆角卡片、进度条和食材分层均通过路径几何完成，完全不用 `ctx.clip()`。
2. **汉堡配料、煎肉饼火候与顺序校验**
   - **只做汉堡**，保留 4 种可逐步解锁的中间配料（初始「生菜」，可解锁「芝士」「番茄」「秘制酱」）与 1 项核心设备升级（「双火煎炉」，将煎肉饼时间从 `1.6s` 缩短至 `0.8s`）。
   - **保留煎肉饼但不做「烧焦毁锅」惩罚**：第一版遵循「必须简单、单指友好」原则——点煎锅下生肉饼、自动煎烤、熟后发金光待装盘，既还原现煎蟹黄堡手感并让「双火煎炉」有明确数值收益，又避免新手被烧焦扣分劝退。
   - **严格前置顺序 + 忌口拦截**：必须「底面包 → 熟肉饼 → 订单要求的中间配料 → 顶面包 → 出餐」。点错顺序、点顾客未点的配料（忌口）或漏料封顶，都会当场拦截并用画布内嵌提示条说明原因，**不消耗订单、不吞熟肉饼**，同时保留「重做」清空餐盘按钮作为兜底。
3. **关卡数量、数值与难度曲线（共 4 关，单调递增）**
   - 第 1 关（新手教学）：3 单 × 15 金币 = 45 金币，仅用生菜，无总时长与顾客耐心惩罚，配实时脉动金框分步引导。通关后赚得的 45 金币恰好够立刻花 30 金币解锁「芝士」，第一关结束即可体验经营成长闭环。
   - 第 2 关（开业热身）：4 单，允许配料增至 2 种（生菜/芝士），限时 95s、顾客耐心 32s、允许流失上限 2 位。
   - 第 3 关（午市高峰）：5 单，允许配料增至 3 种（加入番茄，解锁价 55 金币），限时 105s、耐心 26s；同期可攒钱解锁「双火煎炉」（70 金币）。
   - 第 4 关（蟹黄招牌）：6 单，允许配料增至 4 种（加入秘制酱，解锁价 90 金币），限时 115s、耐心 22s。
   - 每一关订单只从「本关允许 ∩ 玩家已解锁」配料池生成，绝不会出现尚未解锁导致卡死的订单。
4. **云存档（`cloud-progress.js`）用法**
   - 接入 `createCloudProgress(snapshot, restore)`，跨次保存 `bestCoins`、`highestClearedLevel`、`unlockedToppings`、`unlockedEquipment`；采用「最高分取大值 + 已解锁取并集」合并策略，读档失败或损坏时降级内存运行且不覆盖云档。局内提供显式「重开商店」按钮执行全量状态复位。
5. **Feed 首屏展示与交互克制**
   - 首帧直接画好 4/5 层的蟹黄堡（底面包 + 肉饼 + 生菜 + 芝士）+ 螃蟹顾客气泡「老板，来个蟹黄堡！」，一眼认出是做汉堡经营互动内容。
   - 仅支持独立单击：点一次即盖上芝麻顶面包完成 1 个汉堡并奖励 +5 开业金币，且按钮采用半透明暖棕细边样式，弱于底部平台侧「进入详情」主按钮，避免双主按钮权重冲突。
6. **目录布局与 `?scene=detail` 入口**
   - `package.json` 与 `tests/` 放在仓库根目录，使 `douyin/` 保持纯净的抖音小站 H5 工程目录（不把测试代码打进互动内容包），同时在仓库根目录或 `douyin/` 内执行 `npm test` 均可自动命中测试脚本。
   - `main.js` 中 `readDevQueryScene()` 仅在宿主未下发 `state.scene`（即浏览器直开 `state.scene === null`）时生效：`targetScene = state.scene ?? devQueryScene ?? 'feed'`，不带参数时与容器内行为完全一致。

---

## 3. 验收命令与真实输出

### 3.1 `douyin-interact-bridge-cli check`

命令：
```bash
cd douyin && douyin-interact-bridge-cli check . --json > /tmp/chk.json 2>/tmp/chk.err
```

真实结果：
- 退出码：`0`
- `ok`: `true`
- `errors`: `[]`（0 条错误）
- `warnings`: `5` 条（均为随包模板 `layer-cache.js` / `main.js` 基线已有的 `api.escape` ×4 与 `api.ignored` (`dy.vibrateShort`) ×1；业务代码零 `canvas2d.*` / `perf.*` / `h5.*` 告警）
- `language_compatibility.status`: `"passed"`
- `api_compatibility.runtime.status`: `"passed"`（`node-vm` 4 帧 Feed / 3 帧详情通过）
- 产物包体：`zip_bytes = 169241`（约 165 KB，远低于 50 MiB 限额），主包压缩 `160184` B，详情分包 `detail` 压缩 `6899` B。

### 3.2 `npm test`（零外部依赖 `node --test`）

命令：
```bash
npm test
```

真实输出（在仓库根与 `douyin/` 目录均通过，8/8 全绿，耗时 ~37 ms）：
```text
✔ 1. 订单数据结构：每单 required 非空，正面写清要加什么 (0.494875ms)
✔ 2. 步骤顺序与忌口校验：做错必须被拦，且拦截不消耗订单 (0.306333ms)
✔ 3. 出餐结算：金币按订单价值单调增加，重复出餐不能重复加钱 (0.085417ms)
✔ 4. 关卡难度曲线：第 N+1 关单数与配料种类均不弱于第 N 关，且首关为无惩罚教学关 (0.135083ms)
✔ 5. 状态复位：重开一局后金币、煎锅、餐盘、解锁、订单全部回到初始值 (0.466291ms)
✔ 6. 布局断言：所有可点热区 ≥ 88×88 且落在安全区内、互不重叠 (0.665666ms)
✔ 7. 一局可玩通端到端模拟：教学关 → 解锁配料与设备 → 正式关通关不卡死 (0.368208ms)
✔ 8. 静态约束守卫：双场景拆分、零 ctx.clip()、业务代码零外链 (0.543041ms)
ℹ tests 8
ℹ pass 8
ℹ fail 0
```

### 3.3 无头预览自检（`web-preview.sh selftest`：双 DPR 操作往返 + 独立详情冷启动）

> 说明：模拟器和抖音真机的能力尚未完全对齐，预览结果仅供参考，实际效果以真机为准。

1. **双 DPR（1 & 2）Feed 启动 + 单击叠汉堡 + 切详情点击底面包/煎锅 + 往返 Feed 自检**：
   命令：
   ```bash
   bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest \
     /Users/wangyuting/dev/kpd-wt/l1/douyin \
     --actions /tmp/krabby-actions.json \
     --evidence /tmp/krabby-ev-actions
   ```
   真实输出摘要：
   - 退出码：`0`，`ok: true`，`report.errors: []`
   - `selftest.startup: "passed"`，`selftest.round_trip: "passed"`，`selftest.actions: "passed"`
   - DPR 1 三步操作像素变化占比（`region_change_fraction`）：
     - `feed-tap-burger`（单击盖顶面包）：`0.0474`（通过）
     - `detail-tap-bun-bottom`（点底面包上盘）：`0.0750`（通过）
     - `detail-tap-grill`（点煎锅下肉饼）：`0.1917`（通过）
   - DPR 2 三步操作像素变化占比：
     - `feed-tap-burger`：`0.0463`（通过）
     - `detail-tap-bun-bottom`：`0.0737`（通过）
     - `detail-tap-grill`：`0.1804`（通过）
   - Feed 首屏与往返视觉门禁：`non_black_ratio = 1.0`，`luma_mean = 106.0`，`luma_std = 44.6`（无白屏/黑屏）。

2. **独立详情冷启动（`--scene detail`）自检**：
   命令：
   ```bash
   bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest \
     /Users/wangyuting/dev/kpd-wt/l1/douyin \
     --scene detail \
     --evidence /tmp/krabby-ev-detail2
   ```
   真实输出摘要：
   - 退出码：`0`，`ok: true`，`report.errors: []`
   - `selftest.startup: "passed"`
   - 详情首帧视觉门禁：`non_black_ratio = 1.0`，`center_non_black_ratio = 1.0`，`luma_mean = 110.2`，`luma_std = 61.0`；首个可交互帧 `26 ms`。
   - 已人工核查证据截图（Feed 首帧、Feed 单击后、详情冷启动、详情操作后），确认汉堡、顾客、订单卡、教学金框与底部按钮全部清晰可读且避让宿主控件。

### 3.4 零外链校验

命令：
```bash
grep -rn 'https\?://' --include='*.js' --exclude-dir='.douyin-interact-bridge-cli' .
```

真实输出（仅命中 1 行平台 SDK，业务脚本零命中）：
```text
./douyin/douyin-interact-bridge-sdk.js:603:    var endpoint = "https://webcast.amemv.com/webcast/game/ai_game_common/open/archive/";
```

---

## 4. 已知未完成项 / 后续迭代建议

1. **中文字体子集补全（重要，真机上线前必做）**：模板自带的 `douyin/fonts/NotoSansSC-Subset.ttf` 仅包含 448 个常用模板字形，缺少「蟹、黄、堡、餐、厅、生、菜、番、茄、芝、士、肉、饼、煎、锅、金、币、顾、客」等业务字形。macOS/浏览器会回退系统字体正常显示，但安卓真机宿主可能出现方框，需在下一轮从完整 OFL 许可的 `NotoSansSC` 重裁涵盖全部游戏文案的 `.ttf` 子集并替换。
2. **离线音效与轻快 BGM**：当前版本未合入 44.1 kHz MP3 音效（煎肉滋滋声、叠料轻响、出餐金币叮当声）；后续可离线烘焙 MP3 放入资源目录并在首次点击后播放。
3. **视觉动效与顾客表现丰富度**：当前为首版清晰可玩的 2D 平涂表现，后续可补充食材落盘弹性动画、煎锅油烟粒子、通关勋章与更多海底顾客表情。
4. **真机验收未执行**：本轮仅完成 `check` 静态/沙箱校验、`node --test` 与无头浏览器模拟器双 DPR 验收，尚未在 iOS/Android 抖音真机上实测安全区、触控手感、字体渲染与性能。
