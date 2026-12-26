# 《怪兽餐厅 · 小小厨师》新版架构与接口契约

> 本文描述怪兽餐厅新版的实现。
> 技术栈：原生 ES Modules + 原创 SVG/DOM 2.5D 渲染 + WebAudio + speechSynthesis；esbuild 打包为单个离线 HTML。
> 不使用 Three.js / 等距相机 / 外部资源 / CDN。

## 模块清单与冻结契约

### `src/art.js`（纯函数 SVG 资产库）
```js
export const PALETTE = { cream, paper, cocoa, coral, mint, sun, lavender, sky, wood, woodDark, ... };
export const MONSTERS = { [id]: { id, name, color, accent, horns, eyes, trait } };
export const FOODS = { [id]: { id, name, color, shape, viewBox } };
export const FURNITURE = { [id]: { id, name, price, category, desc, viewBox } };

export function monsterSvg(id, mood = 'happy', opts = {}) -> string   // viewBox 0 0 240 280
export function foodSvg(id, opts = {}) -> string                      // viewBox 0 0 120 120
export function iconSvg(id, opts = {}) -> string                      // viewBox 0 0 64 64
export function coinSvg(denom, opts = {}) -> string                   // viewBox 0 0 96 96
export function furnitureSvg(id, opts = {}) -> string                 // viewBox 按 FURNITURE[id].viewBox
export function scenePanoramaSvg(state = {}) -> string                // viewBox 0 0 2400 900，正面平视横向全景
export function backdropSvg(kind = 'plate', opts = {}) -> string      // viewBox 0 0 1280 720，操作台背景
export function plateSvg(opts = {}) -> string                         // viewBox 0 0 220 100，正面椭圆盘
export function clockFaceSvg(opts = {}) -> string                     // viewBox 0 0 320 320
export function cakeSvg(opts = {}) -> string                          // viewBox 0 0 360 240
```
所有 SVG 字符串必须自带 `xmlns` 与 `viewBox`，渐变/滤镜 ID 唯一（内部递增计数器前缀），不依赖外部资源，不使用 Emoji 充当游戏素材。

### `src/math.js`（八类数学引擎 + 自适应难度）
```js
export const CATEGORIES = ['addsub','muldiv','mixed','fraction','money','time','compare','shape'];
export const CATEGORY_META = { [id]: { name, short, workspace, voiceHint } };
export const DEFAULT_PARENT = {
  grade: 2,
  enabled: Object.fromEntries(CATEGORIES.map(c => [c, true])),
  maxNumber: 100, carryBorrow: true,
  multMax: 9, divideMax: 9,
  denominators: [2, 3, 4],
  moneyUnit: 'yuan', clockStep: 5,
};

export function makeQuestion(category, parent, level = 1, rng = Math.random) -> Question;
export function validate(question, answer) -> { correct: boolean, feedback: string, expected: any };
export function pickCategory(parent, tracker, rng = Math.random) -> string;
export function createTracker(initial = null) -> Tracker;
export function sampleQuestions(parent, count = 3, rng = Math.random) -> Question[];
export function sanitizeParent(input) -> ParentSettings; // 至少保留一种有效题型，数值合法化
```
`Question` 统一结构：
```js
{
  id, category, expression, voice, dish, workspace, answerType, difficulty,
  answer, data,
}
```
- `answerType`: `'number' | 'choice' | 'coins' | 'clock' | 'slice' | 'puzzle' | 'share' | 'compare'`
- `workspace`: `'ingredients' | 'plates' | 'bake' | 'cake' | 'register' | 'oven' | 'share' | 'puzzle'`
- `validate()` 必须支持等价答案（如找零 5+2 与 5+1+1、图形等价摆法）；保证除数非零、整除题无余数、金额按整数分计算、分数等分合法、时间合法。
- `Tracker` 按类别独立记录最近 5 次（首次作答正确、是否用提示、有效用时 ms），样本不足维持预设；≥4 次独立答对且用时稳定 → 难度 +1（不超过 5）；连续 2 次需要帮助 → 难度 -1（不低于 1）；仅慢不降级。提供 `snapshot()` / `restore(data)`。

### `src/orders.js`（题目 → 餐厅订单）
```js
export function buildOrder(question, ctx) -> Order;
// Order: { id, question, guestId, guestName, dish, title, expression,
//          voice, workspace, reward:10, eventTag?, branchId }
```
主题和角色不绑定知识点；家长关闭乘除法时，生日宴等主题活动改为加减/比较类题目。

### `src/restaurant.js`（横向滑动正面餐厅）
```js
export function createRestaurant(container, callbacks) -> {
  render(state), setPan(ratio), destroy(), getGuestPoint(guestId)
};
// callbacks: { onGuest(guestId), onAction(name), onDecor(id) }
```
`state`: `{ day, coins, branchId, branches, guests:[{id, orderId, state}], staff:[...], decor:[...], equipment:[...], theme, pan }`
渲染正面平视横向全景，支持拖拽/箭头/边缘滚动；只把「来客」和底部功能按钮做成可点对象。

### `src/workbench.js`（正面操作近景 + 八类交互）
```js
export function createWorkbench(container, callbacks) -> {
  mount(order, progress), update(progress), playSuccess(), gentleHint(text), destroy(), getProgress()
};
// callbacks: { onSubmit(answer), onUndo(), onHint(), onExit(), onReplayVoice(), onAction(name) }
```
`progress`: `{ placed, answerInput, selection, mistakes, hints, history }`
实现全部输入：点击/拖拽摆盘、十颗盒合并、切分蛋糕、钱币找零、拨钟、比较符号、拼图/规律续排、大数字键盘。点选后点目标与拖拽双通道；≥72px 触控。

### `src/ui.js`（HUD / 弹层 / 商店 / 家长设置）
```js
export function createUI(root, callbacks) -> {
  showHome(state), showRestaurant(state), showWorkbench(state),
  showDaySummary(state), showShop(state), showDecor(state),
  showParent(settings), showPause(state), showBranchSelect(state),
  showEventIntro(event), showEventFinale(event),
  toast(text, kind), hideToast(), setSound(sfx, voice), hideAll()
};
// callbacks: { onStart, onContinue, onOpenShop, onOpenDecor, onOpenParent, onPause,
//              onResume, onBuy, onPlace, onStore, onUpgrade, onHire, onAssign,
//              onSaveParent, onSelectBranch, onOpenBranch, onNextDay, onToggleSfx, onToggleVoice }
```
所有弹层保持儿童友好：大按钮、少量功能词、无密集表格。

### `src/save.js`（版本化本地存档）
```js
export const SAVE_KEY = 'monsterChefV2Save';
export function loadSave() -> SaveData;
export function writeSave(data) -> boolean;  // false 表示内存回退
export function storageAvailable() -> boolean;
export function defaultSave() -> SaveData;
```
旧版键 `monsterChefSaveV1` 不读写，新旧存档分离。

### `src/audio.js`（复用旧版）
```js
export function createAudio(initialEnabled) -> { unlock(), play(name), setEnabled(bool), isEnabled(), speak(text), setVoiceEnabled(bool) };
```
音效与语音分开开关；`play`: `tap|pop|correct|wrong|unlock|win|cook|celebrate|step|coin|slice|tick`。

### `src/game.js`（主状态机）
```js
export function createGame({ root }) -> { getState(), dispose() };
window.__MCGAME__ = { getState, gotoDay, startOrder, submitAnswer, setParent,
  buy, placeDecor, upgrade, hire, assign, openBranch, resetSave, orders, math };
```

## 状态机
`home → restaurant ⇄ workbench → (orderResult) → restaurant → daySummary → (shop/decor/nextDay) → restaurant`
随时 `pause / parent / branchSelect`；未完成订单与摆放位置在返回与刷新后恢复。

## 经营参数（plan.md 首轮建议）
- 每游戏日 5 单；每单 10 金币；首件装饰 30 金币；无破产惩罚。
- 每 3 个游戏日主题活动（生日宴 / 美食节 / 怪兽派对），替换当天最后 3 单；完成庆典后开放新分店。
- 装饰可试摆、购买、移动或收回仓库，重复摆放不再收费。
- 员工不代算数学题，只做迎宾、送盘与操作演示。

## 八类题目统一数据载荷（冻结，math.js 产出 / workbench.js 消费）

| category | workspace | answerType | expression 示例 | data 必填字段 |
|---|---|---|---|---|
| addsub | ingredients | number | `36 + 27 = ?` | `{op:'+'\|'-', a, b, answer, dish}`（十颗盒与散装莓果按 a、b 展示） |
| muldiv | plates | number | `3 × 4 = ?` / `12 ÷ 3 = ?` | `{op:'×'\|'÷', groups, perGroup, total, answer, dish}` |
| mixed | bake | number | `2 × 3 + 4 = ?` / `3 + ? = 8` | `{kind:'expr'\|'blank', a,b,c, answer, blankPos?, dish}` |
| fraction | cake | slice | `取 1 / 4` | `{denominator:2\|3\|4, numerator, answer:{parts,selected}, dish:'cake'}` |
| money | register | coins | `20 元 − 13 元 = ?` | `{paidCents, costCents, changeCents, coinOptions:[1,2,5,10], dish}` |
| time | oven | clock | `3:10 + 15 分 = ?` | `{startHour,startMin,deltaMin,targetHour,targetMin,step,dish}` |
| compare | share | compare \| share | `8 □ 6` / `分给 3 位客人` | compare:`{kind:'compare',left,right,answer:'<'\|'>'\|'='}`；share:`{kind:'share',total,groups,answer:{counts:[...]}}` |
| shape | puzzle | puzzle | `补齐花纹` / `拼成正方形` | pattern:`{kind:'pattern',sequence,options,answer}`；compose:`{kind:'compose',target:'square',pieces,answer}` |

所有金额单位为**整数分**（1 元 = 100 分）；时间用 24 小时制整数 hour/minute；`validate(question, answer)` 对等价答案返回 `correct:true`。

## 视觉与 DOM 类名分工
- `src/theme.css`：全局颜色/字体/圆角/阴影变量（共享，已冻结）。
- `src/style.css`：餐厅全景、操作台、游戏内交互样式（由 restaurant/workbench 模块负责）。
- `src/ui.css`：HUD、弹层、商店、装修、家长设置、结算样式（由 ui.js 负责）。
- 主入口按序引入：`theme.css` → `style.css` → `ui.css`。
