# 游戏 API

本页列出 `.vs` 游戏从游戏运行时（`viso-game-view`）导入的全部库、类型与方法：调度 hook、世界、物理、session、Quick 游戏、场景与 kit。文件用到什么，就按路径导入什么：

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame, Bundle, EntityId}
import viso::game::kit::{CameraRig, Prefab, Sfx}
import viso::input::InputAction
import viso::math::Vec3F32
```

各部分怎么配合，先读[游戏指南](/zh/guide/game)。[2D](/zh/tutorials/game-2d) 与 [3D](/zh/tutorials/game-3d) 教程从头做出完整游戏，[游戏生态](/zh/ecosystem/game)介绍各 crate 与物理引擎。

## 怎么读本页

- **签名**按调用时的写法给出。`Type::name(…)` 是关联函数或构造函数（`Bundle::player()`）；不带前缀的 `name(…)` 是值上的方法（`bundle.at(p)`）；`name: Type` 是只读属性，不写括号（`frame.world`）。
- **泛型**。`T`、`C`、`U` 是组件类型，`E` 是事件类型。别处给不出类型时写 `::<T>`：`world.query::<Health>()`、`world.unset::<Health>(id)`。
- **包自己的类型**。签名里的 `GameTag` 是你的包里 `@derive(GameTag)` 的 enum，没有声明时是 `viso::game::GameTag`。`Action` 是你的动作 enum（`@derive(InputAction)`），没有 `InputMap` 时是 `viso::input::InputAction`。`AudioCommand` 与 `AudioEvent` 是你的 `@derive(AudioCommand)` 与 `@derive(AudioEvent)` enum。`Key`、`PadButton`、`InputAxis` 来自 `viso::input`；`Vec2F32`、`Vec3F32`、`Vec4F32`、`QuatF32` 来自 `viso::math`。
- **`Ticks`** 是编译期的 `Duration`，如 `250ms`、`2s`，按 `[simulation] tick_rate` 向上取整为整数个 tick。
- **单位**。长度为米，速度为米每秒，角度为度，表中另有说明的除外。以 `Vec3F32` 传入的颜色是线性 RGB，各通道不为负。
- **错误**。实参超出表中给的范围，或者要求存活实体的地方传了不存活的实体，都是 native 错误：该 hook 出错，它的写入全部撤销。

## `viso::game`

调度器的 hook 与其上下文、世界、输入、计时器与 derive。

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

### Hook trait

`system` 用 `implements A + B` 实现它们；每个 hook 是一个同名 `action`，参数为表中的上下文。

| Trait | Hook | 域 | 运行时机 |
| --- | --- | --- | --- |
| `Startup` | `startup(cx: GameStart)` | simulation | 第一个 tick 之前运行一次，世界重建时再运行 |
| `FixedUpdate` | `fixed_update(frame: FixedFrame)` | simulation | 每个 tick |
| `PrePhysics` | `pre_physics(frame: FixedFrame)` | simulation | 每个 tick，在 `FixedUpdate` 之后、物理步进之前 |
| `CollisionListener` | `collision(event: CollisionEvent)` | simulation | 本 tick 新开始的每个接触，在物理步进之后 |
| `PostPhysics` | `post_physics(frame: FixedFrame)` | simulation | 每个 tick，在碰撞之后 |
| `FrameUpdate` | `frame_update(frame: RenderFrame)` | presentation | 每个渲染帧，在它欠下的 tick 之后 |
| `AudioProcess` | `audio_process(block: AudioBlock)` | realtime | 每个音频块，在音频线程上 |
| `AudioCommands` | `audio_command(command: AudioCommand)` | realtime | `send_audio` 发出的每条命令，在下一个块之前 |
| `AudioListener` | `audio_event(event: AudioEvent)` | presentation | 音频块发出的每个事件，在下一帧的 `FrameUpdate` 之前 |

模拟（simulation）hook 可以写世界，会被回放与回滚；表现（presentation）hook 只读世界、只写 `@local` state；实时（realtime）hook 不能分配内存、加锁或做没有上限的循环。`viso::game::quick` 另有 [`QuickGame`](#viso-game-quick) trait。

### 值从哪里来

| 值 | 来源 |
| --- | --- |
| `GameStart`、`FixedFrame`、`RenderFrame`、`CollisionEvent`、`AudioBlock` | hook 的参数 |
| `GameWorld`、`Physics`、`Kit` | `cx.world`、`frame.world`、`event.world`（以及 `.physics`、`.kit`） |
| `InputSnapshot` | `frame.input`、`frame.input_of(player)` |
| `EntityId` | `cx.spawn(bundle)`、`world.spawn(bundle)`、`world.create()`、查询、`event.first` |
| `Query<T>` | `world.query::<T>()` |
| `Bundle`、`Shape`、`CameraRig`…… | 它们的构造函数，通常写在 `const` 里 |

上下文 handle 是借用的：在 hook 里用，不要存进 `state`。

### 函数

| 签名 | 说明 |
| --- | --- |
| `send_audio(command: AudioCommand) -> Bool` | 把 `command` 发给音频线程上的 `AudioCommands` hook；队列（256 条）已满或没有音频线程时为 `false`。它有返回值，所以只有表现代码（`FrameUpdate`、`AudioListener`、UI）能调用它，模拟 hook 不能（`E9103`） |

### `GameStart`

`Startup.startup` 的上下文。它生成的东西在第一个 tick 之前就已存在。

| 签名 | 说明 |
| --- | --- |
| `tick() -> I64` | 启动时所在的 tick |
| `world: GameWorld` | 世界 |
| `physics: Physics` | 物理引擎的 handle |
| `kit: Kit` | kit |
| `spawn(bundle: Bundle) -> EntityId` | 生成一个实体；id 立即可用 |
| `spawn_scene(scene: Scene) -> I64` | 生成一个[场景](#viso-game-scene)：其中的实体作为实体，静态条目放进静态区块。返回场景的条目数 |

### `FixedFrame`

`FixedUpdate`、`PrePhysics`、`PostPhysics` 的上下文。

| 签名 | 说明 |
| --- | --- |
| `tick() -> I64` | tick 序号 |
| `dt() -> F64` | 固定步长，`1 / tick_rate` 秒 |
| `time() -> F64` | `tick × dt` 秒。是游戏时间，不是墙上时钟 |
| `input: InputSnapshot` | 本地玩家 0 的输入，本 tick 内冻结 |
| `players() -> I64` | 游戏的玩家数：单人为 1，联机至多 64 |
| `input_of(player: I64) -> InputSnapshot` | 玩家 `player` 的输入，`0` 到 `players() - 1` |
| `world: GameWorld` | 世界 |
| `physics: Physics` | 物理引擎的 handle |
| `kit: Kit` | kit |

### `RenderFrame`

`FrameUpdate` 的上下文。它的世界是只读的。

| 签名 | 说明 |
| --- | --- |
| `dt() -> F64` | 这一帧经过的墙上秒数 |
| `time() -> F64` | 这一帧显示的游戏时间，秒 |
| `alpha() -> F32` | 画面越过上一个 tick 的比例，`0` 到小于 `1` |
| `world: GameWorld` | 世界，即最近发布的那一份 |
| `physics: Physics` | 物理 handle，用于读取 |
| `kit: Kit` | kit；其表现调用立即执行 |
| `position(id: EntityId) -> Vec3F32` | `id` 在这一帧画出的位置，按 `alpha` 插值 |

### `CollisionEvent`

`CollisionListener.collision` 的上下文：本 tick 新开始的一个接触。

| 签名 | 说明 |
| --- | --- |
| `tick() -> I64` | 接触所在的 tick |
| `first: EntityId` | 这一对中的一个实体 |
| `second: EntityId` | 另一个 |
| `other_of(id: EntityId) -> Option<EntityId>` | `id` 是这一对之一时给出另一个，否则为 `None` |
| `world: GameWorld` | 世界 |
| `physics: Physics` | 物理 handle |
| `kit: Kit` | kit |

### `AudioBlock`

`AudioProcess.audio_process` 的上下文：一块样本，原地读写。

| 签名 | 说明 |
| --- | --- |
| `channels() -> I64` | 声道数；实时代码里可作循环上限 |
| `frames() -> I64` | 本块的帧数；可作循环上限 |
| `sample_rate() -> F64` | 每秒帧数 |
| `input(channel: I64, frame: I64) -> F32` | 一个输入样本：app 接入的麦克风听到的声音，否则为静音（[游戏音频](/zh/guide/game-audio#microphone)） |
| `write(channel: I64, frame: I64, sample: F32)` | 写一个输出样本。每块的输出开始时是静音 |
| `send(event: AudioEvent) -> Bool` | 把 `event` 排给 `AudioListener` hook；队列（256 条）已满时为 `false` |

### `GameWorld`

世界：实体、它们的组件与事件。读取看到的是上一个提交点留下的状态，加上本阶段之前的写入。写实体已有的组件是原地写入；`spawn`、`create`、`despawn`、`unset` 与新增组件是结构变化，在下一个提交点生效。写入都是 action，只能在模拟 hook 中进行。

| 签名 | 说明 |
| --- | --- |
| `query::<T>() -> Query<T>` | 对拥有 `T` 的实体的[查询](#query)：`T` 是一个组件，或至多 8 个互不相同组件的元组 |
| `set(id: EntityId, value: T)` | 设置 `id` 的组件 `T`：替换已有的，或新增 |
| `unset::<T>(id: EntityId)` | 移除 `id` 的 `T` |
| `get::<T>(id: EntityId) -> Option<T>` | `id` 的 `T`；没有或实体不存活时为 `None`。`T` 可以取自期望类型：`let h: Option<Health> = world.get(id)` |
| `has::<T>(id: EntityId) -> Bool` | `id` 是否有 `T` |
| `each::<T>() -> List<(EntityId, T)>` | 每个拥有 `T` 的实体及其值，逐个复制出来。热路径请用查询 |
| `emit(value: E)` | 发出事件 `value` |
| `events::<E>() -> List<E>` | 上一个 tick 内发出的 `E` 类型事件；每个读者对每个事件恰好看到一次 |
| `is_alive(id: EntityId) -> Bool` | `id` 是否存活。同一 session 内 id 不会复用 |
| `position(id: EntityId) -> Vec3F32` | `id` 已提交的位置 |
| `velocity(id: EntityId) -> Vec3F32` | `id` 的线速度；没有速度的物体为零 |
| `on_floor(id: EntityId) -> Bool` | 角色是否站在东西上；其他实体为 `false` |
| `has_tag(id: EntityId, tag: GameTag) -> Bool` | `id` 是否带 `tag` |
| `tagged(tag: GameTag) -> List<EntityId>` | 带 `tag` 的存活实体，按查询顺序 |
| `within(min: Vec3F32, max: Vec3F32) -> List<EntityId>` | 位于盒子 `min..=max` 之内的存活实体，按查询顺序 |
| `entities() -> List<EntityId>` | 全部存活实体，按查询顺序 |
| `spawn(bundle: Bundle) -> EntityId` | 生成一个实体；id 立即返回，组件自提交起存在 |
| `create() -> EntityId` | 一个没有组件的新实体，再用 `set` 给它组件 |
| `promote_static(at: Vec3F32) -> Option<EntityId>` | 把第一个包含 `at` 的静态盒变成位置、尺寸、模型相同的方块实体；没有盒子包含该点时为 `None` |
| `despawn(id: EntityId)` | 移除 `id` 及其全部组件 |
| `random() -> F64` | `[0, 1)` 内的带种子随机数。其状态随世界保存与回滚 |
| `random_range(low: I64, high: I64) -> I64` | `[low, high)` 内的带种子随机整数，无偏。空区间是错误 |
| `origin() -> Vec3F32` | 经过 rebase 之后，世界的 `(0, 0)` 在最初坐标中的位置 |
| `shifted() -> Vec3F32` | 本 tick 开始时所有位置移动了多少：只在 rebase 的那个 tick 不为零。把它加到 state 里保存的位置上 |
| `rebase(x: I64, z: I64)` | 在下一个 tick 开始时把原点移动 `x`、`z` 个区块；一切朝反方向移动。需要 [`[world] cell_size`](/zh/reference/viso-toml#world) |
| `recentre(at: Vec3F32, within: I64) -> Bool` | `at` 所在区块沿 `x` 或 `z` 离原点超过 `within` 个区块时，请求把它移到原点的 rebase；返回是否请求了。每个 tick 用玩家位置调用 |
| `play(id: EntityId, clip: String, speed: F32, looped: Bool, root: Bool)` | 在模拟中播放 `id` 的 glTF 模型的片段 `clip`：从头开始，速度 `speed`，`looped` 时循环；`root` 时片段的根运动移动 `id`。模型需要已注册的骨架 |
| `stop_clip(id: EntityId)` | 停止 `id` 正在播放的片段 |
| `node_at(id: EntityId, node: String) -> Vec3F32` | `id` 的模型的节点 `node` 在当前姿势下的世界位置 |

### `Query`

`Query<T>`，由 `world.query::<T>()` 得到。过滤方法返回更窄的查询。用 `for (id, t) in query { … }` 迭代：`t` 直接从列读取；循环体只由 `let`、`if` 和 `world.set(id, …)` 组成时，按 `update` 运行。

| 签名 | 说明 |
| --- | --- |
| `with::<C>() -> Query<T>` | 只要同时有 `C` 的实体 |
| `without::<C>() -> Query<T>` | 只要没有 `C` 的实体 |
| `tagged(tag: GameTag) -> Query<T>` | 只要带 `tag` 的实体；链式调用时要求带上每个给出的 tag |
| `changed() -> Query<T>` | 只要自本 system 上次运行以来值变了的行 |
| `within(min: Vec3F32, max: Vec3F32) -> Query<T>` | 只要位于盒子 `min..=max` 之内的实体 |
| `all_regions() -> Query<T>` | 每个区域的行，而不只是活跃区域的 |
| `count() -> I64` | 匹配的行数 |
| `rows() -> List<(EntityId, T)>` | 匹配的行，复制出来 |
| `update(f: Fn(T) -> U)` | 对每行调用 `f`，写回它返回的东西：`T` 中的一个组件，或其中几个组成的元组。`f` 必须是纯的（不写世界、不写 state、不发事件），按列循环运行 |

::: details 内部：`cursor` 与 `QueryCursor`
对查询的 `for` 循环编译成这些。列出来只为完整，游戏不直接调用。

| 签名 | 说明 |
| --- | --- |
| `cursor(codes: List<I64>) -> QueryCursor<T>` | 遍历查询各行的游标 |

`QueryCursor<T>`：

| 签名 | 说明 |
| --- | --- |
| `next() -> T` | 下一行 |
| `set(world: GameWorld, id: EntityId, part: I64, value: T)` | 写该行的一个组件 |
| `put1(world: GameWorld, id: EntityId, part: I64, f0: T)` | 写一个字段 |
| `put2(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T)` | 写两个字段 |
| `put3(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T)` | 写三个字段 |
| `put4(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T)` | 写四个字段 |
| `put5(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T)` | 写五个字段 |
| `put6(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T, f5: T)` | 写六个字段 |
| `put7(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T, f5: T, f6: T)` | 写七个字段 |
| `put8(world: GameWorld, id: EntityId, part: I64, f0: T, f1: T, f2: T, f3: T, f4: T, f5: T, f6: T, f7: T)` | 写八个字段 |
:::

### `EntityId`

指称一个实体的值：槽位加代数，用 `==` 比较，可以随意保存。它没有方法。过期的 id 不会指向后来的实体；用 `world.is_alive(id)` 检查。

### `Bundle`

描述要生成什么的值：物体、组件、位置与外观。写在 `const` 里，交给 `spawn`。

| 签名 | 说明 |
| --- | --- |
| `Bundle::player() -> Bundle` | 玩家大小的角色，0.8 × 1.8 × 0.8 |
| `Bundle::empty() -> Bundle` | 没有物体也没有组件。加上 `.at(…)` 和 `.sprite(…)` 就是不参与碰撞的装饰 |
| `Bundle::prefab(prefab: Prefab) -> Bundle` | 现成的 [`Prefab`](#prefab) |
| `Bundle::character(size: Vec3F32) -> Bundle` | 整体尺寸为 `size` 的行走物体 |
| `Bundle::block(size: Vec3F32) -> Bundle` | 静态盒 |
| `Bundle::sensor(size: Vec3F32) -> Bundle` | 触发盒：报告接触，不挡任何东西 |
| `Bundle::rigid(shape: Shape) -> Bundle` | 动态刚体 |
| `Bundle::kinematic(shape: Shape) -> Bundle` | 由游戏移动的物体；它会推开别的物体 |
| `Bundle::fixed(shape: Shape) -> Bundle` | 任意形状的静态物体 |
| `bullet() -> Bundle` | 对运动物体也做连续碰撞，给飞得快的东西 |
| `one_way() -> Bundle` | 只有从上方是实心的：可以从下面跳上去的平台 |
| `decor() -> Bundle` | 只画出来，作为静态条目：没有东西与它碰撞、在它上面行走或绕它寻路 |
| `Bundle::joint(kind: JointKind, a: EntityId, b: EntityId) -> Bundle` | `a` 与 `b` 之间的关节实体，锚点为 `.at(…)`，不给时为两者中心的中点 |
| `Bundle::pin(kind: JointKind, a: EntityId) -> Bundle` | `a` 与世界之间的关节，锚点为 `.at(…)`，不给时为 `a` 的中心 |
| `axis(axis: Vec3F32) -> Bundle` | 铰链或轮子的转轴，或滑块的滑动方向；默认 `y` |
| `limits(lower: F32, upper: F32) -> Bundle` | 关节限位：铰链的角度与球关节的锥角（`upper`）为度，滑块、轮子悬挂与距离为米 |
| `motor(speed: F32, force: F32) -> Bundle` | 以 `speed`（度或米每秒）驱动关节，力至多 `force`（牛，转动时为牛·米）；`force > 0` 时启用 |
| `spring(hertz: F32, damping: F32) -> Bundle` | 给关节加 `hertz` 的弹簧，阻尼 `damping`（1 为临界）；`hertz > 0` 时启用。焊接变为软焊 |
| `density(density: F32) -> Bundle` | 碰撞体的密度，kg/m³ |
| `friction(friction: F32) -> Bundle` | 碰撞体的摩擦 |
| `bounce(bounce: F32) -> Bundle` | 碰撞体的弹性，0 为不弹，1 为完全反弹 |
| `Bundle::of(value: T) -> Bundle` | 只含一个组件的 bundle |
| `with(value: T) -> Bundle` | 加上组件 `value` |
| `turn(axis: Vec3F32, degrees: F32) -> Bundle` | 在已有旋转之后，绕 `axis` 转 `degrees` |
| `at(at: Vec3F32) -> Bundle` | 把中心放在 `at` |
| `scale(scale: F32) -> Bundle` | 绘制时（连同子实体）绕中心缩放；碰撞体保持原尺寸。至少 0.01 |
| `tag(tag: GameTag) -> Bundle` | 加一个 tag |
| `model(model: Model) -> Bundle` | 画成 kit 的 [`Model`](#model) |
| `asset(asset: ModelAsset) -> Bundle` | 画成 glTF 模型 `asset("….glb")`；资源载入前显示它的 kit 模型 |
| `sprite(sprite: Sprite) -> Bundle` | 在正交视图中画成 [`Sprite`](#sprite)；在 3D 场景中除非另给模型，否则不画 |
| `key(key: SceneKey) -> Bundle` | 稳定键，世界重建时按它找到这个实体 |

### `GameTag`

包没有派生 tag 时使用的默认 tag。tag 是位：一个实体可以带任意多个。

| 变体 | 含义 |
| --- | --- |
| `player` | 玩家 |
| `enemy` | 敌人 |
| `ally` | 友方 |
| `coin` | 金币 |
| `pickup` | 可拾取物 |
| `hazard` | 会伤人的东西 |
| `goal` | 终点 |
| `projectile` | 抛射物 |
| `platform` | 可站立的平台 |
| `trigger` | 触发区域 |

### `InputSnapshot`

一名玩家的输入，在一个 tick 内冻结。一次按下只在恰好一个 tick 中显示为 `pressed`，不论一帧运行多少个 tick。

| 签名 | 说明 |
| --- | --- |
| `pressed(action: Action) -> Bool` | `action` 是否自上一个 tick 以来被按下 |
| `released(action: Action) -> Bool` | `action` 是否自上一个 tick 以来被松开 |
| `held(action: Action) -> Bool` | `action` 是否按住 |
| `axis(axis: InputAxis) -> F32` | 一个轴：`move_x`、`move_z`、`look_x`、`look_y`、扳机（`0..=1`）、`steering`、`gas`、`brake`、`clutch`、`roll`、`pitch`、`yaw` 与 `throttle` |
| `move_axes() -> MoveAxes` | 移动向量：按键加上越过死区的摇杆，长度不超过 1 |

### `MoveAxes`

移动向量，由 `input.move_axes()` 得到。

| 签名 | 说明 |
| --- | --- |
| `x: F32` | 向右 |
| `y: F32` | 向前 |
| `length() -> F32` | 长度，`0` 到 `1` |
| `relative_to(yaw: F64) -> MoveAxes` | 按偏航 `yaw` 度的相机转过后的向量，`yaw` 直接取 `CameraRig` 的偏航：向前即沿相机的视向 |

### `Cooldown`

一个值：发射前就绪，发射后要过一个周期才再就绪。存在 `state` 里。

| 签名 | 说明 |
| --- | --- |
| `Cooldown::new(period: Ticks) -> Cooldown` | 周期为 `period`、初始就绪的冷却 |
| `ready(tick: I64) -> Bool` | 在 `tick` 时是否就绪 |
| `fire(tick: I64) -> Cooldown` | 在 `tick` 发射：`period` 之后再次就绪 |
| `remaining(tick: I64) -> I64` | 距离就绪还有几个 tick，就绪时为 0 |

### `TickTimer`

一个值：每个周期到期一次，相位锁定在 tick 0。

| 签名 | 说明 |
| --- | --- |
| `TickTimer::every(period: Ticks) -> TickTimer` | 每 `period` 到期一次，首次在 tick `period` |
| `due(tick: I64) -> Bool` | 在 `tick` 时是否到期 |
| `rearm(tick: I64) -> TickTimer` | 下次到期点推到 `tick` 之后的第一个周期整倍数，迟到的检查既不漂移也不重复触发；未到期时不变 |
| `remaining(tick: I64) -> I64` | 距离到期还有几个 tick，到期时为 0 |

### Derive

| Derive | 用在 | 作用 |
| --- | --- | --- |
| `@derive(Component)` | record | 成为组件类型。字段类型为 `Bool`、`I32`、`I64`、`U32`、`U64`、`F32`、`F64`、`EntityId`、`Vec2F32`、`Vec3F32`、`Vec4F32`、`QuatF32`、无 payload 的 enum、`ModelAsset` 或 `SoundAsset`。没有字段的 record 是一种类别，供 `with`/`without` 过滤 |
| `@derive(Event)` | record | 成为事件类型，用 `world.emit` 发出，用 `world.events::<E>()` 读取。字段类型同上 |
| `@derive(GameTag)` | 无 payload 的 enum | 成为包的 tag，取代 `viso::game::GameTag`。每个包一个，至多 64 个变体 |
| `@derive(AudioCommand)` | enum | 成为 `send_audio` 发往音频线程的消息。每个包一个；payload 只能是数值、`Bool`、`Char`、无 payload 的 enum 以及由它们组成的 record 或元组，展平后至多 16 个 token |
| `@derive(AudioEvent)` | 无 payload 的 enum | 成为 `block.send` 发回的消息。每个包一个 |

### `GameViewport`

画出游戏世界的 widget。它填满自己的盒子；在它上面按一下，键盘就交给游戏。

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `camera` | `Option<CameraRig>` | 视口自己的 rig；`None`（缺省）时显示 `kit.camera` 设置的相机 |
| `light_pass` | `Shader` | 画面在泛光之前经过的 shader。见 [Shader](/zh/guide/shaders) |
| `display_pass` | `Shader` | 画面在显示时经过的 shader |

## `viso::game::physics`

物理引擎的接口：同样的调用驱动 `arcade`、`rigid` 与 `planar`。写入原地进行，按 system 顺序累加；读取看到的是上一次提交留下的物体。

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

由 `cx.physics`、`frame.physics` 或 `event.physics` 得到。

| 签名 | 说明 |
| --- | --- |
| `walk(id: EntityId, x: F32, z: F32)` | 把 `(x, z)` 加到角色本 tick 的行走速度上，m/s；其他物体不会行走 |
| `jump(id: EntityId, speed: F32)` | 把 `speed` 加到角色本 tick 的起跳上，m/s 向上 |
| `teleport(id: EntityId, at: Vec3F32)` | 把 `id` 放到 `at` 并静止；画面不在这次跳变之间插值 |
| `impulse(id: EntityId, v: Vec3F32)` | 推 `id`：动态物体的速度改变 `v` 除以质量，其他物体改变 `v` |
| `twist(id: EntityId, v: Vec3F32)` | 把 `v` 加到 `id` 的角速度上，弧度每秒 |
| `position(id: EntityId) -> Vec3F32` | `id` 的位置 |
| `rotation(id: EntityId) -> QuatF32` | `id` 的旋转 |
| `velocity(id: EntityId) -> Vec3F32` | `id` 的线速度，m/s |
| `spin(id: EntityId) -> Vec3F32` | `id` 的角速度，弧度每秒 |
| `on_floor(id: EntityId) -> Bool` | 角色是否站在东西上 |
| `raycast(from: Vec3F32, to: Vec3F32) -> Option<PhysicsHit>` | 从 `from` 到 `to` 的线段上最近的命中；什么也没打到或两点相同时为 `None` |
| `shapecast(half: Vec3F32, from: Vec3F32, to: Vec3F32) -> Option<PhysicsHit>` | 半尺寸为 `half` 的盒子从 `from` 扫到 `to` 时最近的命中 |
| `overlap(half: Vec3F32, at: Vec3F32) -> List<EntityId>` | 物体与以 `at` 为中心、半尺寸为 `half` 的盒子重叠的实体 |

### `PhysicsHit`

投射返回的 record。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `entity` | `Option<EntityId>` | 命中的物体；静态几何为 `None` |
| `point` | `Vec3F32` | 命中点，在表面上 |
| `normal` | `Vec3F32` | 命中面的法线，指向面外 |
| `distance` | `F32` | 命中点沿射线或扫掠的距离 |

### `Shape`

指定物体碰撞形状的 record，用于 `Bundle::rigid`、`kinematic` 与 `fixed`。

| 签名 | 说明 |
| --- | --- |
| `Shape::hull(model: ModelAsset) -> Shape` | 模型几何的凸包 |
| `Shape::mesh(model: ModelAsset) -> Shape` | 模型的三角形，用于静态或运动学物体；运动的物体碰撞它们的凸包 |
| `Shape::height_field(model: ModelAsset) -> Shape` | 模型的高度场，用于静态物体 |
| `Shape::field(model: ModelAsset) -> Shape` | 模型的距离场：静态或运动学物体碰撞其表面，运动的物体碰撞其凸包 |
| `Shape::cuboid(size: Vec3F32) -> Shape` | 整体尺寸为 `size` 的盒子 |
| `Shape::ball(radius: F32) -> Shape` | 球 |
| `Shape::capsule(radius: F32, height: F32) -> Shape` | 直立胶囊，整体高 `height`（含两端半球），至少与其宽度相等 |

四种模型形状使用宿主在 Rust 中为该资源注册的几何；注册之前按单位盒碰撞。`arcade` 把所有形状都按包围盒碰撞。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `kind` | `I64` | 哪种形状：0 盒子、1 球、2 胶囊、3 凸包、4 网格、5 高度场、6 距离场 |
| `half` | `Vec3F32` | 包围盒的半尺寸 |
| `asset` | `I64` | 几何所属的资源，0 为无 |

### `JointKind`

| 变体 | 含义 |
| --- | --- |
| `hinge` | 绕轴转动 |
| `ball` | 绕锚点任意方向转动 |
| `distance` | 保持两物体的距离 |
| `weld` | 把两者固定在一起 |
| `slider` | 沿轴滑动 |
| `wheel` | 在带弹簧的轮轴上绕轴旋转 |
| `motor` | 驱动两者趋向彼此的姿态 |

## `viso::game::session`

视图以 `game` 读取它的根所运行的游戏。不需要 import；见 [HUD 与画面](/zh/guide/game#hud-与画面)。

| 读取 | 类型 | 说明 |
| --- | --- | --- |
| `game.is_paused()` | `Bool` | 游戏是否暂停 |
| `game.tick()` | `I64` | 游戏的 tick |

你的 system 里的 `@query` 函数也这样读取：`game.score()`。

### 函数

| 签名 | 说明 |
| --- | --- |
| `pause()` | 在下一帧暂停游戏。`FrameUpdate` 照常运行 |
| `resume()` | 让它继续运行 |

## `viso::game::quick`

把整个游戏写成一个有两个 hook 的 system。它与 `Startup` + `FixedUpdate` 走同一个时钟、读同样的输入、以同样的方式快照，所以拆成完整的 system 时计算结果不变。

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

| Trait | Hook | 相当于 |
| --- | --- | --- |
| `QuickGame` | `start(cx: QuickStart)` | 一个 `Startup` hook |
| | `fixed(frame: QuickFrame)` | 一个 `FixedUpdate` hook |

### `QuickStart`

| 签名 | 说明 |
| --- | --- |
| `tick() -> I64` | 启动时所在的 tick |
| `world: GameWorld` | 世界 |
| `physics: Physics` | 物理 handle |
| `kit: Kit` | kit |
| `spawn(bundle: Bundle) -> EntityId` | 生成一个实体；它在第一个 tick 之前就已存在 |

### `QuickFrame`

| 签名 | 说明 |
| --- | --- |
| `tick() -> I64` | tick 序号 |
| `dt() -> F64` | 固定步长，秒 |
| `time() -> F64` | `tick × dt` 秒 |
| `input: InputSnapshot` | 玩家 0 在本 tick 的输入 |
| `players() -> I64` | 游戏的玩家数 |
| `input_of(player: I64) -> InputSnapshot` | 玩家 `player` 的输入 |
| `world: GameWorld` | 世界 |
| `physics: Physics` | 物理 handle |
| `kit: Kit` | kit |

## `viso::game::scene`

以 `.vs` 常量写出的关卡内容。场景按顺序列出要生成的东西；`cx.spawn_scene(SCENE)` 把其中的实体生成为实体，把静态条目放进它们所在的静态区块，那里每个 tick 不产生开销。构造方法都是 `@const`；往场景里添加会得到一个新场景。见[搭建世界](/zh/guide/game-world)。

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

| 签名 | 说明 |
| --- | --- |
| `Scene::new() -> Scene` | 空场景 |
| `entity(bundle: Bundle, key: SceneKey) -> Scene` | 带稳定键的实体；世界重建时，新世界中该键的实体接过运行中那个实体的位置与运动。同一个键用两次是错误 |
| `prefab(prefab: Prefab, at: Vec3F32) -> Scene` | 一个 kit prefab，作为实体 |
| `static_mesh(prefab: Prefab, at: Vec3F32) -> Scene` | 一个静态 prefab（`wall`、`platform`、`tree`、`rock` 或 `barrel`），作为静态几何，不是实体 |
| `static_box(at: Vec3F32, size: Vec3F32) -> Scene` | 一个静态盒 |
| `static_model(model: ModelAsset, at: Vec3F32, size: Vec3F32) -> Scene` | 尺寸为 `size`、画成 glTF 模型的静态盒 |
| `scatter(prefab: Prefab, centre: Vec3F32, area: Vec3F32, count: I64, seed: I64, reach: F32) -> Scene` | 在 `centre` 周围的 `area`（`x` 宽、`z` 深）内撒 `count`（0 到 65536）个静态 prefab 的副本，立在地形上，朝向与 0.8–1.2 的缩放由 `seed` 决定。只画出来，只在相机 `reach` 米内绘制 |
| `terrain(terrain: Terrain) -> Scene` | [`Terrain`](#terrain) 的平滑表面，作为高度瓦片 |
| `sculpt(at: Vec3F32, radius: F32, height: F32) -> Scene` | 把场景地形在 `at`（取其 `x`、`z`）周围 `radius` 内抬高至多 `height`，为负时压低 |
| `tree(at: Vec3F32, height: F32, seed: I64) -> Scene` | 一棵生成的树，`height` 在 `(0, 40]`；只有树干参与碰撞 |
| `interior(at: Vec3F32, size: Vec3F32, rooms: I64, seed: I64) -> Scene` | 地板、外墙与至多 `rooms`（1–64）个带门的房间，每个房间都可到达。至少 3 m 宽、2 m 高 |
| `building(at: Vec3F32, size: Vec3F32, storeys: I64, rooms: I64, seed: I64) -> Scene` | 1–8 层的建筑，每层高 `size.y`（至少 2.4 m），各有至多 `rooms`（1–64）个房间，带楼梯间与坡屋顶 |
| `roads(points: List<Vec3F32>, width: F32, seed: I64) -> Scene` | 以最短路网连接 2 到 256 个点、宽 `width`（1–20 m）的道路 |
| `river(terrain: Terrain, from: Vec3F32, to: Vec3F32, width: F32, depth: F32, seed: I64) -> Scene` | 横穿 `terrain` 开出的河，按 `seed` 蜿蜒，宽 1–50 m、深 0.2–20 m。水是装饰：它对游泳者做什么由游戏决定 |
| `tiles(sheet: Sprite, corner: Vec3F32, size: F32, rows: List<String>, solid: String, one_way: String) -> Scene` | 竖立在 `x`–`y` 平面的瓦片地图，左上角在 `corner`，每格 `size` 米。每个字符是一格：`0`–`9`、`a`–`z`、`A`–`Z` 为第 0–61 格，`.` 或空格为空。`solid` 中字符的连续段成为盒子，`one_way` 中的成为单向盒 |
| `ground_tiles(sheet: Sprite, corner: Vec3F32, size: F32, rows: List<String>, solid: String) -> Scene` | 平铺在 `x`–`z` 平面的瓦片地图 |
| `include(other: Scene) -> Scene` | 加入 `other` 的条目 |

### `SceneKey`

一个值：场景对象的稳定键，即其名字的 64 位哈希，在每个平台、每次构建中都相同。

| 签名 | 说明 |
| --- | --- |
| `SceneKey::new(name: String) -> SceneKey` | 名为 `name` 的键 |

## `viso::game::kit`

kit：地形、模型、行为、相机、特效、声音等等，由 `cx.kit`、`frame.kit` 或 `event.kit` 得到。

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

每个 kit 方法属于一层：

- **模拟**：`terrain`、`sprite`、`sprite_frame`、`rope`、`carve`、`voxels`、`voxel`、`ragdoll`、`unragdoll`、`vehicle`、`facing`，以及行为 `wander`、`chase`、`patrol`、`idle`、`go_to`、`arrived`、`path`、`drive`。它们写的是普通的世界命令，随世界保存、回滚与回放，在每个目标上结果一致。
- **表现**：其余所有方法。它们永远不会反过来影响模拟，也不返回值。在模拟 hook 中调用时，作为命令在该 tick 之后交付（hook 出错则丢弃，回放时不重复交付）；在 `FrameUpdate` 中调用时立即执行。大多数设置一直保持，直到再次设置。

#### 世界与物体

模拟。

| 签名 | 说明 |
| --- | --- |
| `terrain(terrain: Terrain) -> I64` | 把 [`Terrain`](#terrain) 铺成静态方块：地面（顶面在 `y = 0`）与台阶状的丘陵。返回方块数。带固定 `sun` 的地形在这里是错误，请交给 `Scene.terrain` |
| `sprite(id: EntityId, sprite: Sprite)` | 替换 `id` 的精灵 |
| `sprite_frame(id: EntityId, cell: I64, flip: Bool)` | 让 `id` 的精灵停在图表的第 `cell` 格，`flip` 时左右镜像；格子越出图表或 `id` 没有精灵时跳过 |
| `rope(a: EntityId, b: EntityId, links: I64, radius: F64, color: Vec3F32) -> List<EntityId>` | 从 `a` 到 `b` 的绳子：`links`（1–64）节半径 `radius`（至多 1 m）的胶囊，用球关节相连，画成一根平滑的管子。返回各节，`a` 端在前 |
| `carve(target: EntityId, op: CarveOp, shape: Model, at: Vec3F32, size: Vec3F32) -> EntityId` | 用中心在 `at`、整体尺寸 `size` 的 `shape`（`cube`、`sphere`、`capsule`、`cylinder`、`cone` 或 `wedge`）切 `target` 画出的模型。碰撞体不变。返回这次挖切的实体，`target` 不在时为不存活的 id |
| `voxels(cell: F64, ground: F64) -> EntityId` | 把世界的地形变成可编辑的体素场，每格 `cell` 米（0.05–16），高度 `ground` 以下为实心。返回持有它的实体 |
| `voxel(op: VoxelOp, shape: VoxelShape, at: Vec3F32, size: Vec3F32, material: I64) -> EntityId` | 编辑体素地形：在中心 `at`、尺寸 `size` 的 [`VoxelShape`](#voxelshape) 上施加 [`VoxelOp`](#voxelop)，材质 `material`（0–255：泥、草、石、沙、雪、黏土、木、灰，之外为白）。返回这次编辑的实体 |
| `ragdoll(id: EntityId, push: Vec3F32) -> List<EntityId>` | 把带蒙皮的 glTF 实体变成至多 24 个刚体组成的布娃娃，按它原来的运动加上 `push`（m/s）起步。返回各刚体，根在前。已经是布娃娃时只施加推力 |
| `unragdoll(id: EntityId, seconds: F64)` | 让布娃娃在根所在处站起、静止，在 `seconds` 秒内混回动画 |
| `vehicle(id: EntityId, wheels: Wheels)` | 把动态物体挂在四个射线 [`Wheels`](#wheels) 上，由刚体引擎驱动。再调用一次就换轮 |
| `facing(id: EntityId) -> Vec3F32` | `id` 的朝向，`(x, 0, z)` |

#### 行为

模拟。行为每个 tick 引导角色的行走，直到被另一个行为取代；`despawn` 时结束。见[角色](/zh/guide/game-characters)。

| 签名 | 说明 |
| --- | --- |
| `wander(id: EntityId, range: F64, speed: F64, pause: Ticks)` | 围绕 hook 提交时 `id` 所在处游荡：以 `speed` 走到 `range` 内的随机点，停 `pause`，再选下一个点 |
| `chase(id: EntityId, tag: GameTag, range: F64, speed: F64)` | 追逐 `range` 内最近的带 `tag` 的实体 |
| `patrol(id: EntityId, route: List<Vec3F32>, speed: F64)` | 循环走过各航点，至多 256 个 |
| `idle(id: EntityId)` | 停止任何行为、驾驶或寻路 |
| `go_to(id: EntityId, goal: Vec3F32, speed: F64)` | 沿导航网格上找到的路径走到 `goal` |
| `arrived(id: EntityId) -> Bool` | `id` 是否没有在走路径：已到达、已尽量靠近，或从未出发 |
| `path(from: Vec3F32, to: Vec3F32) -> List<Vec3F32>` | 位于 `from` 的角色走到 `to` 的路径，即 `from` 之后的各航点；两端附近都没有可走表面时为空 |
| `drive(id: EntityId, throttle: F64, steer: F64)` | 像开车一样驾驶 `id`，朝它面向的方向：本 tick 的油门与转向累加后限制在 `-1..=1`。挂了 `vehicle` 轮子的物体驱动其轮子 |

#### 相机

表现。

| 签名 | 说明 |
| --- | --- |
| `camera(rig: CameraRig)` | 从现在起跟随该 [`CameraRig`](#camerarig)，从相机当前位置缓动过去 |
| `shake(strength: F64, seconds: F64)` | 让相机抖动至多 `strength` 米（0–4），持续 `seconds`（0–5），逐渐减弱；更强的抖动取代较弱的 |

#### 改键

表现。改动在帧末生效，并跨启动保存；tape 与回放记录的是动作，不受影响。

| 签名 | 说明 |
| --- | --- |
| `rebind(action: Action, key: Key)` | 把 `key` 绑给 `action`，并从其他动作上拿走它 |
| `rebind_pad(action: Action, button: PadButton)` | 把一个手柄按钮绑给 `action` |
| `reset_bindings()` | 恢复为包的 `InputMap` |

#### 粒子与特效

表现。

| 签名 | 说明 |
| --- | --- |
| `burst(kind: Particle, at: Vec3F32, count: I64)` | 在 `at` 迸发 `count` 个粒子（至多 256） |
| `emit(id: EntityId, kind: Particle)` | `id` 存活期间从它身上持续发射粒子；至多 64 个发射器，超出时最早的停止 |
| `stop_emit(id: EntityId)` | 停止 `id` 的发射器；已发出的粒子走完自己的寿命 |
| `effect(id: EntityId, effect: Effect)` | `id` 在其绘制位置散发的 GPU 特效，取代它原有的特效；至多 256 个 |
| `stop_effect(id: EntityId)` | 停止 `id` 的特效 |

#### 景物与光照

表现。见 [3D 效果](/zh/guide/game-3d)。

| 签名 | 说明 |
| --- | --- |
| `water(level: F64, swell: F64)` | 高度 `level` 处的开阔水面，从平静如镜（`swell` 0）到开阔海面（1） |
| `clear_water()` | 去掉水面 |
| `grass(layer: I64, density: F64, height: F64)` | 长在地形 splat 图层 `layer`（0–3）上的草：每平方米至多 `density` 根（不超过 400），每根高 `height`（不超过 4 m） |
| `clear_grass()` | 去掉草 |
| `trample(id: EntityId)` | `id` 站立处的草向两边分开；至多 8 个实体，超出时最早的失效 |
| `untrample(id: EntityId)` | `id` 不再分开草 |
| `mist(at: Vec3F32, half: Vec3F32, density: F64, color: Vec3F32)` | 中心在 `at`、半尺寸为 `half` 的雾盒，每米密度 `density`；至多 8 个，超出时最早的移除 |
| `clear_mist()` | 去掉雾 |
| `sky(sun: Vec3F32, stars: F64)` | 物理天空，太阳朝向 `sun`，日落后显示 `stars`（0–1）的星星。它照亮世界 |
| `clear_sky()` | 恢复视口自己的天空 |
| `atmosphere(air: Atmosphere)` | 空气的样子：雾与天空。见 [`Atmosphere`](#atmosphere) |
| `clear_atmosphere()` | 恢复视口自己的空气 |
| `precipitation(p: Precipitation)` | 相机周围的雨雪。见 [`Precipitation`](#precipitation) |
| `wind(wind: Vec3F32)` | 风，m/s，至多 100。它吹动雨雪与布 |
| `reflections(strength: F64)` | 光滑表面上的屏幕空间反射，0（无）到 1 |
| `bounce(strength: F64)` | 光落到物体上后的反弹光，0 到 1 |
| `shafts(strength: F64)` | 透过空气看到的光（光柱、被照亮的雾），0 到 1 |
| `auto_exposure(on: Bool)` | 曝光是否像人眼一样随画面亮度变化 |
| `light(id: EntityId, color: Vec3F32, intensity: F64, range: F64)` | 跟随 `id` 的点光，照到 `range` 米，取代它原有的灯；实体移除时随之熄灭。至多 256 盏，画出视野内最亮的 16 盏 |
| `cone(id: EntityId, direction: Vec3F32, inner_deg: F64, outer_deg: F64)` | 把 `id` 的灯变成朝 `direction` 的聚光；参数为半角，外锥至多 89°，内锥至多外锥 |
| `light_at(at: Vec3F32, color: Vec3F32, intensity: F64, range: F64)` | 固定在 `at` 的点光 |
| `unlight(id: EntityId)` | 熄灭 `id` 的灯 |
| `clear_lights()` | 熄灭所有灯 |
| `casting(id: EntityId, on: Bool)` | `id` 的点光是否投射阴影。聚光总是投射 |
| `ambient(color: Vec3F32)` | 平面视图中灯照不到之处的光；白色或更亮为全亮（不画光照图） |
| `finish(id: EntityId, finish: Finish)` | `id` 表面的材质。见 [`Finish`](#finish) |

#### 头顶条与标签

表现。各自跟随其实体、朝向相机，随实体一起消失。每种至多 256 个。

| 签名 | 说明 |
| --- | --- |
| `bar(id: EntityId, height: F64, fraction: F64, color: Vec3F32)` | `id` 上方 `height` 米处的条（血条、进度），以 `color` 填充 `fraction`（0–1），取代它原有的条；会被墙挡住 |
| `unbar(id: EntityId)` | 去掉 `id` 的条 |
| `label(id: EntityId, text: String, height: F64, size: F64, color: Vec3F32)` | `id` 上方 `height` 米处、高 `size` dp 的文字 `text`，取代它原有的标签 |
| `unlabel(id: EntityId)` | 去掉 `id` 的标签 |

#### 动画与挂接

表现。动画在视图中运行；瞄准要求实体先被 `animate`。见[角色](/zh/guide/game-characters)。

| 签名 | 说明 |
| --- | --- |
| `animate(id: EntityId, graph: AnimGraph)` | 按 [`AnimGraph`](#animgraph) 驱动 `id` 的模型；图不变时保留其参数。至多 4096 个实体 |
| `anim_param(id: EntityId, name: String, value: F64)` | 设置 `id` 的图的参数 `name`。`id` 没有动画或图里没有该参数时是错误 |
| `unanimate(id: EntityId)` | 停止 `id` 的动画：按静止姿势绘制 |
| `look_at(id: EntityId, node: String, at: Vec3F32)` | 让节点 `node`（头、眼睛、炮塔）转向 `at` |
| `look_along(id: EntityId, node: String, above: I64, at: Vec3F32)` | 同 `look_at`，转动由它上方的 `above`（0–8）个节点分担，如脊椎 |
| `reach(id: EntityId, node: String, at: Vec3F32)` | 弯曲 `node` 的两级父节点，使它够到 `at`（手臂、腿） |
| `reach_toward(id: EntityId, node: String, at: Vec3F32, pole: Vec3F32)` | 同 `reach`，中间关节朝 `pole` 弯曲 |
| `aim_weight(id: EntityId, node: String, weight: F32)` | 对 `node` 的瞄准弯曲多少，0 到 1 |
| `unaim(id: EntityId)` | 放开 `id` 的所有瞄准。每个实体至多 8 个 |
| `attach(id: EntityId, to: EntityId, socket: String)` | 把 `id` 画在 `to` 的模型的节点 `socket` 上：手里的剑。不能挂到自己身上 |
| `detach(id: EntityId)` | 把 `id` 重新画在它自己的位置 |

#### 画面

表现。画面的后期处理与调色。颜色为线性 RGB；每项设置一直保持，直到再次设置。

| 签名 | 说明 |
| --- | --- |
| `post(level: String)` | 画面经过的处理：`"auto"`（目标平台自己的）、`"off"`、`"smooth"`（平滑边缘）、`"glow"`（泛光加平滑）或 `"temporal"`（泛光，跨帧平滑边缘） |
| `look(name: String)` | 预设调色：`"none"`、`"film"`、`"noir"` 或 `"ink"`。它会替换下面的每一项设置 |
| `tone_curve(name: String)` | 色调曲线：`"neutral"`、`"aces"`、`"agx"`、`"filmic"`、`"reinhard"` 或 `"linear"` |
| `grade(exposure: F32, contrast: F32, saturation: F32)` | 在曲线之前加的曝光档数；对比度与饱和度，1 为不变 |
| `white_balance(temperature: F32, tint: F32)` | 大于 0 更暖、更偏品红；各在 `-1..=1` |
| `vignette(strength: F32)` | 四角压暗多少，0 到 1 |
| `film_grain(strength: F32)` | 胶片颗粒，0 为无 |
| `aberration(amount: F32)` | 红蓝向边缘分离多远 |
| `fade(color: Vec3F32, amount: F32)` | 画面向 `color` 淡化，0 到 1 |
| `zoom(zoom: F32)` | 绕中心放大，1 为不变 |
| `focus(distance: F32, range: F32, blur: F32)` | 景深：对焦距离、两侧保持清晰的范围，以及最大模糊占画面高度的比例（0 为无） |
| `outlines(width: F32, color: Vec3F32, creases: Bool)` | 沿轮廓画宽 `width` 点的描边（0 为无），`creases` 时折痕也画 |
| `motion_blur(shutter: F32)` | 拖影覆盖一帧运动的比例，0 到 1 |
| `glow_tint(color: Vec3F32)` | 泛光叠加的颜色；白色为不变 |
| `lut(table: LookAsset, amount: F32)` | 最后用颜色查找表 `asset("….cube")` 调色，程度 `amount`（0–1） |
| `letterbox(height: F32)` | 上下的黑边，各占画面高度的比例，0 到 0.5 |

#### 软体与碎块

表现：模拟从不读取它们。

| 签名 | 说明 |
| --- | --- |
| `debris(at: Vec3F32, count: I64, size: F64, speed: F64, color: Vec3F32)` | 抛出 `count`（1–256）块约 `size` 大小的碎块，速度至多 `speed` m/s；它们翻滚、在地面上弹跳，然后缩小消失。同时至多 1024 块 |
| `jelly(id: EntityId, radius: F64, color: Vec3F32)` | 挂在 `id` 上、半径 `radius`（至多 4 m）的晃动软球，取代它原有的软体道具 |
| `cloth(id: EntityId, width: F64, height: F64, color: Vec3F32)` | 从 `id` 挂下、至多 4 × 6 m 的布，上沿钉住，随风飘动，取代它原有的软体道具 |
| `drop_soft(id: EntityId)` | 去掉 `id` 的软体道具。同时至多 16 个 |

#### 过场

表现。[`Sequence`](#sequence) 在自己的时钟上随帧运行。

| 签名 | 说明 |
| --- | --- |
| `sequence(sequence: Sequence)` | 从头播放 `sequence`，取代正在播放的 |
| `cast(role: String, id: EntityId)` | 从现在起，在播放的过场中让 `id` 扮演 `role` |
| `seek_sequence(seconds: F32)` | 把正在播放的过场移到第 `seconds` 秒；途经的声音、抖动与字幕被跳过 |
| `skip_sequence()` | 让正在播放的过场按其结局结束 |

#### 声音与音乐

表现。声音资源是用 `asset("…")` 命名的 WAV、MP3、FLAC 或 Ogg 文件。声音在总线上播放：`master`、`sfx`（未路由到别处的一切）、`music`，以及游戏自己命名的总线，共至多 16 条。见[游戏音频](/zh/guide/game-audio)。

| 签名 | 说明 |
| --- | --- |
| `sound(sfx: Sfx)` | 一个合成的 [`Sfx`](#sfx) |
| `sound_at(sfx: Sfx, at: Vec3F32)` | 放在 `at` 的 `Sfx`：按它相对相机的位置做声像、衰减与闷化 |
| `sound_on(id: EntityId, sfx: Sfx)` | 跟随 `id` 的 `Sfx` |
| `play(sound: SoundAsset)` | 在该片段被路由到的总线上播放一次 |
| `play_at(sound: SoundAsset, at: Vec3F32)` | 在 `at` 定位播放一个片段 |
| `play_on(id: EntityId, sound: SoundAsset)` | 跟随 `id` 播放一个片段，直到播完 |
| `loop_on(id: EntityId, sound: SoundAsset)` | 跟随 `id` 循环播放一个片段，直到 `silence` 或实体消失。同时至多 64 个声音跟随实体 |
| `silence(id: EntityId)` | 停止跟随 `id` 的声音 |
| `music(sound: SoundAsset)` | 在 `music` 总线上循环播放一个片段，与正在播放的音乐交叉淡变 1 秒 |
| `stop_music()` | 1 秒内淡出音乐 |
| `volume(bus: String, gain: F64)` | 一条总线的音量，0 到 1，跨启动保存。用一个新名字即创建该总线 |
| `route(sound: SoundAsset, bus: String)` | 此后该片段的每次播放都走 `bus` |
| `reverb(wet: F64, seconds: F64)` | 房间：混响的返回电平（0–1，0 为无）与衰减所需的时长 |
| `voices(count: I64)` | 同时发声的数量，1 到 256（缺省 32）；超出时新声音顶替最安静的 |
| `beep(wave: Wave, from_hz: F64, to_hz: F64, seconds: F64)` | 在 `seconds` 内从 `from_hz` 滑到 `to_hz` 的合成音 |
| `sound_occlusion(occlusion: String)` | 声音与相机之间什么会闷化它：`"solids"`（静态几何与物体，不含角色；缺省）、`"off"`、`"statics"` 或 `"all"` |

#### 触觉反馈

表现。在游戏窗口持有输入焦点时在本地玩家的设备上播放；不支持的设备没有效果。同一帧内后一次调用取代前一次。

| 签名 | 说明 |
| --- | --- |
| `rumble(strong: F64, weak: F64, seconds: F64)` | 手柄震动：强（低频）与弱（高频）马达各 0 到 1，持续 `seconds`；为零时停止 |
| `force_push(level: F64, seconds: F64)` | 方向盘或摇杆的力反馈：从 `-1`（全力向左）到 `1`（全力向右）的恒力 |
| `force_spring(centre: F64, stiffness: F64)` | 拉向 `centre`（`-1..=1`）的回中弹簧，`stiffness` 0 到 1 |
| `force_damper(strength: F64)` | 与转动速度成正比的阻力，0 到 1 |
| `force_stop()` | 停止一切力反馈 |
| `haptic(spot: HapticSpot, intensity: F64, sharpness: F64, seconds: F64)` | 在 [`HapticSpot`](#hapticspot) 播放精细触觉：`intensity` 与 `sharpness`（0 为钝的隆隆声，1 为清脆的一下）各 0 到 1，持续 `seconds`（0 为一下）。设备做不到时折成最接近的震动 |

#### 性能

表现。除非表中另有说明，开关前后画面相同。

| 签名 | 说明 |
| --- | --- |
| `gpu_cull(on: Bool)` | 在 GPU 上逐行剔除同一网格的大群实例。缺省关闭；在群体分布很广、网格很重时才划算 |
| `occlusion_culling(on: Bool)` | 不画被最大的不透明物体挡住的东西。缺省关闭 |
| `detail(pixels: F32)` | 网格较简的细节层次可以偏差多少像素；0（缺省）完整绘制，或按质量档位决定 |
| `quality(tier: String)` | 高开销效果画得多精细（阴影、环境光遮蔽、反射、反弹光、细节层次、分辨率）：`"auto"`、`"low"`、`"medium"`、`"high"`、`"ultra"`，或 `"adaptive"`：在档位间调整，使每帧不超出显示器的帧时间 |

#### 调试

调试绘制：release 构建中连同实参一起移除。

| 签名 | 说明 |
| --- | --- |
| `debug_line(from: Vec3F32, to: Vec3F32)` | 一条线 |
| `debug_box(at: Vec3F32, size: Vec3F32)` | 中心在 `at`、整体尺寸为 `size` 的盒子 |

### `CameraRig`

一个值，用于 `kit.camera(rig)` 或 `GameViewport { camera: … }`。

| 签名 | 说明 |
| --- | --- |
| `CameraRig::third_person(target: EntityId) -> CameraRig` | 在 `target` 身后，随它转向：后方 6 m、上方 1.6 m，俯视 15° |
| `CameraRig::follow(target: EntityId) -> CameraRig` | 从固定方向追随 `target`：后方 14 m，俯视 35° |
| `CameraRig::top_down(target: EntityId) -> CameraRig` | 在 `target` 正上方 24 m |
| `CameraRig::fixed(eye: Vec3F32, look: Vec3F32) -> CameraRig` | 在 `eye`，看向 `look` |
| `distance(metres: F64) -> CameraRig` | 眼睛离枢轴多远 |
| `height(metres: F64) -> CameraRig` | 枢轴在目标上方多高 |
| `pitch(degrees: F64) -> CameraRig` | 俯视（负）或仰视多少，`-90` 到 `90` |
| `yaw(degrees: F64) -> CameraRig` | 朝向，从 `-z` 顺时针；第三人称 rig 取目标的朝向 |
| `fov(degrees: F64) -> CameraRig` | 垂直视野，20 到 120 |
| `lag(seconds: F64) -> CameraRig` | 追上目标需要多久，0 为不延迟 |
| `ortho(metres: F64) -> CameraRig` | 正交视图，自下而上显示 `metres` 米的世界，须大于 0：远近不改变大小，适合 2D |
| `flat() -> CameraRig` | 平面绘制世界：不受光、无雾、背景透明，视口后面的 UI 就是天空 |

### `Terrain`

一个值：带种子的地面与丘陵，用于 `kit.terrain`（台阶方块）和 `Scene.terrain`（平滑表面）。同一种子在每个目标上生成同样的地形。

| 签名 | 说明 |
| --- | --- |
| `Terrain::flat(size: F64) -> Terrain` | 边长 `size` 米的平地 |
| `Terrain::hills(size: F64, height: F64) -> Terrain` | 带至多 `height` 高丘陵的地面 |
| `seed(seed: I64) -> Terrain` | 噪声种子 |
| `cell(metres: F64) -> Terrain` | 采样格，缺省 2 m；每边至多 256 格 |
| `step(metres: F64) -> Terrain` | 台阶高度，缺省 0.5 m |
| `feature(metres: F64) -> Terrain` | 丘陵之间的大致间距，缺省 24 m |
| `sun(toward: Vec3F32) -> Terrain` | 按朝向 `toward` 的固定太阳烘焙地面的明暗，`toward` 须指向地平线之上。只用于 `Scene.terrain` |
| `height_at(x: F64, z: F64) -> F32` | `(x, z)` 处台阶的顶面高度，丘陵之外为 `0`。它会构建整个高度场，所以在摆放物体时读取，不要每个 tick 调用 |
| `smooth_at(x: F64, z: F64) -> F32` | `(x, z)` 处平滑表面的高度，地形之外为 `0` |

### `Sprite`

一个值，也是组件：图表中的一格，由正交相机画出。它随世界保存、回滚与哈希。

| 签名 | 说明 |
| --- | --- |
| `Sprite::sheet(image: ImageAsset, cols: I64, rows: I64) -> Sprite` | 把 `asset("….png")` 切成 `cols` × `rows` 格（各 1–256），自左上沿行编号 |
| `size(w: F64, h: F64) -> Sprite` | 尺寸，以实体为中心；缺省 1 × 1 |
| `frame(cell: I64) -> Sprite` | 显示一格 |
| `animate(first: I64, count: I64, fps: F64) -> Sprite` | 按世界时钟以 `fps` 在 `first` 起的 `count` 格间循环 |
| `layer(layer: I64) -> Sprite` | 绘制顺序；小的先画 |
| `tint(rgba: Vec4F32) -> Sprite` | 乘到它的颜色上 |
| `flip(flip: Bool) -> Sprite` | 左右镜像 |

### `Wheels`

用于 `kit.vehicle(id, wheels)` 的值。`Wheels::new()` 全部按车身尺寸取值；每个方法改其中一项。

| 签名 | 说明 |
| --- | --- |
| `Wheels::new() -> Wheels` | 轮子靠近车身四角、软弹簧、后驱 |
| `track(metres: F64) -> Wheels` | 每个轮子离中心的横向距离 |
| `axles(front: F64, rear: F64) -> Wheels` | 前轴在中心前方多远、后轴在中心后方多远 |
| `mount(height: F64) -> Wheels` | 轮子挂在车身 `y` 上的位置 |
| `radius(metres: F64) -> Wheels` | 轮子半径 |
| `suspension(travel: F64, hertz: F64, damping: F64) -> Wheels` | 弹簧在静止位置以下的行程、以赫兹表示的刚度与阻尼（1 为临界） |
| `grip(grip: F64) -> Wheels` | 轮胎抓地力，为载荷的倍数 |
| `engine(power: F64, brake: F64) -> Wheels` | 发动机与刹车的最大加速度，m/s²，与质量无关 |
| `steer(degrees: F64) -> Wheels` | 前轮转角，至多 80° |
| `drive(wheels: String) -> Wheels` | 驱动轮：`"rear"`、`"front"` 或 `"all"` |

### `Atmosphere`

用于 `kit.atmosphere` 的 record：雾与天空。颜色为线性 RGB；每一项都须有限且不为负。

| 签名 | 说明 |
| --- | --- |
| `Atmosphere::clear() -> Atmosphere` | 晴天 |
| `Atmosphere::new(fog: Vec3F32, density: F32, start: F32, sky: Vec3F32) -> Atmosphere` | 颜色 `fog`、每米密度 `density`、从 `start` 米外开始的雾，背后是颜色为 `sky` 的天空 |
| `thinning(height: F32, falloff: F32) -> Atmosphere` | 雾随高度变稀：从 `height` 起每升高一米稀薄 `falloff`（0 为各高度一样浓） |

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `fog` | `Vec3F32` | 雾淡化到的颜色 |
| `density` | `F32` | 每米密度 |
| `start` | `F32` | 离眼睛多远开始 |
| `sky` | `Vec3F32` | 一切背后天空的颜色 |
| `height` | `F32` | 开始变稀的高度 |
| `falloff` | `F32` | 每升高一米变稀多快 |

### `Precipitation`

用于 `kit.precipitation` 的 record：相机周围落下的东西。

| 签名 | 说明 |
| --- | --- |
| `Precipitation::none() -> Precipitation` | 什么也不落 |
| `Precipitation::rain(amount: F32) -> Precipitation` | 雨，0 到 1 |
| `Precipitation::snow(amount: F32) -> Precipitation` | 雪，0 到 1 |
| `Precipitation::new(rain: F32, snow: F32, reach: F32) -> Precipitation` | 雨雪都有，范围 `reach` 米（1–100） |

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `rain` | `F32` | 雨，0 到 1 |
| `snow` | `F32` | 雪，0 到 1 |
| `reach` | `F32` | 在相机周围多远内落下，缺省 14 m |

### `AnimGraph`

动画图，写成常量：每个状态播放一个片段或片段的混合，状态之间有过渡。第一个状态是起点。每张图都有参数 `speed`（绘制时的水平速度，m/s）与 `rise`（垂直速度）；游戏可以添加自己的参数，用 `kit.anim_param` 设置。

| 签名 | 说明 |
| --- | --- |
| `AnimGraph::new() -> AnimGraph` | 空图 |
| `clip(state: String, clip: String) -> AnimGraph` | 循环播放片段 `clip` 的状态 |
| `once(state: String, clip: String) -> AnimGraph` | 播放一次片段、停在最后姿势的状态 |
| `blend(state: String, param: String) -> AnimGraph` | 沿参数 `param` 混合片段的状态 |
| `point(at: F64, clip: String) -> AnimGraph` | 上一个 `blend` 的一个片段，位于其参数的 `at` 处 |
| `blend2(state: String, x: String, z: String) -> AnimGraph` | 在两个参数上混合片段的状态 |
| `point2(x: F64, z: F64, clip: String) -> AnimGraph` | 上一个 `blend2` 的一个片段，位于 `(x, z)` |
| `event(at: F64, sfx: Sfx) -> AnimGraph` | 上一个状态每次经过 `at`（其长度的比例，`[0, 1)`）时播放 `sfx`：脚步声 |
| `layer(name: String, node: String, weight: String) -> AnimGraph` | 在 `node` 的子树上开始一个层（为空时是整个模型），按参数 `weight` 加权（为空时满权）；其后的状态属于这一层 |
| `additive(name: String, node: String, weight: String) -> AnimGraph` | 同 `layer`，但叠加其片段相对第一帧的变化：呼吸、受击、倾身 |
| `rate(rate: F64) -> AnimGraph` | 上一个状态的播放速度，1 为原速 |
| `above(from: String, to: String, param: String, value: F64, fade: F64) -> AnimGraph` | `param` 升过 `value` 时从 `from` 到 `to`，在 `fade` 秒内淡变 |
| `below(from: String, to: String, param: String, value: F64, fade: F64) -> AnimGraph` | `param` 降到 `value` 以下时从 `from` 到 `to` |
| `ended(from: String, to: String, fade: F64) -> AnimGraph` | `from` 的片段播完一次时到 `to` |

### `Sequence`

过场，写成常量，用 `kit.sequence` 播放。时间是它自己时钟上的秒数。按时间排列的镜头构成一条平滑的相机路径；切镜（cut）直接跳过去。带 `_on` 的镜头是相对某个角色实体的偏移，因此相机会跟着它。

| 签名 | 说明 |
| --- | --- |
| `Sequence::new() -> Sequence` | 空过场 |
| `shot(at: F64, eye: Vec3F32, look: Vec3F32) -> Sequence` | `at` 时的一个镜头：眼睛在 `eye`，看向 `look` |
| `cut(at: F64, eye: Vec3F32, look: Vec3F32) -> Sequence` | 相机直接跳到的镜头 |
| `shot_on(at: F64, role: String, eye: Vec3F32, look: Vec3F32) -> Sequence` | 相对 `role` 的实体绘制位置摆放的镜头 |
| `cut_on(at: F64, role: String, eye: Vec3F32, look: Vec3F32) -> Sequence` | 相对 `role` 的实体摆放的切镜 |
| `fov(degrees: F64) -> Sequence` | 上一个镜头的视野，20 到 120，之后的镜头沿用它；为 `0` 或不设时取游戏相机的 |
| `blend(ease_in: F64, ease_out: F64) -> Sequence` | 视角从游戏相机缓入与缓回各需多久 |
| `fade(at: F64, length: F64, color: Vec3F32, amount: F64) -> Sequence` | 在 `length` 秒内向 `color` 淡化到 `amount`（0–1） |
| `bars(at: F64, length: F64, height: F64) -> Sequence` | 在 `length` 秒内把黑边变到 `height`（0–0.5） |
| `sound(at: F64, sfx: Sfx) -> Sequence` | 播放 `sfx` |
| `shake(at: F64, strength: F64, length: F64) -> Sequence` | 抖动相机 |
| `say(at: F64, length: F64, text: String) -> Sequence` | 显示字幕 `length` 秒 |
| `param(at: F64, role: String, name: String, value: F64) -> Sequence` | 设置 `role` 的实体的一个动画参数 |
| `debris(at: F64, place: Vec3F32, count: I64, size: F64, speed: F64, color: Vec3F32) -> Sequence` | 一次碎块迸发，同 `kit.debris` |
| `end(at: F64) -> Sequence` | 它的长度；缺省为最后一项结束之处 |
| `seconds() -> F32` | 它运行多久 |

淡化与黑边停留在过场离开时的值。一个过场至多 16 个角色。

### `Model`

物体画成什么，用于 `Bundle.model`。`auto` 把角色画成胶囊、其余画成方块；`hidden` 什么也不画（精灵、看不见的碰撞体）。

| 变体 | 含义 |
| --- | --- |
| `auto` | 按物体种类 |
| `cube` | 方块 |
| `capsule` | 胶囊 |
| `sphere` | 球 |
| `cylinder` | 圆柱 |
| `cone` | 圆锥 |
| `wedge` | 楔形 |
| `ground` | 地面 |
| `tree` | 树 |
| `rock` | 岩石 |
| `barrel` | 木桶 |
| `coin` | 金币 |
| `gem` | 宝石 |
| `flag` | 旗帜 |
| `car` | 小汽车 |
| `truck` | 卡车 |
| `hero` | 主角 |
| `villager` | 村民 |
| `monster` | 怪物 |
| `robot` | 机器人 |
| `bark` | 树皮 |
| `leaves` | 树叶 |
| `floor` | 地板 |
| `brick` | 砖 |
| `hidden` | 不画 |
| `roof` | 屋顶 |
| `road` | 道路 |
| `water` | 水 |

### `Prefab`

现成的物体，用于 `Bundle::prefab` 与场景。

| 变体 | 含义 |
| --- | --- |
| `hero` | 角色，0.8 × 1.8 × 0.8 |
| `villager` | 角色，0.8 × 1.7 × 0.8 |
| `monster` | 角色，1.2 × 1.6 × 1.2 |
| `car` | 角色，2.0 × 1.2 × 2.0 |
| `truck` | 角色，2.6 × 2.0 × 2.6 |
| `wall` | 静态方块，4 × 3 × 0.5 |
| `platform` | 静态方块，4 × 0.5 × 4 |
| `tree` | 静态方块，0.6 × 4 × 0.6 |
| `rock` | 静态方块，1.4 × 1 × 1.4 |
| `barrel` | 静态方块，0.8 × 1 × 0.8 |
| `coin` | 感应体，0.6 × 0.6 × 0.6 |
| `gem` | 感应体，0.5 × 0.5 × 0.5 |
| `goal` | 感应体，2 × 3 × 2，画成旗帜 |

### `Particle`

| 变体 | 含义 |
| --- | --- |
| `spark` | 火花 |
| `smoke` | 烟 |
| `dust` | 尘土 |
| `trail` | 拖尾 |
| `fire` | 火 |
| `confetti` | 彩纸 |
| `rain` | 雨 |
| `snow` | 雪 |

### `Effect`

实体散发的 GPU 粒子特效，用于 `kit.effect`。

| 变体 | 含义 |
| --- | --- |
| `smoke` | 升腾的烟 |
| `fire` | 火焰 |
| `sparks` | 火花 |
| `dust` | 飘浮的尘埃 |

### `Finish`

表面的材质，用于 `kit.finish`。

| 变体 | 含义 |
| --- | --- |
| `plain` | 缺省的画法 |
| `matte` | 没有高光 |
| `glass` | 透明并折射 |
| `metal` | 抛光金属 |
| `car_paint` | 带闪片的车漆 |
| `glow` | 自发光 |

### `Sfx`

合成音效，用于 `kit.sound` 以及动画图和过场。

| 变体 | 含义 |
| --- | --- |
| `jump` | 跳跃 |
| `shoot` | 射击 |
| `zap` | 电击 |
| `grab` | 抓取 |
| `angry` | 愤怒的叫声 |
| `calm` | 平静的音调 |
| `rescue` | 救援 |
| `shove` | 推搡 |
| `board` | 上车 |
| `coin` | 金币 |
| `hurt` | 受伤 |
| `win` | 胜利 |
| `lose` | 失败 |
| `powerup` | 强化 |
| `explode` | 爆炸 |
| `click` | 点击 |
| `step` | 脚步 |
| `squeak` | 吱吱声 |
| `roar` | 吼叫 |
| `bark` | 狗叫 |
| `moo` | 牛叫 |
| `clank` | 金属碰撞声 |
| `whip` | 鞭响 |

### `Wave`

音调的波形，用于 `kit.beep`。

| 变体 | 含义 |
| --- | --- |
| `sine` | 正弦波 |
| `square` | 方波 |
| `saw` | 锯齿波 |
| `triangle` | 三角波 |
| `noise` | 噪声：8000 Hz 时为白噪声，音高越低越暗 |

### `HapticSpot`

触觉在手柄上播放的位置。

| 变体 | 含义 |
| --- | --- |
| `handles` | 整个手柄 |
| `left_handle` | 左握把 |
| `right_handle` | 右握把 |
| `left_trigger` | 左扳机 |
| `right_trigger` | 右扳机 |

### `CarveOp`

| 变体 | 含义 |
| --- | --- |
| `subtract` | 挖去该形状 |
| `union` | 加上该形状 |
| `intersect` | 只保留形状内的部分 |

### `VoxelOp`

| 变体 | 含义 |
| --- | --- |
| `add` | 把形状内填成实心 |
| `carve` | 挖空形状 |
| `paint` | 把形状内的实心换成该材质 |

### `VoxelShape`

| 变体 | 含义 |
| --- | --- |
| `sphere` | 球，直径 `size.x` |
| `box` | 尺寸为 `size` 的盒子 |
| `capsule` | 直立胶囊，直径 `size.x`、高 `size.y` |
