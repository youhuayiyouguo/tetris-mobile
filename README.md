# 霓虹方块 · 手机网页版俄罗斯方块 v1.0

暗夜霓虹风 · 单链接即玩 · 零安装 · 弱网秒开

> Linear 工单：YOU-2 — <https://linear.app/youhuayiyouguo/issue/YOU-2/手机网页版俄罗斯方块-v10暗夜霓虹风-单链接即玩>
> 线上地址（合并 `main` 后自动部署）：<https://youhuayiyouguo.github.io/tetris-mobile/>

## 亮点

- **打开即玩**：纯静态单页，Vite + 原生 TypeScript + Canvas 2D，零运行时框架依赖；首屏全部资源未压缩约 45KB（gzip 约 18KB），无 CDN / 无外部字体 / 无外部音频文件。
- **暗夜霓虹风**：`#0B0F1A` 深色护眼底色、细暗网格、7 色霓虹发光方块 + 内描边质感、呼吸虚线框 Ghost 落点虚影、Next 预览、玻璃拟态暂停 / 结算弹窗。
- **移动端一屏适配**：`100dvh` + `env(safe-area-inset-*)`，375×667 ~ 430×932 竖屏一屏完整展示，无滚动条、无遮挡。
- **经典玩法**：10×20 标准棋盘、7 种方块、7-Bag 公平发牌、SRS 顺时针旋转与踢墙、软降 / 硬降、Ghost 虚影、100/300/500/800 × 等级计分、每 10 行升级、平滑递减下落间隔、触顶 Game Over 与完整重开。
- **双模式操控**：底部大尺寸防误触按钮（左 / 旋转 / 右 / 缓降 / 瞬落，左/右/缓降支持 DAS/ARR 长按连发）；棋盘手势（轻点旋转、左右滑移动、向下轻滑加速、快速下滑瞬落）。
- **暂停 / 存档 / 音效**：暂停冻结全部定时与输入、`visibilitychange` 切后台自动暂停；`localStorage` 保存最高分与静音偏好；Web Audio 纯代码合成五类轻音效（移动 / 旋转 / 落定 / 消行 / 结束）。
- **桌面可测**：方向键左右移动、↑ 旋转、↓ 缓降、空格瞬落、P 暂停/继续、R 重开。

## 快速开始

环境要求：Node.js ≥ 20（CI 使用 Node 22）、npm。

```bash
npm ci          # 安装开发依赖（仅 vite / typescript / vitest / jsdom / @types/node）
npm run dev     # 本地开发：http://localhost:5173（已开启 --host，可用手机连同一局域网访问）
npm test        # Vitest 全量单测
npm run build   # tsc --noEmit + vite build -> dist/
npm run preview # 预览生产构建：http://127.0.0.1:4173
npm run smoke   # L3 构建产物与预览服务冒烟（先执行 npm run build）
```

> 手机实测：`npm run dev` 或 `npm run preview` 后在手机浏览器打开电脑局域网 IP；微信内置浏览器 / iOS Safari / Android Chrome 均可直接游玩。

## 操作说明

| 操作 | 手机 | 桌面键盘 |
| :--- | :--- | :--- |
| 左 / 右移动 | 按钮 `◀` `▶`（长按连发）或棋盘左右滑 | `←` / `→`（长按连发） |
| 顺时针旋转 | 按钮 `⟳` 或棋盘轻点 | `↑` 或 `X` |
| 缓降（软降） | 按钮 `▼ 缓降`（长按连发）或棋盘向下轻滑 | `↓`（长按连发） |
| 瞬落（硬降） | 按钮 `⤓ 瞬落` 或棋盘快速下滑 | `Space` |
| 暂停 / 继续 | 顶部 `Ⅱ` 按钮或暂停弹窗「继续游戏」 | `P` |
| 重新开始 | 顶部 `↻` 按钮 | `R` |
| 静音开关 | 顶部扬声器按钮（偏好本地保存） | — |

切换后台 / 锁屏会自动暂停；回到前台后停在暂停弹窗，点击「继续游戏」恢复。

## 工程结构

```
src/
  main.ts              入口：加载样式并启动应用
  style.css            暗夜霓虹主题、一屏 flex 布局、安全区与禁手势规则
  engine/              纯函数游戏引擎（零 DOM / 零浏览器 API，可独立单测）
    types.ts           状态、棋盘、方块类型定义
    constants.ts       10×20、SRS 形状矩阵、SRS 踢墙表、霓虹配色、计分与速度常量
    pieces.ts          旋转矩阵、方块格子、SRS 踢墙偏移
    random.ts          mulberry32 种子随机 + 7-Bag Fisher–Yates 洗牌
    board.ts           碰撞检测、合并、满行查找与消行
    scoring.ts         100/300/500/800 × 等级、每 10 行升级、800×0.85^(lv-1) 下落间隔（下限 60ms）
    engine.ts          createGame / tick / moveHorizontal / rotateCW / softDrop / hardDrop / ghost / pause / restart
  input/
    holdRepeat.ts      按钮与键盘的 DAS/ARR 长按连发
    holdButton.ts      长按按钮指针归属与左右互斥（多指互不打断）
    gestures.ts        棋盘单指手势状态机（轻点 / 横滑可反向 / 轻滑 / 快滑）
    keyboard.ts        桌面键盘映射
    visibility.ts      切后台自动暂停
  storage/preferences.ts  localStorage 最高分/静音偏好与 ScoreTracker（局内破纪录即时落盘）
  audio/sfx.ts          Web Audio  oscillator + gain 合成五类轻音效（惰性创建、可静音）
  ui/
    renderer.ts         Canvas 2D 渲染（DPR 适配、暗网格、霓虹方块、Ghost、Next 预览）
    app.ts              控制器：rAF 主循环、输入编排、HUD、弹窗、持久化、音效
public/                 favicon.svg、manifest.webmanifest、PNG 图标
scripts/
  smoke.mjs             L3：dist 体积预算、相对路径、预览服务 HTTP 冒烟
  publish-gh-pages.mjs  将 dist/ + .nojekyll 发布到 gh-pages 分支（仅需 repo 权限）
  generate-icons.mjs    纯 Node 生成 PNG 图标（无第三方依赖）
tests/                  17 个 Vitest 测试文件、148 条真实断言用例，标题带 [AC-xxx.y] 标签
.sop/                   SoloSOP S1–S5 文档、profile、Red 证据与验证报告
```

架构约束：依赖方向单向 `ui → engine`，`src/engine/*` 不引用 `document` / `window` / `localStorage`；所有规则（7-Bag、碰撞、SRS 踢墙、计分、升级、Game Over、重开、Ghost、暂停）均由纯函数实现，UI 只负责渲染与输入编排。

## 部署（GitHub Pages · gh-pages 分支）

- 仓库：`youhuayiyouguo/tetris-mobile`（Public），公网链接：<https://youhuayiyouguo.github.io/tetris-mobile/>。
- `vite.config.ts` 配置 `base: './'`，所有资源为相对路径，任意子路径均可加载。
- 发布方式（老板 2026-12-25 拍板）：执行 `npm run publish:pages`（= `npm run build` + `node scripts/publish-gh-pages.mjs`）会把 `dist/` 与 `.nojekyll` 强制推送到 `gh-pages` 分支；GitHub Pages 以 **legacy 分支模式** 从 `gh-pages` 根目录提供站点。该方式仅需 `repo` 权限，不需要 `workflow` scope，仓库内不包含 `.github/workflows/*` 文件。
- 首次开启 Pages 或变更源分支可用：
  `gh api -X POST repos/youhuayiyouguo/tetris-mobile/pages -f build_type=legacy -f 'source[branch]=gh-pages' -f 'source[path]=/'`（已存在时改用 `-X PUT`）。

## 验收标准自检（AC-001.1 ~ AC-005.2）

| AC | 实现要点 | 自动化/实测证据 |
| :--- | :--- | :--- |
| AC-001.1 | `100dvh` + safe-area flex 布局，Canvas 按容器 1:2 自适应 | `tests/static.test.ts`；Chrome 375×667 与 430×932 实测 `scrollWidth/Height == viewport`、无重叠、无控制台输出 |
| AC-001.2 | `viewport-fit=cover, user-scalable=no`、`touch-action: none`、`user-select: none`、`overscroll-behavior: none`、pointer 事件防穿透 | `tests/static.test.ts`、`tests/gestures.test.ts`；真机视口模拟下滑动/连点不滚动不缩放 |
| AC-002.1 | 10×20 棋盘、7 种 SRS 方块、7-Bag、碰撞、顺时针旋转 + SRS 踢墙 | `tests/bag.test.ts`、`tests/board.test.ts`、`tests/rotation.test.ts`（含 200 袋与全位置穷举） |
| AC-002.2 | 100/300/500/800×等级计分、每 10 行升级、速度平滑递减且有下限、Game Over、重开清零 | `tests/scoring.test.ts`、`tests/engine.test.ts`、`tests/pause.test.ts` |
| AC-002.3 | Ghost === 硬降落点；键盘方向键/空格/P | `tests/ghost.test.ts`（随机堆叠 >200 场景）、`tests/keyboard.test.ts`；浏览器键盘实测 |
| AC-003.1 | 五大按钮即时响应+高亮、DAS/ARR 长按连发、棋盘手势四类判定 | `tests/holdRepeat.test.ts`、`tests/gestures.test.ts`；浏览器 PointerEvent 实测长按左移 3+ 格、缓降 8 格、轻点旋转、滑移 2 格、快滑瞬落 |
| AC-004.1 | 暂停冻结、`visibilitychange` 自动暂停、`localStorage` 最高分/静音、仅新纪录更新 | `tests/pause.test.ts`、`tests/visibility.test.ts`、`tests/storage.test.ts`；浏览器实测暂停画布完全静止、刷新后最高分 100 与静音偏好保留、0 分不覆盖纪录 |
| AC-004.2 | Web Audio 纯代码合成五类音效、无外部音频文件、静音记忆 | `tests/audio.test.ts`、`tests/storage.test.ts`、`tests/static.test.ts` |
| AC-005.1 | 构建零错误、产物约 47.8KB（gzip 约 19KB）< 150KB、`base: './'`、`gh-pages` 发布脚本完整、公网 HTTPS 200 | `npm run build`、`npm run smoke`、`tests/static.test.ts`、`npm run publish:pages` 后线上实测 |
| AC-005.2 | 单测全绿、无 skip/only/ts-ignore/eslint-disable/空 catch/弱化断言、PR 保持 Open | `npm test`、`tests/hygiene.test.ts`、`solo-sop gate --stage S4/S5`、`solo-sop verify`、`solo-sop diff-audit` |

## SoloSOP 流程

```bash
solo-sop gate --stage S1   # 需求契约（5 REQ / 10 AC / Out of Scope）
solo-sop gate --stage S2   # 架构与 6 条 ADR + 回滚策略
solo-sop gate --stage S3   # 8 个 TASK 切片 + V-Model AC↔Test 矩阵
solo-sop gate --stage S4   # 分支隔离 + 作用域守卫 + 反作弊审计
solo-sop verify            # L1 构建 + L2 单测 + L3 冒烟 + 追踪矩阵
solo-sop gate --stage S5   # 验证报告新鲜度 + AC 测试标签覆盖 + 回归基线
solo-sop diff-audit        # 分支全量反作弊扫描
```

Red 证据：`.sop/runs/red-proof.json`（BUG-001，实现前 7 个引擎测试文件以模块缺失失败，exitCode=1）。

## License

Private project for internal delivery; no third-party runtime code.
