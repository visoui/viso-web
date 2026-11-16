---
title: Demos
description: Real Viso apps from the repository — chat, recipes, games, charts, maps and shaders.
aside: false
outline: false
prev: false
next: false
---

# Demos

Every demo here is a real app from the [Viso repository](https://github.com/visoui/viso/tree/main/examples) —
a few `.vs` files and a little Rust. Open one to see what it shows off, read its source, or run it on
your own machine. Demos with a **Live** badge also run right here in your browser via WebGPU.

<DemoGallery />

::: tip Run any demo yourself
Clone the repository and run the demo's package — the command is in each demo's panel:

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

Edit its `.vs` files while it runs to see [hot reload](/guide/hot-reload) in action.
:::
