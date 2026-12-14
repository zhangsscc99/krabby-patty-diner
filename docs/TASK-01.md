# TASK-01：蟹黄堡餐厅（抖音小站 CLI）— 从模板到可玩通的一版

工作目录就在本仓库的 worktree 里（`douyin/` 是已有的 CLI 模板产物）。

## 先读这些

1. `~/.agents/skills/douyin-interact-bridge-skill/SKILL.md`，再按需读它的
   `references/canvas2d.md`、`references/container.md`、`references/dy.md`。这是权威规范，规则号会随 CLI 版本变。
2. 本仓库 `docs/SPEC.md`。其中「已定死设定」9 条不许改；设计取舍归你，请在 REPORT 里写理由。

## 本轮目标（只做这一轮的事）

把 `douyin/` 从模板变成**一局能玩通**的蟹黄堡餐厅经营游戏：

- Feed 首屏：一眼看懂是做汉堡的经营游戏，只用独立单击，就绪走 `dy.deferFeedReady()`。
- 详情页玩法主循环：顾客上门 → 显示订单卡（正面写清要加什么）→ 按步骤做汉堡 → 出餐 → 金币增加 →
  下一位顾客；金币可解锁新的配料或设备。
- 只做汉堡，不做其它菜。
- 首关是教学关（分步高亮引导、无失败惩罚）；正式关才收紧难度。
- 触摸优先：单指点击完成全部操作；热区 ≥88×88 落在安全区内。
- 浏览器 dev-only 入口：`?scene=detail` 直达详情玩法，不带参数时行为与容器内一致。

## 技术约束

- 两个场景文件必须分开（`scenes/feed.js` / `scenes/detail.js`），共用规则抽到共享模块。
- 坐标走 `pointer-coordinates.js`，绘制与命中同一套坐标。
- 不用 `ctx.clip()`；不用外链资源；禁止玩家文本录入。
- 加 `package.json` 与 `npm test`（`node --test`，零外部依赖）。
- 用 `douyin-interact-bridge-cli` 自带能力自检（`check`、`preview`），别自己造一套校验。

## 验收（你自己跑，结果写进 REPORT）

1. `douyin-interact-bridge-cli check . --json > /tmp/chk.json 2>/tmp/chk.err` → `ok:true`、`errors` 空。
2. `npm test` 全绿，且覆盖 SPEC §4.2 列的六类断言（订单 required 非空、顺序拦截、结算单调且不重复加钱、
   难度单调、状态复位、热区 ≥88 且互不重叠）。
3. `preview` 无白屏；`--scene detail` 能进玩法。
4. `grep -rn 'https\?://' --include='*.js' .` 只命中平台 SDK。
5. 写 `docs/REPORT-L1.md`：做了什么、每个设计取舍的理由、验收命令与真实输出（贴数字/贴行数）、
   已知未完成项。

## 红线

- 不要动 `docs/SPEC.md` 的「已定死设定」；要改先写进 REPORT 说明理由。
- 不要投稿/发布（不许 `publish`）。
- 不安装全局依赖、不改 `~/.agents/skills/` 下的随包规范。
- git：自己 `git add`/`commit`（仓库已配置属主身份 Yuting Wang <yw4554@nyu.edu>），
  提交到当前分支即可；**不要 push、不要动 main、不要 rebase**，合并由调度方做。
