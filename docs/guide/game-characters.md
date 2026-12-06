# Characters & Animation

This page covers what makes a character move and look alive: a body that walks, behaviors that steer it, animation graphs and aiming for rigged models, ragdolls, names and health bars over its head, and the cameras that follow it. It assumes you know the basics from the [Games guide](/guide/game).

## A body that walks

A character is a body the physics walks and jumps. `Bundle::player()` is one at player size, and `frame.physics` moves it:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::CameraRig
import viso::math::Vec3F32

export system Hero implements Startup + FixedUpdate {
    state pip: Option<EntityId> = None

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 1.0f32, 40.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        // 0.8 × 1.8 × 0.8 m, standing on the ground.
        let id = cx.spawn(Bundle::player().at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32)))
        pip = Some(id)
        cx.kit.camera(CameraRig::follow(id))
    }

    action fixed_update(frame: FixedFrame) {
        let id = match pip {
            Some(id) => id
            None => { return }
        }
        let input = frame.input
        let along = input.move_axes()
        // Metres a second, for this tick only: walk every tick it should move.
        frame.physics.walk(id, along.x * 5.0f32, -along.y * 5.0f32)
        if input.pressed(jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, 7.0f32)
        }
        // Fell off the edge: back to the start, at rest.
        if frame.world.position(id).y < -20.0f32 {
            frame.physics.teleport(id, Vec3F32::new(0.0f32, 0.9f32, 0.0f32))
        }
    }
}
```

`walk(id, x, z)` is a horizontal velocity in metres a second for this tick only, so a character that should keep moving gets a `walk` every tick. Calls in the same tick add up. `jump(id, speed)` adds an upward speed, and `world.on_floor(id)` says whether it stands on something. `teleport(id, at)` puts it somewhere at rest, without the frame drawing it sliding there.

| Bundle | Body |
|---|---|
| `Bundle::player()` | A character 0.8 × 1.8 × 0.8 m |
| `Bundle::character(size)` | A character of any size |
| `Bundle::prefab(Prefab::hero)` | A ready-made character with a model: `hero`, `villager`, `monster` (and the `car` and `truck` bodies) |
| `Bundle::kinematic(shape)` | Not a character: a body only your code moves. `physics.impulse` changes its velocity directly, `teleport` places it |

A character turns to face where it moved. `kit.facing(id)` reads that direction as `(x, 0, z)`, which is handy for anything thrown, cast or lit in front of it:

```vs
if frame.input.pressed(fire) {
    // Sparks a metre ahead of the way Pip faces.
    let ahead = frame.world.position(id).add(frame.kit.facing(id))
    frame.kit.burst(spark, ahead, 12)
}
```

For bodies, shapes, joints and the physics engines in general, see the [Games guide](/guide/game#physics).

## Behaviors

A behavior is steering the kit runs for a character every tick, so a villager can stroll or a monster give chase without a line of per-tick code. Call it once; it lasts until you replace it or call `idle`.

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{Kit, Prefab}
import viso::math::Vec3F32

@derive(GameTag)
export enum Tag {
    pip
}

fn at(x: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, 0.0f32, z as F32)
}

export system Village implements Startup + FixedUpdate {
    state villager: Option<EntityId> = None
    state guard: Option<EntityId> = None
    state monster: Option<EntityId> = None
    state awake = false

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(60.0f32, 1.0f32, 60.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        cx.spawn(Bundle::prefab(Prefab::hero).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32)).tag(Tag::pip))
        villager = Some(cx.spawn(Bundle::prefab(Prefab::villager).at(Vec3F32::new(8.0f32, 0.9f32, 0.0f32))))
        guard = Some(cx.spawn(Bundle::prefab(Prefab::villager).at(Vec3F32::new(-8.0f32, 0.9f32, 8.0f32))))
        monster = Some(cx.spawn(Bundle::prefab(Prefab::monster).at(Vec3F32::new(0.0f32, 0.8f32, -12.0f32))))
    }

    action wake(kit: Kit) {
        match villager {
            // Strolls within 5 m of where it stands, resting 2 s at each stop.
            Some(v) => kit.wander(v, 5.0, 1.2, 2s)
            None => {}
        }
        match guard {
            // Walks the square round and round at 2.4 m/s.
            Some(g) => kit.patrol(g, [at(-8.0, 8.0), at(8.0, 8.0), at(8.0, -8.0), at(-8.0, -8.0)], 2.4)
            None => {}
        }
        match monster {
            // Runs at 3.8 m/s at the nearest `pip` within 14 m.
            Some(m) => kit.chase(m, Tag::pip, 14.0, 3.8)
            None => {}
        }
    }

    action hush(kit: Kit) {
        for one in [villager, guard, monster] {
            match one {
                Some(id) => kit.idle(id)
                None => {}
            }
        }
    }

    action fixed_update(frame: FixedFrame) {
        if frame.input.pressed(interact) {
            awake = !awake
            if awake { wake(frame.kit) } else { hush(frame.kit) }
        }
    }
}
```

| Call | What the character does |
|---|---|
| `kit.wander(id, range, speed, pause)` | Walks to random points within `range` m of where it stood when the call took effect, at `speed` m/s, resting `pause` (a duration such as `2s`) at each |
| `kit.chase(id, tag, range, speed)` | Runs at the nearest body tagged `tag` within `range` m (measured across the ground, the lower id on a tie), and stands still while there is none |
| `kit.patrol(id, route, speed)` | Walks a `List<Vec3F32>` of waypoints in order, back to the first after the last; at most 256 |
| `kit.go_to(id, goal, speed)` | Walks a path round obstacles to `goal` (see below) |
| `kit.idle(id)` | Stops its behavior, its driving and any `go_to` |
| `kit.drive(id, throttle, steer)` | Makes it a simple vehicle heading the way it faces; give both, each `-1` to `1`, every tick it drives |

How they work:

- **Characters only.** A behavior steers by adding to the character's `walk`, before physics, from where everyone stood after your systems ran. A body that isn't a character doesn't move.
- **Your own `walk` still counts.** A behavior's steering is added to whatever your systems walked that tick, so a knockback or a shove layered on top just works.
- **One at a time.** `wander`, `chase` and `patrol` replace each other.
- **Deterministic.** A wanderer's random points come from its id and the tick, and behaviors are part of the world, so they save, roll back and replay with it, on every platform.

`kit.drive` is the kit's simplest vehicle, with no wheels: it speeds up, brakes, coasts and steers harder the faster it goes. Cars on sprung wheels are covered in [Building worlds](/guide/game-world).

### Walking to a place

`kit.go_to` finds a path over the ground the character can stand on, round walls and up steps it can climb, and walks it there. `kit.arrived(id)` turns true once it walks no path: it got there, got as near as it can, or was never sent.

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::Prefab
import viso::math::Vec3F32

const WELL: Vec3F32 = Vec3F32::new(12.0f32, 0.0f32, 0.0f32)
const HOME: Vec3F32 = Vec3F32::new(-12.0f32, 0.0f32, 0.0f32)

export system Courier implements Startup + FixedUpdate {
    state walker: Option<EntityId> = None
    state outbound = true

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 1.0f32, 40.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        // A wall between home and the well: the path goes round its end.
        cx.spawn(Bundle::block(Vec3F32::new(1.0f32, 2.0f32, 16.0f32)).at(Vec3F32::new(0.0f32, 1.0f32, 0.0f32)))
        let id = cx.spawn(Bundle::prefab(Prefab::villager).at(Vec3F32::new(-12.0f32, 0.9f32, 0.0f32)))
        walker = Some(id)
        cx.kit.go_to(id, WELL, 3.0)
    }

    action fixed_update(frame: FixedFrame) {
        let id = match walker {
            Some(id) => id
            None => { return }
        }
        // There, or as near as it can get: turn round.
        if frame.tick() > 2 && frame.kit.arrived(id) {
            outbound = !outbound
            frame.kit.go_to(id, if outbound { WELL } else { HOME }, 3.0)
        }
    }
}
```

The path is found in the tick's physics step, from the world as it stands, so blocks you add or move at run time are walked round. Several walkers keep apart and queue in narrow places. `kit.path(from, to)` returns a path without walking it:

```vs
// The waypoints after `from`, round the wall; empty when no ground is near.
let route = frame.kit.path(HOME, WELL)
```

## Animation

A character drawn as a rigged glTF model plays its clips through an **animation graph**: states that each play a clip or blend several, and transitions that fade from one to another when a parameter crosses a value or a clip ends. A graph is a constant:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{AnimGraph, Sfx}
import viso::math::Vec3F32

// States by name; clips by the names of the model's animations.
const HERO: AnimGraph = AnimGraph::new()
    .blend("move", "speed").point(0.0f32, "Idle").point(2.0f32, "Walk").point(6.0f32, "Run")
        .event(0.0f32, Sfx::step).event(0.5f32, Sfx::step)
    .once("jump", "Jump")
    .once("wave", "Wave").rate(1.5f32)
    .above("move", "jump", "rise", 1.0f32, 0.1f32)
    .ended("jump", "move", 0.2f32)
    .above("move", "wave", "greet", 0.5f32, 0.2f32)
    .ended("wave", "move", 0.3f32)

export system Hero implements Startup + FixedUpdate {
    state pip: Option<EntityId> = None

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 1.0f32, 40.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        let id = cx.spawn(Bundle::player().asset(asset("models/hero.glb")).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32)))
        pip = Some(id)
        cx.kit.animate(id, HERO)
    }

    action fixed_update(frame: FixedFrame) {
        let id = match pip {
            Some(id) => id
            None => { return }
        }
        let along = frame.input.move_axes()
        frame.physics.walk(id, along.x * 5.0f32, -along.y * 5.0f32)
        if frame.input.pressed(jump) && frame.world.on_floor(id) {
            frame.physics.jump(id, 7.0f32)
        }
        // Hold E to wave.
        if frame.input.pressed(interact) {
            frame.kit.anim_param(id, "greet", 1.0)
        } else if frame.input.released(interact) {
            frame.kit.anim_param(id, "greet", 0.0)
        }
    }
}
```

`kit.animate(id, HERO)` starts the graph on an entity drawn with `.asset(asset("…glb"))`. The first state declared is where it starts. Every graph has two parameters it fills by itself each frame, `speed` (metres a second across the ground) and `rise` (metres a second up), taken from the entity's motion as drawn. So the `move` blend above walks and runs at the pace the character moves, and leaving the ground fast enough starts `jump`. `kit.anim_param(id, "greet", 1.0)` sets any other parameter; new ones start at 0.

| Builder | |
|---|---|
| `AnimGraph::new()` | An empty graph |
| `.clip(state, clip)` | A state that loops one clip |
| `.once(state, clip)` | A state that plays a clip once and holds its last pose |
| `.blend(state, param)` then `.point(at, clip)` | A state that blends the two clips around `param`'s value; the clips keep step, so feet don't slide as the mix changes |
| `.blend2(state, x, z)` then `.point2(x, z, clip)` | A blend over two parameters, smooth between any of its points: walking and strafing in any direction |
| `.rate(r)` | How fast the state declared last plays; `1.0` as authored |
| `.event(at, sfx)` | Plays a kit [sound](/guide/game-audio) at `at`, a share of the state's length in `[0, 1)`, each time it passes |
| `.above(from, to, param, value, fade)` | Goes from `from` to `to` when `param` is above `value`, crossfading over `fade` seconds |
| `.below(from, to, param, value, fade)` | The same, when `param` is below `value` |
| `.ended(from, to, fade)` | Goes on when `from`, played `once`, reaches its end |
| `.layer(name, node, weight)` | Starts a layer: see below |
| `.additive(name, node, weight)` | Starts a layer that adds its clips' motion instead |

Transitions are tried in the order you declare them and the first that holds wins; `"*"` as `from` means any state. A transition names states declared before it. Mistakes in the graph itself, such as a state or blend point declared twice or a transition naming a state that doesn't exist, fail when the constant is built, before the game runs.

### Layers and 2D blends

A `layer` starts a second state machine: the states and transitions declared after it are its own, and its pose covers only the node it names and everything under it, weighted by a parameter. This is how an upper body aims or shoots while the legs walk:

```vs
const SOLDIER: AnimGraph = AnimGraph::new()
    // The base layer: a 2D blend over two parameters, for walking any way.
    .blend2("move", "move_x", "move_z")
        .point2(0.0f32, 0.0f32, "Idle").point2(0.0f32, 3.0f32, "Walk")
        .point2(-3.0f32, 0.0f32, "StrafeLeft").point2(3.0f32, 0.0f32, "StrafeRight")
    // The arms: a state machine of their own over the spine and what hangs off it.
    .layer("arms", "Spine", "aiming")
    .clip("hold", "Hold")
    .once("shoot", "Shoot")
    .above("hold", "shoot", "fire", 0.5f32, 0.05f32)
    .ended("shoot", "hold", 0.1f32)
    // A breath added over everything, on the whole model, at full weight.
    .additive("breath", "", "")
    .clip("breathe", "Breathe")
```

An empty node means the whole model and an empty weight means always fully on. An `additive` layer adds its clips' change from their first frame on top of the layers before it: a breath, a flinch or a lean over whatever plays. Transitions stay within their layer. The game sets the parameters each tick:

```vs
let stick = frame.input.move_axes()
frame.physics.walk(id, stick.x * 3.0f32, -stick.y * 3.0f32)
frame.kit.anim_param(id, "move_x", stick.x * 3.0f32)
frame.kit.anim_param(id, "move_z", stick.y * 3.0f32)
frame.kit.anim_param(id, "fire", if frame.input.held(fire) { 1.0 } else { 0.0 })
```

`kit.animate` again with the same graph keeps the parameters; a different graph replaces the old one. `kit.unanimate(id)` stops it, and the model is drawn at rest. `anim_param` on an entity that isn't animated, or with a name its graph doesn't have, is an error.

::: info Presentation calls
Animation, aiming, labels, bars and the camera are presentation: they change how the world is drawn, and the simulation never reads them back. Called from a simulation hook they take effect after the tick; from a `FrameUpdate` they apply at once. Behaviors, ragdolls and sprites are simulation actions, part of the world like any component.
:::

## Aiming and IK

Over whatever the graph plays, a node of the model can turn toward a point in the world or reach for it. Aim from a `FrameUpdate` at the target as drawn this frame:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FrameUpdate, RenderFrame, Bundle, EntityId}
import viso::game::kit::{AnimGraph, Prefab}
import viso::math::Vec3F32

const GUARD: AnimGraph = AnimGraph::new().clip("idle", "Idle")

export system Watch implements Startup + FrameUpdate {
    state guard: Option<EntityId> = None
    state pip: Option<EntityId> = None

    action startup(cx: GameStart) {
        let g = cx.spawn(Bundle::player().asset(asset("models/guard.glb")).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32)))
        guard = Some(g)
        pip = Some(cx.spawn(Bundle::prefab(Prefab::hero).at(Vec3F32::new(4.0f32, 0.9f32, 2.0f32))))
        cx.kit.animate(g, GUARD)
    }

    // Every frame, at Pip as drawn this frame.
    action frame_update(frame: RenderFrame) {
        match (guard, pip) {
            (Some(g), Some(p)) => {
                let eyes = frame.position(p).add(Vec3F32::new(0.0f32, 0.7f32, 0.0f32))
                // The head and the two nodes above it (neck, upper spine) share the turn.
                frame.kit.look_along(g, "Head", 2, eyes)
                // The right hand points at Pip, the elbow out to the right.
                frame.kit.reach_toward(g, "Hand_R", eyes, Vec3F32::new(2.0f32, 1.0f32, 0.0f32))
                frame.kit.aim_weight(g, "Hand_R", 0.5f32)
            }
            _ => {}
        }
    }
}
```

| Call | |
|---|---|
| `kit.look_at(id, node, at)` | Turns `node` (a head, a turret) toward `at` |
| `kit.look_along(id, node, above, at)` | The same, shared with the `above` nodes over it, 0 to 8, so the neck and spine help the head |
| `kit.reach(id, node, at)` | Bends the two nodes above `node` (shoulder and elbow, hip and knee) so it reaches `at` |
| `kit.reach_toward(id, node, at, pole)` | The same, the middle joint bending toward `pole` |
| `kit.aim_weight(id, node, w)` | How far that aim bends the pose, from 0 (not at all) to 1 (all the way, the default) |
| `kit.unaim(id)` | Lets every aim of the entity go |

Nodes are named as in the glTF file. Aiming the same node again moves its target, so call it every frame to track something moving. An entity holds at most 8 aims and must be animated first. A look turns each node at most 80°.

## Ragdolls

`kit.ragdoll(id, push)` turns a rigged character limp: each bone becomes a capsule body, jointed to the one above it, laid out in its rest pose (or the clip `world.play` plays on it) and moving as the entity did plus `push` (m/s). `kit.unragdoll(id, seconds)` stands it up again on the ground where it fell and blends it back into its animation:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::math::Vec3F32

export system Knockout implements Startup + FixedUpdate {
    state hero: Option<EntityId> = None
    state lying = 0

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 1.0f32, 40.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        hero = Some(cx.spawn(Bundle::player().asset(asset("models/hero.glb")).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32))))
    }

    action fixed_update(frame: FixedFrame) {
        let id = match hero {
            Some(id) => id
            None => { return }
        }
        if lying == 0 && frame.input.pressed(fire) {
            // Limp, thrown up and back on top of how it was moving.
            frame.kit.ragdoll(id, Vec3F32::new(0.0f32, 2.0f32, 4.0f32))
            lying = 180
        } else if lying > 0 {
            lying -= 1
            if lying == 0 {
                // Three seconds later: up where it fell, easing back into its animation.
                frame.kit.unragdoll(id, 0.5)
            }
        }
    }
}
```

- `ragdoll` returns the bodies, root first, at most 24. Calling it on a ragdoll only pushes it again.
- Meanwhile the entity follows its root body and pushes nothing. The model blends into the ragdoll over 0.15 s.
- `unragdoll` on something that isn't a ragdoll does nothing.
- Ragdolls need the `rigid` physics engine (see [Physics](/guide/game#physics)) and a glTF model with a skin.

::: warning Rig registration
`kit.ragdoll` poses the bodies from the model's skeleton, which the simulation needs to know. Today an app run by `viso run` doesn't hand it over, so the call fails with "has no rig registered". A Rust host registers it with `GameWorld::register_rig`, as the engine's own ragdoll tests do.
:::

## Names and health bars

`kit.label` floats text over an entity, and `kit.bar` a meter, both turned to face the camera:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::Prefab
import viso::math::Vec3F32

const MAX_HP: I64 = 5
const RED: Vec3F32 = Vec3F32::new(0.95f32, 0.3f32, 0.3f32)

export system Names implements Startup + FixedUpdate {
    state monster: Option<EntityId> = None
    state hp = MAX_HP

    action startup(cx: GameStart) {
        let v = cx.spawn(Bundle::prefab(Prefab::villager).at(Vec3F32::new(4.0f32, 0.9f32, 0.0f32)))
        // 2.2 m over it, 13 dp tall, warm white.
        cx.kit.label(v, "Old Bram", 2.2, 13.0, Vec3F32::new(1.0f32, 0.92f32, 0.75f32))
        let m = cx.spawn(Bundle::prefab(Prefab::monster).at(Vec3F32::new(-4.0f32, 0.8f32, 0.0f32)))
        monster = Some(m)
        cx.kit.bar(m, 2.0, 1.0, RED)
    }

    action fixed_update(frame: FixedFrame) {
        let m = match monster {
            Some(m) => m
            None => { return }
        }
        if frame.input.pressed(fire) && hp > 0 {
            hp -= 1
            if hp == 0 {
                frame.kit.unbar(m)
                frame.kit.label(m, "Asleep", 1.6, 12.0, Vec3F32::new(0.7f32, 0.8f32, 1.0f32))
            } else {
                // The same call again updates its bar.
                frame.kit.bar(m, 2.0, (hp as F64) / (MAX_HP as F64), RED)
            }
        }
    }
}
```

| Call | |
|---|---|
| `kit.label(id, text, height, size, color)` | `text` `height` m above the entity, `size` dp tall, in a linear RGB `color` |
| `kit.bar(id, height, fraction, color)` | A dark meter `height` m above it, filled `fraction` (clamped to 0–1) from the left with `color`; walls in front hide it |
| `kit.unlabel(id)`, `kit.unbar(id)` | Takes it away |

Calling either again for the same entity updates it in place. Both go when the entity is despawned. The stage holds at most 256 of each.

## Cameras

`kit.camera(rig)` sets the camera the game is seen through. A `CameraRig` is a value: pick one that follows a target and adjust it. There's no need to call `kit.camera` every tick: the camera follows its target by itself, and eases over to a new rig when you set one.

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{Kit, CameraRig}
import viso::input::InputAxis
import viso::math::{Vec3F32, abs}

export system Cameras implements Startup + FixedUpdate {
    state pip: Option<EntityId> = None
    state yaw = 0.0
    state mapping = false

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 1.0f32, 40.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        pip = Some(cx.spawn(Bundle::player().at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32))))
        camera(cx.kit)
    }

    // Only when something changes: the camera eases to the new rig by itself.
    action camera(kit: Kit) {
        match pip {
            Some(id) => {
                if mapping {
                    kit.camera(CameraRig::top_down(id).distance(80.0).yaw(yaw).lag(0.3))
                } else {
                    kit.camera(CameraRig::follow(id).distance(11.0).pitch(-22.0).yaw(yaw).lag(0.18).fov(55.0))
                }
            }
            None => {}
        }
    }

    action fixed_update(frame: FixedFrame) {
        let input = frame.input
        // The right stick turns the camera round Pip; E swaps to the map view.
        let turn = input.axis(InputAxis::look_x)
        if input.pressed(interact) {
            mapping = !mapping
        }
        if abs(turn) > 0.1f32 || input.pressed(interact) {
            yaw += (turn * 2.0f32) as F64
            camera(frame.kit)
        }
    }
}
```

| Rig | Where it sits | distance | height | pitch | fov | lag |
|---|---|---|---|---|---|---|
| `CameraRig::third_person(id)` | Behind the target, turning as it turns | 6 | 1.6 | −15 | 60 | 0.15 |
| `CameraRig::follow(id)` | Behind the target along a fixed `yaw`, never turning | 14 | 0 | −35 | 55 | 0.25 |
| `CameraRig::top_down(id)` | Straight above the target, screen up along `yaw` | 24 | 0 | −90 | 50 | 0.2 |
| `CameraRig::fixed(eye, look)` | At `eye`, looking at `look` | | | | 60 | 0 |

| Modifier | |
|---|---|
| `.distance(m)` | How far the eye sits from the point it looks at |
| `.height(m)` | How far above the target that point is |
| `.pitch(deg)` | How far it looks down: negative is down, −90 to 90 |
| `.yaw(deg)` | The heading it looks along, clockwise from `-z`; a third-person rig takes its target's |
| `.fov(deg)` | The vertical field of view, 20 to 120 |
| `.lag(s)` | How long it takes to catch up; 0 for none |
| `.ortho(m)` | An orthographic view showing `m` metres of the world from bottom to top, for 2D |
| `.flat()` | Draws every model unlit and unfogged over a clear background, so the UI behind the viewport is the sky |

A fixed rig ignores distance, height, pitch and yaw. Until a game sets a rig, it's seen from an overview above the origin.

### A viewport's own camera {#viewport-camera}

`GameViewport` draws through the stage's camera unless you give it a `camera` of its own. Two viewports can show the same world from two places, such as a full view and an overview in the corner:

```vs [src/app.vs]
export component App {
    view {
        Stack {
            width: fill
            height: fill
            // The stage's camera, as `kit.camera` sets it.
            GameViewport { width: fill; height: fill }
            // A second view of the same world, through a rig of its own.
            GameViewport {
                stack.align: top_end
                width: 200dp
                height: 200dp
                camera: CameraRig::fixed(Vec3F32::new(0.0f32, 50.0f32, 30.0f32), Vec3F32::new(0.0f32, 0.0f32, 0.0f32)).ortho(40.0)
            }
        }
    }
}
```

A viewport's rig can follow an entity too. A view learns the entity from a system's `@query`, which may return an `EntityId`:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::CameraRig
import viso::math::Vec3F32

system Hero implements Startup + FixedUpdate {
    state hero: Option<EntityId> = None

    // The hero, for a view to follow.
    @query fn hero_id() -> Option<EntityId> { hero }

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 1.0f32, 40.0f32)).at(Vec3F32::new(0.0f32, -0.5f32, 0.0f32)))
        hero = Some(cx.spawn(Bundle::player().at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32))))
    }

    action fixed_update(frame: FixedFrame) {}
}

export component App {
    view {
        Stack {
            width: fill
            height: fill
            GameViewport { width: fill; height: fill }
            // A close view of the hero in the corner.
            GameViewport {
                stack.align: top_end
                width: 200dp
                height: 200dp
                camera: match game.hero_id() {
                    Some(id) => CameraRig::follow(id).distance(4.0).pitch(-10.0)
                    None => CameraRig::fixed(Vec3F32::new(0.0f32, 50.0f32, 30.0f32), Vec3F32::new(0.0f32, 0.0f32, 0.0f32))
                }
            }
        }
    }
}
```

The binding is read again when the query's value changes, so the corner view picks up the hero once it spawns.

## 2D sprites {#sprites}

In a side-on or top-down 2D game a character is drawn as a cell of a sprite sheet instead of a model:

```vs [src/app.vs]
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{CameraRig, Prefab, Model, Sprite}
import viso::math::{Vec3F32, Vec4F32, abs}

// 8 cells across, 4 down, numbered along each row from the top left.
const SHEET: Sprite = Sprite::sheet(asset("sprites/moonmint.png"), 8, 4)

export system Side implements Startup + FixedUpdate {
    state pip: Option<EntityId> = None
    state face_left = false

    action startup(cx: GameStart) {
        cx.spawn(Bundle::block(Vec3F32::new(40.0f32, 2.0f32, 4.0f32)).at(Vec3F32::new(0.0f32, -1.0f32, 0.0f32)))
        // The hero's body, drawn as cell 0, 2 m square, with no 3D model.
        let hero = Bundle::prefab(Prefab::hero).at(Vec3F32::new(0.0f32, 0.9f32, 0.0f32))
        pip = Some(cx.spawn(hero.sprite(SHEET.frame(0).size(2.0, 2.0)).model(Model::hidden)))
        // Drawn only, never touched: cells 8 to 11 looped at 6 a second, behind, tinted blue.
        let wisp = SHEET.animate(8, 4, 6.0).size(1.2, 1.2).layer(-1).tint(Vec4F32::new(0.7f32, 0.8f32, 1.0f32, 1.0f32))
        cx.spawn(Bundle::empty().at(Vec3F32::new(4.0f32, 2.0f32, 0.0f32)).sprite(wisp))
        // Sprites are drawn through an orthographic camera.
        cx.kit.camera(CameraRig::fixed(Vec3F32::new(0.0f32, 4.0f32, 40.0f32), Vec3F32::new(0.0f32, 4.0f32, 0.0f32)).ortho(12.0).flat())
    }

    action fixed_update(frame: FixedFrame) {
        let id = match pip {
            Some(id) => id
            None => { return }
        }
        let run = frame.input.move_axes().x
        frame.physics.walk(id, run * 6.0f32, 0.0f32)
        if run < -0.1f32 { face_left = true }
        if run > 0.1f32 { face_left = false }
        // Stand on cell 0, or step between cells 1 and 2.
        let cell = if abs(run) > 0.1f32 { 1 + (frame.tick() / 8) % 2 } else { 0 }
        frame.kit.sprite_frame(id, cell, face_left)
    }
}
```

| `Sprite` | |
|---|---|
| `Sprite::sheet(image, cols, rows)` | An image cut into a grid, at most 256 each way; cell 0, 1 × 1 m |
| `.size(w, h)` | Its size in metres, centred on the entity |
| `.frame(cell)` | Shows one cell |
| `.animate(first, count, fps)` | Loops `count` cells from `first` at `fps`, by the world's clock |
| `.layer(n)` | Lower layers draw first |
| `.tint(rgba)` | Multiplies its color by a `Vec4F32` |
| `.flip(on)` | Mirrors it left to right |

`.sprite(s)` on a bundle draws the entity as `s`. A prefab brings a 3D model too, so add `.model(Model::hidden)`. At run time `kit.sprite(id, s)` swaps the sprite, and `kit.sprite_frame(id, cell, flip)` holds one cell, keeping its size, tint and layer; a cell outside the sheet is ignored. Sprites are drawn only through an orthographic camera (`.ortho(..)`). The [2D game tutorial](/tutorials/game-2d) builds a whole platformer this way.

Sources: [examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d) (behaviors, labels, bars, every camera rig), [examples/ember-isle](https://github.com/visoui/viso/tree/main/examples/ember-isle), [examples/star-hop](https://github.com/visoui/viso/tree/main/examples/star-hop) (sprites), [extras/game](https://github.com/visoui/viso/tree/main/extras/game).
