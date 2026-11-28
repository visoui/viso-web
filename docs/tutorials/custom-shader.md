# Write a custom shader

In this tutorial you paint a box with a fragment shader you write yourself, in the same `.vs` file as the view that shows it: first a gradient, then rings whose count a slider controls, then rings that move, and finally an image bent by a lens. The build compiles each shader for the target's GPU backend, and the headless renderer runs it too, so tests can see what it draws.

::: info What you need
The Viso CLI (see [Before you start](/tutorials/#before-you-start)). About 20 minutes. Some familiarity with GLSL, WGSL or Metal shading helps but is not required.
:::

## 0. Create the project

Create an app and start it:

```bash
viso new ripples
cd ripples
viso run
```

Delete the template's counter test, since you are about to replace the counter:

```bash
rm tests/ui/clicks.tape
```

Keep `viso run` open: shader edits hot-reload like any other `.vs` edit. A shader that does not compile never reaches the window: the app keeps drawing with the last good one and shows the error.

## 1. A first brush

A `shader` declares a **brush**: code that paints a node's box. Its `fragment` function runs once per pixel and returns that pixel's colour. Inside it, a few built-ins are always available:

| Built-in | Type | What it is |
|---|---|---|
| `uv` | `Vec2F32` | position in the box, `(0, 0)` at the top left to `(1, 1)` at the bottom right |
| `local` | `Vec2F32` | position in the box in pixels, `uv * rect_size` |
| `rect_size` | `Vec2F32` | the box's size in pixels |
| `time` | `F32` | seconds since the window opened |

A `ShaderView` paints its box with the brush given by its `shader` property. It has no size of its own, so give it one. Replace `src/app.vs`:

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

The box shows a gradient: red grows to the right, green downward.

## 2. Parameters

`instance` members are the brush's parameters, and the shader's name is also the record type that carries them: `Ripple { tint: …, rings: …, center: … }`. Every parameter must be given. A `ColorLinear` parameter takes an ordinary colour like `#3366ff`, converted from sRGB for you, and `F32` and `Vec2F32` take the matching values.

Bind a parameter to state like any property. Here a `Slider` drives `rings`; only the shader's parameters are rewritten when it moves, with no layout and no rebuild.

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

## 3. Motion and helper functions

Read `time` and the brush animates: the window keeps drawing while the shader is on screen, and stops when it is scrolled away or hidden. A second parameter, `speed`, scales the motion, and `smoothstep` fades the rings toward the edge.

Shaders can declare their own functions with `fn`. They are pure: no state, no allocation, no recursion. Loops must have a bound known at compile time.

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

::: info What shader code can use
Scalars (`F32`, `I32`, `U32`, `Bool`), vectors and matrices (`Vec2F32` … `Mat4F32`), `ColorLinear`, `let` and `let mut`, `if`, bounded `for`, and the usual intrinsics: `sin`, `cos`, `mix`, `clamp`, `smoothstep`, `step`, `fract`, `floor`, `length`, `distance`, `dot`, `pow` and so on. `F64`, strings, lists and anything that touches app state are not available in a shader.
:::

## 4. Textures and samplers

A `texture` member is a parameter that takes an image from `assets/`; a `sampler` member is the brush's own setting for how it reads one. `@sampler(filter: nearest, address: repeat)` shows each texel as a crisp square and tiles the image past its edge. `sample(image, pixels, at)` reads the image at `at`, in `uv` units.

Any PNG will do. The framework's example uses a 2×2 checker, [`checker.png`](https://github.com/visoui/viso/tree/main/examples/10-custom-shader/assets/images); save it, or a PNG of your own, as `assets/images/checker.png`.

`asset("images/checker.png")` is checked when the app compiles: a missing file is an error, not a blank box. The `Lens` shader below tiles the image three times across and once down per `tiles`, and bends it with a wave running out from the middle:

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

A brush may bind up to four textures and two samplers.

## Where to go from here

- **Use it as a background.** A `ShaderView` with `width: fill; height: fill` at the bottom of a `Stack` paints behind the rest of the view; the *Moonmint* game draws its night sky that way.
- **More art.** The *Spectra* demo's shader page has noise, fractal Brownian motion and a Mandelbrot dive, all in `.vs`.
- **Draw a node through it.** Any node takes a `paint`: the node and its subtree are drawn first, and your shader paints them back from a `picture` texture. See [Drawing a node through a shader](/guide/shaders#paint).
- **Shapes without the maths.** Every shader can call the `sdf_*` library of circles, rounded boxes, stars, paths, smooth unions, glows and shadows. See [The `sdf_*` library](/guide/shaders#sdf-library).
- **On the web.** Shaders run on every GPU target, including `web-gpu`. An HTML export, which turns views into plain HTML elements, cannot run them and reports the node that paints with one.

See [Shaders](/guide/shaders) for the full model, and the `examples/10-custom-shader` source for this tutorial's code.

<VisoDemo id="spectra" />

