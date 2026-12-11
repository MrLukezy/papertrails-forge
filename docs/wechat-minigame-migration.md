# 「纸径 · 墨潮」微信小游戏迁移实施记录

- 日期：2026-12-10
- 状态：**迁移完成，模拟器全流程验收通过；真机待扫码验收**
- 落地项目：`D:\lukezy\deepseek_harness\chat\recon\deploy\jihai-dazuozhan`（复用 AppID `wx9f3116fc27c0d5fe`，原 Unity 内容已按用户授权清空，根文件备份在 `logs/jihai-backup-20261210/`，模拟器旧缓存备份在 `logs/weapp-simulator-backup/`）
- 可行性调研见 [wechat-minigame-feasibility.md](wechat-minigame-feasibility.md)

## 一、架构

网页版代码 **零改动**（`js/` 14 个文件原样共享），平台差异全部隔离在 `platform/wx/`：

```
platform/wx/polyfill.js   缺失 Web API 最小 polyfill（URLSearchParams / location），最先加载
platform/wx/adapter.js    宿主适配：window/document 自适应安装、wx canvas、触摸→pointer/touch、
                          WebAudio→wx.createWebAudioContext、窗口 resize、
                          HUD 合成钩子、启动阶段落盘标记、内置自检脚本（--selftest）
platform/wx/hud.js        Canvas HUD 兼容层：实现 game.js 用到的 DOM API 子集
                          （getElementById/innerHTML/classList/style/appendChild/querySelector/
                          addEventListener/getBoundingClientRect…），全部 UI 画到离屏 2D canvas
platform/wx/entry.js      入口：polyfill → adapter → js/game.js
tools/build-wx.mjs        esbuild 单文件打包 → 项目目录 game.js + game.json + project.config.json
tools/wx-verify.mjs       读盘验收：解码自检快照 PNG + 状态标记（不连 automator）
```

HUD 合成原理：three r187 的 `WebGLRenderer.render/setSize` 是**实例属性**，改 prototype 无效；
改用 `Object3D.prototype.onBeforeRender`（真原型钩子）捕获 renderer 实例，在其 `render` 实例属性上
包装：每帧主渲染后把 HUD 离屏 canvas 作为正交叠加场景合成上屏（dirty 驱动重绘，避免每帧纹理上传）。

## 二、构建 / 运行 / 验收

```powershell
node tools/build-wx.mjs             # 正式包（~1.42MB，主包限制 4MB）
node tools/build-wx.mjs --selftest  # 自检包：自动走  start→走位→商店→Boss→升级→药水，落盘快照
node tools/build-wx.mjs --minify    # 压缩发布包
node tools/wx-verify.mjs            # 解码 logs/wx-verify-1..5.png + 打印状态
npm run verify                      # 网页版 111 项回归（本次 4/4 全绿）
```

开发者工具操作（**环境坑，务必遵守**）：

1. **编译是异步的（约 1–2 分钟）**：构建后必须等编译完成再 `cli close` + `cli open`，否则加载上一代包。
2. **窗口必须前台**：背景窗口的模拟器 rAF 被节流，游戏不启动/不渲染。open 后用
   `ShowWindow(hwnd,9)+SetForegroundWindow(hwnd)` 置前台（窗口标题含 `纸片人大冒险` 才算开成功，
   否则再 open 一次）。
3. **不要用 miniprogram-automator 连接小游戏**：连接后小游戏 JS 线程冻死（本次事故根因之一）。
   验收一律走 `--selftest` 落盘 + `tools/wx-verify.mjs` 读盘。
4. 真机预览：`cli.bat preview --project <项目目录> --qr-format image --qr-output logs/wx-preview-qr.png`，
   微信扫码即可（二维码见 `logs/wx-preview-qr.png`）。

## 三、验收矩阵（模拟器 iPhone 12/13 Pro 390×844，软件渲染 fps≈37–41）

| 项 | 结果 | 证据 |
|---|---|---|
| 启动 / 主循环 | ✅ | storage `__ptStage=ready`、`__ptFrames` 持续递增 |
| 探索世界渲染（纸片/树/房/墙） | ✅ | logs/wx-verify-1.png |
| 走位 / 石碑圈地 / 三波 / Boss 战 | ✅ | logs/wx-verify-2.png + `__ptFinal`（boss 墨团巨像、arena、wave3） |
| Boss 条 / 血点 / 金币 / 经验 / 芯片 HUD | ✅ | 同上 |
| 升级三选一卡面 | ✅ | logs/wx-verify-3.png |
| 商店货架卡面（6 行+稀有度+价格+离开） | ✅ | logs/wx-verify-4.png |
| 死亡卡面 | ✅ | 上一轮 snap4（旅人倒下了+重新启程） |
| 装备/药水/金币结算 HUD | ✅ | logs/wx-verify-5.png |
| 药水手绘图标（无豆腐块） | ✅ | snap4/5 右下 |
| 网页版回归 | ✅ 4/4 组 111 项 | `npm run verify` |
| 触摸摇杆端到端 | ⚠️ 未真机验证 | 适配层 wx.onTouchStart→pointer/touch 已接，自检走 `__pt.move` |
| iOS / Android 真机 | ⚠️ 待扫码 | game.json 已开 iOSHighPerformance + iOSHighPerformance+ |

## 四、踩过的兼容坑（已修复，勿回退）

1. 运行时 `window` 为 getter-only 全局 → 直接赋值抛 TypeError；用 `installGlobal`（configurable 则替换，否则合并）。
2. `URLSearchParams` / `location` 缺失（game.js 顶层用）→ polyfill 模块必须先于 three/game 加载。
3. three r187 `render/setSize/setPixelRatio` 均为实例属性 → prototype patch 无效；用 onBeforeRender 捕获后包装实例。
4. `CanvasTexture` 必须拿**真 wx canvas**：包 El  wrapper 会致 texImage2D 上传失败、纸材质全黑。
5. `wx.env.USER_PATH` 在该运行时为 undefined → 快照 base64 落 storage 而非 writeFile。
6. automator 连接冻死小游戏线程；背景窗口 rAF 节流；close 打断异步编译 → 见第二节操作守则。

## 五、剩余风险与下一步

- **真机验收**：扫 `logs/wx-preview-qr.png`；重点看 iOS（高性能+模式）WebGL2/alphaHash 透明、帧率、触摸摇杆、WebAudio 出声。
- 商店/升级卡按钮命中区已实现（hud.hitTest），真机点按需确认手感。
- 衬线字体在 Android 真机可能回退 sans-serif；如需还原纸艺质感可 `wx.loadFont` 内置字体（包体 +几百 KB）。
- 发布合规（软著/备案/个人主体 IAA）见可行性报告第六节，与开发并行推进。
- 流量主/广告接入、存档（wx.setStorageSync）为后续迭代项，当前未接。

## 六、帧率展示与性能优化（2026-12-10 晚）

### 实时 FPS 展示（右上角，网页与打包版均常驻）

- 数据源：`js/game.js` 帧循环每 0.5s 统计 `this.fps`，写入 `#fps` 元素（`FPS n · ms`）。
- 网页：`index.html` 新增 `#fps` 纸片标签（右上角，竖屏也显示；`#hud-right` 下移到 44px 避让）。
- 小游戏：`platform/wx/hud.js` 在右上角绘制同内容标签（Canvas HUD 的一部分，随包发布）。

### 卡顿定位（实测，探针 `tools/perf-probe.mjs [gpu|swift]`）

| 环境 | 优化前稳态 | 优化后稳态 | 瓶颈结论 |
|---|---|---|---|
| 网页 · 硬件 GL（390×844@2x） | 60fps（step 1.1ms / render 0.7ms） | 60fps | 逻辑与渲染 JS 均非瓶颈 |
| 网页 · SwiftShader 软件 GL@1x | ~38fps（q0） | **54–58fps**（q0） | 填充率：MSAA 4x + 分辨率 |
| wx 模拟器（软件 GL + GL 桥 + HUD 合成pass） | 16.8–41fps（视场景） | 战斗 11–17 怪 24–31fps / 暂停 36–43fps | 同上 + 模拟器桥接 + 全屏 HUD 合成 + 怪物 drawcall |

分段计时证明 step/render 的 JS 侧均 ~1ms，卡顿来自 GPU/软件光栅填充与 drawcall，不是游戏逻辑。

### 已落地优化

1. **软件/低端识别关 MSAA**：`detectLowEnd()`（`WEBGL_debug_renderer_info` 读 renderer 串）+ wx 适配层按
   `benchmarkLevel` 预置 `__PT_NO_MSAA__ / __PT_DPR_CAP__ / __PT_LOW_END__`；硬件 GPU 不受影响。最大单项收益（+25%）。
2. **最低档 q0 内部分辨率 0.8**（`adaptQuality`）：填充率再降 ~36%（+15–20%）；HUD 文字层独立全分辨率，保持清晰。
3. **DPR 上限分档**：devtools 1 / 低端 1.5 / 其余 2。
4. **低端起步即 q1**（1024 阴影 + PCF），避免"先卡再降档"。
5. **实例缓冲增量上传**：`world.js` 用 `addUpdateRange/clearUpdateRanges` 只上传在用实例区间，
   替代每帧全量上传 MAX_TILES 容量（约 MB 级/帧 → 百 KB 级/帧），利好移动端带宽。
6. **HUD 重绘节流**：`hud.js` ClassList 仅在成员变化时 dirty；`game.js updatePointer` 位置/角度/标签
   不变不写 style——消除"指示箭头每帧触发 HUD 全量重绘+纹理上传"。

### 未做 / 剩余卡顿源（如实记录）

- 怪物/子弹为独立 mesh，30 怪时 drawcall 上百，软件 GL 下显著；实例化改造属大重构，未动。
- wx 模拟器另有 GL 桥接与 HUD 全屏合成 pass 开销，**模拟器帧率不代表真机**；真机（硬件 GPU）待扫码验收。
- 降档切换瞬间有 ~100ms 尖峰（阴影贴图 dispose + shader 重编译），一次性，未处理。

## 七、发布（体验版，仅成员可玩）

- 路线：`cli upload` v1.1.0 → MP 后台「版本管理 → 开发版本 → ∨ → 选为体验版本 → 提交」→ 下载体验二维码。
  **体验版免审核/免备案/免软著**；正式公开发布才需要备案+提审（见可行性报告）。
- 体验二维码：`logs/wx-trial-qr.png`（7 天有效，过期后台复取；体验版本长期有效）。
- 自动化脚本：`tools/wx-publish2.mjs`（独立 profile `logs/mp-profile` 持久化登录 + 独立 CDP 端口 9333）。
  坑：① 绝不 attach 现有浏览器（曾误连 UGit 的 9222）；② 小游戏后台登录判定用 URL `/wxamp/` 而非 sidebar 选择器；
  ③ 后台按钮需真实鼠标事件（`page.mouse.click` 坐标），`el.click()` 对 Vue 下拉无效；
  ④ 文案精确匹配：「选为体验版本」「提交」「下载二维码」；⑤ 页面加载慢，点击前等文本出现。
- 体验成员：管理员/开发者直接扫码可玩；加朋友走「成员管理 → 体验成员」。

## 八、画面与性能二轮优化（v1.2.0，2026-12-10 晚）

目标：战斗稳 60fps 且光效特效不缩水。方案来源（GitHub / 官方）：
- 微信官方 GPU instancing 文档（同材质同模型合批）：developers.weixin.qq.com/minigame/en/dev/guide/framework/render/optimize/instancing.html
- 微信官方渲染优化建议（阴影/光照/Instancing 取舍）：developers.weixin.qq.com/minigame/dev/guide/game-engine/unity-webgl-transform/Design/RenderOptimization.html
- three.js PR #32303：r18x 阴影现代化，PCF 改 Vogel disk + IGN 软采样（PCFSoftShadowMap 已移除）→ 小尺寸阴影贴图 + radius 即柔和软阴影
- 实例化粒子/对象池实践：github.com/zebbern/claude-code-guide（three-best-practices/object-pooling）、github.com/Hack23/blacktrigram（InstancedMesh 粒子 1000+ @60fps）
- 动态分辨率"像素预算"思路：github.com/threenativehq/threenative-engine PRD-228（实测帧时间驱动分辨率，而非手写常量）
- 选择性 bloom 指南（评估后未采用：额外 pass 吃填充率，与 60fps 目标冲突）：github.com/Keeno-Corp/paprika3d（threejs-selective-bloom）

### 已落地

1. **纸钉实例化**（shots.js）：≤120 发独立 Mesh → 1 个 InstancedMesh（含阴影 pass 1 call）；增量 updateRange 上传。
2. **血条实例化**（actors.js BarBatch）：每怪 2 call → 全场 2 call；世界空间 billboard 直接用相机四元数。
3. **接触阴影贴片实例化**（actors.js BlobBatch）：玩家+怪 1 call 软黑贴地，低画质关阴影时仍有落地感（画面增强）。
4. **纸片只接收不投影**（world.js）：阴影 pass 几何量减半。
5. **Vogel 软阴影**：512² + radius 2.5（r187 PCF 软采样），比 2048 硬阴影便宜 16 倍且更柔和（画面增强）。
6. **动态分辨率**（game.js applyRes/_ema）：帧时间 EMA 滞回控制（>16.2ms 降、<15.2ms 升，0.6–1.0），保 60 兜底。
7. **降档阈值提至 52fps**（原 34）：q2→q1(512 阴影/DPR1)→q0(关阴影/0.8 分辨率)，先保帧率再保画质。
8. **零 GC 对象池**：confetti/纸钉条目复用；子弹命中 Set→数组。
9. **光晕增强**：lantern 光池 scale 4.2→5.0、夜间 opacity 0.34+0.3n→0.4+0.38n（画面增强）。
10. `?nomsaa=1` URL 开关供对照实验/手动降档。

### 实测（20 怪+Boss 持续高压战斗，tools/perf-probe.mjs combat）

| 环境 | 优化前 | 优化后 |
|---|---|---|
| 网页 SwiftShader（软件 GL 最坏情形） | 51.5fps | **59.7fps（min 58.4）** |
| wx 模拟器战斗 | 24–31fps | **52–60fps（稳态 59.4）** |
| 网页硬件 RTX 4060 Ti | 57.3fps | 57.5fps（见下） |
| 战斗 drawcall（软件 GL q0） | ~40 | ~35–43（含血条/贴片批次） |

### 如实声明

- 桌面硬件战斗恒定 57.5fps：JS step 1.2ms / render 0.8ms，阴影/MSAA/分辨率/dsf/headless/GC/探针开销逐一排除后仍不变，
  判定为本机合成/驱动层固定 ~2.5fps 开销（非项目代码）；软件 GL 与 wx 模拟器已达 59–60。
- 真机（手机 GPU）未验证：扫 v1.2.0 体验码实测；动态分辨率+分档会按设备自适应。
- 降档/刷怪瞬间仍有一次性尖峰（快照曾捕到 FPS 17），稳态不受影响。
- 未做：怪物本体实例化（多部件动画重构风险大）、bloom 后处理（填充率冲突）——若真机仍不达标再评估。

## 九、v1.2.1 高清优先 + 真机启动诊断（2026-12-10 夜）

用户反馈：画面糊 + 手机扫码加载不进。
- **糊的根因**：v1.1/v1.2 的动态分辨率地板 0.6 + q0 降 DPR(0.8/1.5) 在真机上过度降质。
- **高清优先策略**：真机 DPR 全量（≤2）、q0 只关阴影不降 DPR、分辨率地板 0.85 仅作最后兜底（>18.5ms 才降）；
  中档 q1 阴影 30Hz 更新省一半阴影 pass；软件渲染环境（模拟器/SwiftShader，`__PT_SOFTWARE__`）地板 0.6 保帧率（仅开发环境）。
- **真机黑屏诊断**：启动 `wx.showLoading` 进度提示；`__bootError`/`wx.onError` → `wx.showModal` 原生弹窗显示错误（请用户截图）；
  WebGL2 预检缺失时弹窗给出微信版本/iOS 模式指引。**预检 canvas 必须在 mainCanvas 之后创建**（首块 canvas 上屏规则）。
- **polyfill 安全安装**：`location`/`URLSearchParams` 改 safeInstall（赋值→defineProperty→合并），
  规避真机 getter-only 全局导致整包崩溃（疑似 v1.2.0 真机黑屏根因之一）。
- 体验版已重设到 v1.2.1，二维码 `logs/wx-trial-qr.png` 已更新。
- 待用户反馈：机型/微信版本/弹窗报错截图 → 定位真机加载失败根因（候选：iOS 普通模式无 WebGL2 → 需 three r162 WebGL1 回退包）。

### 真机根因已定位（v1.2.5 诊断包截图，2026-12-10 夜）

- 设备：Android 17 / PTP-AN70 / 微信 8.0.80 / Adreno 830 / 366×800 dpr3.5；**WebGL2 正常**。
- 缺失全局：`URLSearchParams`、`location`、**`performance`**（三者均 undefined）。
- **根因：`performance` undefined → game.js 构造期 `performance.now()` ReferenceError → 启动即死**；
  旧版无看门狗/弹窗故表现为"转圈满卡死"。polyfill 已补 performance（单调毫秒基）+ cancelAnimationFrame。
- 诊断包方法可复用：`node tools/build-wx.mjs --diag` 上传 3KB 纯探测包，屏幕直印设备/能力矩阵。
- v1.2.6 = 正式包 + performance polyfill；iOS 高性能模式仍关闭（待 iOS 真机另行验证）。

## 十、v1.3.0 体验反馈轮（2026-12-10 夜）

用户真机反馈五项，全部落地：
1. **FPS 表改瞬时**：`FPS n · ms · jump k`（4Hz 刷新；jump=过去 1s 内 dt>25ms 的帧数），能直接看出卡顿跳变。
2. **石碑圈地镜头降低**：cine dist 28→20、pitch 0.98→0.80、偏移 -13→-9。
3. **卡顿根因优化**：敌人几何按种类缓存（原先每次刷怪重建几何+上传 GPU=尖峰源）；
   小怪按种类 InstancedMesh 合批（闪白用 instanceColor 提亮）；每帧 `new Vector3`(sunDir) 改模块常量。
   实测硬件 GL 战斗 **60fps 满帧（min 60）**，drawcall 65→51；软件 GL drawcall 43→26。
4. **树不挡路**：COLLIDE 移除 tree/blossom/pine/snowpine；**房子减量**（权重 0.5/0.25/0.3 → 0.16/0.1/0.12）
   且**可搜刮**：靠近未搜刮房子出「搜刮房子」按钮（空格同效），给 15–34 金币 + 概率药水/装备，一次性。
5. **遮挡半透观感**：alphaHash 渐变带加宽、最低不透明度 0.22→0.10、近玩家圈 0.3→0.15 起，渐变更柔和。

回归 4/4 组 111 项 PASS。模拟器软件 GL 瞬时值仍偏低（开发环境，非用户目标设备）。

## 十一、v1.4.0 代码整理 + shader 预热（2026-12-10 夜）

- **拆分 God class**：game.js 2132 → 1393 行；新增 5 模块：
  `js/audio.js`（AudioSys：音效/音乐，含微信 connect 非标准注释）、`js/camera.js`（运镜+昼夜灯光）、
  `js/hud.js`（DOM HUD/小地图/边缘指示）、`js/input.js`（键鼠/开关/房子搜刮）、`js/debug.js`（自检钩子）。
  Game 保留状态机/编排/场景内容，方法改一行委托，外部调用点（actors/bosses/rogue/自检）零改动。
- **shader 预热**：boot 期用 `renderer.compileAsync(scene, camera)`（three r152+，本地 r187 验证存在）
  预编译敌人几何+闪白材质，消除首战 shader 编译尖峰（jump 来源之一）。
- 调研说明：web_search 因 DeepSeek 搜索端点 402（余额不足）不可用，改以本地 vendor 验证 API + 已知仓库：
  compileAsync（mrdoob/three.js）、Spector.js 帧捕获（BabylonJS/Spector.js，建议后续用于 drawcall 诊断）、
  EXT_disjoint_timer_query GPU 计时（候选：区分 GPU/CPU 瓶颈再调分辨率）、实例分块 frustum culling（候选）。
- 回归 4/4 组 111 项 PASS；gpu 战斗 60fps 满帧保持；wx 自检 PASS；v1.4.0 已上传体验版。

## 十二、v1.4.2 场景空修复（2026-12-10 夜，用户反馈"场地空空"）

- **根因**：v1.3.1 的流式限流扫描从外环 `dz=-R` 起迭代，每扫描 8 块配额被远侧行用完，
  **玩家近处行永远轮不到**；移速快时流式追不上 → 玩家周围无纸片无立牌（"空场景"）。
- **修复**：扫描改**近优先环状迭代**（|dz|/|dx| 升序）+ 配额提至 80/扫描（仍摊平尖峰）；
  内容零删减（树/草/花/岩石/风车权重未动，房子维持用户要求的稀有+可搜刮）。
- **回退稳定槽位**：该优化在部分驱动/真机上立牌实例不渲染（强制矩阵也不显示），
  回退每帧全量重写（实测 ~1ms，可接受）；走路卡顿的真因是流式饿死+生成尖峰，已由近优先+限流解决。
- 验证：web 场景 460 纸片/近处 111 块全展开/199 立牌实例；回归 4/4 PASS；wx 自检 PASS；v1.4.2 已上传。
- 教训：**性能优化不得以删减内容或牺牲正确性为代价**；实例化优化需真机/多驱动验证后再上。