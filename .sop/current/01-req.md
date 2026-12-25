# S1: Requirements & Acceptance Contract — 手机网页版俄罗斯方块 v1.0（暗夜霓虹风）

- **Change Type**: `new_feature`
- **Risk Level**: `medium`
- **Style Decision**: 老板已于 2026-12-25 拍板：同意开工 + 暗夜霓虹风
- **Linear Ticket**: YOU-2 — https://linear.app/youhuayiyouguo/issue/YOU-2/手机网页版俄罗斯方块-v10暗夜霓虹风-单链接即玩
- **Delivery Target**: 公网 HTTPS 单链接，手机（微信内置浏览器 / iOS Safari / Android Chrome）打开即玩，零安装、免账号、弱网秒开

## Requirements & Verifiable Acceptance Criteria

### REQ-001 单链接即开即玩与移动端全屏适配
- **AC-001.1**: 375×667 至 430×932 竖屏视口一屏完整展示棋盘、顶部信息栏与底部按钮区，无横向/纵向滚动条，无遮挡重叠；适配 `env(safe-area-inset-top/bottom)` 与动态视口高度 `100dvh`。
- **AC-001.2**: 连点按钮或滑动棋盘不触发双击缩放、文字误选中、长按菜单、页面下拉刷新或回弹；棋盘与按钮区使用 `touch-action: none`、`user-select: none`、`overscroll-behavior: none`，页面带有 `viewport-fit=cover, user-scalable=no` 视口声明。

### REQ-002 经典核心玩法
- **AC-002.1**: 10×20 棋盘 + 7 种标准方块（I/O/T/S/Z/J/L）+ 7-Bag 公平随机发牌（连续 7 块恰含全部 7 种形状）；碰撞检测与 90° 顺时针旋转（含贴墙踢墙 Wall Kick）永不越界穿模。
- **AC-002.2**: 消除 1/2/3/4 行按 `100 / 300 / 500 / 800 × 等级` 计分；每累计消满 10 行升 1 级且下落间隔平滑递减并有下限；触顶无法生成新块时进入 Game Over 弹窗（展示本局分、最高分、是否破纪录），点击「再来一局」后棋盘/分数/等级/行数/当前块/下一块/暂停态全部清零重置。
- **AC-002.3**: 落点虚影（Ghost Piece）的落点与硬降最终落点 100% 一致；兼容桌面键盘方向键/空格/P。

### REQ-003 手机端双模式操控
- **AC-003.1**: 底部大按钮（左/右/旋转/缓降/一键瞬落）按压即时响应且明确高亮，左/右/缓降支持长按连续触发（DAS/ARR）；棋盘手势支持轻点旋转、左右滑移动、向下轻滑加速、快速下滑瞬落，与按钮操作无冲突、无双击穿透。

### REQ-004 暂停、本地最高分与轻音效
- **AC-004.1**: 暂停/继续可切换，暂停时彻底冻结下落与操控输入，页面 `visibilitychange` 切后台自动暂停；`localStorage` 持久保存历史最高分与静音偏好，刷新后保留，最高分仅在新纪录时更新。
- **AC-004.2**: 纯代码 Web Audio 合成轻音效（移动/旋转/落定/消行/结束），无外部音频文件依赖，支持一键静音并记忆偏好。

### REQ-005 GitHub Pages 公网自动部署
- **AC-005.1**: `npm run build` 产出的静态资源体积轻量（首屏 gzip 前远小于 150KB）、构建零错误；Vite 使用 `base: './'` 相对路径；`npm run publish:pages` 将 `dist/` 与 `.nojekyll` 发布到 `gh-pages` 分支，GitHub Pages（legacy 分支模式）在 `https://youhuayiyouguo.github.io/tetris-mobile/` 返回可玩单链接（老板 2026-12-25 23:46 拍板：本机 gh 无 workflow scope，改走 gh-pages 分支发布，仓库不包含 `.github/workflows/*`）。
- **AC-005.2**: SoloSOP 门禁（S1–S5）与单测全绿，无 `.skip`/`.only`/`@ts-ignore`/`eslint-disable`/空 `catch`/弱化断言等作弊代码；PR 保持 Open 等待盲审与老板确认，禁止自行合并。

## Out of Scope（明确不做）

以下内容本次不做，也不引入相关依赖或代码：

- 登录注册、账号体系、任何鉴权
- 后端服务、数据库、云函数
- 全网排行榜、联机对战、房间系统
- 道具、广告、皮肤商城、内购
- 账号同步与跨设备云存档
