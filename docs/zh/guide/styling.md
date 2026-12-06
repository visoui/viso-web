# 样式

每个节点都能绘制背景、边框、圆角和阴影。可复用的外观——包括控件对悬停、按下和焦点的反应——写进 `style`。颜色与各种尺度来自 `theme`，它跟随系统的浅色或深色方案。本页依次介绍这三者。

## 绘制一个框

```vs
Column {
    width: 280dp
    gap: 6dp
    padding: 16dp
    corner_radius: 14dp
    background: theme.colors.surface
    border: Border { width: 1dp, color: theme.colors.outline }
    shadow: Shadow { y: 2dp, blur: 8dp, color: #0000001f }
    Text("A card") { font_weight: FontWeight::semibold }
    Text("Painted with the theme's surface color.") { color: theme.colors.muted }
}
```

| 属性 | 类型 | 绘制的内容 |
| --- | --- | --- |
| `background` | 颜色、`Fill` 或它们的列表 | 框的填充层，自下而上 |
| `corner_radius` | 长度或 `CornerRadius` | 圆角，四角同一半径或各角各自的（`%` 相对较短的一边） |
| `corner_shape` | `CornerShape` | 角的曲线：`round`、`smooth`、`squircle` 等 |
| `border` | `Border { width, color }` | 框内侧的描边，不影响布局 |
| `shadow` | `Shadow` 或其列表 | 投影；`inset: true` 时为内阴影 |
| `opacity` | `F32`，0–1 | 把节点及其子树作为一层淡化 |
| `clip` | `Bool` | 按框及其圆角裁剪子节点 |
| `backdrop` | `Backdrop { .. }` | 覆盖在背后内容上的磨砂或液态玻璃 |

这些属性都不会触发布局：改变它们只重绘该节点。

### 颜色

颜色字面量是 sRGB 的十六进制，可带 alpha：

| 字面量 | 含义 |
| --- | --- |
| `#3b6cf0` | 不透明 |
| `#3b6cf033` | 20% alpha |
| `#fff`、`#fff8` | 简写 |

用 `const` 给调色板起名，从 kit 文件里 export：

```vs [src/kit.vs]
export const PINK: Color = #fb7299
export const PINK_WASH: Color = #fb72991f
```

### 填充与渐变

`background` 接收若干层，从底部开始依次绘制：

```vs
Stack { width: 150dp; height: 100dp; corner_radius: 12dp; background: Fill::linear { angle: 90deg, colors: [#3b6cf0, #e64980] } }
Stack { width: 150dp; height: 100dp; corner_radius: 12dp; background: Fill::radial { x: 0.3, y: 0.3, colors: [#ffffff, #7048e8] } }
Stack {
    width: 150dp
    height: 100dp
    corner_radius: 12dp
    background: [
        Fill::color(#1098ad),
        Fill::linear { colors: [#ffffffb0, #ffffff00], stops: [0.0, 0.5] },
    ]
}
```

| Fill | 字段 |
| --- | --- |
| `Fill::color(c)` | 纯色（直接写颜色即是它） |
| `Fill::linear { .. }` | `angle`（默认 `180deg`，自上而下）、`colors`、可选 `stops` |
| `Fill::radial { .. }` | 圆心 `x`、`y`（框的 0–1 比例）、`colors`、可选 `stops` |
| `Fill::image { .. }` | `asset`、`fit`、`opacity`——见 [资源](/zh/guide/assets) |

渐变在线性 RGB 中插值，中段不会发灰发脏。

### 阴影

```vs
Stack { width: 90dp; height: 60dp; corner_radius: 8dp; background: theme.colors.background; shadow: theme.elevation.medium }
Stack {
    width: 90dp
    height: 60dp
    corner_radius: 8dp
    shadow: [
        Shadow { y: 6dp, blur: 16dp, color: #00000038 },
        Shadow { y: 1dp, blur: 0dp, color: #ffffff40, inset: true },
    ]
}
```

`Shadow` 的字段：`x`、`y`（偏移，默认 `0dp`/`2dp`）、`blur`（默认 `8dp`）、`spread`、`color`、`inset`。

### 角

`corner_shape` 决定盒子的角取什么曲线。`smooth` 在对角线上与同半径的 `round` 角同处，但沿每条边更早开始转弯，所以边与角相接处曲线不会折，类似 Apple 界面里的连续圆角。`squircle` 是另一条曲线，即 `superellipse(2)`：它画在与 `round` 同样大的方框里，所以同半径下看起来更方。其余还有 `bevel`、`scoop`、`square`、`notch` 和 `superellipse(k)`。填充、边框、阴影、`clip`、命中测试和玻璃都沿同一条曲线。期望类型是 `CornerShape` 的地方只写 variant 即可：`corner_shape: smooth`、`corner_shape: superellipse(3.0)`。

`corner_radius` 可以是一个长度（四个角相同），也可以是 `CornerRadius`，每个角各取各的。四个角是 `top_start`、`top_end`、`bottom_end` 和 `bottom_start`，起止随布局方向，从右到左的布局里左右互换；没写的角是直角。`CornerRadius::top(v)`、`bottom(v)`、`start(v)`、`end(v)` 圆一条边上的两个角。四个角取同一个 `corner_shape`，过渡时每个角各自走到自己的半径。

```vs
Row {
    gap: 12dp
    Stack { width: 80dp; height: 80dp; corner_radius: CornerRadius { top_start: 20dp }; corner_shape: smooth; background: #3b6cf0 }
    Stack { width: 80dp; height: 80dp; corner_radius: CornerRadius::top(16dp); corner_shape: smooth; background: #3b6cf0 }
    Stack {
        width: 120dp
        height: 48dp
        corner_radius: CornerRadius { top_start: 12dp, top_end: 12dp, bottom_end: 3dp, bottom_start: 12dp }
        corner_shape: smooth
        background: #34c759
    }
}
```

`concentric: true` 让盒子的角与外层最近一个带圆角的盒子保持等距：每个角取外层对应角的半径，减去这两个角之间的间距。每次布局后都会重算，所以会跟着 padding 和外层半径的变化走。盒子自身的 `corner_radius` 是每个角取的下限：离外层对应角很远、或外层那个角是直角时，就用它。

```vs
Column {
    width: 240dp
    padding: 10dp
    corner_radius: 16dp
    corner_shape: smooth
    background: #2b2d6e
    Column {
        width: fill
        padding: 10dp
        concentric: true
        corner_shape: smooth
        background: #6a3f9e
        Stack {
            width: fill
            height: 40dp
            concentric: true
            corner_radius: 4dp
            corner_shape: smooth
            background: #d6607a
        }
    }
}
```

### 玻璃上的墨色

`adaptive_ink: true` 让节点及其子树用一种墨色绘制：背后暗时为白色，亮时为黑色。墨色由 GPU 根据节点背后的内容选出，不读回、不差一帧。在玻璃上时它读的是玻璃显示出来的样子（包括色调），所以 `Backdrop::regular()` 工具条上的文字在背后内容移动时始终清晰。只有节点的覆盖范围起作用，节点自身的颜色不起作用。

```vs
BlurView {
    height: 48dp
    padding: EdgeInsets { start: 22dp, end: 22dp }
    corner_radius: 50%
    corner_shape: smooth
    justify: Justify::center
    align: Align::center
    backdrop: Option::Some(Backdrop { interactive: true, ..Backdrop::regular() })
    Text("Share") { font_weight: FontWeight::semibold; adaptive_ink: true }
}
```

`interactive: true` 时，按下会在落点点亮玻璃，并让背后的内容泛起涟漪。

## Style

`style` 为某种 widget 命名一组属性，外观写一次就能到处用：

```vs [src/kit.vs]
export style Filled for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: EdgeInsets::axes(inline: 16dp, block: 9dp)
    font_weight: FontWeight::semibold
    transition.background: Transition { duration: 120ms }

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
        scale: 0.97
    }
    when disabled {
        background: theme.colors.outline
        color: theme.colors.muted
    }
}
```

用 `styles` 列表应用：

```vs
Button("Save") { styles: [Filled]; on click { save() } }
Button("Cancel") { styles: [Outlined, Compact] }
```

style 的组合规则：

1. 按列表从左到右应用，后面的覆盖前面的。
2. 同一 style 内，`when` 块按源码顺序在基础属性之后应用，所以按 静止 → `hover` → `pressed` → `focus_visible` → `disabled` 的顺序书写。
3. 直接写在节点上的属性**优先于所有 style**。依赖状态的外观要放在 style 里，否则节点自己的值会把它们盖住。

style 会按它的 widget 检查：只能设置该 widget 拥有的属性，在 `Text` 上写 `styles: [Filled]` 是类型错误。style 里不能有 handler 或 state。

### 状态选择器

| 选择器 | 成立条件 |
| --- | --- |
| `hover` | 指针在节点上（触摸设备上恒为假） |
| `pressed` | 主按钮或手指正按在节点上 |
| `focused` | 节点持有焦点 |
| `focus_visible` | 焦点由键盘移入 |
| `disabled` | `enabled: false` |
| `checked` | `Toggle` 或 `CheckBox` 处于选中 |
| `selected` | 选中的标签页、分段或单选项 |
| `expanded` | `Disclosure` 处于展开 |
| `invalid` | 输入控件的 `invalid: true` |
| `dragging`、`drop_over` | 正被拖动 / 拖动经过的放置目标 |

可以组合：`when hover && !disabled { .. }`、`when (focused || hover) { .. }`。

::: info 说明
被 `when` 切换的布局属性（比如悬停时的 `padding`），必须在同一 style 中另有不带 `when` 的基础值，否则报 `E3711`。
:::

### 基于已有 style

style 可以用 `:` 以其他 style 为基础——先应用它们，再应用自己的属性：

```vs
style Compact for Button {
    padding: EdgeInsets::axes(inline: 10dp, block: 4dp)
}

export style FilledCompact for Button: Filled + Compact {
    corner_radius: 6dp
}
```

### 给自己的组件加 style

针对你自己组件的 style，可以设置标了 `@styleable` 的 input，并按标了 `@selector` 的成员切换：

```vs
export component Pill {
    input label: String
    @styleable
    input tint: Color = #868e96
    @selector
    input selected: Bool = false

    view {
        Row {
            padding: EdgeInsets::axes(inline: 12dp, block: 6dp)
            corner_radius: 16dp
            background: tint
            Text(label) { color: #ffffff }
        }
    }
}

export style AccentPill for Pill {
    when selected { tint: theme.colors.accent }
}
```

```vs
Pill { label: "GPU"; selected: true; styles: [AccentPill] }
```

`@selector` 可以标在 `Bool` 类型的 input、state 和 computed 上；名字不能与 `hover` 等标准选择器相同。

::: warning 规划中
在针对用户组件的 style 中，`when hover` / `pressed` / `focused` 暂时还不能切换其 input（`E3711`）。可以把这类外观放在组件内部某个 widget 的 style 上——比如它根 `Stack` 上的 `styles: [Round]`。
:::

## 过渡

`transition.<属性>` 让属性缓动到新值，而不是跳变：

```vs
Stack {
    width: 56dp
    height: 56dp
    corner_radius: 28dp
    background: if lit { theme.colors.primary } else { theme.colors.outline }
    translate: Offset { x: if there { 240dp } else { 0dp }, y: 0dp }
    transition.background: Transition { duration: 200ms }
    transition.translate: Transition { duration: 500ms, easing: Easing::ease_in_out }
}
```

过渡适用于 `background`、`opacity`、`translate`、`scale`、`corner_radius`、固定的 `width`/`height`、文字 `color` 等。缓动曲线有 `linear`、`ease_in_out`、`out_back`、`out_bounce`、`out_elastic` 以及弹簧。弹簧不取时长：它像质点一样运动，目标改变时速度延续。`Easing::spring(stiffness, damping, mass)` 按物理参数给出；`Easing::spring_response(response, bounce)` 按摆动一次所需的秒数和越过目标的回弹程度给出：`0` 不回弹，越接近 `1` 回弹越多，小于 `0` 时缓慢靠近。过渡会遵循系统的"减少动态效果"设置。

```vs
transition.translate: Transition { easing: Easing::spring_response(0.35f32, 0.2f32) }
```

## 主题

`theme` 在每个 view、style 和 computed 中都可用。它保存内置 widget 绘制所用的调色板和尺度，读取它能让你的 UI 与内置控件保持一致：

```vs
Text("Muted note") { color: theme.colors.muted; font_size: theme.typography.caption_size }
Column { padding: theme.spacing.large; corner_radius: theme.radius.medium; shadow: theme.elevation.low }
```

| 分组 | 字段 |
| --- | --- |
| `theme.colors` | `background`、`foreground`、`surface`、`on_surface`、`primary`、`on_primary`、`primary_hover`、`accent`、`muted`、`outline`、`error`、`on_error`、`focus_ring`、`scrim` |
| `theme.typography` | `base_size`（`14sp`）、`caption_size`（`0.85em`）、`title_size`（`1.25em`）、`headline_size`（`1.6em`）、`family` |
| `theme.spacing` | `xsmall` 2dp、`small` 4dp、`medium` 8dp、`large` 16dp、`xlarge` 24dp |
| `theme.radius` | `small` 4dp、`medium` 8dp、`large` 12dp |
| `theme.elevation` | `low`、`medium`、`high`（阴影） |
| `theme.motion` | `short` 100ms、`medium` 200ms、`long` 350ms、`standard`、`emphasized`（缓动） |

### 浅色与深色

开箱即用：应用跟随系统的配色方案，系统切换时在内置的浅色与深色主题之间切换。所有读取 `theme` 的东西都会重绘，不会重新布局。

从 `env.color_scheme` 读取当前方案，用 `viso::appearance` 让用户选择：

```vs
import viso::appearance::{prefer_light, prefer_dark, follow_system}

export component AppearancePicker {
    state chosen: U32 = 2

    view {
        SegmentedControl {
            semantics.label: "Appearance"
            bind selected <=> chosen
            on selected_changed(e) {
                match e.value {
                    0 => { prefer_light() }
                    1 => { prefer_dark() }
                    _ => { follow_system() }
                }
            }
            Text("Light")
            Text("Dark")
            Text("System")
        }
    }
}
```

这一选择作用于所有窗口，也会同步给系统，所以系统为窗口绘制的部分（窗口按钮、窗口材质）会跟着变。它不会自动保存；想记住它，就用 `@persist` 保存选择并在启动时再次调用（见 [持久化](/zh/guide/persistence)）。

::: tip 跟随方案的颜色
`#ffffff` 这样写死的颜色在深色模式下不会变。文字和表面请读取 `theme.colors.*`；字面量留给在两种方案下都适用的品牌色。
:::

### 窗口背后

窗口可以在应用没有绘制的地方透出桌面。先在 Rust 里让窗口以某种材质打开（应用 `window_config` 中的 `material`，见 [Rust 集成](/zh/guide/rust-integration#应用)），之后就能在运行时从 view 里切换材质：

| `WindowMaterial` | 窗口背后显示 |
| --- | --- |
| `none` | 什么都没有：应用自己的背景 |
| `mica`、`mica_alt` | 桌面的颜色，经过强模糊并着色（Windows 上是 Mica，macOS 上是窗口背景材质） |
| `acrylic` | 较轻的磨砂效果，适合临时窗口 |
| `vibrancy` | macOS 侧边栏的 vibrancy；Windows 上为 Mica |
| `blur` | 模糊但不着色的桌面 |
| `transparent` | 原样的桌面 |

```vs
import viso::appearance::{set_window_material, set_window_blur, WindowMaterial}

export component Backdrop {
    // What shows behind the window: blurred (0), clear (1) or solid (2).
    state behind: U32 = 0
    state blur: F32 = 30.0

    effect material when (behind) {
        transaction {
            set_window_material(match behind {
                1 => WindowMaterial::transparent,
                2 => WindowMaterial::none,
                _ => WindowMaterial::blur,
            })
        }
    }

    effect blurring when (blur) {
        transaction { set_window_blur(blur) }
    }

    view {
        Stack {
            width: fill
            height: fill
            // A tint over the desktop: its opacity sets how much shows through.
            Column { width: fill; height: fill; background: #1d2028; opacity: 0.65 }
            SegmentedControl {
                semantics.label: "Behind the window"
                bind selected <=> behind
                Text("Blurred")
                Text("Clear")
                Text("Solid")
            }
        }
    }
}
```

`set_window_blur(points)` 设置 `blur` 对桌面的模糊半径，`system_window_blur()` 恢复系统默认半径。没有以材质打开的窗口始终不透明，view 怎么要求都不会变。材质由 macOS 和 Windows 11 的系统绘制；其他平台上窗口显示主题背景；如果用户在系统里开启了“减少透明度”，`blur` 也是不透明的。

### 声明主题

`theme` 声明是主题 record 的一个带类型的值。省略的字段取默认值；`colors` 与 `elevation` 没有默认值，所以没有基础主题时两者都要给出。主题可以用 `:` 基于另一个主题，`..` 复制分组中其余的字段：

```vs [src/brand.vs]
export theme Brand {
    colors = ColorPalette {
        background: #ffffff,
        foreground: #1b1f24,
        surface: #f5f6f8,
        on_surface: #1b1f24,
        primary: #fb7299,
        on_primary: #ffffff,
        primary_hover: #e85d86,
        accent: #00aeec,
        muted: #69707e,
        outline: #d0d5dd,
        error: #d93a3a,
        on_error: #ffffff,
        focus_ring: #fb729999,
        scrim: #00000066,
    }
    elevation = ElevationScale {
        low: Shadow { y: 1dp, blur: 2dp, color: #00000024 },
        medium: Shadow { y: 2dp, blur: 6dp, color: #0000002e },
        high: Shadow { y: 6dp, blur: 16dp, color: #00000038 },
    }
    radius = RadiusScale { small: 6dp, medium: 10dp, large: 16dp }
}

export theme BrandRoomy: Brand {
    spacing = SpacingScale { large: 24dp, xlarge: 32dp }
    colors = ColorPalette { accent: #7048e8, ..Brand.colors }
}
```

编译器会检查每个字段的名字和类型、必填项是否齐全，以及基础主题之间是否成环。

::: warning 规划中
把声明的主题设为运行中应用的主题，目前还没有开放给应用代码：现在应用使用内置的浅色与深色主题。在此之前，请把品牌色放在 export 的 `const` 和 style 中。
:::

源码：[examples/theme](https://github.com/visoui/viso/tree/main/examples/theme)、[examples/animation](https://github.com/visoui/viso/tree/main/examples/animation)、[examples/tabs](https://github.com/visoui/viso/tree/main/examples/tabs)。

## 下一步

- [文本](/zh/guide/text)——排版、字体与富文本
- [资源](/zh/guide/assets)——把图片用作背景
- [无障碍](/zh/guide/accessibility)——对比度、焦点与减少动态效果
