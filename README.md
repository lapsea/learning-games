# 混元 4.1 游戏创作案例

三款面向儿童的浏览器小游戏，分别用经营餐厅、重建山谷和探索森林来练习数学、英语和汉字。仓库收录了每款游戏的源码、离线 HTML 和开发素材。

## 下载游玩

[下载完整项目 ZIP](https://github.com/lapsea/hunyuan-4.1-learning-games/archive/refs/heads/main.zip)，解压后用桌面浏览器打开下表中的 HTML 文件。每个离线入口都打包成了一个 HTML 文件，游玩时无需安装依赖或启动本地服务。

| 游戏 | 玩法 | 离线 HTML |
| --- | --- | --- |
| **怪兽餐厅 · 小小厨师** | 接待怪兽客人，动手配料、分蛋糕、拨钟和收银找零。题型范围可由家长配置，难度会随作答情况调整。 | [怪兽餐厅-小小厨师-新版.html](games/monster-chef/monster-chef-v2/怪兽餐厅-小小厨师-新版.html) |
| **Little Valley Builders · 小小山谷建造师** | 听英语单词，选出对应的工具或工程车，再动手完成建造任务。沿着 20 个故事逐步重建山谷。 | [valley-builders.html](games/valley-builders/dist/valley-builders.html) |
| **汉字魔法森林** | 在 3D 森林里听读音、认汉字，用合字配方施展魔法。内置 500 个汉字和 38 条合字配方。 | [汉字魔法森林.html](games/hanzi-magic-forest/output/汉字魔法森林.html) |

在 GitHub 上也可以打开对应的 HTML 文件页面，使用下载按钮保存单个文件，再用浏览器打开。

## 游戏画面

### 怪兽餐厅 · 小小厨师

![新版怪兽餐厅的营业场景](games/monster-chef/monster-chef-v2/shots/v2-final-desktop-restaurant.png)

### Little Valley Builders

![小小山谷建造师的山谷场景](games/valley-builders/src/qa/shots/final-ipad-land-valley.jpg)

### 汉字魔法森林

![汉字魔法森林的冒险首页](games/hanzi-magic-forest/tests/shots/01_welcome_desktop.png)

## 从源码构建

从仓库根目录进入对应游戏目录。怪兽餐厅和汉字魔法森林使用 Node.js 与 npm，山谷建造师使用 Python 3。

| 版本 | 目录 | 命令 |
| --- | --- | --- |
| 怪兽餐厅（新版） | `games/monster-chef/monster-chef-v2` | `npm install --no-save --no-package-lock esbuild`，再运行 `node tools/build.mjs` |
| Little Valley Builders | `games/valley-builders` | `python3 build.py`，产物位于 `dist/` |
| 汉字魔法森林 | `games/hanzi-magic-forest` | `npm ci`，再运行 `node tools/build.js`，产物位于 `output/` |

更多资料见[怪兽餐厅新版说明](games/monster-chef/monster-chef-v2/README.md)、[山谷建造师设计文档](games/valley-builders/docs)和[汉字字表与配方](games/hanzi-magic-forest/data)。部分原有 QA 脚本使用了开发环境的绝对路径，在其他机器运行时需要调整。
