# 角色与动画

这一页讲怎样让角色动起来、显得有生气：会走的身体、替它转向的行为、带骨骼模型的动画图与瞄准、布娃娃、头顶的名字与血条，以及跟着它的相机。阅读前请先了解 [游戏指南](/zh/guide/game) 里的基础。

## 会走的身体 {#a-body-that-walks}

角色是物理引擎负责行走与跳跃的身体。`Bundle::player()` 是一个玩家大小的角色，用 `frame.physics` 移动它：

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

`walk(id, x, z)` 是本 Tick 的水平速度（米/秒），只管这一个 Tick，所以要一直走的角色每个 Tick 都要 `walk`；同一 Tick 内的多次调用会累加。`jump(id, speed)` 加一个向上的速度，`world.on_floor(id)` 判断它是否站在东西上。`teleport(id, at)` 把它静止地放到某处，画面不会把这段位移画成滑过去。

| Bundle | 身体 |
|---|---|
| `Bundle::player()` | 0.8 × 1.8 × 0.8 m 的角色 |
| `Bundle::character(size)` | 任意尺寸的角色 |
| `Bundle::prefab(Prefab::hero)` | 带模型的现成角色：`hero`、`villager`、`monster`（`car`、`truck` 也是角色身体） |
| `Bundle::kinematic(shape)` | 不是角色，只由你的代码移动：`physics.impulse` 直接改它的速度，`teleport` 放置它 |

角色会转向它移动的方向。`kit.facing(id)` 以 `(x, 0, z)` 读出这个朝向，在它面前投掷、施法或照明时很方便：

```vs
if frame.input.pressed(fire) {
    // Sparks a metre ahead of the way Pip faces.
    let ahead = frame.world.position(id).add(frame.kit.facing(id))
    frame.kit.burst(spark, ahead, 12)
}
```

身体、形状、关节与物理引擎的一般用法见 [游戏指南](/zh/guide/game#物理)。

## 行为 {#behaviors}

行为是 Kit 每个 Tick 替角色做的转向：村民闲逛、怪物追人，都不必写逐 Tick 的代码。调用一次即可，它会一直生效，直到被别的行为替换或调用 `idle`。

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

| 调用 | 角色会做什么 |
|---|---|
| `kit.wander(id, range, speed, pause)` | 以 `speed` m/s 走向调用生效时所在点 `range` 米内的随机点，每到一处停 `pause`（如 `2s` 这样的时长） |
| `kit.chase(id, tag, range, speed)` | 跑向 `range` 米内最近的带 `tag` 的身体（按地面上的水平距离，同距取 id 小者），范围内没有就站着不动 |
| `kit.patrol(id, route, speed)` | 依次走过 `List<Vec3F32>` 中的航点，走完最后一个回到第一个；至多 256 个 |
| `kit.go_to(id, goal, speed)` | 绕开障碍沿路径走到 `goal`（见下文） |
| `kit.idle(id)` | 停下它的行为、驾驶和 `go_to` |
| `kit.drive(id, throttle, steer)` | 让它成为沿自身朝向行驶的简单载具；驾驶的每个 Tick 都给出两者，各为 `-1` 到 `1` |

几点说明：

- **只对角色生效。** 行为在物理之前、按各系统提交后的位置算出转向，加到角色的 `walk` 上；不是角色的身体不会动。
- **你自己的 `walk` 照样算数。** 行为的转向叠加在你的系统本 Tick 写的 `walk` 之上，所以再加一个击退或推搡也没问题。
- **同一时间只有一个。** `wander`、`chase`、`patrol` 互相替换。
- **确定性。** 游荡的随机点取自实体 id 与 Tick，行为也是 World 的一部分，所以在各平台上都随 World 一起保存、回滚与重放。

`kit.drive` 是 Kit 最简单的载具，没有车轮：会加速、刹车、滑行，速度越快转向越灵。带悬挂车轮的汽车见 [构建世界](/zh/guide/game-world)。

### 走到某处 {#walking-to-a-place}

`kit.go_to` 在角色能站立的地面上找路，绕过墙、走上能跨过的台阶，然后走过去。`kit.arrived(id)` 在它不再走路径时为真：到了、到了能到的最近处，或者从没被派出去。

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

路径在本 Tick 的物理步里按当时的 World 求出，所以运行时放下或移动的方块也会被绕开。多个行走者会互相让开，在窄处排队。`kit.path(from, to)` 只返回路径，不走：

```vs
// The waypoints after `from`, round the wall; empty when no ground is near.
let route = frame.kit.path(HOME, WELL)
```

## 动画 {#animation}

以带骨骼的 glTF 模型绘制的角色，通过 **动画图** 播放它的 Clip：每个状态播一个 Clip 或混合几个，过渡在参数越过某个值或 Clip 播完时从一个状态淡入另一个。图是一个常量：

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

`kit.animate(id, HERO)` 在以 `.asset(asset("…glb"))` 绘制的实体上启动这张图，从第一个声明的状态开始。每张图都有两个每帧自动填写的参数：`speed`（地面上每秒移动的米数）与 `rise`（每秒上升的米数），取自实体绘制时的运动。所以上面的 `move` 混合会按角色移动的快慢走或跑，离地够快就进入 `jump`。其他参数用 `kit.anim_param(id, "greet", 1.0)` 设置，新参数从 0 开始。

| 构建方法 | |
|---|---|
| `AnimGraph::new()` | 空图 |
| `.clip(state, clip)` | 循环播放一个 Clip 的状态 |
| `.once(state, clip)` | 播一次后停在最后一帧的状态 |
| `.blend(state, param)` 后接 `.point(at, clip)` | 按 `param` 的值混合两侧相邻 Clip 的状态；各 Clip 保持同步，混合变化时脚步不打滑 |
| `.blend2(state, x, z)` 后接 `.point2(x, z, clip)` | 按两个参数混合，任意几点之间都平滑过渡：向各方向行走与扫射 |
| `.rate(r)` | 最后声明的状态的播放速度，`1.0` 为原速 |
| `.event(at, sfx)` | 状态每经过 `at`（状态时长的比例，`[0, 1)`）就播放一个 Kit [音效](/zh/guide/game-audio) |
| `.above(from, to, param, value, fade)` | `param` 大于 `value` 时从 `from` 转到 `to`，在 `fade` 秒内交叉淡入 |
| `.below(from, to, param, value, fade)` | 同上，在 `param` 小于 `value` 时 |
| `.ended(from, to, fade)` | `once` 播放的 `from` 播完时转到 `to` |
| `.layer(name, node, weight)` | 开一个新层，见下文 |
| `.additive(name, node, weight)` | 开一个叠加其 Clip 动作的层 |

过渡按声明顺序尝试，取第一个成立的；`from` 写 `"*"` 表示任意状态。过渡引用的状态必须先声明。图本身的错误，例如重复声明的状态或混合点、引用不存在的状态，会在构建常量时报错，不会等到游戏运行。

### 分层与二维混合 {#layers-and-2d-blends}

`layer` 开启第二个状态机：之后声明的状态与过渡都属于它，它的姿态只覆盖所指节点及其下的全部节点，并按一个参数加权。上半身瞄准射击、下半身照常走路就是这样做的：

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

节点为空表示整个模型，权重为空表示始终全量。`additive` 层把其 Clip 相对首帧的变化叠加在前面各层之上：呼吸、受击一缩或身体倾斜，叠在任何动作上。过渡不跨层。参数由游戏每个 Tick 设置：

```vs
let stick = frame.input.move_axes()
frame.physics.walk(id, stick.x * 3.0f32, -stick.y * 3.0f32)
frame.kit.anim_param(id, "move_x", stick.x * 3.0f32)
frame.kit.anim_param(id, "move_z", stick.y * 3.0f32)
frame.kit.anim_param(id, "fire", if frame.input.held(fire) { 1.0 } else { 0.0 })
```

对同一张图再次 `kit.animate` 会保留参数；换一张图则替换旧图。`kit.unanimate(id)` 停止动画，模型以静止姿态绘制。对没有 animate 的实体调用 `anim_param`，或用图里没有的参数名，都会报错。

::: info 说明
动画、瞄准、标签、血条和相机属于 Presentation：它们只改变 World 的画法，Simulation 从不读回。在 Simulation Hook 里调用时在该 Tick 之后生效，在 `FrameUpdate` 里调用时立即生效。行为、布娃娃与精灵则是 Simulation 的 action，和其他组件一样是 World 的一部分。
:::

## 瞄准与 IK {#aiming-and-ik}

在动画图播放的动作之上，模型的某个节点可以转向世界中的一点，或伸手够到它。在 `FrameUpdate` 里按目标在本帧绘制的位置瞄准：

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

| 调用 | |
|---|---|
| `kit.look_at(id, node, at)` | 让 `node`（头、炮塔）转向 `at` |
| `kit.look_along(id, node, above, at)` | 同上，由它上面的 `above` 个节点（0 到 8）分担，让脖子和脊柱帮头转 |
| `kit.reach(id, node, at)` | 弯曲 `node` 上面的两个节点（肩与肘、髋与膝），让它够到 `at` |
| `kit.reach_toward(id, node, at, pole)` | 同上，中间关节朝 `pole` 一侧弯 |
| `kit.aim_weight(id, node, w)` | 该瞄准把姿态弯过去多少，0（不弯）到 1（弯到底，默认） |
| `kit.unaim(id)` | 放开该实体的全部瞄准 |

节点名与 glTF 文件中的一致。对同一节点再次瞄准会移动它的目标，所以要跟踪移动的东西就每帧调用。一个实体至多 8 个瞄准，且必须先 animate。注视时每个节点至多转 80°。

## 布娃娃 {#ragdolls}

`kit.ragdoll(id, push)` 让带骨骼的角色瘫软：每根骨头变成一个胶囊刚体，与上一根以关节相连，按静止姿态（或 `world.play` 在它身上播放的 Clip）摆好，以实体原来的速度加上 `push`（m/s）开始运动。`kit.unragdoll(id, seconds)` 让它在倒下处的地面上站起来，并混回动画：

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

- `ragdoll` 返回各刚体，根在前，至多 24 个。对已经是布娃娃的实体再调用只会再推它一下。
- 这期间实体跟随根刚体，不推动任何东西。模型在 0.15 秒内混入布娃娃姿态。
- 对不是布娃娃的实体调用 `unragdoll` 不做任何事。
- 布娃娃需要 `rigid` 物理引擎（见 [物理](/zh/guide/game#物理)）和带皮肤的 glTF 模型。

::: warning 注意
`kit.ragdoll` 按模型的骨架摆放刚体，Simulation 需要知道这个骨架。目前 `viso run` 运行的应用还不会把它交给 Simulation，所以调用会以 “has no rig registered” 失败。Rust 宿主可以用 `GameWorld::register_rig` 登记，引擎自己的布娃娃测试就是这样做的。
:::

## 名字与血条 {#names-and-health-bars}

`kit.label` 在实体上方显示文字，`kit.bar` 显示一根条，两者都朝向相机：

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

| 调用 | |
|---|---|
| `kit.label(id, text, height, size, color)` | 在实体上方 `height` 米处显示 `text`，`size` dp 高，颜色为线性 RGB 的 `color` |
| `kit.bar(id, height, fraction, color)` | 在它上方 `height` 米处的深色条，从左起按 `fraction`（钳到 0–1）填上 `color`；被前面的墙挡住时看不见 |
| `kit.unlabel(id)`、`kit.unbar(id)` | 移除 |

对同一实体再次调用会原地更新。实体被 despawn 时两者随之消失。Stage 各至多持有 256 个。

## 相机 {#cameras}

`kit.camera(rig)` 设置观看游戏的相机。`CameraRig` 是一个值：选一个跟随目标的 Rig，再调整它。不必每个 Tick 都调用 `kit.camera`：相机自己会跟着目标，设置新 Rig 时也会自己缓动过去。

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

| Rig | 位置 | distance | height | pitch | fov | lag |
|---|---|---|---|---|---|---|
| `CameraRig::third_person(id)` | 在目标身后，随它转向 | 6 | 1.6 | −15 | 60 | 0.15 |
| `CameraRig::follow(id)` | 沿固定的 `yaw` 跟在目标后面，从不转向 | 14 | 0 | −35 | 55 | 0.25 |
| `CameraRig::top_down(id)` | 在目标正上方，画面上方沿 `yaw` | 24 | 0 | −90 | 50 | 0.2 |
| `CameraRig::fixed(eye, look)` | 在 `eye` 处看向 `look` | | | | 60 | 0 |

| 修饰 | |
|---|---|
| `.distance(m)` | 眼睛离注视点多远 |
| `.height(m)` | 注视点在目标上方多高 |
| `.pitch(deg)` | 向下看多少：负值向下，−90 到 90 |
| `.yaw(deg)` | 观看的方位，自 `-z` 顺时针；第三人称 Rig 取目标的朝向 |
| `.fov(deg)` | 垂直视场，20 到 120 |
| `.lag(s)` | 追上目标要多久，0 为不缓动 |
| `.ortho(m)` | 正交投影，自下而上显示 `m` 米的 World，用于 2D |
| `.flat()` | 每个模型不受光照、无雾，背景透明，`GameViewport` 后面的 UI 就是天空 |

固定 Rig 不理会 distance、height、pitch 与 yaw。游戏设置 Rig 之前，画面是从原点上方俯瞰的默认视角。

### 视口自己的相机 {#viewport-camera}

`GameViewport` 默认通过 Stage 的相机绘制，除非给它自己的 `camera`。两个视口可以从两处显示同一个 World，比如全屏视图加角落里的俯瞰图：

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

视口自己的 Rig 也可以跟随实体。View 从 System 的 `@query` 得到实体，Query 可以返回 `EntityId`：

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

Query 的值变化时绑定会重新求值，所以英雄生成后，角落里的视图就会跟上它。

## 2D 精灵 {#sprites}

在侧视或俯视的 2D 游戏里，角色画成精灵图表中的一格，而不是模型：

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
| `Sprite::sheet(image, cols, rows)` | 把图切成网格，每个方向至多 256 格；默认第 0 格、1 × 1 m |
| `.size(w, h)` | 尺寸（米），以实体为中心 |
| `.frame(cell)` | 显示一格 |
| `.animate(first, count, fps)` | 按 World 的时钟，以 `fps` 循环播放从 `first` 起的 `count` 格 |
| `.layer(n)` | 层小的先画 |
| `.tint(rgba)` | 颜色乘以一个 `Vec4F32` |
| `.flip(on)` | 左右镜像 |

在 Bundle 上 `.sprite(s)` 让实体画成 `s`。Prefab 自带 3D 模型，所以要加上 `.model(Model::hidden)`。运行时 `kit.sprite(id, s)` 替换精灵，`kit.sprite_frame(id, cell, flip)` 停在一格，保留尺寸、着色与层；超出图表的格子会被忽略。精灵只通过正交相机（`.ortho(..)`）绘制。[2D 游戏教程](/zh/tutorials/game-2d) 用这种方式做了一个完整的平台跳跃游戏。

源码：[examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d)（行为、标签、血条、各种相机 Rig）、[examples/ember-isle](https://github.com/visoui/viso/tree/main/examples/ember-isle)、[examples/star-hop](https://github.com/visoui/viso/tree/main/examples/star-hop)（精灵）、[extras/game](https://github.com/visoui/viso/tree/main/extras/game)。
