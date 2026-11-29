# 平台支持

Viso 应用可以运行在桌面、iOS 与 Android、浏览器、用于测试的 headless 环境，以及嵌入式 Linux 板卡上。本页列出每个平台的 GPU backend 和验证进度、构建它需要本机准备什么，以及该用哪个 CLI target。

## 一览

| 平台 | CLI target | GPU backend | 状态 |
|---|---|---|---|
| macOS | 本机 | Metal | 已验证 |
| Windows | 本机 | Direct3D 12 | 已实现；尚未在 Windows 机器上运行 |
| Linux | 本机 | Vulkan，运行于 X11 或 Wayland | 已在 Mesa 软件驱动的 X11 与 Wayland 会话中验证；硬件 GPU 尚未验证 |
| iOS | `ios` | Metal | 已在 iOS Simulator 上验证 |
| Android | `android` | Vulkan，回退到 OpenGL ES 3 | 已在 Android Emulator 上验证（Vulkan 与 OpenGL ES） |
| Web | `web-gpu` | WebGPU；没有 WebGPU 时用 CPU 光栅画到 2D canvas | 已在 Chromium 上验证 |
| Web | `web-dom` | 无：view 变成 DOM 元素 | 可用（预览）；构建、检查和开发会话已在 headless Chrome 上验证 |
| Web | `web-hybrid` | DOM 页面加一个 WebGPU island | 可用（预览）；构建、检查和开发会话已在 headless Chrome 上验证 |
| Headless | `headless` | CPU 光栅，无窗口 | 已验证；`viso test` 就跑在它上面 |
| 嵌入式 Linux | 自己命名的 device target | OpenGL ES 3 或 CPU 光栅，经 DRM/KMS 显示 | 已在带虚拟显示的 aarch64 VM 上验证 |

**已验证**指应用在该平台上构建、启动并检查过渲染结果。**预览**指该 target 已经可用并经过验证，但比其他 target 更新，仍可能调整。**已实现**指平台层已经完成，并能针对该 target 无 lint 警告地编译，但还没在那个平台上实际跑过。

## 桌面

桌面没有 target 名：`viso run`、`viso build` 和 `viso package` 都为你当前所在的机器构建。每个桌面系统各自构建自己的应用。

| | macOS | Windows | Linux |
|---|---|---|---|
| GPU backend | Metal | Direct3D 12 | Vulkan |
| 窗口 | AppKit | Win32，per-monitor DPI | X11 或 Wayland，运行时选择 |
| 文本输入 | AppKit 文本输入、IME | IMM32 IME | XIM 与 `text-input-v3` IME |
| 系统字体 | CoreText | DirectWrite | fontconfig |
| 无障碍 | NSAccessibility | UI Automation | AT-SPI |
| 安装包 | `.app` 与 `.dmg` | `.zip` 与 `.msix` | 带 `.desktop` 条目的 `.tar.gz` |

在 Linux 上，设置了 `WAYLAND_DISPLAY` 时用 Wayland，否则用 X11。浅色/深色外观来自桌面 portal。

::: warning 尚未验证
- **Windows**：所有部分都已实现，并针对 `x86_64-pc-windows-msvc` 通过编译检查，但还没有在 Windows 机器上运行过：包括 Direct3D 12 设备、WASAPI 音频，以及用 `signtool` 给可执行文件和 MSIX 签名。
- **Linux**：示例已在 X11（Xvfb）和 Wayland（sway）下、基于 Mesa 的软件 Vulkan（lavapipe）和 OpenGL ES（llvmpipe）启动并检查过。硬件 GPU 以及 GNOME、KDE 这类完整桌面会话尚未验证。
- **macOS**：Developer ID 签名和公证已实现，尚未用真实凭据验证。
:::

## 移动端

开发期间，移动应用运行在 Viso 管理的模拟器上。要装到真机或提交商店，用 `viso package` 生成安装包。参见[移动端](/zh/guide/mobile)和[打包](/zh/guide/packaging)。

| | iOS | Android |
|---|---|---|
| GPU backend | Metal | Vulkan；Vulkan 打不开时用 OpenGL ES 3 |
| 应用外壳 | UIKit，`CADisplayLink` 驱动帧 | `Activity` 加 `SurfaceView`，Choreographer 驱动帧 |
| 输入 | 多点触控、硬件键盘、`UITextInput` IME | 多点触控、按键、`InputConnection` IME |
| 系统 | 安全区、键盘区域、旋转、外观、生命周期、剪贴板 | insets、像素密度、深色模式、生命周期、剪贴板 |
| 无障碍 | UIAccessibility | `AccessibilityNodeProvider` |
| `viso run` / `viso build` | iOS Simulator | Android Emulator |
| `viso package` | 用于真机的 `.ipa` | `.apk` 与 `.aab` |

Android 在应用启动时选择 GPU API。可以在 `Viso.toml` 中固定：

```toml
[target.android]
gpu = "auto"   # auto | vulkan | gles
```

`auto` 会把两个 backend 都打进包里，先尝试 Vulkan，回退到 OpenGL ES 时会说明原因。只想在某次运行中强制使用其中一个：

```bash
viso run android --env VISO_GPU=gles
```

::: warning 尚未验证
- **真机**：`.ipa` 和 `.apk` 已能生成，但还没有在手机或平板上安装运行过。
- **Android Vulkan**：Vulkan 和 OpenGL ES 回退都已在 API 36 模拟器上验证，包括屏幕旋转。真实 Android 设备上的 Vulkan 尚未验证。
- **iOS 手势**：单指拖动和点击已在 Simulator 上验证。捏合、旋转和双指倾斜在 Simulator 和真机上都尚未验证。
:::

## Web

三个 web target 都把应用编译成 WebAssembly。`web-gpu` 最成熟；`web-dom` 和 `web-hybrid` 以预览形式提供。参见 [Web](/zh/guide/web)。

| Target | 页面里运行的是什么 | 适用场景 |
|---|---|---|
| `web-gpu` | 完整的 Viso 渲染器，跑在 WebGPU 上 | 希望外观和行为与原生完全一致的应用和游戏 |
| `web-dom` | view 变成 DOM 元素，behavior 在 WebAssembly 里运行 | 浏览器语义、无障碍和搜索引擎 |
| `web-hybrid` | DOM 页面，其中一个 `Island` 组件由渲染器绘制 | DOM 页面中有一块需要 GPU 绘制的复杂区域 |

- **`web-gpu`** 需要支持 WebGPU 的浏览器和安全上下文（`localhost` 就是）。浏览器没有 WebGPU 时，页面改用 CPU 光栅画到 2D canvas 上，像素完全一样。
- **`web-dom`** 画不了 `ShaderView` 这类只有 GPU 能画的节点；`viso check web-dom` 会把它们报告为 `WEB_GPU_ONLY_NODE`。
- **`web-hybrid`** 的 view 里必须恰好有一个 `Island`（否则报 `WEB_HYBRID_NO_ISLAND`），island 需要 WebGPU。

没有 WebGL backend。

::: warning 尚未验证
Web target 已在 Chromium 上验证：`web-gpu` 的 WebGPU 路径和 CPU 回退路径，以及 headless Chrome 中的 `web-dom` 和 `web-hybrid`。Safari 和 Firefox 尚未验证。
:::

## Headless

`headless` 用 CPU 光栅画到内存里：没有窗口、没有 GPU，像素结果确定。`viso test` 在它上面跑 UI 测试，所以 CI 里的测试不需要显示器和 GPU。也可以为工具链单独构建：

```bash
viso build headless
viso check headless
```

## 嵌入式 Linux 板卡

板卡是一种 device target：在 `Viso.toml` 里用一个自己起名的 `[target.<name>]` 表声明。它的 `profile` 决定绘制方式：

| Profile | 绘制方式 | 显示 |
|---|---|---|
| `embedded-gpu` | OpenGL ES 3（设 `gpu = "vulkan"` 时用 Vulkan） | DRM/KMS |
| `embedded-cpu` | CPU 光栅 | DRM/KMS |

```toml
[target.panel]
profile = "embedded-gpu"
triple  = "aarch64-unknown-linux-gnu"
display = { width = 1024, height = 600, format = "xrgb8888", rotation = 90 }
deploy  = "root@192.168.1.20"
```

```bash
viso build panel            # dist/panel/
viso run panel              # a dev session on the board, over SSH
viso run kiosk --emulate    # an embedded-cpu board in a window on this Mac
```

`--emulate` 只能在 macOS 上用，且只支持 `embedded-cpu` target。device target 的所有 key 见 [`Viso.toml`](/zh/reference/viso-toml)。

::: warning 尚未验证
嵌入式构建已在带虚拟 KMS 显示的 aarch64 Linux VM 上验证，CPU 绘制的帧与 macOS 仿真逐字节一致。实体板卡尚未验证。
:::

## GPU backend

| Backend | 用于 | 运行的 shader 代码 |
|---|---|---|
| Metal | macOS、iOS | MSL |
| Direct3D 12 | Windows | HLSL |
| Vulkan | Linux、Android、设了 `gpu = "vulkan"` 的 `embedded-gpu` | SPIR-V |
| OpenGL ES 3 | Android 回退、`embedded-gpu` 板卡 | GLSL ES 3.00 |
| WebGPU | `web-gpu`、`web-hybrid` 的 island | WGSL |
| CPU 光栅 | `headless`、`embedded-cpu`、没有 WebGPU 的浏览器 | 无：shader 由解释器执行 |

::: info 原理
backend 在编译应用时就根据 Rust target 确定，绘制路径上没有运行时分派。Android 和 web 是例外：它们各带两个 backend，在启动时选定一次。内置 shader 为每个 backend 预编译好，你写的 `.vs` shader 会编译成对应 backend 的语言，所以应用里不附带 shader 编译器。彩色 emoji 直接从字体文件（COLR、CBDT、sbix）绘制，各平台看起来都一样。
:::

`viso doctor` 会报告本机的 GPU backend；没有可用 backend 的机器会以 `ENV_GPU` 失败。

## 本机需要什么

| Target | 需要 | 准备方式 |
|---|---|---|
| 本机 | Rust、系统 C 链接器（Xcode Command Line Tools、Visual Studio Build Tools 或 `cc`）、GPU 驱动 | rustup、`viso doctor` |
| `ios` | macOS、已接受许可的 Xcode、一个 iOS Simulator runtime | `viso ios use <runtime> --download` |
| `android` | Android SDK、NDK、build tools、模拟器和系统镜像；JDK 17 或更新版本 | `viso android use 36` |
| `web-gpu`、`web-dom`、`web-hybrid` | Rust 的 `wasm32-unknown-unknown` target、shipping 构建用的 `wasm-opt`；`Cargo.lock` 锁定的 `wasm-bindgen` 由第一次 Web 构建自动安装 | `viso doctor web-gpu --fix` |
| `headless` | 桌面所需之外不再需要别的 | — |
| device target | 其 `triple` 对应的 Rust target；`viso run` 需要能 SSH 到板卡 | — |

`viso doctor <target>` 会告诉你某个 target 还缺什么，`--fix` 会补上缺失的 Rust target。`viso android use` 会下载 `viso android list` 列出的任一 level 的 Android 组件（36、35、34 用测试过的那套）并逐一校验，`viso android remove` 可以再卸载；如果你已经有 SDK，并用 `ANDROID_HOME` 或 `ANDROID_SDK_ROOT` 指向它，就会改用你的。参见[安装](/zh/guide/installation)。

```bash
viso doctor
viso doctor android
viso doctor web-gpu --fix
```

## CLI target

target 是第一个参数，省略时就是本机。

| Target | `viso run` | `viso build` | `viso package` |
|---|---|---|---|
| 本机 | 在本机开窗口 | `dist/macos/`、`dist/windows/` 或 `dist/linux/` | `.app` 与 `.dmg`、`.zip` 与 `.msix`，或 `.tar.gz` |
| `ios` | iOS Simulator | Simulator 用的 `.app` | `.ipa` |
| `android` | Android Emulator | 模拟器用的 APK | `.apk` 与 `.aab` |
| `web-gpu`、`web-dom`、`web-hybrid` | 浏览器页面 | `dist/web/` | `site/` 与一个 `.zip` |
| `headless` | —（用 `viso test`） | `dist/headless/` | — |
| device target | 经 SSH 在板卡上运行 | `dist/<name>/` | — |

```bash
viso run ios --device iphone
viso run android
viso run web-gpu web-dom          # several web targets in one session
viso build web-gpu --profile shipping
viso package android
viso check android                # check sources as built for Android
```

`viso check` 和 `viso doctor` 接受同样的 target 名；`viso test` 用 `--target` 指定，默认跑在 `headless` 上。所有命令和参数见 [CLI 参考](/zh/reference/cli)。
