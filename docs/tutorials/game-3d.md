# Make a 3D game

In this tutorial you make *Ember Isle*, a small third-person game in `.vs`. Pip walks a hilly island at dusk, gathering eight embers before the clock runs out and night falls, while the Mossbacks give chase. Along the way you will build a world from terrain and scattered props, put water, sky and haze over it, walk a character with a camera that follows it, light the scene with glowing embers and a lantern that casts shadows, darken it into night, knock over rigid bodies, and test the whole game from recorded input.

![Pip on the hill above the pond, embers glowing among the trees, a stack of crates beside the path and the HUD along the top](/tutorials/game-3d/hero.webp)

::: info What you need
The Viso CLI (see [Before you start](/tutorials/#before-you-start)) on a desktop: macOS, Windows or Linux. About an hour. The [2D tutorial](/tutorials/game-2d) introduces systems, queries and tapes more slowly; it helps to have done it, but it is not required.
:::

The finished game is in the framework repository as [`examples/ember-isle`](https://github.com/visoui/viso/tree/main/examples/ember-isle), and its `steps/` directory holds the file as each step below leaves it.

## How a 3D game is put together

A game has two halves, side by side in `.vs`:

- A **system** is the game. It runs on a fixed tick, 60 times a second, from the input of that tick and a seeded random source, so the same input always replays the same run. It owns the game's state and changes the **world**: the entities, their bodies and how they look.
- **Components** are the screen. `GameViewport` draws the world, and everything over it (the HUD, the title card) is ordinary UI that reads the game through the system's `@query` functions, as `game.<query>()`.

In 3D the world is in metres, with y up. Three things build it:

- A **scene** lays out what does not move: the terrain, trees, rocks. It is a value you build once and spawn.
- **Bundles** make the entities that do: a character, a pickup, a crate. Each has a body for the physics and a model to draw.
- The **kit** (`frame.kit`) dresses the stage and directs it: water, sky, fog, lights, effects, sounds, the camera, and simple behaviours for the characters. What the kit draws or plays never feeds back into the simulation, so it costs a replay nothing.

## 0. Create the project

Create a project from the game template:

```bash
viso new ember_isle --template game
cd ember_isle
```

The template is a game with no picture yet: a `Player` system that counts jumps, a hint, and a test of each. You will replace all of it, so remove the template's tests:

```bash
rm tests/game/jump.tape tests/ui/hint.tape
```

and delete the `[app]` table from `i18n/en.toml`, leaving the file empty: its one message is the hint's, and step 3 adds the HUD's.

### The rigid server

The template steps on the built-in `arcade` physics: boxes that never turn. A 3D game wants the **rigid** server from `viso-game-rigid`: characters that walk up slopes, and bodies that tumble. Three changes switch it on.

Add the crate to `Cargo.toml`, beside `viso-game-view` and written the same way (the same version, or with `--framework`, the same path with `rigid` in place of `view`):

```toml [Cargo.toml]
[dependencies]
viso = { version = "…", default-features = false }
viso-game-view = { version = "…" }
viso-game-rigid = { version = "…" }
```

Name the engine in `Viso.toml`:

```toml [Viso.toml]
[package]
name = "ember_isle"
language = "1.0"

[i18n]
source = "en"

[simulation]
tick_rate = 60
physics = "rigid"
```

And install it when the app starts, in `src/app.rs`. While you are there, give the window a title and a wider size:

```rust [src/app.rs]
use viso::prelude::*;

/// The app, whose view is `app.vs`.
pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        // Text renders with the faces in `assets/fonts/`, the same on every
        // platform and in headless snapshots; while it holds none, in the
        // platform's fonts.
        cx.use_packaged_fonts(viso::packaged_fonts!());
        // The game steps on the rigid-body server `Viso.toml` names.
        viso_game_view::install_plugin(|| Box::new(viso_game_rigid::RigidPhysics));
        App
    }

    fn window_config(&self) -> WindowConfig {
        WindowConfig {
            title: "Ember Isle".to_owned(),
            size: (1200.0, 720.0),
            ..WindowConfig::default()
        }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

The engine is part of the build's identity: a game that names one nobody installed does not start (`E9116`), so a replay always steps on the engine it was recorded on.

## 1. An island

Start with the world. `Terrain::hills(120.0, 12.0)` is ground 120 m across with hills up to 12 m; `.seed(7)` picks which hills, `.feature(34.0)` spaces them about 34 m apart, and `.sun(...)` bakes the ground lit by a low sun in the west, each rise shading what lies behind it. `LAND.smooth_at(x, z)` answers the ground's height anywhere, which the game uses to stand things on it.

The scene puts the terrain in, two big trees by the pond (`tree(at, height, seed)` grows one from a seed; only its trunk collides), and scatters 60 small trees and 40 rocks over a 100 m square: each copy stands on the ground where it falls, turned and sized by the seed, and is drawn within `reach` metres of the camera.

Then the kit dresses it:

- `kit.water(SEA, 0.3)` floods everything below 0.2 m: the sea round the island, and the pond in its middle. `0.3` is how much the surface swells.
- `kit.sky(sun, stars)` draws a sky lit from the same direction as the terrain, with no stars yet.
- `kit.atmosphere(...)` hazes the distance. `Atmosphere::new(fog, density, start, sky)` takes the colour of the fog, how thick it is, how far from the camera it begins, and the colour it gives the sky; `.thinning(20.0, 0.05)` thins it above 20 m, so the hilltops stand clear of the haze in the valleys.

Last, a fixed camera on a hill to the south looks down at the pond. Replace `src/app.vs`:

```vs [src/app.vs]
// Ember Isle, step 1: an island of hills, trees and a pond, under a low
// evening sun.

import viso::game::{Startup, GameStart}
import viso::game::scene::Scene
import viso::game::kit::{CameraRig, Terrain, Prefab, Atmosphere}
import viso::math::Vec3F32

// The island: 120 m across, hills up to 12 m, lit by a low sun in the west.
const LAND: Terrain = Terrain::hills(120.0, 12.0)
    .seed(7)
    .feature(34.0)
    .sun(Vec3F32::new(-0.6f32, 0.35f32, 0.7f32))
// The sea's level.
const SEA: F64 = 0.2

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

// Where Pip starts: on the hill south of the pond.
fn home() -> Vec3F32 {
    at(-8.0, ground(-8.0, 22.0) + 1.5, 22.0)
}

export system Isle implements Startup {
    action startup(cx: GameStart) {
        let kit = cx.kit
        // The land, two big trees by the pond, and a scatter of trees and
        // rocks over the hills.
        cx.spawn_scene(
            Scene::new()
                .terrain(LAND)
                .tree(at(8.0, ground(8.0, -6.0), -6.0), 9.0f32, 3)
                .tree(at(-14.0, ground(-14.0, 10.0), 10.0), 11.0f32, 8)
                .scatter(Prefab::tree, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 60, 12, 140.0f32)
                .scatter(Prefab::rock, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 40, 4, 120.0f32)
        )
        // The sea fills every hollow below its level: the pond, and the
        // ocean around the island.
        kit.water(SEA, 0.3)
        // The sky lit by the same sun, and a light haze that thickens with
        // distance and thins with height.
        kit.sky(at(-0.6, 0.35, 0.7), 0.0)
        let haze = Atmosphere::new(at(0.78, 0.74, 0.72), 0.002f32, 40.0f32, at(0.62, 0.7, 0.86))
        kit.atmosphere(haze.thinning(20.0f32, 0.05f32))
        // A camera on a hill to the south, looking down at the pond.
        kit.camera(CameraRig::fixed(at(0.0, 36.0, 72.0), at(0.0, 2.0, 0.0)).fov(50.0))
    }
}

export component App {
    view {
        GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
    }
}
```

Run it:

```bash
viso run
```

![The island from the south: hills and a pond under a hazy evening sky, trees and rocks scattered over the slopes, the sea beyond](/tutorials/game-3d/island.webp)

::: tip Keep it running
`viso run` hot-reloads every `.vs` file you save, the game's systems too. A change to an action applies while you play, the world and its state kept; a change to `startup`, like the fog here, rebuilds the world. Keep it open through the tutorial.
:::

## 2. Pip walks the island

Now a hero. `Prefab::hero` is a ready-made character: a body 0.8 m wide and 1.8 m tall that walks, climbs slopes and steps up small ledges, and a model to draw it. The system keeps its `EntityId` in a state, and `home()` places it on the hill south of the pond.

The game's own controls come next. An `@derive(InputAction)` enum names the actions, and an `InputMap` binds keys and pad buttons to them; `move_axes` binds WASD and the left stick to the movement axes. Export the map as a constant, and the game reads its input through it.

```vs
@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
}
```

The camera becomes a **rig** that follows Pip: 11 m behind, looking down 22°, turned to `yaw`, and easing after Pip with a lag of 0.18 s rather than snapping to it. Q and E turn `yaw`, and the rig with it.

Each tick, `fixed_update` reads the input and moves Pip. The stick's push is relative to the screen, so `relative_to` turns it by the camera's yaw: forward always walks away from the camera. `walk` sets Pip's speed over the ground for the tick, and `jump` gives an upward speed, only while `on_floor` says Pip stands on something.

```vs
    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // Q and E turn the camera round Pip.
        let mut turn = 0.0
        if input.held(Act::TurnLeft) { turn -= TURN }
        if input.held(Act::TurnRight) { turn += TURN }
        if turn != 0.0 {
            yaw += turn
            camera(frame.kit)
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        // The stick's push, turned to the way the camera looks:
        // forward walks away from it.
        let along = input.move_axes().relative_to(-yaw / 57.29578)
        let pace = if input.held(Act::Sprint) { RUN } else { WALK }
        frame.physics.walk(id, along.x * pace, -along.y * pace)
        if input.pressed(Act::Jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, LEAP)
            jumps += 1
        }
    }
```

`jumps` is marked `@probe`: a test can read it, and step 7 does.

::: details The complete file
```vs [src/app.vs]
// Ember Isle, step 2: Pip walks the island with the camera behind,
// sprints, jumps, and turns the camera with Q and E.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::scene::Scene
import viso::game::kit::{Kit, CameraRig, Terrain, Prefab, Atmosphere}
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick}
import viso::math::Vec3F32

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(Key::ShiftLeft, Act::Sprint)
    .pad(PadButton::LeftTrigger, Act::Sprint)
    .key(Key::Q, Act::TurnLeft)
    .pad(PadButton::LeftShoulder, Act::TurnLeft)
    .key(Key::E, Act::TurnRight)
    .pad(PadButton::RightShoulder, Act::TurnRight)
    .move_axes(KeySet::wasd(), PadStick::Left)

// The island: 120 m across, hills up to 12 m, lit by a low sun in the west.
const LAND: Terrain = Terrain::hills(120.0, 12.0)
    .seed(7)
    .feature(34.0)
    .sun(Vec3F32::new(-0.6f32, 0.35f32, 0.7f32))
// The sea's level.
const SEA: F64 = 0.2
// Metres a second walking and sprinting, and the jump's upward speed.
const WALK: F32 = 6.0f32
const RUN: F32 = 10.0f32
const LEAP: F32 = 7.0f32
// Degrees the camera turns a tick while Q or E is held.
const TURN: F64 = 2.0

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

// Where Pip starts: on the hill south of the pond.
fn home() -> Vec3F32 {
    at(-8.0, ground(-8.0, 22.0) + 1.5, 22.0)
}

export system Isle implements Startup + FixedUpdate {
    state pip: Option<EntityId> = Option::None
    @probe state jumps = 0
    // Which way the camera looks, in degrees: 0 along -z.
    state yaw: F64 = 0.0

    action startup(cx: GameStart) {
        let kit = cx.kit
        // The land, two big trees by the pond, and a scatter of trees and
        // rocks over the hills.
        cx.spawn_scene(
            Scene::new()
                .terrain(LAND)
                .tree(at(8.0, ground(8.0, -6.0), -6.0), 9.0f32, 3)
                .tree(at(-14.0, ground(-14.0, 10.0), 10.0), 11.0f32, 8)
                .scatter(Prefab::tree, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 60, 12, 140.0f32)
                .scatter(Prefab::rock, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 40, 4, 120.0f32)
        )
        // The sea fills every hollow below its level: the pond, and the
        // ocean around the island.
        kit.water(SEA, 0.3)
        // The sky lit by the same sun, and a light haze that thickens with
        // distance and thins with height.
        kit.sky(at(-0.6, 0.35, 0.7), 0.0)
        let haze = Atmosphere::new(at(0.78, 0.74, 0.72), 0.002f32, 40.0f32, at(0.62, 0.7, 0.86))
        kit.atmosphere(haze.thinning(20.0f32, 0.05f32))
        // Pip: the hero prefab, a character body with its model.
        let id = cx.world.spawn(Bundle::prefab(Prefab::hero).at(home()))
        pip = Option::Some(id)
        camera(kit)
    }

    // The camera follows Pip from behind and above, turned to `yaw`.
    action camera(kit: Kit) {
        match pip {
            Option::Some(id) => kit.camera(CameraRig::follow(id)
                .distance(11.0)
                .pitch(-22.0)
                .yaw(yaw)
                .lag(0.18)
                .fov(55.0))
            Option::None => {}
        }
    }

    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // Q and E turn the camera round Pip.
        let mut turn = 0.0
        if input.held(Act::TurnLeft) { turn -= TURN }
        if input.held(Act::TurnRight) { turn += TURN }
        if turn != 0.0 {
            yaw += turn
            camera(frame.kit)
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        // The stick's push, turned to the way the camera looks:
        // forward walks away from it.
        let along = input.move_axes().relative_to(-yaw / 57.29578)
        let pace = if input.held(Act::Sprint) { RUN } else { WALK }
        frame.physics.walk(id, along.x * pace, -along.y * pace)
        if input.pressed(Act::Jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, LEAP)
            jumps += 1
        }
    }
}

export component App {
    view {
        GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
    }
}
```
:::

Walk Pip about with WASD, sprint with Shift, jump with Space, and turn the camera with Q and E. Pip climbs the hills, bumps into the two big trees, and wades into the pond. The scattered trees and rocks are scenery only, drawn but with no collider, which is what keeps a scatter of thousands cheap; Pip walks through them.

![Pip, from behind and above, on the hill south of the pond](/tutorials/game-3d/pip.webp)

## 3. Embers to gather

Eight embers lie about the island. `spot(i)` places ember `i` on a ring round the pond, moving it outward until it stands on dry land.

An ember is a **sensor**: a body that stops nothing and only reports what touches it. Three kit calls make it burn: `Finish::glow` makes its sphere glow white-hot, `Effect::fire` sets flames on it, and `kit.light(e, GLOW, 4.0, 8.0)` hangs an orange point light on it, intensity 4, reaching 8 m, so each ember lights the grass round it.

```vs
        for i in 0..EMBERS {
            let e = cx.world.spawn(Bundle::sensor(at(0.5, 0.5, 0.5))
                .at(spot(i))
                .model(Model::sphere)
                .tag(Tag::ember))
            kit.finish(e, Finish::glow)
            kit.effect(e, Effect::fire)
            kit.light(e, GLOW, 4.0, 8.0)
            embers.push(e)
        }
```

Tags tell entities apart. `@derive(GameTag) enum Tag` declares the game's own; Pip and each ember get one with `.tag(...)`. When two bodies begin to touch, the system's `collision` runs (it now implements `CollisionListener`). `event.other_of(me)` gives the body Pip touched; if it is an ember, it goes, with a burst of sparks and a sound placed where it was.

```vs
    // Pip touching an ember gathers it.
    action collision(event: CollisionEvent) {
        let world = event.world
        let kit = event.kit
        let me = match pip {
            Option::Some(me) => me
            Option::None => { return }
        }
        let other = match event.other_of(me) {
            Option::Some(other) => other
            Option::None => { return }
        }
        if world.has_tag(other, Tag::ember) {
            let p = world.position(other)
            world.despawn(other)
            embers.retain(|e| e != other)
            gathered += 1
            kit.burst(Particle::spark, p, 40)
            kit.sound_at(Sfx::coin, p)
        }
    }
```

The HUD is plain UI over the viewport. The system answers two queries, `found()` and `total()`, and a pill in the corner shows them through `tr`, so its text comes from the message catalog. Put the HUD's messages in `i18n/en.toml`:

```toml [i18n/en.toml]
[hud]
embers = "Embers"
count = "{found} / {total}"
```

```vs
export component App {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
            // The HUD: a pill in the top left corner, over the game.
            Row {
                stack.align: Alignment2D::top_start
```

::: details The complete file
```vs [src/app.vs]
// Ember Isle, step 3: embers to gather, and a HUD that counts them.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId}
import viso::game::scene::Scene
import viso::game::kit::{Kit, CameraRig, Terrain, Prefab, Model, Atmosphere}
import viso::game::kit::{Finish, Effect, Particle, Sfx}
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick}
import viso::math::{Vec3F32, sin, cos}
import viso::i18n::tr

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(Key::ShiftLeft, Act::Sprint)
    .pad(PadButton::LeftTrigger, Act::Sprint)
    .key(Key::Q, Act::TurnLeft)
    .pad(PadButton::LeftShoulder, Act::TurnLeft)
    .key(Key::E, Act::TurnRight)
    .pad(PadButton::RightShoulder, Act::TurnRight)
    .move_axes(KeySet::wasd(), PadStick::Left)

@derive(GameTag)
export enum Tag {
    pip
    ember
}

// The island: 120 m across, hills up to 12 m, lit by a low sun in the west.
const LAND: Terrain = Terrain::hills(120.0, 12.0)
    .seed(7)
    .feature(34.0)
    .sun(Vec3F32::new(-0.6f32, 0.35f32, 0.7f32))
// The sea's level.
const SEA: F64 = 0.2
// Metres a second walking and sprinting, and the jump's upward speed.
const WALK: F32 = 6.0f32
const RUN: F32 = 10.0f32
const LEAP: F32 = 7.0f32
// Degrees the camera turns a tick while Q or E is held.
const TURN: F64 = 2.0
// How many embers lie about the island.
const EMBERS: I64 = 8
// An ember's warm glow.
const GLOW: Vec3F32 = Vec3F32::new(1.0f32, 0.55f32, 0.2f32)

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

// Where Pip starts: on the hill south of the pond.
fn home() -> Vec3F32 {
    at(-8.0, ground(-8.0, 22.0) + 1.5, 22.0)
}

// Where ember `i` lies: around the pond, 14 to 30 m out, pushed further
// out until it stands on dry land.
fn spot(i: I64) -> Vec3F32 {
    let a = (i as F64) * 0.785398 + 0.3
    let mut r = 14.0 + ((i * 7) % 3) as F64 * 8.0
    while r < 44.0 && ground(cos(a) * r, sin(a) * r) < SEA + 0.8 {
        r += 2.0
    }
    let x = cos(a) * r
    let z = sin(a) * r
    at(x, ground(x, z) + 1.0, z)
}

export system Isle implements Startup + FixedUpdate + CollisionListener {
    state pip: Option<EntityId> = Option::None
    state embers: List<EntityId> = []
    @probe state gathered = 0
    @probe state jumps = 0
    // Which way the camera looks, in degrees: 0 along -z.
    state yaw: F64 = 0.0

    @query fn found() -> I64 { gathered }
    @query fn total() -> I64 { EMBERS }

    action startup(cx: GameStart) {
        let kit = cx.kit
        // The land, two big trees by the pond, and a scatter of trees and
        // rocks over the hills.
        cx.spawn_scene(
            Scene::new()
                .terrain(LAND)
                .tree(at(8.0, ground(8.0, -6.0), -6.0), 9.0f32, 3)
                .tree(at(-14.0, ground(-14.0, 10.0), 10.0), 11.0f32, 8)
                .scatter(Prefab::tree, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 60, 12, 140.0f32)
                .scatter(Prefab::rock, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 40, 4, 120.0f32)
        )
        // The sea fills every hollow below its level: the pond, and the
        // ocean around the island.
        kit.water(SEA, 0.3)
        // The sky lit by the same sun, and a light haze that thickens with
        // distance and thins with height.
        kit.sky(at(-0.6, 0.35, 0.7), 0.0)
        let haze = Atmosphere::new(at(0.78, 0.74, 0.72), 0.002f32, 40.0f32, at(0.62, 0.7, 0.86))
        kit.atmosphere(haze.thinning(20.0f32, 0.05f32))
        // Pip: the hero prefab, a character body with its model.
        let id = cx.world.spawn(Bundle::prefab(Prefab::hero).at(home()).tag(Tag::pip))
        pip = Option::Some(id)
        // The embers: floating sensors, each a white-hot core in flames,
        // lighting the ground around it.
        for i in 0..EMBERS {
            let e = cx.world.spawn(Bundle::sensor(at(0.5, 0.5, 0.5))
                .at(spot(i))
                .model(Model::sphere)
                .tag(Tag::ember))
            kit.finish(e, Finish::glow)
            kit.effect(e, Effect::fire)
            kit.light(e, GLOW, 4.0, 8.0)
            embers.push(e)
        }
        camera(kit)
    }

    // The camera follows Pip from behind and above, turned to `yaw`.
    action camera(kit: Kit) {
        match pip {
            Option::Some(id) => kit.camera(CameraRig::follow(id)
                .distance(11.0)
                .pitch(-22.0)
                .yaw(yaw)
                .lag(0.18)
                .fov(55.0))
            Option::None => {}
        }
    }

    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // Q and E turn the camera round Pip.
        let mut turn = 0.0
        if input.held(Act::TurnLeft) { turn -= TURN }
        if input.held(Act::TurnRight) { turn += TURN }
        if turn != 0.0 {
            yaw += turn
            camera(frame.kit)
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        // The stick's push, turned to the way the camera looks:
        // forward walks away from it.
        let along = input.move_axes().relative_to(-yaw / 57.29578)
        let pace = if input.held(Act::Sprint) { RUN } else { WALK }
        frame.physics.walk(id, along.x * pace, -along.y * pace)
        if input.pressed(Act::Jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, LEAP)
            jumps += 1
        }
    }

    // Pip touching an ember gathers it.
    action collision(event: CollisionEvent) {
        let world = event.world
        let kit = event.kit
        let me = match pip {
            Option::Some(me) => me
            Option::None => { return }
        }
        let other = match event.other_of(me) {
            Option::Some(other) => other
            Option::None => { return }
        }
        if world.has_tag(other, Tag::ember) {
            let p = world.position(other)
            world.despawn(other)
            embers.retain(|e| e != other)
            gathered += 1
            kit.burst(Particle::spark, p, 40)
            kit.sound_at(Sfx::coin, p)
        }
    }
}

const INK: Color = #fff8ec
const PANEL: Color = #14182ccc

export component App {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
            // The HUD: a pill in the top left corner, over the game.
            Row {
                stack.align: Alignment2D::top_start
                margin: 18dp
                padding: EdgeInsets { start: 16dp, end: 16dp, top: 8dp, bottom: 8dp }
                corner_radius: 18dp
                background: PANEL
                gap: 8dp
                Text(tr("hud.embers")) { font_size: 15sp; color: #ffb36b }
                Text(tr("hud.count", found: game.found(), total: game.total())) {
                    font_size: 15sp
                    font_weight: FontWeight::semibold
                    color: INK
                }
            }
        }
    }
}
```
:::

The pill counts up as Pip walks into the embers.

![Pip by the pond; embers burn among the trees beyond, and the HUD reads Embers 0 / 8](/tutorials/game-3d/embers.webp)

## 4. The Mossbacks, the clock, and a round

A game needs something against you. Three Mossbacks (`Prefab::monster`) sleep at their dens. When a round begins, `kit.chase(m, Tag::pip, SIGHT, PROWL)` sets each one after Pip: it runs at 4.2 m/s toward the nearest body tagged `pip` within 16 m, and stands where it is while there is none. `kit.idle(m)` stops it when the round is over. A touch costs Pip a life; a `Cooldown` of two seconds keeps one touch from costing three.

A `Phase` enum says where the game is: on the title card, playing, won or lost. Only `playing` ticks the clock and moves Pip; Enter, a new `Start` action, begins a round from any other phase:

```vs
        if mode != Phase::playing {
            if input.pressed(Act::Start) {
                begin(frame)
            }
            return
        }
        ticks_left -= 1
        if ticks_left <= 0 {
            ticks_left = 0
            finish(frame.kit, false)
            return
        }
```

`begin` puts everything back: the embers lit again (`light_embers` despawns what is left and spawns all eight), Pip home, the Mossbacks back at their dens, the clock and the lives full. `frame.physics.teleport` moves a body without it travelling through what lies between.

The screen grows the same way. Two small components, `Pill` and `Card`, each with a `slot` for what they hold, keep the view short; the HUD shows while playing, and a card in the middle shows the title, the win or the loss. The lives use the catalog's plural rule, so it reads "1 life" and "3 lives". Add the new messages:

```toml [i18n/en.toml]
[hud]
embers = "Embers"
count = "{found} / {total}"
lives = "{lives, plural, one {# life} other {# lives}}"
clock = "{seconds} s"

[title]
name = "Ember Isle"
goal = "Gather the eight embers before the clock runs out, and keep clear of the Mossbacks."

[won]
title = "Every ember gathered!"

[lost]
title = "The embers went out"
left = "{left, plural, one {# ember was} other {# embers were}} still out there."

[card]
start = "Press Enter to play"
again = "Press Enter to play again"
```

::: details The complete file
```vs [src/app.vs]
// Ember Isle, step 4: Mossbacks give chase, and the embers are a race
// against the clock, with a title, a win and a loss.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId, GameWorld, Cooldown}
import viso::game::scene::Scene
import viso::game::kit::{Kit, CameraRig, Terrain, Prefab, Model, Atmosphere}
import viso::game::kit::{Finish, Effect, Particle, Sfx}
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick}
import viso::math::{Vec3F32, sin, cos}
import viso::i18n::tr

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
    Start
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(Key::ShiftLeft, Act::Sprint)
    .pad(PadButton::LeftTrigger, Act::Sprint)
    .key(Key::Q, Act::TurnLeft)
    .pad(PadButton::LeftShoulder, Act::TurnLeft)
    .key(Key::E, Act::TurnRight)
    .pad(PadButton::RightShoulder, Act::TurnRight)
    .key(Key::Enter, Act::Start)
    .pad(PadButton::Start, Act::Start)
    .move_axes(KeySet::wasd(), PadStick::Left)

@derive(GameTag)
export enum Tag {
    pip
    ember
    mossback
}

@derive(Eq)
export enum Phase {
    title
    playing
    won
    lost
}

// The island: 120 m across, hills up to 12 m, lit by a low sun in the west.
const LAND: Terrain = Terrain::hills(120.0, 12.0)
    .seed(7)
    .feature(34.0)
    .sun(Vec3F32::new(-0.6f32, 0.35f32, 0.7f32))
// The sea's level.
const SEA: F64 = 0.2
// Metres a second walking and sprinting, and the jump's upward speed.
const WALK: F32 = 6.0f32
const RUN: F32 = 10.0f32
const LEAP: F32 = 7.0f32
// Degrees the camera turns a tick while Q or E is held.
const TURN: F64 = 2.0
// How many embers lie about the island.
const EMBERS: I64 = 8
// An ember's warm glow.
const GLOW: Vec3F32 = Vec3F32::new(1.0f32, 0.55f32, 0.2f32)
// A round: two minutes at 60 ticks a second, and three lives.
const ROUND: I64 = 7200
const LIVES: I64 = 3
// Where the Mossbacks sleep, how near Pip wakes them and how fast they run.
const DENS: List<(F64, F64)> = [(28.0, -24.0), (-30.0, -14.0), (26.0, 30.0)]
const SIGHT: F64 = 16.0
const PROWL: F64 = 4.2

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

// Where Pip starts: on the hill south of the pond.
fn home() -> Vec3F32 {
    at(-8.0, ground(-8.0, 22.0) + 1.5, 22.0)
}

// Where a Mossback sleeps: on the ground at its den.
fn den(x: F64, z: F64) -> Vec3F32 {
    at(x, ground(x, z) + 1.2, z)
}

// Where ember `i` lies: around the pond, 14 to 30 m out, pushed further
// out until it stands on dry land.
fn spot(i: I64) -> Vec3F32 {
    let a = (i as F64) * 0.785398 + 0.3
    let mut r = 14.0 + ((i * 7) % 3) as F64 * 8.0
    while r < 44.0 && ground(cos(a) * r, sin(a) * r) < SEA + 0.8 {
        r += 2.0
    }
    let x = cos(a) * r
    let z = sin(a) * r
    at(x, ground(x, z) + 1.0, z)
}

export system Isle implements Startup + FixedUpdate + CollisionListener {
    @probe state mode: Phase = Phase::title
    state pip: Option<EntityId> = Option::None
    state embers: List<EntityId> = []
    state mossbacks: List<EntityId> = []
    @probe state gathered = 0
    @probe state jumps = 0
    @probe state lives = LIVES
    @probe state ticks_left = ROUND
    // A moment after a hit when Mossbacks can't hurt Pip again.
    state shield: Cooldown = Cooldown::new(2s)
    // Which way the camera looks, in degrees: 0 along -z.
    state yaw: F64 = 0.0

    @query fn phase() -> Phase { mode }
    @query fn found() -> I64 { gathered }
    @query fn total() -> I64 { EMBERS }
    @query fn lives_left() -> I64 { lives }
    @query fn seconds_left() -> I64 { (ticks_left + 59) / 60 }

    action startup(cx: GameStart) {
        let kit = cx.kit
        // The land, two big trees by the pond, and a scatter of trees and
        // rocks over the hills.
        cx.spawn_scene(
            Scene::new()
                .terrain(LAND)
                .tree(at(8.0, ground(8.0, -6.0), -6.0), 9.0f32, 3)
                .tree(at(-14.0, ground(-14.0, 10.0), 10.0), 11.0f32, 8)
                .scatter(Prefab::tree, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 60, 12, 140.0f32)
                .scatter(Prefab::rock, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 40, 4, 120.0f32)
        )
        // The sea fills every hollow below its level: the pond, and the
        // ocean around the island.
        kit.water(SEA, 0.3)
        // The sky lit by the same sun, and a light haze that thickens with
        // distance and thins with height.
        kit.sky(at(-0.6, 0.35, 0.7), 0.0)
        let haze = Atmosphere::new(at(0.78, 0.74, 0.72), 0.002f32, 40.0f32, at(0.62, 0.7, 0.86))
        kit.atmosphere(haze.thinning(20.0f32, 0.05f32))
        // Pip: the hero prefab, a character body with its model.
        let id = cx.world.spawn(Bundle::prefab(Prefab::hero).at(home()).tag(Tag::pip))
        pip = Option::Some(id)
        // The Mossbacks: the monster prefab, asleep at their dens.
        for (x, z) in DENS {
            let m = cx.world.spawn(Bundle::prefab(Prefab::monster).at(den(x, z)).tag(Tag::mossback))
            mossbacks.push(m)
        }
        light_embers(cx.world, kit)
        camera(kit)
    }

    // The embers: floating sensors, each a white-hot core in flames,
    // lighting the ground around it.
    action light_embers(world: GameWorld, kit: Kit) {
        for e in embers {
            world.despawn(e)
        }
        embers = []
        for i in 0..EMBERS {
            let e = world.spawn(Bundle::sensor(at(0.5, 0.5, 0.5))
                .at(spot(i))
                .model(Model::sphere)
                .tag(Tag::ember))
            kit.finish(e, Finish::glow)
            kit.effect(e, Effect::fire)
            kit.light(e, GLOW, 4.0, 8.0)
            embers.push(e)
        }
    }

    // The camera follows Pip from behind and above, turned to `yaw`.
    action camera(kit: Kit) {
        match pip {
            Option::Some(id) => kit.camera(CameraRig::follow(id)
                .distance(11.0)
                .pitch(-22.0)
                .yaw(yaw)
                .lag(0.18)
                .fov(55.0))
            Option::None => {}
        }
    }

    // A new round: the embers back, Pip home, the Mossbacks back in their
    // dens and on the prowl, the clock full.
    action begin(frame: FixedFrame) {
        let world = frame.world
        light_embers(world, frame.kit)
        match pip {
            Option::Some(id) => frame.physics.teleport(id, home())
            Option::None => {}
        }
        for (i, m) in mossbacks.enumerate() {
            match DENS.get(i) {
                Option::Some((x, z)) => frame.physics.teleport(m, den(x, z))
                Option::None => {}
            }
            frame.kit.chase(m, Tag::pip, SIGHT, PROWL)
        }
        gathered = 0
        lives = LIVES
        ticks_left = ROUND
        mode = Phase::playing
    }

    // The round is over: the Mossbacks stop where they are.
    action finish(kit: Kit, won: Bool) {
        for m in mossbacks {
            kit.idle(m)
        }
        mode = if won { Phase::won } else { Phase::lost }
        kit.sound(if won { Sfx::win } else { Sfx::lose })
    }

    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // Q and E turn the camera round Pip.
        let mut turn = 0.0
        if input.held(Act::TurnLeft) { turn -= TURN }
        if input.held(Act::TurnRight) { turn += TURN }
        if turn != 0.0 {
            yaw += turn
            camera(frame.kit)
        }
        if mode != Phase::playing {
            if input.pressed(Act::Start) {
                begin(frame)
            }
            return
        }
        ticks_left -= 1
        if ticks_left <= 0 {
            ticks_left = 0
            finish(frame.kit, false)
            return
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        // The stick's push, turned to the way the camera looks:
        // forward walks away from it.
        let along = input.move_axes().relative_to(-yaw / 57.29578)
        let pace = if input.held(Act::Sprint) { RUN } else { WALK }
        frame.physics.walk(id, along.x * pace, -along.y * pace)
        if input.pressed(Act::Jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, LEAP)
            jumps += 1
        }
    }

    // Pip touching an ember gathers it; a Mossback takes a life.
    action collision(event: CollisionEvent) {
        if mode != Phase::playing {
            return
        }
        let world = event.world
        let kit = event.kit
        let me = match pip {
            Option::Some(me) => me
            Option::None => { return }
        }
        let other = match event.other_of(me) {
            Option::Some(other) => other
            Option::None => { return }
        }
        if world.has_tag(other, Tag::ember) {
            let p = world.position(other)
            world.despawn(other)
            embers.retain(|e| e != other)
            gathered += 1
            kit.burst(Particle::spark, p, 40)
            kit.sound_at(Sfx::coin, p)
            if gathered == EMBERS {
                finish(kit, true)
            }
        } else if world.has_tag(other, Tag::mossback) && shield.ready(event.tick()) {
            shield = shield.fire(event.tick())
            lives -= 1
            kit.sound(Sfx::hurt)
            kit.shake(0.4, 0.3)
            if lives == 0 {
                finish(kit, false)
            }
        }
    }
}

const INK: Color = #fff8ec
const DIM: Color = #fff8ecb0
const PANEL: Color = #14182ccc
const EMBER: Color = #ffb36b
const HEART: Color = #ff6b6b

// A rounded pill of the HUD.
component Pill {
    view {
        Row {
            padding: EdgeInsets { start: 16dp, end: 16dp, top: 8dp, bottom: 8dp }
            corner_radius: 18dp
            background: PANEL
            gap: 8dp
            align: Align::center
            slot
        }
    }
}

// A card in the middle of the screen.
component Card {
    view {
        Column {
            width: 420dp
            padding: 28dp
            gap: 12dp
            align: Align::center
            corner_radius: 22dp
            background: #10142ae6
            slot
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
            if game.phase() == Phase::playing {
                // The HUD: the embers on the left, the lives and the clock
                // on the right.
                Row {
                    stack.align: Alignment2D::top
                    width: fill
                    padding: 18dp
                    Pill {
                        Text(tr("hud.embers")) { font_size: 15sp; color: EMBER }
                        Text(tr("hud.count", found: game.found(), total: game.total())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                    Row { width: fill }
                    Pill {
                        Text(tr("hud.lives", lives: game.lives_left())) {
                            font_size: 15sp
                            color: HEART
                        }
                        Text(tr("hud.clock", seconds: game.seconds_left())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                }
            }
            // The cards over the game, in the middle of the screen.
            Column {
                stack.align: Alignment2D::center
                if game.phase() == Phase::title {
                    Card {
                        Text(tr("title.name")) {
                            font_size: 34sp
                            font_weight: FontWeight::bold
                            color: EMBER
                        }
                        Text(tr("title.goal")) {
                            font_size: 15sp
                            color: DIM
                            soft_wrap: true
                            align: TextAlign::center
                            width: fill
                        }
                        Text(tr("card.start")) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                }
                if game.phase() == Phase::won {
                    Card {
                        Text(tr("won.title")) {
                            font_size: 30sp
                            font_weight: FontWeight::bold
                            color: EMBER
                        }
                        Text(tr("card.again")) { font_size: 15sp; color: INK }
                    }
                }
                if game.phase() == Phase::lost {
                    Card {
                        Text(tr("lost.title")) {
                            font_size: 30sp
                            font_weight: FontWeight::bold
                            color: HEART
                        }
                        Text(tr("lost.left", left: game.total() - game.found())) {
                            font_size: 15sp
                            color: DIM
                        }
                        Text(tr("card.again")) { font_size: 15sp; color: INK }
                    }
                }
            }
        }
    }
}
```
:::

The game now opens on its title card. Press Enter, gather the embers, and keep away from the purple Mossbacks.

![The title card over the island: Ember Isle, the goal, and Press Enter to play](/tutorials/game-3d/title.webp)

## 5. Night falls

The round lasts two minutes, and the island can show it: the sun sinks as the clock runs down, and Pip needs a light.

`night()` says how far the round has gone, from 0 to 1, and `sky` sets the stage to match: the sun dropping in the west until it sets a little past halfway, the stars coming out as it goes, the fog turning from warm dusk to deep blue and thickening, and `kit.grade(exposure, contrast, saturation)` darkening and draining the picture. It runs when a round begins and then twice a second, which is often enough for a change this slow.

```vs
    action sky(kit: Kit) {
        let n = night()
        let sun = 0.35 - 0.6 * n
        kit.sky(at(-0.6, sun, 0.7), clamp(-sun * 4.0, 0.0, 1.0))
        let fog = mix(DUSK_FOG, NIGHT_FOG, n)
        let haze = Atmosphere::new(fog, (0.002 + 0.004 * n) as F32, 30.0f32, fog)
        kit.atmosphere(haze.thinning(18.0f32, 0.06f32))
        kit.grade((0.1 - 0.9 * n) as F32, 1.05f32, (1.05 - 0.3 * n) as F32)
    }
```

Pip carries a lantern: a light hung on Pip as the embers' are, made a spot light by `kit.cone(id, direction, inner, outer)`, its beam full within 28° and fading out by 50°. A spot light casts shadows, so the trees, the Mossbacks and the crates throw long ones as the lantern passes; Pip's own body, which carries it, throws none. (A point light casts too once `kit.casting(id, true)` says so; the embers' do not, which keeps eight of them cheap.) Each tick the cone turns to `kit.facing(id)`, the way Pip faces. `kit.look("film")` sets the picture's look: a filmic tone curve, a little grain and vignette, a warm glow off the highlights (`grade` then adjusts it). `kit.quality("adaptive")` moves the costly effects (shadow maps, ambient occlusion, reflections) between quality tiers to keep each frame within the display's refresh.

```vs
        kit.light(id, LAMP, 24.0, 22.0)
        kit.cone(id, at(0.0, -0.5, -1.0), 28.0, 50.0)
        // A filmic look over the picture, and the costly effects drawn as
        // finely as the GPU keeps up with.
        kit.look("film")
        kit.quality("adaptive")
        sky(kit)
```

::: details The complete file
```vs [src/app.vs]
// Ember Isle, step 5: night falls over the round, and Pip's lantern lights
// the way.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId, GameWorld, Cooldown}
import viso::game::scene::Scene
import viso::game::kit::{Kit, CameraRig, Terrain, Prefab, Model, Atmosphere}
import viso::game::kit::{Finish, Effect, Particle, Sfx}
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick}
import viso::math::{Vec3F32, sin, cos, clamp}
import viso::i18n::tr

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
    Start
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(Key::ShiftLeft, Act::Sprint)
    .pad(PadButton::LeftTrigger, Act::Sprint)
    .key(Key::Q, Act::TurnLeft)
    .pad(PadButton::LeftShoulder, Act::TurnLeft)
    .key(Key::E, Act::TurnRight)
    .pad(PadButton::RightShoulder, Act::TurnRight)
    .key(Key::Enter, Act::Start)
    .pad(PadButton::Start, Act::Start)
    .move_axes(KeySet::wasd(), PadStick::Left)

@derive(GameTag)
export enum Tag {
    pip
    ember
    mossback
}

@derive(Eq)
export enum Phase {
    title
    playing
    won
    lost
}

// The island: 120 m across, hills up to 12 m, lit by a low sun in the west.
const LAND: Terrain = Terrain::hills(120.0, 12.0)
    .seed(7)
    .feature(34.0)
    .sun(Vec3F32::new(-0.6f32, 0.35f32, 0.7f32))
// The sea's level.
const SEA: F64 = 0.2
// Metres a second walking and sprinting, and the jump's upward speed.
const WALK: F32 = 6.0f32
const RUN: F32 = 10.0f32
const LEAP: F32 = 7.0f32
// Degrees the camera turns a tick while Q or E is held.
const TURN: F64 = 2.0
// How many embers lie about the island.
const EMBERS: I64 = 8
// An ember's warm glow.
const GLOW: Vec3F32 = Vec3F32::new(1.0f32, 0.55f32, 0.2f32)
// Pip's lantern, and the sky's colours from dusk to night.
const LAMP: Vec3F32 = Vec3F32::new(1.0f32, 0.86f32, 0.62f32)
const DUSK_FOG: Vec3F32 = Vec3F32::new(0.78f32, 0.62f32, 0.52f32)
const NIGHT_FOG: Vec3F32 = Vec3F32::new(0.1f32, 0.13f32, 0.24f32)
// A round: two minutes at 60 ticks a second, and three lives.
const ROUND: I64 = 7200
const LIVES: I64 = 3
// Where the Mossbacks sleep, how near Pip wakes them and how fast they run.
const DENS: List<(F64, F64)> = [(28.0, -24.0), (-30.0, -14.0), (26.0, 30.0)]
const SIGHT: F64 = 16.0
const PROWL: F64 = 4.2

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// `a` and `b` mixed: all `a` at 0, all `b` at 1.
fn mix(a: Vec3F32, b: Vec3F32, t: F64) -> Vec3F32 {
    a.add(b.sub(a).scale(t as F32))
}

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

// Where Pip starts: on the hill south of the pond.
fn home() -> Vec3F32 {
    at(-8.0, ground(-8.0, 22.0) + 1.5, 22.0)
}

// Where a Mossback sleeps: on the ground at its den.
fn den(x: F64, z: F64) -> Vec3F32 {
    at(x, ground(x, z) + 1.2, z)
}

// Where ember `i` lies: around the pond, 14 to 30 m out, pushed further
// out until it stands on dry land.
fn spot(i: I64) -> Vec3F32 {
    let a = (i as F64) * 0.785398 + 0.3
    let mut r = 14.0 + ((i * 7) % 3) as F64 * 8.0
    while r < 44.0 && ground(cos(a) * r, sin(a) * r) < SEA + 0.8 {
        r += 2.0
    }
    let x = cos(a) * r
    let z = sin(a) * r
    at(x, ground(x, z) + 1.0, z)
}

export system Isle implements Startup + FixedUpdate + CollisionListener {
    @probe state mode: Phase = Phase::title
    state pip: Option<EntityId> = Option::None
    state embers: List<EntityId> = []
    state mossbacks: List<EntityId> = []
    @probe state gathered = 0
    @probe state jumps = 0
    @probe state lives = LIVES
    @probe state ticks_left = ROUND
    // A moment after a hit when Mossbacks can't hurt Pip again.
    state shield: Cooldown = Cooldown::new(2s)
    // Which way the camera looks, in degrees: 0 along -z.
    state yaw: F64 = 0.0

    @query fn phase() -> Phase { mode }
    @query fn found() -> I64 { gathered }
    @query fn total() -> I64 { EMBERS }
    @query fn lives_left() -> I64 { lives }
    @query fn seconds_left() -> I64 { (ticks_left + 59) / 60 }

    action startup(cx: GameStart) {
        let kit = cx.kit
        // The land, two big trees by the pond, and a scatter of trees and
        // rocks over the hills.
        cx.spawn_scene(
            Scene::new()
                .terrain(LAND)
                .tree(at(8.0, ground(8.0, -6.0), -6.0), 9.0f32, 3)
                .tree(at(-14.0, ground(-14.0, 10.0), 10.0), 11.0f32, 8)
                .scatter(Prefab::tree, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 60, 12, 140.0f32)
                .scatter(Prefab::rock, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 40, 4, 120.0f32)
        )
        // The sea fills every hollow below its level: the pond, and the
        // ocean around the island.
        kit.water(SEA, 0.3)
        // Pip: the hero prefab, a character body with its model, carrying a
        // lantern: a spot light thrown ahead that casts shadows.
        let id = cx.world.spawn(Bundle::prefab(Prefab::hero).at(home()).tag(Tag::pip))
        pip = Option::Some(id)
        kit.light(id, LAMP, 24.0, 22.0)
        kit.cone(id, at(0.0, -0.5, -1.0), 28.0, 50.0)
        // A filmic look over the picture, and the costly effects drawn as
        // finely as the GPU keeps up with.
        kit.look("film")
        kit.quality("adaptive")
        sky(kit)
        // The Mossbacks: the monster prefab, asleep at their dens.
        for (x, z) in DENS {
            let m = cx.world.spawn(Bundle::prefab(Prefab::monster).at(den(x, z)).tag(Tag::mossback))
            mossbacks.push(m)
        }
        light_embers(cx.world, kit)
        camera(kit)
    }

    // The embers: floating sensors, each a white-hot core in flames,
    // lighting the ground around it.
    action light_embers(world: GameWorld, kit: Kit) {
        for e in embers {
            world.despawn(e)
        }
        embers = []
        for i in 0..EMBERS {
            let e = world.spawn(Bundle::sensor(at(0.5, 0.5, 0.5))
                .at(spot(i))
                .model(Model::sphere)
                .tag(Tag::ember))
            kit.finish(e, Finish::glow)
            kit.effect(e, Effect::fire)
            kit.light(e, GLOW, 4.0, 8.0)
            embers.push(e)
        }
    }

    // How far night has fallen, from 0 at the round's start to 1 at its end.
    fn night() -> F64 {
        1.0 - (ticks_left as F64) / (ROUND as F64)
    }

    // The sky, the air and the exposure as night falls: the sun sinks in
    // the west and sets a little past halfway, the stars come out, the fog
    // turns from warm dusk to deep blue and the picture darkens.
    action sky(kit: Kit) {
        let n = night()
        let sun = 0.35 - 0.6 * n
        kit.sky(at(-0.6, sun, 0.7), clamp(-sun * 4.0, 0.0, 1.0))
        let fog = mix(DUSK_FOG, NIGHT_FOG, n)
        let haze = Atmosphere::new(fog, (0.002 + 0.004 * n) as F32, 30.0f32, fog)
        kit.atmosphere(haze.thinning(18.0f32, 0.06f32))
        kit.grade((0.1 - 0.9 * n) as F32, 1.05f32, (1.05 - 0.3 * n) as F32)
    }

    // The camera follows Pip from behind and above, turned to `yaw`.
    action camera(kit: Kit) {
        match pip {
            Option::Some(id) => kit.camera(CameraRig::follow(id)
                .distance(11.0)
                .pitch(-22.0)
                .yaw(yaw)
                .lag(0.18)
                .fov(55.0))
            Option::None => {}
        }
    }

    // A new round: the embers back, Pip home, the Mossbacks back in their
    // dens and on the prowl, the clock full.
    action begin(frame: FixedFrame) {
        let world = frame.world
        light_embers(world, frame.kit)
        match pip {
            Option::Some(id) => frame.physics.teleport(id, home())
            Option::None => {}
        }
        for (i, m) in mossbacks.enumerate() {
            match DENS.get(i) {
                Option::Some((x, z)) => frame.physics.teleport(m, den(x, z))
                Option::None => {}
            }
            frame.kit.chase(m, Tag::pip, SIGHT, PROWL)
        }
        gathered = 0
        lives = LIVES
        ticks_left = ROUND
        mode = Phase::playing
        sky(frame.kit)
    }

    // The round is over: the Mossbacks stop where they are.
    action finish(kit: Kit, won: Bool) {
        for m in mossbacks {
            kit.idle(m)
        }
        mode = if won { Phase::won } else { Phase::lost }
        kit.sound(if won { Sfx::win } else { Sfx::lose })
    }

    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // Q and E turn the camera round Pip.
        let mut turn = 0.0
        if input.held(Act::TurnLeft) { turn -= TURN }
        if input.held(Act::TurnRight) { turn += TURN }
        if turn != 0.0 {
            yaw += turn
            camera(frame.kit)
        }
        if mode != Phase::playing {
            if input.pressed(Act::Start) {
                begin(frame)
            }
            return
        }
        ticks_left -= 1
        // Twice a second is often enough for the sky to move on.
        if ticks_left % 30 == 0 {
            sky(frame.kit)
        }
        if ticks_left <= 0 {
            ticks_left = 0
            finish(frame.kit, false)
            return
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        // The stick's push, turned to the way the camera looks:
        // forward walks away from it.
        let along = input.move_axes().relative_to(-yaw / 57.29578)
        let pace = if input.held(Act::Sprint) { RUN } else { WALK }
        frame.physics.walk(id, along.x * pace, -along.y * pace)
        if input.pressed(Act::Jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, LEAP)
            jumps += 1
        }
        // The lantern turns the way Pip faces.
        let facing = frame.kit.facing(id)
        frame.kit.cone(id, Vec3F32::new(facing.x, -0.5f32, facing.z), 28.0, 50.0)
    }

    // Pip touching an ember gathers it; a Mossback takes a life.
    action collision(event: CollisionEvent) {
        if mode != Phase::playing {
            return
        }
        let world = event.world
        let kit = event.kit
        let me = match pip {
            Option::Some(me) => me
            Option::None => { return }
        }
        let other = match event.other_of(me) {
            Option::Some(other) => other
            Option::None => { return }
        }
        if world.has_tag(other, Tag::ember) {
            let p = world.position(other)
            world.despawn(other)
            embers.retain(|e| e != other)
            gathered += 1
            kit.burst(Particle::spark, p, 40)
            kit.sound_at(Sfx::coin, p)
            if gathered == EMBERS {
                finish(kit, true)
            }
        } else if world.has_tag(other, Tag::mossback) && shield.ready(event.tick()) {
            shield = shield.fire(event.tick())
            lives -= 1
            kit.sound(Sfx::hurt)
            kit.shake(0.4, 0.3)
            if lives == 0 {
                finish(kit, false)
            }
        }
    }
}

const INK: Color = #fff8ec
const DIM: Color = #fff8ecb0
const PANEL: Color = #14182ccc
const EMBER: Color = #ffb36b
const HEART: Color = #ff6b6b

// A rounded pill of the HUD.
component Pill {
    view {
        Row {
            padding: EdgeInsets { start: 16dp, end: 16dp, top: 8dp, bottom: 8dp }
            corner_radius: 18dp
            background: PANEL
            gap: 8dp
            align: Align::center
            slot
        }
    }
}

// A card in the middle of the screen.
component Card {
    view {
        Column {
            width: 420dp
            padding: 28dp
            gap: 12dp
            align: Align::center
            corner_radius: 22dp
            background: #10142ae6
            slot
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
            if game.phase() == Phase::playing {
                // The HUD: the embers on the left, the lives and the clock
                // on the right.
                Row {
                    stack.align: Alignment2D::top
                    width: fill
                    padding: 18dp
                    Pill {
                        Text(tr("hud.embers")) { font_size: 15sp; color: EMBER }
                        Text(tr("hud.count", found: game.found(), total: game.total())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                    Row { width: fill }
                    Pill {
                        Text(tr("hud.lives", lives: game.lives_left())) {
                            font_size: 15sp
                            color: HEART
                        }
                        Text(tr("hud.clock", seconds: game.seconds_left())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                }
            }
            // The cards over the game, in the middle of the screen.
            Column {
                stack.align: Alignment2D::center
                if game.phase() == Phase::title {
                    Card {
                        Text(tr("title.name")) {
                            font_size: 34sp
                            font_weight: FontWeight::bold
                            color: EMBER
                        }
                        Text(tr("title.goal")) {
                            font_size: 15sp
                            color: DIM
                            soft_wrap: true
                            align: TextAlign::center
                            width: fill
                        }
                        Text(tr("card.start")) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                }
                if game.phase() == Phase::won {
                    Card {
                        Text(tr("won.title")) {
                            font_size: 30sp
                            font_weight: FontWeight::bold
                            color: EMBER
                        }
                        Text(tr("card.again")) { font_size: 15sp; color: INK }
                    }
                }
                if game.phase() == Phase::lost {
                    Card {
                        Text(tr("lost.title")) {
                            font_size: 30sp
                            font_weight: FontWeight::bold
                            color: HEART
                        }
                        Text(tr("lost.left", left: game.total() - game.found())) {
                            font_size: 15sp
                            color: DIM
                        }
                        Text(tr("card.again")) { font_size: 15sp; color: INK }
                    }
                }
            }
        }
    }
}
```
:::

![Late in a round: a deep blue night, Pip's lantern throwing a pool of light and long shadows, the embers bright in the dark](/tutorials/game-3d/night.webp)

## 6. Feel, crates and a best score

The game works; now make it feel good, and give it a reason to play again.

**Crates.** A stack of six beside the path, each a **rigid body**: `Bundle::rigid(Shape::cuboid(half))` with a density and a friction, drawn as a cube. Walk Pip into the stack and it topples; the rigid server works out how the crates fall, turn and come to rest.

```vs
        // A stack of crates on the slope: rigid bodies Pip can knock over.
        for row in 0..3 {
            for col in 0..(3 - row) {
                let x = -4.0 + (col as F64) + (row as F64) * 0.5
                let z = 17.0
                let y = ground(x, z) + 0.5 + (row as F64) * 0.92
                let block = Bundle::rigid(Shape::cuboid(at(0.9, 0.9, 0.9)))
                    .density(8.0f32)
                    .friction(0.7f32)
                    .at(at(x, y, z))
                    .model(Model::cube)
                cx.world.spawn(block)
            }
        }
```

**Sound and touch.** The kit's sounds are synthesized, so there is nothing to load: `Sfx::jump` and a puff of `Particle::dust` at Pip's feet on each jump, a footstep every third of a second on the move (`sound_on` plays it from where Pip is, so it moves with Pip), `Sfx::powerup` when a round begins. `kit.rumble(strong, weak, seconds)` shakes a gamepad: a short buzz for an ember, a heavy one for a hit, a long one for a win. All of these are commands from the tick, so a replay looks and sounds the same.

**Score.** An ember is worth 100; winning adds 5 a second left on the clock and 50 a life. `@persist("ember.best")` keeps the best score on the device between runs, which needs the `storage.persist` capability in `Viso.toml`:

```toml [Viso.toml]
[package]
name = "ember_isle"
language = "1.0"
capabilities = ["storage.persist"]
```

```vs
    @probe state points = 0
    // The best score, kept on the device between runs.
    @persist("ember.best")
    state top = 0
```

The HUD gains a score pill, the end cards the score and the best, and the title the best once there is one. Add their messages:

```toml [i18n/en.toml]
[hud]
# ...
score = "Score {score}"

[card]
# ...
score = "Score {score}"
best = "Best {best}"
```

The finished game:

::: details The complete file
```vs [src/app.vs]
// Ember Isle: gather the eight embers about the island before the clock
// runs out and night falls, and keep clear of the Mossbacks. WASD or the
// left stick walks, Shift sprints, Space jumps, Q and E turn the camera.

import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, CollisionListener, CollisionEvent}
import viso::game::{Bundle, EntityId, GameWorld, Cooldown}
import viso::game::physics::Shape
import viso::game::scene::Scene
import viso::game::kit::{Kit, CameraRig, Terrain, Prefab, Model, Atmosphere}
import viso::game::kit::{Finish, Effect, Particle, Sfx}
import viso::input::{InputMap, Key, KeySet, PadButton, PadStick}
import viso::math::{Vec3F32, sin, cos, clamp}
import viso::i18n::tr

@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
    Start
}

export const CONTROLS: InputMap<Act> = InputMap::new()
    .key(Key::Space, Act::Jump)
    .pad(PadButton::South, Act::Jump)
    .key(Key::ShiftLeft, Act::Sprint)
    .pad(PadButton::LeftTrigger, Act::Sprint)
    .key(Key::Q, Act::TurnLeft)
    .pad(PadButton::LeftShoulder, Act::TurnLeft)
    .key(Key::E, Act::TurnRight)
    .pad(PadButton::RightShoulder, Act::TurnRight)
    .key(Key::Enter, Act::Start)
    .pad(PadButton::Start, Act::Start)
    .move_axes(KeySet::wasd(), PadStick::Left)

@derive(GameTag)
export enum Tag {
    pip
    ember
    mossback
}

@derive(Eq)
export enum Phase {
    title
    playing
    won
    lost
}

// The island: 120 m across, hills up to 12 m, lit by a low sun in the west.
const LAND: Terrain = Terrain::hills(120.0, 12.0)
    .seed(7)
    .feature(34.0)
    .sun(Vec3F32::new(-0.6f32, 0.35f32, 0.7f32))
// The sea's level.
const SEA: F64 = 0.2
// Metres a second walking and sprinting, and the jump's upward speed.
const WALK: F32 = 6.0f32
const RUN: F32 = 10.0f32
const LEAP: F32 = 7.0f32
// Degrees the camera turns a tick while Q or E is held.
const TURN: F64 = 2.0
// How many embers lie about the island.
const EMBERS: I64 = 8
// An ember's warm glow.
const GLOW: Vec3F32 = Vec3F32::new(1.0f32, 0.55f32, 0.2f32)
// Pip's lantern, and the sky's colours from dusk to night.
const LAMP: Vec3F32 = Vec3F32::new(1.0f32, 0.86f32, 0.62f32)
const DUSK_FOG: Vec3F32 = Vec3F32::new(0.78f32, 0.62f32, 0.52f32)
const NIGHT_FOG: Vec3F32 = Vec3F32::new(0.1f32, 0.13f32, 0.24f32)
// A round: two minutes at 60 ticks a second, and three lives.
const ROUND: I64 = 7200
const LIVES: I64 = 3
// Where the Mossbacks sleep, how near Pip wakes them and how fast they run.
const DENS: List<(F64, F64)> = [(28.0, -24.0), (-30.0, -14.0), (26.0, 30.0)]
const SIGHT: F64 = 16.0
const PROWL: F64 = 4.2

fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}

// `a` and `b` mixed: all `a` at 0, all `b` at 1.
fn mix(a: Vec3F32, b: Vec3F32, t: F64) -> Vec3F32 {
    a.add(b.sub(a).scale(t as F32))
}

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

// Where Pip starts: on the hill south of the pond.
fn home() -> Vec3F32 {
    at(-8.0, ground(-8.0, 22.0) + 1.5, 22.0)
}

// Where a Mossback sleeps: on the ground at its den.
fn den(x: F64, z: F64) -> Vec3F32 {
    at(x, ground(x, z) + 1.2, z)
}

// Where ember `i` lies: around the pond, 14 to 30 m out, pushed further
// out until it stands on dry land.
fn spot(i: I64) -> Vec3F32 {
    let a = (i as F64) * 0.785398 + 0.3
    let mut r = 14.0 + ((i * 7) % 3) as F64 * 8.0
    while r < 44.0 && ground(cos(a) * r, sin(a) * r) < SEA + 0.8 {
        r += 2.0
    }
    let x = cos(a) * r
    let z = sin(a) * r
    at(x, ground(x, z) + 1.0, z)
}

export system Isle implements Startup + FixedUpdate + CollisionListener {
    @probe state mode: Phase = Phase::title
    state pip: Option<EntityId> = Option::None
    state embers: List<EntityId> = []
    state mossbacks: List<EntityId> = []
    @probe state gathered = 0
    @probe state jumps = 0
    @probe state lives = LIVES
    @probe state ticks_left = ROUND
    // A moment after a hit when Mossbacks can't hurt Pip again.
    state shield: Cooldown = Cooldown::new(2s)
    // Which way the camera looks, in degrees: 0 along -z.
    state yaw: F64 = 0.0
    @probe state points = 0
    // The best score, kept on the device between runs.
    @persist("ember.best")
    state top = 0

    @query fn phase() -> Phase { mode }
    @query fn found() -> I64 { gathered }
    @query fn total() -> I64 { EMBERS }
    @query fn lives_left() -> I64 { lives }
    @query fn seconds_left() -> I64 { (ticks_left + 59) / 60 }
    @query fn score() -> I64 { points }
    @query fn best() -> I64 { top }

    action startup(cx: GameStart) {
        let kit = cx.kit
        // The land, two big trees by the pond, and a scatter of trees and
        // rocks over the hills.
        cx.spawn_scene(
            Scene::new()
                .terrain(LAND)
                .tree(at(8.0, ground(8.0, -6.0), -6.0), 9.0f32, 3)
                .tree(at(-14.0, ground(-14.0, 10.0), 10.0), 11.0f32, 8)
                .scatter(Prefab::tree, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 60, 12, 140.0f32)
                .scatter(Prefab::rock, at(0.0, 0.0, 0.0), at(100.0, 0.0, 100.0), 40, 4, 120.0f32)
        )
        // The sea fills every hollow below its level: the pond, and the
        // ocean around the island.
        kit.water(SEA, 0.3)
        // Pip: the hero prefab, a character body with its model, carrying a
        // lantern: a spot light thrown ahead that casts shadows.
        let id = cx.world.spawn(Bundle::prefab(Prefab::hero).at(home()).tag(Tag::pip))
        pip = Option::Some(id)
        kit.light(id, LAMP, 24.0, 22.0)
        kit.cone(id, at(0.0, -0.5, -1.0), 28.0, 50.0)
        // A filmic look over the picture, and the costly effects drawn as
        // finely as the GPU keeps up with.
        kit.look("film")
        kit.quality("adaptive")
        sky(kit)
        // The Mossbacks: the monster prefab, asleep at their dens.
        for (x, z) in DENS {
            let m = cx.world.spawn(Bundle::prefab(Prefab::monster).at(den(x, z)).tag(Tag::mossback))
            mossbacks.push(m)
        }
        // A stack of crates on the slope: rigid bodies Pip can knock over.
        for row in 0..3 {
            for col in 0..(3 - row) {
                let x = -4.0 + (col as F64) + (row as F64) * 0.5
                let z = 17.0
                let y = ground(x, z) + 0.5 + (row as F64) * 0.92
                let block = Bundle::rigid(Shape::cuboid(at(0.9, 0.9, 0.9)))
                    .density(8.0f32)
                    .friction(0.7f32)
                    .at(at(x, y, z))
                    .model(Model::cube)
                cx.world.spawn(block)
            }
        }
        light_embers(cx.world, kit)
        camera(kit)
    }

    // The embers: floating sensors, each a white-hot core in flames,
    // lighting the ground around it.
    action light_embers(world: GameWorld, kit: Kit) {
        for e in embers {
            world.despawn(e)
        }
        embers = []
        for i in 0..EMBERS {
            let e = world.spawn(Bundle::sensor(at(0.5, 0.5, 0.5))
                .at(spot(i))
                .model(Model::sphere)
                .tag(Tag::ember))
            kit.finish(e, Finish::glow)
            kit.effect(e, Effect::fire)
            kit.light(e, GLOW, 4.0, 8.0)
            embers.push(e)
        }
    }

    // How far night has fallen, from 0 at the round's start to 1 at its end.
    fn night() -> F64 {
        1.0 - (ticks_left as F64) / (ROUND as F64)
    }

    // The sky, the air and the exposure as night falls: the sun sinks in
    // the west and sets a little past halfway, the stars come out, the fog
    // turns from warm dusk to deep blue and the picture darkens.
    action sky(kit: Kit) {
        let n = night()
        let sun = 0.35 - 0.6 * n
        kit.sky(at(-0.6, sun, 0.7), clamp(-sun * 4.0, 0.0, 1.0))
        let fog = mix(DUSK_FOG, NIGHT_FOG, n)
        let haze = Atmosphere::new(fog, (0.002 + 0.004 * n) as F32, 30.0f32, fog)
        kit.atmosphere(haze.thinning(18.0f32, 0.06f32))
        kit.grade((0.1 - 0.9 * n) as F32, 1.05f32, (1.05 - 0.3 * n) as F32)
    }

    // The camera follows Pip from behind and above, turned to `yaw`.
    action camera(kit: Kit) {
        match pip {
            Option::Some(id) => kit.camera(CameraRig::follow(id)
                .distance(11.0)
                .pitch(-22.0)
                .yaw(yaw)
                .lag(0.18)
                .fov(55.0))
            Option::None => {}
        }
    }

    // A new round: the embers back, Pip home, the Mossbacks back in their
    // dens and on the prowl, the clock full.
    action begin(frame: FixedFrame) {
        let world = frame.world
        light_embers(world, frame.kit)
        match pip {
            Option::Some(id) => frame.physics.teleport(id, home())
            Option::None => {}
        }
        for (i, m) in mossbacks.enumerate() {
            match DENS.get(i) {
                Option::Some((x, z)) => frame.physics.teleport(m, den(x, z))
                Option::None => {}
            }
            frame.kit.chase(m, Tag::pip, SIGHT, PROWL)
        }
        gathered = 0
        points = 0
        lives = LIVES
        ticks_left = ROUND
        mode = Phase::playing
        sky(frame.kit)
        frame.kit.sound(Sfx::powerup)
    }

    // The round is over: the Mossbacks stop where they are.
    action finish(kit: Kit, won: Bool) {
        for m in mossbacks {
            kit.idle(m)
        }
        mode = if won { Phase::won } else { Phase::lost }
        if won {
            // What is left of the clock and the lives counts too.
            points += (ticks_left / 60) * 5 + lives * 50
            kit.rumble(0.4, 0.8, 0.5)
        }
        if points > top {
            top = points
        }
        kit.sound(if won { Sfx::win } else { Sfx::lose })
    }

    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // Q and E turn the camera round Pip.
        let mut turn = 0.0
        if input.held(Act::TurnLeft) { turn -= TURN }
        if input.held(Act::TurnRight) { turn += TURN }
        if turn != 0.0 {
            yaw += turn
            camera(frame.kit)
        }
        if mode != Phase::playing {
            if input.pressed(Act::Start) {
                begin(frame)
            }
            return
        }
        ticks_left -= 1
        // Twice a second is often enough for the sky to move on.
        if ticks_left % 30 == 0 {
            sky(frame.kit)
        }
        if ticks_left <= 0 {
            ticks_left = 0
            finish(frame.kit, false)
            return
        }
        let id = match pip {
            Option::Some(id) => id
            Option::None => { return }
        }
        // The stick's push, turned to the way the camera looks:
        // forward walks away from it.
        let along = input.move_axes().relative_to(-yaw / 57.29578)
        let pace = if input.held(Act::Sprint) { RUN } else { WALK }
        frame.physics.walk(id, along.x * pace, -along.y * pace)
        let here = frame.world.position(id)
        if input.pressed(Act::Jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, LEAP)
            jumps += 1
            frame.kit.sound(Sfx::jump)
            frame.kit.burst(Particle::dust, here.sub(at(0.0, 0.85, 0.0)), 10)
        }
        // A footstep every third of a second on the move.
        let moving = input.move_axes().length() > 0.1f32
        if moving && frame.world.on_floor(id) && ticks_left % 20 == 0 {
            frame.kit.sound_on(id, Sfx::step)
        }
        // The lantern turns the way Pip faces.
        let facing = frame.kit.facing(id)
        frame.kit.cone(id, Vec3F32::new(facing.x, -0.5f32, facing.z), 28.0, 50.0)
    }

    // Pip touching an ember gathers it; a Mossback takes a life.
    action collision(event: CollisionEvent) {
        if mode != Phase::playing {
            return
        }
        let world = event.world
        let kit = event.kit
        let me = match pip {
            Option::Some(me) => me
            Option::None => { return }
        }
        let other = match event.other_of(me) {
            Option::Some(other) => other
            Option::None => { return }
        }
        if world.has_tag(other, Tag::ember) {
            let p = world.position(other)
            world.despawn(other)
            embers.retain(|e| e != other)
            gathered += 1
            points += 100
            kit.burst(Particle::spark, p, 40)
            kit.sound_at(Sfx::coin, p)
            kit.rumble(0.2, 0.6, 0.12)
            if gathered == EMBERS {
                finish(kit, true)
            }
        } else if world.has_tag(other, Tag::mossback) && shield.ready(event.tick()) {
            shield = shield.fire(event.tick())
            lives -= 1
            kit.sound(Sfx::hurt)
            kit.shake(0.4, 0.3)
            kit.rumble(0.9, 0.5, 0.3)
            kit.burst(Particle::spark, world.position(me), 30)
            if lives == 0 {
                finish(kit, false)
            }
        }
    }
}

const INK: Color = #fff8ec
const DIM: Color = #fff8ecb0
const PANEL: Color = #14182ccc
const EMBER: Color = #ffb36b
const HEART: Color = #ff6b6b

// A rounded pill of the HUD.
component Pill {
    view {
        Row {
            padding: EdgeInsets { start: 16dp, end: 16dp, top: 8dp, bottom: 8dp }
            corner_radius: 18dp
            background: PANEL
            gap: 8dp
            align: Align::center
            slot
        }
    }
}

// A card in the middle of the screen.
component Card {
    view {
        Column {
            width: 420dp
            padding: 28dp
            gap: 12dp
            align: Align::center
            corner_radius: 22dp
            background: #10142ae6
            slot
        }
    }
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill; semantics.label: "Ember Isle" }
            if game.phase() == Phase::playing {
                // The HUD: the embers on the left, the lives and the clock
                // on the right.
                Row {
                    stack.align: Alignment2D::top
                    width: fill
                    padding: 18dp
                    Pill {
                        Text(tr("hud.embers")) { font_size: 15sp; color: EMBER }
                        Text(tr("hud.count", found: game.found(), total: game.total())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                    Pill {
                        Text(tr("hud.score", score: game.score())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                    Row { width: fill }
                    Pill {
                        Text(tr("hud.lives", lives: game.lives_left())) {
                            font_size: 15sp
                            color: HEART
                        }
                        Text(tr("hud.clock", seconds: game.seconds_left())) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                    }
                }
            }
            // The cards over the game, in the middle of the screen.
            Column {
                stack.align: Alignment2D::center
                if game.phase() == Phase::title {
                    Card {
                        Text(tr("title.name")) {
                            font_size: 34sp
                            font_weight: FontWeight::bold
                            color: EMBER
                        }
                        Text(tr("title.goal")) {
                            font_size: 15sp
                            color: DIM
                            soft_wrap: true
                            align: TextAlign::center
                            width: fill
                        }
                        Text(tr("card.start")) {
                            font_size: 15sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                        if game.best() > 0 {
                            Text(tr("card.best", best: game.best())) { font_size: 13sp; color: DIM }
                        }
                    }
                }
                if game.phase() == Phase::won {
                    Card {
                        Text(tr("won.title")) {
                            font_size: 30sp
                            font_weight: FontWeight::bold
                            color: EMBER
                        }
                        Text(tr("card.score", score: game.score())) {
                            font_size: 22sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                        Text(tr("card.best", best: game.best())) { font_size: 13sp; color: DIM }
                        Text(tr("card.again")) { font_size: 15sp; color: INK }
                    }
                }
                if game.phase() == Phase::lost {
                    Card {
                        Text(tr("lost.title")) {
                            font_size: 30sp
                            font_weight: FontWeight::bold
                            color: HEART
                        }
                        Text(tr("lost.left", left: game.total() - game.found())) {
                            font_size: 15sp
                            color: DIM
                        }
                        Text(tr("card.score", score: game.score())) {
                            font_size: 22sp
                            font_weight: FontWeight::semibold
                            color: INK
                        }
                        Text(tr("card.best", best: game.best())) { font_size: 13sp; color: DIM }
                        Text(tr("card.again")) { font_size: 15sp; color: INK }
                    }
                }
            }
        }
    }
}
```
:::

## 7. Test it

A game that runs on a fixed tick from recorded input can be tested like a function. A **game tape** under `tests/game/` lists input tick by tick and checks `@probe` states after a tick runs. The headless run steps on the same rigid server as the window, because `Viso.toml` names it.

A tape's lines are `<tick>: <input>` or `<tick>: expect <System.state> == <value>`, after a `seed` for the world's random source. `tap Start` presses and releases an action within the tick, `press` and `release` hold one down and let it go, and a range applies a change and undoes it: `30..230: axis move = (0.99, 0.14)` pushes the stick east and a little south from tick 30, and lets it go at 230. An expectation compares with `==` against the value written as JSON: a number, `true`, or an enum's case as a string.

Pip jumps from the ground, and only from the ground:

```text [tests/game/jump.tape]
# Space jumps from the ground, and only from the ground.
seed 1
5: tap Start
60: tap Jump
61: expect Isle.jumps == 1
70: tap Jump
71: expect Isle.jumps == 1
180: tap Jump
181: expect Isle.jumps == 2
```

Walking east from home reaches the nearest ember:

```text [tests/game/gather.tape]
# Walking east into the nearest ember gathers it.
seed 1
5: tap Start
30..230: axis move = (0.99, 0.14)
230: expect Isle.gathered == 1
```

And the clock ends a round, and Enter starts the next with the clock full:

```text [tests/game/clock.tape]
# The title waits for Enter; the round ends when the clock runs out, and
# Enter starts the next.
seed 1
60: expect Isle.mode == "title"
61: tap Start
62: expect Isle.mode == "playing"
7262: expect Isle.mode == "lost"
7300: tap Start
7301: expect Isle.mode == "playing"
7300: expect Isle.ticks_left == 7200
```

Run them:

```bash
viso test game
```

```text
test game clock ... ok (7302 frames, seed 1, snapshot 0730b0f52a0157b6)
test game gather ... ok (231 frames, seed 1, snapshot 0e714f7f590c1b9e)
test game jump ... ok (182 frames, seed 1, snapshot cda23ebab0042fa2)
test result: ok. 3 passed; 0 failed; 0 skipped
```

Two minutes of play run in a few seconds, with no window. The snapshot hash is the state of the whole world at the end: the same build and tape give the same hash on every machine, and a change to the game that moves anything changes it.

`--sheet` draws a run as a sheet of frames, to see what a tape did:

```bash
viso test game gather --sheet gather.png
```

The screen can be tested too. A **UI tape** under `tests/ui/` drives the app as a player would, through the platform's input, and checks what the accessibility tree shows: here, that the title waits for Enter and that Enter brings the HUD up.

```text [tests/ui/start.tape]
# The title waits for Enter; Enter starts a round, and the HUD comes up.
# A game never settles, so each step waits only a few frames, on a small
# surface: the scenario reads labels, not pixels.
surface 480x270@1
settle 4
expect "Press Enter to play"
expect no "Embers"
key Enter
wait for "Embers"
expect "0 / 8"
expect "3 lives"
expect no "Press Enter to play"
```

```bash
viso test ui
```

Each step of a UI tape waits for the app to settle, and a running game never does: it draws every frame. So the tape waits only 4 frames a step, and draws on a small surface, since it reads labels, not pixels. `viso test` alone runs every kind.

You can also record a tape from the running game. With `viso run` open, run `viso game record app --output tests/game/mine.tape --seconds 20` in another terminal: it restarts the world and records the next 20 seconds of your play. Add `expect` lines to the tape and it is a test. See [Debugging](/guide/debugging#games) for reading a running game's states.

## Where to go from here

- **The effects.** [The game kit](/ecosystem/game#the-kit) shows what else the stage can do: grass, mist, cloth and rope, materials, more looks, motion blur and focus, your own passes.
- **Phones and the web.** `viso run ios` and `viso run android` run the game in a simulator or on a device, and `viso serve` in a browser. See [iOS & Android](/guide/mobile) and [Web](/guide/web).
- **Your own art.** Draw a bundle with your own glTF model, `.asset(asset("models/pip.glb"))`, and swap the synthesized sounds for WAV, Ogg or MP3 files under `assets/`.
- **More behaviour.** `patrol`, `wander` and `go_to` give characters something to do besides chase; `Bundle::character(...)` makes them from scratch.
- **Ship it.** `viso package` builds the game as each platform ships it: a `.dmg`, an MSIX, an APK, an `.ipa`. See [Building & Packaging](/guide/packaging).

*Starfall Isle* is this tutorial's big sibling: the same island grown into a village, ruins and a storm, with a jeep, ropes and cloth, an intro cinematic and a shader of its own.

<VisoDemo id="game3d" />

See [Games](/guide/game) for the scheduler, determinism and networking, and [the game engine](/ecosystem/game) for the kit's whole surface.
