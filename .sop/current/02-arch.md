# S2: System Architecture & Contracts — 手机网页版俄罗斯方块 v1.0（暗夜霓虹风）

## 架构总览

单页静态应用（SPA，无路由、无后端、无运行时框架），构建产物为 `dist/` 下的纯静态文件，部署于 GitHub Pages 任意子路径。

```
index.html
  └─ src/main.ts (bootstrap)
       ├─ src/ui/app.ts          控制器：游戏循环 / 输入编排 / 弹窗 / HUD / 持久化 / 音效
       │    ├─ src/ui/renderer.ts  Canvas 2D 渲染（暗夜霓虹风、网格、Ghost、Next 预览）
       │    ├─ src/input/gestures.ts  棋盘手势状态机（纯逻辑，可单测）
       │    ├─ src/input/holdRepeat.ts 按钮/键盘 DAS-ARR 长按连发（纯逻辑，可单测）
       │    ├─ src/input/keyboard.ts  桌面键盘映射（方向键 / 空格 / P）
       │    ├─ src/input/visibility.ts 页面切后台自动暂停（可注入 visibility 源）
       │    ├─ src/audio/sfx.ts       Web Audio 纯代码合成音效（可注入 AudioContext 工厂）
       │    └─ src/storage/preferences.ts localStorage 读写（可注入 Storage）
       └─ src/engine/*            纯 TypeScript 游戏引擎（零 DOM / 零浏览器 API 依赖）
            ├─ types.ts            状态与实体类型
            ├─ constants.ts        棋盘尺寸、形状矩阵、SRS 踢墙表、计分表、速度曲线
            ├─ random.ts           7-Bag 发牌器（可注入 RNG，便于确定性测试）
            ├─ board.ts            碰撞检测、锁定合并、消行、触顶判定
            ├─ scoring.ts          消行计分、等级、下落间隔
            └─ engine.ts           纯函数状态转换：tick/move/rotate/softDrop/hardDrop/pause/restart/ghost
```

依赖方向严格单向：`ui → engine`、`ui → input/storage/audio`；`engine` 不依赖任何其他层。

## Architecture Decisions

### ADR-001: 纯函数游戏引擎，与渲染/输入完全解耦 [REQ-002]
- **Context**: 核心规则（7-Bag、碰撞、踢墙、计分、升级、Game Over、重开、Ghost）必须在无浏览器环境下可被 Vitest 精确验证，且 UI 层不得持有第二份规则副本。
- **Decision**: `src/engine/*` 仅导出纯函数与不可变数据类型：`createGame(options)` 生成初始状态，`tick(state, dtMs)`、`moveHorizontal(state, dx)`、`rotateCW(state)`、`softDrop(state)`、`hardDrop(state)`、`togglePause(state)`、`setPaused(state, paused)`、`restartGame(state, options)` 均返回新状态而不修改入参；`getGhostPiece(state)` 与 `getDropDistance(state)` 为只读查询。UI 控制器只保存一个 `GameState` 引用并在每个动作后替换。
- **Consequences**: 所有规则单测无需 DOM/jsdom；状态不可变避免 UI 与引擎状态漂移；每次动作克隆 10×20 数组开销可忽略（< 0.05ms）。状态含 `status: 'playing' | 'paused' | 'gameover'`，所有写操作在 `status !== 'playing'` 时直接原样返回入参，保证暂停冻结。

### ADR-002: 原生 TypeScript + Vite + Canvas 2D，零运行时框架 [REQ-001][REQ-005]
- **Context**: 目标为弱网手机秒开（首屏 < 150KB）与单链接即玩，不需要路由、组件树或状态库。
- **Decision**: 运行时不引入任何第三方依赖；构建与测试仅用 devDependencies（vite、typescript、vitest、jsdom）。棋盘、Ghost、Next 预览全部绘制在单个 Canvas 上，按 `devicePixelRatio` 缩放保持清晰；HUD、按钮、弹窗为语义化 HTML + CSS。布局使用 `height: 100dvh`（回退 `100vh`）、`env(safe-area-inset-*)`、`display: flex; flex-direction: column; overflow: hidden`，棋盘画布由 ResizeObserver 依据容器可用宽高按 1:2 计算尺寸，确保 375×667 ~ 430×932 一屏完整显示且无滚动条。
- **Consequences**: 产物体积仅数万字节；无外部字体/CDN/图片依赖（图标与音效均为内联 SVG 或代码合成）；Canvas 尺寸变化由 JS 显式同步，需正确处理 DPR 与零尺寸容器。

### ADR-003: SRS 旋转与踢墙表 + 7-Bag 公平发牌（可注入 RNG）[REQ-002]
- **Context**: 需要标准 7 种方块、贴墙/贴底旋转不穿模，且连续 7 块必含全部 7 种；测试要求确定性。
- **Decision**: 形状采用 SRS 标准矩阵（I 为 4×4，J/L/S/T/Z 为 3×3，O 为 2×2），旋转为 90° 顺时针矩阵转置；踢墙偏移使用官方 SRS 表（JLSTZ 与 I 各 4 组状态转换 × 5 个候选偏移，屏幕坐标 y 向下），O 块旋转为无操作。7-Bag 使用 Fisher–Yates 洗牌，`createGame({ rng })` 支持注入确定性随机源（默认 `Math.random`）；当袋耗尽时重新洗牌，`next` 预览始终取袋中下一块。碰撞检测遍历方块有效格：越左/越右/越底或与棋盘已占格重合即冲突。新块在生成位置即碰撞则 `status = 'gameover'`。
- **Consequences**: I 块横竖转换依赖完整 5 候选偏移，测试需覆盖贴左墙/贴右墙/贴底与堆叠阻挡；生成位置 `x=3`（O 为 `x=4`）、`y=0`，全部格位于 20 行可见棋盘内，无隐藏行复杂度；触顶判定简化为生成碰撞。

### ADR-004: 输入分层——按钮 DAS/ARR、棋盘手势状态机、键盘映射 [REQ-003]
- **Context**: 手机端需同时支持底部大按钮与棋盘手势，且不得出现双击穿透或操作冲突。
- **Decision**:
  - 按钮：`pointerdown` 立即执行一次动作并启动 `HoldRepeat`（左右：DAS 170ms / ARR 40ms；缓降：DAS 180ms / ARR 45ms），`pointerup/pointercancel/lostpointercapture` 立即释放；按钮设置 `touch-action: none` 与 `setPointerCapture`，按压态通过 `:active`/`.pressed` 类高亮。
  - 棋盘：`GestureRecognizer` 单指针状态机（跟踪 `pointerId`），`pointerdown` 记录起点/时间；移动锁定轴向（水平位移 ≥ 10px 且 |dx| ≥ |dy| 锁水平，向下位移 ≥ 12px 且 dy > |dx| 锁垂直）；水平每跨 24px 发一次 move，垂直轻滑每跨 24px 发一次 softDrop；`pointerup` 时若未锁定且位移 ≤ 10px、时长 ≤ 220ms 判定为轻点 → rotate；若整体向下位移 ≥ 60px、平均速度 ≥ 1.2px/ms 且时长 ≤ 180ms 判定为快速下滑 → hardDrop（优先于 softDrop 序列）。`pointercancel` 清空状态不发动作。棋盘同时监听 `touchmove` 与 `contextmenu` 的 `preventDefault`，CSS 设置 `touch-action: none; user-select: none; overscroll-behavior: none`。
  - 键盘：方向键左右移动、方向键下缓降、方向键上旋转、空格瞬落、P 暂停/继续；长按左右/下复用 `HoldRepeat`。
- **Consequences**: 手势与按钮分别绑定不同 DOM 元素，互不干扰；状态机纯逻辑可单测；所有输入在暂停/结束时由控制器统一忽略。

### ADR-005: localStorage 持久化与 Web Audio 纯代码音效 [REQ-004]
- **Context**: 刷新后需保留最高分与静音偏好；音效不得依赖外部文件，弱网可离线。
- **Decision**:
  - `src/storage/preferences.ts` 定义 `KeyValueStorage` 最小接口，键为 `tetris.bestScore.v1` 与 `tetris.muted.v1`；`loadPreferences(storage)` 对非法 JSON/非数字/负数做安全回退（默认 `bestScore=0, muted=false`）；`submitScore(storage, score)` 仅当 `score > bestScore` 时写入并返回 `{ best, isNewRecord }`；存储异常（隐私模式/配额）时捕获并返回内存回退值，不抛出中断游戏。
  - `src/audio/sfx.ts` 定义 `Sfx` 接口与 `createSfx({ getMuted, contextFactory })`：首次用户手势时惰性创建 `AudioContext`，用 `OscillatorNode + GainNode` 合成五种短音效（move 方波短促、rotate 三角波上滑、lock 低频短音、clear 上行琶音、gameover 下行滑音）；静音时直接返回不创建节点；`contextFactory` 可注入用于单测；浏览器不支持时安全降级为空操作。
- **Consequences**: 无任何音频/字体文件；首次交互前不创建音频上下文，符合移动端自动播放策略；单测通过注入假 AudioContext 断言振荡器频率与静音行为。

### ADR-006: Vite 相对路径构建 + gh-pages 分支发布到 GitHub Pages [REQ-005]
- **Context**: 站点将部署到 `https://youhuayiyouguo.github.io/tetris-mobile/` 子路径，目标是单链接即玩。原方案为 `.github/workflows/deploy-pages.yml` Actions 自动部署，但本机 `gh` OAuth token 缺少 `workflow` scope，GitHub 拒绝推送任何包含工作流文件的提交；老板于 2026-12-25 23:46 拍板改走 `gh-pages` 分支发布。
- **Decision**: `vite.config.ts` 设置 `base: './'`，所有资源使用相对引用；`scripts/publish-gh-pages.mjs`（`npm run publish:pages`）把 `npm run build` 产出的 `dist/` 与 `.nojekyll` 复制到临时仓库后强制推送到 `origin/gh-pages`；GitHub Pages 通过 `gh api` 以 `build_type=legacy`、`source[branch]=gh-pages`、`source[path]=/` 开启，仅需 `repo` scope。仓库不包含 `.github/workflows/*`。`public/` 放置 `favicon.svg`、`manifest.webmanifest` 与 PNG 图标，`index.html` 引用相对路径图标与 `viewport-fit=cover, user-scalable=no` 视口。
- **Consequences**: 任意仓库名/子路径均可加载资源；发布仅依赖 `repo` 权限与 `gh-pages` 分支，无需 workflow scope、Actions 或额外密钥；每次发布为一次独立提交，可随时用上一版本 `dist/` 重新推送回滚。

## 数据模型与契约

```ts
type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
type Cell = PieceType | null;
type Board = Cell[][]; // ROWS=20 行 × COLS=10 列，board[y][x]

interface Piece { type: PieceType; rotation: 0 | 1 | 2 | 3; x: number; y: number; }
interface GameState {
  board: Board;
  current: Piece | null;
  next: PieceType;          // 下一块预览（始终等于 queue[0]）
  queue: PieceType[];       // 发牌序列，首元素为下一块；袋耗尽时按 7-Bag 补充
  rngState: number;         // mulberry32 的 32 位状态，使引擎保持纯函数与可复现
  score: number;
  lines: number;
  level: number;
  status: 'playing' | 'paused' | 'gameover';
  dropElapsed: number;      // 当前重力计时（ms）
  seed: number;             // 初始种子（用于重开/测试复现）
}
```

引擎函数契约：

| 函数 | 行为 | 暂停/结束态 |
| :--- | :--- | :--- |
| `createGame({ rng?, seed? })` | 初始化 10×20 空棋盘、level=1、score=0、lines=0、7-Bag 首块与 next | 不适用 |
| `tick(state, dtMs)` | 累加 `dropElapsed`，每满 `dropInterval(level)` 下落一格；无法下落则锁定→消行→计分→升级→生成新块，生成碰撞则 gameover | 原样返回 |
| `moveHorizontal(state, dx)` | 左右平移一格，碰撞则不动 | 原样返回 |
| `rotateCW(state)` | 顺时针旋转并依次尝试 SRS 踢墙偏移，全部失败则不变 | 原样返回 |
| `softDrop(state)` | 下移一格并清零 `dropElapsed`；无法下移立即锁定流程 | 原样返回 |
| `hardDrop(state)` | 下移至 `getGhostPiece` 位置后立即锁定流程 | 原样返回 |
| `getGhostPiece(state)` | 从当前块位置向下投影至不可再下移的位置 | 只读 |
| `togglePause` / `setPaused` | `playing ↔ paused`；游戏结束不可暂停 | 见左 |
| `restartGame(state, options)` | 等价于全新 `createGame`，棋盘/分数/等级/行数/当前块/下一块/暂停态全部清零 | 任意状态可重开 |

计分与速度契约：`LINE_SCORES = [0, 100, 300, 500, 800]`，消行得分 `LINE_SCORES[cleared] × level`（使用消行前等级）；`level = floor(lines / 10) + 1`；`dropInterval(level) = max(60, 800 × 0.85^(level-1))` ms，严格单调递减且有 60ms 下限。

## 安全与权限模型

- 纯前端静态站，无账号、无鉴权、无网络请求、无第三方脚本、无 Cookie、无数据上报。
- 持久化仅存两个非敏感键（最高分数字、静音布尔值）于 `localStorage`，不采集任何个人信息。
- 不使用 `eval`、`innerHTML` 注入动态内容；所有外部输入仅来自指针/键盘事件与 localStorage 字符串，后者经类型校验后使用。

## Rollback Strategy（回滚策略）

- 功能隔离在 `feat-tetris-mobile` 分支，`main` 保持初始提交；PR 未合并前零线上影响，关闭 PR 即完全回滚。
- 合并后若 Pages 部署异常：检出 `main` 上一可用提交重新 `npm run publish:pages` 覆盖 `gh-pages`，或对 `main` 执行 `git revert` 后重新构建并推送 `gh-pages`。
- 无数据库、无数据迁移、无后端配置；唯一用户侧状态为 `localStorage` 的 `tetris.bestScore.v1` / `tetris.muted.v1`，格式非法时客户端自动回退默认值，无需清理脚本。
- 本地开发回滚：`git checkout main` 即可回到空仓库基线；构建产物 `dist/` 未纳入版本控制，删除后重新构建即可。
