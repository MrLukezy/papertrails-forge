# 纸径 · 墨潮（Papertrails 风格复刻）

立体书纸世界风格的网页游戏：无限地图 + 3 波小怪 + 1 场 Boss 战。
纯静态文件，three.js 已本地化到 `vendor/`，内网访问不依赖任何 CDN。

## 游玩地址

- 内网：http://10.1.21.247:8806/
- 本机：http://127.0.0.1:8806/

页面底部固定标注「模型 + 模型用时」。

## 操作

| 按键 | 作用 |
|---|---|
| W A S D / 方向键 / 点击地面 | 行走（点击同时挥扇） |
| Shift | 奔跑 |
| C | 慢走（同时显示小地图） |
| 鼠标左键 / 空格 | 挥扇近战 + 纸飞机 |
| E | 挂灯笼（最多 6 盏，夜晚照亮周围） |
| Tab | 地图 |
| N | 夜晚 / 白天 |
| M | 音乐开关 |
| V | 视角（远 / 中 / 近） |
| 滚轮 | 缩放 |

触屏：左下摇杆移动，右下按钮挥扇。

## 玩法

1. 自由探索：靠近的纸片会翻面展开、立牌弹起；走远的纸片折叠回收，地图无限。
2. 三波小怪：墨团（跳跃追击）→ 墨团 + 纸蛾（飞行）→ 墨团 + 纸蛾 + 墨菇（远程吐墨）。
3. Boss 战「墨染巨兽」：三阶段
   - 阶段一：冲撞（地面红条预警）+ 环形弹幕
   - 阶段二：加入旋转弹幕、召唤小怪
   - 阶段三：连环冲撞 + 四臂旋转弹幕，速度更快
4. 胜利后可进入更难的下一周目；倒下后可重试。

## 目录

```
index.html            页面与 HUD 样式
js/config.js          常量、配色、波次配置
js/util.js            数学 / 噪声 / 随机
js/geo.js             纸艺几何零件、纸纹材质
js/world.js           无限地图：纸片生成、翻面弹起、折叠回收、群系、碰撞
js/actors.js          小旅人、小怪、Boss、子弹、纸屑粒子、补给
js/game.js            主循环、输入、战斗、波次导演、HUD、音效
js/build.js           构建信息（模型名 + 模型用时，由 tools/stamp.mjs 写入）
vendor/               three.js r187（three.module.js + three.core.js，两者都要）
tools/server.mjs      零依赖静态服务器（0.0.0.0:8806）
tools/stamp.mjs       写入模型名与用时
tools/smoke.mjs       冒烟自检（加载 + 跑图 + 截图）
tools/verify.mjs      全流程验收（1→2→3→Boss→胜利→下一周目→失败→重试→结算竞态）
tools/boss-test.mjs   Boss 战时长与阶段验证
tools/pixstat.mjs     截图像素统计
logs/                 服务日志、验收 JSON、截图（不入库）
```

## 跑起来

```powershell
npm install                 # 只装自检用的 puppeteer-core
node tools/server.mjs 8806  # 或 npm run serve
```

`npm run serve` / `npm run verify` / `npm run smoke` 已经配好。

## 自检

```powershell
node tools/smoke.mjs    # 加载 + 跑图 + 夜晚 / 地图 / 第一波截图，0 console 错误才算过
node tools/verify.mjs   # 真实按键打通 三波→Boss→胜利→下一周目→死亡→重开，并跑结算竞态回归
node tools/boss-test.mjs
```

`verify.mjs` 会写 `logs/verify.json`，退出码 0 = PASS。

## 已修问题

1. **页面白屏（致命）**：`vendor/` 只有 `three.module.js`，而 r187 的模块内部还会 `import './three.core.js'`，少了这个文件页面直接起不来。已补进仓库，README 也标明两个文件都要。
2. **结算竞态**：Boss 死亡后有 1.5s 的胜利延迟、死亡卡有 650ms 延迟，两者都是裸 `setTimeout`。若在这期间死亡并立刻重开，旧的胜利回调会落到新一局上，出现「胜利卡 + 死亡卡同时在场、击败 0 · 用时 2 秒」。改为 `later()` 记录本局定时器 + `runId` 校验，重开/下一局时 `clearLater()` 统一清掉。
3. **底部模型用时是 0 秒**：`js/build.js` 没打戳。`tools/stamp.mjs` 增加结束时间参数，按真实构建区间补戳（64 分 49 秒）。
4. **自检脚本跑不起来**：`smoke/verify/boss-test` 依赖 `playwright-core`，项目里既没有 `package.json` 也没装。已补 `package.json`（`puppeteer-core`）并把三个脚本改到 puppeteer，`npm install` 后即可运行。

## 服务管理

```powershell
$root = "D:\lukezy\deepseek_harness\chat\papertrails-forge"
Stop-Process -Id (Get-Content "$root\logs\server.pid") -ErrorAction SilentlyContinue
$p = Start-Process -FilePath "C:\Program Files\nodejs\node.exe" -ArgumentList "tools\server.mjs","8806" `
  -WorkingDirectory $root -RedirectStandardOutput "$root\logs\server.out.log" `
  -RedirectStandardError "$root\logs\server.err.log" -WindowStyle Hidden -PassThru
$p.Id | Out-File -Encoding ascii "$root\logs\server.pid"
```

内网其它机器打不开时，通常是 Windows 防火墙拦了入站，用管理员 PowerShell 放行一次：

```powershell
New-NetFirewallRule -DisplayName "papertrails-forge 8806" -Direction Inbound -Protocol TCP -LocalPort 8806 -Action Allow -Profile Any
```

## 更新模型用时

```powershell
# 不传结束时间：按「现在」算
node tools/stamp.mjs "2026-12-09T15:49:26+08:00" "zwcm-deepseek-v4.1-flash-1017"
# 补戳历史构建：显式给结束时间
node tools/stamp.mjs "2026-12-09T15:49:26+08:00" "zwcm-deepseek-v4.1-flash-1017" "2026-12-09T16:54:15+08:00"
```