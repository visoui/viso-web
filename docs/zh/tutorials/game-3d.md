# 做一个 3D 游戏

本教程用 `.vs` 做一个小小的第三人称游戏 *Ember Isle*。黄昏时分，Pip 在一座丘陵起伏的小岛上收集八颗火种，要赶在倒计时结束、夜色降临之前集齐，同时躲开追来的苔背兽（Mossback）。一路上你会用地形和散布的道具搭出世界，给它加上水面、天空和雾气，用跟随相机控制角色行走，用发光的火种和会投下阴影的提灯照亮场景，让场景渐渐入夜，撞倒刚体，最后用录制的输入测试整个游戏。

![Pip 站在池塘上方的山坡上，树林间火种发光，小路旁堆着一摞木箱，顶部是 HUD](/tutorials/game-3d/hero.webp)

::: info 准备
需要 Viso CLI（见[开始之前](/zh/tutorials/#开始之前)），在桌面系统上运行：macOS、Windows 或 Linux。大约一小时。[2D 游戏教程](/zh/tutorials/game-2d)对 system、query 和 tape 讲得更慢一些，先做过会更轻松，但不是必须的。
:::

完成后的游戏在框架仓库的 [`examples/ember-isle`](https://github.com/visoui/viso/tree/main/examples/ember-isle) 里，其中 `steps/` 目录保存了下面每一步结束时的完整文件。

## 3D 游戏的结构

一个游戏由两部分组成，并排写在 `.vs` 里：

- **system** 是游戏本身。它以固定的 tick 运行，每秒 60 次，输入是该 tick 的输入和一个带种子的随机源，所以相同的输入总能重放出相同的过程。它持有游戏状态，并修改 **world**：实体、它们的物理体和外观。
- **组件**是画面。`GameViewport` 绘制 world，叠在上面的一切（HUD、标题卡片）都是普通 UI，通过 system 的 `@query` 函数以 `game.<query>()` 的形式读取游戏。

3D 世界以米为单位，y 轴朝上。搭建它的有三样东西：

- **scene** 摆放不会动的东西：地形、树、石头。它是一个值，构建一次然后生成。
- **bundle** 生成会动的实体：角色、拾取物、木箱。每个实体有一个供物理使用的物理体，和一个用来绘制的模型。
- **kit**（`frame.kit`）负责布置和调度舞台：水、天空、雾、灯光、特效、声音、相机，以及角色的简单行为。kit 画出或播放的东西从不反过来影响模拟，所以重放时它不占任何成本。

## 0. 创建项目

用游戏模板创建项目：

```bash
viso new ember_isle --template game
cd ember_isle
```

模板是一个还没有画面的游戏：一个统计跳跃次数的 `Player` system、一条提示，以及它们各自的测试。这些都会被替换，所以先删掉模板的测试：

```bash
rm tests/game/jump.tape tests/ui/hint.tape
```

再把 `i18n/en.toml` 里的 `[app]` 表删掉，让文件留空：它唯一的一条消息是那条提示的，第 3 步会加上 HUD 的消息。

### 刚体物理

模板使用内置的 `arcade` 物理：永不旋转的盒子。3D 游戏需要 `viso-game-rigid` 提供的 **rigid** 物理服务：角色能走上斜坡，物体能翻滚。打开它需要改三处。

在 `Cargo.toml` 里 `viso-game-view` 旁边加上这个 crate，写法与它相同（相同的版本号；如果用了 `--framework`，就是把路径里的 `view` 换成 `rigid`）：

```toml [Cargo.toml]
[dependencies]
viso = { version = "…", default-features = false }
viso-game-view = { version = "…" }
viso-game-rigid = { version = "…" }
```

在 `Viso.toml` 里写明物理引擎：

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

然后在应用启动时安装它，位于 `src/app.rs`。顺便给窗口起个标题，并把它调宽一些：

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

物理引擎是构建身份的一部分：如果游戏指定的引擎没人安装，它就不会启动（`E9116`），所以重放总是在录制时的那个引擎上步进。

## 1. 一座小岛

先搭世界。`Terrain::hills(120.0, 12.0)` 是一块 120 米见方、山丘最高 12 米的地面；`.seed(7)` 决定是哪些山丘，`.feature(34.0)` 让山丘相隔大约 34 米，`.sun(...)` 把西边低垂的太阳光照烘焙进地面，每道山脊都会给后面的地面投下阴影。`LAND.smooth_at(x, z)` 能给出任意位置的地面高度，游戏用它把东西放到地面上。

scene 放入地形，在池塘边种两棵大树（`tree(at, height, seed)` 按种子长出一棵树，只有树干有碰撞），再在 100 米见方的范围里撒上 60 棵小树和 40 块石头：每一份都立在它落下位置的地面上，朝向和大小由种子决定，只在离相机 `reach` 米以内绘制。

然后用 kit 布置场景：

- `kit.water(SEA, 0.3)` 把 0.2 米以下的地方全部淹没：小岛四周的海，和岛中央的池塘。`0.3` 是水面起伏的幅度。
- `kit.sky(sun, stars)` 画出一片与地形同一方向受光的天空，现在还没有星星。
- `kit.atmosphere(...)` 让远处笼上雾气。`Atmosphere::new(fog, density, start, sky)` 依次是雾的颜色、浓度、离相机多远开始起雾，以及它给天空的颜色；`.thinning(20.0, 0.05)` 让 20 米以上的雾逐渐变淡，于是山顶露出在山谷的雾气之上。

最后，一台固定相机架在南边的山坡上，俯瞰池塘。替换 `src/app.vs`：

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

运行：

```bash
viso run
```

![从南边看小岛：朦胧的傍晚天空下是山丘和池塘，坡上散布着树和石头，远处是海](/tutorials/game-3d/island.webp)

::: tip 让它一直开着
`viso run` 会热重载你保存的每个 `.vs` 文件，游戏的 system 也不例外。修改某个 action 会在你玩的过程中生效，world 和状态都保留；修改 `startup`（比如这里的雾）会重建 world。整个教程期间让它一直开着。
:::

## 2. Pip 在岛上行走

现在加一个主角。`Prefab::hero` 是现成的角色：一个 0.8 米宽、1.8 米高、能走路、爬坡、迈上小台阶的物理体，加上绘制它的模型。system 把它的 `EntityId` 存在一个 state 里，`home()` 把它放在池塘南边的山坡上。

接下来是游戏自己的操作。`@derive(InputAction)` 枚举给动作命名，`InputMap` 把按键和手柄按钮绑定到动作上；`move_axes` 把 WASD 和左摇杆绑定到移动轴。把这张映射表导出为常量，游戏就通过它读取输入。

```vs
@derive(Eq, Hash, InputAction)
export enum Act {
    Jump
    Sprint
    TurnLeft
    TurnRight
}
```

相机变成一个跟随 Pip 的 **rig**：在 Pip 后方 11 米，向下俯视 22°，转到 `yaw` 的方向，并以 0.18 秒的延迟缓缓跟上 Pip，而不是生硬地贴住。Q 和 E 转动 `yaw`，相机随之转动。

每个 tick，`fixed_update` 读取输入并移动 Pip。摇杆的推动方向是相对屏幕的，所以用 `relative_to` 按相机的偏航角转一下：向前总是朝远离相机的方向走。`walk` 设定 Pip 这个 tick 在地面上的速度，`jump` 给一个向上的速度，前提是 `on_floor` 表明 Pip 正站在某个东西上。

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

`jumps` 标记了 `@probe`：测试可以读取它，第 7 步就会用到。

::: details 完整文件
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

用 WASD 让 Pip 四处走动，Shift 冲刺，空格跳跃，Q 和 E 转动相机。Pip 能爬上山丘，会撞到那两棵大树，也能走进池塘。散布的树和石头只是布景：只绘制、没有碰撞体，正因如此，成千上万份散布才依然廉价；Pip 会从它们中间穿过去。

![从后上方看 Pip，站在池塘南边的山坡上](/tutorials/game-3d/pip.webp)

## 3. 收集火种

八颗火种散落在岛上。`spot(i)` 把第 `i` 颗放在环绕池塘的一圈上，并把它向外推，直到落在干地上。

火种是一个 **sensor**：不阻挡任何东西、只报告谁碰到了它的物理体。三个 kit 调用让它燃烧起来：`Finish::glow` 让它的球体发出白热的光，`Effect::fire` 给它加上火焰，`kit.light(e, GLOW, 4.0, 8.0)` 在它身上挂一盏橙色点光源，强度 4，照射 8 米，于是每颗火种都会照亮周围的草地。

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

标签用来区分实体。`@derive(GameTag) enum Tag` 声明游戏自己的标签；Pip 和每颗火种都用 `.tag(...)` 打上一个。两个物理体开始接触时，system 的 `collision` 会运行（它现在实现了 `CollisionListener`）。`event.other_of(me)` 给出 Pip 碰到的那个物理体；如果是火种，它就消失，原地迸出一团火花，并在那个位置播放一个声音。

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

HUD 是叠在 viewport 上的普通 UI。system 提供两个 query：`found()` 和 `total()`，角落里的一个胶囊通过 `tr` 显示它们，所以文字来自消息目录。把 HUD 的消息写进 `i18n/en.toml`：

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

::: details 完整文件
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

Pip 每走进一颗火种，胶囊里的数字就加一。

![Pip 站在池塘边，远处树林间火种在燃烧，HUD 显示 Embers 0 / 8](/tutorials/game-3d/embers.webp)

## 4. 苔背兽、倒计时和一局游戏

游戏需要一些和你作对的东西。三只苔背兽（`Prefab::monster`）睡在各自的巢穴。一局开始时，`kit.chase(m, Tag::pip, SIGHT, PROWL)` 让每一只去追 Pip：它以 4.2 米/秒的速度跑向 16 米内最近的、带 `pip` 标签的物理体，范围内没有时就原地不动。一局结束时 `kit.idle(m)` 让它停下。被碰到一次 Pip 就失去一条命；一个两秒的 `Cooldown` 保证一次接触不会连扣三条。

`Phase` 枚举表示游戏处于哪个阶段：标题卡片、进行中、胜利或失败。只有 `playing` 阶段会走倒计时、移动 Pip；在其他阶段按回车（一个新的 `Start` 动作）开始一局：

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

`begin` 把一切复位：火种重新点亮（`light_embers` 清掉剩下的，再生成全部八颗），Pip 回到起点，苔背兽回到巢穴，倒计时和生命值回满。`frame.physics.teleport` 移动一个物理体，而不让它穿过中间的东西。

画面也同样扩展。两个小组件 `Pill` 和 `Card` 各用一个 `slot` 容纳内容，让视图保持简短；进行中显示 HUD，屏幕中央的卡片显示标题、胜利或失败。生命值用了消息目录的复数规则，所以会显示 “1 life” 和 “3 lives”。加上新的消息：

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

::: details 完整文件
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

现在游戏以标题卡片开场。按回车，收集火种，躲开紫色的苔背兽。

![小岛上方的标题卡片：Ember Isle、目标说明和 Press Enter to play](/tutorials/game-3d/title.webp)

## 5. 夜幕降临

一局持续两分钟，小岛可以把这一点表现出来：随着倒计时减少，太阳逐渐落下，Pip 需要一盏灯。

`night()` 给出这一局进行到哪里，从 0 到 1，`sky` 据此布置舞台：太阳在西边下沉，过了一半多一点就落山，随后星星出现，雾从温暖的暮色变成深蓝并逐渐变浓，`kit.grade(exposure, contrast, saturation)` 让画面变暗、褪色。它在一局开始时运行，之后每秒两次，对这么缓慢的变化来说足够了。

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

Pip 提着一盏灯：像火种那样挂在 Pip 身上的一盏灯，用 `kit.cone(id, direction, inner, outer)` 变成聚光灯，光束在 28° 以内最亮，到 50° 完全消失。聚光灯会投下阴影，所以提灯经过时，树、苔背兽和木箱都会拖出长长的影子；提着它的 Pip 自己的身体不会挡光。（点光源在 `kit.casting(id, true)` 之后也会投影；火种的灯没有开，这样八盏灯依然廉价。）每个 tick，光锥都转向 `kit.facing(id)`，也就是 Pip 面对的方向。`kit.look("film")` 设定画面风格：胶片色调曲线、少许颗粒和暗角、高光处的暖色辉光（随后 `grade` 在此基础上调整）。`kit.quality("adaptive")` 让开销大的效果（阴影贴图、环境光遮蔽、反射）在各档画质间切换，让每一帧都赶得上显示器的刷新。

```vs
        kit.light(id, LAMP, 24.0, 22.0)
        kit.cone(id, at(0.0, -0.5, -1.0), 28.0, 50.0)
        // A filmic look over the picture, and the costly effects drawn as
        // finely as the GPU keeps up with.
        kit.look("film")
        kit.quality("adaptive")
        sky(kit)
```

::: details 完整文件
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

![一局的后段：深蓝的夜色中，Pip 的提灯照出一片光和长长的影子，火种在黑暗中格外明亮](/tutorials/game-3d/night.webp)

## 6. 手感、木箱和最高分

游戏已经能玩了；现在让它更有手感，并给玩家再来一局的理由。

**木箱。** 小路旁堆着六个木箱，每个都是一个 **刚体**：带密度和摩擦力的 `Bundle::rigid(Shape::cuboid(half))`，画成一个立方体。让 Pip 撞上去，木箱就会倒塌；刚体服务会算出它们如何下落、翻转、最后停稳。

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

**声音和震动。** kit 的音效是合成的，不需要加载任何文件：每次跳跃播放 `Sfx::jump` 并在 Pip 脚下扬起一团 `Particle::dust`，移动时每三分之一秒一声脚步（`sound_on` 从 Pip 所在的位置播放，所以声音跟着 Pip 走），一局开始时播放 `Sfx::powerup`。`kit.rumble(strong, weak, seconds)` 让手柄震动：拿到火种时短促一下，被击中时重重一下，获胜时长长一下。这些都是 tick 发出的命令，所以重放时画面和声音完全相同。

**得分。** 每颗火种 100 分；获胜时，倒计时每剩一秒加 5 分，每剩一条命加 50 分。`@persist("ember.best")` 把最高分保存在设备上，下次运行依然在，这需要在 `Viso.toml` 里声明 `storage.persist` 能力：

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

HUD 多了一个分数胶囊，结束卡片显示得分和最高分，有了最高分之后标题卡片也会显示它。加上它们的消息：

```toml [i18n/en.toml]
[hud]
# ...
score = "Score {score}"

[card]
# ...
score = "Score {score}"
best = "Best {best}"
```

完成的游戏：

::: details 完整文件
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

## 7. 测试

一个以固定 tick、由录制输入驱动的游戏，可以像函数一样测试。`tests/game/` 下的 **游戏 tape** 按 tick 列出输入，并在某个 tick 运行之后检查 `@probe` 状态。因为 `Viso.toml` 写明了物理引擎，无窗口运行时也和窗口里一样在 rigid 服务上步进。

tape 的每一行是 `<tick>: <输入>` 或 `<tick>: expect <System.state> == <值>`，前面用 `seed` 给出 world 的随机种子。`tap Start` 在这个 tick 里按下并松开一个动作，`press` 和 `release` 分别按住和松开，区间会施加一个变化然后撤销：`30..230: axis move = (0.99, 0.14)` 从第 30 个 tick 起把摇杆推向东偏南一点，到第 230 个 tick 松开。expect 用 `==` 与写成 JSON 的值比较：数字、`true`，或者写成字符串的枚举成员。

Pip 能从地面起跳，也只能从地面起跳：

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

从起点向东走，会走到最近的一颗火种：

```text [tests/game/gather.tape]
# Walking east into the nearest ember gathers it.
seed 1
5: tap Start
30..230: axis move = (0.99, 0.14)
230: expect Isle.gathered == 1
```

倒计时结束一局，回车开始下一局，倒计时回满：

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

运行它们：

```bash
viso test game
```

```text
test game clock ... ok (7302 frames, seed 1, snapshot 0730b0f52a0157b6)
test game gather ... ok (231 frames, seed 1, snapshot 0e714f7f590c1b9e)
test game jump ... ok (182 frames, seed 1, snapshot cda23ebab0042fa2)
test result: ok. 3 passed; 0 failed; 0 skipped
```

两分钟的游戏过程几秒钟就跑完，不需要窗口。snapshot 哈希是结束时整个 world 的状态：同一个构建、同一个 tape，在任何机器上都得到相同的哈希；对游戏的改动只要移动了任何东西，哈希就会变。

`--sheet` 把一次运行画成一张帧序列图，用来看 tape 实际做了什么：

```bash
viso test game gather --sheet gather.png
```

画面也可以测试。`tests/ui/` 下的 **UI tape** 像玩家一样通过平台输入驱动应用，并检查无障碍树里显示的内容：这里检查标题卡片等待回车，以及按下回车后 HUD 出现。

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

UI tape 的每一步都会等应用稳定下来，而运行中的游戏永远不会稳定：它每一帧都在绘制。所以这个 tape 每步只等 4 帧，并在一块小画布上绘制，因为它读的是标签而不是像素。单独运行 `viso test` 会跑所有种类的测试。

你也可以从运行中的游戏录制 tape。在 `viso run` 开着的时候，在另一个终端运行 `viso game record app --output tests/game/mine.tape --seconds 20`：它会重启 world，并录下你接下来 20 秒的操作。给 tape 加上 `expect` 行，它就成了一个测试。读取运行中游戏的状态见[调试](/zh/guide/debugging#games)。

## 接下来

- **特效。** [游戏 kit](/zh/ecosystem/game#the-kit)展示舞台还能做什么：草地、薄雾、布料和绳索、材质、更多画面风格、动态模糊和景深、自定义后处理。
- **手机和 Web。** `viso run ios` 和 `viso run android` 在模拟器或真机上运行游戏，`viso serve` 在浏览器里运行。见 [iOS 与 Android](/zh/guide/mobile) 和 [Web](/zh/guide/web)。
- **你自己的美术资源。** 用 `.asset(asset("models/pip.glb"))` 让 bundle 使用你自己的 glTF 模型，用 `assets/` 下的 WAV、Ogg 或 MP3 文件替换合成音效。
- **更多行为。** `patrol`、`wander` 和 `go_to` 让角色除了追逐之外还有事可做；`Bundle::character(...)` 可以从零构建角色。
- **发布。** `viso package` 按各平台的发布形式打包游戏：`.dmg`、MSIX、APK、`.ipa`。见[构建与打包](/zh/guide/packaging)。

*Starfall Isle* 是本教程的大哥：同一座岛扩展出了村庄、遗迹和一场风暴，还有吉普车、绳索和布料、开场过场动画，以及一个自己的着色器。

<VisoDemo id="game3d" />

调度器、确定性和联机见[游戏](/zh/guide/game)，kit 的完整接口见[游戏引擎](/zh/ecosystem/game)。
