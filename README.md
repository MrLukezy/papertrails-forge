# 纸径 · 墨潮（纸页肉鸽版）

立体书纸艺风格的网页游戏：**摇杆走位 + 自动攻击 + 五块地形五种 Boss** 的肉鸽闯关。
纯静态文件，three.js 已本地化到 `vendor/`，内网访问不依赖任何 CDN，手机竖屏可直接玩。

## 游玩地址

- 线上：http://43.143.254.153:8090/
- 内网：http://10.1.21.247:8806/
- 本机：http://127.0.0.1:8806/

页面底部固定标注「模型 + 模型用时」。

## 线上部署（腾讯云）

| 项 | 值 |
|---|---|
| 主机 | `ubuntu@43.143.254.153`（Ubuntu 24.04，腾讯云） |
| 站点根 | `/var/www/papertrails-forge` |
| 入口 | nginx `sites-available/papertrails`，监听 **8090** |
| 缓存 | `index.html` 不缓存；`js/`、`vendor/` 缓存 7 天；开 gzip |

一键发布（打包 → scp → sha256 校验 → 解包 → `nginx -t` + reload → 线上 200 自检）：

```powershell
pwsh -NoProfile -File tools/deploy.ps1
```

改了前端文件后重跑这一条就行，不用登服务器。服务器上换端口 / 换目录：

```powershell
pwsh -NoProfile -File tools/deploy.ps1 -Port 8091 -WebRoot /var/www/other
```

> 部署脚本存成 **UTF-8 带 BOM**，Windows PowerShell 5.1 才不会把中文读成乱码。

## 这一版做了什么

| 需求 | 实现 |
|---|---|
| 自动攻击，玩家只管走位 | 每 0.46s 朝索敌范围内（默认 14.5）最近的墨怪发纸钉，伤害 / 弹数 / 穿透 / 追踪 / 爆裂 / 暴击 / 减速全部由升级驱动（`js/shots.js`） |
| 摇杆走位，不用 WASD | `js/joystick.js`：全屏按住即出现摇杆，按下的点就是摇杆中心；松手归零。WASD / 方向键只作桌面兜底 |
| 适配手机竖屏 | 竖屏单独调 `fov 52` + 拉远镜头；HUD 收窄、Boss 条下移、升级卡改竖排；底部安全区留白 |
| 肉鸽成长 | 击杀给经验，升级三选一（14 种：锋锐 / 疾射 / 双发 / 穿透 / 追踪 / 爆裂 / 暴击 / 凝墨 / 轻羽 / 厚纸 / 血墨 / 远目 / 拾荒 / 快箭），Boss 倒下额外再给一次 |
| 世界先探索，再圈地 | 开局是一整片无限纸页世界，走一步翻一块纸片；石碑亮着光柱，走近它才把半径 26 的领地圈起来（约原来 6 倍面积），同时开第一波 |
| 打完 Boss 回到世界继续找石碑 | Boss 倒下 → 场地边缘开一道发光纸门 → 走进门领地消散、换群系 → 重新在世界里找下一块石碑，不是直接传送 |
| 不同地形不同 Boss | 草甸 / 松林 / 沙丘 / 雪原 / 花林 五块群系，各一只专属 Boss |
| 选构筑时暂停 | 三选一卡片弹出时整个战场冻结（时间、怪、子弹、毒圈、道具全停），选完继续 |
| Boss 两阶段 | 血量 > 1/3 只出试探招（弹幕 ×0.6、弹速 ×0.78、出手间隔 ×1.85、接触伤害减半）；剩最后 1/3 才满强度 |

## 五折与五只 Boss

| 折 | 群系 | Boss | 打法 |
|---|---|---|---|
| 1 | 草甸 | 墨团巨像 | 跳落震地 + 环形墨弹，血量 35% 会裂开召唤三只墨团 |
| 2 | 松林 | 纸蛾母 | 空中盘旋，俯冲撕纸（地面红条预警）+ 鳞粉螺旋，半血召唤纸蛾 |
| 3 | 沙丘 | 墨菇王 | 保持距离五连孢子齐射，半血后往脚下丢墨迹毒圈 |
| 4 | 雪原 | 灯影 | 瞬闪贴脸 + 灯火环爆 + 冲撞，移动快、爱换位 |
| 5 | 花林 | 墨染巨兽 | 两段变化：冲撞 / 环形弹幕 → 加旋转弹幕、召唤与连环冲撞 / 四臂螺旋 |

每折**至少三波**小怪（墨团、纸蛾、墨菇自由组合），三波清完才出 Boss；数量随折数、周目提高，单波最多三十多只。

### 一局的完整动线

```
纸页世界（无限，走到哪翻到哪）
      │ 冒金光柱的石碑
      ▼
触摸石碑 → 圈出领地（半径 26 的纸墙）→ 第 1/2/3 波 → 区域 Boss
      │                                              │
      │                                    Boss 倒下 → 纸门
      ▼                                              │
下一折：换群系，领地消散 ◀────────────────── 走进纸门
```

开局也是这套流程，不会直接把玩家丢进擂台：先在世界里走，找到第一块石碑再开打。

### Boss 的两阶段

| 阶段 | 触发 | 强度 |
|---|---|---|
| 一阶段 | 血量 100% → 33% | 试探性出手：弹幕数量 ×0.6、弹速 ×0.78、出手间隔 ×1.85、接触/冲撞伤害减半 |
| 二阶段 | 剩最后 33% | 满强度：弹幕、冲撞、召唤全开 |

一阶段只出最基本的招，不会突然秒人；掉到最后 1/3 才开始「认真」。

## 操作

| 输入 | 作用 |
|---|---|
| 按住屏幕任意处拖动 | 走位（摇杆跟着手指出现） |
| 鼠标按住拖动 | 同上（桌面） |
| W A S D / 方向键 | 桌面兜底走位 |
| 空格 | 手动补一发纸钉（自动攻击之外的小加成） |
| Tab | 地图 |
| N / M / V / 滚轮 | 夜晚、音乐、视角、缩放 |

升级卡：点卡片或按 `1` / `2` / `3`。开始 / 重来：点按钮或 `Enter`。

## 目录

```
index.html            页面、HUD、摇杆、升级卡样式（含竖屏适配）
js/config.js          常量、配色、纸片流式半径
js/util.js            数学 / 噪声 / 随机
js/geo.js             纸艺几何零件、纸纹材质（顶点色，别用裸 BoxGeometry 配纸材质）
js/world.js           无限纸片流式展开、群系、碰撞；setZone() 切地形清场
js/zones.js           五折区域表：群系、雾色、小怪配比、Boss
js/upgrades.js        升级池与玩家数值
js/shots.js           玩家纸钉：弹数 / 穿透 / 追踪 / 爆裂 / 暴击 / 减速
js/bosses.js          五只区域 Boss 的模型与打法
js/rogue.js           肉鸽流程：波次 → Boss → 纸门 → 下一折
js/joystick.js        摇杆输入（pointer + touch）
js/actors.js          小旅人、小怪、墨弹、纸屑、补给
js/game.js            主循环、自动攻击、场地边界、纸门、升级 UI、HUD、音效
js/build.js           构建信息（模型名 + 模型用时，由 tools/stamp.mjs 写入）
vendor/               three.js r187（three.module.js + three.core.js，两者都要）
tools/server.mjs      零依赖静态服务器（0.0.0.0:8806）
tools/stamp.mjs       写入模型名与用时
tools/rogue-test.mjs  肉鸽流程自检（自动攻击 / 升级 / 纸门 / 换区 / 竖屏）
tools/zones-test.mjs  五折通关自检（五只 Boss + 通关 + 下一周目）
tools/mobile-test.mjs 手机竖屏自检（真实触摸摇杆 / HUD 不叠 / 点选升级卡 / 截图）
tools/verify.mjs      一键跑上面三组
tools/deploy.ps1     一键发布到腾讯云 43.143.254.153:8090
tools/pixstat.mjs     截图像素统计
logs/                 服务日志、截图（不入库）
```

## 跑起来

```powershell
npm install                 # 只装自检用的 puppeteer-core
node tools/server.mjs 8806  # 或 npm run serve
```

## 自检

```powershell
npm run verify        # 肉鸽流程 + 五折通关 + 手机竖屏，全绿才算过
npm run test:rogue
npm run test:zones
npm run test:mobile
```

每组脚本退出码 0 = PASS；`test:mobile` 会顺手把 `logs/mobile-portrait.png`、`logs/desktop-landscape.png` 更新掉。

## 踩过的坑（别再踩）

1. **纸材质必须配顶点色几何**：`paperMat()` 开了 `vertexColors: true`，直接用 `new THREE.BoxGeometry()` 建墙 / 建门会渲染成纯黑块。所有立体件都要走 `part() / merge()` 染上颜色。
2. **远处纸片是翻面朝上的**：纸片未进入「展开半径」时是 180° 翻着的，露出牛皮色背面。视野范围内必须已展开，所以 `R_REVEAL` 要盖住镜头能看到的距离（现在 7.6 块），`MAX_TILES` 也要跟着放大。
3. **Boss 要自己 `scene.add`**：`rogue.spawnBoss()` 直接 push 进 `enemies`，不像 `game.spawnEnemy()` 会加进场景，漏了就是「血条在、人不在」。
4. **结算竞态**：Boss 死亡、死亡卡都有延迟回调，统一走 `later()` + `runId`，重开时 `clearLater()`。
5. **`vendor/` 缺 `three.core.js` 会白屏**：r187 的 `three.module.js` 内部还会 `import './three.core.js'`。
6. **竖屏镜头**：`fov` 和相机距离要单独调，否则左右两侧的怪全在画面外。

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
# 有中途离开：直接给有效工作时长（毫秒）
node tools/stamp.mjs "2026-12-09T15:45:48+08:00" "zwcm-deepseek-v4.1-flash-1017" --used 7871000
# 连续工作：给结束时间
node tools/stamp.mjs "2026-12-09T15:45:48+08:00" "zwcm-deepseek-v4.1-flash-1017" "2026-12-09T21:30:00+08:00"
```


