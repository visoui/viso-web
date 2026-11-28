# 编写自定义 Shader

本教程用你自己写的 fragment shader 来绘制一个盒子，shader 和显示它的视图写在同一个 `.vs` 文件中：先是一个渐变，然后是圈数由滑块控制的圆环，再让圆环动起来，最后用一个透镜扭曲一张图片。构建时会为目标平台的 GPU 后端编译每个 shader，headless 渲染器同样能运行它，所以测试也能看到它画出的内容。

::: info 准备
需要 Viso CLI（见[开始之前](/zh/tutorials/#开始之前)）。大约 20 分钟。了解一些 GLSL、WGSL 或 Metal shader 会有帮助，但不是必须的。
:::

## 0. 创建项目

创建一个应用并启动：

```bash
viso new ripples
cd ripples
viso run
```

删掉模板自带的计数器测试，计数器马上就要被替换了：

```bash
rm tests/ui/clicks.tape
```

让 `viso run` 一直开着：shader 的修改和其他 `.vs` 修改一样会热重载。编译不过的 shader 不会进入窗口：应用继续用上一个正确的版本绘制，并显示错误。

## 1. 第一个 brush

`shader` 声明一个 **brush**：绘制节点盒子的代码。它的 `fragment` 函数对每个像素运行一次，返回该像素的颜色。函数内部始终可以使用以下内置量：

| 内置量 | 类型 | 含义 |
|---|---|---|
| `uv` | `Vec2F32` | 盒内位置，左上为 `(0, 0)`，右下为 `(1, 1)` |
| `local` | `Vec2F32` | 盒内像素位置，即 `uv * rect_size` |
| `rect_size` | `Vec2F32` | 盒子的像素尺寸 |
| `time` | `F32` | 窗口打开以来的秒数 |

`ShaderView` 用它的 `shader` 属性给出的 brush 绘制自己的盒子。它没有固有尺寸，需要显式指定。替换 `src/app.vs`：

```vs [src/app.vs]
// A box painted by a shader of our own: the colour of each pixel is its
// position in the box.

shader Gradient {
    fragment () -> ColorLinear {
        return ColorLinear(uv.x, uv.y, 0.6, 1.0)
    }
}

export component App {
    view {
        Column {
            padding: 24dp
            ShaderView {
                shader: Gradient {}
                width: 288dp
                height: 288dp
                semantics.label: "A gradient"
            }
        }
    }
}
```

盒子显示一个渐变：越往右越红，越往下越绿。

## 2. 参数

`instance` 成员是 brush 的参数，而 shader 的名字同时也是承载这些参数的 record 类型：`Ripple { tint: …, rings: …, center: … }`。每个参数都必须给出。`ColorLinear` 参数可以直接接收 `#3366ff` 这样的普通颜色，会自动从 sRGB 转换；`F32` 和 `Vec2F32` 接收对应类型的值。

像普通属性一样把参数绑定到 state。这里由 `Slider` 驱动 `rings`；滑块拖动时只会改写 shader 的参数，不会重新布局，也不会重建视图。

```vs [src/app.vs]
// Rings of `tint` around `center`, `rings` of them from the centre to the
// edge. The shader's name is also the record of its parameters.

import viso::math::Vec2F32

shader Ripple {
    instance tint: ColorLinear
    instance rings: F32
    instance center: Vec2F32

    fragment () -> ColorLinear {
        let d = distance(uv, center)
        let wave = 0.5 + 0.5 * cos(d * rings * 6.2831855)
        return ColorLinear(tint.r * wave, tint.g * wave, tint.b * wave, 1.0)
    }
}

export component App {
    state rings: F32 = 6.0

    view {
        Column {
            padding: 24dp
            gap: 16dp
            ShaderView {
                shader: Ripple { tint: #3366ff, rings: rings, center: Vec2F32::new(0.5, 0.5) }
                width: 288dp
                height: 288dp
                semantics.label: "Rings"
            }
            Slider {
                min: 1.0
                max: 16.0
                width: 288dp
                semantics.label: "Rings"
                bind value <=> rings
            }
        }
    }
}
```

## 3. 动画与辅助函数

读取 `time`，brush 就会动起来：shader 在屏幕上时窗口会持续出帧，被滚出视野或隐藏后就停止。第二个参数 `speed` 控制速度，`smoothstep` 让圆环向边缘淡出。

shader 可以用 `fn` 声明自己的函数。它们是纯函数：没有 state、没有内存分配、不能递归。循环必须有编译期已知的上界。

```vs [src/app.vs]
// The rings spread with the window's clock and fade toward the edge.
// Reading `time` keeps the window drawing while the shader is on screen.

import viso::math::Vec2F32

shader Ripple {
    instance tint: ColorLinear
    instance rings: F32
    instance center: Vec2F32
    instance speed: F32

    // A helper: 1 on a crest, 0 in a trough.
    fn crest(d: F32, rings: F32, phase: F32) -> F32 {
        return 0.5 + 0.5 * cos((d * rings - phase) * 6.2831855)
    }

    fragment () -> ColorLinear {
        let d = distance(uv, center)
        let fade = 1.0 - smoothstep(0.3, 0.5, d)
        let k = crest(d, rings, time * speed) * fade
        return ColorLinear(tint.r * k, tint.g * k, tint.b * k, 1.0)
    }
}

export component App {
    state rings: F32 = 6.0
    state speed: F32 = 0.5

    view {
        Column {
            padding: 24dp
            gap: 16dp
            ShaderView {
                shader: Ripple { tint: #3366ff, rings: rings, center: Vec2F32::new(0.5, 0.5), speed: speed }
                width: 288dp
                height: 288dp
                semantics.label: "Rings spreading out"
            }
            Text("Rings")
            Slider { min: 1.0; max: 16.0; width: 288dp; semantics.label: "Rings"; bind value <=> rings }
            Text("Speed")
            Slider { min: 0.0; max: 2.0; width: 288dp; semantics.label: "Speed"; bind value <=> speed }
        }
    }
}
```

::: info 说明：shader 代码能用什么
标量（`F32`、`I32`、`U32`、`Bool`）、向量与矩阵（`Vec2F32` … `Mat4F32`）、`ColorLinear`、`let` 和 `let mut`、`if`、有界 `for`，以及常用内建函数：`sin`、`cos`、`mix`、`clamp`、`smoothstep`、`step`、`fract`、`floor`、`length`、`distance`、`dot`、`pow` 等。shader 中不能使用 `F64`、字符串、列表，也不能访问应用状态。
:::

## 4. 纹理与采样器

`texture` 成员是一个参数，接收 `assets/` 中的图片；`sampler` 成员是 brush 自己的设置，决定如何读取图片。`@sampler(filter: nearest, address: repeat)` 让每个纹素显示为清晰的方块，并在图片边缘之外平铺。`sample(image, pixels, at)` 在 `at`（以 `uv` 为单位）处读取图片。

任何 PNG 都可以。框架示例使用的是一张 2×2 的棋盘格 [`checker.png`](https://github.com/visoui/viso/tree/main/examples/10-custom-shader/assets/images)；把它或你自己的 PNG 保存为 `assets/images/checker.png`。

`asset("images/checker.png")` 在应用编译时就会检查：文件不存在会直接报错，而不是显示一个空盒子。下面的 `Lens` shader 按 `tiles` 横向平铺三倍、纵向一倍，并用一道从中心向外扩散的波扭曲图片：

```vs [src/app.vs]
// Two brushes: the ripples, and an image from `assets/` bent by a wave.

import viso::math::Vec2F32

shader Ripple {
    instance tint: ColorLinear
    instance rings: F32
    instance center: Vec2F32
    instance speed: F32

    fn crest(d: F32, rings: F32, phase: F32) -> F32 {
        return 0.5 + 0.5 * cos((d * rings - phase) * 6.2831855)
    }

    fragment () -> ColorLinear {
        let d = distance(uv, center)
        let fade = 1.0 - smoothstep(0.3, 0.5, d)
        let k = crest(d, rings, time * speed) * fade
        return ColorLinear(tint.r * k, tint.g * k, tint.b * k, 1.0)
    }
}

// An image tiled `tiles` times across the box, bent by a wave running out
// from its middle. The sampler shows each texel as a crisp square and
// repeats the image past its edge.
shader Lens {
    instance tiles: F32
    texture image: Texture2D<Vec4F32>
    @sampler(filter: nearest, address: repeat)
    sampler pixels: Sampler

    fragment () -> Vec4F32 {
        let d = (uv - Vec2F32(0.5, 0.5)) * rect_size
        let bend = 1.0 + 0.08 * sin(length(d) * 0.1 - time * 3.0)
        let at = (Vec2F32(0.5, 0.5) + d * bend / rect_size) * Vec2F32(tiles * 3.0, tiles)
        return sample(image, pixels, at)
    }
}

export component App {
    state rings: F32 = 6.0
    state speed: F32 = 0.5

    view {
        Row {
            padding: 24dp
            gap: 24dp
            Column {
                gap: 16dp
                ShaderView {
                    shader: Ripple { tint: #3366ff, rings: rings, center: Vec2F32::new(0.5, 0.5), speed: speed }
                    width: 288dp
                    height: 288dp
                    semantics.label: "Rings spreading out"
                }
                Text("Rings")
                Slider { min: 1.0; max: 16.0; width: 288dp; semantics.label: "Rings"; bind value <=> rings }
                Text("Speed")
                Slider { min: 0.0; max: 2.0; width: 288dp; semantics.label: "Speed"; bind value <=> speed }
            }
            ShaderView {
                shader: Lens { tiles: 2.0, image: asset("images/checker.png") }
                width: 288dp
                height: 96dp
                semantics.label: "A checkerboard under a lens"
            }
        }
    }
}
```

一个 brush 最多绑定 4 个纹理和 2 个采样器。

## 接下来

- **用作背景。** 在 `Stack` 最底层放一个 `width: fill; height: fill` 的 `ShaderView`，它就会画在视图其余部分的后面；*Moonmint* 游戏的夜空就是这样画的。
- **更多作品。** *Spectra* 示例的 shader 页面里有噪声、分形布朗运动和曼德博集合缩放，全部用 `.vs` 写成。
- **让节点经由它绘制。** 任何节点都接受 `paint`：节点和它的子树先画出来，再由你的 shader 从 `picture` 纹理把它们画回去。见[让节点经由 shader 绘制](/zh/guide/shaders#paint)。
- **不用推公式画形状。** 每个 shader 都能调用 `sdf_*` 函数库：圆、圆角矩形、星形、路径、平滑并集、发光和阴影。见[`sdf_*` 函数库](/zh/guide/shaders#sdf-library)。
- **在 Web 上。** shader 可以在所有 GPU 目标上运行，包括 `web-gpu`。HTML 导出会把视图转换成普通的 HTML 元素，无法运行 shader，会报告使用 shader 绘制的节点。

完整模型见 [Shader](/zh/guide/shaders)，本教程的代码见 `examples/10-custom-shader`。

<VisoDemo id="spectra" />

