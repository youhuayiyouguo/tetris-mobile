# S3: Detailed Design, Task Slices & V-Model Test Matrix — 手机网页版俄罗斯方块 v1.0（暗夜霓虹风）

## Task Slices

- **TASK-001** [REQ-001] [REQ-005] [ADR-002] [ADR-006]: 工程骨架与移动端全屏外壳（Vite + TS 配置、`.gitignore`、viewport meta、`100dvh` + safe-area 布局、暗夜霓虹主题 CSS、favicon/图标与 manifest、入口 bootstrap）
  - Files: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`, `src/main.ts`, `src/style.css`, `public/`, `README.md`
- **TASK-002** [REQ-002] [ADR-001] [ADR-003]: 纯函数引擎基础——类型与常量、7 种 SRS 方块矩阵、90° 顺时针旋转、SRS 踢墙表、mulberry32 种子随机、7-Bag 发牌、10×20 棋盘碰撞/合并/消行/触顶判定
  - Files: `src/engine/types.ts`, `src/engine/constants.ts`, `src/engine/random.ts`, `src/engine/board.ts`, `src/engine/pieces.ts`, `src/engine/index.ts`, `tests/bag.test.ts`, `tests/board.test.ts`, `tests/rotation.test.ts`
- **TASK-003** [REQ-002] [ADR-001]: 计分/等级/下落间隔、锁定与生成、Game Over 与重开清零、Ghost 投影与硬降一致、暂停冻结与纯函数状态机
  - Files: `src/engine/scoring.ts`, `src/engine/engine.ts`, `tests/scoring.test.ts`, `tests/engine.test.ts`, `tests/ghost.test.ts`, `tests/pause.test.ts`
- **TASK-004** [REQ-001] [REQ-002] [REQ-004] [ADR-002]: Canvas 暗夜霓虹渲染器与界面编排——暗网格棋盘、7 色霓虹方块内描边质感、Ghost 虚影、Next 预览、顶部紧凑 HUD、暂停/Game Over 弹窗、按钮区与按压反馈、ResizeObserver/DPR 适配
  - Files: `src/ui/renderer.ts`, `src/ui/app.ts`, `src/style.css`, `index.html`, `tests/static.test.ts`
- **TASK-005** [REQ-003] [ADR-004]: 双模式操控——`HoldRepeat` DAS/ARR 长按连发、`GestureRecognizer` 棋盘手势状态机（轻点旋转/左右滑移/轻滑缓降/快滑瞬落）、键盘映射与控制器输入编排
  - Files: `src/input/holdRepeat.ts`, `src/input/gestures.ts`, `src/input/keyboard.ts`, `src/ui/app.ts`, `tests/holdRepeat.test.ts`, `tests/gestures.test.ts`
- **TASK-006** [REQ-001] [REQ-004] [ADR-005]: 暂停/继续与 `visibilitychange` 自动暂停、`localStorage` 最高分/静音持久化、Web Audio 纯代码合成五类轻音效与一键静音
  - Files: `src/input/visibility.ts`, `src/storage/preferences.ts`, `src/audio/sfx.ts`, `src/ui/app.ts`, `tests/visibility.test.ts`, `tests/storage.test.ts`, `tests/audio.test.ts`
- **TASK-007** [REQ-005] [ADR-006]: 构建与部署——`base: './'`、GitHub Pages 发布（老板 2026-12-25 拍板改走 gh-pages 分支，见 TASK-010）、L3 构建产物冒烟脚本、README 运行说明
  - Files: `scripts/smoke.mjs`, `vite.config.ts`, `README.md`
- **TASK-008** [REQ-001] [REQ-005] [ADR-001] [ADR-002]: 全量单测（AC 标签 + 真实断言）、SoloSOP Red→Green 证据、S1–S5 门禁、`verify`/`diff-audit`、推送分支与 PR
  - Files: `tests/`, `scripts/`, `README.md`
- **TASK-010** [REQ-005] [AC-005.1]: 发布方式切换为 gh-pages 分支（免 workflow scope，老板 2026-12-25 23:46 拍板）——新增 `scripts/publish-gh-pages.mjs`（`dist/` + `.nojekyll` 强制推送 `gh-pages`）与 `npm run publish:pages`；移除 `.github/workflows/deploy-pages.yml` 并重写分支历史确保不含任何 `.github/workflows/*`；静态契约测试改为断言无 workflow 文件且发布脚本/命令完整；开启 Pages legacy 分支模式并实测公网 HTTPS 资源可达。
  - Files: `scripts/publish-gh-pages.mjs`, `package.json`, `tests/static.test.ts`, `README.md`, `.sop/current/01-req.md`, `.sop/current/02-arch.md`, `.sop/current/03-design.md`, `.github/workflows/deploy-pages.yml`（删除）
- **TASK-009** [REQ-002] [REQ-003] [REQ-004] [ADR-004] [ADR-005]: QA 第 1 轮打回修复与回归单测（Red 证据 `BUG-002`）——
  - P1-1：`handleLockOutcome` 在 `lock`/`clear` 时立即 `gesture.reset()`，`runGestureActions` 遇到锁定即停止应用本批剩余动作，避免近底快滑的 `pointerup` 瞬落新块，也不让同批第二次 `softDrop` 作用到新块；
  - P1-2：新增 `src/input/holdButton.ts` 的 `bindHoldButton`，按 `activePointerId` 归属指针，非归属指针的 `window` `pointerup/pointercancel` 不再打断连发；左右方向互斥（按右取消左、按左取消右），`releaseAllHolds` 统一重置；
  - P1-3：新增 `ScoreTracker`（`src/storage/preferences.ts`），局内分数超过历史最高立即 `saveBestScore` 落盘，`beginRun()` 记录每局开局的 `runStartBest` 供 Game Over 判定「新纪录！」，`restart` 时重新快照；
  - P2-1：`GestureRecognizer` 水平拖移改为有符号步数 `Math.trunc(dx / moveStepPx)`，支持不抬手反向微调；
  - `bootApp(options)` 增加 `initialState`/`seed`/`storage` 注入与 `{ getState, destroy }` 句柄供 jsdom 集成测试驱动。
  - Files: `src/input/gestures.ts`, `src/input/holdButton.ts`, `src/storage/preferences.ts`, `src/ui/app.ts`, `tests/app.test.ts`, `tests/holdButton.test.ts`, `tests/gestures.test.ts`, `tests/storage.test.ts`

## 模块详细设计

### 1. 引擎常量与规则（`src/engine/constants.ts`）

| 常量 | 值 |
| :--- | :--- |
| `COLS × ROWS` | `10 × 20` |
| `PIECE_TYPES` | `I, O, T, S, Z, J, L` |
| `SPAWN_X` | `3`（O 块为 `4`），`SPAWN_Y = 0` |
| `LINE_SCORES` | `[0, 100, 300, 500, 800]` |
| `LEVEL_LINES` | `10` 行/级（`level = floor(lines / 10) + 1`） |
| `dropInterval(level)` | `max(60, 800 × 0.85^(level - 1))` ms |
| 霓虹配色 | I `#22E5FF` / O `#FFE14D` / T `#C35BFF` / S `#3DFF8B` / Z `#FF4D6D` / J `#4D7CFF` / L `#FF9A3D` |

SRS 踢墙表（屏幕坐标，`x` 右正、`y` 下正，每组 5 候选）：

- JLSTZ：`0→R` `[(0,0),(-1,0),(-1,-1),(0,2),(-1,2)]`；`R→0` `[(0,0),(1,0),(1,1),(0,-2),(1,-2)]`；`R→2` 同 `R→0`；`2→R` 同 `0→R`；`2→L` `[(0,0),(1,0),(1,-1),(0,2),(1,2)]`；`L→2` `[(0,0),(-1,0),(-1,1),(0,-2),(-1,-2)]`；`L→0` 同 `L→2`；`0→L` 同 `2→L`。
- I：`0→R` `[(0,0),(-2,0),(1,0),(-2,1),(1,-2)]`；`R→0` `[(0,0),(2,0),(-1,0),(2,-1),(-1,2)]`；`R→2` `[(0,0),(-1,0),(2,0),(-1,-2),(2,1)]`；`2→R` `[(0,0),(1,0),(-2,0),(1,2),(-2,-1)]`；`2→L` 同 `R→0`；`L→2` 同 `0→R`；`L→0` 同 `2→R`；`0→L` 同 `R→2`。
- O：旋转为无操作（不改变位置）。

### 2. 发牌与状态机（`src/engine/random.ts`, `src/engine/engine.ts`）

- `mulberry32(state)` 返回 `{ value ∈ [0,1), nextState }`；`createGame({ seed? })` 未给种子时用 `(Math.random() * 0xffffffff) >>> 0`。
- `fillBag(rngState)` 用 Fisher–Yates 洗牌 7 种方块，返回 `{ bag, rngState }`。
- 状态维护 `queue: PieceType[]`：`spawnNext` 取 `queue[0]` 作为当前块并在不足 8 个时补袋，`next = queue[0]`。
- 锁定流程（`lockCurrent`）：把当前块有效格写入棋盘（仅 `y >= 0` 的行；spawn 保证不越界）→ `clearFullLines` → 计分（`LINE_SCORES[n] * level`）→ `lines += n` → `level = floor(lines / 10) + 1` → 生成下一块；若生成位置碰撞则 `status = 'gameover'`、`current` 保留于生成位置。
- `tick(state, dt)`：非 `playing` 原样返回；`dropElapsed += dt`；`while (dropElapsed >= dropInterval(level))`：尝试下移一格并 `dropElapsed -= interval`；若无法下移则执行锁定流程并 `dropElapsed = 0` 结束循环。
- `softDrop`：可下移则 `y+1`、`dropElapsed = 0`；不可下移则执行锁定流程。`hardDrop`：`y = getGhostPiece(state).y` 后立即执行锁定流程，不额外加分。
- `getGhostPiece(state)`：从 `current` 出发逐格 `y+1` 直到下一步碰撞；`getDropDistance = ghost.y - current.y`。`hardDrop` 复用 `getGhostPiece`，保证落点一致。
- 暂停：`setPaused(state, true)` 仅当 `status === 'playing'` 生效；`setPaused(state, false)` / `togglePause` 仅当 `status === 'paused'` 恢复；`gameover` 不可暂停。所有动作函数在 `status !== 'playing'` 时原样返回。
- 重开：`restartGame(state, options?)` 以新种子返回全新 `GameState`，等价于 `createGame`。

### 3. 输入设计（`src/input/*`）

- `HoldRepeat(das, arr)`：`press()` 置激活并清零；`update(dt, fire)` 在累计 `≥ das` 时触发第一次自动连发（`elapsed -= das`），之后每累计 `≥ arr` 触发一次（`while` 支持一帧多次）；`release()` 失活；按压瞬间的首次动作由控制器在 `pointerdown`/`keydown` 直接执行。
- `GestureRecognizer`（配置：`tapMaxDuration=220ms`、`tapMaxDistance=10px`、`moveStep=24px`、`softDropStep=24px`、`flingMinDistance=60px`、`flingVelocity=1.2px/ms`、`flingMaxDuration=180ms`、`lockThreshold=10px`）：
  - `pointerDown(id, x, y, t)`：非活动指针时记录起点（多指仅跟踪第一指）。
  - `pointerMove(id, x, y, t)`：未锁轴时按主位移方向锁轴（水平优先当 `|dx| >= |dy|`）；锁水平后按有符号步数 `targetSteps = trunc(dx / moveStepPx)` 补齐或回退 `moveRight/moveLeft`（支持不抬手反向微调）；锁垂直后每跨 `softDropStep` 发 `softDrop`，同时记录轨迹。
  - `reset()`：清空当前指针与步数；方块锁定或换块时必须立即调用，丢弃后续 `pointermove/pointerup`（尤其快滑的 `hardDrop`）。
  - `bindHoldButton(button, repeat, fire, options)`：每个按钮追踪 `activePointerId`，仅归属指针的 `pointerup/pointercancel/lostpointercapture` 才释放；`onBeforePress` 用于左右互斥；`reset()`/`dispose()` 供 `releaseAllHolds` 与销毁使用。
  - `ScoreTracker(storage, initialBest?)`：`recordLive(score)` 在局内实时超过历史最高时立即 `saveBestScore`；`beginRun()` 记录开局 `runStartBest`；`finish(score)` 落盘并返回 `{ best, isNewRecord }`（`score > runStartBest`）。
  - `pointerUp(id, x, y, t)`：若未产生任何轴向动作且总位移 `≤ tapMaxDistance` 且时长 `≤ tapMaxDuration` → `['rotate']`；若向下总位移 `≥ flingMinDistance` 且 `(y - startY) / max(1, t - startT) ≥ flingVelocity` 且时长 `≤ flingMaxDuration` → 追加 `'hardDrop'`；否则返回本轮已发动作。
  - `pointerCancel(id)`：清空且不发动作。
- `bindKeyboard(target, handlers)`：`ArrowLeft/ArrowRight/ArrowDown/ArrowUp/Space/KeyP`（忽略 `repeat` 由控制器 DAS 处理），对已处理按键 `preventDefault()`。
- `bindAutoPause(source, onHidden)`：监听 `visibilitychange`，当 `source.visibilityState === 'hidden'` 时调用 `onHidden()`；返回解绑函数。

### 4. 界面与交互（`src/ui/app.ts`, `src/ui/renderer.ts`, `src/style.css`）

- 布局（纵向 flex，`height: 100dvh`，`overflow: hidden`，`padding: env(safe-area-inset-top) 12px env(safe-area-inset-bottom)`）：
  1. 顶部 HUD（约 54px）：分数、最高分、等级、Next 预览 Canvas、暂停/重开/静音图标按钮；
  2. 棋盘舞台（`flex: 1; min-height: 0`）：Canvas 按容器可用空间 `min(w, h/2)` 计算逻辑尺寸，1:2 比例居中，Playfield 内绘制 10×20 暗网格、方块、Ghost、消行闪烁；
  3. 底部按钮区（约 150px）：第一行 `←` `↻` `→`，第二行 `缓降` `瞬落`，最小触控尺寸 ≥ 64×58px，`touch-action: none`，按压态亮边框 + 缩放 0.96 反馈。
- 弹窗：覆盖在棋盘舞台中央的 HTML 浮层（`backdrop-filter: blur`），暂停弹窗含「继续」「重新开始」；Game Over 弹窗展示本局得分、历史最高分、破纪录徽章（`新纪录！`）、「再来一局」按钮。
- 控制器主循环：`requestAnimationFrame`，`dt = min(now - last, 100)`；`playing` 时 `state = tick(state, dt)`，每帧驱动 `HoldRepeat` 与渲染；页面隐藏时 `state = setPaused(state, true)` 并显示暂停弹窗；所有输入在 `state.status !== 'playing'` 时被控制器丢弃（暂停/结束）。
- 渲染：`ctx.shadowBlur` 霓虹光晕 + 高亮顶边/内描边矩形 + 半透明底边；Ghost 使用同色 0.9 透明描边 + 10% 填充；网格线 `rgba(120,150,255,0.08)`；背景 `#0B0F1A` → `#111827` 径向渐变。
- 音效/存储接线：`createSfx({ getMuted: () => prefs.muted })`；移动/旋转/落定/消行/结束分别触发 `move/rotate/lock/clear/gameover`；Game Over 时 `submitScore(storage, score)` 更新最高分与破纪录标记；静音按钮写 `saveMuted`；初始化时 `loadPreferences` 恢复。

### 5. 静态测试策略（`tests/static.test.ts`）

读取 `index.html`、`src/style.css`、`vite.config.ts`、`scripts/publish-gh-pages.mjs`、`package.json`，断言：viewport 含 `viewport-fit=cover` 与 `user-scalable=no`；CSS 含 `100dvh`、`env(safe-area-inset-top`、`env(safe-area-inset-bottom`、`touch-action: none`、`user-select: none`、`overscroll-behavior: none`、`overflow: hidden`；Vite 配置 `base: './'`；仓库不存在 `.github/workflows/deploy-pages.yml`，发布脚本包含 `gh-pages`、`.nojekyll`、`dist`、`push`、`--force`，且 `npm run publish:pages` 先构建再调用该脚本。

## V-Model AC ↔ Verification Matrix

| AC ID | Verification Layer | Target Test File / Command | Mandatory Check |
| :--- | :--- | :--- | :--- |
| AC-001.1 | L1 + L2 + L3 | `tests/static.test.ts`, `scripts/smoke.mjs`, 浏览器 375×667 与 430×932 实测 | 一屏布局 / 无滚动条 / safe-area / 100dvh |
| AC-001.2 | L2 + L3 | `tests/static.test.ts`, `tests/gestures.test.ts`, `scripts/smoke.mjs` | 禁缩放 / 禁选中 / touch-action / overscroll / 手势不穿透 |
| AC-002.1 | L2 | `tests/bag.test.ts`, `tests/board.test.ts`, `tests/rotation.test.ts` | 7-Bag 全 7 种 / 碰撞 / SRS 踢墙不越界 |
| AC-002.2 | L2 | `tests/scoring.test.ts`, `tests/engine.test.ts`, `tests/pause.test.ts` | 100/300/500/800×等级 / 每 10 行升级 / 速度递减 / Game Over / 重开清零 |
| AC-002.3 | L2 | `tests/ghost.test.ts`, `tests/engine.test.ts`, `tests/static.test.ts` | Ghost === 硬降落点 / 键盘映射 |
| AC-003.1 | L2 + L3 | `tests/holdRepeat.test.ts`, `tests/gestures.test.ts`, `tests/holdButton.test.ts`, `tests/app.test.ts`, `tests/static.test.ts` | DAS/ARR 连发 / 手势判定与反向微调 / 锁定重置手势 / 多指针归属与左右互斥 / 按钮与棋盘隔离 |
| AC-004.1 | L2 + L3 | `tests/pause.test.ts`, `tests/visibility.test.ts`, `tests/storage.test.ts`, `tests/app.test.ts` | 暂停冻结 / 切后台自动暂停 / 局内破纪录即时落盘与重开保留 / 局初最高分判定新纪录 |
| AC-004.2 | L2 | `tests/audio.test.ts`, `tests/storage.test.ts` | Web Audio 五类音效 / 静音不发声 / 偏好持久化 |
| AC-005.1 | L1 + L3 | `npm run build`, `npm run smoke`, `npm run publish:pages`, `tests/static.test.ts`, 公网链接 curl | 构建零错误 / 首屏 < 150KB / base './' / gh-pages 发布脚本完整 / 公网 HTTPS 200 |
| AC-005.2 | L1 + L2 + L5 | `solo-sop gate --stage S4`, `solo-sop gate --stage S5`, `solo-sop verify`, `solo-sop diff-audit`, `npm test` | 门禁全绿 / 无作弊代码 / 真实断言 / PR 保持 Open |

## 执行与验证命令

- 开发：`npm run dev`（Vite 本地服务）；预览生产构建：`npm run preview`。
- 单测：`npm test`（Vitest run）；类型与构建：`npm run build`（`tsc --noEmit && vite build`）。
- L3 冒烟：`node scripts/smoke.mjs`（校验 `dist/` 体积预算、相对资源路径、启动 `vite preview` 并 HTTP 抓取首页与静态资源返回 200）。
- SoloSOP：`solo-sop gate --stage S1|S2|S3|S4|S5`、`solo-sop verify`、`solo-sop diff-audit`。
