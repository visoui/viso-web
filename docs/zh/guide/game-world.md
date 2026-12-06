# 搭建世界

游戏的关卡就是一个写在 `.vs` 里的值：由地形、道具、建筑和角色组成的 `Scene`，`Startup` hook 一次调用就能把它生成出来。本页介绍场景与地形、瓦片图、预制件与关节、运行中改变世界（挖切、挖掘、绳索）、载具、过场动画，以及大到无法围绕一个原点展开的世界。

和示例一样，下面的代码片段用这个辅助函数来写坐标点：

```vs
fn at(x: F64, y: F64, z: F64) -> Vec3F32 {
    Vec3F32::new(x as F32, y as F32, z as F32)
}
```

## 场景

场景按顺序列出要生成的东西。把它写成常量，在 `Startup` 中生成：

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

`cx.spawn_scene(scene)` 生成其中每一项，并返回项数。场景里有两类东西：

- **实体**（`entity`、`prefab`）：带组件的普通实体，会移动、会碰撞、能被查询到，也能被移除。
- **静态项**（`static_box`、`static_mesh`、`static_model`，以及下文的地形、散布、瓦片和生成的建筑）：固定不动的几何体，放进世界的静态区块，而不成为实体。静态项每个 tick 几乎没有开销，也让快照保持很小，所以凡是永远不动的东西都用它。

| 构建方法 | 加入 |
|---|---|
| `entity(bundle, key)` | 一个实体，带稳定的 `SceneKey` |
| `prefab(prefab, at)` | 一个 Kit 预制件，作为实体 |
| `static_mesh(prefab, at)` | 一个静态预制件：`wall`、`platform`、`tree`、`rock` 或 `barrel` |
| `static_box(at, size)` | 一个以 `at` 为中心、尺寸为 `size` 的静态盒子 |
| `static_model(model, at, size)` | 一个画成 glTF 模型的静态盒子 |
| `scatter`、`terrain`、`sculpt`、`tree`、`interior`、`building`、`roads`、`river` | 地形与生成的景物，见下文 |
| `tiles`、`ground_tiles` | 瓦片图，见下文 |
| `include(scene)` | 另一个场景的全部内容 |

场景的构建方法在游戏编译时运行，所以常量场景在游戏开始之前就只构建一次。你也可以在 `startup` 里用当场算出的值来构建场景，比如从地形上读出的高度。场景是值：往一个场景里添加东西会得到一个新场景，原来的保持不变。

### 场景 Key

`SceneKey::new("gate_guard")` 给实体起一个名字，让引擎在多次编辑之间认得它。世界重建之后（比如你改了 `Startup` hook），新世界中带这个 Key 的实体会接过旧世界中那个实体的位置和运动，所以你撞飞到地图另一头的守卫会留在它落下的地方。一个 Key 只命名一个对象：同一场景里出现两次相同的 Key（哪怕是经由 `include`），游戏编译时会报错（`E2112`）；对会动的预制件用 `static_mesh` 也一样。单独生成的 bundle 也可以用 `.key(SceneKey::new(".."))` 带上 Key。

### 在运行的游戏中编辑场景

在开发会话中（`viso run`），暂停游戏，视口就变成编辑器：

| 操作 | 效果 |
|---|---|
| 按在一个物体上 | 选中它 |
| 拖动 Gizmo 手柄 | 移动它（吸附到 0.25 m） |
| Alt + 拖动 / Ctrl + 拖动 | 旋转（每档 15°）/ 缩放 |
| Shift + 拖动 | 不吸附地拖动 |
| Ctrl/Cmd + Z | 撤销上一次拖动，世界和源码一起恢复 |
| Tab，然后 `[` 和 `]` | 选择摆放工具（放置预制件、刷散布、抬高或压低地面）以及要放的预制件 |

拖完一个带 Key 的实体后，编辑器会改写你 `.vs` 源码中该实体的 `.at(..)`、`.turn(..)` 和 `.scale(..)`，其余字节一概不动。摆放工具则在场景链的末尾追加一个调用。随后场景像其他改动一样热重载。写回源码是 `viso-game-view` 的 `editor` feature，默认开启；发布构建可以用 `default-features = false` 去掉它。

## 地形

`Terrain` 描述一块由种子生成的地面：以原点为中心、边长 `size` 米的正方形，底面在 `y = 0`。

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

| 调用 | 含义 | 缺省 |
|---|---|---|
| `Terrain::flat(size)` | 边长 `size` 米的平地 | |
| `Terrain::hills(size, height)` | 最高 `height` 米的丘陵 | |
| `.seed(n)` | 丘陵取自哪一份噪声 | `0` |
| `.feature(metres)` | 丘陵之间大致相隔多远 | `24` |
| `.cell(metres)` | 采样间距（每边至多 256 格） | `2` |
| `.step(metres)` | 台阶高度，用于 `kit.terrain` | `0.5` |
| `.sun(toward)` | 按固定的太阳烘焙地面光照（指向太阳的方向，须在地平线之上） | 无 |
| `.height_at(x, z)` | 台阶地表在该点的高度 | |
| `.smooth_at(x, z)` | 平滑地表在该点的高度 | |

丘陵会被往谷底压，所以丘陵之间会出现平原；原点附近会压平成一块广场，游戏通常把玩家放在这里。同一个种子在各个平台上生成同样的地形。

铺地形有两种方式：

- **`Scene.terrain(t)`** 把平滑地表铺成高度 tile，可以在上面行走、与之碰撞。自然地面用它。只有它接受 `.sun(..)`：每个 tile 烘焙一张光照图，记下丘陵和立在上面的东西在哪里给地面投下阴影，所以阴影能延伸到实时阴影的范围之外。3D 天空要用同一个方向（见 [3D 效果](/zh/guide/game-3d)）。
- **`kit.terrain(t)`** 把丘陵铺成一层层静态方块，每级 `step` 米，合并成尽量少的盒子，返回方块数。想要方块感、台阶感的外观时用它。

```vs
const STEPS: Terrain = Terrain::hills(96.0, 6.0).seed(3).step(1.0).cell(4.0)

action startup(cx: GameStart) {
    let blocks = cx.kit.terrain(STEPS)
    let top = STEPS.height_at(20.0, -12.0)
    cx.spawn(Bundle::prefab(hero).at(Vec3F32::new(20.0f32, top + 0.9f32, -12.0f32)))
}
```

`height_at` 和 `smooth_at` 读的是地形构建时用的同一个高度场，所以地面还没生成时就能把东西摆上去。每次调用都要构建高度场（`smooth_at` 会复用最近几次的结果），所以在布置场景时读取，不要每个 tick 都读。

### 雕刻与地面图层

`sculpt(at, radius, height)` 把 `at`（取 `x` 与 `z`）周围 `radius` 米内的平滑地面抬高至多 `height` 米，`height` 为负时压低。笔画在中心最强，向边缘渐弱。它作用于场景中的每块地形，不论地形加在场景的哪个位置：

```vs
const SHAPED: Scene = Scene::new()
    .terrain(Terrain::hills(120.0, 10.0).seed(4))
    // A crater 8 m deep where the meteor fell, and a mound beside it.
    .sculpt(Vec3F32::new(30.0f32, 0.0f32, 10.0f32), 14.0f32, -8.0f32)
    .sculpt(Vec3F32::new(-20.0f32, 0.0f32, -25.0f32), 10.0f32, 5.0f32)
```

平滑地表按坡度和高度自动涂上四个地面图层：

| 图层 | 地面 | 位置 |
|---|---|---|
| `0` | 草 | 平地（其余各处） |
| `1` | 泥土 | 缓坡 |
| `2` | 岩石 | 陡坡 |
| `3` | 雪 | 最高处 |

长在地面上的效果按图层指定：`kit.grass(0, 90.0, 0.55)` 在图层 0 上长草。见 [3D 效果](/zh/guide/game-3d)。

## 生成的景物

场景可以按种子长出树、盖起房子、铺设道路和河流。同一个种子在各平台上得到同样的结果，输出的是普通的静态项：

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

| 构建方法 | 生成 | 限制 |
|---|---|---|
| `scatter(prefab, centre, area, count, seed, reach)` | 把静态预制件的副本散布在 `area`（取其 `x` 与 `z`）内，每个都立在地形上，由种子决定朝向和 0.8–1.2 倍的大小。只在相机 `reach` 米内绘制，不与任何东西碰撞 | 至多 65536 个 |
| `tree(at, height, seed)` | 一棵会分叉的树。只有树干参与碰撞，枝叶只画不碰 | 至多 40 m 高 |
| `interior(at, size, rooms, seed)` | 把一块地面分成若干房间，每道墙开一扇 1.4 m 宽的门，所以每个房间都走得到 | 1–64 个房间，至少 3 × 3 m、2 m 高 |
| `building(at, size, storeys, rooms, seed)` | 由可行走的楼梯连起来的多层 `interior` 房间（每层高 `size.y`），`-z` 一侧开门，顶上是坡屋顶 | 1–8 层，每层 2.4–10 m，沿 `x` 至少 6.6 m |
| `roads(points, width, seed)` | 连接各点的最短道路网，每条连线是两段直路，高出地面 5 cm，可以直接走上去 | 2–256 个点，宽 1–20 m |
| `river(terrain, from, to, width, depth, seed)` | 在地形上挖出一条蜿蜒的河道，灌上只往下游降低的水 | 宽 1–50 m，深 0.2–20 m |

河水只画不碰：角色踩着河床蹚过去。水对角色有什么作用（减速、漂浮、溺水）由你的游戏决定。

## 瓦片图

对 2D 游戏，`tiles` 用一个字符一格的方式铺出精灵图表的格子，立在 `x`–`y` 平面中。各行从左上角 `corner` 起沿 `-y` 往下：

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

- `0`–`9`、`a`–`z`、`A`–`Z` 是图表的第 0 到 61 格，从左上角起沿行编号。`.` 和空格表示空。一张图每个方向至多 4096 格。
- `solid` 字符串（`"gh"`）中的瓦片参与碰撞。`one_way` 字符串（`"ijk"`）中的瓦片只挡住从上方落下来的东西，所以可以从下面跳穿平台。一行中相连的这类瓦片合成一个看不见的静态盒子。
- 带 `.ortho(..)` 的相机把瓦片和精灵一起画出：`layer` 小的先画，同一层中瓦片先于精灵。透视相机不画它们。

`ground_tiles(sheet, corner, size, rows, solid)` 则把网格平铺在 `x`–`z` 平面中，各行沿 `+z` 排列，用于俯视游戏。它的实心瓦片在平面上立成一格高的墙，所以地板要另给一个盒子：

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

[2D 教程](/zh/tutorials/game-2d)用 `tiles` 做出了一个完整的平台跳跃游戏。

## 预制件与 Bundle

生成的一切都从 `Bundle` 开始，它是实体的配方。最快的是 Kit 预制件：

| 预制件 | Body | 尺寸（m） |
|---|---|---|
| `hero`、`villager`、`monster` | 角色 | 约 0.8–1.2 × 1.6–1.8 |
| `car`、`truck` | 角色 | 2 × 1.2 × 2、2.6 × 2 × 2.6 |
| `wall`、`platform` | 静态方块 | 4 × 3 × 0.5、4 × 0.5 × 4 |
| `tree`、`rock`、`barrel` | 静态方块 | 0.6 × 4 × 0.6、1.4 × 1 × 1.4、0.8 × 1 × 0.8 |
| `coin`、`gem`、`goal` | 感应体（能察觉，不阻挡） | 0.6、0.5、2 × 3 × 2 |

也可以自己搭 Body。尺寸是以米计的完整外形：

| Bundle | Body |
|---|---|
| `Bundle::prefab(p)` | 一个 Kit 预制件 |
| `Bundle::block(size)` | 不动的盒子 |
| `Bundle::sensor(size)` | 触发器：报告重叠，不阻挡任何东西 |
| `Bundle::character(size)` | 会行走的角色（见[角色](/zh/guide/game-characters)） |
| `Bundle::rigid(shape)` | 动态刚体 |
| `Bundle::kinematic(shape)` | 由你的代码移动、能推开别人的物体 |
| `Bundle::fixed(shape)` | 任意形状的静态物体 |
| `Bundle::player()`、`Bundle::empty()` | 玩家大小的角色（0.8 × 1.8 × 0.8）；没有 Body 的实体 |

`Shape` 可以是 `cuboid(size)`、`ball(radius)`、`capsule(radius, height)`，或取自 glTF 模型的 `hull`、`mesh`、`height_field`、`field`。然后按需链式调用：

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

| 修饰 | 作用 |
|---|---|
| `.at(point)` | 放置它 |
| `.turn(axis, degrees)` | 在已有转动之后再转 |
| `.scale(s)` | 画成 `s` 倍大（至少 0.01）。碰撞体仍是你给的尺寸 |
| `.tag(tag)` | 打上 `GameTag` 或你自己 `@derive(GameTag)` 的枚举标签 |
| `.model(m)` | 画成 Kit 模型 |
| `.asset(asset("…glb"))` | 画成 glTF 模型，文件加载好之前先显示它的 Kit 模型 |
| `.sprite(s)` | 画成精灵，用于 2D |
| `.with(Component { .. })` | 加上你自己的组件 |
| `.density(kg_m3)`、`.friction(f)`、`.bounce(0..1)` | 碰撞体的材质 |
| `.bullet()` | 对会动的物体也做连续碰撞，用于高速弹丸 |
| `.one_way()` | 只从上方是实心的：落在上面的站得住，从下方或侧面来的穿过去 |
| `.decor()` | 作为静态项时只画不碰：没有东西与它碰撞，寻路也不绕开它。实体的 Body 照样碰撞 |
| `.key(key)` | 稳定的 `SceneKey` |

Kit 模型有 `auto`（按 Body 的种类与形状绘制），形状 `cube`、`capsule`、`sphere`、`cylinder`、`cone`、`wedge`，道具 `ground`、`tree`、`rock`、`barrel`、`coin`、`gem`、`flag`、`car`、`truck`、`hero`、`villager`、`monster`、`robot`，表面 `bark`、`leaves`、`floor`、`brick`、`roof`、`road`、`water`，以及 `hidden`。参数类型已知时直接写变体名，如上面的 `.model(brick)`、`Bundle::prefab(wall)`。如果某个 state 或局部变量与变体同名（比如 `state wall` 旁边写 `Bundle::prefab(wall)`），编译器会让你写成 `Prefab::wall`。

### 关节

关节本身是一个实体，把两个物体连在一起（`Bundle::joint(kind, a, b)`），或把一个物体钉在世界上（`Bundle::pin(kind, a)`）。用 `.at(..)` 把它放在两者相接之处：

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
| 种类（`JointKind`） | `hinge`、`ball`、`distance`、`weld`、`slider`、`wheel`、`motor` |
| `.axis(v)` | 绕之转动或沿之滑动的轴（缺省为 `y`） |
| `.limits(lower, upper)` | 铰链的角度与球关节的锥角（`upper`）以度计；滑轨、车轮悬挂与距离以米计 |
| `.motor(speed, force)` | 以 `speed`（度或米每秒）、至多 `force`（牛，或牛·米）驱动它 |
| `.spring(hertz, damping)` | 用弹簧拉回，`damping` 为 1 时是临界阻尼 |

不写 `.at(..)` 时，关节位于两个物体中心的中点。

::: tip 刚体物理
动态刚体、关节、绳索和带轮子的载具由刚体服务器步进：设 `physics = "rigid"`（2D 用 `"planar"`）并安装插件，见[游戏](/zh/guide/game#物理)。内建的 `arcade` 物理处理方块、感应体和角色。
:::

## 运行中改变世界

### 把静态物件拿起来

静态项不是实体，所以不能移动或移除。`world.promote_static(point)` 把第一个包含 `point` 的静态盒子变成同位置、同尺寸、同模型的方块实体，之后就可以移动、修改或移除它：

```vs
// The barrel in the static world becomes an entity the game can take away.
match frame.world.promote_static(at(4.0, 0.5, 0.0)) {
    Some(id) => frame.world.despawn(id)
    None => {}
}
```

那里没有盒子时返回 `None`，也会忽略装饰物。盒子从它的区块中移走，快照和回滚中也一样。这一步不可逆：实体不能降回静态世界。

### 网格挖切

`kit.carve(target, op, shape, at, size)` 把物体画成的实体与一个以 `at` 为中心、尺寸为 `size` 的形状做布尔运算：`subtract` 挖掉该形状，`union` 加上它，`intersect` 只留下重叠的部分。

```vs
// An arch: a doorway and a round top cut through a wall.
let w = world.spawn(Bundle::prefab(wall).at(at(0.0, 1.5, -4.0)))
kit.carve(w, subtract, cube, at(0.0, 0.6, -4.0), at(1.4, 2.2, 1.4))
kit.carve(w, subtract, sphere, at(0.0, 1.7, -4.0), at(1.4, 1.4, 1.4))
```

- 目标和形状都必须画成单个形状：`cube`、`sphere`、`capsule`、`cylinder`、`cone`、`wedge`，或 `brick`、`floor` 这类表面模型。glTF 模型和 `tree` 之类的道具不能挖切。
- 每次挖切本身是一个实体，由调用返回（目标不在时为 `NOBODY`）。挖切按创建顺序施加，随目标移动和转动，并保存在快照与回滚中。移除挖切实体就能撤销它。
- 挖切改变的是物体的画法，不是碰撞体。要让东西从洞里穿过，还得修改或替换物体本身。

### 体素地形

想要能挖、能堆的地面，用 `kit.voxels(cell, ground)` 把世界的地形变成体素场：每格 `cell` 米宽（0.05 到 16），`y = ground` 以下为实心。然后用 `kit.voxel(op, shape, at, size, material)` 编辑它：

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
| `VoxelOp` | `add` 在形状内填满实心；`carve` 把它挖空；`paint` 给其中的实心换颜色 |
| `VoxelShape` | `sphere`（直径 `size.x`）、`box`（尺寸 `size`）、`capsule`（直立，直径 `size.x`、高 `size.y`） |
| `material` | 0 泥土、1 草、2 石、3 沙、4 雪、5 黏土、6 木、7 灰；最大 255，7 以上为白色 |

每次编辑是一个实体，按顺序施加并保存在快照中。角色能在体素场上行走，射线与形状扫描能打到它，刚体也会与它碰撞。视图按四级细节网格化：相机 64 m 内为最细一级，每升一级格子粗一倍、范围远一倍，最远到 512 m。只有编辑碰到的区块会重新网格化，而且不占用帧时间。一个世界只有一块体素地形：以最后一次 `kit.voxels` 为准。

### 绳索

`kit.rope(a, b, links, radius, color)` 从物体 `a` 到物体 `b` 挂一根绳：`links` 节（1 到 64）半径为 `radius`（至多 1 m）的胶囊首尾以球关节相连，由刚体服务器摆动，画成一根 `color` 颜色的平滑管子。返回各节，`a` 端在前。两端都可以是同一个 hook 里刚生成的物体：

```vs
// A lantern swinging on a rope of eight links from a hook.
let hook = world.spawn(Bundle::fixed(Shape::cuboid(at(0.2, 0.2, 0.2))).at(at(-4.0, 4.5, 0.0)).model(hidden))
let lantern = world.spawn(Bundle::rigid(Shape::ball(0.28f32)).density(6.0f32).at(at(-2.8, 2.6, 0.0)).model(sphere))
kit.rope(hook, lantern, 8, 0.05, at(0.55, 0.42, 0.25))
```

## 载具

`kit.vehicle(id, wheels)` 把一个刚体挂到四个射线轮上，`kit.drive(id, throttle, steer)` 驾驶它：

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

`Wheels::new()` 一切都按车身尺寸取：轮子靠近四角、软弹簧、后轮驱动。每个方法改其中一项：

| 方法 | 设置 | 缺省 |
|---|---|---|
| `.track(m)` | 左右轮间距的一半 | 车身半宽的 0.85 倍 |
| `.axles(front, rear)` | 前后轴到中心的距离 | 各为半长的 0.7 倍 |
| `.mount(y)` | 车轮在车身坐标系中挂的高度 | 中心以下四分之一车高 |
| `.radius(m)` | 车轮半径 | 按车高取，0.05–0.6 m |
| `.suspension(travel, hertz, damping)` | 弹簧行程（m）、刚度与阻尼 | 按车高取、1.6 Hz、0.45 |
| `.grip(μ)` | 轮胎抓地力 | `1` |
| `.engine(power, brake)` | 满油门与制动的加速度，单位 m/s²，与质量无关 | `8`、`12` |
| `.steer(degrees)` | 前轮最大转角（至多 80） | `32` |
| `.drive(wheels)` | `"rear"`、`"front"` 或 `"all"` | `"rear"` |

`throttle` 和 `steer` 取 -1 到 1。负的油门先制动，再倒车。同一 tick 内的多次调用会累加，车轮每个 tick 用掉它们，所以有人驾驶时每个 tick 都要调用 `kit.drive`，滑行时传 `0.0, 0.0`。再调用一次 `kit.vehicle` 会换上新车轮，并保留悬挂的状态。

`kit.drive` 也能用在角色上，比如 `Prefab::car`，不需要车轮或刚体物理：它会变成一辆街机式载具，沿朝向加速、制动和滑行，速度越快转向越灵，倒车时转向反过来。`kit.idle(id)` 让它恢复原样。

## 过场动画

`Sequence` 是一份按自己时钟运行的过场脚本：镜头、淡入淡出、遮幅黑边、字幕、音效和震屏。把它写成常量，把实体分配到它的角色上，然后播放：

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

时间是从过场开始算起的秒数。

| 构建方法 | 作用 |
|---|---|
| `shot(at, eye, look)` | 一个镜头：相机按时间顺序沿一条平滑路径滑过各镜头 |
| `cut(at, eye, look)` | 跳切到该镜头，开始一条新路径 |
| `shot_on(at, role, eye, look)`、`cut_on(..)` | 同上，但 `eye` 与 `look` 是相对于 `role` 角色实体的偏移，相机会跟着它 |
| `fov(degrees)` | 最后加入的镜头的视野角（20–120），之后的镜头沿用它；`0` 表示用游戏相机的 |
| `blend(ease_in, ease_out)` | 开始时从游戏相机过渡过来、结束时过渡回去的秒数 |
| `fade(at, length, color, amount)` | 在 `length` 秒内把淡化渐变到 `color`、程度 `amount`（0–1） |
| `bars(at, length, height)` | 把遮幅黑边渐变到 `height`（屏幕的 0–0.5） |
| `say(at, length, text)` | 在底部显示一行字幕 |
| `sound(at, sfx)`、`shake(at, strength, length)` | 一个音效、一次震屏 |
| `param(at, role, name, value)` | 设置角色实体的动画参数（见[角色](/zh/guide/game-characters)） |
| `debris(at, place, count, size, speed, color)` | 一阵翻滚的碎块 |
| `end(at)` | 过场的长度。不写时，到最后一项结束为止 |
| `seconds()` | 它的长度，单位秒 |

Kit 上的调用：

| 调用 | 作用 |
|---|---|
| `kit.sequence(seq)` | 从头播放，替换正在播放的过场 |
| `kit.cast(role, id)` | 把实体分配到某个角色，对这次和之后的过场都有效 |
| `kit.skip_sequence()` | 像正常结束那样结束它，跳过剩下的音效、震屏和字幕，但会设置动画参数 |
| `kit.seek_sequence(seconds)` | 跳到某一时刻，略过其间的内容 |

淡化和黑边停在过场留下的状态，所以上面的开场结束时黑边已收起、画面已淡入。一个过场至多分配 16 个角色，每类条目至多 4096 个。

过场属于 Presentation：它的时钟随渲染帧走，Simulation 中的任何代码都读不到它。要等它播完，就按 `seconds()` 数 tick，如上面的 `left`。

## 大世界

### 区块

`Viso.toml` 中的 `[world] cell_size` 把地平面划分成正方形区块：

```toml [Viso.toml]
[world]
cell_size = 64
```

静态项（场景的静态项、平滑地形、`kit.terrain` 的方块、瓦片图）放进各自所在的区块；没有设置区块边长时全都在同一个区块里。`viso game bake` 把每个 `Scene` 常量按区块烘焙成关卡，放在 `target/viso/levels/` 下，`viso build` 也会把它们烘焙进构建。烘焙是增量的：只有内容变了的区块才重新烘焙。流式加载的预算见 [`[world]`](/zh/reference/viso-toml#world)，命令见 [`viso game`](/zh/reference/cli#viso-game)。

::: warning 规划中
运行时已能以确定的方式，围绕玩家把烘焙关卡的区块流式加载进来和卸载出去，休眠的区块会记住其中发生的变化。目前只有 Rust 宿主能启动它，`.vs` 还没有对应的调用；`spawn_scene` 一次生成整个场景。
:::

### 浮动原点

位置是 `F32`，离原点越远精度越粗。走、跑和寻路在约 16 km 以内都没问题，但慢速微动和精细接触在约 8 km 之外会开始量化。走得更远的游戏让原点跟着玩家移动：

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

| 调用 | 作用 |
|---|---|
| `world.rebase(x, z)` | 在下一个 tick 开始时把原点移动 `x`、`z` 个整区块 |
| `world.recentre(at, within)` | 当 `at` 所在区块沿 `x` 或 `z` 离原点超过 `within` 个区块时，请求把它移到原点。返回是否发出了请求 |
| `world.shifted()` | 本 tick 开始时所有位置被移动了多少：只在发生移动的那个 tick 非零 |
| `world.origin()` | 世界的 `(0, 0)` 在世界初始坐标中的位置，单位米 |

原点按整区块移动，所以需要 `cell_size`。联机会话的各端在同一个 tick 移动它，回滚会重做这次移动。引擎会移动它持有的一切：实体、关节、导航目标与路径、行为的路线、静态区块、物理物体，以及相机、粒子和灯光。游戏自己状态里存的点由你来移动：在 Simulation hook 中加上 `world.shifted()`（如上面的 `camp`），或在 Presentation 代码中用 `world.origin()` 换算。

源码：[examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d)（地形、生成的景物、挖切、体素、绳索、吉普车和两段过场），[examples/star-hop](https://github.com/visoui/viso/tree/main/examples/star-hop) 与 [examples/game2d](https://github.com/visoui/viso/tree/main/examples/game2d)（瓦片图）。全部调用见[游戏 API 参考](/zh/reference/game)。
