# 石穹迷境 · Stone Vault Labyrinth

[中文](#中文说明) | [English](#english)

---

<a id="中文说明"></a>

## 中文说明

**《石穹迷境》** 是一款基于 Three.js 与 React 打造的第一人称 3D 立体迷宫密室逃脱游戏。你置身于一座古石砌成的露天迷宫之中——头顶是暮色苍穹与石拱回廊，脚下是风化的古石方砖，四周是高耸的石墙通道。迷宫的每一处死胡同都藏着木箱、陶罐、书案、古井、火盆、线索羊皮卷与机关宝箱，唯有细心探索、解开机关并集齐三枚封印圣物，才能推开石穹大门走出迷宫。

### 核心特色

- **全立体第一人称空间**：露天暮色苍穹、古石方砖地面、带压顶与石拱的厚重石墙，以及随距离衰减的火盆暖光与浮尘光束。
- **装满物品的死胡同密室**：每局迷宫均生成多处主题死胡同（日轮祭坛、观星书斋、藏宝秘室、工匠遗角、药剂旧阁、枯井幽庭及杂物死角），摆放大量可近距离观察与交互的 3D 物件。
- **环环相扣的逃脱谜题**：
  - 搜寻 **日轮铜钥**、**月纹银钥**、**星辰晶石** 三枚封印圣物；
  - 在观星书斋找到记录三位密码的 **密室羊皮卷**，前往藏宝秘室拨动 **铁箍密码宝箱** 的三枚数字石轮取出月纹银钥；
  - 可收集 **星象铜罗盘**（在地图中标记未探明死胡同与出口方位）、**古铜提灯**（提升随身照明范围）与多件隐藏奇物；
  - 将三印归位至 **石穹封印大门**，推开双扇重门步入日光庭院即可通关。
- **探索石图与线索笔记**：左下角迷雾小地图随脚步自动绘制走过的回廊与死胡同，线索笔记随时记录已发现的文字提示与密码。
- **双难度与随机种子**：支持 **标准迷宫（7×7）** 与 **深层迷宫（9×9）**，通关后可一键生成全新迷宫结构与全新宝箱密码。
- **零外部资源依赖**：所有石墙/木纹 PBR 贴图、3D 复合道具模型与脚步/机关/开门音效均由代码程序化生成（Canvas2D + Three.js + Web Audio API），并兼容桌面端与移动端触控。

### 操作说明

| 按键 / 操作 | 功能 |
| :--- | :--- |
| `W` `A` `S` `D` 或 `↑` `↓` | 前后左右移动 |
| `Shift` | 加快移动速度 |
| `←` `→` / `Q` 或 **鼠标左键拖动** | 环顾四周（支持点击右上角「锁定视角」启用指针锁定） |
| `E` / `F` 或 **左键点击目标** | 调查物品、拾取圣物、翻看线索、解锁宝箱/大门 |
| `B` | 打开 / 关闭线索笔记 |
| `M` | 静音 / 取消静音 |
| `P` 或 `Esc` | 暂停 / 恢复游戏（或关闭当前弹窗） |
| 移动端屏幕按键 | 底部虚拟方向键与调查按钮 |

### 本地运行与测试

确保本机已安装 Node.js（建议 v20+）：

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器（默认监听 http://localhost:3000）
npm run dev

# 3. 运行核心迷宫生成、碰撞物理与解谜逻辑单元测试
npx tsx --test src/game/maze.test.ts

# 4. 类型检查
npm run lint

# 5. 构建生产版本
npm run build
```

> 提示：在 URL 后附加 `?autostart=1` 可跳过标题界面直接进入探索。

### 项目结构

```text
├── index.html                  # 页面入口与字体配置
├── src/
│   ├── App.tsx                 # 游戏状态机、WebGL 容器挂载与全局交互调度
│   ├── index.css               # 全局样式与石质/青铜 HUD 主题
│   ├── components/
│   │   ├── TitleScreen.tsx     # 实时 3D 巡航标题界面与难度选择
│   │   ├── GameHud.tsx         # 圣物插槽、计时器、准星交互提示与移动端触控
│   │   ├── Minimap.tsx         # 迷雾探索小地图与方位罗盘
│   │   ├── GameModals.tsx      # 三位石轮密码锁、线索笔记、暂停与通关结算弹窗
│   │   └── GameIcons.tsx       # 定制 SVG 迷宫徽章与圣物图标
│   └── game/
│       ├── types.ts            # 迷宫、道具、线索与游戏状态类型定义
│       ├── mazeGenerator.ts    # 可复现随机迷宫生成、死胡同布局与连通性计算
│       ├── physics.ts          # 圆形-墙体防穿模滑动碰撞、视野探索与交互判定
│       ├── rules.ts            # 物品交互、密码验证、圣物进度与胜利结算纯逻辑
│       ├── textures.ts         # 程序化 PBR 纹理（石墙、方砖、木纹、接触阴影）
│       ├── props.ts            # 多部件 3D 道具、宝箱与双开封印大门构建
│       ├── audio.ts            # Web Audio 程序化音效合成器
│       ├── MazeEngine.ts       # Three.js 场景渲染、天空穹顶、粒子池与第一人称控制
│       └── maze.test.ts        # 核心逻辑单元测试（node:test）
```

### 技术栈

- **前端框架**：React 19 + TypeScript + Vite
- **3D 渲染**：Three.js（PBR 材质、`RoomEnvironment` 环境反射、`InstancedMesh` 批处理）
- **样式与图标**：Tailwind CSS v4 + Lucide React + 自定义内联 SVG
- **音频系统**：原生 Web Audio API 程序化合成

---

<a id="english"></a>

## English

**Stone Vault Labyrinth** is a first-person 3D escape-room maze game built with Three.js and React. Trapped inside an open-air ancient stone labyrinth—with a golden-dusk sky and stone arches overhead, weathered flagstones underfoot, and towering masonry walls around you—you must explore richly cluttered dead-end alcoves, uncover hidden clues and curios, solve the cipher chest, and collect all three seal relics to unlock the exit gate and escape.

### Key Features

- **True 3D First-Person Labyrinth**: Open twilight sky dome above, cobblestone paving below, carved limestone walls with coping caps and grounded stone arches on left and right, plus flickering braziers and floating sunbeam dust particles.
- **Clutter-Filled Dead-End Alcoves**: Every generated maze features themed dead ends (Sun Altar, Scholar's Study, Vault Chamber, Artisan's Corner, Apothecary Nook, Old Stone Well, and stash alcoves) packed with multi-part 3D props such as crates, barrels, amphorae, desks, potion shelves, and braziers.
- **Escape-Room Puzzle Loop**:
  - Collect three seal relics: **Sun Bronze Key**, **Moon Silver Key**, and **Star Crystal**;
  - Find the **Cipher Scroll** in the Scholar's Study to reveal the 3-digit code, then dial the **Iron-Bound Cipher Chest** in the Vault dead end to retrieve the Moon Silver Key;
  - Discover optional upgrades and collectibles including the **Astral Compass** (reveals dead-end and exit markers on the minimap), **Brass Lantern** (expands carry-light radius), and hidden curios;
  - Insert all three relics at the **Monumental Exit Seal Gate** to swing open the twin bronze-studded doors and walk into the sunlit escape terrace.
- **Fog-of-War Minimap & Clue Notebook**: Your explorer map automatically charts visited corridors and dead ends, while the clue notebook tracks all discovered notes and cipher codes.
- **Multiple Maze Sizes & Replayability**: Switch between **Standard (7×7)** and **Deep (9×9)** layouts, or generate a brand-new seeded maze and cipher combination on every run.
- **Zero External Asset Dependencies**: All PBR textures, composite 3D props, and Web Audio sound effects are procedurally generated in code, with full desktop keyboard/mouse support and mobile touch controls.

### Controls

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` or `↑` `↓` | Move forward / backward / strafe |
| `Shift` | Sprint |
| `←` `→` / `Q` or **Left-Click Drag** | Look around (or click **Lock View** for Pointer Lock) |
| `E` / `F` or **Left-Click Target** | Inspect object, pick up item, open cipher chest, or unlock gate |
| `B` | Toggle Clue Notebook |
| `M` | Toggle Mute |
| `P` or `Esc` | Pause / Resume game (or close active modal) |
| On-Screen Touch Pad | Virtual movement, turn, and interact buttons on narrow viewports |

### Getting Started & Testing

Requires Node.js (v20+ recommended):

```bash
# 1. Install dependencies
npm install

# 2. Start the development server (default: http://localhost:3000)
npm run dev

# 3. Run unit tests for maze generation, collision physics, and puzzle rules
npx tsx --test src/game/maze.test.ts

# 4. Run TypeScript type checking
npm run lint

# 5. Build for production
npm run build
```

> Tip: Append `?autostart=1` to the URL to skip the title screen and launch directly into gameplay.

### Project Structure

```text
├── index.html                  # HTML entry point and typography setup
├── src/
│   ├── App.tsx                 # Game state machine, isolated WebGL host, and global input
│   ├── index.css               # Global styles and stone/bronze HUD theme
│   ├── components/
│   │   ├── TitleScreen.tsx     # Live 3D flyover title overlay and difficulty switcher
│   │   ├── GameHud.tsx         # Relic sockets, timer, crosshair prompt, and touch controls
│   │   ├── Minimap.tsx         # Fog-of-war SVG explorer minimap and compass heading
│   │   ├── GameModals.tsx      # 3-dial cipher lock, clue log, pause, and victory modals
│   │   └── GameIcons.tsx       # Custom inline SVG crest emblem and relic socket icons
│   └── game/
│       ├── types.ts            # Shared TypeScript interfaces for maze and game state
│       ├── mazeGenerator.ts    # Deterministic seeded maze generator and BFS verification
│       ├── physics.ts          # Circle-AABB sliding collision, fog-of-war, and targeting
│       ├── rules.ts            # Pure puzzle state machine, cipher validation, and scoring
│       ├── textures.ts         # Procedural Canvas2D PBR textures and material library
│       ├── props.ts            # Composite multi-part 3D props, chest, and exit gate
│       ├── audio.ts            # Procedural Web Audio API sound synthesizer
│       ├── MazeEngine.ts       # Three.js renderer, twilight sky dome, particles, FPS rig
│       └── maze.test.ts        # Node built-in unit tests (node:test)
```

### Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **3D Engine**: Three.js (PBR materials, `RoomEnvironment` IBL, `InstancedMesh` batching)
- **Styling & Icons**: Tailwind CSS v4, Lucide React, custom inline SVG
- **Audio**: Procedural Web Audio API
