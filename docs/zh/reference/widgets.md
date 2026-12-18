# Widget

本页列出 `.vs` 视图里可用的全部内置 widget：每个的属性、事件与子节点。先看[公共属性](#公共属性)，这些是每个 widget 都接受的；再按需查具体 widget。

## 怎么读本页

- **主属性**（primary）：可以写在 widget 名后的括号里，`Text("Hi")` 等同于 `Text { text: "Hi" }`。
- **双向**（two-way）：可以放在 `bind` 左侧，如 `bind value <=> name;`。widget 通过 `changed` 事件写回变更；第二个双向属性则通过 `<property>_changed` 写回。如果只写 `value: name;`，属性是受控的：只有你的 handler 改了 state，它才会变。
- **可样式化**（styleable）：`style` 可以设置它，也可以在 `when hover` 等状态选择器下设置。见[样式](/zh/guide/styling)。
- **可本地化**（localizable）：这个属性显示给用户读的文字，应该写 `tr("key")`。见[国际化](/zh/guide/i18n)。
- **子节点**：直接写的子节点进入 widget 的默认 slot。「任意个」「至多一个」「无」说明它能接收几个。

除非小节另有说明，每个 widget 都接受[公共属性](#公共属性)、`semantics.*` 与 `transition.*` 两组属性，以及[标准事件](#标准事件)。widget 自己的属性在这些之上另加。

### 值提升

在属性绑定的右侧，编译期会替你做几种转换：

| 写法 | 期望类型 | 结果 |
| --- | --- | --- |
| `640dp` | `Option<MixedLength>` | `Option::Some(640dp)`。任何 `T` 都可以提升为 `Option<T>` |
| `100% - 32dp` | `Sizing` | `Sizing::fixed(100% - 32dp)` |
| `12dp` | `EdgeInsets` | `EdgeInsets::all(12dp)` |
| `12dp` | `CornerRadius` | `CornerRadius::all(12dp)` |
| `#3b6cf0` | `List<Fill>` | `[Fill::color(#3b6cf0)]`。`Color` 提升为 `Fill`，`T` 提升为 `List<T>` |
| `center`、`fill`、`semibold` | 某个 enum | `Align::center`、`Sizing::fill {}`、`FontWeight::semibold` |
| `fill { weight: 2.0 }`、`superellipse(3.0)` | 某个 enum | `Sizing::fill { weight: 2.0 }`、`CornerShape::superellipse(3.0)` |

这些提升只用于属性绑定和 record 字段。省略类型名写 variant、record 或函数，在期望类型已知的地方都可以，包括实参和带类型的 `let`（见[表达式](/zh/reference/dsl/expressions#省略类型名)）。如果同名的 state、input 或函数也在作用域里，编译器会报歧义。

## 公共属性

### 布局

除 `Fragment` 外的每个节点都接受。除 `styles` 外，其余都可以由 style 设置。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | `Sizing` | 依 widget 而定 | `%` 相对父节点内容盒 |
| `height` | `Sizing` | 依 widget 而定 | |
| `min_width` | `MixedLength` | `0dp` | |
| `min_height` | `MixedLength` | `0dp` | |
| `max_width` | `Option<MixedLength>` | `None` | `None` 表示不设上限 |
| `max_height` | `Option<MixedLength>` | `None` | |
| `padding` | `EdgeInsets` | `EdgeInsets::zero()` | 只用于容器、`Button` 和 `TextInput`；写在其他节点上会编译报错 |
| `margin` | `EdgeInsets` | `EdgeInsets::zero()` | 可以为负，不会折叠 |
| `corner_radius` | `CornerRadius` | `0dp` | 各角的半径：一个长度即四角相同；`CornerRadius { top_start, top_end, bottom_end, bottom_start }` 或 `CornerRadius::top`/`bottom`/`start`/`end`，起止随布局方向；`%` 相对盒子的短边 |
| `corner_shape` | `CornerShape` | `CornerShape::round` | 角的曲线：`round`、`smooth`、`squircle`、`bevel`、`scoop`、`square`、`notch` 或 `superellipse(k)` |
| `concentric` | `Bool` | `false` | 让每个角与外层最近一个带圆角的盒子的对应角保持等距；自身的 `corner_radius` 是下限 |
| `adaptive_ink` | `Bool` | `false` | 节点及其子树用一种墨色绘制：背后暗时为白，亮时为黑，按背后的内容选出 |
| `background` | `List<Fill>` | `[]` | 多层填充，从下往上画 |
| `border` | `Option<Border>` | `None` | 画在盒内，不占布局空间 |
| `shadow` | `List<Shadow>` | `[]` | 外阴影或 `inset` 内阴影；`theme.elevation.*` 就是 shadow |
| `backdrop` | `Option<Backdrop>` | `None` | 把盒子变成玻璃：模糊、提饱和并着色其背后的内容 |
| `ripple` | `Bool` | 随平台 | 按下时的墨迹；Android 上 `Button`、`Chip` 默认开启 |
| `glass_merge` | `Dp` | `0dp` | 子节点中相同的玻璃相距小于该值时融成一个表面 |
| `styles` | `List<StyleRef<T>>` | `[]` | 要应用的 style，如 `styles: [Filled]` |

`Sizing` 决定盒子在一个轴上占多大空间：

| 值 | 含义 |
| --- | --- |
| 长度，或 `Sizing::fixed(v)` | 就是这个尺寸，受 `min_*`/`max_*` 限制 |
| `fill`，或 `Sizing::fill { weight: 2.0 }` | 在 flex 主轴上按权重分剩余空间，在其他轴上占满可用尺寸 |
| `fit` | 内容的尺寸，不超出可用空间 |
| `min_content` / `max_content` | 内容允许的最窄尺寸 / 不换行时的尺寸 |

`Text`、`Button`、`Image` 这类叶子节点两个轴都默认 `fit`，视图根节点铺满窗口，容器的默认值写在下面各自的小节里。`100%` 不等于 `fill`：百分比相对父节点内容盒，`fill` 分的是剩下的空间。见[布局](/zh/guide/layout)。

::: details 详情：这些属性用到的 Record
```vs
export record EdgeInsets {
    top: MixedLength = 0dp
    end: MixedLength = 0dp
    bottom: MixedLength = 0dp
    start: MixedLength = 0dp
}
export record CornerRadius {
    top_start: MixedLength = 0dp
    top_end: MixedLength = 0dp
    bottom_end: MixedLength = 0dp
    bottom_start: MixedLength = 0dp
}
export record Border { width: Dp = 1dp; color: Color }
export record Shadow {
    x: Dp = 0dp
    y: Dp = 2dp
    blur: Dp = 8dp
    spread: Dp = 0dp
    color: Color
    inset: Bool = false
}
export enum Fill {
    color(Color)
    linear { angle: Angle = 180deg; colors: List<Color>; stops: List<F32> = []; inset: EdgeInsets = 0dp }
    radial { x: F32 = 0.5; y: F32 = 0.5; colors: List<Color>; stops: List<F32> = []; inset: EdgeInsets = 0dp }
    image { asset: ImageAsset; fit: ImageFit = cover; opacity: F32 = 1.0; inset: EdgeInsets = 0dp }
}
```
`EdgeInsets` 另有构造函数 `EdgeInsets::zero()`、`EdgeInsets::all(v)` 和 `EdgeInsets::axes(inline: a, block: b)`。`CornerRadius` 有 `CornerRadius::all(v)`，以及圆一条边上两个角的 `top(v)`、`bottom(v)`、`start(v)` 和 `end(v)`。`Backdrop` 的字段有 `blur`（`30dp`）、`saturation`（`1.8`）、`tint`（`#ffffff40`）、`noise`、`luminosity`、`refraction`、`bevel`（`20dp`）、`dispersion`、`highlight`、`light`（`315deg`）、`adaptive`、`fallback` 和 `interactive`。预设有 `Backdrop::regular()` 和 `Backdrop::clear()`。
:::

### 变换与可见性

变换在布局之后才生效，所以不会挤动兄弟节点。命中测试按变换后的形状来算。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `translate` | `Offset` | `Offset::zero()` | 物理方向的 `x`/`y`，RTL 下不翻转；不能用 `%` |
| `scale` | `F32` | `1.0` | 绕 `transform_origin` 缩放 |
| `rotation` | `Angle` | `0deg` | 顺时针 |
| `transform_origin` | `Alignment2D` | `Alignment2D::center` | |
| `opacity` | `F32` | `1.0` | 截断到 0..1；为 `0.0` 时节点仍能被点中 |
| `clip` | `Bool` | `false` | 把子树的绘制与命中裁到带圆角的盒子内 |
| `visible` | `Bool` | `true` | `false` 时保留布局空间，但不绘制、不命中，也不进无障碍树；要连空间一起去掉就用 `if` |
| `sticky` | `Bool` | `false` | 停在最近滚动视口的起始边，直到被父节点推走 |
| `hero` | `Option<String>` | `None` | 共享元素标签，在 `NavigationStack` 换页时飞过去 |
| `paint` | `Shader` | — | 先把节点及其子树画到离屏，再经由一个采样这份结果的 brush shader 画出来；值是该 shader 的参数。不可样式化。见 [Shader](/zh/guide/shaders#paint) |

### 焦点、指针与拖放

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `focusable` | `Bool` | `false`；交互 widget 为 `true` | Tab 顺序就是源码顺序 |
| `autofocus` | `Bool` | `false` | 只在首次挂载时读取 |
| `focus_ring` | `Bool` | `true` | 自己画焦点时设为 `false`，比如用 `when focus_visible` |
| `access_key` | `String` | 无 | Alt 加该键激活节点；Apple 系统上不生效 |
| `enabled` | `Bool` | `true` | `false` 时子树不响应任何输入，并开启 `disabled` 选择器 |
| `cursor` | `Cursor` | 继承 | `pointer`、`text`、`grab`、`not_allowed`、`resize_ew` 等 |
| `drag_axis` | `Option<Axis>` | `None` | 只沿一个轴拖动，另一个轴照常滚动 |
| `drag` | `Option<String>` | `None` | 让节点成为拖放源，携带这段文本 |
| `drag_kind` | `String` | `"text"` | `"text"`、`"uri"`、`"files"`（每行一个路径），或应用自己命名的种类 |
| `drop_accepts` | `List<String>` | `[]` | 让节点成为放置目标，接收列出的种类 |
| `drop_operation` | `DropOperation` | `DropOperation::move` | `move`、`copy` 或 `link` |

### `semantics.*`

这一组只影响无障碍树，见[无障碍](/zh/guide/accessibility)。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `semantics.role` | `Role` | widget 的默认角色 | 必须是常量 `Role::…` |
| `semantics.label` | `Option<String>` | 由内容推导 | 可本地化；即可访问名称 |
| `semantics.hint` | `Option<String>` | `None` | 可本地化 |
| `semantics.value` | `Option<String>` | 由 widget 给出 | 用于自定义控件；标准 widget 会自动报告自己的值 |
| `semantics.live` | `LiveRegion` | `LiveRegion::off` | `polite` 或 `assertive`；必须是常量 |
| `semantics.hidden` | `Bool` | `false` | 把子树移出无障碍树，但照常绘制 |
| `semantics.heading_level` | `Option<U8>` | `None` | 配合 `Role::heading` 使用 |
| `semantics.merge` | `Bool` | `false` | 把整个子树读作一项；必须是常量 |

默认角色如下。`Button` 是 `button`。`Toggle` 和 `CheckBox` 是 `check_box`。`Chip` 有 `selected` 时是 `check_box`，否则是 `button`。`Slider` 和 `Knob` 是 `slider`。`TextInput` 是 `text_field`。`NumberField` 和 `Stepper` 是 `spin_button`。`Tabs` 是 `tab_list`，每个页签是 `tab`。`RadioGroup` 和 `SegmentedControl` 的每一项是 `radio`。`Text`、`LinkLabel` 和 `Badge` 是 `label`。`Avatar` 是 `image`。`Modal` 和 `Sheet` 是 `dialog`。`Toast` 是 `status`。三个进度 widget 是 `progress_indicator`。`NavigationStack` 是 `navigation`。`VirtualList` 是 `list`。其他容器是 `group`。`Image`、`Svg`、`Video` 和 `CameraView` 有 `semantics.label` 时读作 `image`；没有时算装饰，读屏不会念。

在普通容器上写 `click`、`tap`、`long_press`、`drag_*`、`swipe`、`pinch_*` 或 `key_down` handler 时，如果节点没有非 `group` 的角色、没有名称、没有 `focusable: true` 加 `on click`，编译器会给出警告。

### `transition.*`

每个成员让同一节点的对应属性在挂载后值变化时缓动过去。成员有 `transition.translate`、`transition.scale`、`transition.rotation`、`transition.opacity`、`transition.background`、`transition.color`、`transition.corner_radius`、`transition.width` 和 `transition.height`。每个成员的值是一个 `Transition`：

| 字段 | 类型 | 默认值 |
| --- | --- | --- |
| `duration` | `Duration` | `200ms` |
| `delay` | `Duration` | `0ms` |
| `easing` | `Easing` | `Easing::ease_out`（还有 `linear`、`ease_in_out`、`out_back`、`out_bounce`、`cubic_bezier(..)`、`spring(stiffness, damping, mass)`、`spring_response(response, bounce)` 等） |
| `reduced` | `ReducedMotion` | `ReducedMotion::instant`：系统要求减少动态效果时直接跳到终值 |

```vs
Stack {
    width: 120dp
    height: 120dp
    corner_radius: if lit { 60dp } else { 12dp }
    background: if lit { #f08c00 } else { #3b6cf0 }
    transition.background: { duration: 400ms }
    transition.corner_radius: { duration: 400ms, easing: out_back }
}
```

`width`/`height` 只在固定尺寸之间做动画，而且每帧都会重新布局；其余成员的动画不触发布局。

### 标准事件

节点声明了某个 handler，才会参与对应的输入。路由事件按 capture → target → bubble 的顺序分派，handler 里可以调用 `e.stop_propagation()` 或 `e.prevent_default()`。

| 事件 | Payload | 路由 | 触发时机 |
| --- | --- | --- | --- |
| `click` | `ClickEvent` | 是 | 轻点，或在焦点节点上按 Enter/Space，或辅助技术的点击 |
| `tap`、`double_tap` | `TapEvent` | 是 | 只来自指针；节点同时有 `double_tap` 时，`tap` 会等过双击时间再触发 |
| `long_press` | `LongPressEvent` | 是 | 按住 500 ms |
| `drag_start`、`drag_move`、`drag_end` | `DragEvent` | 是 | 移动超过阈值后开始的平移 |
| `swipe` | `SwipeEvent` | 是 | 以 400 dp/s 以上的速度松手的拖动 |
| `pinch_start`、`pinch_move`、`pinch_end` | `PinchEvent` | 是 | 双指、触控板捏合或旋转，或按住 Control 转动滚轮 |
| `pointer_down`、`pointer_move`、`pointer_up` | `PointerEvent` | 是 | 原始指针样本 |
| `hover_enter`、`hover_leave` | `HoverEvent` | 否 | 只来自鼠标；别让任何功能只靠 hover 才能用 |
| `key_down`、`key_up` | `KeyEvent` | 是，沿焦点链 | 按键按下和抬起 |
| `link` | `LinkEvent` | 是 | 节点或其下文字里的链接被激活 |
| `drop`、`drop_enter`、`drop_leave` | `DropEvent` | 是 | 放置目标收到数据 |
| `drop_end` | `DropEnd` | 是 | 拖放源的这次拖动结束，放下或放回 |
| `animation_end` | `AnimationEnd` | 否 | 通过节点引用发起的动画结束 |
| `open_url` | `OpenUrlEvent` | 否 | 应用被它声明的链接打开 |
| `open_files` | `OpenFilesEvent` | 否 | 应用被要求打开它的文档类型的文件 |

各 Payload 的字段：

- `ClickEvent { position: Option<Point>, modifiers }`：键盘和辅助技术激活时 `position` 为 `None`。
- `TapEvent`、`LongPressEvent` 和 `HoverEvent` 都是 `{ position, pointer_kind }`。
- `PointerEvent { position, button, buttons, pointer_kind, modifiers }`。
- `DragEvent { position, delta, total, velocity }`。
- `SwipeEvent { direction, position, velocity }`。
- `PinchEvent { position, scale, rotation, scale_delta, rotation_delta, pan }`。
- `KeyEvent { key, repeat, modifiers }`。
- `LinkEvent { url }`。
- `DropEvent { position, kind, text, files, operation }` 和 `DropEnd { operation }`。
- `AnimationEnd { target, finished }`。
- `OpenUrlEvent { url }` 和 `OpenFilesEvent { paths: List<String> }`。它们来自应用而不是输入：每个挂载着且声明了它的节点都会收到每个链接或每批文件，在应用的 `Application::on_open_url` / `on_open_files` 之后，启动应用的那个链接也一样。网页在 URL 带 `#` 片段时收到自己的 URL：载入时一次，之后每次变化一次；网页不会被用来打开文件。

位置都是节点局部坐标，单位 dp。

::: warning 规划中
Schema 里已经声明了 `pointer_cancel`（`PointerEvent`）、`scroll`（`ScrollEvent`）、`focus` 和 `blur`（`FocusEvent`），但运行时还不投递它们。为它们写 handler 会编译失败，报错说运行时还不投递这类事件。在此之前，用滚动视口的 `scroll_changed` 代替 `scroll`。
:::

### 状态选择器

style 用 `when` 根据这些选择器切换外观。每个 widget 只支持符合自身性质的那些。

| 选择器 | 为真的条件 |
| --- | --- |
| `hover`、`pressed` | 指针悬停在节点上 / 主键在节点上按住 |
| `focused`、`focus_visible` | 节点持有焦点 / 焦点由键盘或辅助技术移入 |
| `disabled` | `enabled: false` |
| `checked`、`selected`、`expanded`、`invalid` | widget 自身的状态（`Toggle`/`CheckBox`、选中的页签或选项、`Disclosure`、`TextInput`） |
| `dragging`、`drop_over` | 节点正被拖动 / 它能接收的拖放数据正悬在它上方 |

## 布局

### Row

沿行内方向从起点到终点排列子节点。默认 `fit` × `fit`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `gap` | `MixedLength` | `0dp` | 相邻子节点的间距 |
| `justify` | `Justify` | `Justify::start` | 主轴方向的 `start`、`center` 或 `end` |
| `align` | `Align` | `Align::start` | 交叉轴方向的 `start`、`center`、`end` 或 `stretch` |

**事件：**`reordered(ReorderEvent { from, to })`，处理它就让这一行成为可重排列表。**子节点：**任意个。

```vs
Row {
    width: fill
    gap: 8dp
    align: center
    Text("Volume") { width: 72dp }
    Slider { width: fill; semantics.label: "Volume"; bind value <=> volume }
}
```

### Column

和 `Row` 一样，只是沿块方向（从上到下）排列：`gap`、`justify`、`align`，以及 `reordered` 事件。默认 `fit` × `fit`。**子节点：**任意个。

```vs
Column {
    width: fill
    on reordered(e) {
        let chore = chores.remove(e.from as I64)
        chores.insert(e.to as I64, chore)
    }
    for chore in chores key chore {
        Row {
            width: fill
            Text(chore) { width: fill }
            ReorderHandle { width: 40dp; height: 40dp; semantics.label: "Move " + chore }
        }
    }
}
```

### Flex

主轴方向由值决定的 flex 容器，所以同一个容器既能排成行，也能排成列。它接受 `gap`、`justify`、`align`，另有：

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `axis` | `Axis` | `Axis::row` | `row` 或 `column` |

**子节点：**任意个。

```vs
Flex {
    axis: if column { Axis::column } else { Axis::row }
    gap: spacing * 1dp
    Text("A")
    Text("B")
}
```

### Wrap

沿一行排列子节点，下一个放不下时另起一行，适合标签和 chip。默认 `fill` × `fit`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `gap` | `MixedLength` | `0dp` | 同一行内相邻子节点的间距 |
| `row_gap` | `MixedLength` | `0dp` | 行与行之间的间距 |
| `justify` | `Justify` | `Justify::start` | 分配每行剩下的宽度 |
| `align` | `Align` | `Align::start` | 子节点在所在行内的位置 |

**子节点：**任意个；宽度为 `fill` 的子节点独占一行。

```vs
Wrap {
    width: fill
    gap: 8dp
    row_gap: 8dp
    for name in cuisines() key name {
        Chip { label: name }
    }
}
```

### Grid

轨道网格。默认 `fill` × `fill`，想让网格高度随行而定，就写 `height: fit`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `columns` | `List<Track>` | `[]` | `Track::fixed(v)`、`Track::fr(n)`、`Track::auto`、`Track::minmax(min, max)`、`Track::fit_content(v)`；用 `tracks(n, t)` 重复一个轨道 |
| `rows` | `List<Track>` | `[]` | |
| `auto_rows` | `Track` | `Track::auto` | 隐式行使用的轨道 |
| `column_gap` | `MixedLength` | `0dp` | |
| `row_gap` | `MixedLength` | `0dp` | |
| `align_items` | `GridAlign` | `GridAlign::stretch` | `stretch`、`start`、`center` 或 `end` |
| `areas` | `List<String>` | `[]` | 每个字符串是一行，名字用空白分隔，`.` 表示空单元格；必须是常量 |
| `adaptive_columns` | `Option<AdaptiveColumns>` | `None` | 放得下几列就排几列，每列至少 `min` 宽；会覆盖 `columns` |

**子节点：**任意个。行列号从 0 开始；没有指定位置的子节点按行优先依次填进空位。

`Grid` 的每个子节点还可以写：

| 子节点属性 | 类型 | 默认值 |
| --- | --- | --- |
| `grid.column` | `Option<U16>` | `None` |
| `grid.row` | `Option<U16>` | `None` |
| `grid.column_span` | `U16` | `1` |
| `grid.row_span` | `U16` | `1` |
| `grid.area` | `Option<String>` | `None`：`areas` 中的一个名字，编译期解析 |

```vs
Grid {
    width: fill
    height: fit
    columns: [fixed(120dp), fr(1.0), fr(2.0)]
    auto_rows: fixed(52dp)
    column_gap: 8dp
    row_gap: 8dp
    Text("120dp")
    Text("1fr")
    Text("2fr")
    Text("spans two columns") { grid.column_span: 2 }
}
```

### Stack

把子节点叠放在同一个盒子里，盒子和最大的子节点一样大。默认 `fit` × `fit`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `content_align` | `Alignment2D` | `Alignment2D::top_start` | `top_start`、`top`、`top_end`、`start`、`center`、`end`、`bottom_start`、`bottom`、`bottom_end` |

**子节点：**任意个。每个子节点还可以写：

| 子节点属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `stack.align` | `Option<Alignment2D>` | `None` | 单独覆盖这个子节点的 `content_align` |
| `stack.layer` | `I32` | `0` | 绘制顺序，从低到高；阅读顺序和焦点顺序仍按源码 |

`Island`、`DragPreview`、`ReorderHandle`、`NavigationStack`、`Modal`、`Sheet` 和 `Toast` 的子节点同样可以写 `stack.*`。

```vs
Stack {
    Avatar { name: "Alan Turing"; width: 56dp; height: 56dp }
    Badge { count: 7; stack.align: top_end }
}
```

### Absolute

按到内容盒各边的距离摆放每个子节点，子节点不影响容器的尺寸。默认 `fill` × `fill`。

**子节点：**任意个。每个子节点还可以写：

| 子节点属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `absolute.top`、`absolute.bottom` | `Option<MixedLength>` | `None` | `%` 相对内容盒高度 |
| `absolute.start`、`absolute.end` | `Option<MixedLength>` | `None` | `%` 相对内容盒宽度；两边随布局方向变化 |

`fit` 的子节点如果在某个轴上两端都给了距离，就在两端之间拉伸；两端都没给的，贴着顶部起点放。每帧都在动的东西用 `translate`，别逐帧改这些距离。

```vs
Absolute {
    width: fill
    height: 180dp
    Text("top start") { absolute.top: 12dp; absolute.start: 12dp }
    Text("bottom, 30% in") { absolute.bottom: 12dp; absolute.start: 30% }
}
```

### Splitter

两个窗格与它们之间的分隔条，指针或按键移动分隔条，窗格随之实时重新布局。第一个子节点是前窗格，第二个是后窗格，分隔条在两者之间。拖动时分隔条跟着指针走，保持按下的位置；分隔条获得焦点时，方向键每次移 10dp（Shift 为 50dp），Home/End 移到两端，Enter 把前窗格收到最小再还原。两个窗格都不会小于各自的最小值。分隔条是以 `label` 命名的 separator：按份额时报百分比，固定窗格时报其长度。它显示调整大小的光标，指针在上面和拖动时高亮。默认 `fill` × `fill`，窗格在交叉轴上拉伸。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `at` | `SplitAt` | `SplitAt::fraction(0.5)` | **双向**；分隔条的位置：`fraction(f)` 为前窗格占可分空间的份额，两个窗格随分隔器一起伸缩；`start(d)`、`end(d)` 为前窗格或后窗格的长度，分隔器变大变小时保持不变。移动不改变种类 |
| `axis` | `Axis` | `Axis::row` | `row` 左右并排，`column` 上下堆叠 |
| `label` | `String` | `""` | 可本地化；分隔条的名字 |
| `min_lead`、`min_trail` | `Dp` | `0dp` | 前、后窗格在主轴上至少保留的长度 |

**事件：**`changed(SplitChanged { value })`，移动后分隔条的位置。**子节点：**恰好两个，即两个窗格，要直接写出（不能由 `if`、`for`、`match` 生成）。分隔器沿主轴设定它们的尺寸。

```vs
Splitter {
    bind at <=> sidebar
    label: "Sidebar"
    min_lead: 160dp
    min_trail: 240dp
    Column { Text("Files") }
    Column { Text("Editor") }
}
```

### AdaptiveSplit

有空间时列表与详情并排，没有时一个叠在另一个前面。第一个子节点是列表，第二个是详情。尺寸类不低于 `side_by_side` 时，列表宽 `list_width`，中间一条分隔线，详情填满其余；更窄时只有一个窗格填满它：`detail` 为真时是详情，否则是列表。详情在前时，Escape、Backspace 或系统返回回到列表并报告。尺寸类取它所在处的：窗口的，或最近的 `AdaptiveScope` 的。两个窗格只构建一次，在两种布置间移动而不重建，所以缩放窗口时状态、滚动与焦点都保留；焦点在被折起的窗格里时移到前面的窗格。默认 `fill` × `fill`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `detail` | `Bool` | `false` | **双向**。叠放时详情是否在前 |
| `side_by_side` | `SizeClass` | `SizeClass::Expanded` | 两窗格并排的最窄尺寸类 |
| `list_width` | `Dp` | `320dp` | 并排时列表的宽度 |
| `page_transition` | `PageTransition` | `native` | 叠放的两窗格如何换位 |

**事件：**`changed(ToggleChanged { value })`，返回手势回到列表时为 false。**子节点：**恰好两个，即列表与详情，要直接写出（不能由 `if`、`for`、`match` 生成）。

```vs
AdaptiveSplit {
    side_by_side: SizeClass::Medium
    list_width: 280dp
    bind detail <=> reading
    Column { for m in mail key m.id { MailRow { mail: m; on click { open = m; reading = true } } } }
    Column { Letter { mail: open } }
}
```

### AdaptiveNavigation

应用的顶层目的地放在所选目的地的页面旁，按所在处的尺寸类排布：`Compact` 时为页面下方的底栏，`Medium` 时为页面前的 80dp 导航栏（rail），`Expanded` 时为 240dp 侧边栏、文字在图标旁。尺寸类取导航所在处的：窗口的，或最近的 `AdaptiveScope` 的。子节点是各页，按顺序每个目的地一页；未设尺寸的轴上页面填满导航条旁的空间。按下目的地即选中并上报；焦点在目的地上时，沿导航条的方向键（从右到左时镜像）、Home、End 移动选中项。每页只构建一次，只显示所选的一页，所以切换或改变尺寸时页面的状态、滚动与焦点都保留。默认 `fill` × `fill`。

| 属性 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **双向**。所选目的地的序号 |
| `destinations` | `List<NavigationDestination>` | `[]` | 每个目的地的 `label` 与可选的 `icon: Option<IconName>` |
| `page_transition` | `PageTransition` | `native` | 页面如何切换 |

**事件：** `selected_changed(SelectionChanged { value })`，用户选中目的地时上报；代码改写绑定的 `selected` 只换页，不上报。**子节点：** 各页，每个目的地一页。导航条为 `tab_list`，每个目的地为 `tab`。

```vs
AdaptiveNavigation {
    destinations: [
        NavigationDestination { label: "Home", icon: Some(IconName::dot) },
        NavigationDestination { label: "Search", icon: Some(IconName::search) },
        NavigationDestination { label: "Settings", icon: Some(IconName::more) },
    ]
    bind selected <=> place
    Home {}
    Search {}
    Settings {}
}
```

### AdaptiveScope

一个纵向容器，按父节点给它的宽度为子树设定 `env.size_class`，让面板适配它实际拿到的空间，而不是整个窗口。它分类的是这份空间，而不是自己的 `width`：要按你设定了宽度的盒子分类，就把 scope 放进盒子里并设 `width: fill`。它接受 `gap`、`justify`、`align`，另有：

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `basis` | `Option<MixedLength>` | `None` | 按这个常量 `dp` 宽度分类，而不是按传进来的宽度 |
| `layout_direction` | `Option<LayoutDirection>` | `None` | 为子树设 `ltr` 或 `rtl`；`None` 沿用父级方向 |

**子节点：**任意个。宽度变了但 size class 没变时，子树不会重建。

```vs
AdaptiveScope {
    width: fill
    gap: 10dp
    layout_direction: if rtl { Some(LayoutDirection::rtl) } else { None }
    Row { width: fill; Text("Start"); Text("End") }
}
```

### FileTree

由平铺条目组成的文件夹与文件树：每个 `TreeEntry` 以键指向它所在的文件夹（根为 `parent: None`），同一文件夹的条目按出现顺序排列。只挂载屏上的行，成千上万行也能滚动。按文件夹的箭头或 Right、Left 展开与折叠；Up、Down 移动选中项，Home、End 到两端，输入字母跳到名字，双击或 Enter 打开文件。`loaded: false` 且尚无条目的文件夹首次展开时以 `load` 请求条目，把它们追加进 `entries` 即可。新的 `entries` 就地替换各行：同键的条目保留展开与选中状态，滚动与焦点不变。所在文件夹缺失的条目不显示。默认 `fill` × `fill`。

| 属性 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `entries` | `List<TreeEntry>` | `[]` | **主属性**。`key: I64`、`label: String`、`parent: Option<I64> = None`、`folder: Bool = false`、`loaded: Bool = true` |
| `selected` | `List<I64>` | `[]` | **双向**。选中的键，按选中的顺序 |
| `open` | `List<I64>` | `[]` | **双向**。展开的文件夹 |
| `multi` | `Bool` | `false` | Shift 选择范围，主修饰键与 Space 增减单项 |
| `label` | `String` | `""` | 对辅助技术的名字 |

**事件：** 用户改变时报 `selected_changed(List<I64>)` 与 `open_changed(List<I64>)`；`activated(I64)`，打开的文件；`load(I64)`，请求条目的文件夹。代码改写 `selected` 或 `open` 只改树，不上报。**子节点：** 无。树为 `tree`，每行为 `tree_item`。

```vs
state files: List<TreeEntry> = [
    { key: 1, label: "src", folder: true },
    { key: 2, label: "main.rs", parent: Some(1) },
    { key: 3, label: "assets", folder: true, loaded: false },
]
state open: List<I64> = [1]

FileTree(files) {
    label: "Project"
    bind open <=> open
    on activated(key) { show(key) }
    on load(key) { files.push({ key: 4, label: "logo.svg", parent: Some(key) }) }
}
```

Web 导出时页面以 DOM 排出展开的行，指针与按键相同；其行不虚拟化。

### DataGrid

文字表格：`rows` 的每行是各格的文字，按 `columns` 的顺序。行与列都是虚拟的，只挂载视口内的格，一万行和十行滚动一样流畅；列头固定在顶部。按可排序的列头按该列排序，再按一次反向：数字按数值，其余文字按字母。排序在表格内完成，`rows` 保持原样，它报出的每一行（选中或激活）都是该行在 `rows` 中的位置；排序后选中的仍是原来那些行。按下选中一行，Shift 扩展，主修饰键增减一行，拖动连选；方向键、Home 与 End、Page Up 与 Page Down 移动，Space 切换一行，主修饰键加 A 全选、加 C 把选中内容复制为制表符分隔的文字。双击、Enter 或 F2 激活一格。拖动列头边缘改变列宽，拖动列头换位置。新的 `rows` 保留排序、滚动位置与仍在的选中行。默认 `fill` × `fill`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `rows` | `List<List<String>>` | `[]` | **主属性**。每行各格的文字 |
| `columns` | `List<GridColumn>` | `[]` | `title: String`、`width: Dp = 120dp`、`sortable: Bool = false`、`align: TextAlign = TextAlign::start` |
| `selected` | `List<I64>` | `[]` | **双向**。选中的行，按其在 `rows` 中的位置 |
| `label` | `String` | `""` | 给辅助技术的名称 |

**事件：** 用户改变选中时报 `selected_changed(List<I64>)`；`sorted(GridSort)`，带 `column: U32` 与 `descending: Bool`；`activated(GridCell)`，带 `row: I64` 与 `column: I64`。代码写 `selected` 只改选中，不报事件。**子节点：** 无。表格是 `grid`，每行是 `row`，列头是带排序的 `column_header`，每格是 `grid_cell`。

```vs
state orders: List<List<String>> = [
    ["#1001", "Ada", "42.50"],
    ["#1002", "Brook", "7.25"],
]
state picked: List<I64> = []

DataGrid(orders) {
    label: "Orders"
    columns: [
        { title: "Order", width: 90dp, sortable: true },
        { title: "Customer", width: 150dp, sortable: true },
        { title: "Amount", width: 100dp, sortable: true, align: TextAlign::end },
    ]
    bind selected <=> picked
    on activated(cell) { open(orders[cell.row][0]) }
}
```

Web 导出时页面用 DOM 排布各行，点击与按键相同；行不虚拟化，列宽与列序不可拖动。

### Dock

编辑器式的面板，分在可由用户重新排布的分割与标签组里。子节点是各面板，每个一个 `DockPanel`，按书写顺序编号 0、1、2…；`layout` 按这些编号排布。每组都显示各面板标签的标签条。按下标签显示其面板，在获焦的标签上按 Enter 或 Space 也是，Left 与 Right 显示相邻的面板。分割两侧之间的条可以拖动，每侧至少 48dp；获焦时方向键、Home 与 End 移动它。把标签拖到某组的标签条或中部会并入该组，拖到某组的边缘附近会在那一侧分割该组；提示层显示落点。每个面板只构建一次，在组之间整体移动，状态、滚动与焦点都保留。默认 `fill` × `fill`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `layout` | `DockLayout` | `DockLayout::tabs {}` | **双向**。`tabs { panels: List<U32> = [], selected: U32 = 0 }` 是一组面板，显示 `selected` 处的那个；`split { axis: Axis = Axis::row, at: F32 = 0.5, first, second }` 沿 `axis` 放两个排布，`first` 占 `at`。排布里没有的面板加入第一组，所以默认值把全部面板放进一组 |
| `label` | `String` | `""` | 可本地化。Dock 的名称 |

**事件：** `changed(DockChanged { value })`，用户改动后的排布。代码写入的排布直接重新排列面板，不报事件；与 Dock 当前排布相同的值什么也不做，所以绑定并保存 `layout` 是安全的。**子节点：** 只能是 `DockPanel`，直接写出（不经 `if`、`for` 或 `match`）。Dock 是 `region`，每个标签条是由 `tab` 组成的 `tab_list`，每个面板是 `tab_panel`，每个分割条是 `separator`。

`DockPanel` 接受 `title: String`（**主属性**，可本地化），即其标签上的文字与它的名称；它像 `Column` 一样排布所含内容。

```vs
state layout = DockLayout::split {
    axis: Axis::row,
    at: 0.25,
    first: DockLayout::tabs { panels: [0] },
    second: DockLayout::tabs { panels: [1, 2] },
}

Dock {
    label: "Editor"
    bind layout <=> layout
    DockPanel("Files") { FileList {} }
    DockPanel("main.rs") { Editor { file: "main.rs" } }
    DockPanel("Terminal") { Terminal {} }
}
```

Web 导出时，页面经 DOM 构建分割与标签组并把面板移入其中，按下、按键与拖放操作相同。

### SafeArea

一个纵向容器，系统安全区（刘海、状态栏、Home 指示条）伸进它的盒子多深，就自动加多少内边距。它接受 `gap`、`justify`、`align`。内边距由运行时决定，所以给它写 `padding` 会报错，要内边距就加在它的内容上。嵌套的区域只加一次内边距。**子节点：**任意个。

### KeyboardAvoiding

一个纵向容器，软键盘遮住它的盒子多少，就自动加多少内边距。其余和 `SafeArea` 相同。**子节点：**任意个。

```vs
SafeArea {
    width: fill
    height: fill
    KeyboardAvoiding {
        width: fill
        height: fill
        TextInput { width: fill; placeholder: "Message"; bind value <=> draft }
    }
}
```

### BlurView

一个玻璃纵向容器：和 `Column` 一样有 `gap`、`justify`、`align`，但 `backdrop` 默认就是标准玻璃 `Backdrop {}`。**子节点：**任意个。

```vs
BlurView {
    width: 220dp
    padding: 16dp
    corner_radius: 22dp
    backdrop: { blur: 24dp, tint: #ffffff50 }
    Text("Frosted") { font_weight: bold; color: #ffffff }
}
```

### Fragment

不生成节点的分组：它的子节点直接并入父节点的 slot。它不接受任何属性或事件。它也不算父节点，所以子节点照样可以用外层真实父节点提供的 `grid.*`、`stack.*` 或 `absolute.*`。组件视图需要产出多个节点时很好用。**子节点：**任意个。

```vs
view {
    Fragment {
        Text(tr(day_key(day))) { font_weight: medium }
        for c in planned_courses() key c {
            MealCell { course: c }
        }
    }
}
```

### Island

在 Web 目标把页面分给 DOM 和 GPU 渲染器时，标出一个交给 GPU 渲染器绘制的组件。在其他目标上，它就是包着这一个子节点的 `Stack`，接受 `content_align` 和 `stack.*`。**子节点：**至多一个：本文件中声明的某个组件的节点。Island 不能嵌套。见 [Web](/zh/guide/web)。

```vs
Island {
    width: 200dp
    height: 100dp
    Chart { title: name; on picked(e) { last = e.at } }
}
```

## 滚动与列表

### Scroll

单个子节点的视口，总是裁剪。默认 `fill` × `fill`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `axis` | `Axis` | `Axis::column` | 滚动轴 |
| `across` | `Bool` | `false` | 另一个轴也能滚动；必须是常量 |
| `scroll_bars` | `Bool` | `true` | 必须是常量 |
| `tail` | `Bool` | `false` | 从末端开始，停在末端时跟随内容增长，像日志或聊天那样 |
| `refreshing` | `Bool` | `false` | 下拉刷新是否还在进行 |
| `snap` | `Snap` | —（不吸附） | `start`、`center`、`end` 或 `pages`；吸附到内容节点的各个子节点 |
| `snap_inset` | `MixedLength` | `0dp` | 常量 `dp`，项停靠时距视口边缘的距离 |
| `page_dots` | `Bool` | `false` | 叠一排页点，显示并切换停靠的项 |

**事件：**

- `scroll_changed(ScrollChanged { offset, viewport, content })` 在布局之后投递，每帧至多一次。
- 声明 `refresh` 即开启下拉刷新。
- `snap_changed(SelectionChanged)` 报告视口停靠的项的序号。
- `reordered(ReorderEvent)` 让其中的行可以重排。

**子节点：**至多一个。具名的 Scroll 可以调用 `scroll_to(offset, smooth)` 和 `scroll_by(delta, smooth)`，任何具名节点都可以调用 `scroll_into_view(smooth)`。

```vs
node list: Scroll {
    width: fill
    height: 240dp
    refreshing: refreshing
    on refresh { refresh() }
    on scroll_changed(e) { viewport = (e.viewport.height / 1dp) as I64 }
    Column {
        width: fill
        for name in names key name {
            Text(name)
        }
    }
}
```

### VirtualList

只挂载视口内和两侧少量行的滚动列表，离开窗口的行会被复用。默认 `fill` × `fill`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `axis` | `Axis` | `Axis::column` | |
| `estimated_extent` | `MixedLength` | `30dp` | 行测量前假定的尺寸；不能用 `%` |
| `overscan` | `U32` | `4` | 视口之外额外挂载的行数；必须是常量 |
| `across`、`scroll_bars`、`tail` | `Bool` | `false`、`true`、`false` | 同 `Scroll` |
| `refreshing` | `Bool` | `false` | 同 `Scroll` |
| `snap`、`snap_inset`、`page_dots` | `Snap`、`MixedLength`、`Bool` | —、`0dp`、`false` | 同 `Scroll`，吸附的项就是行 |
| `pages` | `Bool` | `false` | 每行恰好一个视口长，列表就成了翻页器 |
| `columns` | `U16` | —（单列） | 把行排进这么多条 |
| `min_column` | `MixedLength` | — | 按这个最小宽度放得下几条就排几条 |
| `masonry` | `Bool` | `false` | 每项放到当前最短那一条的末尾（瀑布流） |
| `gap`、`column_gap` | `MixedLength` | `0dp` | 项与项的间距 / 条与条的间距 |

**事件：**

- `visible_range_changed(VisibleRange { first, last, count })`。
- `refresh`。
- `snap_changed(SelectionChanged)`。
- `reordered(ReorderEvent)`。

**子节点：**恰好一个 `for … key …`，作为行模板。缺少 `key`、多出一个 `for`，或者有其他子节点，编译器都会拒绝。每个行根节点还可以写：

| 行属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `list.full_line` | `Bool` | `false` | 横跨所有条，像网格里的横幅 |

行根节点写 `sticky: true`（按每项求值）就成了吸顶的分组标题。具名列表可以调用 `scroll_to_index(i, smooth)` 和 `scroll_to_key(key, smooth)`，滚到从未挂载过的行也可以。行被回收时，它的局部 `state` 会丢掉，所以需要长期保留的数据放在 model 里。

```vs
node list: VirtualList {
    width: fill
    height: fill
    estimated_extent: 52dp
    semantics.label: "People"
    on visible_range_changed(e) { first = e.first; last = e.last }
    for i in all key i {
        Row {
            width: fill
            padding: { start: 16dp, end: 16dp, top: 8dp, bottom: 8dp }
            Text(row_name(i))
        }
    }
}
```

### ReorderHandle

可重排列表中某一行的把手。可重排列表是处理了 `reordered` 的 `Row`、`Column`、`Scroll` 或 `VirtualList`。拖动把手会提起所在的行，其他行随之让位。它是一个 `Stack`（接受 `content_align` 和 `stack.*`），可获得焦点，角色为 `button`，光标为 `grab`。用键盘时，Space 提起，方向键移动，Space 放下。列表的 `reordered` 事件报告这次移动，由你的 handler 搬动数据。**子节点：**任意个。示例见上面的 `Column`。

### DragPreview

拖放源的预览，写成带 `drag` 的节点的直接子节点。平时隐藏，拖动开始后跟随指针。它是一个 `Stack`，接受 `content_align` 和 `stack.*`。**子节点：**任意个。

```vs
Row {
    focusable: true
    semantics.role: button
    semantics.label: name
    drag: name
    drag_kind: "fruit"
    Text(name)
    DragPreview {
        Row { padding: 8dp; corner_radius: 20dp; background: tint(hue); Text(name) }
    }
}
```

### SwipeRow

可以滑开露出操作的列表行。第一个不是 `SwipeActions` 的子节点是内容，`SwipeActions` 子节点在各自那一边下面等着。纵向拖动仍然滚动列表，同一时刻只有一行是打开的。默认裁剪。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `full_swipe` | `FullSwipe` | `FullSwipe::trailing` | 哪些边可以整行滑过去：`none`、`leading`、`trailing` 或 `both` |

**事件：**`full_swiped(FullSwipeEvent { edge })`。**子节点：**任意个：内容，加上每边至多一个 `SwipeActions`。

和 iOS 邮件一样，行被拖过整行滑过的那条线时会进入就绪状态：触发一次触感，最外侧的操作（离内容最远的那个）滑到内容边缘，其余操作滑到内容下面。给面板设上最外侧操作的颜色，这样拖过操作区以后、以及就绪时，整行都是这个颜色。拖回线内就恢复原样。

### SwipeActions

`SwipeRow` 某一边的操作面板，是一个接受 `gap`、`justify`、`align` 的行。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `edge` | `SwipeEdge` | `SwipeEdge::trailing` | `leading` 或 `trailing` |

**子节点：**任意个。

```vs
SwipeRow {
    width: fill
    on full_swiped { mails.retain(|m| m != mail) }
    Row { width: fill; padding: 12dp; Text(mail.subject) }
    SwipeActions {
        edge: trailing
        background: #3b6cf0
        Button("Flag") { width: 76dp; height: fill; background: #f08c00; color: #ffffff }
        Button("Archive") { width: 86dp; height: fill; background: #3b6cf0; color: #ffffff }
    }
}
```

### InteractiveViewer

可以用拖动、捏合、滚轮或按键来平移和缩放内容的查看器。内容按缩放 1 布局一次并居中，此后的平移和缩放只改变它的变换。它是交互 widget，默认裁剪。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `min_scale` | `F32` | `1.0` | |
| `max_scale` | `F32` | `4.0` | |
| `pan_margin` | `MixedLength` | `0dp` | 允许内容越过边界的距离 |
| `double_tap` | `Option<F32>` | `2.5` | 双击时缩放到的倍数；`None` 关闭双击 |

**事件：**`zoom_changed(ZoomChanged { scale, pan })`。**子节点：**至多一个。具名的查看器可以调用 `zoom_to(scale, smooth)` 和 `zoom_by(factor, smooth)`。

```vs
InteractiveViewer {
    width: fill
    height: 340dp
    max_scale: 6.0
    semantics.label: "A landscape at dusk"
    Image(asset("photos/landscape.png")) { width: 640dp; height: 400dp }
}
```

## 文本

### 文本样式属性

`Text`、`LinkLabel`、`Button`、`TextInput`、`NumberField`、`Chip`、`Badge` 和 `Avatar` 都接受这些属性。除 `selectable` 和 `locale` 外，其余都可以由 style 设置。见[文本](/zh/guide/text)。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `font_size` | `MixedLength` | `1em`（继承） | `%` 和 `em` 相对父节点字号；根字号是 `theme.typography.base_size` |
| `font_weight` | `FontWeight` | `FontWeight::regular` | `thin`、`light`、`regular`、`medium`、`semibold`、`bold`、`heavy` |
| `font_style` | `FontStyle` | `FontStyle::normal` | `normal` 或 `italic` |
| `font_family` | `Option<FontFamily>` | Theme 的字体族 | `system_ui`、`serif`、`monospace`、`named("…")` |
| `line_height` | `Option<MixedLength>` | 字体度量 | |
| `color` | `Color` | `theme.colors.foreground` | |
| `text_shadow` | `List<TextShadow>` | `[]` | `TextShadow { x, y: 1dp, blur: 2dp, color, inset }` |
| `text_outline` | `Option<TextOutline>` | `None` | `TextOutline { width: 1dp, color }`，画在字形下面 |
| `soft_wrap` | `Bool` | `false` | 按盒子宽度换行 |
| `max_lines` | `Option<U32>` | `None` | |
| `overflow` | `TextOverflow` | `TextOverflow::clip` | `ellipsis` 需要设了 `max_lines` 或不换行 |
| `align` | `TextAlign` | `TextAlign::start` | `start`、`center` 或 `end` |
| `selectable` | `Bool` | `false` | 让 `Text` 可以被选中和复制 |
| `locale` | `Option<Locale>` | `env.locale` | |

`TextInput` 不接受 `max_lines` 和 `overflow`。

### Text

显示一段文字，或由多个片段组成的富文本。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **主属性**，可本地化 |
| `spans` | `List<Span>` | `[]` | 非空时取代 `text`，每个片段有自己的样式 |
| `selectable` | `Bool` | `false` | 可以选中和复制，但不能输入 |

`Span` 有 `text`，以及可选的 `color`、`background`、`font_weight`、`font_style`、`font_family`、`font_size`、`raise`，还有开关 `underline` 和 `strikethrough`。它的 `link: Option<String>` 让片段成为链接：链接可获得焦点，激活时触发 `link`，带 `LinkEvent { url }`。没有 handler 调用 `prevent_default()` 时，由系统打开这个 URL。**子节点：**无。

```vs
Text {
    width: fill
    soft_wrap: true
    on link(e) { opened = e.url; e.prevent_default() }
    spans: [
        { text: "Read the " },
        { text: "layout guide", link: "app://layout", underline: true },
        { text: ".", font_weight: bold },
    ]
}
```

### LinkLabel

整段文字就是一个链接。它可获得焦点，点击或按 Enter 激活。没有 `on link` handler 时，由系统打开 `url`。没设 `color` 时显示为链接蓝。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **主属性**，可本地化 |
| `url` | `String` | `""` | 为空时就是普通文字 |

**子节点：**无。

```vs
LinkLabel("Open the Viso repository") { url: "https://github.com/visoui/viso" }
```

### Markdown 与 Html

文档：把 `source` 排成原生文字。`Markdown` 读标题、段落、强调、加粗、删除线、行内代码、链接、引用、无序/有序/任务列表（可嵌套）、围栏代码、表格与分隔线。`Html` 把片段读进同一个文档模型：段落、标题、强调、列表、引用、链接、表格与 `details`。它只取文字与结构：不执行脚本，不加载任何资源，图片显示其 `alt` 文字。`source` 变化时就地改写文字。链接是可获得焦点的链接片段，激活时冒泡标准 `link` 事件，没有 `on link` handler 时由系统打开。默认宽 `fill`、高随内容。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `source` | `String` | `""` | **主属性**，**双向**。Markdown 或 HTML 源 |
| `selectable` | `Bool` | `false` | 文字可选择、复制 |
| `font_size` | `MixedLength` | `14dp` | 正文字号，标题按它放大 |
| `color` | `Option<Color>` | `None` | 正文颜色，不设时为 Theme 的 `foreground` |

**事件：**`changed(String)`，勾选任务框后的完整新源。只有视图接收这次改动时（写了 `on changed` 或 `bind source <=>`）任务框才可勾选；固定源的任务框禁用。**子节点：**无。

```vs
state notes = "# Plan\n\n- [ ] Write\n- [x] Read\n"

Markdown { bind source <=> notes; selectable: true }
Html("<h2>Digest</h2><p>One <b>two</b> three</p>") {}
```

Web 导出时页面脚本经 DOM 渲染同样的子集（不用 `innerHTML`）；HTML 解析后按白名单复制，只保留网页、邮件与站内链接。

## 输入

所有交互 widget 默认可获得焦点，遵循 `enabled`，焦点在它上面时按 Space 或 Enter 等同于点击。

### Button

按钮。接受文本样式属性和 `padding`。**事件：**`click`，来自标准事件。**子节点：**无。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **主属性**，可本地化 |

```vs
Button("Save") {
    styles: [Filled]
    access_key: "s"
    enabled: !saving
    on click { save() }
}
```

### SplitButton

运行主操作的按钮，旁边连着一个打开其余操作的 chevron：它的 `MenuItem` 与 `Separator` 子节点就是菜单，在整个按钮下方打开。按主半部报告 `triggered`；按 chevron，或在任一半上按 Down / Up，打开菜单，键盘打开时高亮第一项。chevron 是名为 "More actions" 的按钮，并报告菜单是否展开；菜单的行为与 `Menu` 相同。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | `""` | **主属性**，可本地化。主半部的文字 |

**事件：**`triggered`，按了主半部；各项报告自己的 `triggered`。**子节点：**只能是 `MenuItem` 与 `Separator`。

```vs
SplitButton("Save") {
    on triggered { save() }
    MenuItem("Save as…") { on triggered { save_as() } }
    Separator {}
    MenuItem("Save all") { on triggered { save_all() } }
}
```

### SpeedDial

浮动操作按钮，展开时在上方叠出一列带文字的操作，加号变成叉。按某个操作（文字或圆钮都算）就运行它并收起；再按一次主按钮或按 Escape 收起，焦点回到主按钮。主按钮以 `label` 命名并报告是否展开；每个操作是以其文字命名的按钮。把它放在要浮动的位置，例如 `Stack` 的末尾。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `label` | `String` | `""` | **主属性**，可本地化。主按钮的名称 |
| `actions` | `List<String>` | `[]` | 各操作，从上到下 |

**事件：**`selected_changed(SelectionChanged { value })`，所按操作的下标。**子节点：**无，部件由框架构建。

```vs
SpeedDial("Create") {
    actions: ["Photo", "Note", "Reminder"]
    on selected_changed(e) { create(e.value) }
}
```

### Toolbar

一排工具，宽度不够时把最不重要的收进"更多"列表，变宽时再放回来。每个工具有 `priority`，低的先收，同级的先收后面的。行尾的更多按钮在其下方、右对齐地打开收起的工具菜单；选中、点外面或按 Escape 关闭，焦点回到更多按钮。工具栏是以 `label` 命名的组；每个工具是以其文字命名的按钮，更多按钮以 `more_label` 命名并报告列表是否展开。给它一个会变窄的宽度，例如可调宽面板里的 `fill`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `tools` | `List<ToolbarTool>` | `[]` | 各工具，从头到尾 |
| `label` | `String` | `""` | 可本地化。工具栏的名称 |
| `more_label` | `String` | `""` | 可本地化。更多按钮的名称；为空时为 "More" |

`ToolbarTool` 是记录：`label: String`、`priority: I32 = 0` 与 `enabled: Bool = true`；未启用的工具显示为暗色，在行里和列表里都不能按。

**事件：**`selected_changed(SelectionChanged { value })`，所按工具的下标（行里或列表里）。**子节点：**无，部件由框架构建。

```vs
Toolbar {
    width: fill
    label: "Format"
    tools: [
        ToolbarTool { label: "Bold", priority: 5 },
        ToolbarTool { label: "Italic", priority: 4 },
        ToolbarTool { label: "Link", priority: 2 },
        ToolbarTool { label: "Code" },
    ]
    on selected_changed(e) { format(e.value) }
}
```

### TextInput

单行或多行文本框，自带平台惯例的编辑、选择、撤销、输入法和编辑菜单。接受文本样式属性和 `padding`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **双向** |
| `placeholder` | `String` | `""` | 可本地化；文本框为空时显示 |
| `secure` | `Bool` | `false` | 密码输入：显示圆点，不能复制，没有撤销历史 |
| `multiline` | `Bool` | `false` | 文字会换行，Enter 插入换行符 |
| `input` | `InputKind` | `InputKind::text` | `text`、`digits`、`integer`、`decimal`、`phone`、`email`、`url`、`search`；决定软键盘，并过滤输入的内容 |
| `autofill` | `Option<Autofill>` | `None` | 系统可以用什么填入：`username`、`password`、`new_password`、`one_time_code`、`email`、`name`、`given_name`、`family_name`、`phone`、`street_address`、`postal_code`、`city`、`country`、`card_number`、`card_expiry`、`card_security_code`、`birth_date`、`url`。iOS、Android 与 Web 会提供保存的登录、强密码、短信验证码与联系人信息；未给出的 `secure` 输入框按密码处理。Android 上系统能看到屏幕上所有这类输入框，一次填充就同时填好用户名和密码 |
| `max_length` | `Option<U32>` | `None` | 按字符计数 |
| `invalid` | `Bool` | `false` | 在无障碍层面标为无效，并开启 `when invalid` |

**事件：**`changed(TextChanged { value })`；`submitted` 在按 Enter 时触发，`multiline` 时是加速键加 Enter。**子节点：**无。

```vs
TextInput {
    width: fill
    input: InputKind::email
    placeholder: "name@example.com"
    invalid: email_bad
    semantics.label: "Email"
    bind value <=> email
    on submitted { next.focus() }
}
```

### NumberField

存放一个限定范围内的数的输入框。没有焦点时，在上面横向拖动可以刮动数值。有焦点时，Up/Down 增减一步，Enter 把文字落定为范围和精度内的数。接受文本样式属性。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `F64` | `0.0` | **双向** |
| `min`、`max` | `Option<F64>` | `None` | |
| `step` | `F64` | `1.0` | |
| `precision` | `Option<U8>` | `None` | 显示的小数位数；没给时取 `step` 的小数位数 |

**事件：**`changed(NumberChanged { value })`。**子节点：**无。

```vs
NumberField {
    width: 140dp
    min: 0.0
    max: 10.0
    step: 0.1
    semantics.label: "Width"
    bind value <=> width
}
```

### Toggle

开关，画在标签前面。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `checked` | `Bool` | `false` | **双向** |
| `label` | `String` | `""` | **主属性**，可本地化；同时也是可访问名称 |

**事件：**`changed(ToggleChanged { value })`。**子节点：**无。

```vs
Toggle("Airplane mode") {
    bind checked <=> airplane
    on changed(e) { if e.value { wifi = false } }
}
```

### CheckBox

复选框，画在标签前面。属性和事件都与 `Toggle` 相同。

```vs
CheckBox("Email") { bind checked <=> email }
```

### Chip

紧凑的纸片。给它 `selected` 就成了可以切换的筛选纸片；给它 `removable` 就会带一个删除叉。两样都没给时，它的行为和按钮一样。接受文本样式属性。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `selected` | `Bool` | 不可选中 | **双向**；写了它，纸片就能切换，角色为 `check_box` |
| `removable` | `Bool` | `false` | 在末端画一个叉 |
| `label` | `String` | `""` | 可本地化 |

**事件：**

- `changed(ToggleChanged)` 报告取反后的值。
- 点击叉，或在纸片有焦点时按 Delete/Backspace，触发 `removed`。
- 不可选中的纸片触发 `click`。

**子节点：**无。

```vs
Chip {
    label: name
    selected: picked.contains(name)
    on changed(e) { toggle(name, e.value) }
}
```

### Stepper

用减号和加号按钮步进一个数，按住会连续步进。默认尺寸 96 × 32 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `F64` | `0.0` | **双向** |
| `min`、`max` | `Option<F64>` | `None` | |
| `step` | `F64` | `1.0` | |
| `wrap` | `Bool` | `false` | 越过一端时绕到另一端；需要两端都有界 |
| `tint` | `Option<Color>` | 文字色 | 可样式化 |
| `label` | `String` | `""` | 可本地化；即可访问名称 |

**事件：**`changed(NumberChanged)`。**子节点：**无。

```vs
Stepper {
    min: 1.0
    max: 8.0
    label: "Guests"
    bind value <=> guests
}
```

### Slider

在一个范围内取值的滑块，可以拖动、点轨道，或者用方向键、Page Up/Down、Home/End 调节。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `F32` | `0.0` | **双向** |
| `min`、`max` | `F32` | `0.0`、`1.0` | |
| `step` | `Option<F32>` | `None` | 把值吸附到网格上 |
| `origin` | `Option<F32>` | `None` | 填充的起点；双击回到这里 |
| `marks` | `Bool` | `false` | 每一步画一个刻度 |
| `axis` | `Axis` | `Axis::row` | `column` 时竖立，向上增长 |
| `tint` | `Option<Color>` | `None` | 可样式化；填充色 |

**事件：**`changed(SliderChanged { value })`。**子节点：**无。

```vs
Slider {
    width: fill
    min: 1.0
    max: 5.0
    step: 1.0
    marks: true
    semantics.label: "Rating"
    bind value <=> rating
}
```

### Knob

画成旋钮的滑块，向上或向右拖动来转。属性同 `Slider`，只是没有 `marks` 和 `axis`。默认尺寸 40 × 40 dp。**事件：**`changed(SliderChanged)`。**子节点：**无。

```vs
Knob { width: 56dp; height: 56dp; semantics.label: "Gain"; bind value <=> gain }
```

### RangeSlider

在同一条轨道上用两个滑块选出一段范围。两个滑块不会互相越过，并保持至少 `min_gap` 的距离。点轨道会把较近的滑块移过去；每个滑块各是一个 Tab 停靠点，可用方向键、Page Up/Down、Home/End 调节。辅助技术读到的是一个以 `label` 命名、包含两个滑块的分组。在网页上它是叠在同一条轨道上的两个浏览器 range 输入框。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `ValueRange` | 整个范围 | **双向**；`ValueRange { low, high }` |
| `min`、`max` | `F32` | `0.0`、`1.0` | |
| `step` | `Option<F32>` | `None` | 把两个滑块都吸附到网格上 |
| `min_gap` | `F32` | `0.0` | 两个滑块之间的最小距离 |
| `marks` | `Bool` | `false` | 每一步画一个刻度 |
| `axis` | `Axis` | `Axis::row` | `column` 时竖立，向上增长 |
| `thumb_labels` | `List<String>` | `["Minimum", "Maximum"]` | 两个滑块的名称 |
| `label` | `String` | `""` | 可本地化；滑块的名称 |
| `tint` | `Option<Color>` | `None` | 可样式化；填充色 |

**事件：**`changed(ValueRangeChanged { value })`。**子节点：**无，各部分由框架自己搭建。默认尺寸沿轴向为 160 × 24 dp。

```vs
state price = ValueRange { low: 20.0, high: 80.0 }

RangeSlider {
    width: fill
    label: "Price"
    max: 100.0
    step: 5.0
    min_gap: 10.0
    thumb_labels: ["Lowest", "Highest"]
    bind value <=> price
}
```

### Rating

一排星星，用来打分。点一颗星就打到这一分；开启 `clearable` 后，再点当前分数会清零。对辅助技术而言它是一个滑块，只占一个 Tab 停靠点：方向键加减分数，Home/End 分别到零分和满分。`read_only` 的评分只显示分数，不接受输入。在网页上它是一排 `role="slider"` 的星形。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `U32` | `0` | **双向**；点亮的星数 |
| `max` | `U32` | `5` | |
| `clearable` | `Bool` | `false` | 点当前分数时清零 |
| `read_only` | `Bool` | `false` | 只显示分数，不接受输入 |
| `label` | `String` | `"Rating"` | 可本地化；滑块的名称 |
| `tint` | `Option<Color>` | `None` | 可样式化；点亮的星的颜色 |

**事件：**`changed(SelectionChanged { value })`。**子节点：**无，各部分由框架自己搭建。

```vs
Rating { label: "Your rating"; clearable: true; bind value <=> stars }
```

### ComboBox

文本框加一个随输入过滤的选项列表。封闭集合只接受列表里的选项；开了 `free_text` 就接受任意文字。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **双向**；所选项的标签 |
| `options` | `List<String>` | `[]` | |
| `free_text` | `Bool` | `false` | 按 Enter 或焦点离开时接受任意文字 |
| `placeholder` | `String` | `""` | 可本地化 |
| `empty_text` | `String` | `"No matches"` | 可本地化 |
| `label` | `String` | `""` | 可本地化；文本框的名称 |

**事件：**`changed(TextChanged)`。**子节点：**无，各部分由框架自己搭建。

```vs
ComboBox {
    width: 260dp
    label: "Fruit"
    placeholder: "Pick a fruit"
    options: fruits()
    bind value <=> fruit
}
```

### Select

一个显示所选项的按钮，按下后在它下面打开选项列表。方向键、Home、End、Page Up/Down 在列表里移动，打字会跳到以所打文字开头的选项，Enter 或 Space 选中，Escape 关闭。导出到 Web 时就是页面自己的 `<select>`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `selected` | `Option<U32>` | `None` | **双向**；所选项的下标 |
| `options` | `List<String>` | `[]` | |
| `placeholder` | `String` | `""` | 可本地化；没选时显示，不会作为选项出现 |
| `label` | `String` | `""` | 可本地化；字段的名称 |

**事件：**`selected_changed(ChoiceChanged { value })`，带所选的下标。**子节点：**无，各部分由框架自己搭建。

```vs
state country: Option<U32> = None

Select {
    width: 240dp
    label: "Country"
    placeholder: "Choose a country"
    options: countries()
    bind selected <=> country
}
```

### MultiSelect

一个字段，在它下面打开一列复选框，字段上写出勾选了哪些。勾选时列表保持打开：按下某项，或在高亮项上按 Space、Enter，都会切换它；Escape、Tab 或在外面按下会关闭列表。Up、Down、Home、End、Page Up/Down 在列表里移动，打字会跳到以所打文字开头的选项。字段写出勾选项的名字，超过 `summary_after` 个时改为计数（"4 chosen"），一个都没勾时显示占位文字。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `chosen` | `List<U32>` | `[]` | **双向**；勾选项的下标，升序 |
| `options` | `List<String>` | `[]` | |
| `placeholder` | `String` | `""` | 可本地化；一个都没勾时显示 |
| `label` | `String` | `""` | 可本地化；字段的名称 |
| `summary_after` | `U32` | `3` | 字段最多写出几个名字，超过就改为计数 |

**事件：**`changed(ChosenChanged { value })`，带勾选项的下标。**子节点：**无，各部分由框架自己搭建。

```vs
state topped: List<U32> = [0]

MultiSelect {
    width: 280dp
    label: "Toppings"
    placeholder: "No toppings"
    options: ["Basil", "Mushroom", "Olive", "Tomato"]
    bind chosen <=> topped
}
```

### TreeSelect

从一棵树里选一个叶子的字段。字段以路径（"Fruit / Apple"）写出所选叶子，没选时显示占位文字。按下、Enter 或 Space 在它下面的弹出层中打开树：文件夹行折叠或展开其子项，叶子行选中自己并关闭弹出层。Up 与 Down 在显示的行间移动，Right 展开文件夹，Left 折叠。各项像 [FileTree](#filetree) 的一样是平铺的，每项写出它所在的文件夹。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `entries` | `List<TreeEntry>` | `[]` | `key: I64`、`label: String`、`parent: Option<I64> = None`、`folder: Bool = false` |
| `selected` | `Option<I64>` | `None` | **双向**；所选叶子的键 |
| `placeholder` | `String` | `"Choose…"` | 可本地化；没选时显示 |
| `label` | `String` | `""` | 可本地化；字段的名称 |

**事件：**`selected_changed(Option<I64>)`，带所选叶子的键。**子节点：**无。字段为 `button`（值为路径），弹出层为 `tree`，每行为 `tree_item`。

```vs
state food: Option<I64> = None

TreeSelect {
    label: "Food"
    entries: [
        TreeEntry { key: 1, label: "Fruit", folder: true },
        TreeEntry { key: 2, label: "Apple", parent: Some(1) },
        TreeEntry { key: 3, label: "Vegetables", folder: true },
        TreeEntry { key: 4, label: "Leek", parent: Some(3) },
    ]
    bind selected <=> food
}
```

Web 导出中，页面以同样的属性与按键搭出这个控件。

### Transfer

左右并排的两个列表，在两者之间移动条目。按下、Enter 或 Space 标记或取消一行；两列之间一个按钮把标记的行移到右侧，另一个移回左侧。每列 200 × 240 dp，上方是标题。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `List<String>` | `[]` | 主属性；所有条目，各在一侧 |
| `right` | `List<I64>` | `[]` | **双向**；右侧各项在 `items` 中的位置，升序 |
| `left_title`、`right_title` | `String` | `"Available"`、`"Chosen"` | 可本地化 |

**事件：**`right_changed(List<I64>)`，每次移动后触发。**子节点：**无。每列为以标题命名的 `list`，每行为 `list_item`。

```vs
state team: List<I64> = [1]

Transfer(["Ada", "Grace", "Linus"]) {
    left_title: "People"
    right_title: "Team"
    bind right <=> team
}
```

Web 导出中，页面以同样的属性与按键搭出这个控件。

### TagField

在一个输入框里输入标签，每个标签显示为光标前一个可移除的 chip。输入分隔符或按 Enter 会把已输入的文字变成标签，粘贴 `a, b, c` 会一次加三个。输入框为空时按 Backspace 会取回最后一个标签；点 chip 上的叉，或在获得焦点的 chip 上按 Delete、Backspace，会移除它。空白和重复的标签会被丢弃。默认宽度与父节点相同，高度随 chip 的行数。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `tags` | `List<String>` | `[]` | **双向** |
| `placeholder` | `String` | `""` | 可本地化；没有输入时显示 |
| `label` | `String` | `""` | 可本地化；字段的名称 |
| `separator` | `String` | `","` | 用它的第一个字符把输入拆成标签 |
| `max` | `U32` | `0` | 最多容纳的标签数；`0` 为不限 |

**事件：**`changed(TagsChanged { value })`，带全部标签。**子节点：**无，各部分由框架自己搭建。

```vs
state labels: List<String> = ["design"]

TagField {
    label: "Labels"
    placeholder: "Add a label"
    max: 6
    bind tags <=> labels
}
```

### Calendar

一个月份显示为六周，上方是标题和切到上月、下月的按钮。点某一天就选中它；点到上月或下月的日子，日历也会翻到那个月。方向键移动一天或一周，Page Up / Page Down 移动一个月（按住 Shift 则是一年），Home / End 跳到本周首尾，Enter 或 Space 选中。每周从所在地区的第一天开始。`min` 和 `max` 之外的日子照常显示，但不能选。从外部写入 `value` 的日期会让日历翻到它所在的月份。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Option<Date>` | `None` | **双向**；选中的日期 |
| `min` | `Option<Date>` | `None` | 最早可选的日期 |
| `max` | `Option<Date>` | `None` | 最晚可选的日期 |
| `week_numbers` | `Bool` | `false` | 每周前显示 ISO 周数 |
| `label` | `String` | `""` | 可本地化；日历的名称 |

**事件：**`changed(DateChanged { value })`，带选中的日期。**子节点：**无，各部分由框架自己搭建。

```vs
state day: Option<Date> = Some(Date { year: 2026, month: 11, day: 12 })

Calendar {
    label: "Start"
    min: Some(Date { year: 2026, month: 11, day: 1 })
    bind value <=> day
}
```

### DatePicker

一个显示日期的字段，旁边带日历图标；还没选日期时显示占位文字。点它，或按 Space、Enter、Alt+Down、F4，会在下方的面板里打开一个 [Calendar](#calendar)。选中一天后面板关闭；按 Escape 或点外面则不改动直接关闭。它接受日历的 `min`、`max` 和 `week_numbers`。在网页上它是浏览器自带的日期输入框。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Option<Date>` | `None` | **双向** |
| `min` | `Option<Date>` | `None` | |
| `max` | `Option<Date>` | `None` | |
| `week_numbers` | `Bool` | `false` | 用于其中的日历 |
| `placeholder` | `String` | `""` | 可本地化；选日期前显示 |
| `label` | `String` | `""` | 可本地化；字段的名称 |

**事件：**`changed(DateChanged { value })`。**子节点：**无。

```vs
state due: Option<Date> = None

DatePicker {
    width: 260dp
    label: "Due"
    placeholder: "Due date"
    bind value <=> due
}
```

### RangeCalendar

选取一段日期的 [Calendar](#calendar)。第一次点击确定起点，第二次确定终点，中间的日子显示在一条色带上；从一天拖到另一天也能选中其间的日子。选终点时，指针或焦点所在的日子会预览这段范围；会让范围短于 `min_days` 或长于 `max_days` 的日子显示得更淡，点它会从那里重新开始一段。按住 Shift 用方向键移动的是起点之外的那一端。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Option<DateRange>` | `None` | **双向**；两端都选好后才写回 |
| `min` | `Option<Date>` | `None` | 最早可选的日期 |
| `max` | `Option<Date>` | `None` | 最晚可选的日期 |
| `min_days` | `U32` | `1` | 范围最少包含的天数 |
| `max_days` | `U32` | `0` | 范围最多包含的天数；`0` 为不限 |
| `week_numbers` | `Bool` | `false` | |
| `label` | `String` | `""` | 可本地化；日历的名称 |

**事件：**`changed(DateRangeChanged { value })`，带选中的范围。**子节点：**无。

```vs
state stay: Option<DateRange> = None

RangeCalendar {
    label: "Stay"
    min_days: 2
    max_days: 14
    bind value <=> stay
}
```

### DateRangePicker

一个以简写显示日期范围（"Nov 12 – 18, 2026"）的字段，还没选时显示占位文字；它像 [DatePicker](#datepicker) 打开日历那样，在下方面板中打开一个 [RangeCalendar](#rangecalendar)。选好范围后面板关闭。在网页上它是浏览器自带的两个日期输入框，分别是第一天和最后一天。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Option<DateRange>` | `None` | **双向** |
| `min` | `Option<Date>` | `None` | |
| `max` | `Option<Date>` | `None` | |
| `min_days` | `U32` | `1` | |
| `max_days` | `U32` | `0` | `0` 为不限 |
| `week_numbers` | `Bool` | `false` | 用于其中的日历 |
| `placeholder` | `String` | `""` | 可本地化；选范围前显示 |
| `label` | `String` | `""` | 可本地化；字段的名称 |

**事件：**`changed(DateRangeChanged { value })`。**子节点：**无。

```vs
state trip: Option<DateRange> = None

DateRangePicker {
    width: 300dp
    label: "Trip"
    placeholder: "Trip dates"
    bind value <=> trip
}
```

### TimePicker

逐段设置一天中的时间：小时、分钟，设了 `seconds` 时还有秒；所在地区用十二小时制时还有上午/下午。每一段各是一个 Tab 停靠点。Up / Down 调整当前段（分钟按 `minute_step` 步进），Home / End 跳到该段两端，Left / Right 在段间移动，输入数字直接设置。超出 `min`、`max` 的时间会被限制在范围内。在网页上它是浏览器自带的时间输入框。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Option<Time>` | `None` | **双向** |
| `min` | `Option<Time>` | `None` | |
| `max` | `Option<Time>` | `None` | |
| `seconds` | `Bool` | `false` | 加上秒 |
| `minute_step` | `U32` | `1` | Up / Down 一次调整的分钟数 |
| `label` | `String` | `""` | 可本地化；选择器的名称 |

**事件：**`changed(TimeChanged { value })`。**子节点：**无。

```vs
state alarm: Option<Time> = Some(Time { hour: 7, minute: 30 })

TimePicker {
    label: "Alarm"
    minute_step: 5
    bind value <=> alarm
}
```

### WheelPicker

一列选项，在中间一条色带下滚动并吸附；停在色带里的那一项就是选中项。拖动或快速滑动后会惯性滑行并停在某一项上；点某个选项会把它转到色带处；Up / Down 移动一项，Home / End 跳到两端。一次显示五行。它的角色是 slider，值为选中的选项。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **双向**；选中项的下标 |
| `options` | `List<String>` | `[]` | |
| `label` | `String` | `""` | 可本地化；选择器的名称 |

**事件：**`selected_changed(SelectionChanged { value })`。**子节点：**无。

```vs
state size: U32 = 2

WheelPicker {
    label: "Size"
    options: ["XS", "S", "M", "L", "XL"]
    bind selected <=> size
}
```

### SearchField

带放大镜、清除按钮和建议列表的搜索框。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **双向**；查询内容 |
| `suggestions` | `List<String>` | `[]` | 最多显示 8 条 |
| `debounce` | `Duration` | `0ms` | 输入停顿多久才报告查询 |
| `placeholder` | `String` | `"Search"` | 可本地化 |
| `label` | `String` | `""` | 可本地化 |

**事件：**`changed(TextChanged)`；`submitted` 在按 Enter 或选用某条建议时触发。**子节点：**无。

```vs
SearchField {
    width: 360dp
    label: "Search languages"
    debounce: 150ms
    suggestions: matching(query)
    bind value <=> query
    on submitted { searched = query }
}
```

### CodeField

验证码或 PIN 输入：一排格子，每格一个字符。一个隐藏的文本框接收键入、输入法、粘贴和系统自动填充，格子显示其内容；下一个待填的格子显示光标。不设尺寸时宽度与格子一致。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `String` | `""` | **双向**；已填的字符 |
| `length` | `U32` | `6` | 格数，最多 12 |
| `input` | `InputKind` | `InputKind::digits` | `text` 时接受字母和数字 |
| `secure` | `Bool` | `false` | 显示圆点，辅助技术不读出值 |
| `autofill` | `Option<Autofill>` | `one_time_code` | iOS、Android 和网页提供短信里的验证码；用户自拟的 PIN 用 `None` |
| `invalid` | `Bool` | `false` | 格子显示错误外观；变为 `true` 时整排抖动并触发错误触感。清空由应用来做 |
| `label` | `String` | `"Code"` | 可本地化；输入框的无障碍名称 |

**事件：**`changed(TextChanged { value })`；`submitted` 在最后一格填满、或填满后按 Enter 时触发。**子节点：**无。

```vs
CodeField {
    label: "Sign-in code"
    invalid: wrong
    bind value <=> code
    on changed(e) { wrong = false }
    on submitted {
        if code != expected {
            wrong = true
            code = ""
        }
    }
}
```

### ColorPicker

饱和度/明度方块，加色相条、不透明度条和十六进制输入框。没设 `width` 时宽 232 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Color` | `#417ed9` | **双向** |
| `alpha` | `Bool` | `true` | `false` 时颜色保持不透明，并隐藏不透明度条 |
| `wheel` | `Bool` | `false` | 用色相环围住方块 |
| `label` | `String` | `""` | 可本地化；这一组控件的名称 |

**事件：**`changed(ColorChanged { value })`。**子节点：**无。

```vs
ColorPicker { label: "Paint"; wheel: true; alpha: false; bind value <=> paint }
```

### RadioGroup

一个纵向容器，每个直接子节点是一个选项。纯文字的选项前会画一个圆圈；带子节点的选项自己绘制外观，比如用 `when selected`。整组只占一个 Tab 停靠点，用方向键切换选中项。接受 `gap`、`justify`、`align`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **双向**；选中的子节点序号 |

**事件：**`selected_changed(SelectionChanged)`。**子节点：**任意个。

```vs
RadioGroup {
    gap: 10dp
    semantics.label: "Size"
    bind selected <=> size
    Text("Small")
    Text("Medium")
    Text("Large")
}
```

### SegmentedControl

一行带滑块的分段，纯文字的段平分宽度。和 `RadioGroup` 一样只占一个 Tab 停靠点。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **双向** |
| `tint` | `Option<Color>` | 文字色 | 可样式化；轨道、滑块和分隔线的颜色 |

**事件：**`selected_changed(SelectionChanged)`。**子节点：**任意个，每个是一段。

```vs
SegmentedControl {
    width: 260dp
    semantics.label: "Calendar view"
    bind selected <=> view_at
    for name in views() key name {
        Text(name)
    }
}
```

### PropertyInspector

按组列出的具名属性，每行是名称和与其值相应的编辑器：开关对应标志，范围内的数字框对应数字，文本框对应文字，下拉选择对应多选一，颜色则是一个色块，按下后在 popover 中打开 [ColorPicker](#colorpicker)。连续 `group` 相同的属性归在同一个标题下。它占满父节点的宽度。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `properties` | `List<InspectorProperty>` | `[]` | **双向**；`key: String`、`name: String`、`value: PropertyValue`、`group: String = ""` |
| `name_width` | `Dp` | `120dp` | 名称列的宽度 |

`PropertyValue` 为 `flag(Bool)`、`number { value: F64; min: F64 = 0.0; max: F64 = 100.0; step: F64 = 1.0 }`、`text(String)`、`choice { options: List<String>; chosen: U32 = 0 }` 或 `color(Color)`。

**事件：**`properties_changed(List<InspectorProperty>)`，带编辑后的全部属性；`edited(PropertyEdit { key, value })`，只带这次编辑。写回的值与所示相同时不会重建，正在用的编辑器保有焦点。**子节点：**无。它是名为 "Properties" 的 `group`，每个编辑器以其行名命名。

```vs
state card: List<InspectorProperty> = [
    InspectorProperty { key: "title", name: "Title", value: PropertyValue::text("Hello"), group: "Text" },
    InspectorProperty { key: "size", name: "Size", value: PropertyValue::number { value: 18.0, min: 10.0, max: 40.0 }, group: "Text" },
    InspectorProperty { key: "bold", name: "Bold", value: PropertyValue::flag(false), group: "Text" },
    InspectorProperty { key: "ink", name: "Color", value: PropertyValue::color(#3b6cf0), group: "Look" },
]

PropertyInspector {
    width: 340dp
    bind properties <=> card
    on edited(e) { saved = e.key }
}
```

Web 导出中，编辑器是浏览器自己的开关、数字框、文本框、下拉选择与颜色输入。

## 媒体

资源用 `asset("…")` 引用，编译器会检查它在项目的 `assets/` 目录里确实存在。见[资源](/zh/guide/assets)。

`ImageFit` 有 `contain`、`cover`、`fill` 和 `tile`。`Image`、`Video`、`CameraView` 的 `tint` 与像素相乘，所以白色图标会变成 tint 的颜色。`Svg` 的 `tint` 把它画成 tint 的颜色，各像素保留原有的透明度；构建无论以路径还是以图像发布它都一样。

### Image

位图。动画 GIF、APNG、WebP 和 AVIF 会自动播放。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `source` | `ImageAsset` | —（不绘制） | **主属性** |
| `url` | `String` | `""` | 非空时代替 `source`，由应用的图片加载器取回 |
| `fit` | `ImageFit` | `ImageFit::contain` | 可样式化 |
| `tint` | `Option<Color>` | `None` | 可样式化 |
| `animate` | `Bool` | `true` | `false` 时停在第一帧 |

**事件：**图片画出来后投递 `loaded(SizeDp)`；读不到或无法解码时触发 `failed`。**子节点：**无。

```vs
Image(asset("photos/landscape.png")) {
    width: fill
    height: 240dp
    corner_radius: 16dp
    fit: cover
    semantics.label: "A landscape at dusk"
}
```

### Svg

矢量图。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `source` | `SvgAsset` | — | **主属性** |
| `fit` | `ImageFit` | `ImageFit::contain` | 可样式化 |
| `tint` | `Option<Color>` | `None` | 可样式化；给单色图标重新着色 |

**事件：**`loaded(SizeDp)`、`failed`。**子节点：**无。

```vs
Svg(asset("icons/bell.svg")) {
    width: 22dp
    height: 22dp
    tint: theme.colors.foreground
    semantics.label: "Notifications"
}
```

### Icon

控件自绘的内置字形之一，绘制填满自身：未设尺寸时为 16 × 16 dp，笔画随尺寸放大。不设 `tint` 时取主题前景色并随主题变化。它是一张图片；用 `semantics.label` 命名，旁边文字已说明时用 `semantics.hidden` 隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `name` | `IconName` | — | **主属性**。`check`、`cross`、`plus`、`minus`、`chevron_up`、`chevron_down`、`chevron_start`、`chevron_end`、`chevrons_up_down`、`search`、`calendar`、`dot`、`menu` 或 `more` |
| `tint` | `Option<Color>` | `None` | 可样式化。`None` 跟随主题前景色 |

**子节点：**无。

```vs
Icon(search) { width: 20dp; height: 20dp; semantics.label: "Search" }
```

### QrCode

把文本编码成二维码，文本一变就重新编码。给它一个正方形的尺寸。文本长到任何二维码规格都放不下时，只画一个空白方块。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | — | **primary**。要编码的内容 |
| `ecc` | `QrEcc` | `QrEcc::medium` | 纠错等级：`low`（约 7% 损坏仍可读）、`medium`（15%）、`quartile`（25%）、`high`（30%） |
| `quiet` | `U16` | `4` | 码周围的静区宽度，以模块计 |
| `themed` | `Bool` | `false` | 用主题的前景色画在背景色上，而不是白底黑码 |
| `label` | `String` | `""` | 可本地化。可访问名称；节点被读作图片 |

**子节点：**无。

```vs
QrCode(link) { width: 160dp; height: 160dp; ecc: high; label: "Invite link" }
```

### Video

用平台自带的播放器播放视频，来源可以是资源、文件、`https://` 地址或 HLS 播放列表。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `source` | `Option<VideoAsset>` | `None` | **主属性** |
| `url` | `String` | `""` | 非空时改为播放它 |
| `fit` | `ImageFit` | `ImageFit::contain` | 可样式化 |
| `tint` | `Option<Color>` | `None` | 可样式化 |
| `playing` | `Bool` | `false` | **双向**；播放到末尾时写回 |
| `looping` | `Bool` | `false` | |
| `muted` | `Bool` | `false` | |
| `volume` | `F32` | `1.0` | 0 到 1 |
| `rate` | `F32` | `1.0` | 播放速度 |
| `controls` | `Bool` | `false` | 叠加框架自带的控制条 |
| `fullscreen` | `Bool` | `false` | **双向** |

**事件：**

- `playing_changed(Bool)`。
- `fullscreen_changed(Bool)`。
- `progress(VideoProgress { position, duration, playing, waiting })`。
- `ended`。
- `loaded(SizeDp)`。
- `failed`。

**子节点：**无。

```vs
Video(asset("clip.mp4")) {
    width: fill
    height: 320dp
    controls: true
    looping: looping
    bind playing <=> playing
    semantics.label: "A test pattern with a tone"
}
```

### CameraView

摄像头的实时画面。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `facing` | `Option<CameraFacing>` | `None`（平台默认的摄像头） | `front`、`back` 或 `external` |
| `device` | `String` | `""` | 平台给的摄像头 ID，优先于 `facing` |
| `fit` | `ImageFit` | `ImageFit::cover` | 可样式化 |
| `tint` | `Option<Color>` | `None` | 可样式化 |
| `playing` | `Bool` | `true` | **双向**；暂停时释放摄像头 |
| `mirror` | `Option<Bool>` | `None`（朝向用户的摄像头会镜像显示） | |

**事件：**

- `playing_changed(Bool)`。
- 第一帧显示时投递 `loaded(SizeDp)`。
- 没有这个摄像头或用户拒绝授权时触发 `failed`。

**子节点：**无。

```vs
CameraView {
    facing: back
    width: fill
    height: 240dp
    bind playing <=> on
    semantics.label: "Camera"
}
```

### ShaderView

用 `.vs` 里声明的 `shader` 绘制的盒子，参数像普通属性一样绑定。见[着色器](/zh/guide/shaders)。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `shader` | `Shader` | — | 一个 shader record，如 `Plasma { a: …, b: …, speed: … }` |

**子节点：**无。

```vs
ShaderView {
    shader: Plasma { a: #4b3fd8, b: #1fa2c4, speed: speed }
    width: fill
    height: 200dp
    semantics.label: "A moving plasma"
}
```

## 反馈

这一组都不是交互 widget，也都不获得焦点。

### ProgressBar

胶囊形的轨道，从起始边开始填充。没有 `value` 时来回扫动，表示时长未知。默认尺寸 160 × 4 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `Option<F32>` | `None` | `None` 表示时长未知 |
| `min`、`max` | `F32` | `0.0`、`1.0` | |
| `tint` | `Option<Color>` | 强调蓝 | 可样式化 |
| `label` | `String` | `""` | 可本地化；即可访问名称 |

**子节点：**无。

```vs
ProgressBar { width: fill; value: done; label: "Upload" }
```

### ProgressRing

32 dp 的圆环，从顶部顺时针填充。属性同 `ProgressBar`。

```vs
ProgressRing { value: done; tint: #0ca678; label: "Sync" }
```

### Spinner

系统样式的转圈，只说明工作正在进行，不说明进行到哪里。默认尺寸 20 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `tint` | `Option<Color>` | 强调蓝 | 可样式化 |
| `label` | `String` | `""` | 可本地化 |

```vs
Spinner { label: "Loading" }
```

### Skeleton

内容到来之前占位的浅色块：矩形、圆，或几行文字（最后一行较短）。一道光带扫过它，或者它淡出再淡入；同一窗口里的骨架共用一个时钟，减弱动画或不在视野内时静止，不唤醒帧。在尺寸为 fit 的轴上取形状自身的长度：矩形 120 × 16 dp，圆 40 dp，文字宽 200 dp。它不获得焦点，辅助技术也看不到它。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `shape` | `SkeletonShape` | `rect` | `rect`、`circle` 或 `text` |
| `lines` | `U32` | `3` | `text` 的行数，至少一行 |
| `look` | `ShimmerLook` | `wave` | `wave` 光带扫过；`pulse` 明暗起伏 |

**子节点：**无，各部分由框架自己搭建。

```vs
Skeleton { shape: text; lines: 2; width: fill; height: fit }
```

### Placeholder

内容到来之前显示骨架。第一个子节点是骨架，第二个是内容。`loading` 为真时显示骨架，并作为以 `label` 命名的进度指示器播报；转为假后改为显示内容，内容淡入（减弱动画时立即出现）。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `loading` | `Bool` | `false` | |
| `label` | `String` | `"Loading"` | 可本地化。骨架的无障碍名称 |

**子节点：**两个：骨架，然后是内容。

```vs
Placeholder {
    loading: loading
    label: "Loading profile"
    Row {
        gap: 12dp
        Skeleton { shape: circle; width: 40dp; height: 40dp }
        Skeleton { shape: text; width: fill; height: fit }
    }
    ProfileCard {}
}
```

### Badge

胶囊里的计数；没有计数时是一个圆点。接受文本样式属性，文字默认 11 sp、白色。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `count` | `Option<I32>` | `None`（8 dp 圆点） | |
| `max` | `I32` | `99` | 超过时显示 `99+` |
| `tint` | `Option<Color>` | `#b3261e` | 可样式化 |
| `label` | `String` | `""` | 可本地化；可访问名称，代替计数朗读 |

**子节点：**无。

```vs
Badge { count: count as I32; max: 9; tint: #3b6cf0 }
```

### Avatar

裁成圆形的照片，或者在由名字决定的底色上显示姓名首字母，同一个名字总是同一种颜色。默认是 40 dp 的圆。接受文本样式属性。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `name` | `String` | — | 可本地化；首字母从这里取，也是可访问名称 |
| `image` | `Option<ImageAsset>` | `None` | 照片，铺满整个圆 |
| `tint` | `Option<Color>` | 由 `name` 决定 | 可样式化 |

**子节点：**无。

```vs
Avatar { name: "Ada Lovelace"; image: asset("photos/portrait.png") }
```

### LevelMeter

沿轨道显示电平，类似音频电平表：按区段着色——平稳色、警示色（70% 起）和过载色（90% 起），可以分格也可以连续填充。上升立即跟上，回落较慢，峰值会停留片刻。默认尺寸是 160 × 8 dp，`Axis::column` 时为 8 × 120 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `F32` | `min` | 限制在 `min..=max` 内 |
| `min`、`max` | `F32` | `0.0`、`1.0` | |
| `axis` | `Axis` | `Axis::row` | `Axis::column` 时自下而上填充 |
| `segments` | `U16` | `24` | 分成多少格；`0` 为连续填充 |
| `tint` | `Option<Color>` | `theme.colors.primary` | 可样式化。平稳区段的颜色 |
| `label` | `String` | `""` | 可本地化。可访问名称；读数就是它的值 |

**子节点：**无。

```vs
LevelMeter { value: level; axis: column; segments: 0; label: "Input" }
```

### NeedleMeter

刻度盘上的指针表，带刻度和区段，每次读数变化时指针缓动过去。默认尺寸是 120 × 96 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `F32` | `min` | 限制在 `min..=max` 内 |
| `min`、`max` | `F32` | `0.0`、`100.0` | |
| `ticks` | `U16` | `11` | 表盘上的主刻度数，至少 2 |
| `tint` | `Option<Color>` | `theme.colors.foreground` | 可样式化。指针的颜色 |
| `label` | `String` | `""` | 可本地化。可访问名称 |

**子节点：**无。

```vs
NeedleMeter { value: speed; max: 120.0; ticks: 7; label: "Speed" }
```

### Waveform

把一段录音的包络画成圆角条，已播放的部分高亮。`played` 变化只重绘这一个节点。`seekable` 时它是滑块：按下或拖动寻位到指针处，Left 与 Right 步进 1/20，Page Up 与 Page Down 步进 1/5，Home 与 End 到两端。它占满父节点的宽度，高 32 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `samples` | `List<F32>` | `[]` | 主属性；`-1` 到 `1` 的采样 |
| `played` | `F32` | `0.0` | **双向**；已播放的份额，`0` 到 `1` |
| `seekable` | `Bool` | `false` | 按下与按键是否寻位 |
| `bar`、`gap` | `Dp` | `2dp`、`2dp` | 条的宽度与间隔；`bar: 0dp` 画成填充的包络 |
| `tint` | `Option<Color>` | `theme.colors.primary` | 已播放部分的颜色 |
| `label` | `String` | `""` | 可本地化。可访问名称 |

**事件：**`played_changed(F32)`，寻位到的位置。**子节点：**无。`seekable` 时为 `slider`，否则为 `image`。

```vs
state played: F32 = 0.0

Waveform(message) {
    height: 40dp
    label: "Voice message"
    seekable: true
    bind played <=> played
}
```

### VoiceWave

一排圆角条，随听到的人声音量鼓起，说话时起伏，静音时落成圆点。新的音量只重绘这一个节点；静止后不再唤醒帧，减少动态效果时不起伏。默认每条 12 dp 宽，高 28 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `level` | `F32` | `0.0` | 主属性；听到的音量，`0` 到 `1` |
| `bars` | `U16` | `5` | |
| `tint` | `Option<Color>` | `theme.colors.primary` | |
| `label` | `String` | `""` | 可本地化。可访问名称 |

**子节点：**无。它是 `image`。

```vs
VoiceWave(mic_level) { bars: 7; label: "Listening" }
```

### Banner

页面流中告诉用户一件事的横条：标题、`message`、一个动作按钮和关闭按钮，底色是 `tone` 的浅色，开头有一条强调色竖条。未设尺寸时宽度填满、高度随内容。它是一个 status，礼貌播报；`warning` 与 `error` 立即播报。关闭按钮只报告 `removed`，横幅是否消失由页面决定，通常用一个 `if` 包住它。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `String` | `""` | 可本地化。主属性 |
| `message` | `String` | `""` | 可本地化 |
| `tone` | `Tone` | `info` | `info`、`success`、`warning` 或 `error` |
| `action` | `String` | `""` | 可本地化。动作按钮的文字；为空时没有按钮 |
| `dismissible` | `Bool` | `false` | 是否有关闭按钮 |

**事件：**`triggered`（按下动作按钮）与 `removed`（按下关闭按钮），都不带 Payload。**子节点：**无，各部分由框架自己搭建。

```vs
if offline {
    Banner("You are offline") {
        message: "Changes are saved on this device."
        tone: warning
        action: "Retry"
        dismissible: true
        on triggered { reconnect() }
        on removed { offline = false }
    }
}
```

### EmptyState

视图没有内容可显示时的样子：居中的大字符 `glyph`、标题、说明原因的 `message`，以及能填满它的主操作。未设尺寸时填满所在区域。它是一个以标题命名的 group。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `String` | `""` | 可本地化。主属性 |
| `message` | `String` | `""` | 可本地化 |
| `glyph` | `String` | `""` | 标题上方的大字符，例如一个 emoji |
| `action` | `String` | `""` | 可本地化。按钮文字；为空时没有按钮 |

**事件：**`triggered`（按下动作按钮）。**子节点：**无，各部分由框架自己搭建。

```vs
EmptyState("No messages") {
    width: fill
    height: fill
    message: "Messages you receive show up here."
    action: "Write one"
    on triggered { compose() }
}
```

### Timeline

沿一条轨道排列的事件，每个事件是一个圆点，旁边是标题、时间和详情：已完成的圆点实心，当前的用强调色描圈，尚未发生的空心。它是一个名为 "Timeline" 的列表，每项是一个列表项，播报标题、时间和所处状态。它不接受输入。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `events` | `List<TimelineEntry>` | `[]` | 从上到下 |

`TimelineEntry` 是一个 record：`title: String`、`time: String = ""`、`detail: String = ""` 和 `state: TimelineState = pending`，取 `done`、`current` 或 `pending`。

**子节点：**无，各部分由框架自己搭建。

```vs
Timeline {
    events: [
        TimelineEntry { title: "Ordered", time: "Mon 9:12", state: TimelineState::done },
        TimelineEntry { title: "Shipped", detail: "In transit", state: TimelineState::current },
        TimelineEntry { title: "Delivered" },
    ]
}
```

## 导航与浮层

### Tabs

一行页签，每个子节点是一个页签。`selected` 决定选中哪个，下面用 `match` 显示对应的页面。整组页签只占一个 Tab 停靠点，用方向键在页签间移动。它不接受 `gap`、`justify`、`align`，页签之间的距离用各自的 padding 拉开。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `selected` | `U32` | `0` | **双向** |

**事件：**`selected_changed(SelectionChanged)`。**子节点：**任意个，每个是一个页签。

```vs
Column {
    Tabs {
        semantics.label: "Account"
        bind selected <=> tab
        Row { padding: 8dp; Text("Profile") }
        Row { padding: 8dp; Text("Security") }
    }
    match tab {
        0 => { Text("Your name and photo.") }
        _ => { Text("Your password and sessions.") }
    }
}
```

### Breadcrumb

到当前位置的路径：`steps` 之间用分隔符隔开，最后一项是当前位置，之前的每一项都是返回它的链接。在前面的某一项上点击、按 Enter 或空格，会报告它的下标。步骤多于 `max_shown` 时，中间部分折叠成一个省略号按钮，点它展开。它是一个名为 "Breadcrumb" 的导航地标。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `steps` | `List<String>` | `[]` | 最后一项是当前位置 |
| `max_shown` | `U32` | `0` | 中间折叠前最多显示的步骤数（至少三个）；`0` 不折叠 |
| `separator` | `String` | `"/"` | 步骤之间的分隔符 |

**事件：**`selected_changed(SelectionChanged { value })`，值为所选步骤的下标。**子节点：**无，各部分由框架自己搭建。

```vs
Breadcrumb {
    steps: ["Home", "Documents", "Viso"]
    on selected_changed(e) { folder = e.value }
}
```

### Pagination

页码两侧是上一页、下一页按钮：显示第一页和最后一页、`current` 当前页及其两侧各 `siblings` 页，省略的每一段显示一个省略号，因此整行宽度不变。点页码或上一页/下一页就跳过去；左右方向键翻一页，Home/End 到两端。页码从一开始。它是一个名为 "Pagination" 的导航地标。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `current` | `U32` | `1` | **双向**；从一开始 |
| `count` | `U32` | `1` | 总页数 |
| `siblings` | `U32` | `1` | 当前页两侧各显示的页数 |

**事件：**`current_changed(SelectionChanged { value })`。**子节点：**无，各部分由框架自己搭建。

```vs
Pagination { count: 24; bind current <=> page }
```

### NavigationStack

页面栈：只显示第 `current` 个子节点，换页时页面滑动交替。换到序号更小的页算作返回。Escape、Backspace 和系统的返回操作会请求上一页。默认裁剪。它接受 `content_align`，子节点可以写 `stack.*`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `current` | `U32` | `0` | **双向** |
| `page_transition` | `PageTransition` | `PageTransition::native` | 可样式化；`native`、`slide`、`shared_axis`、`fade` 或 `none` |

**事件：**`current_changed(SelectionChanged)`。**子节点：**任意个，每个是一页。

```vs
NavigationStack {
    width: fill
    height: 200dp
    bind current <=> step
    Column { Text("Inbox"); Button("Open") { on click { step = 1 } } }
    Column { Text("Message"); Button("Back") { on click { step = 0 } } }
}
```

### RouterView

Rust 中定义的类型化路由的出口。页面来自 Rust 的 `routes!` 表，由传进来的 `Navigator` 驱动。它会铺满给它的空间。见[导航](/zh/guide/navigation)。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `navigator` | `Navigator<R>` | — | 必填 |

**事件：**系统返回操作弹出页面之前触发 `back_requested(BackRequest)`；调用 `e.prevent_default()` 可以留在当前页。**子节点：**无。

```vs
RouterView {
    navigator: nav
    on back_requested(e) { if editing { e.prevent_default() } }
}
```

### Disclosure

可展开的分组：第一个子节点是标题，其余是正文。点击标题，或按 Space/Enter，会翻转 `expanded`。折叠时，正文退出布局、绘制和无障碍树。它是一个接受 `gap`、`justify`、`align` 的纵向容器。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `expanded` | `Bool` | `false` | **双向**；开启 `when expanded` |

**事件：**`changed(ToggleChanged)`。**子节点：**任意个。

```vs
Disclosure {
    width: fill
    gap: 6dp
    bind expanded <=> shipping
    Text("Shipping") { font_weight: semibold }
    Text("Orders ship within two working days.") { width: fill; soft_wrap: true }
}
```

### Accordion

层叠的 `Disclosure` 节，至多一节展开：`open` 按位置指出的那一节，或者没有。点击某节标题，或焦点在某节上时按 Enter/Space，会打开该节并关上开着的那节；该节已开时则关上它。Up/Down 把焦点移到下一节或上一节，Home/End 移到第一节和最后一节。每节的折叠与 `Disclosure` 相同，标题会报告是否展开、是第几节共几节。`if`、`for`、`match` 写出的节同样算节，因此一组问题可以直接组成一个 Accordion。它占满宽度，各节拉伸到同宽；接受 `gap`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `open` | `Option<U32>` | `None` | **双向**；开着的那一节 |

**事件：**`changed(ChoiceChanged { value })`，现在开着的节，或 `None`。**子节点：**只能是 `Disclosure`；绑定、处理 Accordion 的 `open` 与 `changed`，不要绑定节自己的 `expanded`。

```vs
Accordion {
    bind open <=> faq
    for question in questions key question.id {
        Disclosure {
            gap: 6dp
            Text(question.title) { font_weight: semibold }
            Text(question.answer) { width: fill; soft_wrap: true }
        }
    }
}
```

浮层（`Modal`、`Sheet` 和 `Toast`）画在窗口内容之上，但仍留在书写的位置，保留所有者、handler 和阅读顺序。它们不占布局空间，记得写在任何滚动视图之外。

### Modal

对话框浮层：半透明遮罩，内容居中。打开时把焦点移进来，并把 Tab 限定在层内。按 Escape 或点击遮罩会请求关闭，关闭时焦点回到原处。它接受 `content_align`，子节点可以写 `stack.*`。只是普通的提醒框、确认框或操作表时，[`viso::dialog`](/zh/reference/stdlib#viso-dialog) 一行就能弹出平台样式的对话框。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | **双向** |

**事件：**请求关闭时触发 `changed(ToggleChanged)`，值为 `false`。**子节点：**任意个。

```vs
Modal {
    bind open <=> confirm
    Column {
        width: 360dp
        padding: 22dp
        corner_radius: 16dp
        background: theme.colors.surface
        semantics.role: dialog
        semantics.label: "Delete the album?"
        Text("Delete the album?") { font_weight: bold }
        Button("Delete") { on click { confirm = false } }
    }
}
```

### Sheet

从某一边滑入、停在若干停靠点的面板。第一个子节点是面板本身，拖动面板可以在停靠点之间切换，或者关掉它。它接受 `content_align`，子节点可以写 `stack.*`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | **双向** |
| `detent` | `U32` | `0` | **双向**；`detents` 中的序号 |
| `detents` | `List<MixedLength>` | `[]`（整个面板） | 至多 4 个，从小到大；`%` 是窗口沿滑动方向的份额 |
| `edge` | `SheetEdge` | `SheetEdge::bottom` | `bottom`、`top`、`leading` 或 `trailing`；必须是常量 |
| `dismissible` | `Bool` | `true` | 拖过最小停靠点时关闭面板；必须是常量 |

**事件：**`changed(ToggleChanged)`、`detent_changed(SelectionChanged)`。**子节点：**任意个。

```vs
Sheet {
    bind open <=> sheet
    bind detent <=> detent
    detents: [40%, 90%]
    Column {
        width: fill
        height: fill
        padding: 20dp
        background: theme.colors.surface
        Text("Share") { font_weight: bold }
    }
}
```

### Toast

窗口底部的提示浮层。它不获得焦点，也从不自行关闭，什么时候关由所有者决定。它自身的盒子不拦截指针，只有内容能被点中。内容会以 polite 方式播报。它接受 `content_align`，子节点可以写 `stack.*`。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | 单向 |

**事件：**只有标准事件。**子节点：**任意个。

```vs
Toast {
    open: showing
    Row {
        margin: { bottom: 28dp }
        padding: 12dp
        corner_radius: 12dp
        background: #1f2328
        Text(message) { color: #ffffff }
    }
}
```

### Popup

`open` 时贴着锚点显示的内容：第一个子节点是锚点，其余是内容，按 `placement` 摆放，放不下时会翻到另一侧或挪进窗口。在内容和锚点之外按下或按 Escape 会请求关闭；按锚点本身不会，所以锚点自己的点击可以切换它。打开时焦点移进内容，关闭时还回原处。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `open` | `Bool` | `false` | **双向** |
| `placement` | `Placement` | `Placement::bottom` | 哪一侧（`bottom`、`top`、`leading`、`trailing`）以及沿该侧的对齐（`_start`、`_end`，不写为居中） |
| `arrow` | `Option<Color>` | 无 | 从内容指向锚点中点的箭头，取这个颜色 |
| `dismissible` | `Bool` | `true` | `false` 时在外部按下和 Escape 都不会关闭 |
| `match_anchor` | `Bool` | `false` | 内容与锚点等宽 |

**事件：** 请求关闭时触发 `changed(ToggleChanged)`，值为 `false`。**子节点：** 锚点，之后任意多个。

```vs
Popup {
    bind open <=> sharing
    placement: Placement::bottom_start
    arrow: theme.colors.background
    Button("Sharing") { on click { sharing = !sharing } }
    Column {
        width: 240dp
        padding: 14dp
        corner_radius: 12dp
        background: theme.colors.background
        shadow: { y: 6dp, blur: 20dp, color: #00000030 }
        Text("Shared with 3 people") { font_weight: semibold }
        Button("Done") { on click { sharing = false } }
    }
}
```

### Tooltip

指针在内容上停留后，在内容旁显示它的文字；刚显示过另一个提示时立即显示，键盘焦点在内容里时也显示，触屏上长按显示。指针离开、按下或按 Escape 时消失。这段文字也是内容给辅助技术的描述。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | `""` | 主属性，可本地化 |
| `placement` | `Placement` | `Placement::bottom` | 气泡相对内容的位置 |
| `delay` | `Duration` | `500ms` | 指针停留多久后显示 |

**事件：** 只有标准事件。**子节点：** 任意多个。

```vs
Tooltip("Bold (⌘B)") {
    Button("B") { on click { bold = !bold } }
}
```

### Tour

页面导览：其中的每个 `TourStep` 按阅读顺序是一步，在它旁边的气泡里讲解它包住的内容；`step` 按位置指出显示的那一步，导览未进行时为 `None`。把 `step` 设为 `Some(0)` 即开始。气泡在该步内容下方，放不下时在上方，并保持在窗口内；它显示该步的标题与文字、第几步共几步，以及 Skip、Back、Next 按钮，最后一步的 Next 显示为 Done。气泡出现时取得焦点；右、左方向键前进、后退，Escape 跳过。Skip 结束导览，Done 结束导览并报告 `ended`。嵌套在里面的 Tour 的步骤属于那个 Tour。气泡是以标题命名的 dialog，值为文字。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `step` | `Option<U32>` | `None` | **双向**；显示的那一步，需要绑定 |

**事件：**`changed(ChoiceChanged { value })`，现在要显示的步，导览结束时为 `None`；在最后一步按 Done 时报告 `ended`。**子节点：**任意多个，`TourStep` 可在其中任意位置。

### TourStep

所在 `Tour` 的一步：子节点是它讲解的内容，在书写处正常布局。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `String` | `""` | 主属性，可本地化 |
| `text` | `String` | `""` | 可本地化；对内容的说明 |

**事件：** 只有标准事件。**子节点：** 任意多个。

```vs
Tour {
    bind step <=> tour
    on ended { toured = true }
    Row {
        TourStep("Find anything") {
            text: "Search messages, people and files from here."
            Button("Search") {}
        }
        TourStep("Write a message") {
            text: "Start a new conversation."
            Button("Compose") {}
        }
    }
}
Button("Take the tour") { on click { tour = Some(0) } }
```

### Menu

挂在锚点上打开的菜单：前面的子节点是锚点，其中的 `MenuItem` 和 `Separator` 组成菜单，按下锚点、或焦点在锚点上时按 Down、Enter 或 Space，菜单就在它下方打开。指针所在的项会高亮，在带子项的项上停一下，子项会在它旁边打开。方向键在各项间移动，Right 打开子菜单、Left 关闭，输入字母跳到下一个以它开头的项，Enter 或按下会选中一项，Escape 关闭一级。选中一项、在外部按下或在第一级按 Escape 都会关闭菜单，焦点回到锚点。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `placement` | `Placement` | `Placement::bottom_start` | 菜单相对锚点打开的位置，放不下时会翻转或挪进窗口 |

**事件：** 只有标准事件。**子节点：** 锚点，之后任意多个 `MenuItem` 和 `Separator`，也可以写在 `if`、`match` 和 `for` 里。

```vs
Menu {
    Button("Edit") {}
    MenuItem("Cut") {
        shortcut: KeyChord { key: Key::char('x'), primary: true }
        on triggered { cut() }
    }
    MenuItem("Show ruler") { bind checked <=> ruler }
    Separator {}
    MenuItem("Share") {
        MenuItem("Mail") { on triggered { share_by_mail() } }
        MenuItem("Messages") { on triggered { share_by_message() } }
    }
    MenuItem("Delete") { enabled: false }
}
```

### ContextMenu

在被请求的位置打开菜单的内容：右键点击、触屏长按，或焦点在里面时按菜单键或 Shift+F10。菜单出现在那个点，放不下时翻转以留在窗口内，用法和 `Menu` 的菜单一样。

**事件：** 只有标准事件。**子节点：** 内容，之后任意多个 `MenuItem` 和 `Separator`。

```vs
ContextMenu {
    Text("Right-click here") { width: fill; height: 120dp }
    MenuItem("Rename") { on triggered { renaming = true } }
    Separator {}
    MenuItem("Move to Trash") { on triggered { trash() } }
}
```

### MenuItem

菜单中的一项：标签，以及末尾显示的快捷键。给了 `checked` 就是勾选项，再加 `radio: true` 就是单选项，选中时显示标记。带子项的项是子菜单：它不会被选中，而是在旁边打开子项。在 `MenuBar` 里，每一项是一个标题，它的子项是标题下方的菜单。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `text` | `String` | `""` | 主属性，可本地化。字母前的 `&` 让它成为访问键，按住 Alt 时显示下划线（`&&` 表示一个 `&`） |
| `shortcut` | `KeyChord` | 无 | 按平台习惯显示（`⌘X`、`Ctrl+X`）。只负责显示，要让它生效需配一个 `KeyShortcut` |
| `checked` | `Bool` | 无 | **双向**。让它成为勾选项 |
| `radio` | `Bool` | `false` | 与 `checked` 一起使用，成为单选项 |
| `enabled` | `Bool` | `true` | `false` 时变暗，方向键会跳过它 |

**事件：** 被选中时触发 `triggered()`；在它之前，勾选项会触发 `changed(ToggleChanged)`，值为新状态（单选项为 `true`）。**子节点：** 任意多个 `MenuItem` 和 `Separator`，即它的子菜单。

### Separator

菜单各项之间的分隔线，也是单选项分组的起点。

**事件：** 无。**子节点：** 无。

### MenuBar

把窗口的菜单排成一行：每个 `MenuItem` 是一个标题，它的子项是按下标题时在下方打开的菜单。有菜单打开时，指针移到另一个标题上就换成那个菜单，Left 和 Right 在标题间移动。单按 Alt 或 F10 让键盘进入菜单栏，Alt 加标题的访问键直接打开它的菜单。macOS 上应用自己的菜单栏会放到系统菜单栏（见[菜单、托盘与图标](/zh/guide/desktop)）；`MenuBar` 则是在窗口里画一个。

**事件：** 只有标准事件。**子节点：** 任意多个 `MenuItem`。

### RadialMenu

在被请求的位置把各项排成一圈打开的内容：右键点击、触屏长按，或焦点在里面时按菜单键或 Shift+F10。各项从顶部顺时针排开，每项是围绕中心空洞的等分扇区，整个圆环保持在窗口内。按下后朝某个扇区一甩再松开即选中它，划出圆环外也按方向算；单击后圆环保持打开，再点某个扇区即选中。方向键和 Tab 在可用项之间移动，Home、End 到两端，按字母跳到下一个以它开头的项，Enter 或 Space 选中。点中心空洞、点外面或按 Escape 关闭，焦点回到原处。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `List<RadialChoice>` | `[]` | 每项有 `label` 和 `enabled`（默认 `true`）；禁用项变暗，指针和按键都选不中它 |
| `label` | `String` | 无 | 可本地化。圆环的无障碍名称 |

**事件：** `selected_changed(SelectionChanged { value })`，选中项的位置。**子节点：** 内容。圆环为 `menu`，每项为 `menu_item`。

```vs
RadialMenu {
    label: "Message actions"
    items: [
        RadialChoice { label: "Reply" },
        RadialChoice { label: "Forward" },
        RadialChoice { label: "Delete", enabled: false },
    ]
    on selected_changed(e) { act(e.value) }
    Text("Right-click here") { width: fill; height: 160dp }
}
```

```vs
MenuBar {
    MenuItem("&File") {
        MenuItem("New") { on triggered { new_document() } }
        MenuItem("Open Recent") {
            MenuItem("notes.md") { on triggered { open("notes.md") } }
        }
    }
    MenuItem("&View") {
        MenuItem("Sidebar") { bind checked <=> sidebar }
    }
}
```

### CommandPalette

窗口之上可搜索的命令列表，就像编辑器的命令面板。`commands` 的每项有 id、标题与类别，显示为 `类别: 标题`。`open` 时列出所有启用的命令，最近运行的在前，焦点在搜索框里；输入时按类别与标题做模糊匹配（字母按序，词首与连续的字母得分高），匹配的字母高亮。Up 与 Down 移动高亮，Enter 或点击运行它；Escape 或在面板外按下关闭面板，焦点回到原处。命令的 `shortcut` 显示在行尾，焦点链上没有节点取走该键时，它在整个窗口内运行该命令。面板是一个层：写在哪里都不占位置，但要写在滚动之外，滚动的内容会移动它。

| 属性 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `commands` | `List<PaletteCommand>` | `[]` | `id: String`、`title: String`、`category: String = ""`、`shortcut: Option<KeyChord> = None`、`enabled: Bool = true`；禁用的命令既不列出也不运行 |
| `open` | `Bool` | `false` | **双向**。是否显示；自己关闭时写回 `false` |
| `placeholder` | `String` | `"Type a command"` | 搜索框为空时显示的文字；可本地化 |
| `label` | `String` | `"Commands"` | 给辅助技术的名称；可本地化 |

**事件：** `triggered(String)`，所运行命令的 id，来自面板或其快捷键；`open_changed(Bool)`，面板自己关闭时（Escape、外部按下、选中命令）。请 bind `open`：给常量 `open` 的面板关闭后不能再由同一个值打开。**子节点：** 无。面板为 `dialog`，搜索框为 `search_field`，列表为 `list_box`，每行为 `list_option`。

```vs
state palette = false

Stack {
    width: fill
    height: fill
    Editor {}
    KeyShortcut {
        chord: KeyChord { key: Key::char('k'), primary: true }
        scope: ShortcutScope::window
        on triggered { palette = true }
    }
    CommandPalette {
        bind open <=> palette
        commands: [
            PaletteCommand { id: "file.save", title: "Save", category: "File", shortcut: Some(KeyChord { key: Key::char('s'), primary: true }) },
            PaletteCommand { id: "view.sidebar", title: "Toggle Sidebar", category: "View" },
        ]
        on triggered(id) { run(id) }
    }
}
```

Web 导出中，页面把面板画成固定定位的层，匹配、按键与点击相同，并把每个命令的快捷键注册到窗口。

## 标题栏 {#title-bar}

应用在 `caption: false` 的窗口里自己画标题栏时用到的部件（见[自己画标题栏](/zh/guide/desktop#a-title-bar-of-your-own)）。

### SystemButtonsRoom

给系统窗口按钮留出的位置：在 macOS 上就是红绿灯，它们浮在自己画标题栏的窗口内容之上。宽度等于按钮的宽度。高度是固定值或随内容时，高度等于让按钮居中的那条栏的高度；写 `height: fill` 则与所在行一样高。内容上没有系统按钮时不占位置：Windows 和 Linux、全屏的窗口、手机和浏览器都是如此。窗口进入和退出全屏时它会跟着变化。**事件：**无。**子节点：**无。

### WindowDragArea

一条拖动窗口的区域，和标题栏一样：按住它拖动会移动窗口，双击按系统设置缩放或最小化窗口。没有指定尺寸时它填满父节点，自己什么也不画。在它范围内按下都会拖动窗口，盖在它上面的控件也一样，所以把它放在栏里的空白处。在浏览器里它只是一个普通的盒子。**事件：**无。**子节点：**无。

```vs
Row {
    width: fill
    height: 40dp
    SystemButtonsRoom { height: fill }
    WindowDragArea { width: fill; height: fill }
    Button("Share")
}
```

## 焦点与键盘

### FocusScope

一个划分焦点范围的纵向容器。它不接受标准事件。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `trap` | `Bool` | `false` | 让 Tab 只在范围内循环 |
| `restore_focus` | `Bool` | `true` | 范围消失时，焦点回到进入前的位置 |

**子节点：**任意个。`Modal` 和 `Sheet` 自带焦点陷阱。

```vs
FocusScope {
    trap: trapped
    Row {
        gap: 10dp
        Button("Inside 1")
        Button("Inside 2")
    }
}
```

### KeyShortcut

不可见、不占空间的节点，监听一个组合键。它唯一的事件是 `triggered`。冲突时，离焦点最近的快捷键生效。文本框有焦点时，不带 Control、Alt 或 Command 的组合键不会触发。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `chord` | `KeyChord` | — | 必填。`KeyChord { key: Key::char('s'), primary: true }`；`primary` 在 Apple 系统上是 Command，其他平台是 Control。另有 `shift`、`alt`、`control` |
| `scope` | `ShortcutScope` | `ShortcutScope::parent` | `parent`（焦点在父节点内时生效）或 `window` |

**事件：**`triggered`。**子节点：**无。

```vs
KeyShortcut {
    chord: { key: char('k'), primary: true }
    scope: window
    on triggered { search.focus() }
}
```

::: warning 规划中
快捷键还不会作为宿主节点的键盘快捷键出现在无障碍树里。
:::

### HotkeyEditor

录制组合键的字段，就像设置页里的快捷键编辑器。它按平台的写法显示所持的组合键（Apple 系统上是 ⇧⌘K，其他平台是 Ctrl+Shift+K），没有时显示 None。按下、Enter 或 Space 开始录制；接下来按下的键连同修饰键成为新的组合键（单按修饰键不算）。录制中 Escape 保留原来的组合键，Backspace 或 Delete 清除它。尺寸为 160 × 30 dp。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `chord` | `Option<KeyChord>` | `None` | **双向**；所持的组合键 |
| `label` | `String` | `"Shortcut"` | 可本地化；给辅助技术的名称 |

**事件：**`chord_changed(Option<KeyChord>)`，带录下的组合键，清除后为 `None`。**子节点：**无。它是 `button`，值为所示的组合键。

```vs
state open_chord: Option<KeyChord> = Some(KeyChord { key: Key::char('k'), primary: true })

HotkeyEditor { label: "Open palette"; bind chord <=> open_chord }
KeyShortcut {
    chord: open_chord ?? KeyChord { key: Key::char('k'), primary: true }
    scope: window
    on triggered { palette = true }
}
```

Web 导出中，它按键的物理位置（US 布局、未按 Shift）录下组合键。

::: tip 提示
有些 widget 是用 Rust 写的，比如地图和视频播放器，它们同样可以在视图中使用。见[原生 widget](/zh/guide/native-widgets)。
:::
