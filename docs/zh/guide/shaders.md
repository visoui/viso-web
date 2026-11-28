# 自定义 Shader

在 `.vs` 文件中声明的 `shader` 在 GPU 上绘制一个盒子。你只用 Viso 的 shader 语言写一次；构建时它会被转换成目标所用的 Metal、WebGPU、Direct3D 12 或 Vulkan 代码，另外还有一份供 headless 运行的 CPU 版本。`ShaderView` 用它绘制，任何节点也都能通过 `paint` 经由 shader 绘制，参数就是普通的值，可以绑定到 state。

想一步步动手，请看 [自定义 Shader 教程](/zh/tutorials/custom-shader)。

## 第一个 shader

```vs [src/ripples.vs]
import viso::math::Vec2F32

// Rings of `tint` spreading out from `center`, `rings` of them across the
// box, fading out toward its edge. Reading `time` keeps the window drawing
// while the ripples are on screen.
shader Ripple {
    instance tint: ColorLinear
    instance rings: F32
    instance center: Vec2F32

    fragment () -> ColorLinear {
        let d = distance(uv, center)
        let wave = 0.5 + 0.5 * cos((d * rings - time * 0.5) * 6.2831855)
        let fade = 1.0 - smoothstep(0.3, 0.5, d)
        let k = wave * fade
        return ColorLinear(tint.r * k, tint.g * k, tint.b * k, 1.0)
    }
}

component Ripples {
    state rings: F32 = 6.0
    view {
        Column {
            gap: 16dp
            ShaderView {
                shader: Ripple { tint: #3366ff, rings: rings, center: Vec2F32::new(0.5, 0.5) }
                width: 288dp
                height: 288dp
            }
            Slider {
                min: 1.0
                max: 16.0
                bind value <=> rings
                width: 288dp
            }
        }
    }
}
```

fragment 入口对盒子的每个像素运行一次，返回它的颜色。shader 的名字 `Ripple` 同时也是其参数的类型：`Ripple { tint: .., rings: .., center: .. }` 是 `ShaderView` 的 `shader` 属性接受的值。拖动滑块改变 `rings`，只会改写这一个参数，不会重新布局或重建任何东西。

`ShaderView` 没有固有尺寸，需要用布局属性给它尺寸。

## shader 的成员

| 成员 | 含义 |
|---|---|
| `instance name: Type` | 由 view 为每个盒子设置的参数 |
| `texture name: Texture2D<Vec4F32>` | 图像参数 |
| `@sampler(..) sampler name: Sampler` | 纹理的采样方式，所有盒子相同 |
| `fn name(..) -> Type { .. }` | 辅助函数 |
| `fragment () -> ColorLinear`（或 `Vec4F32`） | 每个像素的颜色；恰好一个 |
| `vertex (..) -> VertexOutput` | 可选；缺省的 vertex 绘制盒子 |

## 内建输入

每个 shader 无需声明即可读取：

| 名字 | 类型 | 含义 |
|---|---|---|
| `uv` | `Vec2F32` | 盒内位置，左上 `(0, 0)` 到右下 `(1, 1)` |
| `local` | `Vec2F32` | 盒内像素位置，`uv * rect_size` |
| `rect_size` | `Vec2F32` | 盒子的像素尺寸 |
| `rect_pos` | `Vec2F32` | 盒子左上角在目标中的像素位置 |
| `viewport_size` | `Vec2F32` | 目标的像素尺寸 |
| `time` | `F32` | 窗口打开以来的秒数 |

`uv` 与 `local` 来自缺省的 vertex 入口。声明与内建输入同名的成员是错误（`E8107`）。

常见的第一步是按盒子的宽高比校正坐标：

```vs
let aspect = rect_size.x / rect_size.y
let p = Vec2F32((uv.x - 0.5) * aspect, uv.y - 0.5)
```

## 参数

每个 `instance` 成员都是 shader record 的一个字段，按声明顺序排列。view 必须给出每个字段（没有默认值），对应的宿主类型如下：

| shader 中 | view 中 |
|---|---|
| `F32`、`I32`、`U32` | 同名标量 |
| `Vec2F32`、`Vec3F32` | `viso::math` 的值类型：`Vec2F32::new(0.5, 0.5)` |
| `ColorLinear` | `Color`，例如 `#3366ff`，由 sRGB 转换到线性光 |
| `Texture2D<Vec4F32>` | 图像：`asset("images/checker.png")` |

没有参数的 shader 也是一个 record：`ShaderView { shader: Aurora {}; width: fill; height: fill }`。

## 纹理与采样器

```vs
// An image tiled `tiles` times across the box, bent by a wave running out
// from its middle; the sampler shows each texel as a crisp square and tiles
// past the image's edge.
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
```

```vs
ShaderView {
    shader: Lens { tiles: 2.0, image: asset("images/checker.png") }
    width: 288dp
    height: 96dp
}
```

- `@sampler` 接受 `filter: nearest | linear` 与 `address: clamp | repeat | mirror`。不写时为双线性采样、钳到边缘。
- `sample(texture, sampler, uv)` 返回预乘的 RGBA，与 `Image` 显示的一致。`sample_level(texture, sampler, uv, lod)` 指定 mip 级别。
- 一个 shader 至多 4 个纹理、2 个采样器。图像加载完成之前盒子不绘制。

## 让节点经由 shader 绘制：`paint` {#paint}

`ShaderView` 画的是一个空盒子。想让 shader 作用在视图已经画出的东西上（一张卡片、一段文本、一整棵子树），就给那个节点设 `paint`。节点和它的子节点先画到离屏，再由 shader 把节点的盒子画回来，采样它们画出的内容：

```vs
// What the node drew, `strength` of it.
shader Glow {
    instance strength: F32
    texture picture: Texture2D<Vec4F32>
    sampler smooth: Sampler

    fragment () -> Vec4F32 {
        return sample(picture, smooth, uv) * strength
    }
}

component Card {
    state strength: F32 = 0.5
    view {
        Column {
            width: 200dp
            height: 100dp
            Text("hi") { paint: Glow { strength: strength } }
        }
    }
}
```

- 除 `Fragment` 外的所有节点都接受 `paint`。它的值是 shader 的参数，和 `ShaderView` 的 `shader` 完全一样；给其他值报 `E2103`。
- 这个 shader 只采样一个纹理：`picture: Texture2D<Vec4F32>`，即节点及其子树画出的内容。`picture` 不是 record 的字段，由渲染器绑定。没有纹理或有别的纹理的 shader 会在 `paint` 处报 `E8107`。
- 修改参数只会替换参数并重绘该节点，不会重新布局或重建。
- style 不能设置 `paint`，要直接绑定在节点上。

## Shader 语言

shader 代码与 `.vs` 的其余部分写法一样，只限于 GPU 能运行的部分。

**类型**：`Bool`、`I32`、`U32`、`F32`；向量 `Vec2F32` … `Vec4F32`、`Vec2I32` … `Vec4I32`、`Vec2U32` … `Vec4U32`；矩阵 `Mat2F32`、`Mat3F32`、`Mat4F32`；`ColorLinear`；`Texture2D`；`Sampler`。没有 `F64`，也没有字符串、列表或 handle。

**构造与读取**：`Vec3F32(r, g, b)`、`Vec4F32(rgb, 1.0)`、`ColorLinear(r, g, b, a)`；字段 `.x .y .z .w` 或 `.r .g .b .a`，swizzle 如 `.xy`；`v[i]` 取一个分量。向量与标量在运算中自动广播，`as` 在数值类型之间转换（`i as F32`），`a.f(b)` 等同于 `f(a, b)`。

**语句**：`let`、带 `=` 和 `+=` 类赋值的 `let mut`、`if`、作用于 `I32`/`U32`/`Bool` 的 `match`、`return`、`break`，以及 fragment 入口中的 `discard()`。

**循环**必须有界。两端都是字面量的区间自身就是上限；其他情况需要写明最大次数：

```vs
for i in 0..7 {
    let fi = i as F32
    // ...
}

@max_iterations(64)
for i in 0..count {
    // 至多运行 64 次
}
```

shader 内声明的**函数**是纯函数，不能递归：

```vs
shader Plasma {
    instance scale: F32
    instance speed: F32

    // A number in 0..1 from `p`, by arithmetic alone.
    fn hash(p: Vec2F32) -> F32 {
        let mut q = fract(Vec3F32(p.x, p.y, p.x) * 0.1031)
        let k = dot(q, Vec3F32(q.y, q.z, q.x) + Vec3F32(33.33, 33.33, 33.33))
        q = q + Vec3F32(k, k, k)
        return fract((q.x + q.y) * q.z)
    }

    fragment () -> ColorLinear {
        let aspect = rect_size.x / rect_size.y
        let p = Vec2F32((uv.x - 0.5) * aspect, uv.y - 0.5) * scale
        let t = time * speed
        let v = sin(p.x + t) + sin((p.y + t) * 0.5) + sin((p.x + p.y + t) * 0.5)
        let s = v * 0.5
        let c = Vec3F32(0.5, 0.5, 0.5) + Vec3F32(0.5, 0.5, 0.5) * cos(Vec3F32(6.2831855, 6.2831855, 6.2831855) * (Vec3F32(s, s, s) * 0.25 + Vec3F32(0.0, 0.33, 0.67)))
        // A faint grain, so smooth gradients do not band.
        let grain = 0.04 * hash(local)
        return ColorLinear(c.x * c.x + grain, c.y * c.y + grain, c.z * c.z + grain, 1.0)
    }
}
```

**内建函数**：`abs sign floor ceil round trunc fract sqrt inverse_sqrt exp exp2 log log2 sin cos tan asin acos atan atan2 sinh cosh tanh radians degrees pow step min max clamp mix smoothstep length distance dot normalize cross transpose`，fragment 入口及其调用的函数中另有 `dpdx dpdy fwidth sample`，任意位置可用 `sample_level`，以及绘制辅助函数 `rounded_rect_sdf(p, size, radius)`（到圆角矩形的有符号距离，内部为负）、`quad_vertex`、`to_clip` 与 `to_vec4`。

闭包、`await`、`?` 和递归是编译错误（`E8105`），只属于宿主的类型（`E8101`）与 `F64`（`E8102`）同样如此。

## `sdf_*` 函数库 {#sdf-library}

每个 shader 都可以直接调用一套 2D 有符号距离函数，无需声明。形状内部的距离为负，单位与传入的点相同，所以传 `local` 得到的就是像素。只有 shader 实际调用的函数才会编译进去；你自己写的同名 `fn` 优先。

```vs
// A rounded card with a soft glow, its ring cut out of a circle.
shader Badge {
    instance tint: ColorLinear

    fragment () -> Vec4F32 {
        let c = rect_size * 0.5
        let ring = sdf_subtract(sdf_circle(local, c, 40.0), sdf_circle(local, c, 28.0))
        let card = sdf_box(local, c, c - Vec2F32(8.0, 8.0), 12.0)
        let glow = sdf_paint(Vec4F32(tint.r, tint.g, tint.b, 0.4), sdf_glow(card, 8.0))
        let body = sdf_paint(Vec4F32(0.1, 0.1, 0.12, 1.0), sdf_fill(card))
        let mark = sdf_paint(Vec4F32(tint.r, tint.g, tint.b, 1.0), sdf_fill(ring))
        return sdf_over(sdf_over(glow, body), mark)
    }
}
```

| 分类 | 函数 |
|---|---|
| 形状 | `sdf_circle(p, centre, radius)`、`sdf_ellipse(p, centre, radii)`、`sdf_box(p, centre, half, radius)`、`sdf_box_corners(p, centre, half, radii: Vec4F32)`、`sdf_segment(p, a, b)`、`sdf_capsule(p, a, b, radius)`、`sdf_triangle(p, a, b, c)`、`sdf_hexagon(p, centre, radius)`、`sdf_star(p, centre, radius, points, inner)`、`sdf_arc(p, centre, radius, from, to, width)`、`sdf_bezier(p, a, b, c)` |
| 路径 | 先 `sdf_path_start()`，每条边用 `sdf_line_to(path, p, a, b)` 或 `sdf_quad_to(path, p, a, control, b)`，最后用 `sdf_path_nonzero(path)` 或 `sdf_path_evenodd(path)` 读出 |
| 组合 | `sdf_union`、`sdf_intersect`、`sdf_subtract`、`sdf_smooth_union(a, b, k)`、`sdf_smooth_subtract`、`sdf_smooth_intersect`、`sdf_onion(d, width)` |
| 空间变换 | `sdf_rotate(p, centre, angle)`、`sdf_repeat(p, cell)` |
| 覆盖率 | `sdf_fill(d)`、`sdf_stroke(d, width)`、`sdf_cover(d, aa)`、`sdf_soft(d, blur)`、`sdf_glow(d, reach)`、`sdf_box_shadow(p, centre, half, radius, blur)` |
| 颜色 | `sdf_paint(color, coverage)`（预乘）、`sdf_over(below, above)` |

路径逐条边构建，每条边从上一条的终点开始：

```vs
let mut path = sdf_path_start()
path = sdf_line_to(path, local, Vec2F32(12.0, 12.0), Vec2F32(52.0, 12.0))
path = sdf_line_to(path, local, Vec2F32(52.0, 12.0), Vec2F32(52.0, 52.0))
path = sdf_quad_to(path, local, Vec2F32(52.0, 52.0), Vec2F32(32.0, 72.0), Vec2F32(12.0, 52.0))
path = sdf_line_to(path, local, Vec2F32(12.0, 52.0), Vec2F32(12.0, 12.0))
let d = sdf_path_nonzero(path)
```

`sdf_fill` 和 `sdf_stroke` 用 `fwidth` 做抗锯齿，所以和 `sample` 一样，只能在 fragment 入口及其调用的函数中使用。

## 用 `time` 做动画

读取 `time` 的 shader 在它绘制的盒子出现在屏幕上时，会像动画一样让窗口持续出帧。盒子被裁掉、滚出视野或移除后，出帧即停止。只有时钟变化的帧不上传任何数据。headless 测试中时钟是确定的，所以动画 shader 也能与 golden 图对比。

## 游戏画面上的 pass

3D 游戏的 `GameViewport` 有两个自己的 shader 属性：`light_pass` 在 bloom 之前作用于场景的光照，`display_pass` 作用于最终显示的画面。pass shader 采样 `picture`（它拿到的图像），还可以声明 `texture history: Texture2D<Vec4F32>` 来读取自己上一帧的输出。两者都不是 record 的字段：

```vs
// The light, `keep` of it what it drew the last time.
shader Echo {
    instance keep: F32
    texture picture: Texture2D<Vec4F32>
    texture history: Texture2D<Vec4F32>
    sampler linear: Sampler

    fragment () -> Vec4F32 {
        return sample(picture, linear, uv) * (1.0 - keep) + sample(history, linear, uv) * keep
    }
}
```

```vs
GameViewport {
    light_pass: Echo { keep: 0.5 }
    display_pass: Dim { amount: 0.75 }
}
```

读取 `time` 或 `history` 的 pass 会让 viewport 持续绘制。参见 [游戏开发](/zh/guide/game)。

## 后端、CPU 回退与热重载

- `view!` 在构建时编译每个 shader，只为目标的 GPU 后端打包代码：Metal Shading Language、WebGPU 的 WGSL、Direct3D 12 的 HLSL、Vulkan 的 SPIR-V。release 构建在运行时不编译任何 shader 源码。
- 每个 shader 还有一份 CPU 程序，所以 headless 构建和 CPU 渲染的目标画出同样的画面。
- HTML 导出无法运行 shader：它会报告带 `paint` 的节点，并导出不经 shader 的原样绘制。
- `viso run` 期间，编辑 shader 会在后台重新编译，并在帧边界换上。编译失败时上一个正确的 shader 继续运行，错误指向源码行。参见 [热重载](/zh/guide/hot-reload)。

::: tip 写 shader 之前
渐变、多层填充、阴影、内阴影、模糊与毛玻璃都是内建的：`background: [..]` 配 `Fill::linear` 与 `Fill::radial`、`shadow:`、`backdrop: Backdrop { .. }` 以及 `BlurView`。它们开销更低，也不用写代码。参见 [样式](/zh/guide/styling)。
:::

源码：[examples/10-custom-shader](https://github.com/visoui/viso/tree/main/examples/10-custom-shader)、[examples/spectra](https://github.com/visoui/viso/tree/main/examples/spectra)（shader 艺术集）、[examples/materials](https://github.com/visoui/viso/tree/main/examples/materials)。
