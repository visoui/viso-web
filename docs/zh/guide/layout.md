# 布局

布局决定节点的尺寸和位置。Viso 提供一小组容器——`Row`、`Column`、`Flex`、`Wrap`、`Grid`、`Stack`、`Absolute`、`Scroll`——以及在所有容器上通用的尺寸、间距与对齐属性。本页逐一介绍，最后讲如何让布局适应可用空间。

## 布局如何工作

布局是沿树向下、再向上的一次遍历：父节点告诉每个子节点它最多能占多大，子节点回答自己的尺寸，父节点决定它的位置。只有影响尺寸的属性变化了的子树才会重新布局；滚动、变换以及 `translate`/`scale` 动画从不触发布局。

所有方向都是**逻辑方向**：`start` 与 `end` 跟随阅读方向，在从右到左的语言中翻转；`top` 与 `bottom` 是块方向。

## 容器一览

| 容器 | 子节点的排列方式 | 默认 `width` / `height` |
| --- | --- | --- |
| `Row` | 沿阅读方向排成一行 | `fit` / `fit` |
| `Column` | 自上而下 | `fit` / `fit` |
| `Flex` | 沿你给出的 `axis` | `fit` / `fit` |
| `Wrap` | 排成多行，一行放满就换行 | `fill` / `fit` |
| `Grid` | 按轨道排成行列 | `fill` / `fill` |
| `Stack` | 叠放在同一个框里 | `fit` / `fit` |
| `Absolute` | 按到边缘的距离定位 | `fill` / `fill` |
| `Scroll` | 一个子节点放在可滚动视口中 | `fill` / `fill` |
| `Fragment` | 不排列——子节点直接并入父节点 | — |

在 Rust 里，builder API 还提供瀑布流容器 `cx.masonry(MasonryStyle { .. }, |cx| ..)`：子节点排进等宽的列，每个都放到当前最短的那一列下面（见 [Rust 集成](/zh/guide/rust-integration#builder-api)）。

叶子 widget（`Text`、`Button`、`Image`、`Toggle` 等）在未指定尺寸时按内容测量。窗口的根节点铺满窗口。所以通常只在设计要求固定尺寸、或者子节点要铺满父节点时才写尺寸。

## 尺寸

`width` 和 `height` 取 `Sizing`：

| 值 | 含义 |
| --- | --- |
| `120dp`（任意长度） | 正好这么大 |
| `fill` | 占用父节点剩余的空间（交叉轴上：全部） |
| `Sizing::fill { weight: 2.0 }` | 按权重分得剩余空间的一份 |
| `fit` | 与内容一样大，但不超过可用空间 |
| `Sizing::min_content` | 内容能达到的最窄宽度（文本：最长的单词） |
| `Sizing::max_content` | 内容不换行时的自然尺寸 |
| `50%` | 父节点内容盒的一部分 |
| `100% - 32dp` | 混合单位，布局时解析 |

```vs
Row {
    width: fill
    gap: 8dp
    Stack { width: 80dp; height: 40dp; background: #868e96 }          // 固定
    Stack { width: fill; height: 40dp; background: #3b6cf0 }          // 一份
    Stack { width: Sizing::fill { weight: 2.0 }; height: 40dp; background: #7048e8 }  // 两份
    Stack { width: 25%; height: 40dp; background: #0ca678 }           // 整行的四分之一
}
```

固定尺寸和 fit 的子节点先取得尺寸；`fill` 子节点再按权重分剩下的空间。

::: tip `100%` 不是 `fill`
百分比相对父节点的内容盒，不考虑兄弟节点。要"占满剩下的"，用 `fill`。
:::

用 `min_width`、`max_width`、`min_height`、`max_height` 限定尺寸：

```vs
Column {
    width: fill
    max_width: 960dp
    min_height: 200dp
}
```

`max_width: 100%` 是个好用的保护，能防止固定宽度的控件在窄窗口里溢出。

## 内边距与外边距

`padding` 是容器边框内侧的空间，`margin` 是任意节点外侧的空间。两者都取 `EdgeInsets`，单个长度表示四边相同：

```vs
Column { padding: 16dp }
Column { padding: EdgeInsets::axes(inline: 24dp, block: 12dp) }
Column { padding: EdgeInsets { start: 24dp, end: 24dp, top: 12dp, bottom: 40dp } }
Text("Tonight") { margin: 12dp }
```

| 构造方式 | 作用的边 |
| --- | --- |
| `16dp` 或 `EdgeInsets::all(16dp)` | 四边 |
| `EdgeInsets::axes(inline: a, block: b)` | `a` 用于 start/end，`b` 用于 top/bottom |
| `EdgeInsets { top: .., end: .., bottom: .., start: .. }` | 逐边给出；省略的边为 `0dp` |
| `EdgeInsets::zero()` | 无 |

`padding` 只作用于容器以及 `Button`、`TextInput`。写在 `Text`、`Image` 等其他叶子节点上会报错——改用 `margin`，或把节点包进一个容器。margin 可以为负。

## Row 与 Column

最常用的两个容器。用 `gap` 分隔子节点，用 `justify` 沿主轴放置，用 `align` 在交叉轴上对齐：

```vs
Row {
    width: fill
    height: 64dp
    gap: 12dp
    padding: 12dp
    justify: Justify::start
    align: Align::center
    Avatar { name: "Grace Hopper" }
    Column {
        width: fill
        gap: 2dp
        Text("Grace Hopper") { font_weight: FontWeight::semibold }
        Text("Online") { font_size: 12sp; color: theme.colors.muted }
    }
    Button("Call")
}
```

| 属性 | 取值 | 默认 |
| --- | --- | --- |
| `gap` | 相邻子节点之间的长度 | `0dp` |
| `justify` | `start`、`center`、`end`——整组沿主轴的位置 | `start` |
| `align` | `start`、`center`、`end`、`stretch`——每个子节点在交叉轴上 | `start` |

`stretch` 把交叉轴尺寸为 `fit` 的子节点拉到整行的尺寸。要把某个子节点推到最末端，在它前面放一个 `fill` 的占位：`Row { width: fill }`。

### Flex：自选方向

`Flex` 是方向由值决定的 `Row` 或 `Column`——方向取决于窗口时很方便：

```vs
Flex {
    axis: if wide { Axis::row } else { Axis::column }
    width: fill
    gap: 16dp
    Sidebar {}
    Content {}
}
```

## Wrap

`Wrap` 把子节点沿一行排列，下一个放不下就另起一行——适合标签、chip、工具栏：

```vs
Wrap {
    width: fill
    gap: 8dp
    row_gap: 8dp
    justify: Justify::start
    for tag in tags key tag {
        Row {
            padding: EdgeInsets::axes(inline: 12dp, block: 6dp)
            corner_radius: 16dp
            background: theme.colors.surface
            Text(tag) { font_size: 13sp }
        }
    }
}
```

`gap` 是同一行相邻子节点的间距，`row_gap` 是行与行的间距。

## Grid

`Grid` 按轨道放置子节点。`columns` 和 `rows` 列出轨道；`Track::fr(n)` 取剩余空间的 `n` 份：

```vs
Grid {
    width: fill
    height: Sizing::fit
    columns: [Track::fixed(120dp), Track::fr(1.0), Track::fr(2.0)]
    auto_rows: Track::fixed(52dp)
    column_gap: 8dp
    row_gap: 8dp
    Cell { label: "120dp" }
    Cell { label: "1fr" }
    Cell { label: "2fr" }
    Cell { label: "two rows"; grid.row_span: 2 }
    Cell { label: "two columns"; grid.column_span: 2 }
}
```

| 轨道 | 尺寸 |
| --- | --- |
| `Track::fixed(len)` | 正好 `len`（长度与百分比） |
| `Track::fr(n)` | 剩余空间的 `n` 份 |
| `Track::auto` | 按内容 |
| `Track::minmax(min, max)` | 介于一个长度与一个长度或份数之间 |
| `Track::fit_content(len)` | 按内容，最多 `len` |

`tracks(4, Track::fr(1.0))` 重复一个轨道。子节点按行依次流入下一个空单元格；用 `grid.column` 和 `grid.row`（从 0 开始）显式定位，用 `grid.column_span`、`grid.row_span` 跨越。

**命名区域**用文字画出布局：

```vs
Grid {
    width: fill
    height: 220dp
    columns: [Track::fixed(140dp), Track::fr(1.0)]
    rows: [Track::fixed(48dp), Track::fr(1.0), Track::fixed(40dp)]
    areas: ["header header", "sidebar main", "footer footer"]
    column_gap: 8dp
    row_gap: 8dp
    Header { grid.area: "header" }
    Sidebar { grid.area: "sidebar" }
    Main { grid.area: "main" }
    Footer { grid.area: "footer" }
}
```

区域必须是常量，每个名字必须覆盖一个矩形；写错是编译错误。

**能放几列就放几列**——桌面上四列，手机上一列：

```vs
Grid {
    width: fill
    height: Sizing::fit
    adaptive_columns: AdaptiveColumns { min: 150dp }
    auto_rows: Track::fixed(64dp)
    column_gap: 8dp
    row_gap: 8dp
    for i in [1, 2, 3, 4, 5, 6, 7, 8] key i {
        Cell { label: "Item {i}" }
    }
}
```

## Stack

`Stack` 把子节点叠在一个框里，框的大小取最大的子节点。`content_align` 放置全部子节点，`stack.align` 单独放置某一个：

```vs
Stack {
    Avatar { name: "Alan Turing"; width: 56dp; height: 56dp }
    Badge { count: Option::Some(7); stack.align: Option::Some(Alignment2D::top_end) }
}

Stack {
    width: 240dp
    height: 150dp
    content_align: Alignment2D::center
    Text("Centered")
}
```

`Alignment2D` 有九个值：`top_start`、`top`、`top_end`、`start`、`center`、`end`、`bottom_start`、`bottom`、`bottom_end`。

`stack.layer`（整数）改变绘制顺序，但不改变阅读顺序和焦点顺序——层越靠后、越高的越画在上面。

## Absolute

`Absolute` 按到内容盒各边的距离放置每个子节点，子节点不影响它的尺寸。在一个轴上同时给出两端，子节点就在两端之间拉伸：

```vs
Absolute {
    width: fill
    height: 180dp
    Block { label: "top start"; absolute.top: Option::Some(12dp); absolute.start: Option::Some(12dp) }
    Block { label: "bottom end"; absolute.bottom: Option::Some(12dp); absolute.end: Option::Some(12dp) }
    Stack {
        height: 32dp
        background: #f08c0040
        absolute.start: Option::Some(25%)
        absolute.end: Option::Some(25%)
        absolute.top: Option::Some(74dp)
    }
}
```

每帧都在移动的东西，请对 `translate` 做动画而不是改距离——它完全跳过布局。

## 滚动 {#scrolling}

`Scroll` 是覆盖一个子节点的视口。默认纵向滚动；`axis: Axis::row` 横向滚动：

```vs
Scroll {
    width: fill
    height: fill
    Column {
        width: fill
        gap: 8dp
        padding: 16dp
        for item in items key item.id { ItemRow { item: item } }
    }
}
```

| 属性 | 作用 |
| --- | --- |
| `axis` | `Axis::column`（默认）或 `Axis::row` |
| `across: true` | 两个方向都能滚动 |
| `scroll_bars` | 是否显示滚动条（默认 `true`） |
| `tail: true` | 从末端开始并跟随新内容（日志、聊天） |
| `snap` | 停靠在项上：`Snap::start`、`center`、`end`、`pages` |
| `on refresh` / `refreshing` | 下拉刷新 |
| `on scroll_changed(e)` | 布局之后报告偏移、视口与内容尺寸 |

`sticky: true` 的子节点在其分组滚过时停在视口顶部——用于分组标题。通过 [具名节点](/zh/guide/views#named-nodes) 在代码中滚动：`list.scroll_to(..)`、`list.scroll_by(..)`、`node.scroll_into_view()`。

在滚动视口内，滚动轴方向不受限，因此该轴上的 `fill` 等同于 `fit`。

### 长列表

`VirtualList` 是只挂载可见行（外加两侧少量几行）的滚动视口，滚动时复用行——任何可能变大的列表都该用它。它的节点体恰好是一个 keyed `for`：

```vs
node list: VirtualList {
    width: fill
    height: fill
    estimated_extent: 52dp
    on visible_range_changed(e) { first = e.first; last = e.last }
    for i in rows key i {
        Row {
            width: fill
            padding: EdgeInsets::axes(inline: 16dp, block: 8dp)
            Text("Row {i}")
        }
    }
}
```

它可以把行排成网格（`columns: 3` 或 `min_column: 160dp`）、瀑布流（`masonry: true`）或可滑动的分页（`pages: true`）；`list.scroll_to_index(i)` 能跳到从未挂载过的行。

## 单位

| 单位 | 含义 | 用途 |
| --- | --- | --- |
| `dp` | 与密度无关的像素，布局单位 | 尺寸、间距、圆角 |
| `sp` | 类似 `dp`，随用户的文字大小设置缩放 | 字号 |
| `em` | 节点当前的字号 | 随文字变化的间距 |
| `px` | 物理设备像素 | 细线 |
| `%` | 某个基准的比例（通常是父节点内容盒） | 按比例的尺寸 |

它们可以在算术中自由混合：`100% - 2 * 16dp`、`1.5em + 4dp`。混合值在布局时解析，所以即使窗口正在缩放，`50%` 也能平滑地动画到 `200dp`。数字乘以带单位的长度即得长度：`size * 1dp`。

## 可见性、变换与裁剪

| 属性 | 效果 | 重新布局？ |
| --- | --- | --- |
| `visible: false` | 不绘制、不命中、移出无障碍树——保留占位 | 否 |
| `opacity` | 淡化节点及其子树 | 否 |
| `translate`、`scale`、`rotation` | 布局后移动节点 | 否 |
| `clip: true` | 按节点的框和圆角裁剪子节点 | 否 |
| `if` | 增加或移除节点 | 是 |

## 自适应布局

为 view 拥有的空间而设计，而不是为它运行的设备。

### 尺寸类别

`env.size_class` 按可用宽度取 `Compact`、`Medium` 或 `Expanded`。对它 `match` 可以切换结构；宽度在同一类别内变化时，结构保持不变：

```vs
export component Shell {
    computed wide: Bool = env.size_class == SizeClass::Expanded

    view {
        Flex {
            axis: if wide { Axis::row } else { Axis::column }
            width: fill
            height: fill
            Column {
                visible: wide
                width: 232dp
                height: fill
                semantics.role: Role::navigation
                NavList {}
            }
            Page { width: fill; height: fill }
            Row {
                visible: !wide
                width: fill
                semantics.role: Role::tab_list
                TabBar {}
            }
        }
    }
}
```

两种布局差别很大时，改为对类别 `match`；如果某个分支的局部 state 需要在窗口缩放后保留，给它加上 `preserve`（见 [视图](/zh/guide/views#preserve)）。

### 自己的作用域

`AdaptiveScope` 按*自己*的宽度而不是窗口的宽度分类，于是一块面板能适应分给它的空间——侧栏、分栏、卡片：

```vs
AdaptiveScope {
    width: fill
    Shelf {}      // 读取的是这个作用域的 env.size_class
}
```

需要精确阈值时，读取父节点传入的约束：

```vs
match env.constraints.max_width {
    Option::Some(w) if w < 520dp => { CompactToolbar {} }
    _ => { FullToolbar {} }
}
```

### 安全区域与键盘

`SafeArea` 按刘海、圆角和系统栏给内容加内边距；`KeyboardAvoiding` 按屏幕键盘加内边距。两者都是纵向排列的容器，只补仍被遮挡的部分，嵌套也不会重复：

```vs
SafeArea {
    width: fill
    height: fill
    KeyboardAvoiding {
        width: fill
        height: fill
        ChatScreen {}
    }
}
```

不要自己给它们写 `padding`（`E3711`）——给它们的内容加。

键盘弹出时，等布局腾出空间后，正在输入的文本框会自动滚动到键盘上方，所以放在 `Scroll` 里的表单不需要额外处理。

### 其他信号

| `env.` 字段 | 用途 |
| --- | --- |
| `size_class` | 选择外壳或布局 |
| `constraints` | 组件收到的精确宽度 |
| `safe_area`、`keyboard_inset` | 自行处理边距；在 macOS 上应用自己画标题栏时，`safe_area.top` 也包括红绿灯下面那条栏 |
| `input.touch_available`、`input.hover_available` | 更大的点按区域、悬停提示 |
| `orientation` | 仅当方向本身有意义时 |
| `layout_direction` | 很少需要：`start`/`end` 已经会翻转 |
| `display_features` | 折叠屏的铰链与折痕 |

::: tip 提示
优先用 `size_class` 和 `constraints`，而不是判断平台。断点数值集中放在一处——kit 里的一个 `fn` 或 `const`——不要四处散落。
:::

源码：[examples/02-layout](https://github.com/visoui/viso/tree/main/examples/02-layout)。

## 下一步

- [样式](/zh/guide/styling)——背景、边框、阴影、主题
- [文本](/zh/guide/text)——字体、换行与富文本
- [参考：widget](/zh/reference/widgets)
