# Custom shaders

A `shader` declared in a `.vs` file paints a box on the GPU. You write it once in Viso's shader language; the build turns it into Metal, WebGPU, Direct3D 12 or Vulkan code for the target, plus a CPU version for headless runs. A `ShaderView` paints with it, any node can be drawn through one with `paint`, and its parameters are ordinary values you bind to state.

For a step-by-step walkthrough, see the [custom shader tutorial](/tutorials/custom-shader).

## A first shader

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

The fragment entry runs once per pixel of the box and returns its color. The shader's name, `Ripple`, is also the type of its parameters: `Ripple { tint: .., rings: .., center: .. }` is a value a `ShaderView`'s `shader` property takes. Dragging the slider changes `rings`, which rewrites only that parameter. Nothing is laid out or rebuilt.

`ShaderView` has no size of its own, so give it one with layout properties.

## What a shader declares

| Member | Meaning |
|---|---|
| `instance name: Type` | a parameter the view sets, per box |
| `texture name: Texture2D<Vec4F32>` | an image parameter |
| `@sampler(..) sampler name: Sampler` | how textures are sampled, the same for every box |
| `fn name(..) -> Type { .. }` | a helper function |
| `fragment () -> ColorLinear` (or `Vec4F32`) | the color of each pixel; exactly one |
| `vertex (..) -> VertexOutput` | optional; the default one draws the box |

## Built-in inputs

Every shader can read these without declaring them:

| Name | Type | Meaning |
|---|---|---|
| `uv` | `Vec2F32` | position in the box, `(0, 0)` top-left to `(1, 1)` bottom-right |
| `local` | `Vec2F32` | position in the box in pixels, `uv * rect_size` |
| `rect_size` | `Vec2F32` | the box's size in pixels |
| `rect_pos` | `Vec2F32` | the box's top-left in the target, in pixels |
| `viewport_size` | `Vec2F32` | the target's size in pixels |
| `time` | `F32` | seconds since the window opened |

`uv` and `local` come from the default vertex entry. Declaring a member with a built-in's name is an error (`E8107`).

A common start is to correct for the box's aspect ratio:

```vs
let aspect = rect_size.x / rect_size.y
let p = Vec2F32((uv.x - 0.5) * aspect, uv.y - 0.5)
```

## Parameters

Each `instance` member is a field of the shader's record, in declaration order. The view gives every field (there are no defaults), with these host types:

| In the shader | In the view |
|---|---|
| `F32`, `I32`, `U32` | the same scalar |
| `Vec2F32`, `Vec3F32` | `viso::math`'s value types: `Vec2F32::new(0.5, 0.5)` |
| `ColorLinear` | a `Color` such as `#3366ff`, converted from sRGB to linear light |
| `Texture2D<Vec4F32>` | an image: `asset("images/checker.png")` |

A shader with no parameters is still a record: `ShaderView { shader: Aurora {}; width: fill; height: fill }`.

## Textures and samplers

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

- `@sampler` takes `filter: nearest | linear` and `address: clamp | repeat | mirror`. Without it, sampling is bilinear and clamped to the edge.
- `sample(texture, sampler, uv)` returns premultiplied RGBA, the way an `Image` shows it. `sample_level(texture, sampler, uv, lod)` picks a mip level.
- A shader takes up to 4 textures and 2 samplers. The box is not drawn until its images are loaded.

## Drawing a node through a shader: `paint` {#paint}

A `ShaderView` paints an empty box. To run a shader over something the view already draws — a card, a text, a whole subtree — give that node a `paint`. The node and its children are drawn offscreen first, and the shader paints the node's box back, sampling what they drew:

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

- Every node except `Fragment` takes `paint`. Its value is a shader's parameters, exactly as `ShaderView`'s `shader` takes them; anything else is `E2103`.
- The shader samples exactly one texture, `picture: Texture2D<Vec4F32>`: what the node and its subtree drew. `picture` is not a field of the record; the renderer binds it. A shader with no texture, or with other textures, is `E8107` at the `paint`.
- Changing a parameter replaces only the parameters and repaints that node. Nothing is laid out or rebuilt.
- A style cannot set `paint`; bind it on the node.

## The shader language

Shader code looks like the rest of `.vs`, restricted to what a GPU can run.

**Types:** `Bool`, `I32`, `U32`, `F32`; vectors `Vec2F32` … `Vec4F32`, `Vec2I32` … `Vec4I32`, `Vec2U32` … `Vec4U32`; matrices `Mat2F32`, `Mat3F32`, `Mat4F32`; `ColorLinear`; `Texture2D`; `Sampler`. There is no `F64`, no strings, lists or handles.

**Constructing and reading values:** `Vec3F32(r, g, b)`, `Vec4F32(rgb, 1.0)`, `ColorLinear(r, g, b, a)`; fields `.x .y .z .w` or `.r .g .b .a`, swizzles like `.xy`; `v[i]` for a lane. Vectors and scalars broadcast in arithmetic, `as` converts between number types (`i as F32`), and `a.f(b)` is `f(a, b)`.

**Statements:** `let`, `let mut` with `=` and `+=`-style assignment, `if`, `match` on `I32`, `U32` or `Bool`, `return`, `break`, and `discard()` in the fragment entry.

**Loops** must be bounded. A range with literal ends is its own limit; any other needs a stated maximum:

```vs
for i in 0..7 {
    let fi = i as F32
    // ...
}

@max_iterations(64)
for i in 0..count {
    // runs at most 64 times
}
```

**Functions** declared inside the shader are pure and cannot recurse:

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

**Built-in functions:** `abs sign floor ceil round trunc fract sqrt inverse_sqrt exp exp2 log log2 sin cos tan asin acos atan atan2 sinh cosh tanh radians degrees pow step min max clamp mix smoothstep length distance dot normalize cross transpose`, plus `dpdx dpdy fwidth sample` in the fragment entry and the functions it calls, `sample_level` anywhere, and the drawing helpers `rounded_rect_sdf(p, size, radius)` (signed distance to a rounded rectangle, negative inside), `quad_vertex`, `to_clip` and `to_vec4`.

Closures, `await`, `?` and recursion are compile errors (`E8105`), as are host-only types (`E8101`) and `F64` (`E8102`).

## The `sdf_*` library {#sdf-library}

Every shader can call a library of 2D signed-distance functions without declaring them. Distances are negative inside a shape and in the units of the point you pass, so `local` gives pixels. Only the functions a shader calls are compiled into it, and a `fn` of your own with the same name takes precedence.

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

| Group | Functions |
|---|---|
| Shapes | `sdf_circle(p, centre, radius)`, `sdf_ellipse(p, centre, radii)`, `sdf_box(p, centre, half, radius)`, `sdf_box_corners(p, centre, half, radii: Vec4F32)`, `sdf_segment(p, a, b)`, `sdf_capsule(p, a, b, radius)`, `sdf_triangle(p, a, b, c)`, `sdf_hexagon(p, centre, radius)`, `sdf_star(p, centre, radius, points, inner)`, `sdf_arc(p, centre, radius, from, to, width)`, `sdf_bezier(p, a, b, c)` |
| Paths | `sdf_path_start()`, then `sdf_line_to(path, p, a, b)` and `sdf_quad_to(path, p, a, control, b)` per edge, read with `sdf_path_nonzero(path)` or `sdf_path_evenodd(path)` |
| Combining | `sdf_union`, `sdf_intersect`, `sdf_subtract`, `sdf_smooth_union(a, b, k)`, `sdf_smooth_subtract`, `sdf_smooth_intersect`, `sdf_onion(d, width)` |
| Space | `sdf_rotate(p, centre, angle)`, `sdf_repeat(p, cell)` |
| Coverage | `sdf_fill(d)`, `sdf_stroke(d, width)`, `sdf_cover(d, aa)`, `sdf_soft(d, blur)`, `sdf_glow(d, reach)`, `sdf_box_shadow(p, centre, half, radius, blur)` |
| Color | `sdf_paint(color, coverage)` (premultiplied), `sdf_over(below, above)` |

A path is built edge by edge, each from the end of the one before:

```vs
let mut path = sdf_path_start()
path = sdf_line_to(path, local, Vec2F32(12.0, 12.0), Vec2F32(52.0, 12.0))
path = sdf_line_to(path, local, Vec2F32(52.0, 12.0), Vec2F32(52.0, 52.0))
path = sdf_quad_to(path, local, Vec2F32(52.0, 52.0), Vec2F32(32.0, 72.0), Vec2F32(12.0, 52.0))
path = sdf_line_to(path, local, Vec2F32(12.0, 52.0), Vec2F32(12.0, 12.0))
let d = sdf_path_nonzero(path)
```

`sdf_fill` and `sdf_stroke` antialias with `fwidth`, so like `sample` they work only in the fragment entry and the functions it calls.

## Animating with `time`

A shader that reads `time` keeps the window producing frames while a box it paints is on screen, as an animation does. When the box is clipped away, scrolled off or removed, the frames stop. A frame where only the clock moved uploads no data. In headless tests the clock is deterministic, so animated shaders can be held to golden images.

## Passes over a game's picture

A 3D game's `GameViewport` takes two shader properties of its own: `light_pass` runs over the scene's light before bloom, and `display_pass` runs over the picture as it is finally shown. A pass shader samples `picture`, the image it is given, and may also declare `texture history: Texture2D<Vec4F32>` to read what it produced the frame before. Neither is a field of the record:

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

A pass that reads `time` or `history` keeps the viewport drawing. See [Games](/guide/game).

## Backends, fallback and hot reload

- `view!` compiles each shader at build time and packs the code for the target's GPU backend only: Metal Shading Language, WGSL for WebGPU, HLSL for Direct3D 12, SPIR-V for Vulkan. A release build compiles no shader source at run time.
- Every shader also gets a CPU program, so headless builds and CPU-rendered targets draw the same picture.
- An HTML export cannot run shaders: it reports a node with a `paint` and exports it drawn without the shader.
- During `viso run`, editing a shader recompiles it in the background and swaps it in at a frame boundary. A shader that fails to compile keeps the last good one running, and the error points at the source line. See [Hot reload](/guide/hot-reload).

::: tip Before writing a shader
Gradients, multiple fills, shadows, inner shadows, blur and frosted glass are built in: `background: [..]` with `Fill::linear` and `Fill::radial`, `shadow:`, `backdrop: Backdrop { .. }` and `BlurView`. They are cheaper and need no code. See [Styling](/guide/styling).
:::

Sources: [examples/10-custom-shader](https://github.com/visoui/viso/tree/main/examples/10-custom-shader), [examples/spectra](https://github.com/visoui/viso/tree/main/examples/spectra) (a gallery of shader art), [examples/materials](https://github.com/visoui/viso/tree/main/examples/materials).
