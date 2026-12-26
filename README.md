# Learning Games

这三款面向儿童的浏览器小游戏是 Hy4.1 flash 的游戏创作案例，分别用经营餐厅、重建山谷和探索森林来练习数学、英语和汉字。仓库收录了每款游戏的源码、离线 HTML 和开发素材。

## 下载游玩

[下载完整项目 ZIP](https://github.com/lapsea/learning-games/archive/refs/heads/main.zip)，解压后用桌面浏览器打开下表中的 HTML 文件。每个离线入口都打包成了一个 HTML 文件，游玩时无需安装依赖或启动本地服务。

| 游戏 | 玩法 | 离线 HTML |
| --- | --- | --- |
| **怪兽餐厅 · 小小厨师** | 接待怪兽客人，动手配料、分蛋糕、拨钟和收银找零。题型范围可由家长配置，难度会随作答情况调整。 | [怪兽餐厅-小小厨师-新版.html](monster-chef/怪兽餐厅-小小厨师-新版.html) |
| **Little Valley Builders · 小小山谷建造师** | 听英语单词，选出对应的工具或工程车，再动手完成建造任务。沿着 20 个故事逐步重建山谷。 | [valley-builders.html](valley-builders/dist/valley-builders.html) |
| **汉字魔法森林** | 在 3D 森林里听读音、认汉字，用合字配方施展魔法。内置 500 个汉字和 38 条合字配方。 | [汉字魔法森林.html](hanzi-magic-forest/output/汉字魔法森林.html) |

在 GitHub 上也可以打开对应的 HTML 文件页面，使用下载按钮保存单个文件，再用浏览器打开。

## 游戏画面

### 怪兽餐厅 · 小小厨师

![新版怪兽餐厅的营业场景](monster-chef/shots/v2-final-desktop-restaurant.png)

### Little Valley Builders

![小小山谷建造师的山谷场景](valley-builders/src/qa/shots/final-ipad-land-valley.jpg)

### 汉字魔法森林

![汉字魔法森林游玩画面，玩家听读音后选择对应汉字](hanzi-magic-forest/tests/shots/r3_desktop_1280.png)

## 从源码构建

从仓库根目录进入对应游戏目录。怪兽餐厅和汉字魔法森林使用 Node.js 与 npm，山谷建造师使用 Python 3。

| 版本 | 目录 | 命令 |
| --- | --- | --- |
| 怪兽餐厅（新版） | `monster-chef` | `npm install --no-save --no-package-lock esbuild`，再运行 `node tools/build.mjs` |
| Little Valley Builders | `valley-builders` | `python3 build.py`，产物位于 `dist/` |
| 汉字魔法森林 | `hanzi-magic-forest` | `npm ci`，再运行 `node tools/build.js`，产物位于 `output/` |

更多资料见[怪兽餐厅新版说明](monster-chef/README.md)、[山谷建造师设计文档](valley-builders/docs)和[汉字字表与配方](hanzi-magic-forest/data)。部分原有 QA 脚本使用了开发环境的绝对路径，在其他机器运行时需要调整。
