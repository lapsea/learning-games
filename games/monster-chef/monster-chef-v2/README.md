# 怪兽餐厅 · 小小厨师（新版）

面向 5–8 岁儿童的正面平视 2.5D 数学经营游戏。单文件离线 HTML，双击即可在电脑或 iPad 上游玩，无需网络、无需安装、无外部资源。

游戏设计见[怪兽餐厅设计方案](../plan.md)。

---

## 一、运行说明

### 直接游玩（推荐）
1. 打开 `怪兽餐厅-小小厨师-新版.html`（约 180 KB，Chrome / Safari / Edge 均可）。
2. iPad 上可用「文件」App 打开该 HTML，或将其放入「我的 iPhone/iPad」后离线打开。
3. 首次进入点「开店营业」；家长设置需**长按首页齿轮 1 秒**进入，避免儿童误触。

### 从源码重建离线包
```bash
npm install --no-save --no-package-lock esbuild
node tools/build.mjs
```
构建脚本内联 `src/theme.css`、`src/style.css`、`src/ui.css`，并用 esbuild 将 ES Modules 打成一个 IIFE 写入 `怪兽餐厅-小小厨师-新版.html`。

### 自动化测试
```bash
node tools/full-test.mjs       # 八类题型真实 UI 操作 + 经营闭环（22 项）
node tools/iteration-test.mjs  # 专项回归：拼图一致性、家长重检、经营生效等（10 项）
node tools/final-check.mjs     # 离线零外链、断网实操、减法实物操作、静音、刷新恢复、横竖屏（8 项）
```
测试依赖本机 Playwright 与 Chrome；所有测试直接打开 `file://` 离线 HTML，模拟真实点击与触控。

---

## 二、源码结构

| 文件 | 职责 |
| --- | --- |
| `src/art.js` | 原创 SVG 美术资产库：10 只怪兽、15 种食材、6 种菜品、12 件家具/装饰、3 位员工、3 件厨具、钱币与金币、功能图标、横向餐厅全景、操作台背景、正面餐盘、钟面、正面分层蛋糕 |
| `src/math.js` | 八类数学引擎、家长范围断言 `questionWithinParent()`、等价答案校验、混合抽题、按题型独立自适应难度 |
| `src/orders.js` | 题目转化为餐厅订单、每日 5 位客人队列、每 3 日主题活动 |
| `src/restaurant.js` | 正面平视横向餐厅、左右滑动、点单气泡与客人队列 |
| `src/workbench.js` | 正面操作近景与八类动手交互（配料合并、摆盘、点数、切蛋糕、拨钟、收银找零、均分、规律/拼图），支持拖拽与「点源→点目标」双通道、撤销、提示 |
| `src/ui.js` | 首页、HUD、商店货架、装修、家长中心、结算、暂停、活动、分店弹层 |
| `src/game.js` | 主状态机：营业日、金币、厨具/菜谱/员工成长、分店独立进度 `branchProgress`、存档与恢复 |
| `src/audio.js` | WebAudio 合成音效与中文 `speechSynthesis` 语音引导，可分别开关 |
| `src/save.js` | 本地存档 `monsterChefV2Save`，与旧版 `monsterChefSaveV1` 完全分离，含内存回退 |
| `src/theme.css` / `src/style.css` / `src/ui.css` | 色板主题、场景与操作台、HUD 与弹层；均为 2.5D 正面平视布局 |
| `docs/ART_BIBLE.md` | 美术圣经：Soft Storybook 2.5D 风格、色板、角色设定、三大核心场景与触控规范 |
| `docs/ARCHITECTURE.md` | 模块接口、状态机、八类题目数据载荷、CSS 分工 |
| `docs/TEST_REPORT.md` | 完整测试报告与已知边界 |
| `tools/build.mjs` | 单文件离线打包 |
| `tools/*.mjs` | 冒烟、全量、专项回归与最终验收测试 |
| `shots/` | 47 张实际游戏运行截图 |

---

## 三、游戏机制与数学设计

- **八类知识混合出题**：加减、乘除、混合填空、分数、钱币、时间、比较与均分、图形规律与拼合，第一天即在家长允许范围内混合出现，不按章节解锁。
- **数学融入经营**：算式对应真实食材盒与食物、蛋糕等分、收银找零钱币、拨钟营业时间、均分到各餐盘、花纹续排与 2×2 拼盘；不是套着餐厅背景的答题页。
- **家长决定范围，游戏决定节奏**：家长设置年级参考、允许题型、加减上限与进退位、乘除上限、分数分母、钱币单位、钟表刻度；保存或变更时即时重检当前题与当日待接订单。
- **自适应难度**：每类知识独立记录最近 5 次首次作答、提示使用与有效用时；连续独立答对且稳定升一档，连续 2 次需要帮助降一档，仅慢不降级。
- **经营与成长**：每游戏日 5 单、基础每单 10 金币；厨具升级与员工上岗真实提高每单收益，菜谱解锁真实扩展订单池；自由装修即时反映在餐厅全景；每 3 个游戏日主题活动替换最后 3 单并更换主题墙与挂饰；庆典后开放分店，每家分店保存独立营业进度与专属主题。
- **无破产惩罚**：答错温和反馈、允许自行纠正、不扣金币；提示与错误反馈均配中文语音朗读，不泄露答案。
- **本地存档**：自动保存金币、营业日、订单进度、装修、成长、家长设置、音效/语音开关与分店进度；刷新或重开自动恢复，暂停可继续。

### 交互与无障碍
- 主要触控目标 ≥72×72 CSS px；数字键盘、等分按钮、钟面拨动、餐盘与钱币均支持点击与拖拽双通道。
- 竖屏键盘自动下移并改为两行 6 列，横屏键盘置于右侧，保证操作物与底栏不重叠。
- 全部角色、食物、餐具、家具均为原创矢量素材，无 Emoji 充当游戏素材，无大段中文说明。

---

## 四、截图清单（`shots/`）

- `v2-01-home.png` ~ `v2-10-*-keypad.png`：首页、餐厅、客人队列、操作台、商店、装修、暂停、家长设置、iPad 横竖屏。
- `v2-cat-<类别>-L<难度>.png` × 16：八类知识 × 两档难度的实际作答截图。
- `v2-r2-restaurant.png`、`v2-r2-shop-shelf.png`、`v2-r2-cake-whole.png`、`v2-r2-cake-cut.png`、`v2-r2-birthday.png`、`v2-r2-branch-dessert.png`：迭代后的正面餐厅、三件大货架商店、正面整块/等分蛋糕、生日宴与甜品屋分店。
- `v2-r2-ipad-*-workbench.png`、`v2-r2-ipad-*-cake.png`：迭代后的 iPad 横竖屏操作台与蛋糕截图。
- `v2-final-*-restaurant/workbench/cake.png`、`v2-final-subtract-takeaway.png`、`v2-final-subtract-borrow.png`：桌面与 iPad 横竖屏最终布局验收，以及减法「拿走」与退位拆盒的实物操作截图。

---

## 五、交付与兼容边界

- 单文件离线 HTML，无任何 `http(s)` 外链、CDN、`fetch` 或 `XMLHttpRequest`；仅包含 SVG/XHTML 命名空间标识字符串。
- 不使用 `CanvasRenderingContext2D.roundRect`，兼容 iPad Safari 15–16；`inset` 均附 `top/left/right/bottom` 回退。
- 语音朗读依赖浏览器 `speechSynthesis`，若系统无中文语音包则静默降级，不影响任何玩法；音效与语音可独立开关。
- 存档写入使用 `localStorage`，受限环境自动回退为内存存档，当前会话仍可完整游玩。
