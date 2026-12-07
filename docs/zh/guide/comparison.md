# 对比

Viso 和另外三个 Rust UI 框架的对比：[Makepad](https://github.com/makepad/makepad)、[Rune](https://github.com/anomalyco/rune) 和 [Native Shell（NSH）](https://github.com/longbridge/nsh)。前半部分是实测：同样的场景在每个框架里各写一遍，在同一台机器上跑。后半部分对比功能。

每个框架都按它自己的用户会写的方式来实现，用它提供的最快的公开 API，而不是硬套一种统一写法。四个框架都还年轻、变化很快，所以这些数字只代表下面列出的版本，不是最终结论。

## 怎么测的 {#how-it-was-measured}

| | |
|---|---|
| 机器 | Apple silicon Mac，macOS 27.2 |
| 显示器 | 165 Hz，2560x1600, 1× scale |
| 构建 | release：opt-level 3、thin LTO、一个 codegen unit、去掉符号、系统分配器 |
| 次数 | 每个框架每个场景跑 3 次，交错进行；表中是最小值和中位数 |
| 版本 | Viso `aee9b41b`（UI）和 `b95b1751`（渲染）、Makepad `2b6b6b996`、Rune `f3713f11d`、NSH `9c7c67df3` |

每个应用在构建 UI 的线程上，每次更新或每帧调用同一个小 harness 一次。它读取进程和该线程的 CPU 时间、墙钟时间和内存峰值，最后打印一行结果。进程 CPU 包括框架跑的所有线程：渲染、合成和文字都算在内。测量时窗口保持在最前，机器上没有别的负载。

## UI 更新 {#ui-updates}

一次状态变化的开销，包括它引起的那一帧。计时器每 30 ms 触发一次并改点东西；先热身 120 次，再测 600 次。

| 场景 | 每 30 ms 改什么 |
|---|---|
| `noop` | 什么都不改：计时器触发，但不改任何 state |
| `counter` | 一个标签的文字 |
| `list` | 一个 10,000 行的虚拟列表向下滚一行 |
| `dash-one` | 600 个格子的网格；只改标题的文字 |
| `dash-all` | 同一个网格；每个格子和标题的文字都改 |

### 每次更新的进程 CPU（ms，最小 / 中位数） {#process-cpu-per-update}

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `noop` | 0.69 / 0.70 | 0.13 / 0.14 | 0.12 / 0.12 | **0.06 / 0.06** |
| `counter` | 2.18 / 2.22 | 3.08 / 3.10 | 1.93 / 1.94 | **0.99 / 1.00** |
| `list` | 2.36 / 2.38 | 2.77 / 2.78 | 2.73 / 2.83 | **2.21 / 2.21** |
| `dash-one` | 2.53 / 2.55 | 6.40 / 6.43 | 3.60 / 3.61 | **0.84 / 0.87** |
| `dash-all` | **7.50 / 7.67** | 11.88 / 12.14 | 9.23 / 9.75 | 13.43 / 13.56 |

### 每次更新的 UI 线程 CPU（ms，最小 / 中位数） {#ui-thread-cpu-per-update}

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `noop` | 0.50 / 0.51 | 0.08 / 0.08 | 0.11 / 0.11 | 0.06 / 0.06 |
| `counter` | 1.16 / 1.18 | 1.70 / 1.71 | 1.12 / 1.12 | 0.52 / 0.52 |
| `list` | 1.34 / 1.35 | 1.33 / 1.35 | 1.96 / 2.04 | 0.64 / 0.65 |
| `dash-one` | 1.51 / 1.52 | 5.03 / 5.08 | 2.83 / 2.84 | 0.43 / 0.44 |
| `dash-all` | 5.94 / 6.00 | 11.32 / 11.59 | 8.64 / 9.08 | 4.34 / 4.39 |

### 更新间隔和内存峰值（中位数） {#interval-and-memory}

30 ms 的计时器应该每 30 ms 触发一次；间隔更长，说明框架送达晚了。

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `noop` | 30.3 ms, 101 MiB | 31.8 ms, 166 MiB | 31.7 ms, 99 MiB | 31.8 ms, 106 MiB |
| `counter` | 30.3 ms, 102 MiB | 32.1 ms, 172 MiB | 30.5 ms, 100 MiB | 31.7 ms, 106 MiB |
| `list` | 30.3 ms, 103 MiB | 31.8 ms, 177 MiB | 30.4 ms, 104 MiB | 31.5 ms, 113 MiB |
| `dash-one` | 30.3 ms, 110 MiB | 31.8 ms, 187 MiB | 30.4 ms, 110 MiB | 30.9 ms, 122 MiB |
| `dash-all` | 30.3 ms, 123 MiB | 41.8 ms, 190 MiB | 30.4 ms, 111 MiB | 31.5 ms, 130 MiB |

## 渲染 {#rendering}

整个场景每帧都在变时，一帧的开销，按显示器节奏出帧（这里是 165 Hz）。测 600 帧。

| 场景 | 画什么 |
|---|---|
| `rects` | 20,000 个圆角矩形，每个都在动 |
| `text` | 2,000 个标签，每帧每个都是新字符串 |
| `paths` | 400 颗星，填充加描边，形状每帧都变 |
| `cubes` | 10,000 个带光照的 3D 立方体，每个都在转 |

### 每秒帧数 {#frames-per-second}

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 163.7 | 164.5 | 160.3 | 16.4 |
| `text` | 164.0 | 164.8 | 81.9 | 88.5 |
| `paths` | 163.4 | 164.5 | 158.2 | 164.5 |
| `cubes` | 163.7 | 164.0 | — | — |

### 每帧进程 CPU（ms，最小 / 中位数） {#process-cpu-per-frame}

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **1.67 / 1.71** | 2.34 / 2.37 | 2.44 / 2.45 | 66.89 / 66.92 |
| `text` | **3.14 / 3.15** | 4.10 / 4.15 | 9.72 / 9.80 | 10.51 / 10.55 |
| `paths` | 2.77 / 2.78 | 3.11 / 3.15 | **2.56 / 2.65** | 2.81 / 3.22 |
| `cubes` | **1.34 / 1.37** | 1.97 / 1.97 | — | — |

### 每帧 UI 线程 CPU（ms，最小 / 中位数） {#ui-thread-cpu-per-frame}

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 1.24 / 1.27 | 1.58 / 1.59 | 2.19 / 2.20 | 1.41 / 1.47 |
| `text` | 2.16 / 2.21 | 3.85 / 3.89 | 9.48 / 9.56 | 0.10 / 0.10 |
| `paths` | 2.35 / 2.36 | 2.28 / 2.31 | 2.10 / 2.17 | 0.13 / 0.14 |
| `cubes` | 0.86 / 0.87 | 0.97 / 0.97 | — | — |

### 每帧 GPU 时间（ms） {#gpu-time-per-frame}

从 Metal System Trace 测得。

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 0.97 | **0.96** | 2.52 | — |
| `text` | **0.33** | 1.00 | 1.53 | — |
| `paths` | **0.30** | 0.52 | 1.78 | — |
| `cubes` | **0.75** | 0.92 | — | — |

### 启动到第一帧（ms，最小 / 中位数） {#launch-to-first-frame}

从进程启动到它构建出第一帧。

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | 129 / 129 | 653 / 655 | **108 / 115** | 296 / 302 |
| `text` | 129 / 136 | 655 / 661 | **112 / 113** | 208 / 214 |
| `paths` | 126 / 128 | 654 / 658 | **109 / 109** | 190 / 209 |
| `cubes` | **124 / 133** | 658 / 659 | — | — |

### 内存峰值（MiB，中位数） {#peak-memory}

| 场景 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| `rects` | **107** | 179 | 121 | 548 |
| `text` | 150 | 190 | 131 | **116** |
| `paths` | 113 | 179 | **105** | 127 |
| `cubes` | **107** | 180 | — | — |

## 二进制大小 {#binary-size}

同样的 release 设置，去掉符号。

| 二进制 | Viso | Makepad | Rune | NSH |
|---|---:|---:|---:|---:|
| UI bench 应用 | **13.3 MiB** | 27.0 MiB | 24.1 MiB | 20.0 MiB |
| 渲染 bench 应用 | **12.3 MiB** | 27.0 MiB | 24.1 MiB | 20.0 MiB |

## 怎么看这些数字 {#reading-the-numbers}

- **小的 UI 更新。** 只改一个标签时 NSH 最便宜：它的视图就是平台自己的，AppKit 只重画那个标签。其次是 Viso 和 Rune；Makepad 通过 draw list 重新渲染仪表盘标题，在 `dash-one` 里最贵。
- **批量 UI 更新。** 600 个格子同时变（`dash-all`）时，Viso 的进程 CPU 最少：7.7 ms，Rune 9.8、Makepad 12.1、NSH 13.6（它的 600 个原生文字视图都在主线程上重画）。Makepad 在这里跟不上 30 ms 的计时器，每 42 ms 才更新一次。
- **什么都不改的更新。** Viso 的每个 task 续体都在一帧里运行，所以不改任何 state 的计时器（`noop`）也要花一帧。这一帧什么都不画，但唤醒 display link 和 run loop 要约 0.5 ms。其他框架在没有变化时直接跳过这一帧。这是 Viso 在这里最弱的一项。
- **计时器。** Viso 每 30.3 ms 送达一次 30 ms 的计时器；其他框架要 30.4–32 ms。
- **渲染 CPU。** Viso 在 `rects`、`text` 和 `cubes` 里进程 CPU 最少；Rune 在 `paths` 里最少。Rune 的 `text` 要更新 2,000 个 live 标签，掉到约 80 fps。
- **GPU 时间。** Viso 在 `text`、`paths` 和 `cubes` 里 GPU 时间最少，在 `rects` 里和 Makepad 持平：每个矩形都在动，局部重绘帮不上忙。这 20,000 个小矩形大约叠了三层：Viso 把一批大的不透明 quad 画成不透明的核心加混合的边缘，GPU 每个像素只着色最上面的核心；但这么小的 quad 核心太小，抵不上多出来的那一遍，所以 Viso 一遍画完。
- **NSH 在 CPU 上画。** 它的 canvas 在引擎线程上录制，再在别的线程上通过 CoreGraphics 回放，所以 UI 线程那一列很低，进程 CPU 却很高：20,000 个矩形只有 16.4 fps，占 548 MiB。它没有自己的 GPU 工作可以追踪。它的 `text` 场景把标签画在一个 canvas 上；用 2,000 个原生文字视图只有约 36 fps。
- **画面不完全一样。** Rune 描边用圆角连接（每段一个胶囊）；其他框架用斜接。Rune 和 NSH 没有 3D API，所以没有 `cubes`。
- **启动。** Rune 约 0.11 s 出第一帧，Viso 0.13 s，NSH 0.2–0.3 s，Makepad 约 0.66 s。

这些 bench 应用和脚本不在 Viso 仓库里；上面的数字就是它们的原始输出。

## 功能 {#features}

根据上面这些版本各自的仓库和文档整理。"—" 表示没有内置。

| | Viso | Makepad | Rune | NSH |
|---|---|---|---|---|
| 平台 | macOS、Windows、Linux、iOS、Android、Web、嵌入式 Linux | macOS、Windows、Linux、iOS、tvOS、Android、Web、Meta Quest | macOS、Windows、Linux、iOS、Android、Web（实验性） | macOS、Windows、Linux、iOS、Android、Web、终端 |
| 怎么绘制 | 自己的 GPU 渲染器，每个目标一个原生后端：Metal、Direct3D 12、Vulkan、WebGPU；缺这些时用 OpenGL ES 3 或 CPU 光栅 | 自己的 GPU 渲染器：Metal、Direct3D 11、Vulkan 或 OpenGL、WebGL | 自己的 GPU 渲染器：macOS 上原生 Metal，其他平台用 wgpu | 平台原生视图：AppKit、UIKit、Android View、Win32 与 Direct2D、GTK 4、HTML |
| 浏览器里 | WebGPU 上的渲染器、把 view 变成 DOM 元素，或 DOM 页面加一个 GPU 绘制的 island | WebGL | WebGPU 或 WebGL 2 | 基于 HTML 和 CSS 的 WebAssembly 运行时 |
| 写 UI | `.vs` 语言，有类型、编译执行，release 时 AOT 成 Rust；或者用 Rust builder | Splash，写在 `script_mod!` 里的动态脚本，运行时求值 | Rust builder；可选 Luau 脚本 | Rust，或跑在 QuickJS 上的 TSX |
| 更新 | retained 树上的编译期绑定：一处变化只重新测量、重绘读它的地方 | 命令式：handler 找到 widget 再设置它 | view 函数重新运行，对结果做 diff；live value 可跳过重建 | signal：一次写入重新运行读它的绑定 |
| 布局 | 自研：行、列、flex、wrap、grid、栈、绝对定位 | 自研单遍 flow：向右、向下、叠放；fill 和 fit 尺寸 | Taffy：flexbox、grid、block | Taffy |
| 文字 | 自研运行时：rustybuzz 整形、BiDi、ICU 断行、字形图集 | rustybuzz 整形，字形直接在 GPU 上按曲线绘制 | parley、swash、ICU4X | 平台自带：CoreText、DirectWrite、Pango、StaticLayout |
| 无障碍 | 每个平台的 API 和 Web 的 DOM；角色和标签由编译器检查 | 自己的语义树，桥接到 macOS、iOS、Windows、Linux、Android 和 Web | AccessKit；Web 上是 DOM 镜像 | 原生视图自带 |
| IME | 所有平台 | macOS、Windows、Wayland、iOS、Android | 通过 winit | 原生 |
| Hot reload | `.vs` 修改先在你的机器上编译、检查，再原地应用，state 保留；编译不过的修改永远到不了应用 | Splash 修改原地重新应用；Rust 修改通过 JIT 热补丁 | Rust 热补丁 | TSX 热更新；改 Rust 要重启应用 |
| 自定义 shader | 用 `.vs` 写，构建时编译成 MSL、HLSL、SPIR-V 或 WGSL | 用 Splash 写，编译成 Metal、HLSL、GLSL、SPIR-V 或 WGSL | WGSL 效果填充；原始 wgpu 钩子 | 一个 WGSL fragment 函数 |
| 3D 与游戏 | 官方游戏运行时：确定性的固定 tick system、3D 场景、物理、音频、联网、回放 | 3D 渲染器，带 PBR、glTF 和高斯泼溅；Box3D 和 Rapier 物理 | —（原始 wgpu 钩子） | —（应用自己写的 wgpu 视图） |
| Widget | 约 50 个标准 widget；图表、代码编辑器、地图、PDF、网页视图作为扩展 | 很多：停靠面板、数据表格、图表、markdown、PDF、地图、视频、网页视图 | rune-kit 里约 40 个，另有 markdown、diff 和 Mermaid | 无样式的基础集，另有编辑器、数据表格和终端 |
| 测试 | headless 后端：输入录像、布局和语义 dump、图片 golden | Playwright 风格的定位器，通过远程 socket 驱动 | headless 运行时，带快照和脚本 | headless trace |
| 工具 | 一个 `viso` CLI：new、check、fmt、run、test、inspect、profile、package、export；JSON 输出；语言服务器 | `cargo makepad`：按平台构建和运行 | `rune new`、`dev`、`check`、`doctor` | `nsh` init、run、build、package、publish、sign |
| 打包 | `.app`、`.dmg`、`.msix`、`.zip`、`.tar.gz`、`.ipa`、`.apk`、`.aab`、Web | iOS 和 tvOS、Android APK、wasm、macOS bundle | 一个 macOS `.app` 脚本 | 按平台，通过 `nsh package` |
| 许可证 | MIT 或 Apache-2.0 | MIT | MIT | Apache-2.0 |

每个框架都有别人没有的东西。Makepad 的 widget 和应用最多，还有自研的 AI 模型推理和对运行中应用的实时 AI 编辑。Rune 的文字和布局建立在广泛使用的 crate（parley、Taffy）上，它公布的普通 UI 帧开销非常低。NSH 用平台自己的控件，所以它的应用看起来、用起来和原生完全一样，还能在运行时加载签名的 TSX 模块。Viso 的优势在于组合：有类型、编译执行、hot reload 是事务式的 UI 语言，同一个应用跑在所有目标上（包括浏览器和嵌入式板卡），游戏也用同一门语言写。
