# 3D 特效

3D 游戏的画面由 kit 决定：天空与空气、光与阴影、水面与草地、物体表面的材质、粒子，以及覆盖整幅画面的调色。本页逐一介绍，包括设置它们的调用和各自的开销。

## 在哪里设置画面

本页的每个调用都是 **presentation** 命令：它只改变 viewport 画出来的内容，模拟永远不会读到它。所以无论有没有它，回放、回滚和联机对端都按同样的方式推进。每项设置一直保持到你再次设置为止。不变的放在 `startup` 里，随时间变化的放在 `frame_update` 里；画面要跟着游戏状态走时，用 `fixed_update` 也可以。

颜色是线性 RGB，写成 `Vec3F32`；位置和尺寸以米为单位。两个小函数能让调用短一些：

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

下面的代码片段都写在这样一个 system 的 `startup`（或其他 hook）里。`kit` 在 `startup` 里是 `cx.kit`，在帧 hook 里是 `frame.kit`。

## 太阳、天空与空气

`kit.sky(sun, stars)` 画出物理天空，并由它照亮世界。`sun` 是从地面指向太阳的方向；光的颜色是阳光穿过大气后剩下的颜色，所以太阳低时光是暖色的。太阳会投下阴影，精细程度取决于 `kit.quality`。`stars` 取 0 到 1，表示日落后星星的亮度。地形会按自己的太阳烘焙地面光照（`Terrain::hills(..).sun(dir)`），两者用同一个方向即可。

```vs
kit.sky(at(-0.6, 0.35, 0.7), 0.0)
let haze = Atmosphere::new(rgb(0.78, 0.74, 0.72), 0.002f32, 40.0f32, rgb(0.62, 0.7, 0.86))
kit.atmosphere(haze.thinning(20.0f32, 0.05f32))
kit.mist(at(0.0, 1.0, 0.0), at(12.0, 1.5, 12.0), 0.08, rgb(0.8, 0.85, 0.9))
kit.precipitation(Precipitation::rain(0.4f32))
kit.wind(at(2.0, 0.0, 1.0))
```

| 调用 | 作用 |
| --- | --- |
| `Atmosphere::new(fog, density, start, sky)` | 雾逐渐融入 `fog` 色，每米浓度 `density`，从离相机 `start` 米处开始；`sky` 是一切背后的天空颜色 |
| `.thinning(height, falloff)` | 雾在 `height` 处浓度为 `density`，往上每米按 `falloff` 变薄（往下更浓），山顶因此能露出谷中的薄雾 |
| `kit.atmosphere(air)`、`kit.clear_atmosphere()` | 设置空气；`Atmosphere::clear()` 是晴天 |
| `kit.mist(centre, half, density, color)` | 以 `centre` 为中心、半边长为 `half` 的一团雾；最多 8 团，超出时最早的那团消失。`kit.clear_mist()` |
| `kit.precipitation(p)` | `Precipitation::rain(amount)`、`::snow(amount)`、`::new(rain, snow, reach)` 或 `::none()`：强度取 0 到 1，落在相机周围 `reach` 米内（1 到 100） |
| `kit.wind(v)` | 风速，单位 m/s（最大 100）：草、河流和烟随风摆动，布料被风吹起 |
| `kit.clear_sky()` | 恢复为普通背景 |

## 光

太阳是主光源。点光源可以挂在实体上，也可以单独放置：

```vs
let lantern = cx.spawn(Bundle::empty().model(sphere).decor().at(at(0.0, 2.0, 0.0)))
kit.light(lantern, rgb(1.0, 0.62, 0.3), 5.0, 9.0)
kit.cone(lantern, at(0.0, -0.45, -1.0), 22.0, 42.0)
kit.casting(lantern, true)
kit.light_at(at(4.0, 3.0, 4.0), rgb(0.4, 0.6, 1.0), 3.0, 8.0)
```

| 调用 | 作用 |
| --- | --- |
| `kit.light(id, color, intensity, range)` | 跟随 `id` 的光，照到 `range` 米远。对同一实体再次调用会替换这盏光 |
| `kit.cone(id, direction, inner, outer)` | 把 `id` 的光变成聚光灯：`direction` 周围 `inner` 度内全亮，`outer` 度外全暗（最大 89°） |
| `kit.casting(id, on)` | `id` 的光是否投下阴影。每盏投影的光都要一张 shadow map，只给关键的几盏打开 |
| `kit.light_at(at, color, intensity, range)` | 固定在某处的光 |
| `kit.unlight(id)`、`kit.clear_lights()` | 熄灭一盏或全部 |

舞台最多保存 256 盏光，渲染器画出相机能看到的最亮的那些，所以一整个村子亮着灯的窗户也没问题。

::: tip 先设光，再设光锥
`kit.light` 会替换整盏光，包括它的光锥。修改聚光灯的颜色或亮度后，要再调用一次 `kit.cone`。
:::

光落下之后如何表现，是整个场景的设置，都取 0（关闭）到 1：

| 调用 | 作用 |
| --- | --- |
| `kit.bounce(strength)` | 光在落点上反弹，阳光照亮的墙会把旁边的地面也映亮 |
| `kit.reflections(strength)` | 屏幕上的内容映在光滑表面上：湿石头、金属、水面 |
| `kit.shafts(strength)` | 光在空气中显形：穿过树林的光束、雾中的灯柱 |
| `kit.auto_exposure(on)` | 曝光跟随画面亮度变化，就像从山洞走到阳光下时眼睛的适应 |

`kit.ambient(color)` 用于平面（2D）视图：没有光照到的地方取这个颜色。见 [2D 教程](/zh/tutorials/game-2d)。

## 水面与草地

```vs
kit.water(0.2, 0.3)
kit.grass(0, 90.0, 0.55)
kit.trample(player)
```

`kit.water(level, swell)` 用开阔水面淹没 `level` 米以下的一切，`swell` 从 0（平静如镜）到 1（起伏的大海）。水位以下的每个洼地都会注满，所以小岛中间的池塘和四周的海，一次调用就都有了。`kit.clear_water()` 把水排干。

`kit.grass(layer, density, height)` 在地形上某个地面图层覆盖的地方种草：0 是草地，1 是泥土，2 是岩石，3 是雪。`density` 是每平方米的草叶数（最多 400），`height` 是草高，单位米（最高 4）。草会随风摆动。`kit.trample(id)` 让实体脚下的草向两边分开（最多同时 8 个）；`kit.untrample(id)` 和 `kit.clear_grass()` 撤销。

## 表面

物体按模型自带的颜色绘制。`kit.finish(id, finish)` 指定它的表面材质：

```vs
kit.finish(crate_id, metal)
kit.finish(gem, glass)
```

| Finish | 看起来像 |
| --- | --- |
| `plain` | 默认的绘制方式 |
| `matte` | 没有高光：布、黏土、粉笔 |
| `glass` | 透明，折射身后的东西 |
| `metal` | 抛光金属 |
| `car_paint` | 带闪片的光亮车漆 |
| `glow` | 从内部发光 |

## 粒子、特效与碎片

```vs
kit.burst(spark, at(0.0, 2.0, 0.0), 40)
kit.emit(rocket, trail)
kit.effect(chimney, smoke)
kit.debris(at(0.0, 2.0, 0.0), 24, 0.12, 8.0, rgb(0.6, 0.5, 0.4))
kit.shake(0.4, 0.3)
```

| 调用 | 作用 |
| --- | --- |
| `kit.burst(kind, at, count)` | 一次性喷发，每次最多 256 个粒子。种类：`spark`、`smoke`、`dust`、`trail`、`fire`、`confetti`、`rain`、`snow` |
| `kit.emit(id, kind)` | 只要 `id` 还在，就从它身上持续发射 `kind`（最多 64 个发射器）；`kit.stop_emit(id)` |
| `kit.effect(id, effect)` | 在 `id` 所在处运行的 GPU 粒子特效：`smoke`、`fire`、`sparks` 或 `dust`，会替换它原有的特效；最多 256 个。`kit.stop_effect(id)` |
| `kit.debris(at, count, size, speed, color)` | 抛出 `count` 块（1 到 256）约 `size` 米大小的碎片，速度最高 `speed` m/s：墙体崩裂、木箱碎开 |
| `kit.shake(strength, seconds)` | 相机震动，幅度最大 `strength` 米，逐渐减弱；更强的震动会替换较弱的 |

粒子存在于舞台上，同时最多 4096 个；超出后，新粒子会顶替最早的那些。

软体道具跟随实体一起运动：

```vs
kit.jelly(slime, 0.75, rgb(0.25, 0.95, 0.55))
kit.cloth(flagpole, 1.3, 2.6, rgb(0.8, 0.2, 0.2))
```

`kit.jelly(id, radius, color)` 是一个果冻球（半径最大 4 米），会随实体的移动晃动，并因自重下垂。`kit.cloth(id, width, height, color)` 以上边缘挂在实体上（最大 4 × 6 米），会摆动，也会被风吹动。两者都落在实体下方的地面上。`kit.drop_soft(id)` 移除一个；舞台最多容纳 16 个。

## 画面

相机看到的内容先经过后期处理链，再经过调色。

```vs
kit.post("temporal")
kit.look("film")
kit.tone_curve("agx")
kit.vignette(0.3f32)
kit.focus(12.0f32, 3.0f32, 0.008f32)
```

`kit.post(level)` 选择后期处理链：

| 级别 | 作用 |
| --- | --- |
| `auto` | 由目标平台决定：桌面上有辉光和边缘平滑，带宽紧张的地方（手机、浏览器）只做平滑。默认值 |
| `off` | 按原样输出 |
| `smooth` | 单遍平滑边缘 |
| `glow` | 接近白色的部分周围产生辉光（bloom），并平滑边缘 |
| `temporal` | 辉光，加上跨多帧的边缘平滑：最稳定的画面 |

`kit.look(name)` 把整套调色设为一个预设。先调用它，再做细调：

| Look | |
| --- | --- |
| `none` | 不调色 |
| `film` | 胶片曲线、少许颗粒和暗角、高光带暖色辉光 |
| `noir` | 无色彩、更高对比度、暗角、颗粒 |
| `ink` | 沿轮廓和折痕描黑边 |

调色的每个部分也可以单独设置。保持在中性值的部分不产生开销：

| 调用 | 作用 | 中性值 |
| --- | --- | --- |
| `kit.tone_curve(name)` | 超过白色的亮度如何压缩：`neutral`（保持色相）、`aces`（对比强）、`agx`（高光趋向白色且不偏色）、`filmic`、`reinhard`、`linear`（直接截断） | `neutral` |
| `kit.grade(exposure, contrast, saturation)` | 曝光（档），然后是对比度和饱和度 | `0`、`1`、`1` |
| `kit.white_balance(temperature, tint)` | 大于 0 更暖、大于 0 更偏洋红，各取 −1 到 1 | `0`、`0` |
| `kit.vignette(strength)` | 四角变暗，0 到 1 | `0` |
| `kit.film_grain(strength)` | 胶片颗粒 | `0` |
| `kit.aberration(amount)` | 越靠近边缘，红蓝分离越明显 | `0` |
| `kit.glow_tint(color)` | 辉光叠加的颜色 | 白色 |
| `kit.fade(color, amount)` | 画面向 `color` 渐变，0 到 1 | `0` |
| `kit.zoom(zoom)` | 以中心放大 | `1` |
| `kit.focus(distance, range, blur)` | 景深：在 `distance` 米处及前后 `range` 米内清晰，模糊最多为画面高度的 `blur` | blur `0` |
| `kit.outlines(width, color, creases)` | 沿轮廓描出 `width` 点宽的线，`creases` 为真时折痕也描 | width `0` |
| `kit.motion_blur(shutter)` | 拖影覆盖一帧运动的 `shutter` 比例，0 到 1 | `0` |
| `kit.letterbox(height)` | 上下各一条黑边，各占画面高度的 `height`，0 到 0.5 | `0` |
| `kit.lut(asset("looks/dusk.cube"), amount)` | 最后用 `.cube` 文件里的颜色表调色，比例为 `amount` | `0` |

调色每帧修改也很便宜：受伤时的红色脉冲、菜单打开时的对焦、随速度增强的动态模糊。

## 自定义后期 Pass

`GameViewport` 可以让画面经过你自己的 [shader](/zh/guide/shaders)。`light_pass` 作用于辉光之前的光照画面，它提亮到超过白色的部分会产生辉光；`display_pass` 最后执行，作用于最终显示的画面。shader 以 `texture picture` 读取当前帧；如果声明了 `texture history`，还能读到这个 pass 上一帧的输出：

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

pass 的字段就是普通的绑定，可以跟随 state 或游戏查询（`game.shock()`），也能像其他属性一样做动画。

## 画质与开销

开销大的效果（阴影、反弹光、反射、环境光遮蔽、网格细节）都由一个设置统一调节：

```vs
kit.quality("adaptive")
kit.detail(1.0f32)
kit.occlusion_culling(true)
```

| `kit.quality(tier)` | |
| --- | --- |
| `auto` | 每项由目标平台决定。默认值 |
| `low`、`medium`、`high`、`ultra` | 决定 shadow map 尺寸、环境光遮蔽的搜索范围、反射的距离、反弹光、网格的细节层级，以及绘制的像素比例 |
| `adaptive` | 在各档之间切换，并在档内调整像素比例，让每帧都在屏幕刷新周期内完成 |

| 调用 | 作用 | 默认 |
| --- | --- | --- |
| `kit.detail(pixels)` | 网格较简化的层级在画面上允许偏差多少像素；`0` 表示每个网格都完整绘制，或按画质档决定 | `0` |
| `kit.occlusion_culling(on)` | 跳过被屏幕上最大的不透明物体挡住的部分。画面不变，置身墙间时每帧耗时更少 | 关 |
| `kit.gpu_cull(on)` | 在 GPU 上逐行剔除同一网格的大量实例。对大范围散布的重网格有效；不支持的设备照常在 CPU 上剔除 | 关 |

在手机和浏览器上，从 `adaptive` 开始：它会守住帧率，有余力时再把细节加回来。

## 从白天到黑夜

随时间变化的设置放在 `frame_update` 里，它在每个绘制帧运行，并带有帧时钟。下面的例子里，太阳每两分钟划过一次天空；雾、调色和白平衡随之变化，夜里星星出现：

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

![两分钟一天中的十二个时刻：晨光下的山丘与池塘、黄昏、深蓝的夜，然后是黎明](/guide/game-3d/day.webp)

[3D 教程](/zh/tutorials/game-3d) 就是这样搭起一整座小岛：会发光的火种、投下阴影的提灯，还有渐渐降临的夜晚。[examples/game3d](https://github.com/visoui/viso/tree/main/examples/game3d) 用到了本页几乎所有调用。调度器和 World 见 [游戏开发](/zh/guide/game)；全部 kit 调用见 [游戏 API](/zh/reference/game)。
