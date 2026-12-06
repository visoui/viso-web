# Game API

This page lists every library, type and method a `.vs` game imports from the game runtime (`viso-game-view`): the scheduler hooks, the world, physics, the session, quick games, scenes and the kit. Import what a file uses by path:

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{CameraRig, Prefab, Sfx}
import viso::input::InputAction
import viso::math::Vec3F32
```

For how the pieces fit together, read the [Game guide](/guide/game) first. The [2D](/tutorials/game-2d) and [3D](/tutorials/game-3d) tutorials build whole games, and [Game](/ecosystem/game) covers the crates and physics engines.

## Reading this page

- **Signatures** are written as you call them. `Type::name(…)` is an associated function or constructor (`Bundle::player()`); a bare `name(…)` is a method on a value (`bundle.at(p)`); `name: Type` is a read-only property, written without parentheses (`frame.world`).
- **Generics.** `T`, `C` and `U` are component types, `E` an event type. Write `::<T>` when nothing else gives the type: `world.query::<Health>()`, `world.unset::<Health>(id)`.
- **Package types.** In a signature, `GameTag` is your package's `@derive(GameTag)` enum, or `viso::game::GameTag` when it declares none. `Action` is your action enum (`@derive(InputAction)`), or `viso::input::InputAction` without an `InputMap`. `AudioCommand` and `AudioEvent` are your `@derive(AudioCommand)` and `@derive(AudioEvent)` enums. `Key`, `PadButton` and `InputAxis` come from `viso::input`; `Vec2F32`, `Vec3F32`, `Vec4F32` and `QuatF32` from `viso::math`.
- **`Ticks`** is a compile-time `Duration` such as `250ms` or `2s`, rounded up to whole ticks of the `[simulation] tick_rate`.
- **Units.** Lengths are metres, speeds metres a second, angles degrees unless a row says otherwise. Colors passed as `Vec3F32` are linear RGB, each channel not negative.
- **Errors.** An argument outside the range a row gives, or an entity that is not alive where one must be, is a native error: the hook faults and its writes are undone.

## `viso::game`

The scheduler's hooks and their contexts, the world, input, timers and the derives.

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId, GameTag, Cooldown}
import viso::input::InputAction
import viso::math::Vec3F32

@derive(Component)
record Health { hp: I64 }

@derive(Component)
record Drift { v: Vec3F32 }

@derive(Event)
record Hit { target: EntityId; damage: I64 }

export system Arena implements Startup + FixedUpdate {
    state gun: Cooldown = Cooldown::new(250ms)

    action startup(cx: GameStart) {
        let foe = Bundle::character(Vec3F32::new(1.0f32, 1.8f32, 1.0f32)).tag(GameTag::enemy)
        cx.spawn(foe.with(Health { hp: 3 }).with(Drift { v: Vec3F32::new(0.0f32, 0.0f32, 1.0f32) }))
    }

    action fixed_update(frame: FixedFrame) {
        let world = frame.world
        // A pure update: run as a loop over the columns.
        world.query::<Drift>().update(|d| Drift { v: d.v * 0.99f32 })
        // A loop with side effects, in query order.
        if frame.input.held(InputAction::fire) && gun.ready(frame.tick()) {
            gun = gun.fire(frame.tick())
            for (id, health) in world.query::<Health>().tagged(GameTag::enemy) {
                if health.hp > 0 {
                    world.emit(Hit { target: id, damage: 1 })
                }
            }
        }
        for hit in world.events::<Hit>() {
            match world.get::<Health>(hit.target) {
                Some(h) => { world.set(hit.target, Health { hp: h.hp - hit.damage }) }
                None => {}
            }
        }
    }
}
```

### Hook traits

A `system` implements these with `implements A + B`; each hook is an `action` of that name taking the context shown.

| Trait | Hook | Domain | Runs |
| --- | --- | --- | --- |
| `Startup` | `startup(cx: GameStart)` | simulation | once before the first tick, and again on a world rebuild |
| `FixedUpdate` | `fixed_update(frame: FixedFrame)` | simulation | every tick |
| `PrePhysics` | `pre_physics(frame: FixedFrame)` | simulation | every tick, after `FixedUpdate`, before the physics step |
| `CollisionListener` | `collision(event: CollisionEvent)` | simulation | for each contact that began this tick, after the physics step |
| `PostPhysics` | `post_physics(frame: FixedFrame)` | simulation | every tick, after the collisions |
| `FrameUpdate` | `frame_update(frame: RenderFrame)` | presentation | every rendered frame, after the ticks it owed |
| `AudioProcess` | `audio_process(block: AudioBlock)` | realtime | every audio block, on the audio thread |
| `AudioCommands` | `audio_command(command: AudioCommand)` | realtime | for each command `send_audio` sent, before the next block |
| `AudioListener` | `audio_event(event: AudioEvent)` | presentation | for each event a block sent, in the next frame before `FrameUpdate` |

Simulation hooks can write the world and are replayed and rolled back; presentation hooks only read it and write `@local` state; realtime hooks may not allocate, lock or loop without a bound. `viso::game::quick` adds a [`QuickGame`](#viso-game-quick) trait.

### Where values come from

| Value | From |
| --- | --- |
| `GameStart`, `FixedFrame`, `RenderFrame`, `CollisionEvent`, `AudioBlock` | the hook's parameter |
| `GameWorld`, `Physics`, `Kit` | `cx.world`, `frame.world`, `event.world` (and `.physics`, `.kit`) |
| `InputSnapshot` | `frame.input`, `frame.input_of(player)` |
| `EntityId` | `cx.spawn(bundle)`, `world.spawn(bundle)`, `world.create()`, queries, `event.first` |
| `Query<T>` | `world.query::<T>()` |
| `Bundle`, `Shape`, `CameraRig`, … | their constructors, usually in a `const` |

The context handles are borrowed: use them inside the hook, never store them in `state`.

### Functions

| Signature | Description |
| --- | --- |
| `send_audio(command: AudioCommand) -> Bool` | Sends `command` to the audio thread's `AudioCommands` hooks; `false` when the queue (256) is full or no audio thread runs. It returns a value, so only presentation code (a `FrameUpdate`, an `AudioListener`, the UI) can call it: a simulation hook can't (`E9103`) |

### `GameStart`

The context of `Startup.startup`. What it spawns exists before the first tick.

| Signature | Description |
| --- | --- |
| `tick() -> I64` | The tick the start runs at |
| `world: GameWorld` | The world |
| `physics: Physics` | The physics engine's handle |
| `kit: Kit` | The kit |
| `spawn(bundle: Bundle) -> EntityId` | Spawns an entity; its id is valid at once |
| `spawn_scene(scene: Scene) -> I64` | Spawns a [scene](#viso-game-scene): its entities as entities, its static items into the static cells. Returns how many items it held |

### `FixedFrame`

The context of `FixedUpdate`, `PrePhysics` and `PostPhysics`.

| Signature | Description |
| --- | --- |
| `tick() -> I64` | The tick number |
| `dt() -> F64` | The fixed step, `1 / tick_rate` seconds |
| `time() -> F64` | `tick × dt` seconds. Game time, not the wall clock |
| `input: InputSnapshot` | Local player 0's input, frozen for this tick |
| `players() -> I64` | How many players the game has: 1 alone, up to 64 in a session |
| `input_of(player: I64) -> InputSnapshot` | Player `player`'s input, `0` to `players() - 1` |
| `world: GameWorld` | The world |
| `physics: Physics` | The physics engine's handle |
| `kit: Kit` | The kit |

### `RenderFrame`

The context of `FrameUpdate`. Its world is read-only.

| Signature | Description |
| --- | --- |
| `dt() -> F64` | The wall seconds this frame covers |
| `time() -> F64` | The game time this frame shows, in seconds |
| `alpha() -> F32` | How far past the last tick the frame is drawn, `0` to below `1` |
| `world: GameWorld` | The world, as last published |
| `physics: Physics` | The physics handle, for reads |
| `kit: Kit` | The kit; its presentation calls run at once |
| `position(id: EntityId) -> Vec3F32` | Where `id` is drawn this frame, interpolated by `alpha` |

### `CollisionEvent`

The context of `CollisionListener.collision`: one contact that began this tick.

| Signature | Description |
| --- | --- |
| `tick() -> I64` | The tick of the contact |
| `first: EntityId` | One entity of the pair |
| `second: EntityId` | The other |
| `other_of(id: EntityId) -> Option<EntityId>` | The other entity when `id` is one of the pair, else `None` |
| `world: GameWorld` | The world |
| `physics: Physics` | The physics handle |
| `kit: Kit` | The kit |

### `AudioBlock`

The context of `AudioProcess.audio_process`: one block of samples, read and written in place.

| Signature | Description |
| --- | --- |
| `channels() -> I64` | The channels; usable as a loop bound in realtime code |
| `frames() -> I64` | The frames of this block; usable as a loop bound |
| `sample_rate() -> F64` | Frames a second |
| `input(channel: I64, frame: I64) -> F32` | An input sample: what the microphone the app feeds in hears, else silence ([Game Audio](/guide/game-audio#microphone)) |
| `write(channel: I64, frame: I64, sample: F32)` | Writes an output sample. The output starts silent each block |
| `send(event: AudioEvent) -> Bool` | Queues `event` for the `AudioListener` hooks; `false` when the queue (256) is full |

### `GameWorld`

The world: entities, their components and events. Reads see what the last commit point left plus this phase's earlier writes. Writing a component an entity already has happens in place; `spawn`, `create`, `despawn`, `unset` and adding a component are structural and apply at the next commit point. Writes are actions, allowed in simulation hooks only.

| Signature | Description |
| --- | --- |
| `query::<T>() -> Query<T>` | A [query](#query) over the entities that have `T`: one component, or a tuple of up to 8 distinct ones |
| `set(id: EntityId, value: T)` | Sets `id`'s component `T`, replacing the one it has or adding it |
| `unset::<T>(id: EntityId)` | Removes `id`'s `T` |
| `get::<T>(id: EntityId) -> Option<T>` | `id`'s `T`; `None` when it has none or is not alive. `T` may come from the expected type: `let h: Option<Health> = world.get(id)` |
| `has::<T>(id: EntityId) -> Bool` | Whether `id` has a `T` |
| `each::<T>() -> List<(EntityId, T)>` | Every entity with a `T` and its value, each one copied out. Use a query in hot code |
| `emit(value: E)` | Sends event `value` |
| `events::<E>() -> List<E>` | The events of type `E` sent in the last tick; each reader sees each event once |
| `is_alive(id: EntityId) -> Bool` | Whether `id` is alive. Ids are never reused within a session |
| `position(id: EntityId) -> Vec3F32` | `id`'s committed position |
| `velocity(id: EntityId) -> Vec3F32` | `id`'s linear velocity; zero for a body that has none |
| `on_floor(id: EntityId) -> Bool` | Whether a character stands on something; `false` for any other entity |
| `has_tag(id: EntityId, tag: GameTag) -> Bool` | Whether `id` carries `tag` |
| `tagged(tag: GameTag) -> List<EntityId>` | The live entities carrying `tag`, in query order |
| `within(min: Vec3F32, max: Vec3F32) -> List<EntityId>` | The live entities placed inside the box `min..=max`, in query order |
| `entities() -> List<EntityId>` | Every live entity, in query order |
| `spawn(bundle: Bundle) -> EntityId` | Spawns an entity; the id is returned at once, its components exist from the commit |
| `create() -> EntityId` | A new entity with no components, to `set` them on |
| `promote_static(at: Vec3F32) -> Option<EntityId>` | Turns the first static box that holds `at` into a block entity of the same place, size and model; `None` when no box holds it |
| `despawn(id: EntityId)` | Removes `id` and all its components |
| `random() -> F64` | A seeded random number in `[0, 1)`. Its state is saved and rolled back with the world |
| `random_range(low: I64, high: I64) -> I64` | A seeded random integer in `[low, high)`, without bias. An empty range is an error |
| `origin() -> Vec3F32` | Where the world's `(0, 0)` stands in the coordinates it started in, after rebases |
| `shifted() -> Vec3F32` | How far this tick's start moved every position: zero except in a rebase tick. Add it to positions your state holds |
| `rebase(x: I64, z: I64)` | Moves the origin by `x` and `z` cells at the start of the next tick; everything moves the other way. Needs a [`[world] cell_size`](/reference/viso-toml#world) |
| `recentre(at: Vec3F32, within: I64) -> Bool` | Asks for the rebase that brings `at`'s cell to the origin when it is more than `within` cells away along `x` or `z`; whether it asked. Call it each tick with the player's place |
| `play(id: EntityId, clip: String, speed: F32, looped: Bool, root: Bool)` | Plays clip `clip` of `id`'s glTF model in the simulation, from its start at `speed`, looping when `looped`; with `root`, the clip's root motion moves `id`. The model needs a registered rig |
| `stop_clip(id: EntityId)` | Stops the clip `id` plays |
| `node_at(id: EntityId, node: String) -> Vec3F32` | Where node `node` of `id`'s model stands in the world in its current pose |

### `Query`

`Query<T>`, from `world.query::<T>()`. Filters return a narrower query. Iterate it with `for (id, t) in query { … }`: `t` reads straight from the columns, and a body made only of `let`, `if` and `world.set(id, …)` runs as an `update`.

| Signature | Description |
| --- | --- |
| `with::<C>() -> Query<T>` | Only entities that also have a `C` |
| `without::<C>() -> Query<T>` | Only entities without a `C` |
| `tagged(tag: GameTag) -> Query<T>` | Only entities carrying `tag`; chained, every tag given |
| `changed() -> Query<T>` | Only rows whose values changed since this system last ran |
| `within(min: Vec3F32, max: Vec3F32) -> Query<T>` | Only entities placed inside the box `min..=max` |
| `all_regions() -> Query<T>` | The rows of every region, not only the active ones |
| `count() -> I64` | How many rows match |
| `rows() -> List<(EntityId, T)>` | The matching rows, copied out |
| `update(f: Fn(T) -> U)` | Calls `f` on each row and writes back what it returns: one component of `T`, or a tuple of them. `f` must be pure (no world writes, state writes or events), and runs as a loop over the columns |

::: details Internal: `cursor` and `QueryCursor`
A `for` loop over a query compiles to these. They are listed for completeness; a game does not call them.

| Signature | Description |
| --- | --- |
| `cursor(codes: List<I64>) -> QueryCursor<T>` | A cursor over the query's rows |

`QueryCursor<T>`:

| Signature | Description |
| --- | --- |
| `next() -> T` | The next row |
| `set(world: GameWorld, id: EntityId, part: I64, value: T)` | Writes a component of the row |
| `put1(world: GameWorld, id: EntityId, part: I64, f0: T)` | Writes one field |
| `put2(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T)` | Writes two fields |
| `put3(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T)` | Writes three fields |
| `put4(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T)` | Writes four fields |
| `put5(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T)` | Writes five fields |
| `put6(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T, f5: T)` | Writes six fields |
| `put7(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T, f5: T, f6: T)` | Writes seven fields |
| `put8(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T, f5: T, f6: T, f7: T)` | Writes eight fields |
:::

### `EntityId`

A value naming an entity: a slot and a generation, compared with `==` and stored freely. It has no methods. A stale id never names a newer entity; check it with `world.is_alive(id)`.

### `Bundle`

A value describing what to spawn: a body, components, a place and a look. Build it in a `const` and pass it to `spawn`.

| Signature | Description |
| --- | --- |
| `Bundle::player() -> Bundle` | A player-sized character, 0.8 × 1.8 × 0.8 |
| `Bundle::empty() -> Bundle` | No body and no component. With `.at(…)` and `.sprite(…)`, a decoration nothing collides with |
| `Bundle::prefab(prefab: Prefab) -> Bundle` | A ready-made [`Prefab`](#prefab) |
| `Bundle::character(size: Vec3F32) -> Bundle` | A walking body of full size `size` |
| `Bundle::block(size: Vec3F32) -> Bundle` | A static box |
| `Bundle::sensor(size: Vec3F32) -> Bundle` | A trigger box: reports contacts, stops nothing |
| `Bundle::rigid(shape: Shape) -> Bundle` | A dynamic rigid body |
| `Bundle::kinematic(shape: Shape) -> Bundle` | A body the game moves; it pushes others |
| `Bundle::fixed(shape: Shape) -> Bundle` | A static body of any shape |
| `bullet() -> Bundle` | Continuous collision against moving bodies as well, for what flies fast |
| `one_way() -> Bundle` | Solid from above only: a platform to jump up through |
| `decor() -> Bundle` | Drawn only, as a static item: nothing collides with it, walks on it or paths round it |
| `Bundle::joint(kind: JointKind, a: EntityId, b: EntityId) -> Bundle` | A joint entity between `a` and `b`, anchored at `.at(…)` or midway between their centres |
| `Bundle::pin(kind: JointKind, a: EntityId) -> Bundle` | A joint between `a` and the world, anchored at `.at(…)` or `a`'s centre |
| `axis(axis: Vec3F32) -> Bundle` | The axis a hinge or wheel turns about, or a slider slides along; `y` by default |
| `limits(lower: F32, upper: F32) -> Bundle` | Joint limits: degrees for a hinge's angle and a ball's cone (`upper`), metres for a slider, a wheel's suspension and a distance |
| `motor(speed: F32, force: F32) -> Bundle` | Drives the joint at `speed` (degrees or metres a second) with at most `force` (newtons, or newton-metres turning); on when `force > 0` |
| `spring(hertz: F32, damping: F32) -> Bundle` | Springs the joint at `hertz`, damped by `damping` (1 is critical); on when `hertz > 0`. A weld becomes soft |
| `density(density: F32) -> Bundle` | The collider's density, kg/m³ |
| `friction(friction: F32) -> Bundle` | The collider's friction |
| `bounce(bounce: F32) -> Bundle` | The collider's bounce, 0 for none to 1 for all |
| `Bundle::of(value: T) -> Bundle` | A bundle of one component |
| `with(value: T) -> Bundle` | Adds component `value` |
| `turn(axis: Vec3F32, degrees: F32) -> Bundle` | Turns it `degrees` about `axis`, after the turns it had |
| `at(at: Vec3F32) -> Bundle` | Places its centre at `at` |
| `scale(scale: F32) -> Bundle` | Draws it, and its children, scaled about its centre; the collider keeps its size. At least 0.01 |
| `tag(tag: GameTag) -> Bundle` | Adds a tag |
| `model(model: Model) -> Bundle` | Draws it as a kit [`Model`](#model) |
| `asset(asset: ModelAsset) -> Bundle` | Draws it as a glTF model, `asset("….glb")`; its kit model shows until the asset is loaded |
| `sprite(sprite: Sprite) -> Bundle` | Draws it as a [`Sprite`](#sprite) in an orthographic view, and as nothing in a 3D scene unless it is given a model |
| `key(key: SceneKey) -> Bundle` | A stable key a world rebuild finds the entity by |

### `GameTag`

The default tags, used when a package derives none. Tags are bits: an entity carries any number of them.

| Variant | Meaning |
| --- | --- |
| `player` | The player |
| `enemy` | A foe |
| `ally` | A friend |
| `coin` | A coin |
| `pickup` | Something to pick up |
| `hazard` | Something that hurts |
| `goal` | A goal |
| `projectile` | A shot |
| `platform` | Something to stand on |
| `trigger` | A trigger zone |

### `InputSnapshot`

One player's input, frozen for a tick. A press shows as `pressed` in exactly one tick, however many ticks a frame runs.

| Signature | Description |
| --- | --- |
| `pressed(action: Action) -> Bool` | Whether `action` went down since the previous tick |
| `released(action: Action) -> Bool` | Whether `action` went up since the previous tick |
| `held(action: Action) -> Bool` | Whether `action` is down |
| `axis(axis: InputAxis) -> F32` | An axis: `move_x`, `move_z`, `look_x`, `look_y`, the triggers (`0..=1`), `steering`, `gas`, `brake`, `clutch`, `roll`, `pitch`, `yaw` and `throttle` |
| `move_axes() -> MoveAxes` | The move vector: keys plus stick past its dead zone, at most 1 long |

### `MoveAxes`

A move vector, from `input.move_axes()`.

| Signature | Description |
| --- | --- |
| `x: F32` | Right |
| `y: F32` | Forward |
| `length() -> F32` | Its length, `0` to `1` |
| `relative_to(yaw: F64) -> MoveAxes` | The vector turned to a camera at `yaw` degrees, a `CameraRig`'s yaw as it is: forward walks the way the camera looks |

### `Cooldown`

A value: ready until fired, then not ready again for its period. Keep it in `state`.

| Signature | Description |
| --- | --- |
| `Cooldown::new(period: Ticks) -> Cooldown` | A ready cooldown of `period` |
| `ready(tick: I64) -> Bool` | Whether it is ready at `tick` |
| `fire(tick: I64) -> Cooldown` | Fired at `tick`: ready again `period` later |
| `remaining(tick: I64) -> I64` | Ticks until it is ready, 0 when it is |

### `TickTimer`

A value: due every period, locked to tick 0.

| Signature | Description |
| --- | --- |
| `TickTimer::every(period: Ticks) -> TickTimer` | Due every `period`, first at tick `period` |
| `due(tick: I64) -> Bool` | Whether it is due at `tick` |
| `rearm(tick: I64) -> TickTimer` | Due next at the first multiple of its period after `tick`, so a late check neither drifts nor fires twice; unchanged when not yet due |
| `remaining(tick: I64) -> I64` | Ticks until it is due, 0 when it is |

### Derives

| Derive | On | Makes it |
| --- | --- | --- |
| `@derive(Component)` | a record | a component type. Fields are `Bool`, `I32`, `I64`, `U32`, `U64`, `F32`, `F64`, `EntityId`, `Vec2F32`, `Vec3F32`, `Vec4F32`, `QuatF32`, an enum without payloads, `ModelAsset` or `SoundAsset`. A record with no fields is a category that `with`/`without` filter by |
| `@derive(Event)` | a record | an event type, sent with `world.emit` and read with `world.events::<E>()`. Same field types |
| `@derive(GameTag)` | an enum without payloads | the package's tags, in place of `viso::game::GameTag`. One per package, at most 64 variants |
| `@derive(AudioCommand)` | an enum | the messages `send_audio` sends to the audio thread. One per package; payloads are numbers, `Bool`, `Char`, enums without payloads and records or tuples of them, at most 16 tokens flattened |
| `@derive(AudioEvent)` | an enum without payloads | the messages `block.send` sends back. One per package |

### `GameViewport`

The widget that draws the game's world. It fills its box, and a press on it gives the game the keyboard.

| Property | Type | Description |
| --- | --- | --- |
| `camera` | `Option<CameraRig>` | A rig of the viewport's own; `None` (the default) shows the camera `kit.camera` set |
| `light_pass` | `Shader` | A shader the picture goes through before the glow. See [Shaders](/guide/shaders) |
| `display_pass` | `Shader` | A shader the picture goes through as it is shown |

## `viso::game::physics`

The physics engine's surface: the same calls drive `arcade`, `rigid` and `planar`. Writes go in place and add up in system order; reads see the bodies as the last commit left them.

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::physics::{Shape, JointKind}
import viso::math::Vec3F32

export system Gate implements Startup + FixedUpdate {
    state door: Option<EntityId> = None

    action startup(cx: GameStart) {
        let post = cx.spawn(Bundle::fixed(Shape::cuboid(Vec3F32::new(0.2f32, 2.0f32, 0.2f32))))
        let leaf = cx.spawn(Bundle::rigid(Shape::cuboid(Vec3F32::new(1.0f32, 2.0f32, 0.1f32))).at(Vec3F32::new(0.6f32, 1.0f32, 0.0f32)).density(400.0f32))
        cx.spawn(Bundle::joint(JointKind::hinge, post, leaf).limits(-90.0f32, 90.0f32).spring(1.0f32, 0.5f32))
        door = Some(leaf)
    }

    action fixed_update(frame: FixedFrame) {
        match door {
            Some(id) => {
                let at = frame.physics.position(id)
                match frame.physics.raycast(at, at - Vec3F32::new(0.0f32, 3.0f32, 0.0f32)) {
                    Some(hit) => { frame.kit.debug_line(at, hit.point) }
                    None => {}
                }
            }
            None => {}
        }
    }
}
```

### `Physics`

From `cx.physics`, `frame.physics` or `event.physics`.

| Signature | Description |
| --- | --- |
| `walk(id: EntityId, x: F32, z: F32)` | Adds `(x, z)` to a character's walking velocity this tick, m/s; other bodies don't walk |
| `jump(id: EntityId, speed: F32)` | Adds `speed` to a character's jump this tick, m/s upward |
| `teleport(id: EntityId, at: Vec3F32)` | Puts `id` at `at`, at rest; the frame doesn't interpolate across the jump |
| `impulse(id: EntityId, v: Vec3F32)` | Pushes `id`: a dynamic body's velocity changes by `v` over its mass, any other's by `v` |
| `twist(id: EntityId, v: Vec3F32)` | Adds `v` to `id`'s angular velocity, radians a second |
| `position(id: EntityId) -> Vec3F32` | `id`'s position |
| `rotation(id: EntityId) -> QuatF32` | `id`'s rotation |
| `velocity(id: EntityId) -> Vec3F32` | `id`'s linear velocity, m/s |
| `spin(id: EntityId) -> Vec3F32` | `id`'s angular velocity, radians a second |
| `on_floor(id: EntityId) -> Bool` | Whether a character stands on something |
| `raycast(from: Vec3F32, to: Vec3F32) -> Option<PhysicsHit>` | The nearest hit on the segment from `from` to `to`; `None` when nothing is hit or the points are the same |
| `shapecast(half: Vec3F32, from: Vec3F32, to: Vec3F32) -> Option<PhysicsHit>` | The nearest hit of a box of half extents `half` swept from `from` to `to` |
| `overlap(half: Vec3F32, at: Vec3F32) -> List<EntityId>` | The entities whose bodies overlap the box of half extents `half` centred at `at` |

### `PhysicsHit`

A record a cast returns.

| Field | Type | Description |
| --- | --- | --- |
| `entity` | `Option<EntityId>` | The body hit; `None` for static geometry |
| `point` | `Vec3F32` | The point hit, on the surface |
| `normal` | `Vec3F32` | The normal of the face hit, pointing out of it |
| `distance` | `F32` | How far along the ray or cast the hit lies |

### `Shape`

A record naming a body's collision shape, for `Bundle::rigid`, `kinematic` and `fixed`.

| Signature | Description |
| --- | --- |
| `Shape::hull(model: ModelAsset) -> Shape` | The convex hull of the model's geometry |
| `Shape::mesh(model: ModelAsset) -> Shape` | The model's triangles, for a static or kinematic body; a moving one collides their hull |
| `Shape::height_field(model: ModelAsset) -> Shape` | The model's height field, for a static body |
| `Shape::field(model: ModelAsset) -> Shape` | The model's distance field: its surface for a static or kinematic body, its hull for a moving one |
| `Shape::cuboid(size: Vec3F32) -> Shape` | A box of full size `size` |
| `Shape::ball(radius: F32) -> Shape` | A ball |
| `Shape::capsule(radius: F32, height: F32) -> Shape` | An upright capsule of full `height`, caps included, at least its width |

The four model shapes use geometry the host registers for the asset from Rust; until then they collide as a unit box. `arcade` collides every shape as its bounding box.

| Field | Type | Description |
| --- | --- | --- |
| `kind` | `I64` | Which shape: 0 box, 1 ball, 2 capsule, 3 hull, 4 mesh, 5 height field, 6 distance field |
| `half` | `Vec3F32` | Its bounding half extents |
| `asset` | `I64` | The geometry's asset, 0 for none |

### `JointKind`

| Variant | Meaning |
| --- | --- |
| `hinge` | Turns about its axis |
| `ball` | Turns every way about its anchor |
| `distance` | Keeps the bodies' distance |
| `weld` | Holds them together |
| `slider` | Slides along its axis |
| `wheel` | Spins about its axis on a sprung axle |
| `motor` | Drives them toward each other's pose |

## `viso::game::session`

What a view reads of the game its root runs, as `game`. No import is needed; see [HUD and screens](/guide/game#hud-and-screens).

| Read | Type | Description |
| --- | --- | --- |
| `game.is_paused()` | `Bool` | Whether the game is paused |
| `game.tick()` | `I64` | The game's tick |

Your systems' `@query` functions are read the same way: `game.score()`.

### Functions

| Signature | Description |
| --- | --- |
| `pause()` | Pauses the game at its next frame. `FrameUpdate` keeps running |
| `resume()` | Runs it again |

## `viso::game::quick`

A whole game as one system with two hooks. It steps the same clock, reads the same input and snapshots the same way as `Startup` + `FixedUpdate`, so it splits into full systems without changing what it computes.

```vs
import viso::game::quick::{QuickGame, QuickStart, QuickFrame}
import viso::game::{Bundle, EntityId}
import viso::input::{InputAction, InputAxis}

export system TinyGame implements QuickGame {
    state player: Option<EntityId> = None

    action start(cx: QuickStart) {
        player = Some(cx.spawn(Bundle::player()))
    }

    action fixed(frame: QuickFrame) {
        match player {
            Some(id) => {
                frame.physics.walk(id, frame.input.axis(InputAxis::move_x) * 6.0f32, 0.0f32)
                if frame.input.pressed(InputAction::jump) && frame.physics.on_floor(id) {
                    frame.physics.jump(id, 10.0f32)
                }
            }
            None => {}
        }
    }
}
```

| Trait | Hook | Runs as |
| --- | --- | --- |
| `QuickGame` | `start(cx: QuickStart)` | a `Startup` hook |
| | `fixed(frame: QuickFrame)` | a `FixedUpdate` hook |

### `QuickStart`

| Signature | Description |
| --- | --- |
| `tick() -> I64` | The tick the start runs at |
| `world: GameWorld` | The world |
| `physics: Physics` | The physics handle |
| `kit: Kit` | The kit |
| `spawn(bundle: Bundle) -> EntityId` | Spawns an entity; it exists before the first tick |

### `QuickFrame`

| Signature | Description |
| --- | --- |
| `tick() -> I64` | The tick number |
| `dt() -> F64` | The fixed step, in seconds |
| `time() -> F64` | `tick × dt` seconds |
| `input: InputSnapshot` | Player 0's input for this tick |
| `players() -> I64` | How many players the game has |
| `input_of(player: I64) -> InputSnapshot` | Player `player`'s input |
| `world: GameWorld` | The world |
| `physics: Physics` | The physics handle |
| `kit: Kit` | The kit |

## `viso::game::scene`

A level's content as a `.vs` constant. A scene lists what to spawn, in order; `cx.spawn_scene(SCENE)` spawns its entities as entities and puts its static items into the static cells they stand in, where they cost nothing per tick. Builders are `@const`; adding to a scene makes a new one. See [Building a world](/guide/game-world).

```vs
import viso::game::{Startup, GameStart, Bundle}
import viso::game::scene::{Scene, SceneKey}
import viso::game::kit::{Prefab, Terrain}
import viso::math::Vec3F32

const LAND: Terrain = Terrain::hills(128.0, 6.0).seed(7)

const VILLAGE: Scene = Scene::new()
    .terrain(LAND)
    .entity(Bundle::player().at(Vec3F32::new(0.0f32, 2.0f32, 0.0f32)), SceneKey::new("hero"))
    .prefab(Prefab::villager, Vec3F32::new(4.0f32, 1.0f32, 2.0f32))
    .static_mesh(Prefab::wall, Vec3F32::new(0.0f32, 1.5f32, -8.0f32))
    .scatter(Prefab::tree, Vec3F32::new(0.0f32, 0.0f32, 0.0f32), Vec3F32::new(100.0f32, 0.0f32, 100.0f32), 300, 1, 80.0f32)
    .building(Vec3F32::new(20.0f32, 0.0f32, 10.0f32), Vec3F32::new(11.0f32, 3.0f32, 12.0f32), 2, 3, 5)

export system Land implements Startup {
    action startup(cx: GameStart) {
        cx.spawn_scene(VILLAGE)
    }
}
```

### `Scene`

| Signature | Description |
| --- | --- |
| `Scene::new() -> Scene` | An empty scene |
| `entity(bundle: Bundle, key: SceneKey) -> Scene` | An entity under a stable key; a world rebuild gives the new entity of that key the running one's place and motion. A key used twice is an error |
| `prefab(prefab: Prefab, at: Vec3F32) -> Scene` | A kit prefab, as an entity |
| `static_mesh(prefab: Prefab, at: Vec3F32) -> Scene` | A static prefab (`wall`, `platform`, `tree`, `rock` or `barrel`) as static geometry, no entity |
| `static_box(at: Vec3F32, size: Vec3F32) -> Scene` | A static box |
| `static_model(model: ModelAsset, at: Vec3F32, size: Vec3F32) -> Scene` | A static box of `size` drawn as a glTF model |
| `scatter(prefab: Prefab, centre: Vec3F32, area: Vec3F32, count: I64, seed: I64, reach: F32) -> Scene` | `count` (0 to 65536) copies of a static prefab strewn over `area` (`x` wide, `z` deep) about `centre`, standing on the terrain, turned and scaled 0.8–1.2 by `seed`. Drawn only, within `reach` metres of the camera |
| `terrain(terrain: Terrain) -> Scene` | A [`Terrain`](#terrain)'s smooth surface, as height tiles |
| `sculpt(at: Vec3F32, radius: F32, height: F32) -> Scene` | Raises the scene's terrain within `radius` of `at` (its `x` and `z`) by up to `height`, or lowers it when negative |
| `tree(at: Vec3F32, height: F32, seed: I64) -> Scene` | A generated tree, `height` in `(0, 40]`; only the trunk collides |
| `interior(at: Vec3F32, size: Vec3F32, rooms: I64, seed: I64) -> Scene` | A floor, outer walls and up to `rooms` (1–64) rooms with doors, every room reachable. At least 3 m across and 2 m tall |
| `building(at: Vec3F32, size: Vec3F32, storeys: I64, rooms: I64, seed: I64) -> Scene` | A building of 1–8 storeys, each `size.y` tall (at least 2.4 m) with up to `rooms` (1–64) rooms, a stairwell and a pitched roof |
| `roads(points: List<Vec3F32>, width: F32, seed: I64) -> Scene` | Roads `width` (1–20 m) wide joining 2 to 256 points by the shortest network |
| `river(terrain: Terrain, from: Vec3F32, to: Vec3F32, width: F32, depth: F32, seed: I64) -> Scene` | A river carved across `terrain`, meandering by `seed`, 1–50 m wide and 0.2–20 m deep. Its water is decor: what it does to a swimmer is the game's |
| `tiles(sheet: Sprite, corner: Vec3F32, size: F32, rows: List<String>, solid: String, one_way: String) -> Scene` | A tilemap standing in the `x`–`y` plane, top left at `corner`, tiles `size` metres across. Each character is a cell: `0`–`9`, `a`–`z`, `A`–`Z` are cells 0–61, `.` or a space is none. Runs of `solid` characters become boxes, runs of `one_way` ones one-way boxes |
| `ground_tiles(sheet: Sprite, corner: Vec3F32, size: F32, rows: List<String>, solid: String) -> Scene` | A tilemap lying in the `x`–`z` plane |
| `include(other: Scene) -> Scene` | Adds `other`'s items |

### `SceneKey`

A value: the stable key of a scene object, a 64-bit hash of its name, the same on every platform and build.

| Signature | Description |
| --- | --- |
| `SceneKey::new(name: String) -> SceneKey` | The key named `name` |

## `viso::game::kit`

The kit: terrain, models, behaviors, camera, effects, sound and more, from `cx.kit`, `frame.kit` or `event.kit`.

```vs
import viso::game::{Startup, GameStart, FrameUpdate, RenderFrame, Bundle, EntityId}
import viso::game::kit::{AnimGraph, Sequence, Prefab, Sfx}
import viso::math::Vec3F32

const HERO_MOVES: AnimGraph = AnimGraph::new()
    .blend("move", "speed").point(0.0, "Idle").point(2.0, "Walk").point(6.0, "Run")
    .once("jump", "Jump")
    .above("move", "jump", "rise", 1.0, 0.1)
    .ended("jump", "move", 0.2)

const INTRO: Sequence = Sequence::new()
    .shot(0.0, Vec3F32::new(0.0f32, 6.0f32, 14.0f32), Vec3F32::new(0.0f32, 1.0f32, 0.0f32))
    .shot_on(3.0, "hero", Vec3F32::new(0.0f32, 2.0f32, 5.0f32), Vec3F32::new(0.0f32, 1.0f32, 0.0f32))
    .bars(0.0, 0.5, 0.12)
    .say(0.5, 2.0, "Dawn on the island")
    .sound(3.0, Sfx::calm)
    .bars(4.0, 0.5, 0.0)

export system Show implements Startup + FrameUpdate {
    state hero: Option<EntityId> = None

    action startup(cx: GameStart) {
        let id = cx.spawn(Bundle::prefab(Prefab::hero))
        hero = Some(id)
        cx.kit.animate(id, HERO_MOVES)
        cx.kit.cast("hero", id)
        cx.kit.sequence(INTRO)
    }

    action frame_update(frame: RenderFrame) {
        match hero {
            Some(id) => { frame.kit.bar(id, 2.2, 0.75, Vec3F32::new(0.2f32, 0.9f32, 0.3f32)) }
            None => {}
        }
    }
}
```

### `Kit`

Each kit method belongs to one layer:

- **Simulation**: `terrain`, `sprite`, `sprite_frame`, `rope`, `carve`, `voxels`, `voxel`, `ragdoll`, `unragdoll`, `vehicle`, `facing` and the behaviors `wander`, `chase`, `patrol`, `idle`, `go_to`, `arrived`, `path`, `drive`. They write ordinary world commands, are saved, rolled back and replayed, and reproduce on every target.
- **Presentation**: every other method. It never feeds back into the simulation and returns nothing. Called from a simulation hook it is a command delivered after its tick (and dropped if the hook faults, never repeated on a replay); from a `FrameUpdate` it runs at once. Most settings are held until set again.

#### World and bodies

Simulation.

| Signature | Description |
| --- | --- |
| `terrain(terrain: Terrain) -> I64` | Lays a [`Terrain`](#terrain) as static blocks: the ground (top at `y = 0`) and terraced hills. Returns how many blocks. A terrain with a fixed `sun` is an error here; give it to `Scene.terrain` |
| `sprite(id: EntityId, sprite: Sprite)` | Replaces `id`'s sprite |
| `sprite_frame(id: EntityId, cell: I64, flip: Bool)` | Holds `id`'s sprite on sheet cell `cell`, mirrored when `flip`; skipped when the cell is off the sheet or `id` has no sprite |
| `rope(a: EntityId, b: EntityId, links: I64, radius: F64, color: Vec3F32) -> List<EntityId>` | A rope from `a` to `b`: `links` (1–64) capsules of `radius` (at most 1 m) joined by ball joints, drawn as one smooth tube. Returns the links, `a`'s end first |
| `carve(target: EntityId, op: CarveOp, shape: Model, at: Vec3F32, size: Vec3F32) -> EntityId` | Cuts `target`'s drawn model with a `shape` (`cube`, `sphere`, `capsule`, `cylinder`, `cone` or `wedge`) of full `size` centred `at`. Its collider is unchanged. Returns the carve's entity, not alive when `target` is gone |
| `voxels(cell: F64, ground: F64) -> EntityId` | Makes the world's terrain an editable voxel field of `cell`-metre cells (0.05–16), solid below height `ground`. Returns the entity holding it |
| `voxel(op: VoxelOp, shape: VoxelShape, at: Vec3F32, size: Vec3F32, material: I64) -> EntityId` | Edits the voxel terrain: [`VoxelOp`](#voxelop) over a [`VoxelShape`](#voxelshape) of `size` centred `at`, in `material` (0–255: mud, grass, stone, sand, snow, clay, wood, grey, then white). Returns the edit's entity |
| `ragdoll(id: EntityId, push: Vec3F32) -> List<EntityId>` | Turns a skinned glTF entity into a ragdoll of up to 24 rigid bodies, moving as it did plus `push` (m/s). Returns the bodies, root first. On a ragdoll, only pushes |
| `unragdoll(id: EntityId, seconds: F64)` | Stands a ragdoll up where its root lies, at rest, blending back to its animation over `seconds` |
| `vehicle(id: EntityId, wheels: Wheels)` | Hangs a dynamic body on four ray-cast [`Wheels`](#wheels), driven by the rigid engine. Calling it again changes the wheels |
| `facing(id: EntityId) -> Vec3F32` | The way `id` faces, `(x, 0, z)` |

#### Behaviors

Simulation. A behavior steers a character's walk every tick until another replaces it; `despawn` ends it. See [Characters](/guide/game-characters).

| Signature | Description |
| --- | --- |
| `wander(id: EntityId, range: F64, speed: F64, pause: Ticks)` | Wanders about where `id` stands as the hook commits: walks to a random point within `range` at `speed`, waits `pause`, picks another |
| `chase(id: EntityId, tag: GameTag, range: F64, speed: F64)` | Chases the nearest entity carrying `tag` within `range` |
| `patrol(id: EntityId, route: List<Vec3F32>, speed: F64)` | Walks the waypoints in a loop, at most 256 |
| `idle(id: EntityId)` | Stops any behavior, driving or path |
| `go_to(id: EntityId, goal: Vec3F32, speed: F64)` | Walks a path found on the navigation grid to `goal` |
| `arrived(id: EntityId) -> Bool` | Whether `id` walks no path: it arrived, got as near as it could, or was never sent |
| `path(from: Vec3F32, to: Vec3F32) -> List<Vec3F32>` | The path a character at `from` would walk to `to`, its waypoints after `from`; empty when no surface is near either end |
| `drive(id: EntityId, throttle: F64, steer: F64)` | Drives `id` like a car heading the way it faces: this tick's throttle and steer, summed and held to `-1..=1`. On a body with `vehicle` wheels, drives them |

#### Camera

Presentation.

| Signature | Description |
| --- | --- |
| `camera(rig: CameraRig)` | Follows the [`CameraRig`](#camerarig) from now on, easing over from where the camera is |
| `shake(strength: F64, seconds: F64)` | Shakes the camera by up to `strength` metres (0–4) for `seconds` (0–5), fading out; a stronger shake replaces a weaker one |

#### Input rebinding

Presentation. Changes apply at the frame's end and are saved across launches; tapes and replays are unaffected because they record actions.

| Signature | Description |
| --- | --- |
| `rebind(action: Action, key: Key)` | Binds `key` to `action`, taking it from any other action |
| `rebind_pad(action: Action, button: PadButton)` | Binds a gamepad button to `action` |
| `reset_bindings()` | Back to the package's `InputMap` |

#### Particles and effects

Presentation.

| Signature | Description |
| --- | --- |
| `burst(kind: Particle, at: Vec3F32, count: I64)` | A burst of `count` particles (up to 256) at `at` |
| `emit(id: EntityId, kind: Particle)` | Emits particles from `id` while it lives; up to 64 emitters, the oldest stopping past them |
| `stop_emit(id: EntityId)` | Stops `id`'s emitters; their particles live out their lives |
| `effect(id: EntityId, effect: Effect)` | A GPU effect `id` gives off where it is drawn, replacing its effect; up to 256 |
| `stop_effect(id: EntityId)` | Stops `id`'s effect |

#### Scenery and light

Presentation. See [3D effects](/guide/game-3d).

| Signature | Description |
| --- | --- |
| `water(level: F64, swell: F64)` | Open water at height `level`, from glassy (`swell` 0) to an open sea (1) |
| `clear_water()` | No water |
| `grass(layer: I64, density: F64, height: F64)` | Grass on the terrain's splat layer `layer` (0–3): up to `density` blades a square metre (at most 400), each `height` tall (at most 4 m) |
| `clear_grass()` | No grass |
| `trample(id: EntityId)` | `id` parts the grass where it stands; up to 8 entities, the oldest dropping |
| `untrample(id: EntityId)` | `id` no longer parts the grass |
| `mist(at: Vec3F32, half: Vec3F32, density: F64, color: Vec3F32)` | A box of mist centred `at`, of half extents `half`, at `density` per metre; up to 8, the oldest going |
| `clear_mist()` | No mist |
| `sky(sun: Vec3F32, stars: F64)` | A physical sky with the sun toward `sun`, and `stars` (0–1) once it sets. It lights the world |
| `clear_sky()` | The viewport's own sky |
| `atmosphere(air: Atmosphere)` | How the air looks: fog and sky. See [`Atmosphere`](#atmosphere) |
| `clear_atmosphere()` | The viewport's own air |
| `precipitation(p: Precipitation)` | Rain and snow round the camera. See [`Precipitation`](#precipitation) |
| `wind(wind: Vec3F32)` | The wind, m/s, at most 100. It blows precipitation and cloth |
| `reflections(strength: F64)` | Screen-space reflections on smooth surfaces, 0 (none) to 1 |
| `bounce(strength: F64)` | Light bounced off what it lands on, 0 to 1 |
| `shafts(strength: F64)` | Light seen through the air (sun shafts, lit mist), 0 to 1 |
| `auto_exposure(on: Bool)` | Whether exposure follows the picture's brightness, as an eye's does |
| `light(id: EntityId, color: Vec3F32, intensity: F64, range: F64)` | A point light following `id`, reaching `range` metres, replacing its light; it goes with the entity. Up to 256 lights; the 16 brightest in view are drawn |
| `cone(id: EntityId, direction: Vec3F32, inner_deg: F64, outer_deg: F64)` | Makes `id`'s light a spot along `direction`; half angles, the outer at most 89°, the inner at most the outer |
| `light_at(at: Vec3F32, color: Vec3F32, intensity: F64, range: F64)` | A point light fixed at `at` |
| `unlight(id: EntityId)` | Puts out `id`'s light |
| `clear_lights()` | Puts out every light |
| `casting(id: EntityId, on: Bool)` | Whether `id`'s point light casts shadows. A spot always does |
| `ambient(color: Vec3F32)` | A flat view's light where no light reaches; white or brighter is full light (no light map) |
| `finish(id: EntityId, finish: Finish)` | What `id`'s surface is made of. See [`Finish`](#finish) |

#### Bars and labels

Presentation. Each follows its entity, facing the camera, and goes with it. Up to 256 of each.

| Signature | Description |
| --- | --- |
| `bar(id: EntityId, height: F64, fraction: F64, color: Vec3F32)` | A bar `height` metres above `id` (health, progress), `fraction` (0–1) filled in `color`, replacing its bar; walls hide it |
| `unbar(id: EntityId)` | Takes `id`'s bar away |
| `label(id: EntityId, text: String, height: F64, size: F64, color: Vec3F32)` | `text` `height` metres above `id`, `size` dp tall, replacing its label |
| `unlabel(id: EntityId)` | Takes `id`'s label away |

#### Animation and attachments

Presentation. Animation runs in the view; aims need the entity animated first. See [Characters](/guide/game-characters).

| Signature | Description |
| --- | --- |
| `animate(id: EntityId, graph: AnimGraph)` | Animates `id`'s model by an [`AnimGraph`](#animgraph); its parameters are kept when the graph is the same. Up to 4096 entities |
| `anim_param(id: EntityId, name: String, value: F64)` | Sets parameter `name` of `id`'s graph. An error when `id` is not animated or the graph has no such parameter |
| `unanimate(id: EntityId)` | Stops animating `id`: it is drawn at rest |
| `look_at(id: EntityId, node: String, at: Vec3F32)` | Turns node `node` (a head, an eye, a turret) to face `at` |
| `look_along(id: EntityId, node: String, above: I64, at: Vec3F32)` | As `look_at`, the turn shared with the `above` (0–8) nodes above it, such as a spine |
| `reach(id: EntityId, node: String, at: Vec3F32)` | Bends `node`'s two parents so it reaches `at` (an arm, a leg) |
| `reach_toward(id: EntityId, node: String, at: Vec3F32, pole: Vec3F32)` | As `reach`, its middle joint bent toward `pole` |
| `aim_weight(id: EntityId, node: String, weight: F32)` | How far the aim of `node` bends it, 0 to 1 |
| `unaim(id: EntityId)` | Lets every aim of `id` go. Up to 8 aims an entity |
| `attach(id: EntityId, to: EntityId, socket: String)` | Draws `id` at node `socket` of `to`'s model: a sword in a hand. Not to itself |
| `detach(id: EntityId)` | Draws `id` where it is again |

#### The picture

Presentation. How the frame is post-processed and graded. Colors are linear RGB; each setting is held until set again.

| Signature | Description |
| --- | --- |
| `post(level: String)` | What the picture goes through: `"auto"` (the target's own), `"off"`, `"smooth"` (edges smoothed), `"glow"` (glow and smoothing) or `"temporal"` (glow, edges smoothed over frames) |
| `look(name: String)` | A preset grade: `"none"`, `"film"`, `"noir"` or `"ink"`. It replaces every setting below |
| `tone_curve(name: String)` | The tone curve: `"neutral"`, `"aces"`, `"agx"`, `"filmic"`, `"reinhard"` or `"linear"` |
| `grade(exposure: F32, contrast: F32, saturation: F32)` | Exposure in stops added before the curve; contrast and saturation, 1 for none |
| `white_balance(temperature: F32, tint: F32)` | Warmer above 0, more magenta above 0; each `-1..=1` |
| `vignette(strength: F32)` | How much the corners darken, 0 to 1 |
| `film_grain(strength: F32)` | Film grain, 0 for none |
| `aberration(amount: F32)` | How far red and blue spread apart toward the edges |
| `fade(color: Vec3F32, amount: F32)` | Fades the picture toward `color`, 0 to 1 |
| `zoom(zoom: F32)` | Zooms about the centre, 1 for none |
| `focus(distance: F32, range: F32, blur: F32)` | Depth of field: the distance in focus, how far either side stays sharp, and the most blur as a share of the height (0 for none) |
| `outlines(width: F32, color: Vec3F32, creases: Bool)` | Outlines `width` points wide (0 for none) along silhouettes, and creases too when `creases` |
| `motion_blur(shutter: F32)` | How much of a frame's motion a streak spans, 0 to 1 |
| `glow_tint(color: Vec3F32)` | The color the glow is added in; white for none |
| `lut(table: LookAsset, amount: F32)` | Grades the picture last through a color table, `asset("….cube")`, by `amount` (0–1) |
| `letterbox(height: F32)` | Black bars at the top and bottom, each a share of the height, 0 to 0.5 |

#### Soft bodies and debris

Presentation: the simulation never reads them.

| Signature | Description |
| --- | --- |
| `debris(at: Vec3F32, count: I64, size: F64, speed: F64, color: Vec3F32)` | Flings `count` (1–256) chunks about `size` across at up to `speed` m/s; they tumble, bounce on the ground and shrink away. Up to 1024 chunks at once |
| `jelly(id: EntityId, radius: F64, color: Vec3F32)` | A wobbling soft ball of `radius` (at most 4 m) on `id`, replacing its soft prop |
| `cloth(id: EntityId, width: F64, height: F64, color: Vec3F32)` | A cloth up to 4 × 6 m hung from `id`, its top edge pinned, blown by the wind, replacing its soft prop |
| `drop_soft(id: EntityId)` | Takes `id`'s soft prop away. Up to 16 at once |

#### Cutscenes

Presentation. A [`Sequence`](#sequence) runs on its own clock with the frames.

| Signature | Description |
| --- | --- |
| `sequence(sequence: Sequence)` | Plays `sequence` from its start, in place of any playing |
| `cast(role: String, id: EntityId)` | Casts `id` in `role` for the sequences played from now on |
| `seek_sequence(seconds: F32)` | Moves the playing sequence to `seconds` in; sounds, shakes and captions on the way are passed by |
| `skip_sequence()` | Ends the playing sequence as it would end |

#### Sound and music

Presentation. Sound assets are WAV, MP3, FLAC or Ogg files named with `asset("…")`. Sounds play on buses: `master`, `sfx` (anything not routed elsewhere), `music`, and any a game names, up to 16. See [Game audio](/guide/game-audio).

| Signature | Description |
| --- | --- |
| `sound(sfx: Sfx)` | A synthesized [`Sfx`](#sfx) |
| `sound_at(sfx: Sfx, at: Vec3F32)` | An `Sfx` placed at `at`: panned, quieted and muffled by where it is from the camera |
| `sound_on(id: EntityId, sfx: Sfx)` | An `Sfx` following `id` |
| `play(sound: SoundAsset)` | Plays a clip once, on the bus it is routed to |
| `play_at(sound: SoundAsset, at: Vec3F32)` | Plays a clip placed at `at` |
| `play_on(id: EntityId, sound: SoundAsset)` | Plays a clip following `id` until it ends |
| `loop_on(id: EntityId, sound: SoundAsset)` | Loops a clip following `id` until `silence` or the entity goes. Up to 64 sounds follow entities |
| `silence(id: EntityId)` | Stops the sounds following `id` |
| `music(sound: SoundAsset)` | Loops a clip on the `music` bus, crossfading from the music playing over 1 s |
| `stop_music()` | Fades the music out over 1 s |
| `volume(bus: String, gain: F64)` | A bus's volume, 0 to 1, saved across launches. Naming a new bus creates it |
| `route(sound: SoundAsset, bus: String)` | Plays every later play of the clip on `bus` |
| `reverb(wet: F64, seconds: F64)` | The room: the reverb's return level (0–1, 0 for none) and how long it takes to die away |
| `voices(count: I64)` | How many voices sound at once, 1 to 256 (32 by default); a new sound past them replaces the quietest |
| `beep(wave: Wave, from_hz: F64, to_hz: F64, seconds: F64)` | A synthesized tone gliding from `from_hz` to `to_hz` over `seconds` |
| `sound_occlusion(occlusion: String)` | What muffles a sound between it and the camera: `"solids"` (static geometry and bodies, not characters; the default), `"off"`, `"statics"` or `"all"` |

#### Haptics

Presentation. They play on the local player's devices while the game's window has input focus; a device that can't does nothing. Within a frame, a later call replaces an earlier one.

| Signature | Description |
| --- | --- |
| `rumble(strong: F64, weak: F64, seconds: F64)` | Gamepad rumble: the strong (low) and weak (high) motors, each 0 to 1, for `seconds`; zero stops it |
| `force_push(level: F64, seconds: F64)` | A wheel or stick's force feedback: a constant force from `-1` (full left) to `1` (full right) |
| `force_spring(centre: F64, stiffness: F64)` | A centring spring toward `centre` (`-1..=1`), `stiffness` 0 to 1 |
| `force_damper(strength: F64)` | Resistance in proportion to turning speed, 0 to 1 |
| `force_stop()` | Stops every force |
| `haptic(spot: HapticSpot, intensity: F64, sharpness: F64, seconds: F64)` | A fine haptic at a [`HapticSpot`](#hapticspot): `intensity` and `sharpness` (0 a dull rumble, 1 a crisp tap) each 0 to 1, for `seconds` (0 for one tap). Where the device can't, it becomes the nearest rumble |

#### Performance

Presentation. The picture is the same either way unless a row says so.

| Signature | Description |
| --- | --- |
| `gpu_cull(on: Bool)` | Culls large crowds of one mesh on the GPU, a row at a time. Off by default; pays where a crowd is spread wide and its mesh is heavy |
| `occlusion_culling(on: Bool)` | Skips drawing what the largest opaque bodies hide. Off by default |
| `detail(pixels: F32)` | How many pixels a mesh's simpler levels of detail may be off by; 0 (the default) draws each whole, or as the quality tier says |
| `quality(tier: String)` | How finely costly effects draw (shadows, ambient occlusion, reflections, bounced light, levels of detail, resolution): `"auto"`, `"low"`, `"medium"`, `"high"`, `"ultra"` or `"adaptive"`, which moves between tiers to keep within the display's frame time |

#### Debug

Debug draws: removed from release builds, arguments and all.

| Signature | Description |
| --- | --- |
| `debug_line(from: Vec3F32, to: Vec3F32)` | A line |
| `debug_box(at: Vec3F32, size: Vec3F32)` | A box of full `size` centred `at` |

### `CameraRig`

A value, for `kit.camera(rig)` or `GameViewport { camera: … }`.

| Signature | Description |
| --- | --- |
| `CameraRig::third_person(target: EntityId) -> CameraRig` | Behind `target`, turning with it: 6 m back, 1.6 m up, looking down 15° |
| `CameraRig::follow(target: EntityId) -> CameraRig` | Following `target` from a fixed direction: 14 m back, looking down 35° |
| `CameraRig::top_down(target: EntityId) -> CameraRig` | 24 m straight above `target` |
| `CameraRig::fixed(eye: Vec3F32, look: Vec3F32) -> CameraRig` | At `eye`, looking at `look` |
| `distance(metres: F64) -> CameraRig` | How far the eye sits from its pivot |
| `height(metres: F64) -> CameraRig` | How far the pivot sits above the target |
| `pitch(degrees: F64) -> CameraRig` | How far it looks down (negative) or up, `-90` to `90` |
| `yaw(degrees: F64) -> CameraRig` | Its heading, clockwise from `-z`; a third-person rig takes its target's |
| `fov(degrees: F64) -> CameraRig` | The vertical field of view, 20 to 120 |
| `lag(seconds: F64) -> CameraRig` | How long it takes to catch up, 0 for none |
| `ortho(metres: F64) -> CameraRig` | An orthographic view showing `metres` of the world bottom to top, above 0: sizes don't shrink with distance, for 2D |
| `flat() -> CameraRig` | Draws the world flat: unlit, unfogged, over a clear background, so the UI behind the viewport is the sky |

### `Terrain`

A value: seeded ground and hills, for `kit.terrain` (terraced blocks) and `Scene.terrain` (a smooth surface). The same seed builds the same terrain on every target.

| Signature | Description |
| --- | --- |
| `Terrain::flat(size: F64) -> Terrain` | Flat ground `size` metres across |
| `Terrain::hills(size: F64, height: F64) -> Terrain` | Ground with hills up to `height` |
| `seed(seed: I64) -> Terrain` | The noise seed |
| `cell(metres: F64) -> Terrain` | The sampling cell, 2 m by default; at most 256 cells a side |
| `step(metres: F64) -> Terrain` | The terraces' height, 0.5 m by default |
| `feature(metres: F64) -> Terrain` | About how far apart the hills are, 24 m by default |
| `sun(toward: Vec3F32) -> Terrain` | Bakes the ground's shading by a fixed sun toward `toward`, which must point above the horizon. For `Scene.terrain` only |
| `height_at(x: F64, z: F64) -> F32` | The top of the terrace at `(x, z)`, `0` off the hills. It builds the whole field, so read it while placing, not every tick |
| `smooth_at(x: F64, z: F64) -> F32` | The smooth surface's height at `(x, z)`, `0` off the terrain |

### `Sprite`

A value and a component: a cell of an image sheet, drawn by an orthographic camera. It saves, rolls back and hashes with the world.

| Signature | Description |
| --- | --- |
| `Sprite::sheet(image: ImageAsset, cols: I64, rows: I64) -> Sprite` | `asset("….png")` cut into `cols` × `rows` cells (each 1–256), numbered along each row from the top left |
| `size(w: F64, h: F64) -> Sprite` | Its size, centred on the entity; 1 × 1 by default |
| `frame(cell: I64) -> Sprite` | Shows one cell |
| `animate(first: I64, count: I64, fps: F64) -> Sprite` | Loops `count` cells from `first` at `fps`, on the world's clock |
| `layer(layer: I64) -> Sprite` | Draw order; lower first |
| `tint(rgba: Vec4F32) -> Sprite` | Multiplies its color |
| `flip(flip: Bool) -> Sprite` | Mirrors it left to right |

### `Wheels`

A value for `kit.vehicle(id, wheels)`. `Wheels::new()` takes everything from the body's size; each method sets one thing instead.

| Signature | Description |
| --- | --- |
| `Wheels::new() -> Wheels` | Wheels near the body's corners, a soft spring, rear drive |
| `track(metres: F64) -> Wheels` | How far each wheel sits either side of the centre |
| `axles(front: F64, rear: F64) -> Wheels` | How far the front axle sits ahead of the centre and the rear one behind |
| `mount(height: F64) -> Wheels` | Where the wheels hang on the body's `y` |
| `radius(metres: F64) -> Wheels` | The wheels' radius |
| `suspension(travel: F64, hertz: F64, damping: F64) -> Wheels` | The springs' travel below rest, stiffness in hertz, and damping (1 is critical) |
| `grip(grip: F64) -> Wheels` | Tyre grip, as a share of the load |
| `engine(power: F64, brake: F64) -> Wheels` | The engine's and the brakes' most acceleration, m/s², whatever the mass |
| `steer(degrees: F64) -> Wheels` | How far the front wheels turn, at most 80° |
| `drive(wheels: String) -> Wheels` | The driven wheels: `"rear"`, `"front"` or `"all"` |

### `Atmosphere`

A record for `kit.atmosphere`: fog and sky. Colors are linear RGB; every part finite and not negative.

| Signature | Description |
| --- | --- |
| `Atmosphere::clear() -> Atmosphere` | A clear day |
| `Atmosphere::new(fog: Vec3F32, density: F32, start: F32, sky: Vec3F32) -> Atmosphere` | Fog of color `fog` and `density` per metre from `start` metres out, before a sky of color `sky` |
| `thinning(height: F32, falloff: F32) -> Atmosphere` | The fog thins with height: by `falloff` per metre up from `height` (0, as thick at every height) |

| Field | Type | Description |
| --- | --- | --- |
| `fog` | `Vec3F32` | The color the fog fades to |
| `density` | `F32` | Its density, per metre |
| `start` | `F32` | How far from the eye it starts |
| `sky` | `Vec3F32` | The sky's color behind everything |
| `height` | `F32` | The height it thins from |
| `falloff` | `F32` | How fast it thins, per metre up |

### `Precipitation`

A record for `kit.precipitation`: what falls round the camera.

| Signature | Description |
| --- | --- |
| `Precipitation::none() -> Precipitation` | Nothing falls |
| `Precipitation::rain(amount: F32) -> Precipitation` | Rain, 0 to 1 |
| `Precipitation::snow(amount: F32) -> Precipitation` | Snow, 0 to 1 |
| `Precipitation::new(rain: F32, snow: F32, reach: F32) -> Precipitation` | Both, within `reach` metres (1–100) |

| Field | Type | Description |
| --- | --- | --- |
| `rain` | `F32` | Rain, 0 to 1 |
| `snow` | `F32` | Snow, 0 to 1 |
| `reach` | `F32` | How far round the camera it falls, 14 m by default |

### `AnimGraph`

An animation graph, built as a constant: states that play a clip or a blend of clips, and the transitions between them. Its first state is where it starts. Every graph has the parameters `speed` (horizontal m/s as drawn) and `rise` (vertical); a game adds its own and sets them with `kit.anim_param`.

| Signature | Description |
| --- | --- |
| `AnimGraph::new() -> AnimGraph` | An empty graph |
| `clip(state: String, clip: String) -> AnimGraph` | A state looping clip `clip` |
| `once(state: String, clip: String) -> AnimGraph` | A state playing a clip once, holding its last pose |
| `blend(state: String, param: String) -> AnimGraph` | A state blending clips along parameter `param` |
| `point(at: F64, clip: String) -> AnimGraph` | A clip of the last `blend`, at `at` along its parameter |
| `blend2(state: String, x: String, z: String) -> AnimGraph` | A state blending clips over two parameters |
| `point2(x: F64, z: F64, clip: String) -> AnimGraph` | A clip of the last `blend2`, at `(x, z)` |
| `event(at: F64, sfx: Sfx) -> AnimGraph` | Plays `sfx` each time the last state passes `at`, a share of its length in `[0, 1)`: footsteps |
| `layer(name: String, node: String, weight: String) -> AnimGraph` | Starts a layer over the subtree of `node` (the whole model when empty), weighted by parameter `weight` (fully when empty); the states after it are its own |
| `additive(name: String, node: String, weight: String) -> AnimGraph` | As `layer`, adding its clips' change from their first frame: a breath, a flinch |
| `rate(rate: F64) -> AnimGraph` | How fast the last state plays, 1 as authored |
| `above(from: String, to: String, param: String, value: F64, fade: F64) -> AnimGraph` | From `from` to `to` when `param` rises above `value`, fading over `fade` seconds |
| `below(from: String, to: String, param: String, value: F64, fade: F64) -> AnimGraph` | From `from` to `to` when `param` falls below `value` |
| `ended(from: String, to: String, fade: F64) -> AnimGraph` | From `from` to `to` when its clip has played once |

### `Sequence`

A cutscene, built as a constant and played with `kit.sequence`. Times are seconds on its own clock. Shots in time order make one smooth camera path; a cut jumps. Shots `_on` a role are offsets from that role's entity, so the camera follows it.

| Signature | Description |
| --- | --- |
| `Sequence::new() -> Sequence` | An empty sequence |
| `shot(at: F64, eye: Vec3F32, look: Vec3F32) -> Sequence` | A shot at `at`: the eye at `eye` looking at `look` |
| `cut(at: F64, eye: Vec3F32, look: Vec3F32) -> Sequence` | A shot the camera jumps to |
| `shot_on(at: F64, role: String, eye: Vec3F32, look: Vec3F32) -> Sequence` | A shot placed from where `role`'s entity is drawn |
| `cut_on(at: F64, role: String, eye: Vec3F32, look: Vec3F32) -> Sequence` | A cut placed from `role`'s entity |
| `fov(degrees: F64) -> Sequence` | The last shot's field of view, 20 to 120, kept by the shots after it; `0`, or none set, is the game camera's |
| `blend(ease_in: F64, ease_out: F64) -> Sequence` | How long the view takes to ease over from the game camera and back |
| `fade(at: F64, length: F64, color: Vec3F32, amount: F64) -> Sequence` | Fades toward `color` by `amount` (0–1) over `length` seconds |
| `bars(at: F64, length: F64, height: F64) -> Sequence` | Letterbox bars to `height` (0–0.5) over `length` seconds |
| `sound(at: F64, sfx: Sfx) -> Sequence` | Plays `sfx` |
| `shake(at: F64, strength: F64, length: F64) -> Sequence` | Shakes the camera |
| `say(at: F64, length: F64, text: String) -> Sequence` | Shows a caption for `length` seconds |
| `param(at: F64, role: String, name: String, value: F64) -> Sequence` | Sets an animation parameter of `role`'s entity |
| `debris(at: F64, place: Vec3F32, count: I64, size: F64, speed: F64, color: Vec3F32) -> Sequence` | A burst of debris, as `kit.debris` |
| `end(at: F64) -> Sequence` | Its length; by default where its last part ends |
| `seconds() -> F32` | How long it runs |

Fades and bars stay where the sequence leaves them. A sequence holds up to 16 roles.

### `Model`

What a body is drawn as, for `Bundle.model`. `auto` draws a character as a capsule and anything else as a cube; `hidden` draws nothing (a sprite, an invisible collider).

| Variant | Meaning |
| --- | --- |
| `auto` | By the body's kind |
| `cube` | A box |
| `capsule` | A capsule |
| `sphere` | A sphere |
| `cylinder` | A cylinder |
| `cone` | A cone |
| `wedge` | A wedge |
| `ground` | Ground |
| `tree` | A tree |
| `rock` | A rock |
| `barrel` | A barrel |
| `coin` | A coin |
| `gem` | A gem |
| `flag` | A flag |
| `car` | A car |
| `truck` | A truck |
| `hero` | The hero |
| `villager` | A villager |
| `monster` | A monster |
| `robot` | A robot |
| `bark` | Bark |
| `leaves` | Leaves |
| `floor` | A floor |
| `brick` | Brick |
| `hidden` | Nothing |
| `roof` | A roof |
| `road` | A road |
| `water` | Water |

### `Prefab`

A ready-made body, for `Bundle::prefab` and scenes.

| Variant | Meaning |
| --- | --- |
| `hero` | Character, 0.8 × 1.8 × 0.8 |
| `villager` | Character, 0.8 × 1.7 × 0.8 |
| `monster` | Character, 1.2 × 1.6 × 1.2 |
| `car` | Character, 2.0 × 1.2 × 2.0 |
| `truck` | Character, 2.6 × 2.0 × 2.6 |
| `wall` | Static block, 4 × 3 × 0.5 |
| `platform` | Static block, 4 × 0.5 × 4 |
| `tree` | Static block, 0.6 × 4 × 0.6 |
| `rock` | Static block, 1.4 × 1 × 1.4 |
| `barrel` | Static block, 0.8 × 1 × 0.8 |
| `coin` | Sensor, 0.6 × 0.6 × 0.6 |
| `gem` | Sensor, 0.5 × 0.5 × 0.5 |
| `goal` | Sensor, 2 × 3 × 2, drawn as a flag |

### `Particle`

| Variant | Meaning |
| --- | --- |
| `spark` | Sparks |
| `smoke` | Smoke |
| `dust` | Dust |
| `trail` | A trail |
| `fire` | Fire |
| `confetti` | Confetti |
| `rain` | Rain |
| `snow` | Snow |

### `Effect`

A GPU particle effect an entity gives off, for `kit.effect`.

| Variant | Meaning |
| --- | --- |
| `smoke` | Rising smoke |
| `fire` | Flames |
| `sparks` | Sparks |
| `dust` | Drifting dust |

### `Finish`

What a surface is made of, for `kit.finish`.

| Variant | Meaning |
| --- | --- |
| `plain` | As drawn by default |
| `matte` | Without a highlight |
| `glass` | Clear and refracting |
| `metal` | Polished metal |
| `car_paint` | Coated, with flakes |
| `glow` | Lit from within |

### `Sfx`

The synthesized sounds, for `kit.sound` and graphs and sequences.

| Variant | Meaning |
| --- | --- |
| `jump` | A jump |
| `shoot` | A shot |
| `zap` | A zap |
| `grab` | A grab |
| `angry` | An angry cry |
| `calm` | A calm tone |
| `rescue` | A rescue |
| `shove` | A shove |
| `board` | Boarding |
| `coin` | A coin |
| `hurt` | Getting hurt |
| `win` | A win |
| `lose` | A loss |
| `powerup` | A power-up |
| `explode` | An explosion |
| `click` | A click |
| `step` | A footstep |
| `squeak` | A squeak |
| `roar` | A roar |
| `bark` | A bark |
| `moo` | A moo |
| `clank` | A clank |
| `whip` | A whip |

### `Wave`

A tone's waveform, for `kit.beep`.

| Variant | Meaning |
| --- | --- |
| `sine` | Sine |
| `square` | Square |
| `saw` | Sawtooth |
| `triangle` | Triangle |
| `noise` | Noise: white at 8000 Hz, darker the lower its pitch |

### `HapticSpot`

Where on a gamepad a haptic plays.

| Variant | Meaning |
| --- | --- |
| `handles` | The whole gamepad |
| `left_handle` | The left grip |
| `right_handle` | The right grip |
| `left_trigger` | The left trigger |
| `right_trigger` | The right trigger |

### `CarveOp`

| Variant | Meaning |
| --- | --- |
| `subtract` | Cuts the shape out |
| `union` | Adds the shape |
| `intersect` | Keeps only what is inside the shape |

### `VoxelOp`

| Variant | Meaning |
| --- | --- |
| `add` | Fills the shape solid |
| `carve` | Digs the shape out |
| `paint` | Turns the solid inside the shape to the material |

### `VoxelShape`

| Variant | Meaning |
| --- | --- |
| `sphere` | A ball, `size.x` across |
| `box` | A box of `size` |
| `capsule` | An upright capsule, `size.x` across and `size.y` tall |
