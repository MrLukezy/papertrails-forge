# 「纸径 · 墨潮」迁移微信小游戏可行性调研报告

- 日期：2026-12-10
- 调研对象：`D:\papertrails`（three.js r187 网页肉鸽游戏，v1.1.0）
- 调研方式：项目代码盘点 + 微信官方文档 / 社区资料检索（2025–2026 年资料优先）
- 性质说明：标注【事实】的内容来自代码或官方文档；标注【判断】的内容是基于分析的估计，未经真机验证。

---

## 一、执行摘要（结论先行）

**可以迁移，推荐「保留 three.js + 平台适配层 + Canvas 重绘 HUD」路线（方案 A）。**

- 本项目是迁移微信小游戏的**理想体型**：纯程序化资源（零图片 / 零音频文件 / 零网络请求）、业务代码仅 ~188KB、压缩后整包预计 ~1MB，远低于主包 4MB 限制。
- **最大的工作量不是 3D 渲染，而是 DOM HUD 重写**：小游戏没有 DOM/BOM，`index.html` 里 593 行 HTML/CSS 界面（血条、Boss 条、升级三选一、商店、药水栏、摇杆视觉等）必须改用 Canvas 绘制。
- **最大的技术风险是 iOS 的 WebGL2**：three.js r187 只支持 WebGL2；微信 iOS 普通模式只有 WebGL1，必须开高性能模式（iOS 15+）或高性能+模式（iOS 14+、微信 ≥8.0.45）。官方对高性能+模式只背书 Unity/Cocos/Laya，three.js 属于「其他引擎，建议充分验证后发布」——**所以第一步必须是 1–2 天的真机 POC**。
- **发布合规**：个人主体可发「休闲游戏 + 纯广告变现（IAA）」，不需要版号，但需要软著（常规约 60 天）+ 自审自查报告 + 小游戏备案；内购（IAP）必须企业主体 + 版号 + 软著，个人主体完全不可用。
- 工程量估计【判断】：POC 1–2 天；完整迁移约 **8–15 人天**（HUD 重写占一半）；合规材料走日历时间，可与开发并行。

---

## 二、调研背景与目标

用户问题：当前项目能否迁移到微信小游戏。需要回答三件事：

1. 技术上能不能跑（渲染、输入、音频、UI、包体）；
2. 工程上要改多少、怎么改最省；
3. 发布上有什么门槛（主体、资质、变现）。

默认假设：目标是「微信里能玩、能传播」，变现以广告为主；若目标是重度商业化内购，见第六节合规部分的企业主体路线。

---

## 三、项目现状盘点【事实，均来自代码】

| 维度 | 现状 | 对迁移的影响 |
|---|---|---|
| 引擎 | three.js **r187**（`vendor/three.core.js` REVISION='187'），WebGL2-only（r163 起移除 WebGL1） | iOS 必须高性能/高性能+模式，或降级 three 到 r162 |
| 渲染特性 | `WebGLRenderer({antialias:true})`、PCFSoftShadowMap、**2048×2048 阴影贴图**、pixelRatio≤2、sRGB 输出（`js/game.js:69-74,100`）；`alphaHash` + `onBeforeCompile` 注入 `instanceAlpha` 自定义 shader（`js/world.js:172-188`）；InstancedMesh 上限 1100/类 | 中低端机偏重，需降档开关；自定义 shader 是 POC 必验项 |
| 资源 | **全程序化**：纸纹/光晕用 `document.createElement('canvas')` 现画（`js/geo.js:96,132`），音效用 WebAudio 振荡器/噪声合成（`js/game.js:437-484`），无图片、无音频文件、无字体文件 | 包体极小；canvas 创建需映射到 `wx.createCanvas`；WebAudio 需映射到 `wx.createWebAudioContext` |
| 网络/存储 | 无 fetch/XHR/WebSocket，无 localStorage（grep 全库确认） | 零网络适配成本；后续加存档用 `wx.setStorageSync` |
| 模块 | 原生 ES Modules + importmap（`index.html:479-481`），无打包器 | 需 esbuild/rollup 打成单文件，不赌小游戏运行时的 ESM 支持 |
| HUD/UI | **全 DOM**：`index.html` 593 行（含 ~470 行 CSS），`js/game.js` 大量 `getElementById/innerHTML/createElement/classList`（15,204,244,262,291,1128,1176,1217 行等）；另有独立 2D 地图 canvas `#mapcv` | **最大工作量**：全部改 Canvas 绘制；小游戏只有第一块 canvas 上屏，地图/ HUD 需画进主 canvas 或离屏 canvas 合成 |
| 输入 | pointer + touch 事件挂 DOM（`js/joystick.js:53-61`），键盘/鼠标为桌面兜底（`js/game.js:367-378`） | 映射 `wx.onTouchStart/Move/End/Cancel`；键盘逻辑直接裁掉 |
| 窗口 | `window.innerWidth/innerHeight/devicePixelRatio/resize`（`js/game.js:70,179,282,1399,1795`） | 映射 `wx.getWindowInfo()` + `wx.onWindowResize` |
| 代码体积 | `js/` 合计 ~188KB；vendor three 未压缩 2.08MB（压缩后约 0.7MB）【判断：压缩比为估计值】 | 整包 ~1MB ≪ 主包 4MB，无需分包 |
| 自检 | `tools/verify.mjs` 四组 111 项（puppeteer-core 驱动网页） | 网页版保留即可继续守护核心逻辑；小游戏端需另做真机/自动化回归 |

---

## 四、微信平台能力核对【事实，来自官方文档/检索】

| 能力 | 结论 | 来源 |
|---|---|---|
| WebGL2 · Android | 微信 8.0.24（2022 年中）起支持，2022.12 用户占比 >85% | [WebGL2.0 渲染支持说明](https://developers.weixin.qq.com/minigame/dev/guide/game-engine/unity-webgl-transform/Design/WebGL2.html) |
| WebGL2 · iOS 普通模式 | 不支持（仅 WebGL1） | 同上 + [高性能+模式](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance-plus.html) |
| WebGL2 · iOS 高性能模式 | iOS 15 起支持；部分 iOS 版本有 WebGL2 渲染异常 | 高性能+模式文档 |
| WebGL2 · iOS 高性能+模式 | **iOS 全版本支持**（系统 ≥14、微信 ≥8.0.45）；GPU 占用降 30%、进程内存降 100–150MB；官方明示「对 Unity 快适配、Cocos、LayaAir 适配较好，**其他引擎建议充分验证后发布**」 | 高性能+模式文档 |
| 包体 | 主包 ≤4MB；主包+所有分包 ≤30MB；单个普通分包不限 | [分包加载](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html) |
| WebAudio | `wx.createWebAudioContext`，基础库 **2.19.0+**，API 与 Web 对齐（createOscillator/createGain/createBuffer/createBiquadFilter 均有） | [wx.createWebAudioContext](https://developers.weixin.qq.com/minigame/dev/api/media/audio/wx.createWebAudioContext.html) |
| DOM/BOM | 完全不支持；官方提供 Adapter 机制（weapp-adapter 模拟 window/document/canvas/Image 等） | [Adapter](https://developers.weixin.qq.com/minigame/dev/guide/runtime/adapter.html)、[跨环境适配实践](https://blog.gitcode.com/129f378083eac3d7c9918d0677e1a7b5.html) |
| UI 引擎 | 官方 [minigame-canvas-engine](https://github.com/wechat-miniprogram/minigame-canvas-engine)：XML 模板 + Flex 布局 + 事件，渲染到 canvas，可大幅降低 HUD 重写成本 | [快速入门](https://wechat-miniprogram.github.io/minigame-canvas-engine/overview/guide.html) |
| three.js 适配生态 | 官方 threejs-miniprogram 较旧；社区有 [r170 适配版](https://github.com/ChinaCaesar/threejs-miniprogram-170)（2025-01）；通用做法是 weapp-adapter + 标准 three 打包 | GitHub |
| IAP（内购）资质 | **版号（网络游戏出版物号核发单）+ 软著**，均必填 | [资质审核-IAP](https://developers.weixin.qq.com/minigame/introduction/guide/zzsh-iap) |
| 备案 | 单机游戏完成「小游戏备案」即可发布上线，后续完善「小程序备案」；名称/主体全程一致 | [小游戏备案](https://developers.weixin.qq.com/minigame/introduction/guide/nrjs) |
| 个人主体 | 只能休闲游戏类目 + 纯广告（IAA）；**不能开虚拟支付**；纯广告需同时满足：无内购 + 软著 + 自审自查报告 + ICP 备案；软著个人可办，常规约 60 日 | [发布流程（官方）](https://developers.weixin.qq.com/minigame/introduction/gamemaker/minigame/release.html)、[个人主体全流程（第三方，2026-08）](https://www.cnblogs.com/behavioursblogs/articles/22809959)、[开发指南（腾讯云社区）](https://cloud.tencent.cn/developer/article/2737436) |

> 注：个人主体「纯广告免版号」的细则来自第三方整理（与官方备案/IAP 文档交叉一致），提审前以 MP 后台「资质管理」页实际要求为准。【判断】

---

## 五、方案分析

### 方案 A：保留 three.js，加平台适配层 + Canvas HUD（推荐）

做法：
1. **构建**：esbuild 把 `js/` + vendor 打成单文件 `game.js`（IIFE/CJS），配 `game.json` / `project.config.json`，微信开发者工具直接跑。
2. **适配层**（自写薄适配 ~200–300 行，或 weapp-adapter 打底）：
   - `document.createElement('canvas')` → `wx.createCanvas()`（第一块上屏给 WebGL，其余离屏给纸纹/光晕/HUD）；
   - `window.innerWidth/Height/devicePixelRatio` → `wx.getWindowInfo()`；resize → `wx.onWindowResize`；
   - `AudioContext` → `wx.createWebAudioContext()`（现有 tone/noise 合成代码几乎零改动）；
   - touch：`wx.onTouchStart/Move/End/Cancel` → 喂给 `js/joystick.js` 现有逻辑；键盘/鼠标兜底裁掉。
3. **HUD 重写**（最大头）：把 `game.js` 里的 DOM 操作收敛成一个 HUD 接口，网页版保留 DOM 实现，小游戏版用 Canvas 2D 实现。两个子选项：
   - A1：手写 Canvas 2D 绘制（纸片标签、血点、进度条、卡片、按钮命中检测）——控制力最强，工作量 4–7 人天【判断】；
   - A2：用官方 minigame-canvas-engine 写 XML+Flex 模板，渲染到离屏 canvas，再作为纹理合成进 three 的正交叠加场景——布局/事件省事，但要学一套模板语法并验证合成开销，工作量 3–5 人天【判断】。
4. **渲染降档**：阴影 2048→1024、pixelRatio 上限 1.5、低端机可关 MSAA/软阴影（`game.js:1439-1448` 已有降档雏形），按 `wx.getDeviceInfo().benchmarkLevel` 分档。
5. **双端共存架构**：`js/` 核心逻辑（world/rogue/shots/bosses/gear…）双端共享，平台差异隔离在 `platform/web` 与 `platform/wx`；现有 111 项网页自检继续跑，小游戏端补真机回归。

- 核心优势：玩法代码 ~90% 原样复用；包体 ~1MB 秒开；网页版不受影响、随时可回退。
- 主要局限：HUD 重写无法避免；iOS 依赖高性能+模式且官方不背书 three.js，需 POC 兜底；纸艺 CSS 质感（衬线字体、内阴影、微旋转、过渡动画）要在 canvas 里手工还原，Android 衬线中文字体可能缺失（可 `wx.loadFont` 内置一个字体文件，几百 KB）。
- 适用：本项目这种「代码量小、资源全程序化、已验证玩法」的独立游戏。

### 方案 B：Cocos Creator 3.x 重写

- 核心优势：微信小游戏一等公民（官方背书高性能+模式），内置 UI/动画/粒子系统，长期商业化运营工具链最全。
- 主要局限：**全部玩法重写**（~188KB JS ≈ 6000+ 行逻辑 + 五只 Boss 打法 + 肉鸽数值），估计 1–2 个月【判断】；纸艺渲染风格要在 Cocos 里重做。
- 适用：方案 A 的 POC 失败（iOS 渲染兼容性无法解决），或确定要长期重度运营、扩团队。
- 不适用：当前「先上微信验证」的目标——成本收益不匹配。

### 方案 C：小程序 web-view 套壳 —— 不可行

游戏必须走小游戏形态；个人主体小程序不能用 web-view，且套壳网页游戏过不了游戏类目审核，性能也差。直接排除。

### 横向对比

| 维度 | A：three.js 适配 | B：Cocos 重写 | C：web-view |
|---|---|---|---|
| 玩法复用率 | ~90%【判断】 | 0% | 100% |
| 工程量【判断】 | 8–15 人天 | 1–2 个月 | — |
| iOS 兼容性 | 需高性能+模式 + POC 验证 | 官方背书 | 差 |
| 包体 | ~1MB | 引擎 runtime ~2–4MB | 不合规 |
| 长期运营工具链 | 一般（自己搭） | 最全 | — |
| 结论 | **推荐** | 备选（POC 失败时） | 排除 |

---

## 六、工作量与里程碑（方案 A）【判断，均为估计】

| 阶段 | 内容 | 估时 |
|---|---|---|
| M0 POC | 最小 three 场景 + alphaHash 自定义 shader + WebAudio + 触摸，微信开发者工具 + **iOS/Android 真机**各验一遍（开高性能+模式） | 1–2 天 |
| M1 跑通 | esbuild 管线 + 适配层 + 游戏主循环在真机跑起来（先用占位 HUD） | 1–2 天 |
| M2 HUD | Canvas HUD 全量（血条/Boss 条/升级卡/商店/药水/摇杆/地图/横幅/结算卡）+ 竖屏适配 | 4–7 天 |
| M3 调优 | 渲染分档、帧率/内存实测（目标：中端机 30fps+、iOS 高性能+内存达标）、字体、安全区 | 1–2 天 |
| M4 回归 | 真机全流程（五折通关/商人/解谜/昼夜）+ 网页版 111 项自检不回归 | 1–2 天 |
| 合规（并行） | 软著申请（常规 ~60 日，可加急）、自审自查报告、小游戏备案、注册个人主体小游戏账号 | 日历时间 2–3 个月，与开发并行 |

**POC 通过标准**：iOS（高性能+）与 Android 真机上，自定义透明 shader 渲染正确、60 秒战斗场景帧率 ≥30、无 WebGL 报错、WebAudio 出声、触摸摇杆可用。任一不达标 → 先试 three 降级 r162（WebGL1）复测；仍不行 → 转方案 B。

---

## 七、风险与应对

| 风险 | 等级 | 应对 |
|---|---|---|
| iOS WebGL2 兼容性（官方不背书 three.js） | 高 | M0 POC 前置；兜底降级 three r162（WebGL1，alphaHash/InstancedMesh 均可用，需回归验证）；再兜底 Cocos |
| HUD 重写工作量失控 | 中 | 先做「能玩」的最小 HUD（血/波次/升级卡/摇杆），商店/地图/横幅二期补；或直接用 minigame-canvas-engine |
| 中低端机性能（2048 阴影+MSAA+DPR2） | 中 | benchmarkLevel 分档：阴影 1024/关软阴影、DPR≤1.5、关 MSAA；现有降档逻辑可复用 |
| 纸艺视觉还原度（CSS 质感→canvas） | 中 | 接受适度简化；衬线字体用 wx.loadFont 内置；卡片过渡用 tween 手写 |
| 审核类目/内容 | 低 | 休闲游戏类目；美术是纸+墨、无血腥表述，内容风险小；名称/主体与备案全程一致 |
| 个人主体不能内购 | 确定限制 | 变现只走 IAA（激励视频：复活/双倍金币；Banner/插屏）；流量主开通有累计用户门槛（以 MP 后台为准）；要内购只能企业主体+版号 |

---

## 八、结论与建议

1. **推荐方案 A**：保留 three.js，薄适配层 + Canvas HUD，双端共享核心逻辑。核心理由：项目资源全程序化、逻辑层干净，迁移成本集中在 HUD 一处，8–15 人天可上线体验版。
2. **先做 M0 POC 再投入全量**（1–2 天）：iOS 高性能+模式下 three r187 的真实表现是唯一决定性不确定点，官方文档无法替我们回答。
3. **合规立即并行启动**：软著周期最长（~60 日），今天就该提交申请；账号注册选个人主体 + 休闲游戏类目。
4. **备选触发条件**：POC 中 iOS 渲染异常且降级 r162 无效 → 转 Cocos Creator 重写（方案 B）。
5. 下一步行动（按顺序）：
   - ① 注册小游戏账号（个人主体）+ 提交软著；
   - ② 建 `platform/wx` 目录 + esbuild 管线，跑 M0 POC；
   - ③ POC 通过后按 M1→M4 推进，网页版保持可玩、111 项自检常绿。

---

## 九、未验证项（诚实声明）

- three r187 在微信小游戏（尤其 iOS 高性能+）的实际渲染兼容性、帧率、内存：**未验证**，需 M0 真机 POC。
- 压缩后包体 ~1MB：压缩比为估计值，需 esbuild 实际打包确认。
- minigame-canvas-engine 离屏渲染 + three 纹理合成的开销：未验证，A2 路线需先做小样。
- 个人主体纯广告免版号的最新细则：来自第三方整理，提审前以 MP 后台「资质管理」为准。
- 流量主开通的具体用户数门槛：未在本次调研中核实官方原文，以 MP 后台为准。

## 十、参考资料

- [高性能+模式（微信官方）](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance-plus.html)
- [WebGL2.0 渲染支持说明（微信官方）](https://developers.weixin.qq.com/minigame/dev/guide/game-engine/unity-webgl-transform/Design/WebGL2.html)
- [分包加载（微信官方）](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)
- [wx.createWebAudioContext（微信官方）](https://developers.weixin.qq.com/minigame/dev/api/media/audio/wx.createWebAudioContext.html)
- [资质审核-IAP（微信官方）](https://developers.weixin.qq.com/minigame/introduction/guide/zzsh-iap)
- [小游戏备案（微信官方）](https://developers.weixin.qq.com/minigame/introduction/guide/nrjs)
- [发布流程（微信官方）](https://developers.weixin.qq.com/minigame/introduction/gamemaker/minigame/release.html)
- [Adapter（微信官方）](https://developers.weixin.qq.com/minigame/dev/guide/runtime/adapter.html)
- [minigame-canvas-engine（微信官方 GitHub）](https://github.com/wechat-miniprogram/minigame-canvas-engine) / [快速入门](https://wechat-miniprogram.github.io/minigame-canvas-engine/overview/guide.html)
- [threejs-miniprogram-170（社区 r170 适配）](https://github.com/ChinaCaesar/threejs-miniprogram-170)
- [个人主体 Unity 小游戏发布全流程（第三方，2026-08）](https://www.cnblogs.com/behavioursblogs/articles/22809959)
- [微信小游戏完整开发指南（腾讯云社区，2026-09）](https://cloud.tencent.cn/developer/article/2737436)
- [微信小游戏适配实践（gitcode 博客，2026-03）](https://blog.gitcode.com/129f378083eac3d7c9918d0677e1a7b5.html)