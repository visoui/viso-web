# Building Worlds

A game's level is a value you write in `.vs`: a `Scene` of terrain, props, buildings and characters that a `Startup` hook spawns in one call. This page covers scenes and terrain, tilemaps, prefabs and joints, changing the world while it runs (carving, digging, ropes), vehicles, cutscenes, and worlds too big to fit around one origin.

The snippets use this helper for points, as the examples do:

```vs
fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}
```

## Scenes

A scene lists what to spawn, in order. Write it as a constant and spawn it from `Startup`:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, Bundle}
import viso::game::scene::{Scene, SceneKey}
import viso::game::kit::{CameraRig, Prefab}
import viso::math::Vec3F32

const MARKET: Scene = Scene::new()
    .static_mesh(Prefab::barrel, at(3.0, 0.5, -2.0))
    .static_mesh(Prefab::barrel, at(3.8, 0.5, -2.4))
    .prefab(Prefab::villager, at(2.0, 0.85, 0.0))

export const TOWN: Scene = Scene::new()
    .static_box(at(0.0, -0.5, 0.0), at(80.0, 1.0, 80.0))
    .include(MARKET)
    .static_mesh(Prefab::wall, at(10.0, 1.5, 0.0))
    .static_model(asset("models/crate.glb"), at(-4.0, 0.5, 2.0), at(1.0, 1.0, 1.0))
    .entity(Bundle::prefab(Prefab::monster).at(at(-6.0, 0.8, -6.0)), SceneKey::new("gate_guard"))

export system Town implements Startup {
    action startup(cx: GameStart) {
        cx.spawn_scene(TOWN)
        cx.kit.camera(CameraRig::fixed(at(0.0, 12.0, 24.0), at(0.0, 0.0, 0.0)))
    }
}
```

`cx.spawn_scene(scene)` spawns every item and returns how many there were. A scene holds two kinds of things:

- **Entities** (`entity`, `prefab`): ordinary entities with components, which move, collide, show up in queries and can be despawned.
- **Static items** (`static_box`, `static_mesh`, `static_model`, and the terrain, scatter, tiles and generated buildings below): fixed geometry that goes into the world's static cells instead of becoming entities. Static items cost almost nothing per tick and keep snapshots small, so use them for everything that never moves.

| Builder | Adds |
|---|---|
| `entity(bundle, key)` | an entity, under a stable `SceneKey` |
| `prefab(prefab, at)` | a Kit prefab as an entity |
| `static_mesh(prefab, at)` | a static prefab: `wall`, `platform`, `tree`, `rock` or `barrel` |
| `static_box(at, size)` | a static box `size` across, centred at `at` |
| `static_model(model, at, size)` | a static box drawn as a glTF model |
| `scatter`, `terrain`, `sculpt`, `tree`, `interior`, `building`, `roads`, `river` | terrain and generated scenery, below |
| `tiles`, `ground_tiles` | a tilemap, below |
| `include(scene)` | everything another scene holds |

Scene builders run while the game compiles, so a constant scene is built once, before the game starts. You can also build one inside `startup` from values you compute there, such as heights read off the terrain. A scene is a value: adding to one gives you a new scene and leaves the old one as it was.

### Scene keys

`SceneKey::new("gate_guard")` names an entity so the engine can tell it apart from the others across edits. After a world rebuild (when you edit the `Startup` hook, say), the keyed entity of the new world takes the place and motion of the old world's, so the guard you knocked across the map stays where it landed. A key names one object: a scene that holds the same key twice, even through `include`, is an error when the game compiles (`E2112`). So is a `static_mesh` of a prefab that moves. A bundle spawned on its own can carry a key too, with `.key(SceneKey::new(".."))`.

### Editing a scene in the running game

In a development session (`viso run`), pause the game and the viewport becomes an editor:

| Input | Does |
|---|---|
| press on a body | selects it |
| drag a gizmo handle | moves it (snapped to 0.25 m) |
| Alt + drag / Ctrl + drag | turns it (15° steps) / scales it |
| Shift + drag | drags without snapping |
| Ctrl/Cmd + Z | puts back the last drag, in the world and the source |
| Tab, then `[` and `]` | picks a placing tool (place a prefab, strew scatter, raise or lower the ground) and the prefab it places |

When you finish dragging a keyed entity, the editor rewrites that entity's `.at(..)`, `.turn(..)` and `.scale(..)` in your `.vs` source and leaves every other byte alone. Placing tools add a call at the end of the scene's chain. Then the scene hot-reloads like any other edit. Writing back to the source is the `editor` feature of `viso-game-view`, on by default; a shipping build can leave it out with `default-features = false`.

## Terrain

`Terrain` describes seeded ground: a square of `size` metres centred on the origin, its base at `y = 0`.

```vs
// 140 m across, hills up to 12 m, lit by a low sun in the south-west.
const LAND: Terrain = Terrain::hills(140.0, 12.0).seed(7).feature(38.0).sun(Vec3F32::new(-0.55f32, 0.38f32, 0.74f32))

// The height of the hills at `(x, z)`.
fn ground(x: F64, z: F64) -> F64 {
    LAND.smooth_at(x, z) as F64
}

export system Island implements Startup {
    action startup(cx: GameStart) {
        cx.spawn_scene(Scene::new().terrain(LAND))
        // A rock sitting on the slope 30 m east.
        cx.spawn(Bundle::prefab(rock).at(at(30.0, ground(30.0, 0.0) + 0.5, 0.0)))
    }
}
```

| Call | Means | Default |
|---|---|---|
| `Terrain::flat(size)` | flat ground `size` metres across | |
| `Terrain::hills(size, height)` | hills rising up to `height` metres | |
| `.seed(n)` | which noise the hills come from | `0` |
| `.feature(metres)` | roughly how far apart the hills are | `24` |
| `.cell(metres)` | the sample spacing (at most 256 cells a side) | `2` |
| `.step(metres)` | the terrace height, for `kit.terrain` | `0.5` |
| `.sun(toward)` | bakes the ground's light from a fixed sun (the direction toward it, above the horizon) | none |
| `.height_at(x, z)` | the terraced surface's height there | |
| `.smooth_at(x, z)` | the smooth surface's height there | |

The hills are pressed toward the valley floor, so plains open up between them, and they're flattened into a plaza around the origin, where a game usually starts its player. The same seed builds the same terrain on every platform.

There are two ways to lay a terrain down:

- **`Scene.terrain(t)`** lays the smooth surface as height tiles, which you walk on and collide with. Use it for natural ground. Only this one takes a `.sun(..)`: each tile bakes a lightmap of where hills and what stands on them shade the ground, so shadows reach past the live shadow range. Give the 3D sky the same direction (see [3D effects](/guide/game-3d)).
- **`kit.terrain(t)`** lays the hills as terraces of static blocks, `step` metres a level, merged into as few boxes as possible. It returns how many blocks it made. Use it for a blocky, terraced look.

```vs
const STEPS: Terrain = Terrain::hills(96.0, 6.0).seed(3).step(1.0).cell(4.0)

action startup(cx: GameStart) {
    let blocks = cx.kit.terrain(STEPS)
    let top = STEPS.height_at(20.0, -12.0)
    cx.spawn(Bundle::prefab(hero).at(Vec3F32::new(20.0f32, top + 0.9f32, -12.0f32)))
}
```

`height_at` and `smooth_at` read the same heightfield the terrain builds, so you can place things on the ground before it exists. Each call builds the field (`smooth_at` reuses its last few builds), so read them while you set things up, not every tick.

### Sculpting and ground layers

`sculpt(at, radius, height)` raises the smooth ground within `radius` metres of `at` (`x` and `z`) by up to `height` metres, or lowers it when `height` is negative. The stroke is strongest at the centre and fades out to the rim. It shapes every terrain in the scene, wherever the terrain was added:

```vs
const SHAPED: Scene = Scene::new()
    .terrain(Terrain::hills(120.0, 10.0).seed(4))
    // A crater 8 m deep where the meteor fell, and a mound beside it.
    .sculpt(Vec3F32::new(30.0f32, 0.0f32, 10.0f32), 14.0f32, -8.0f32)
    .sculpt(Vec3F32::new(-20.0f32, 0.0f32, -25.0f32), 10.0f32, 5.0f32)
```

The smooth surface paints itself with four ground layers, by slope and height:

| Layer | Ground | Where |
|---|---|---|
| `0` | grass | flat ground (everywhere else) |
| `1` | earth | gentle slopes |
| `2` | rock | steep slopes |
| `3` | snow | the highest ground |

Effects that grow on the ground name a layer: `kit.grass(0, 90.0, 0.55)` grows grass on layer 0. See [3D effects](/guide/game-3d).

## Generated scenery

Scenes can grow trees, put up buildings and lay roads and rivers from a seed. The same seed gives the same result on every platform, and the output is ordinary static items:

```vs
action startup(cx: GameStart) {
    let floor = ground(-28.0, 20.0) + 0.1
    cx.spawn_scene(
        Scene::new()
            .terrain(LAND)
            .river(LAND, at(-72.0, 0.0, -36.0), at(72.0, 0.0, -44.0), 5.0f32, 1.6f32, 3)
            // Two storeys of three rooms each, 11 × 12 m, 3 m a storey.
            .building(at(-28.0, floor, 20.0), at(11.0, 3.0, 12.0), 2, 3, 5)
            .roads([at(0.0, ground(0.0, 0.0), 0.0), at(-28.0, floor, 12.0), at(24.0, ground(24.0, 16.0), 16.0)], 3.2f32, 2)
            .tree(at(10.0, ground(10.0, 13.0), 13.0), 9.0f32, 3)
            .scatter(tree, at(0.0, 0.0, 0.0), at(120.0, 0.0, 120.0), 70, 12, 90.0f32)
            .scatter(rock, at(0.0, 0.0, 0.0), at(120.0, 0.0, 120.0), 60, 4, 70.0f32)
    )
}
```

| Builder | Makes | Limits |
|---|---|---|
| `scatter(prefab, centre, area, count, seed, reach)` | copies of a static prefab strewn over `area` (its `x` and `z`), each standing on the terrain, turned and sized 0.8–1.2× by the seed. They're drawn within `reach` metres of the camera and collide with nothing | up to 65536 copies |
| `tree(at, height, seed)` | a branching tree. Only the trunk collides; branches and leaves are drawn only | up to 40 m tall |
| `interior(at, size, rooms, seed)` | a floor split into rooms, each wall with a 1.4 m door, so every room is reachable | 1–64 rooms, at least 3 × 3 m and 2 m tall |
| `building(at, size, storeys, rooms, seed)` | storeys of `interior` rooms (`size.y` tall each) joined by walkable stairs, with a door on its `-z` side and a pitched roof | 1–8 storeys, 2.4–10 m each, at least 6.6 m along `x` |
| `roads(points, width, seed)` | the shortest road network joining the points, each link two straight runs, 5 cm proud of the ground so you step onto them | 2–256 points, 1–20 m wide |
| `river(terrain, from, to, width, depth, seed)` | a meandering channel carved into the terrain and filled with water that only ever falls downstream | 1–50 m wide, 0.2–20 m deep |

A river's water is drawn only: characters wade across on its bed. What water does to them (slowing, floating, drowning) is up to your game.

## Tilemaps

For 2D games, `tiles` lays out a grid of sprite-sheet cells, one character per tile, standing in the `x`–`y` plane. Rows run down `-y` from the top-left `corner`:

```vs
// 8 cells across, 4 down; the third row (cells 16 to 23, `g` to `n`) holds the tiles.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

// One character a 1 m tile, the top left corner at (-8, 6): `g` grass,
// `h` earth, `i` `j` `k` a ledge, `n` a tuft, `.` nothing.
const HOLLOW: Scene = Scene::new()
    .tiles(SHEET.layer(-1), Vec3F32::new(-8.0f32, 6.0f32, 0.0f32), 1.0f32, [
        "................",
        "......ijjk......",
        "................",
        "..ijk......ijk..",
        "................",
        ".n..n......n..n.",
        "gggggggggggggggg",
        "hhhhhhhhhhhhhhhh",
    ], "gh", "ijk")
```

- `0`–`9`, `a`–`z` and `A`–`Z` are cells 0 to 61 of the sheet, counted along its rows from the top left. `.` and a space are empty. A map is at most 4096 tiles each way.
- Tiles in the `solid` string (`"gh"`) collide. Tiles in the `one_way` string (`"ijk"`) only stop what lands on them from above, so you can jump up through a ledge. A run of either along a row becomes one invisible static box.
- A camera with `.ortho(..)` draws tiles with the sprites, lower `layer` first and tiles before sprites within a layer. A perspective camera doesn't draw them.

`ground_tiles(sheet, corner, size, rows, solid)` lays the grid flat in the `x`–`z` plane instead, rows running along `+z`, for top-down games. Its solid tiles stand one tile tall on the plane as walls, so give the floor its own box:

```vs
// A top-down yard: `0` stone floor, `1` wall.
const YARD: Scene = Scene::new()
    .static_box(Vec3F32::new(0.0f32, -0.5f32, -1.0f32), Vec3F32::new(8.0f32, 1.0f32, 4.0f32))
    .ground_tiles(SHEET, Vec3F32::new(-4.0f32, 0.0f32, -3.0f32), 1.0f32, [
        "11111111",
        "10000001",
        "10000001",
        "11110111",
    ], "1")
```

The [2D tutorial](/tutorials/game-2d) builds a whole platformer on `tiles`.

## Prefabs and bundles

Everything you spawn starts as a `Bundle`, a recipe for an entity. The quickest kind is a Kit prefab:

| Prefab | Body | Size (m) |
|---|---|---|
| `hero`, `villager`, `monster` | character | about 0.8–1.2 × 1.6–1.8 |
| `car`, `truck` | character | 2 × 1.2 × 2, 2.6 × 2 × 2.6 |
| `wall`, `platform` | static block | 4 × 3 × 0.5, 4 × 0.5 × 4 |
| `tree`, `rock`, `barrel` | static block | 0.6 × 4 × 0.6, 1.4 × 1 × 1.4, 0.8 × 1 × 0.8 |
| `coin`, `gem`, `goal` | sensor (detects, doesn't block) | 0.6, 0.5, 2 × 3 × 2 |

Or build the body yourself. Sizes are whole extents in metres:

| Bundle | Body |
|---|---|
| `Bundle::prefab(p)` | a Kit prefab |
| `Bundle::block(size)` | a box that doesn't move |
| `Bundle::sensor(size)` | a trigger: reports overlaps, blocks nothing |
| `Bundle::character(size)` | a walking character (see [Characters](/guide/game-characters)) |
| `Bundle::rigid(shape)` | a dynamic rigid body |
| `Bundle::kinematic(shape)` | a body your code moves, which pushes others |
| `Bundle::fixed(shape)` | a static body of any shape |
| `Bundle::player()`, `Bundle::empty()` | a player-sized character (0.8 × 1.8 × 0.8); an entity with no body |

`Shape` is `cuboid(size)`, `ball(radius)`, `capsule(radius, height)`, or one taken from a glTF model: `hull`, `mesh`, `height_field` or `field`. Then chain what you need:

```vs
let world = cx.world
// Ready-made: a wall turned to run along z, a coin to collect.
world.spawn(Bundle::prefab(wall).at(at(6.0, 1.5, 0.0)).turn(at(0.0, 1.0, 0.0), 90.0f32))
world.spawn(Bundle::prefab(coin).at(at(2.0, 1.0, 0.0)))
// A plain block drawn as brick, and a ledge to jump up through.
world.spawn(Bundle::block(at(4.0, 1.0, 4.0)).at(at(-6.0, 0.5, 0.0)).model(brick))
world.spawn(Bundle::block(at(3.0, 0.3, 3.0)).one_way().at(at(-6.0, 3.0, 0.0)).model(floor))
// A trigger with a tag of the game's own.
world.spawn(Bundle::sensor(at(2.0, 2.0, 2.0)).at(at(0.0, 1.0, -8.0)).model(hidden).tag(Tag::pad))
// A glTF crate that falls and tumbles.
world.spawn(Bundle::rigid(Shape::cuboid(at(1.0, 1.0, 1.0))).density(300.0f32).friction(0.8f32).at(at(0.0, 6.0, 0.0)).asset(asset("models/crate.glb")))
// A bouncy ball, and a fast pellet that never tunnels through bodies.
world.spawn(Bundle::rigid(Shape::ball(0.4f32)).bounce(0.8f32).at(at(1.0, 8.0, 1.0)).model(sphere))
world.spawn(Bundle::rigid(Shape::ball(0.1f32)).bullet().at(at(-1.0, 1.0, 1.0)).model(sphere))
```

| Modifier | Does |
|---|---|
| `.at(point)` | places it |
| `.turn(axis, degrees)` | turns it, after any turns it already has |
| `.scale(s)` | draws it `s` times as big (at least 0.01). The collider stays the size you gave |
| `.tag(tag)` | tags it with a `GameTag` or your own `@derive(GameTag)` enum |
| `.model(m)` | draws it as a Kit model |
| `.asset(asset("…glb"))` | draws it as a glTF model, showing its Kit model until the file is loaded |
| `.sprite(s)` | draws it as a sprite, for 2D |
| `.with(Component { .. })` | adds a component of your own |
| `.density(kg_m3)`, `.friction(f)`, `.bounce(0..1)` | its collider's material |
| `.bullet()` | continuous collision against moving bodies too, for fast projectiles |
| `.one_way()` | solid only from above: what lands on it stands, what comes from below or the side passes |
| `.decor()` | as a static item: drawn only, nothing collides with or paths around it. An entity's body still collides |
| `.key(key)` | a stable `SceneKey` |

The Kit models are `auto` (drawn from the body's kind and shape), the shapes `cube`, `capsule`, `sphere`, `cylinder`, `cone`, `wedge`, the props `ground`, `tree`, `rock`, `barrel`, `coin`, `gem`, `flag`, `car`, `truck`, `hero`, `villager`, `monster`, `robot`, the surfaces `bark`, `leaves`, `floor`, `brick`, `roof`, `road`, `water`, and `hidden`. Where the argument's type is known you write the bare name, as above: `.model(brick)`, `Bundle::prefab(wall)`. When a state or local has the same name as a variant (a `state wall` next to `Bundle::prefab(wall)`), the compiler asks you to write `Prefab::wall`.

### Joints

A joint is an entity of its own that ties two bodies together (`Bundle::joint(kind, a, b)`) or pins one to the world (`Bundle::pin(kind, a)`). Place it where the bodies meet with `.at(..)`:

```vs
// A gate on a sprung hinge: it swings up to 110° either way and back.
let gate = world.spawn(Bundle::rigid(Shape::cuboid(at(3.0, 2.0, 0.2))).density(40.0f32).at(at(0.0, 1.15, 12.0)).model(floor))
world.spawn(Bundle::pin(hinge, gate).at(at(-1.5, 1.15, 12.0)).axis(at(0.0, 1.0, 0.0)).limits(-110.0f32, 110.0f32).spring(1.2f32, 0.7f32))
// A carousel turning on a motor, a post welded to its deck.
let deck = world.spawn(Bundle::rigid(Shape::cuboid(at(4.6, 0.3, 4.6))).density(30.0f32).at(at(4.2, 0.2, -4.2)).model(floor))
world.spawn(Bundle::pin(hinge, deck).at(at(4.2, 0.2, -4.2)).axis(at(0.0, 1.0, 0.0)).motor(40.0f32, 9000.0f32))
let post = world.spawn(Bundle::rigid(Shape::cuboid(at(0.3, 1.6, 0.3))).density(20.0f32).at(at(5.8, 1.15, -2.6)).model(capsule))
world.spawn(Bundle::joint(weld, deck, post))
```

| | |
|---|---|
| kinds (`JointKind`) | `hinge`, `ball`, `distance`, `weld`, `slider`, `wheel`, `motor` |
| `.axis(v)` | the axis it turns about or slides along (default `y`) |
| `.limits(lower, upper)` | degrees for a hinge's angle and a ball's cone (`upper`); metres for a slider, a wheel's suspension and a distance |
| `.motor(speed, force)` | drives it at `speed` (degrees or metres a second) with at most `force` (newtons, or newton-metres) |
| `.spring(hertz, damping)` | springs it back, `damping` 1 being critical |

Without `.at(..)`, a joint sits midway between the two bodies' centres.

::: tip Rigid physics
Dynamic bodies, joints, ropes and wheeled vehicles are stepped by the rigid-body server: set `physics = "rigid"` (or `"planar"` for 2D) and install the plugin, as in [Games](/guide/game#physics). The built-in `arcade` physics handles blocks, sensors and characters.
:::

## Changing the world while it runs

### Picking up static pieces

Static items aren't entities, so you can't move or despawn them. `world.promote_static(point)` turns the first static box holding `point` into a block entity with the same place, size and model, which you can then move, change or despawn:

```vs
// The barrel in the static world becomes an entity the game can take away.
match frame.world.promote_static(at(4.0, 0.5, 0.0)) {
    Some(id) => frame.world.despawn(id)
    None => {}
}
```

It returns `None` when no box is there, and ignores decor. The box stays gone from its cell, in snapshots and rollbacks too. There's no way back: an entity can't be demoted into the static world.

### Carving meshes

`kit.carve(target, op, shape, at, size)` combines the solid a body is drawn as with a shape `size` across centred at `at`: `subtract` cuts the shape out, `union` adds it, `intersect` keeps only where they overlap.

```vs
// An arch: a doorway and a round top cut through a wall.
let w = world.spawn(Bundle::prefab(wall).at(at(0.0, 1.5, -4.0)))
kit.carve(w, subtract, cube, at(0.0, 0.6, -4.0), at(1.4, 2.2, 1.4))
kit.carve(w, subtract, sphere, at(0.0, 1.7, -4.0), at(1.4, 1.4, 1.4))
```

- Both the target and the shape must be drawn as one shape: `cube`, `sphere`, `capsule`, `cylinder`, `cone` or `wedge`, or a surface model such as `brick` or `floor`. glTF models and props like `tree` can't be carved.
- Each carve is an entity of its own, returned by the call (`NOBODY` if the target is gone). Carves apply in the order they were made, move and turn with the target, and are saved in snapshots and rollbacks. Despawn a carve to take it back.
- Carving changes how the body is drawn, not its collider. To let things through a hole, change or replace the body too.

### Voxel terrain

For ground you can dig into and build on, make the world's terrain a voxel field with `kit.voxels(cell, ground)`: cells `cell` metres wide (0.05 to 16), solid below `y = ground`. Then edit it with `kit.voxel(op, shape, at, size, material)`:

```vs
// A voxel ground 0.4 m a cell, solid below y = 0, and a mound on it.
kit.voxels(0.4, 0.0)
kit.voxel(add, sphere, at(12.0, 0.4, 0.0), at(7.5, 5.0, 7.5), 2)
// Snow on its top.
kit.voxel(paint, box, at(12.0, 2.6, 0.0), at(9.0, 1.2, 9.0), 4)
```

```vs
// Each press scoops out a ball 3 m across.
if frame.input.pressed(fire) {
    frame.kit.voxel(carve, sphere, at(10.0, 1.0, 0.0), at(3.0, 3.0, 3.0), 0)
}
```

| | |
|---|---|
| `VoxelOp` | `add` fills the shape with solid; `carve` hollows it out; `paint` recolors the solid inside it |
| `VoxelShape` | `sphere` (`size.x` across), `box` (`size`), `capsule` (upright, `size.x` across and `size.y` tall) |
| `material` | 0 soil, 1 grass, 2 stone, 3 sand, 4 snow, 5 clay, 6 wood, 7 ash; up to 255, white past 7 |

Each edit is an entity, applied in order and kept in snapshots. Characters walk on the field, rays and shape casts hit it, and rigid bodies collide with it. The view meshes it at four levels of detail: full detail within 64 m of the camera, each level twice as coarse and twice as far, up to 512 m. Only the chunks an edit touches are meshed again, off the frame. A world has one voxel terrain: the last `kit.voxels` call wins.

### Ropes

`kit.rope(a, b, links, radius, color)` hangs a rope from body `a` to body `b`: `links` capsules (1 to 64) of `radius` (up to 1 m) joined end to end by ball joints, swung by the rigid-body server and drawn as one smooth tube in `color`. It returns the links, `a`'s end first. Either end can be a body spawned in the same hook:

```vs
// A lantern swinging on a rope of eight links from a hook.
let hook = world.spawn(Bundle::fixed(Shape::cuboid(at(0.2, 0.2, 0.2))).at(at(-4.0, 4.5, 0.0)).model(hidden))
let lantern = world.spawn(Bundle::rigid(Shape::ball(0.28f32)).density(6.0f32).at(at(-2.8, 2.6, 0.0)).model(sphere))
kit.rope(hook, lantern, 8, 0.05, at(0.55, 0.42, 0.25))
```

## Vehicles

`kit.vehicle(id, wheels)` hangs a rigid body on four raycast wheels. `kit.drive(id, throttle, steer)` drives it:

```vs
// All four wheels driven, soft springs for the hills, a quick steer.
fn jeep_wheels() -> Wheels {
    Wheels::new().drive("all").engine(11.0, 16.0).steer(34.0).suspension(0.32, 1.9, 0.55).grip(1.6)
}

export system Drive implements Startup + FixedUpdate {
    state jeep: Option<EntityId> = None

    action startup(cx: GameStart) {
        cx.kit.terrain(Terrain::flat(200.0))
        let car = cx.world.spawn(Bundle::rigid(Shape::cuboid(Vec3F32::new(1.9f32, 1.0f32, 3.6f32))).density(180.0f32).friction(0.6f32).at(Vec3F32::new(0.0f32, 1.2f32, 0.0f32)).model(car))
        cx.kit.vehicle(car, jeep_wheels())
        jeep = Some(car)
        cx.kit.camera(CameraRig::third_person(car).distance(9.0).height(3.0))
    }

    action fixed_update(frame: FixedFrame) {
        let stick = frame.input.move_axes()
        match jeep {
            Some(car) => frame.kit.drive(car, stick.y as F64, stick.x as F64)
            None => {}
        }
    }
}
```

`Wheels::new()` takes everything from the body's size: wheels near its corners, a soft spring, rear-wheel drive. Each method sets one thing instead:

| Method | Sets | Default |
|---|---|---|
| `.track(m)` | half the distance between left and right wheels | 0.85 × the body's half width |
| `.axles(front, rear)` | how far the front and rear axles are from the centre | 0.7 × the half length each |
| `.mount(y)` | the height the wheels hang at, in the body's frame | a quarter of the height below the centre |
| `.radius(m)` | the wheel radius | from the body's height, 0.05–0.6 m |
| `.suspension(travel, hertz, damping)` | spring travel (m), stiffness and damping | from the height, 1.6 Hz, 0.45 |
| `.grip(μ)` | tyre grip | `1` |
| `.engine(power, brake)` | full-throttle and braking acceleration, in m/s², whatever the mass | `8`, `12` |
| `.steer(degrees)` | the front wheels' full lock (at most 80) | `32` |
| `.drive(wheels)` | `"rear"`, `"front"` or `"all"` | `"rear"` |

`throttle` and `steer` run from -1 to 1. A negative throttle brakes, then reverses. Calls within a tick add up, and the wheels use them up each tick, so call `kit.drive` every tick while someone is at the wheel, with `0.0, 0.0` to coast. Calling `kit.vehicle` again swaps the wheels and keeps the suspension's state.

`kit.drive` works on a character too, such as `Prefab::car`, without wheels or rigid physics: it becomes an arcade vehicle that accelerates, brakes and coasts the way it faces, steering harder as it speeds up and reversing the steer when it backs up. `kit.idle(id)` hands it back.

## Cutscenes

A `Sequence` is a cutscene script on its own clock: camera shots, fades, letterbox bars, captions, sounds and shakes. Build it as a constant, cast your entities in its roles, and play it:

```vs
// The intro: up from black, a wide shot, the star breaking, down to Pip.
const INTRO: Sequence = Sequence::new()
    .fade(0.0, 0.05, at(0.0, 0.0, 0.0), 1.0)
    .fade(0.2, 1.6, at(0.0, 0.0, 0.0), 0.0)
    .bars(0.0, 0.8, 0.11)
    .cut(0.0, at(70.0, 48.0, 78.0), at(0.0, 8.0, 0.0))
    .fov(52.0)
    .say(0.5, 2.6, "Dusk on Starfall Isle. Then the star broke…")
    .sound(1.55, explode)
    .shake(1.6, 0.6, 1.1)
    .debris(1.6, at(0.0, 34.0, 0.0), 120, 0.35, 12.0, at(0.45, 0.9, 1.0))
    .shot(4.2, at(-58.0, 26.0, 52.0), at(-20.0, 0.0, 20.0))
    .shot_on(8.6, "pip", at(4.5, 2.6, 7.5), at(0.0, 1.2, 0.0))
    .bars(8.4, 0.8, 0.0)
    .blend(0.0, 0.9)
    .end(9.3)

export system Intro implements Startup + FixedUpdate {
    state left = 0

    action startup(cx: GameStart) {
        cx.kit.terrain(Terrain::flat(120.0))
        let pip = cx.world.spawn(Bundle::prefab(hero).at(at(0.0, 0.9, 6.0)))
        cx.kit.camera(CameraRig::third_person(pip))
        cx.kit.cast("pip", pip)
        cx.kit.sequence(INTRO)
        left = (INTRO.seconds() * 60.0f32) as I64
    }

    action fixed_update(frame: FixedFrame) {
        if left > 0 {
            left -= 1
            if frame.input.pressed(jump) {
                frame.kit.skip_sequence()
                left = 0
            }
        }
    }
}
```

Times are seconds from the start of the sequence.

| Builder | Does |
|---|---|
| `shot(at, eye, look)` | a camera shot: the camera glides through the shots in time order along one smooth path |
| `cut(at, eye, look)` | jumps to the shot and starts a new path |
| `shot_on(at, role, eye, look)`, `cut_on(..)` | the same, with `eye` and `look` as offsets from the entity cast in `role`, so the camera follows it |
| `fov(degrees)` | the field of view of the last shot added (20–120), which the shots after it keep; `0` is the game camera's |
| `blend(ease_in, ease_out)` | seconds to ease over from the game's camera at the start and back to it at the end |
| `fade(at, length, color, amount)` | ramps a fade to `color` toward `amount` (0–1) over `length` seconds |
| `bars(at, length, height)` | ramps the letterbox bars to `height` (0–0.5 of the screen) |
| `say(at, length, text)` | shows a caption across the bottom |
| `sound(at, sfx)`, `shake(at, strength, length)` | a sound effect, a camera shake |
| `param(at, role, name, value)` | sets an animation parameter on a role's entity (see [Characters](/guide/game-characters)) |
| `debris(at, place, count, size, speed, color)` | a burst of tumbling debris |
| `end(at)` | the sequence's length. Without it, the sequence ends where its last part does |
| `seconds()` | its length in seconds |

On the kit:

| Call | Does |
|---|---|
| `kit.sequence(seq)` | plays it from the start, replacing any sequence playing |
| `kit.cast(role, id)` | casts an entity in a role, for this sequence and later ones |
| `kit.skip_sequence()` | ends it as it would end, skipping the sounds, shakes and captions left but setting the parameters |
| `kit.seek_sequence(seconds)` | jumps to a moment, passing by what lies between |

Fades and bars stay where the sequence leaves them, so the intro above ends with the bars gone and the picture faded back in. A sequence can cast up to 16 roles and hold up to 4096 of each kind of item.

A sequence is presentation: its clock runs with rendered frames, and nothing in the simulation can read it. To wait for one to finish, count ticks from its `seconds()`, as `left` does above.

## Large worlds

### Cells

`[world] cell_size` in `Viso.toml` splits the ground plane into square cells:

```toml [Viso.toml]
[world]
cell_size = 64
```

Static items (scene statics, smooth terrain, `kit.terrain` blocks, tilemaps) go into the cell they stand in; without a cell size they all share one. `viso game bake` bakes each `Scene` constant into a level, cell by cell, under `target/viso/levels/`, and `viso build` bakes them into the build. The bake is incremental: only cells whose content changed are baked again. See [`[world]`](/reference/viso-toml#world) for the streaming budgets and [`viso game`](/reference/cli#viso-game) for the command.

::: warning Planned
The runtime can stream a baked level's cells in and out around the player, deterministically, with dormant cells remembering what changed in them. Today only a Rust host can start this. There's no `.vs` call for it yet, and `spawn_scene` spawns a whole scene at once.
:::

### Floating origin

Positions are `F32`, which gets coarser far from the origin. Walking, running and pathfinding hold up to about 16 km out, but slow, fine movement and precise contacts start to quantize past about 8 km. A game that goes farther moves its origin along with the player:

```vs
export system Far implements Startup + FixedUpdate {
    state pip: Option<EntityId> = None
    // A place the game holds itself, so it moves it with the origin.
    state camp = Vec3F32::new(0.0f32, 0.0f32, 0.0f32)
    // How far Pip is from where the world started, in metres.
    state out = 0.0

    action startup(cx: GameStart) {
        let id = cx.world.spawn(Bundle::prefab(hero).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32)))
        pip = Some(id)
        cx.kit.camera(CameraRig::third_person(id))
    }

    action fixed_update(frame: FixedFrame) {
        let world = frame.world
        camp = camp.add(world.shifted())
        match pip {
            Some(id) => {
                let here = world.position(id)
                // Bring Pip's cell to the origin once it is over 2 cells out.
                let _asked = world.recentre(here, 2)
                out = here.add(world.origin()).length() as F64
            }
            None => {}
        }
    }
}
```

| Call | Does |
|---|---|
| `world.rebase(x, z)` | moves the origin by `x` and `z` whole cells at the start of the next tick |
| `world.recentre(at, within)` | asks for the move that brings `at`'s cell to the origin when it's more than `within` cells away along `x` or `z`. Returns whether it asked |
| `world.shifted()` | how far this tick's start moved every position: zero except in the tick a move happened |
| `world.origin()` | where the world's `(0, 0)` stands, in metres of the coordinates the world started in |

The origin moves by whole cells, so it needs a `cell_size`. Every peer of a network session moves it in the same tick, and a rollback redoes the move. The engine moves everything it holds: entities, joints, navigation goals and paths, behaviors' routes, static cells, physics bodies, and the camera, particles and lights. Points your game keeps in its own state are yours to move: add `world.shifted()` to them in a simulation hook, as `camp` does above, or convert with `world.origin()` in presentation code.

Sources: [examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d) (terrain, generated scenery, carving, voxels, a rope, the jeep and both cutscenes), [examples/star-hop](https://github.com/visoui/viso/tree/main/examples/star-hop) and [examples/game2d](https://github.com/visoui/viso/tree/main/examples/game2d) (tilemaps). The full list of calls is in the [Game API reference](/reference/game).
