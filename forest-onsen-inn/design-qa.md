# 森林温泉旅馆 · 纸质绘本界面验收

## 基准和范围

- [选定的第一张设计图](/Users/harvey/.codex/generated_images/01a2ac75-13fe-7273-8d1e-0beb1c65095c/exec-a5466ccf-e1fb-42f2-8551-b3ddc89052a5.png) 为 1221 × 1288 PNG。去除左右留白后，游戏区域为 864 × 1288，无设备像素倍率信息。
- [手机实机](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-final.jpg) 为 360 × 640 CSS 像素，[较大视口](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-large.jpg) 为 504 × 896 CSS 像素，均为 1 倍截图。浏览器使用独立的 localhost 测试存档。两侧均为午后、水豚、两件订单、空托盘、未显示字幕。金币余额随存档变化。
- [全屏对照](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/compare-final.png) 按相同宽度 432 等比缩放，左侧补白保持原始比例。游戏保留 9:16 和原有 3D 构图，概念图较宽。比较各区域相对位置，不把竖向高度差当作遮挡。
- [局部对照](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-detail.png) 按 504 宽分别对齐上下边缘，检查纸签、手写文字、波形、提示灯笼和托盘插画。

## 发现与复验

1. P2 · [首轮截图](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/compare-initial.png) 的“再听”笔画偏细，字幕与分级提示模式也会隐藏唯一的重听图标。加重动态文字，在扩展气泡右侧保留喇叭标志，整张气泡可点。[字幕与提示共存](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-hints.jpg) 时正文、物品名与按钮均可见。修复临时字幕出现后要点两次才能关闭的问题，实测单击关闭。
2. P2 · [首次返回庭院](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-garden.jpg) 后出现旧方形控件和双圈日夜开关。换成反向纸签，去除外圈。[复验截图](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-resume.jpg) 中备餐台纸签、余额和四个工具可见，返回后仍保留原订单。
3. 最终对照中，暖白底、橄榄色胶带、可可棕文字和金黄色主操作与参考一致。名字采用动态圆体，按钮使用独立透明纸片。灯笼和递送并排，八件物品可见。P3 · 手绘插图有少量笔触差异，实际 3D 物件保留游戏材质。

## 交互与局限

在内置浏览器检查刷新启动、昼夜切换、庭院往返、重听点击、静音字幕、三级提示、贴纸册开合。实测两单，包含[备齐提示](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-packed.jpg)、[贴纸](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-reward.jpg)、[泡汤](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-next.jpg)和[下一只动物](/Users/harvey/.codex/visualizations/2026/12/25/01a2ac75-13fe-7273-8d1e-0beb1c65095c/ui-review/paper-bear.jpg)。未见控制台错误。原预览页面也已刷新到水豚订单。

本次未实听设备语音，浏览器首次自动播放可能触发字幕回退。未验证所有四件订单组合、所有实体设备和辅助技术。

final result: passed
