---
title: 演示
description: 来自 Viso 仓库的真实应用——聊天、菜谱、游戏、图表、地图和着色器。
aside: false
outline: false
prev: false
next: false
---

# 演示

这里的每个演示都是 [Viso 仓库](https://github.com/visoui/viso/tree/main/examples)里真实可运行的应用——
几份 `.vs` 文件加一点 Rust。点开任意一个，看看它展示了什么、读读源码，或者在自己的电脑上跑起来。
带 **可在线运行** 标记的演示还能直接在浏览器里通过 WebGPU 运行。

<DemoGallery />

::: tip 自己跑一个
克隆仓库，然后运行演示对应的 package——每个演示的详情面板里都有命令：

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

运行时修改它的 `.vs` 文件，亲眼看看[热重载](/zh/guide/hot-reload)的效果。
:::
