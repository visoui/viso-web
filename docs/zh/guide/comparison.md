# 对比

Viso 和另外四个 Rust UI 框架的对比：[Makepad](https://github.com/makepad/makepad)、[Rune](https://github.com/anomalyco/rune)、[Native Shell（NSH）](https://github.com/longbridge/nsh)，以及 Zed 编辑器所用的 [GPUI](https://github.com/zed-industries/gpui)。第一部分是实测：同样的场景在每个框架里各写一遍，在同一台机器上跑。之后对比功能和各自的生态。

每个框架都按它自己的用户会写的方式来实现，用它提供的最快的公开 API，而不是硬套一种统一写法。五个框架都还年轻、变化很快，所以这些数字只代表下面列出的版本，不是最终结论。

## 怎么测的 {#how-it-was-measured}

| | |
|---|---|
| 机器 | Apple silicon Mac，macOS 27.2 |
| 显示器 | 165 Hz，2560x1600, 1× scale |
| 构建 | release：opt-level 3、thin LTO、一个 codegen unit、去掉符号、系统分配器 |
| 次数 | 每个框架每个场景跑 3 次，交错进行；表中是最小值和中位数 |
| 版本 | Viso `1e1ea608`、Makepad `15cf31c3a`、Rune `657207501`、NSH `91e788570`、GPUI `a923622d` |

每个应用在构建 UI 的线程上，每次更新或每帧调用同一个小 harness 一次。它读取进程和该线程的 CPU 时间、墙钟时间和内存峰值，最后打印一行结果。进程 CPU 包括框架跑的所有线程：渲染、合成和文字都算在内。测量时窗口保持在最前，机器上没有别的负载。

## UI 更新 {#ui-updates}

一次 state 变化的开销，包括它引起的那一帧。计时器每 30 ms 触发一次并改点东西；预热 120 次更新后，测量 600 次。

| 场景 | 每 30 ms 变什么 |
|---|---|
| `noop` | 什么都不变：计时器触发，不改任何 state |
| `counter` | 一个标签的文字 |
| `list` | 一个 10,000 行的虚拟列表向下滚一行 |
| `dash-one` | 600 个格子的网格；只有标题的文字变 |
| `dash-all` | 同一个网格；每个格子的文字和标题都变 |

### 每次更新的进程 CPU（ms，最小 / 中位数） {#process-cpu-per-update}

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `noop` | 0.51 / 0.52 | 0.13 / 0.13 | 0.15 / 0.16 | **0.06 / 0.07** | 0.11 / 0.11 |
| `counter` | 1.96 / 1.98 | 3.03 / 3.05 | 2.72 / 2.74 | **1.00 / 1.00** | 1.90 / 1.91 |
| `list` | 2.19 / 2.23 | 2.80 / 2.86 | 3.09 / 3.09 | **1.82 / 1.83** | 1.92 / 1.93 |
| `dash-one` | 2.17 / 2.20 | 6.72 / 6.76 | 3.75 / 3.77 | **0.90 / 0.91** | 3.14 / 3.16 |
| `dash-all` | **7.29 / 7.30** | 12.78 / 12.79 | 11.14 / 11.39 | 9.66 / 9.70 | 8.57 / 8.69 |

### 每次更新的 UI 线程 CPU（ms，最小 / 中位数） {#ui-thread-cpu-per-update}

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `noop` | 0.39 / 0.40 | 0.07 / 0.07 | 0.15 / 0.15 | 0.06 / 0.06 | 0.05 / 0.05 |
| `counter` | 0.97 / 0.97 | 1.70 / 1.71 | 1.82 / 1.83 | 0.51 / 0.52 | 0.85 / 0.85 |
| `list` | 1.20 / 1.21 | 1.38 / 1.42 | 2.32 / 2.32 | 0.72 / 0.73 | 0.87 / 0.87 |
| `dash-one` | 1.13 / 1.14 | 5.42 / 5.45 | 2.95 / 2.96 | 0.44 / 0.45 | 2.07 / 2.09 |
| `dash-all` | 5.76 / 5.79 | 12.27 / 12.31 | 10.50 / 10.73 | 2.60 / 2.63 | 7.75 / 7.87 |

### 更新间隔和内存峰值（中位数） {#interval-and-memory}

30 ms 的计时器应该每 30 ms 触发一次；间隔更长说明框架送达得晚了。

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `noop` | 30.3 ms，92 MiB | 31.9 ms，151 MiB | 31.9 ms，88 MiB | 31.9 ms，91 MiB | 31.9 ms，89 MiB |
| `counter` | 30.3 ms，92 MiB | 32.2 ms，156 MiB | 31.8 ms，88 MiB | 31.9 ms，94 MiB | 31.7 ms，89 MiB |
| `list` | 30.3 ms，93 MiB | 32.0 ms，161 MiB | 31.7 ms，91 MiB | 31.9 ms，101 MiB | 31.7 ms，89 MiB |
| `dash-one` | 30.3 ms，98 MiB | 32.6 ms，172 MiB | 31.7 ms，94 MiB | 31.9 ms，109 MiB | 31.7 ms，99 MiB |
| `dash-all` | 30.3 ms，110 MiB | 42.6 ms，179 MiB | 33.3 ms，95 MiB | 32.1 ms，165 MiB | 31.7 ms，99 MiB |

## 渲染 {#rendering}

整个画面每帧都变时，一帧的开销，由显示器定节奏（这里是 60 Hz）。测量 600 帧。

| 场景 | 画什么 |
|---|---|
| `rects` | 20,000 个圆角矩形，每个都在动 |
| `text` | 2,000 个标签，每帧每个都是新字符串 |
| `paths` | 400 个星形，填充加描边，形状每帧都变 |
| `cubes` | 3D 里 10,000 个有光照的立方体，每个都在转 |

### 帧率 {#frames-per-second}

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | 163.9 | 164.5 | 160.3 | 16.4 | 164.1
| `text` | 164.0 | 164.8 | 81.9 | 88.5 | 163.9
| `paths` | 164.4 | 164.5 | 158.2 | 164.5 | 164.3
| `cubes` | 163.7 | 164.0 | — | — | - |

### 每帧的进程 CPU（ms，最小 / 中位数） {#process-cpu-per-frame}

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | **3.00 / 3.01** | 3.73 / 3.93 | 5.49 / 5.54 | 60.18 / 60.23 | 6.28 / 6.29 |
| `text` | **5.36 / 5.37** | 6.55 / 6.55 | 7.37 / 7.38 | 9.35 / 9.38 | 9.23 / 9.26 |
| `paths` | 4.40 / 4.45 | 5.45 / 5.49 | **4.32 / 4.37** | 5.75 / 5.77 | 5.24 / 5.30 |
| `cubes` | **2.31 / 2.33** | 3.12 / 3.20 | — | — | — |

### 每帧的 UI 线程 CPU（ms，最小 / 中位数） {#ui-thread-cpu-per-frame}

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | 2.20 / 2.22 | 2.40 / 2.64 | 5.19 / 5.23 | 1.07 / 1.09 | 5.96 / 5.97 |
| `text` | 3.82 / 3.85 | 6.21 / 6.22 | 7.10 / 7.11 | 0.12 / 0.12 | 9.00 / 9.04 |
| `paths` | 3.77 / 3.83 | 4.14 / 4.16 | 3.62 / 3.67 | 0.28 / 0.29 | 4.92 / 4.97 |
| `cubes` | 1.41 / 1.41 | 1.46 / 1.51 | — | — | — |

### 每帧的 GPU 时间（ms） {#gpu-time-per-frame}

从 Metal System Trace 测得。

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | **2.44** | 2.60 | 5.56 | — | 4.78 |
| `text` | **0.85** | 6.20 | 0.96 | — | 0.97 |
| `paths` | **1.09** | 1.93 | 6.19 | — | 4.75 |
| `cubes` | **1.58**| 2.05 | — | — | — |

### 从启动到第一帧（ms，最小 / 中位数） {#launch-to-first-frame}

从进程启动到第一帧构建完成。

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | 132 / 133 | 662 / 662 | **104 / 106** | 268 / 283 | 128 / 134 |
| `text` | 136 / 138 | 667 / 668 | **80 / 103** | 185 / 202 | 128 / 129 |
| `paths` | 137 / 145 | 660 / 661 | **80 / 108** | 195 / 195 | 117 / 126 |
| `cubes` | **129 / 139** | 657 / 658 | — | — | — |

### 内存峰值（MiB，中位数） {#peak-memory}

| 场景 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| `rects` | **94** | 164 | 99 | 221 | 118 |
| `text` | 139 | 175 | 113 | 111 | **93** |
| `paths` | 100 | 161 | **89** | 185 | 97 |
| `cubes` | **97** | 164 | — | — | — |

## 二进制大小 {#binary-size}

同样的 release 设置，去掉符号。

| 二进制 | Viso | Makepad | Rune | NSH | GPUI |
|---|---:|---:|---:|---:|---:|
| UI bench 应用 | 11.1 MiB | 27.2 MiB | 32.2 MiB | 18.4 MiB | **5.8 MiB** |
| 渲染 bench 应用 | 12.1 MiB | 27.2 MiB | 32.1 MiB | 18.4 MiB | **5.7 MiB** |

## 怎么看这些数字 {#reading-the-numbers}

- **小的 UI 更新。** 只改一个标签时 NSH 最便宜：它的视图就是平台自己的，AppKit 只重画那个标签。其次是 GPUI 和 Viso，`counter` 和 `list` 里约 1.9–2.2 ms。`dash-one` 里 Viso 只重画标题（2.2 ms）；GPUI 每帧从根重建元素树，即使把网格做成缓存的 view，一帧也要 3.1 ms。Makepad 通过 draw list 重新渲染标题，在这里最贵。
- **批量 UI 更新。** 600 个格子同时变（`dash-all`）时，Viso 的进程 CPU 最少：7.3 ms，GPUI 8.7、NSH 9.7、Rune 11.4、Makepad 12.8。Makepad 在这里跟不上 30 ms 的计时器，每 43 ms 才更新一次。
- **什么都不改的更新。** Viso 的每个 task 续体都在一帧里运行，所以不改任何 state 的计时器（`noop`）也要花一帧。这一帧什么都不画，但唤醒 display link 和 run loop 要约 0.4 ms。其他框架在没有变化时直接跳过这一帧。这是 Viso 在这里最弱的一项。
- **计时器。** 同样的原因，Viso 在下一帧才送达计时器：在这块 60 Hz 屏幕上，30 ms 的计时器每 33.3 ms（两帧）到一次，其他框架是 31.7–32.6 ms。屏幕越快差距越小（在 165 Hz 屏幕上是每 30.3 ms 一次）。
- **渲染 CPU。** 在 60 Hz 屏幕上，所有用 GPU 绘制的框架在每个场景里都能稳定 60 fps，所以每帧的 CPU 和 GPU 时间说明还剩多少余量。Viso 在 `rects`、`text` 和 `cubes` 里进程 CPU 最少；Rune 在 `paths` 里最少，Viso 只差 0.1 ms。GPUI 的 UI 线程画 20,000 个矩形约 6 ms，每帧整形 2,000 个新标签要 9 ms。
- **GPU 时间。** Viso 在 `rects`、`text` 和 `paths` 里 GPU 时间最少；Makepad 在 `cubes` 里最少。Rune 和 GPUI 画 400 个星形要 4.7–6.2 ms 的 GPU 时间，Makepad 画 2,000 个标签要 6.2 ms（它在 GPU 上按曲线绘制字形）。
- **NSH 在 CPU 上画。** 它的 canvas 在引擎线程上录制，再在别的线程上通过 CoreGraphics 回放，所以 UI 线程那一列很低，进程 CPU 却很高：20,000 个矩形只有 18.8 fps，占 221 MiB。它没有自己的 GPU 工作可以追踪。
- **画面不完全一样。** Rune 描边用圆角连接（每段一个胶囊）；其他框架用斜接。Rune、NSH 和 GPUI 没有 3D API，所以没有 `cubes`。
- **启动和大小。** Rune 约 0.1 s 出第一帧，GPUI 和 Viso 约 0.13 s，NSH 0.2–0.3 s，Makepad 约 0.66 s。GPUI 的二进制最小，5.8 MiB；Viso 约是它的两倍，Rune 最大，32 MiB。

这些 bench 应用和脚本不在 Viso 仓库里；上面的数字就是它们的原始输出。

## 功能 {#features}

根据上面这些版本各自的仓库和文档整理。"—" 表示没有内置。

| | Viso | Makepad | Rune | NSH | GPUI |
|---|---|---|---|---|---|
| 平台 | macOS、Windows、Linux、iOS、Android、Web、嵌入式 Linux | macOS、Windows、Linux、iOS、tvOS、Android、Web、Meta Quest | macOS、Windows、Linux、iOS、Android、Web | macOS、Windows、Linux、iOS、Android、Web、终端、嵌入 GPUI 应用 | macOS、Windows、Linux、FreeBSD、Web；iOS 实验性 |
| 怎么绘制 | 自己的 GPU 渲染器，每个目标一个原生后端：Metal、Direct3D 12、Vulkan、WebGPU；缺这些时用 OpenGL ES 3 或 CPU 光栅 | 自己的 GPU 渲染器：Metal、Direct3D 11、Vulkan 或 OpenGL、WebGL | 自己的 GPU 渲染器和后端：Metal、Direct3D 12、Vulkan、WebGPU；CPU 渲染器兜底 | 平台原生视图：AppKit、UIKit、Android View、Win32 与 Direct2D、GTK 4、HTML；GPUI；终端字符格 | 自己的 GPU 渲染器：Metal、Direct3D 11、wgpu（Vulkan 或 OpenGL） |
| 浏览器里 | WebGPU 上的渲染器、把 view 变成 DOM 元素，或 DOM 页面加一个 GPU 绘制的 island | WebGL | WebGPU，退回到它的 CPU 渲染器 | 基于 HTML 和 CSS 的 WebAssembly 运行时 | WebAssembly，跑在 WebGPU 或 WebGL 2 上 |
| 写 UI | `.vs` 语言，有类型、编译执行，release 时 AOT 成 Rust；或者用 Rust builder | Splash，写在 `script_mod!` 里的动态脚本，运行时求值 | Rust builder；可选沙箱化的 JS/TS 脚本 | Rust，或跑在 QuickJS 上的 TSX | Rust：view 和组件，用类似 Tailwind 的方法写样式 |
| 更新 | retained 树上的编译期绑定：一处变化只重新测量、重绘读它的地方 | 命令式：handler 找到 widget 再设置它 | view 函数重新运行，对结果做 diff；live value 可跳过重建 | signal：一次写入重新运行读它的绑定 | `cx.notify()` 重新渲染 view；元素树每帧重建，缓存的 view 在被通知前复用 |
| 布局 | 自研：行、列、flex、wrap、grid、栈、绝对定位 | 自研单遍 flow：向右（可换行）、向下、叠放；fill 和 fit 尺寸 | 自研：flexbox、grid、block | Taffy：flexbox、grid、block | Taffy：flexbox、grid、block |
| 文字 | 自研运行时：rustybuzz 整形、BiDi、ICU 断行、字形图集 | rustybuzz 整形，字形直接在 GPU 上按曲线绘制 | 自研整形和断行，Knuth–Plass 两端对齐 | 平台自带：CoreText、DirectWrite、Pango、StaticLayout | Apple 上 CoreText，Windows 上 DirectWrite，其他平台 cosmic-text |
| 无障碍 | 每个平台的 API 和 Web 的 DOM；角色和标签由编译器检查 | 自己的语义树，桥接到 macOS、iOS、Windows、Linux、Android 和 Web | 自己的语义树，桥接到 macOS、iOS、Windows、Linux 和 Android；Web 上是 DOM 镜像 | 原生视图自带 | macOS、Windows 和 Linux 上用 AccessKit |
| IME | 所有平台 | 所有平台 | 所有平台 | 原生 | macOS、Windows、Wayland、X11、iOS、Web |
| Hot reload | `.vs` 修改先在你的机器上编译、检查，再原地应用，state 保留；编译不过的修改永远到不了应用 | Splash 修改原地重新应用；Rust 修改通过 JIT 热补丁 | Rust 函数体热补丁；其余改动监视后重启 | TSX 热更新；改 Rust 要重启应用 | 通过 `dx serve --hot-patch` 做 Rust 热补丁 |
| 自定义 shader | 用 `.vs` 写，构建时编译成 MSL、HLSL、SPIR-V 或 WGSL | 用 Splash 写，编译成 Metal、HLSL、GLSL、SPIR-V 或 WGSL | 在效果和合成器槽位里写 WGSL，翻译成 MSL、HLSL 或 SPIR-V | 一个 WGSL fragment 函数 | — |
| 3D 与游戏 | 官方游戏运行时：确定性的固定 tick system、3D 场景、物理、音频、联网、回放 | 3D 渲染器，带 PBR、glTF 和高斯泼溅；Box3D 和 Rapier 物理 | —（合成器 GPU 钩子） | —（应用自己写的 wgpu 视图） | — |
| Widget | 约 50 个标准 widget；图表、代码编辑器、地图、PDF、网页视图作为扩展 | 很多：停靠面板、数据表格、图表、markdown、PDF、地图、视频、网页视图 | rune-kit：控件、表单、浮层、应用外壳、树、表格、图表；另有 markdown、diff 和 Mermaid | 约 65 个元素：无样式的基础控件、代码和富文本编辑器、数据表格、图表、停靠面板、终端、网页视图 | 只有元素（div、文字、图片、SVG、canvas、列表、原生视图）；widget 集来自第三方 |
| 测试 | headless 后端：输入录像、布局和语义 dump、图片 golden | Playwright 风格的定位器，通过远程 socket 驱动 | headless 运行时，带快照和脚本 | 用 Rust 或 TS 写的 headless 用户步骤；trace | 带模拟输入的测试上下文、headless 渲染器、各平台的图片目录 |
| 工具 | 一个 `viso` CLI：new、check、fmt、run、test、inspect、profile、package、export；JSON 输出；语言服务器 | `cargo makepad` 按平台构建、运行和打包；`makepad run`、`check`、`inspect` | `rune new`、`dev`、`check`、`doctor`、`bundle`；插件子命令 | `nsh` init、run、dev、check、test、build、package、publish、sign | —（cargo；热补丁用 `dx`） |
| 打包 | `.app`、`.dmg`、`.msix`、`.zip`、`.tar.gz`、`.ipa`、`.apk`、`.aab`、Web | iOS 和 tvOS、Android APK 和 AAB、wasm、签名的 macOS `.app` | `.app`、`.dmg`、`.zip`、`.msix`、`.tar.gz`、`.deb`、`.AppImage`，带签名和公证；Android APK | `.ipa`、`.apk`、`.aab`、`.app`、`.tar.gz`、`.zip`、`setup.exe`、静态网站 | — |
| 许可证 | MIT 或 Apache-2.0 | MIT | MIT | Apache-2.0 | Apache-2.0 |

## 生态 {#ecosystem}

各框架周边的情况，来自它们的仓库、网站和包仓库，2026 年 12 月 22 日核对。star 和下载量每天都在变，只看数量级。

| | Viso | Makepad | Rune | NSH | GPUI |
|---|---|---|---|---|---|
| 公开时间 | 2026 | 2019 | 2026 | 2026 | 2021 年起在 Zed 里，2022 年起有独立仓库 |
| GitHub star | 12 | 7.7k | 13.6k | 5.4k | 8.3k（Zed：97k） |
| 怎么获取 | crates.io：`viso` 0.3、`viso` CLI，每个扩展和插件都是 crate | crates.io：`makepad-widgets` 1.0；构建工具从仓库安装 | 固定一个 git 版本；crates.io 上有开发快照 | crates.io 0.10，与 CLI 版本一致；CLI 可从 Homebrew、Scoop、mise 或脚本安装 | crates.io：`gpui` 和 `gpui_platform` 0.3，约 95 万次下载 |
| 文档 | viso.im，中英文；API 文档在 docs.rs | 仓库里的 README 和指南 | 仓库里的 README，在线组件展示 | nsh.dev，中英文，带 `llms.txt` | gpui.rs、docs.rs、演讲视频 |
| 社区 | GitHub | Discord | GitHub issue（不接受 pull request） | Discord、X | Zed Discord 的 `#gpui`、GitHub Discussions |
| 生产应用 | 还没有；仓库里有完整的示例应用和 demo | 仓库里约 40 个应用：代码编辑器、邮件、PDF、窗口管理器…… | OpenCode 的编程 agent 应用 | 长桥的移动端 App | Zed、Delta、长桥 Pro |
| 组件库 | 官方扩展：图表、代码和富文本编辑器、地图、PDF、终端、网页视图、游戏、XR | 都在仓库里 | rune-kit | `nsh/base`、`nsh-extra` | GPUI Kit（长桥出品，23.7k star）和 Awesome GPUI 里的项目 |
| 原生服务 | 约 40 个插件 crate：HTTP、SQLite、相机、蓝牙、推送、WebRTC、LiveKit、应用内购买、终端、自动更新…… | 内置：AI 模型后端、地图、语音 | CLI 插件 | 用 `nsh add` 添加 Rust 模块；签名的扩展包，支持 OTA 更新 | 任意 Rust crate；可在窗口里嵌入原生视图 |
| 编辑器支持 | 语言服务器；VS Code 和 Zed 扩展（目前需从源码构建） | 自己的代码编辑器 | rust-analyzer | 生成的 TypeScript 声明 | rust-analyzer |
| 配合 AI agent | 每个 CLI 命令都有 JSON 输出；headless inspect 和图片测试 | 对运行中应用的实时 AI 编辑；MCP 服务器 | headless 快照、树 dump 和脚本化输入 | agent skill、MCP 服务器、`llms.txt` | 每篇文档都同时提供 Markdown 版本 |

五个里 GPUI 的生态最深：一个被广泛使用的编辑器跑在它上面，它的主要第三方组件库 star 比这里任何一个框架都多，crate 下载量接近一百万。Makepad 发展的时间最长，自己仓库里带的东西最多。NSH、Rune 和 Viso 都诞生于 2026 年；Viso 的社区最小，它目前的做法是把应用需要的东西都放进官方：一个 CLI、官方扩展，以及覆盖原生服务的插件 crate。

每个框架都有别人没有的东西。Makepad 的 widget 和应用最多，还有自研的 AI 模型推理和对运行中应用的实时 AI 编辑。Rune 从 GPU 后端到文字和布局整套都是自研的，启动最快。NSH 用平台自己的控件，所以它的应用看起来、用起来和原生完全一样，还能在运行时加载签名的 TSX 模块。GPUI 经过大型生产级编辑器的检验，二进制最小，第三方生态最广。Viso 的优势在于组合：有类型、编译执行、hot reload 是事务式的 UI 语言，同一个应用跑在所有目标上（包括浏览器和嵌入式板卡），游戏也用同一门语言写。
