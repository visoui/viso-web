# View

本页定义 `view` 块及其中的一切：节点、属性绑定、双向绑定、事件处理器、slot、条件、keyed 列表和 `match`，以及 view 读取的 `style` 和 `theme` 声明。widget 本身见 [Widget](/zh/reference/widgets)。

## View 声明

```text
view_decl           = "view", view_block ;
view_block          = "{", { view_structure_item }, "}" ;
view_structure_item = { attribute }, ( named_node | anonymous_node | slot_item
                    | view_if | view_for | view_match ) ;
```

```vs
export component App {
    state clicks = 0

    view {
        Column {
            gap: 16dp
            Text("Clicked {clicks} times")
            Button("Click") { on click { clicks += 1 } }
        }
    }
}
```

- 每个 component 恰好有一个 `view`，其根块恰好产生一个节点（否则报 `E3002`）。多个根节点请用 `Fragment` 包起来，它不产生自己的布局盒。
- view 块里只有结构：节点、slot、`if`、`for` 和 `match`。绑定和处理器写在节点主体里。
- view 是纯的。它可以读取 input、state、computed、resource 状态、`theme` 和 `env`，可以调用纯 `fn`；不能使用 `let`、赋值、`return`、`emit`、`start`，也不能调用 action（`E2502`）。
- view 的根必须是节点，不能是控制流区域（`E3711`）。

## 节点

```text
named_node       = "node", identifier, ":", node_head ;
anonymous_node   = node_head ;
node_head        = type_path, [ "(", expression, ")" ], [ node_body ] ;
node_body        = "{", { node_member }, "}" ;
node_member      = { attribute }, ( property_binding | two_way_binding | event_handler
                 | slot_fill | named_node | anonymous_node | slot_item
                 | view_if | view_for | view_match ) ;
```

```vs
Column {
    Text("Hello")
    Spinner
    node field: TextInput {
        placeholder: "Message"
        bind value <=> draft
    }
}
```

- 节点由 widget 或 component 类型、可选的[主属性参数](#主属性)和可选的主体组成。两者都没有时省略大括号：`Spinner`。
- 裸子节点进入 widget 的默认 slot。节点主体里属性、处理器和子节点可以随意混写。
- 没有 `child` 关键字，写了报 `E3001`。
- 主属性参数和主体的 `{` 必须与类型写在同一行。

### 具名节点

`node name: Type { … }` 给节点一个稳定身份（热重载后保留焦点、滚动和动画状态），并在该 component 的 action、处理器、task 和 effect 中引入绑定 `name: NodeRef<Type>`。具名节点在 view、computed 和 style 中不可见（`E2001`）。

```vs
action reply() {
    draft = ""
    field.focus()
}
```

| 方法 | 适用于 | 效果 |
| --- | --- | --- |
| `focus()`、`blur()` | 可聚焦节点 | 以代码移动焦点 |
| `scroll_into_view(smooth?)` | 任意节点 | 让最近的视口以最小滚动显示它 |
| `scroll_to(offset, smooth?)`、`scroll_by(delta, smooth?)` | `Scroll` | 滚动到某个偏移或滚动一段距离 |
| `scroll_to_key(key, smooth?)`、`scroll_to_index(i, smooth?)` | `VirtualList` | 把某一行滚到起始边 |
| `zoom_to(scale, smooth?)`、`zoom_by(factor, smooth?)` | `InteractiveViewer` | 以查看器中心为基点缩放 |
| `animate(target, spec)`、`play(track)` | 任意节点 | 运行动画，见[样式](/zh/guide/styling) |

节点方法返回 `()`（`animate` 和 `play` 返回一个可以 `cancel()` 或 `finish()` 的 `Animation`），在事务结构落定后生效，所以同一个 action 刚挂载的节点也能访问到。对未挂载的节点调用不做任何事。`for` 主体里的具名节点只作为该行的身份种子，不引入 `NodeRef`。

## 属性绑定

```text
property_binding = property_path, ":", expression ;
property_path    = label, { ".", label } ;
```

```vs
Text(title) {
    font_size: 17sp
    color: theme.colors.muted
    semantics.role: heading
    transition.color: { duration: 120ms }
}
```

- 绑定是响应式的：表达式读取的值一变，只有这个属性更新，失效范围由 schema 声明。
- 右侧必须是纯表达式。
- 属性必须存在于该节点上（`E3101`），每个节点上只能绑定一次（`E3102`）。
- 点分路径可以访问属性组（`semantics.*`、`transition.*`）以及父节点提供给子节点的属性（`grid.column`、`stack.align`、`absolute.top` 等）。父节点不对时报 `E3702`。
- 期望类型是 enum 时，只写 variant 名即可：`align: center`、`width: fill`、`font_weight: semibold`，带值的也一样：`width: fill { weight: 2.0 }`、`corner_shape: superellipse(3.0)`。期望类型是 record 时可省略 record 名：`border: { width: 1dp, color: theme.colors.outline }`、`shadow: [{ y: 6dp, blur: 16dp, color: #00000038 }, { y: 1dp, color: #ffffff40, inset: true }]`。调用可直接写期望类型上的函数：`corner_radius: top(16dp)`、`padding: axes(16dp, 8dp)`。若同名的值或函数也在作用域中，属于歧义（`E2002`）。见[表达式](/zh/reference/dsl/expressions#省略类型名)。
- 部分值会自动提升：`T` 到 `Option<T>`、长度到 `Sizing`、`EdgeInsets` 或 `CornerRadius`、`Color` 到 `Fill`、`T` 到 `List<T>`。所以 `max_width: 640dp`、`padding: 12dp`、`background: #fff` 都能写。参见 [Widget](/zh/reference/widgets#值提升)。

### 主属性

widget 或 component 可以有一个主属性，写在类型后面的括号里：

```vs
Text("Hello")
Text(label) { color: theme.colors.muted }
Button("Save") { on click { save() } }
Image(asset("logo.png"))
```

- `T(expr)` 就是主属性的单向绑定，而且是唯一写法：在主体里绑定主属性报 `E3109`，并附带修复。
- 没有主属性的类型不接受括号参数（`E3101`）。
- 标准 widget 的主属性：`Text.text`、`Button.text`、`LinkLabel.text`、`Toggle.label`、`CheckBox.label`、`Image.source`、`Svg.source`、`Video.source`、`QrCode.text`。component 用 `@primary input` 标出自己的主属性。

## 双向绑定

```text
two_way_binding = "bind", property_path, "<=>", assignable_path, [ "using", type_path ] ;
assignable_path = identifier, { ".", label | "[", expression, "]" } ;
```

```vs
TextInput { bind value <=> draft }
CheckBox("Flaky server") { bind checked <=> flaky }
Slider { bind value <=> settings.volume }
```

- 属性必须在 schema 中声明为双向（`E3103`）。component 需要把 input 标为 `@bindable(event)`。
- 右侧必须是本 component 的 state，可以经由字段和下标访问（即 *state lens*）。input、computed、常量、局部变量和调用结果都报 `E3107`。
- 不带转换器时两边类型必须完全相同（`E2103`），不做提升或拓宽。
- 同一个属性要么单向绑定（`:`），要么双向绑定（`bind`），不能两者都用。
- widget 仍然会发出变更事件，所以可以在 `bind` 旁边再写 `on changed(e) { … }`。

### 转换器

`using Converter` 通过 `TwoWayConverter<Model, View>` 在 state 的类型和属性的类型之间转换：

```vs
record Tenths {}

impl TwoWayConverter<I64, F32> for Tenths {
    fn to_view(model: I64) -> F32 { return (model as F32) / 10.0 }
    fn to_model(view: F32) -> Option<I64> {
        if view > 8.0 { return None }
        return Some((view * 10.0) as I64)
    }
}
```

```vs
Slider { min: 0.0; max: 10.0; step: 1.0; bind value <=> level using Tenths }
```

`to_model` 返回 `None` 时拒绝这次修改，state 保持不变。类型没有实现该 trait 报 `E2201`。

## 事件处理器

```text
event_handler = "on", [ "capture" | "bubble" ], identifier, [ "(", pattern, ")" ], block ;
```

```vs
Button("+") { on click { count += 1 } }

TextInput {
    bind value <=> query
    on changed(e) { look(e.value) }
    on submitted { send() }
}

Stepper {
    value: serves
    on changed({ value }) { emit serves_changed(value) }
}
```

- 处理器总是一个块，即使只有一条语句。写 `on click => …` 报 `E3201`。
- 可选的 pattern 绑定事件 payload，必须是不可反驳的（`E2303`）。不带路径的 record pattern 可以直接取字段：`on changed({ value })`。不需要 payload 时省略括号。
- 节点必须接受该事件（`E3202`）：widget 接受自己的事件和[标准事件](/zh/reference/widgets#标准事件)；component 接受标准事件和它声明的事件。
- 处理器像 action 一样运行：在事务中执行，可以写 state、`emit`、调用 action、`start` task，不能 `await`。
- 每个输入事件在每个节点上只运行一次处理器。不写阶段时，在目标节点和冒泡阶段运行；`on capture` 在从根向下的捕获阶段和目标节点上运行。
- 控制传播要调用 payload 上的方法：`e.stop_propagation()`、`e.stop_immediate_propagation()`、`e.prevent_default()`。返回值永远不会取消事件。

::: warning 规划中
有几个标准事件已经声明，但运行时尚未投递：`pointer_cancel`、`scroll`、`focus` 和 `blur`。为它们写处理器报 `E3711`。
:::

## Slot

slot 是 component 的 view 中留给调用方填充的位置，在哪里声明就放在哪里。

```text
slot_item = "slot", [ identifier ], [ view_block ] ;
slot_fill = identifier, view_block ;
```

```vs
export component Section {
    input title: String

    view {
        Column {
            Row {
                Text(title) { font_weight: semibold }
                slot actions
            }
            slot
        }
    }
}
```

```vs
Section {
    title: "Ingredients"
    actions {
        Button("Add") { on click { add() } }
    }
    Text("Flour")
    Text("Eggs")
}
```

- `slot` 是默认 slot：调用方的裸子节点按顺序放进这里。`slot name` 是具名 slot，用 `name { … }` 填充。
- 带块的 `slot name { … }` 有默认内容：调用方不填充时显示，填充后整体替换。
- 填充的内容属于调用方：它读取调用方的 state，处理器也在调用方中运行。
- 一个 view 中每个 slot 名至多出现一次，`slot` 至多一个，且不能放在 `for` 里（`E3502`）。slot 可以放在 `if` / `match` 分支里。
- 填充不存在的 slot 报 `E3501`；给没有默认 slot 的 component 写裸子节点报 `E3003`；同一个 slot 填充两次报 `E3502`。
- component 可以把自己的 slot 转交给子 component：`Card { slot }`、`Card { header { slot title } }`。
- native widget 只有默认 slot，其数量约束（任意个、至多一个、没有）在编译期检查（`E3502`）：`if` 取各分支之和（无 `else` 时含零个），`for` 和 `slot` 计为任意个。

## 条件与 `preserve`

```text
view_if = "if", head_expression, [ "preserve", string_literal ], view_block,
          [ "else", ( view_if | view_block ) ] ;
```

```vs
if caption != "" {
    Text(caption) { font_size: 13sp; color: theme.colors.muted }
}

if logged_in preserve "user-panel" {
    UserPanel { user: user }
} else if loading {
    Spinner
} else {
    LoginPanel
}
```

- 条件必须是 `Bool`。
- 离开分支会销毁其中的节点、state、effect、task 和 resource。
- 写了 `preserve "id"` 时，离开分支会把实例放进一个小缓存，回来时复用原来的节点和 state。每个分支缓存最近一个实例，内存紧张时最早离开的会被逐出。
- id 必须是字符串字面量，在 component 内唯一（`E3301`）。动态集合请改用 keyed 列表。
- 头部最外层的 record 表达式需要加括号（`E2801`）：`if (Point { x: 1.0, y: 2.0 }) == origin { … }`。

## Keyed 列表

```text
view_for = "for", pattern, "in", head_expression, "key", head_expression, view_block ;
```

```vs
for item in items key item.id {
    TodoRow { item: item }
}

for (i, row) in rows.enumerate() key row.id {
    Text("{i + 1}. {row.name}")
}
```

- view 中的 `for` 必须写 `key`（`E3401`）。key 的类型必须是 `StableKey`：整数、`Bool`、`Char`、`String`、无 payload 的 enum，以及由它们组成的 tuple 或 record。浮点数永远不行（`E2701`）。
- key 只能读取循环 pattern、不可变的外部值和纯函数（`E3402`）。
- key 决定身份：项目移动时，它的节点、state、焦点、动画和 task 跟着移动，而不是重建。同一帧同一列表中 key 必须唯一；重复是运行时故障，列表保留上一次正确的项目。
- 循环 pattern 必须不可反驳（`E2303`）。
- 很长或无上限的列表，请把 `for` 放进 [`VirtualList`](/zh/reference/widgets#virtuallist)，它只挂载可见的行。

## View `match`

```text
view_match     = "match", head_expression, "{", view_match_arm,
                 { ( "," | NEWLINE ), view_match_arm }, [ "," ], "}" ;
view_match_arm = pattern, [ "if", expression ], "=>", view_block ;
```

```vs
match profile.state {
    ResourceState::idle => { Text("Nothing asked for yet.") }
    ResourceState::loading => { Spinner { label: "Loading" } }
    ResourceState::ready(p) => { Text(p.name) { font_weight: bold } }
    ResourceState::error(why) => { Text(why) { color: theme.colors.error } }
    ResourceState::reloading(p) => { Text(p.name) { opacity: 0.5 } }
}
```

- 每个分支的右侧是用大括号包起来的 view 块。
- 穷尽性和可达性检查与行为代码中的 `match` 相同：漏掉的情况报 `E2301`，不可达分支给出 `E2302` 警告。
- 守卫（`if …`）必须是纯 `Bool` 表达式。pattern 绑定只在其守卫和块中可见。

## Style

```text
style_decl = "style", identifier, "for", type_path, [ ":", type_path, { "+", type_path } ],
             "{", { property_binding | style_when }, "}" ;
style_when   = "when", selector, "{", { property_binding }, "}" ;
selector     = selector_and, { "||", selector_and } ;
selector_and = selector_not, { "&&", selector_not } ;
selector_not = [ "!" ], ( identifier | "(", selector, ")" ) ;
```

```vs
export style Filled for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 16dp, end: 16dp, top: 9dp, bottom: 9dp }
    transition.background: { duration: 120ms }

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        scale: 0.97
    }
    when disabled {
        background: theme.colors.outline
        color: theme.colors.muted
    }
}
```

用 `styles` 属性应用 style；靠后的覆盖靠前的，节点上直接写的属性覆盖所有 style：

```vs
Button("Save") { styles: [Filled]; on click { save() } }
Button("Lap") { styles: [Tonal]; enabled: running }
```

- style 只能绑定目标类型中可样式化的属性，表达式必须是纯的。不能声明处理器、state 或 task。
- `style A for Button: Base + Other` 基于同一目标类型的其他 style；基础 style 先应用，基础关系不能成环。
- `when` 块按源码顺序应用，靠后的胜出。建议按 静止 → `hover` → `pressed` → `focus_visible` → `disabled` 的顺序书写。
- 表达式中的 style 名是编译期常量 `StyleRef<T>`，不存在按字符串查找。

| 选择器 | 何时为真 |
| --- | --- |
| `hover` | 指针悬停在节点上（触摸设备上恒为假） |
| `pressed` | 主按钮在节点上按下，且指针仍在节点内 |
| `focused` | 节点持有焦点 |
| `focus_visible` | 持有焦点，且焦点由键盘或辅助技术移入 |
| `disabled` | `enabled` 为 `false` |
| `checked` | `Toggle` 或 `CheckBox` 处于选中状态 |
| `selected` | `Tabs` 或 `RadioGroup` 选中的直接子节点 |
| `expanded` | `Disclosure` 处于展开状态 |
| `invalid` | 输入控件的 `invalid` 为 `true` |
| `dragging` | 节点正被拖动，或其数据正被拖放携带 |
| `drop_over` | 携带的数据位于节点上方，且节点接受它 |

在自己的 component 上，style 可以设置 `@styleable` input，`when` 可以使用 `@selector` 成员（`Bool` 类型的 input、state 或 computed）。`hover` 等交互选择器目前还不能切换 component 的 input（`E3711`）。参见[样式](/zh/guide/styling)。

## Theme

```text
theme_decl = "theme", identifier, [ ":", type_path ], "{", { identifier, "=", expression }, "}" ;
```

```vs
// `Light` is another theme declared in the package.
theme Brand: Light {
    colors = { primary: #00a86b, ..theme.colors }
    spacing = { large: 20dp }
}
```

- theme 是 prelude 中 `Theme` record 的一个常量值；每个条目给出一个字段，至多一次，类型必须正确（`E2103`）。
- `: Base` 指定另一个 theme 声明；没给出的字段取自它，条目中的 `theme` 读取的是基础 theme 的值。没有基础 theme 时，所有无默认值的字段都必须给出。基础关系不能成环（`E2003`）。
- 条目必须是纯表达式（`E2501`）。具名的值请写成模块级 `const`。
- view、style 和 theme 通过 `theme` 读取当前 theme，在其他位置读取报 `E2111`。替换 theme 时，恰好只有读取它的绑定会重新求值。

| 字段 | 类型 | 内容 |
| --- | --- | --- |
| `colors` | `ColorPalette`（必填） | `background` `foreground` `surface` `on_surface` `primary` `on_primary` `primary_hover` `accent` `muted` `outline` `error` `on_error` `focus_ring` `scrim`，均为 `Color` |
| `typography` | `TypographyScale` | `base_size: Sp = 14sp`、`caption_size: Em = 0.85em`、`title_size: Em = 1.25em`、`headline_size: Em = 1.6em`、`family: FontFamily = system_ui` |
| `spacing` | `SpacingScale` | `xsmall = 2dp`、`small = 4dp`、`medium = 8dp`、`large = 16dp`、`xlarge = 24dp` |
| `radius` | `RadiusScale` | `small = 4dp`、`medium = 8dp`、`large = 12dp` |
| `elevation` | `ElevationScale`（必填） | `low`、`medium`、`high`，均为 `Shadow` |
| `motion` | `MotionScale` | `short = 100ms`、`medium = 200ms`、`long = 350ms`、`standard = Easing::ease_out`、`emphasized = Easing::ease_in_out` |

没有设置自有 theme 的应用使用内建的浅色或深色 theme，跟随 `env.color_scheme`。action 和处理器可以用 `viso::appearance` 中的 `prefer_light()`、`prefer_dark()`、`follow_system()` 选择配色方案：

```vs
import viso::appearance::{prefer_light, prefer_dark, follow_system}
```

```vs
SegmentedControl {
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
```

::: info 说明
目前要把应用切换到你声明的某个 theme，需要在 Rust 宿主侧完成；`.vs` 代码通过 `theme` 读取当前生效的 theme。
:::

## 相关诊断

| 代码 | 含义 |
| --- | --- |
| `E3001` | `child` 不是 view 语法 |
| `E3002` | 块产生的节点数不符合所在 slot 的要求 |
| `E3003` | 给没有默认 slot 的 component 写了裸子节点 |
| `E3101` | 未知属性，或给没有主属性的类型写了括号参数 |
| `E3102` | 同一属性绑定了两次 |
| `E3103` | 对非双向属性使用 `bind` |
| `E3107` | `bind` 的右侧不是 state lens |
| `E3109` | 主属性写错了位置 |
| `E3201` | 用了 `on event => …` 而不是块 |
| `E3202` | 未知事件或 payload 不对 |
| `E3301` | `preserve` id 不合法或重复 |
| `E3401` | view 中的 `for` 缺少 `key` |
| `E3402` | key 表达式读取了不稳定的值 |
| `E3501` | 未知 slot |
| `E3502` | slot 重复、放在 `for` 里，或数量不符 |
| `E3702` | 父节点提供的属性写在了错误的父节点下 |
| `E3711` | 按当前写法无法挂载该 view |
