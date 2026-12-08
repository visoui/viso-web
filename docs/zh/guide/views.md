# 视图

组件的 `view { }` 块以节点树描述它的 UI。本页介绍其中能写的一切：节点与属性、文本插值、事件 handler、条件、keyed 列表、`match`，以及填充 slot。

## view 块

```vs
export component Welcome {
    input name: String

    view {
        Column {
            padding: 24dp
            gap: 8dp
            Text("Welcome back, {name}") { font_size: 22sp; font_weight: bold }
            Text("You have 3 new messages.") { color: theme.colors.muted }
            Button("Open inbox") { on click { open_inbox() } }
        }
    }
}
```

- view **恰好有一个根节点**。要在分支或 slot 中不加包裹地给出多个节点，用 `Fragment` 把它们分组——它自身不产生节点。
- view 是**纯**的：它读取 input、state、computed、`env` 和 `theme`，可以调用纯函数。写入只发生在 handler 里。
- 窗口 view 的根节点在未指定尺寸时铺满窗口。

## 节点

节点由类型名、可选的括号主参数、可选的花括号节点体组成：

```vs
Spinner                                  // 无参数、无节点体
Text("Hello")                            // 只有主参数
Text("Hello") { color: theme.colors.primary }
Column { gap: 8dp; Text("A"); Text("B") }   // 节点体中有子节点
```

**主参数**是 widget 的主属性：`Text`、`Button`、`LinkLabel` 的文字，`Toggle`、`CheckBox` 的标签，`Image`、`Svg`、`Video` 的来源。它必须与类型名写在同一行。

节点体内的成员用换行或 `;` 分隔：

```vs
Button("Save") {
    width: 120dp
    styles: [Filled]
    on click { save() }
}

Button("Save") { width: 120dp; styles: [Filled]; on click { save() } }
```

### 具名节点 {#named-nodes}

`node name: Type` 给节点起一个名字，handler 和 action 可以通过它触达节点。用它在代码里聚焦、滚动或驱动动画：

```vs
export component Feed {
    view {
        Column {
            Button("Back to top") { on click { list.scroll_to({ x: 0dp, y: 0dp }, true) } }
            node list: Scroll {
                width: fill
                height: fill
                Column {
                    for i in [1, 2, 3, 4, 5, 6, 7, 8] key i { Text("Post {i}") { margin: 12dp } }
                }
            }
        }
    }
}
```

名字是组件私有的，只在 handler、action 和 task 中可见，view 本身看不到。名字还给节点一个稳定身份，即使你在它周围插入兄弟节点，热重载也会保留它的焦点、滚动位置和动画。

## 属性绑定

`name: expression` 绑定一个属性。它不是一次性赋值：表达式读取的东西一变，属性就跟着变。

```vs
Text(title) {
    font_size: if large { 22sp } else { 15sp }
    color: if urgent { theme.colors.error } else { theme.colors.foreground }
    max_lines: 2
}
```

一些便捷写法让绑定更短：

| 你写的 | 含义 |
| --- | --- |
| `align: center` | `align: Align::center`——类型是 enum 的地方都可只写 variant 名 |
| `columns: [fixed(160dp), fr(1.0)]` | `columns: [Track::fixed(160dp), Track::fr(1.0)]` |
| `border: { width: 1dp, color: c }` | `border: Border { width: 1dp, color: c }`——期望 record 的地方可省略 record 名 |
| `corner_radius: top(16dp)` | `corner_radius: CornerRadius::top(16dp)`——期望类型上的函数 |
| `width: fill` | `width: Sizing::fill {}` |
| `width: 240dp` | `width: Sizing::fixed(240dp)` |
| `padding: 16dp` | `padding: EdgeInsets::all(16dp)` |
| `background: #fff` | `background: [Fill::color(#fff)]` |
| `max_width: 640dp` | `max_width: Option::Some(640dp)` |
| `semantics.label: "Close"` | `semantics.label: Option::Some("Close")` |

成组的属性使用点路径：`semantics.label`、`transition.background`，以及父节点提供给子节点的属性，如 `grid.column_span`、`stack.align`。

同一节点体中把同一属性绑定两次会报错；widget 没有的属性同样报错（`viso schema <Widget>` 可列出全部属性）。

## 文本与插值

字符串可以在花括号里插入任意表达式：

```vs
Text("{count} items")
Text("Hello, {user.name}!")
Text("Saved {saved} time" + if saved == 1 { "" } else { "s" })
Text("Total: ${price * qty}")
```

- 数字、`Bool`、`String`、`Char`、长度、时长和角度可以直接显示。record、enum、列表和 `Option` 不行——需要自己映射成文字，例如用 `match`。
- 要显示字面的花括号，把它写两遍（两个左括号或两个右括号）。
- 没有格式说明符；数字、日期和复数的本地化用 `tr`（见 [国际化](/zh/guide/i18n)）。
- 文本属性只接受 `String`：`Text(count)` 传 `I64` 会报错，并附带一键改成 `Text("{count}")` 的修复。

## 事件 handler

`on event { .. }` 在事件触发时运行一个块。即使只有一条语句，也必须写花括号：

```vs
Button("Save") { on click { save() } }
```

在括号里写一个 pattern 来接收 payload：

```vs
Row {
    focusable: true
    semantics.role: slider
    semantics.label: "Rating"
    on click {}
    on key_down(e) {
        match e.key {
            Key::arrow_right => { if value < 5 { value += 1 } }
            Key::arrow_left => { if value > 1 { value -= 1 } }
            _ => {}
        }
    }
}
```

record pattern 可以解构：`on changed({ value }) { volume = value }`。

handler 能做的事：给 state 赋值，调用 action 和纯函数，`emit` 组件的 event，`start` 一个 task，调用 `list.scroll_to(..)` 这样的节点动作。它不能 `await`。handler 的写入在结束时一起提交。

### 标准事件

所有布局节点都接受这些事件；声明了 handler，节点才会响应：

| 事件 | Payload | 触发时机 |
| --- | --- | --- |
| `click` | `ClickEvent` | 点按或点击、焦点上按 Enter/Space、辅助技术激活 |
| `tap`、`double_tap` | `TapEvent` | 指针轻点 |
| `long_press` | `LongPressEvent` | 按住（500 ms） |
| `drag_start`、`drag_move`、`drag_end` | `DragEvent` | 指针拖动超过一个小阈值 |
| `swipe` | `SwipeEvent` | 快速拖动后松手 |
| `pinch_start`、`pinch_move`、`pinch_end` | `PinchEvent` | 双指捏合与旋转、触控板捏合 |
| `pointer_down`、`pointer_move`、`pointer_up` | `PointerEvent` | 原始指针输入 |
| `hover_enter`、`hover_leave` | `HoverEvent` | 指针悬停（触摸设备上不触发） |
| `key_down`、`key_up` | `KeyEvent` | 节点或其后代持有焦点时的按键 |
| `link` | `LinkEvent` | `Text` 中的链接被激活 |
| `open_url`、`open_files` | `OpenUrlEvent`、`OpenFilesEvent` | 应用被链接或文件打开；每个写了这个 handler 的节点都会收到 |

widget 还有自己的事件：控件的 `changed`、`TextInput` 的 `submitted`、`Tabs` 的 `selected_changed`、`Scroll` 的 `scroll_changed` 等。

事件从节点冒泡到祖先。用 payload 的方法中断或覆盖：`e.stop_propagation()`、`e.prevent_default()`。加上 `capture` 可让祖先的 handler 先于目标运行：`on capture key_down(e) { .. }`。

::: warning 规划中
`focus`、`blur`、`pointer_cancel` 与 `scroll` 的 handler 能通过类型检查，但运行时尚未投递；使用它们的 view 会报 `E3711`。
:::

::: tip 提示
在不是按钮的东西上——`Row`、`Stack`——写 `click` handler 时，需要给它角色、标签和 `focusable: true`，键盘和屏幕阅读器用户才能使用它。见 [无障碍](/zh/guide/accessibility)。
:::

## 条件视图

`if` 增加或移除节点：

```vs
Column {
    if items.is_empty() {
        Text("Nothing here yet.") { color: theme.colors.muted }
    } else if items.len() == 1 {
        Text("One item")
    } else {
        Text("{items.len()} items")
    }
}
```

条件必须是 `Bool`。没有 `else` 时，分支不成立就什么也不产生。

只想隐藏但保留占位，用 `visible: false`；想淡出，用 `opacity`。结构真的改变时才用 `if`。

### 用 `preserve` 保留分支 {#preserve}

离开一个分支通常会销毁它的节点及 state。加上 `preserve "name"` 就会把分支缓存起来，回来时原样恢复——滚动位置、已输入的文字、子组件的 state 都在：

```vs
if show_editor preserve "editor" {
    Editor { draft: draft }
} else {
    Preview { text: draft }
}
```

名字必须是字符串字面量，在组件内唯一。`preserve` 用于少数已知的分支（标签页、紧凑与宽屏布局），不用于集合——集合请用 keyed 列表。

## Keyed 列表

`for` 为每一项重复一个块。`key` 必填：它告诉 Viso 哪一行是哪一行，这样列表重排时各行能保留 state、焦点和动画。

```vs
Column {
    gap: 6dp
    for item in items key item.id {
        Row {
            gap: 10dp
            Text(item.name) { width: fill }
            Text("{item.count}")
            Button("−") { on click { bump(item.id, -1) } }
        }
    }
}
```

- key 在列表中必须唯一；出现重复会报告，并保持列表上一次的正确状态。浮点数不能作 key。
- 可以解构每一项：`for (i, step) in steps.enumerate() key step.key { .. }`。
- 字面量列表也可以：`for n in [1, 2, 3, 4, 5] key n { .. }`。
- 移动就是移动：重排从不销毁再重建行。

`for` 会挂载每一项，适合几十行的规模。对于很长或无上限的列表，把同样的 `for` 放进 `VirtualList`，它只挂载可见的行：

```vs
VirtualList {
    width: fill
    height: fill
    estimated_extent: 52dp
    for person in people key person.id {
        PersonRow { person: person }
    }
}
```

滚动与虚拟列表见 [布局](/zh/guide/layout#scrolling)。

## 视图中的 match

`match` 按 pattern 选择一个块——非常适合 enum 和加载状态：

```vs
match profile.state {
    ResourceState::idle => { Text("Nothing asked for yet.") }
    ResourceState::loading => { Spinner { label: "Loading" } }
    ResourceState::ready(p) => {
        Column {
            Text(p.name) { font_weight: bold }
            Text(p.city) { color: theme.colors.muted }
        }
    }
    ResourceState::error(why) => {
        Text(why) { color: theme.colors.error }
    }
    ResourceState::reloading(p) => { Text(p.name) { opacity: 0.5 } }
}
```

- 和所有 `match` 一样会检查穷尽性；`_` 匹配其余情况。
- arm 可以带守卫：`Some(w) if w < 520dp => { .. }`。
- pattern 中的绑定只在对应 arm 内可见。

常见用法是适配窗口：

```vs
match env.size_class {
    SizeClass::Compact => { PhoneShell {} }
    SizeClass::Medium => { TabletShell {} }
    SizeClass::Expanded => { DesktopShell {} }
}
```

## 填充 slot

使用带 [slot](/zh/guide/components#slots) 的组件时，裸子节点进入默认 slot，`name { .. }` 填充具名 slot：

```vs
PageHeader {
    title: "Shopping"
    tools {
        Button("Clear bought") { enabled: bought > 0; on click { clear() } }
    }
}
```

slot 名小写（`tools`），节点类型首字母大写（`Tools`），两者不会混淆。填充内容在你的组件中运行：它读取你的 state，它的 handler 修改你的 state。

## 经验法则

- 逻辑别写在 view 里：值在 `computed` 中计算，在 `action` 中修改。
- 结构用 `if`，外观用 `visible`/`opacity`。
- 列表项用数据中稳定的 key，不要用位置。
- 只给需要从代码触达的少数节点起名，其余保持匿名。

源码：[examples/06-list](https://github.com/visoui/viso/tree/main/examples/06-list)。

## 下一步

- [布局](/zh/guide/layout)——用 Row、Column、Grid 等排列节点
- [样式](/zh/guide/styling)——颜色、边框、阴影与可复用的样式
- [参考：视图语法](/zh/reference/dsl/views)
