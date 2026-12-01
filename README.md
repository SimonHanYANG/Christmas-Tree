# 🎄 思思宝宝圣诞快乐 · 互动圣诞树

手势互动的 3D 圣诞树：圣诞老人驾驯鹿雪橇绕树飞行、漫天飘雪、拍立得照片可逐一展示。

| FORMED · 聚合成树 | UNLEASHED · 混沌散落 | 照片展示 · 捏合翻页 |
| --- | --- | --- |
| ![formed](docs/preview-formed.png) | ![chaos](docs/preview-chaos.png) | ![showcase](docs/preview-showcase.png) |

![stack](https://img.shields.io/badge/React%2019-61DAFB?style=flat-square&logo=react&logoColor=03100a)
![three](https://img.shields.io/badge/Three.js%20(R3F)-03100a?style=flat-square&logo=threedotjs&logoColor=e0b95f)
![ts](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)

## ✨ 特性

| 模块 | 实现 |
| --- | --- |
| **状态机** | `CHAOS`（混沌散落）⇄ `FORMED`（聚合成树），弹簧积分驱动，带轻微过冲的"物理呼吸感" |
| **双坐标系统** | 每个元素同时持有 `ChaosPosition`（球形空间随机坐标）与 `TargetPosition`（圆锥树形目标坐标），`useFrame` 中逐帧插值 |
| **针叶系统** | 26,000 颗 `THREE.Points` + 自定义 GLSL `ShaderMaterial`（顶点内插值、漂浮噪声、树冠摇曳） |
| **装饰物** | `InstancedMesh` 优化：礼物盒 ×120（重·树脚礼物堆 + 树身礼盒）、彩球 ×170（轻）、点缀灯光 ×820（极轻），各自拥有**物理推力权重**，轻者先行、重者滞后 |
| **拍立得装饰** | 24 张程序化生成的宝丽来照片（Canvas 2D 绘制，含金框、题字、胶片颗粒），成树时缠绕树身，混沌时四散翻飞 |
| **照片展示** | 散开态下「👌 拇指食指捏一下」**展示一张、再捏一下换下一张**；展示大图采用**纯正拍立得相框**（白相纸 + 细金边 + 题字） |
| **圣诞老人雪橇** | 🎅 圣诞老人驾两头驯鹿（含红鼻子鲁道夫）绕树飞行，几何体拼装 + 环游/起伏/侧倾/马蹄奔腾动画 |
| **飘雪天气** | 2,200 颗 GPU 粒子雪（顶点着色器循环下落 + 微风摇曳），独立于视角旋转 |
| **手势交互** | MediaPipe HandLandmarker：**🖐 五指张开 = 散开**、**🖐 五指捏合 = 聚合（收起照片）**、**👌 捏一下 = 展示照片 / 下一张** |
| **后期处理** | Bloom（阈值 0.8 / 强度 1.2 / mipmap blur）+ Vignette，ACES Filmic 色调映射 |
| **场景** | 相机 `[0, 4, 20]`、Lobby HDRI 环境光、高光反射地台、金色尘埃、渐变天幕 |

## 🚀 运行

```bash
npm install
npm run dev        # http://localhost:5180
```

> 也可通过 URL 直达指定形态：`http://localhost:5180/#chaos`（混沌）、`/#formed`（成树）。

```bash
npm run build      # 生产构建（含 tsc 类型检查）
npm run preview    # 预览生产构建
npm run typecheck  # 仅类型检查
```

## 🖐 手势操作

| 手势 | 效果 |
| --- | --- |
| 🖐 五指张开（指尖散开） | 圣诞树**散开** —— 崩解为球形混沌空间，元素按权重四散 |
| 🖐 五指捏合（指尖聚拢） | 圣诞树**恢复** —— 所有元素沿双坐标插值重新聚合成树（同时收起照片） |
| 👌 拇指+食指捏一下（散开态） | **展示一张照片**（拍立得大图悬浮视点前）；**再捏一下 = 下一张**，循环往复 |

> 捏合是**点按式**（捏下触发一次、松开蓄势），不会因为捏住不放而连发；
> 「五指捏合」与「拇指食指捏合」通过**指尖聚拢度**区分，互不误触。

> 首次使用请在页面右下角点击 **Enable ✋** 授权摄像头。若无摄像头 / 权限被拒，
> 可使用 **✊ Form Tree / ✋ Unleash / 🖼 展示照片** 按钮、`空格` `←/→` `N` `P` `Esc` 键或直接**点击树上的相片**完整体验全部效果。

其他交互：鼠标拖拽自由观察、滚轮缩放。深链直达：`#photo3` 展示第 3 张照片、`#chaos` 混沌态。

## 🏗 架构

```
src/
├── state/anim.ts              # 状态机核心：弹簧进度、权重错峰插值 elementProgress()
├── lib/
│   ├── random.ts              # 确定性随机（mulberry32）+ 球形空间采样
│   ├── tree.ts                # 双坐标数据生成（圆锥目标 × 球形混沌）
│   └── polaroidArt.ts         # 程序化拍立得照片纹理（Canvas 2D）
├── hooks/useHandTracking.ts   # MediaPipe 手势识别 + 手掌位置追踪
└── components/
    ├── Experience.tsx         # Canvas 装配、弹簧 Ticker、手势视角控制
    ├── Foliage.tsx            # 针叶粒子（Points + ShaderMaterial）
    ├── Ornaments.tsx          # 装饰物 InstancedMesh（礼盒/彩球/灯光）
    ├── Polaroids.tsx          # 拍立得照片装饰
    ├── StarTopper.tsx         # 星标顶饰 + 树干
    ├── Atmosphere.tsx         # Lobby HDRI、灯光、反射地台、天幕
    ├── PostFX.tsx             # Bloom + Vignette
    └── Overlay.tsx            # 奢华 HUD（玻璃拟态 + 渐变金字）
```

### 权重错峰插值（核心公式）

```ts
// state/anim.ts
elementProgress(weight, spread = 0.32)
//  weight 1.0  → 礼物盒：起步晚、归位迟缓（重）
//  weight 0.55 → 彩球：适中（轻）
//  weight 0.08 → 点灯：几乎瞬时响应（极轻）
```

## 📜 技术栈

React 19 · TypeScript · React Three Fiber 9 · Drei 10 · @react-three/postprocessing ·
three.js · MediaPipe Tasks-Vision · Tailwind CSS 4 · Vite 6
