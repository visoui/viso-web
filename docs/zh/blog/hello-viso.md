---
title: 你好，我是 VISO
description: 隆重介绍 Viso——Rust 原生、GPU 优先、跨平台的应用框架——以及它的首个公开预览版。
date: 2026-11-16
author: Viso 团队
tag: 版本发布
prev: false
next: false
---

# 你好，我是 VISO

<p style="color: var(--vp-c-text-3); margin-top: -8px">2026 年 11 月 16 日 · Viso 团队</p>

今天，我们正式公开 **Viso**：一个 Rust 原生、GPU 优先的应用框架，覆盖桌面、移动端和 Web。
这是一个预览版——难免有些毛边——非常欢迎你来试用、来折腾，然后告诉我们你的想法。

## 为什么还要再做一个 UI 框架？

我们想同时拿到三样东西，而且一样都不妥协：

1. **接近原生的运行性能**——常驻的 GPU 渲染器，热路径上是扁平数据，状态变化只更新真正变了的部分。
2. **清晰的工程边界**——UI 核心只做 UI，其他能力都放进可选的扩展包。
3. **极小的心智负担**——一门声明式语言、一个入口、一个 CLI。

整个公开接口从这里开始：

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## 一门小语言

视图、状态和样式都用 Viso 自己的声明式语言来写，放在 `.vs` 文件里：

```vs
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

同一门语言也能通过 `ui!` 和 `component!` 内联在 Rust 里，三种写法走的是同一套类型检查和编译管线。
开发时视图是动态加载的，保存文件就能[热重载](/zh/guide/hot-reload)正在运行的应用，而且状态不丢；
发布构建时视图会提前编译成 Rust，你的应用里不会带着解释器。

## 预览版里有什么

- **框架本身**——布局；对复杂文字和 emoji 做真正排版的文本系统；图片、SVG、自定义着色器、无障碍语义、ICU 复数规则的国际化、持久化。
- **`viso` CLI**——`new`、`run`、`check`、`fmt`、`test`、`snapshot`、`inspect`、`profile`、`build`、`package`、`export`，全部支持给工具用的 JSON 模式。
- **编辑器支持**——语言服务器，以及 VSCode 和 Zed 扩展。
- **扩展库**——图表、代码编辑器、地图，以及带 2D/3D 游戏 Profile 的游戏引擎。
- **平台插件**——网络、相机、定位、蓝牙、推送、安全存储、分享、WebView 等等，每个都是一套 Rust API 覆盖所有平台。

Web 上有三种目标：`web-gpu` 通过 WebAssembly + WebGPU 运行完整渲染器；`web-dom` 把视图编译成真正的 DOM 元素，照顾浏览器语义、无障碍和搜索引擎；`web-hybrid` 则是 DOM 页面里嵌入 WebGPU 岛。

目前 macOS 是最完整的平台。iOS 模拟器、Android 模拟器和浏览器都能跑起演示，Linux 和 Windows 正在追赶。
具体情况请看[平台支持](/zh/reference/platform-support)，我们如实列出了每个平台的状态。

## 试一试

这些 crate 还没有发布到 crates.io，所以目前需要从源码构建 CLI：

```bash
git clone https://github.com/visoui/viso
cargo install --path viso/tools/cli
viso new hello --framework viso
cd hello && viso run
```

然后打开 `src/app.vs`，随便改点什么，保存。

可以从[指南](/zh/guide/what-is-viso)开始，跟着[待办应用教程](/zh/tutorials/todo)动手做一个，或者先去[演示](/zh/demos/)逛逛。

## 接下来

- 发布 crate，让 `viso new` 不再依赖源码目录。
- 把 Linux 和 Windows 打磨到 macOS 的水准，支持更多设备。
- 大量打磨——方向由你的反馈决定。

欢迎在 [GitHub](https://github.com/visoui/viso) 上提 issue、想法和 PR。你好，很高兴认识你。
