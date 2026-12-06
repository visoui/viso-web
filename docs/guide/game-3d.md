# 3D Effects

A 3D game's look comes from the kit: the sky and the air, lights and shadows, water and grass, what surfaces are made of, particles, and a grade over the whole picture. This page goes through each, with the calls that set it and what they cost.

## Where the look is set

Every call on this page is a **presentation** command. It changes what the viewport draws, never what the simulation reads, so a replay, a rollback or a network peer steps the same with or without it. Each setting holds until you set it again. Set what never changes in `startup`, and what moves with time in `frame_update`. The `fixed_update` hook works as well when the look follows the game's state.

Colors are linear RGB, written as a `Vec3F32`; places and sizes are in metres. Two small helpers keep the calls short:

```vs [src/app.vs]
import viso::game::{Startup, GameStart}
import viso::math::Vec3F32

// A place in metres.
fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// A color in linear RGB.
fn rgb(r: F64, g: F64, b: F64) -> Vec3F32 {
    Vec3F32::new(r as F32, g as F32, b as F32)
}

export system Isle implements Startup {
    action startup(cx: GameStart) {
        let kit = cx.kit
        kit.sky(at(-0.6, 0.35, 0.7), 0.0)
        kit.water(0.2, 0.3)
        kit.look("film")
    }
}
```

The snippets below go inside `startup` (or another hook) of a system like this one. `kit` is `cx.kit` in `startup` and `frame.kit` in the frame hooks.

## Sun, sky and air

`kit.sky(sun, stars)` draws a physical sky and lights the world from it. `sun` points toward the sun, up from the ground; the light takes the color sunlight keeps through the air, so a low sun is warm. The sun casts shadows, as finely as `kit.quality` allows. `stars` from 0 to 1 shows the stars once it has set. A terrain bakes its ground's light from a sun of its own (`Terrain::hills(..).sun(dir)`), so give both the same direction.

```vs
kit.sky(at(-0.6, 0.35, 0.7), 0.0)
let haze = Atmosphere::new(rgb(0.78, 0.74, 0.72), 0.002f32, 40.0f32, rgb(0.62, 0.7, 0.86))
kit.atmosphere(haze.thinning(20.0f32, 0.05f32))
kit.mist(at(0.0, 1.0, 0.0), at(12.0, 1.5, 12.0), 0.08, rgb(0.8, 0.85, 0.9))
kit.precipitation(Precipitation::rain(0.4f32))
kit.wind(at(2.0, 0.0, 1.0))
```

| Call | What it does |
| --- | --- |
| `Atmosphere::new(fog, density, start, sky)` | Fog that fades to `fog`, `density` thick per metre, starting `start` metres from the camera, with `sky` as the color behind everything |
| `.thinning(height, falloff)` | The fog is `density` thick at `height` and thins by `falloff` per metre above it (thicker below), so hilltops stand clear of the valley haze |
| `kit.atmosphere(air)`, `kit.clear_atmosphere()` | Sets the air; `Atmosphere::clear()` is a clear day |
| `kit.mist(centre, half, density, color)` | A box of mist about `centre`, `half` its half extents; up to 8, the oldest goes. `kit.clear_mist()` |
| `kit.precipitation(p)` | `Precipitation::rain(amount)`, `::snow(amount)`, `::new(rain, snow, reach)` or `::none()`: amounts from 0 to 1, falling within `reach` metres of the camera (1 to 100) |
| `kit.wind(v)` | The wind in m/s (up to 100): grass, rivers and smoke sway in it, and cloth blows |
| `kit.clear_sky()` | Back to the plain background |

## Light

The sun is the main light. Point lights hang on entities or stand on their own:

```vs
let lantern = cx.spawn(Bundle::empty().model(sphere).decor().at(at(0.0, 2.0, 0.0)))
kit.light(lantern, rgb(1.0, 0.62, 0.3), 5.0, 9.0)
kit.cone(lantern, at(0.0, -0.45, -1.0), 22.0, 42.0)
kit.casting(lantern, true)
kit.light_at(at(4.0, 3.0, 4.0), rgb(0.4, 0.6, 1.0), 3.0, 8.0)
```

| Call | What it does |
| --- | --- |
| `kit.light(id, color, intensity, range)` | A light that follows `id`, reaching `range` metres. Calling it again on the same entity replaces the light |
| `kit.cone(id, direction, inner, outer)` | Makes `id`'s light a spotlight: full inside `inner` degrees of `direction`, dark past `outer` (at most 89°) |
| `kit.casting(id, on)` | Whether `id`'s light casts shadows. It costs a shadow map per light, so turn it on for the few that matter |
| `kit.light_at(at, color, intensity, range)` | A light fixed in place |
| `kit.unlight(id)`, `kit.clear_lights()` | Puts one light out, or all of them |

The stage holds up to 256 lights and the renderer draws the brightest of those the camera sees, so a village of lit windows is fine.

::: tip Set the cone after the light
`kit.light` replaces the whole light, cone included. When you change a spotlight's color or brightness, call `kit.cone` again after it.
:::

How light behaves once it lands is a scene-wide setting, each from 0 (off) to 1:

| Call | What it does |
| --- | --- |
| `kit.bounce(strength)` | Light bounces off what it lands on, so a sunlit wall brightens the ground beside it |
| `kit.reflections(strength)` | What is on screen reflects in smooth surfaces: wet stone, metal, water |
| `kit.shafts(strength)` | Light shows in the air: sun shafts through trees, a lamp's beam in mist |
| `kit.auto_exposure(on)` | The exposure follows the picture's brightness, as an eye adjusts walking from a cave into daylight |

`kit.ambient(color)` is for flat (2D) views: it is the light where no light reaches. See the [2D tutorial](/tutorials/game-2d).

## Water and grass

```vs
kit.water(0.2, 0.3)
kit.grass(0, 90.0, 0.55)
kit.trample(player)
```

`kit.water(level, swell)` floods everything below `level` metres with open water, from glassy (`swell` 0) to a rolling sea (1). Every hollow under the level fills, so a pond and the sea round an island come from one call. `kit.clear_water()` drains it.

`kit.grass(layer, density, height)` grows grass on the terrain where one of its ground layers covers it: 0 is grass, 1 earth, 2 rock and 3 snow. `density` is blades per square metre (up to 400), `height` their height in metres (up to 4). It sways in the wind. `kit.trample(id)` has an entity part the grass where it stands (up to 8 at once); `kit.untrample(id)` and `kit.clear_grass()` undo it.

## Surfaces

A body is drawn in its model's colors. `kit.finish(id, finish)` says what its surface is made of:

```vs
kit.finish(crate_id, metal)
kit.finish(gem, glass)
```

| Finish | Looks like |
| --- | --- |
| `plain` | As drawn by default |
| `matte` | No highlight: cloth, clay, chalk |
| `glass` | Clear, bending what is behind it |
| `metal` | Polished metal |
| `car_paint` | A glossy coat with flakes |
| `glow` | Lit from within |

## Particles, effects and debris

```vs
kit.burst(spark, at(0.0, 2.0, 0.0), 40)
kit.emit(rocket, trail)
kit.effect(chimney, smoke)
kit.debris(at(0.0, 2.0, 0.0), 24, 0.12, 8.0, rgb(0.6, 0.5, 0.4))
kit.shake(0.4, 0.3)
```

| Call | What it does |
| --- | --- |
| `kit.burst(kind, at, count)` | A one-off burst, up to 256 particles a call. Kinds: `spark`, `smoke`, `dust`, `trail`, `fire`, `confetti`, `rain`, `snow` |
| `kit.emit(id, kind)` | Emits `kind` from `id` while it lives (up to 64 emitters); `kit.stop_emit(id)` |
| `kit.effect(id, effect)` | A particle effect run on the GPU where `id` is drawn: `smoke`, `fire`, `sparks` or `dust`, replacing one it had; up to 256. `kit.stop_effect(id)` |
| `kit.debris(at, count, size, speed, color)` | Flings `count` chunks (1 to 256) about `size` metres across at up to `speed` m/s: a wall breaking, a crate splintering |
| `kit.shake(strength, seconds)` | Shakes the camera by up to `strength` metres, fading out; a stronger shake replaces a weaker one |

Particles live on the stage, up to 4096 at a time; past that, new ones take the place of the oldest.

Soft props follow an entity and move with it:

```vs
kit.jelly(slime, 0.75, rgb(0.25, 0.95, 0.55))
kit.cloth(flagpole, 1.3, 2.6, rgb(0.8, 0.2, 0.2))
```

`kit.jelly(id, radius, color)` is a ball (radius up to 4 m) that wobbles as its entity moves and sags under its own weight. `kit.cloth(id, width, height, color)` hangs from its entity by the top edge (up to 4 × 6 m) and swings and blows in the wind. Both rest on the ground under their entity. `kit.drop_soft(id)` removes one; a stage holds up to 16.

## The picture

What the camera sees goes through a post-processing chain, then a grade.

```vs
kit.post("temporal")
kit.look("film")
kit.tone_curve("agx")
kit.vignette(0.3f32)
kit.focus(12.0f32, 3.0f32, 0.008f32)
```

`kit.post(level)` picks the chain:

| Level | What it does |
| --- | --- |
| `auto` | The target's own: glow and smooth edges on a desktop, only the smoothing where bandwidth is dear (a phone, a browser). The default |
| `off` | The picture as drawn |
| `smooth` | Edges smoothed in one pass |
| `glow` | A glow (bloom) around what is near white, and smooth edges |
| `temporal` | A glow, and edges smoothed over several frames: the steadiest picture |

`kit.look(name)` sets the whole grade to a preset. Call it first, then adjust:

| Look | |
| --- | --- |
| `none` | No grade |
| `film` | A filmic curve, a little grain and vignette, a warm glow off the highlights |
| `noir` | No color, more contrast, dark corners, grain |
| `ink` | Black outlines along silhouettes and creases |

Every part of the grade can also be set on its own. A part left at its neutral value costs nothing:

| Call | What it does | Neutral |
| --- | --- | --- |
| `kit.tone_curve(name)` | How brightness past white rolls off: `neutral` (hues kept), `aces` (contrasty), `agx` (highlights go to white without hue shifts), `filmic`, `reinhard`, `linear` (clipped) | `neutral` |
| `kit.grade(exposure, contrast, saturation)` | Exposure in stops, then contrast and saturation | `0`, `1`, `1` |
| `kit.white_balance(temperature, tint)` | Warmer above 0, more magenta above 0, each from −1 to 1 | `0`, `0` |
| `kit.vignette(strength)` | Darkens the corners, 0 to 1 | `0` |
| `kit.film_grain(strength)` | Film grain | `0` |
| `kit.aberration(amount)` | Red and blue spreading apart toward the edges | `0` |
| `kit.glow_tint(color)` | The color the glow is added in | white |
| `kit.fade(color, amount)` | Fades the picture toward `color`, 0 to 1 | `0` |
| `kit.zoom(zoom)` | Zooms in about the centre | `1` |
| `kit.focus(distance, range, blur)` | Depth of field: sharp at `distance` metres and `range` either side, blurring up to `blur` of the picture's height | blur `0` |
| `kit.outlines(width, color, creases)` | Outlines `width` points wide along silhouettes, and creases too when `creases` | width `0` |
| `kit.motion_blur(shutter)` | Streaks across `shutter` of a frame's motion, 0 to 1 | `0` |
| `kit.letterbox(height)` | Black bars covering `height` of the picture at the top and at the bottom, 0 to 0.5 | `0` |
| `kit.lut(asset("looks/dusk.cube"), amount)` | Grades through a color table from a `.cube` file last, `amount` of it | `0` |

A grade is cheap to change every frame: a red pulse when the player is hurt, the focus pulled onto a menu, motion blur that grows with speed.

## Your own passes

`GameViewport` can run the picture through your own [shader](/guide/shaders). `light_pass` runs on the lit picture before the glow, so what it brightens past white blooms. `display_pass` runs last, on the picture as it is shown. The shader reads the frame as `texture picture`, and what the pass drew the frame before as `texture history` if it declares one:

```vs
// The picture pushed outward across a ring `ring` from the middle,
// `strength` of it.
shader Ripple {
    instance strength: F32
    instance ring: F32
    texture picture: Texture2D<Vec4F32>
    sampler linear: Sampler

    fragment () -> Vec4F32 {
        let d = uv - Vec2F32(0.5, 0.5)
        let r = length(d)
        let band = 1.0 - smoothstep(0.0, 0.1, abs(r - ring))
        let push = d / max(r, 0.0001) * band * strength * 0.05
        return sample(picture, linear, uv - push)
    }
}

export component App {
    state ring: F32 = 0.3

    view {
        GameViewport {
            width: fill
            height: fill
            display_pass: Ripple { strength: 1.0, ring: ring }
        }
    }
}
```

The pass's fields are ordinary bindings, so they can follow state or a game query (`game.shock()`) and animate like any other property.

## Quality and cost

The costly effects (shadows, bounced light, reflections, ambient occlusion, mesh detail) scale with one setting:

```vs
kit.quality("adaptive")
kit.detail(1.0f32)
kit.occlusion_culling(true)
```

| `kit.quality(tier)` | |
| --- | --- |
| `auto` | As the target sets each. The default |
| `low`, `medium`, `high`, `ultra` | Sets the shadow maps' size, ambient occlusion's search, reflections' reach, bounced light, meshes' levels of detail and the share of pixels drawn |
| `adaptive` | Moves between the tiers, and the share of pixels within one, to keep each frame within the display's refresh |

| Call | What it does | Default |
| --- | --- | --- |
| `kit.detail(pixels)` | How many pixels a simpler level of a mesh may be off where it is drawn; `0` draws each mesh whole, or as the tier says | `0` |
| `kit.occlusion_culling(on)` | Skips what the largest opaque bodies on screen hide. The picture is the same; a frame among walls draws in less time | off |
| `kit.gpu_cull(on)` | Culls a large crowd of one mesh on the GPU, a row at a time. It pays for wide scatters of heavy meshes; a device that can't culls on the CPU anyway | off |

On phones and in browsers start from `adaptive`: it keeps the frame rate and gives back detail when there is time.

## A day that turns to night

Settings that move with time go in `frame_update`, which runs every drawn frame with the frame's clock. Here the sun crosses the sky every two minutes; the haze, the grade and the white balance follow it, and the stars come out at night:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FrameUpdate, RenderFrame}
import viso::game::scene::Scene
import viso::game::kit::{CameraRig, Terrain, Atmosphere}
import viso::math::{Vec3F32, sin, cos, clamp}

const LAND: Terrain = Terrain::hills(120.0, 12.0).seed(7)

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

fn rgb(r: F64, g: F64, b: F64) -> Vec3F32 {
    Vec3F32::new(r as F32, g as F32, b as F32)
}

// Between `a` and `b`, `t` of the way.
fn mix(a: Vec3F32, b: Vec3F32, t: F64) -> Vec3F32 {
    a.add(b.sub(a).scale(t as F32))
}

export system Day implements Startup + FrameUpdate {
    action startup(cx: GameStart) {
        cx.spawn_scene(Scene::new().terrain(LAND))
        cx.kit.water(0.2, 0.3)
        cx.kit.post("temporal")
        cx.kit.tone_curve("agx")
        cx.kit.camera(CameraRig::fixed(at(0.0, 36.0, 72.0), at(0.0, 2.0, 0.0)).fov(50.0))
    }

    action frame_update(frame: RenderFrame) {
        let kit = frame.kit
        // The sun's angle, starting mid-morning.
        let a = 0.4 + frame.time() / 120.0 * 6.2832
        let up = sin(a)
        // 0 in full day, 1 in full night.
        let night = clamp(0.5 - up * 2.0, 0.0, 1.0)
        kit.sky(at(cos(a), up, 0.3), night)
        let fog = mix(rgb(0.78, 0.74, 0.72), rgb(0.05, 0.07, 0.12), night)
        let sky = mix(rgb(0.62, 0.7, 0.86), rgb(0.02, 0.03, 0.08), night)
        kit.atmosphere(Atmosphere::new(fog, (0.002 + 0.004 * night) as F32, 40.0f32, sky).thinning(20.0f32, 0.05f32))
        kit.grade((-2.0 * night) as F32, 1.05f32, (1.1 - 0.4 * night) as F32)
        kit.white_balance((0.3 - 0.8 * night) as F32, 0.0f32)
    }
}

export component App {
    view {
        GameViewport { width: fill; height: fill; semantics.label: "A day on the hills" }
    }
}
```

![Twelve moments of a two-minute day: morning light on the hills and the pond, dusk, a dark blue night, and dawn](/guide/game-3d/day.webp)

The [3D tutorial](/tutorials/game-3d) builds a whole island this way, with embers that glow, a lantern that casts shadows and a night that falls. [examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d) uses nearly every call on this page. For the scheduler and the world see [Games](/guide/game); for every kit call, the [Game API](/reference/game).
