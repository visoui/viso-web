# 组件

组件（component）是可复用的一块 UI：它接收 input、持有 state、向外发出 event，并在 `view` 里描述自己长什么样。本页介绍如何声明组件、传入和传出数据、用 slot 给调用方留位置，以及把应用拆到多个文件里。

## 第一个组件

```vs [src/greeting.vs]
export component Greeting {
    input name: String

    view {
        Text("Hello, {name}!")
    }
}
```

像内置 widget 一样使用它，在节点体里给出 input：

```vs
Greeting { name: "Ada" }
```

一个组件恰好有一个 `view`，view 恰好有一个根节点，其余成员都是可选的。

## 组件里能写什么

| 成员 | 含义 | 调用方可见 |
| --- | --- | --- |
| `input name: T` | 调用方传入的只读值 | 是 |
| `event name(..)` | 组件通知调用方的事件 | 是 |
| `slot`（写在 view 中） | 留给调用方放节点的位置 | 是 |
| `state name = ..` | 组件自己持有并修改的值 | 否 |
| `computed name = ..` | 由 input 和 state 派生的值 | 否 |
| `action name(..) { }` | 有名字、可复用的状态修改 | 否 |
| `fn name(..) -> T { }` | 纯函数辅助 | 否 |
| `task`、`effect`、`resource` | 异步工作与副作用，见 [异步](/zh/guide/async) | 否 |
| `view { }` | 组件画出来的内容 | — |

input、event 和 slot 构成组件的公开接口，其余都是私有实现。state 见 [状态](/zh/guide/state)，view 见 [视图](/zh/guide/views)。

## Input

没有默认值的 input 必填，有默认值的可选：

```vs
component Badge {
    input label: String
    input count: I64 = 0
    input muted: Bool = false

    view {
        Row {
            gap: 6dp
            padding: EdgeInsets::axes(inline: 10dp, block: 4dp)
            corner_radius: 10dp
            background: if muted { theme.colors.surface } else { theme.colors.primary }
            Text(label) { color: if muted { theme.colors.muted } else { theme.colors.on_primary } }
            if count > 0 {
                Text("{count}") { font_weight: FontWeight::bold; color: theme.colors.on_primary }
            }
        }
    }
}
```

```vs
Badge { label: "Inbox"; count: unread }
Badge { label: "Archive"; muted: true }
```

- input 在组件内部是**只读**的，给它赋值会报错（`E2110`）；想改值就发 event（见下文）。
- input 是**响应式**的：调用方的值变了，只有读取该 input 的绑定会更新。
- 默认值必须是纯的常量表达式，不能读取其他 input 或 state。

### 主 input

把至多一个 input 标为 `@primary`，调用方就能把它写在括号里，就像 `Text("..")`、`Button("..")` 传文字一样：

```vs
component Card {
    @primary input title: String
    input subtitle: String = ""

    view {
        Column {
            Text(title) { font_weight: FontWeight::semibold }
            Text(subtitle) { color: theme.colors.muted }
        }
    }
}
```

```vs
Card("Profile") { subtitle: "Signed in" }
```

### 不是 input 的属性

组件节点上写的属性，如果不是它的 input，就作用在组件 view 的根节点上。所以不必为了尺寸或位置专门声明 input：

```vs
Card("Profile") { width: 320dp; margin: 8dp }
```

## Event

event 是组件向调用方报告事情的方式。用具名参数声明，用 `emit` 发出：

```vs
component Rating {
    input value: I64
    event changed(value: I64)

    view {
        Row {
            gap: 4dp
            for n in [1, 2, 3, 4, 5] key n {
                Button(if n <= value { "★" } else { "☆" }) {
                    semantics.label: "{n} stars"
                    on click { emit changed(n) }
                }
            }
        }
    }
}
```

调用方用 `on` 处理，和内置事件一样。payload 是以 event 参数为字段的 record，可以整个接收，也可以解构：

```vs
Rating { value: stars; on changed(e) { stars = e.value } }
Rating { value: stars; on changed({ value }) { stars = value } }
```

无参数的 event 声明为 `event pressed()`，处理时不写括号：`on pressed { .. }`。没人处理的 event 什么也不做。

### 双向 input {#two-way-inputs}

组件既要显示一个值、又要让用户改它时，用 `@bindable` 把 input 和它的变更事件配成一对：

```vs [src/settings.vs]
component SwitchRow {
    input title: String
    @bindable(changed)
    input checked: Bool
    event changed(value: Bool)

    view {
        Row {
            width: fill
            gap: 12dp
            align: Align::center
            Text(title) { width: fill }
            Toggle {
                semantics.label: title
                checked: checked
                on changed({ value }) { emit changed(value) }
            }
        }
    }
}
```

现在调用方可以用 `bind` 把它绑到一个 state 上——和内置 `Toggle` 完全一样：

```vs
SwitchRow { title: "Alerts"; bind checked <=> alerts }
```

也可以保持单向受控，自己处理事件：

```vs
SwitchRow {
    title: "Previews"
    checked: preview
    on changed({ value }) { emit preview_changed(value) }
}
```

`@bindable` 指名的 event，第一个参数的类型必须与该 input 相同。

## Slot {#slots}

slot 是组件 view 里的一个"洞"，由调用方用自己的节点填上。

### 默认 slot

在要放调用方子节点的地方写 `slot`，调用方节点体里的裸节点就放到这里：

```vs
export component Card {
    input padded: Bool = true

    view {
        Column {
            width: fill
            gap: 8dp
            padding: if padded { 16dp } else { 0dp }
            corner_radius: 14dp
            background: theme.colors.surface
            border: Border { width: 1dp, color: theme.colors.outline }
            slot
        }
    }
}
```

```vs
Card {
    Text("Ingredients") { font_weight: FontWeight::semibold }
    Text("2 eggs, 200 g flour")
}
```

### 具名 slot

给 slot 起名字，就能提供多个位置。调用方用 `name { .. }` 填充；不在具名填充里的内容仍进默认 slot：

```vs
export component Section {
    input title: String

    view {
        Column {
            width: fill
            gap: 10dp
            Row {
                width: fill
                align: Align::center
                Text(title) { width: fill; font_size: 17sp; font_weight: FontWeight::semibold }
                slot actions
            }
            slot
        }
    }
}
```

```vs
Section {
    title: "Steps"
    actions {
        Button("Add step") { on click { add_step() } }
    }
    for step in steps key step.key {
        Text(step.text)
    }
}
```

### 默认内容

slot 可以自带内容：调用方没填时显示它，填了就整体替换：

```vs
component Dialog {
    input message: String
    event closed()

    view {
        Column {
            gap: 12dp
            Text(message)
            slot buttons {
                Button("OK") { on click { emit closed() } }
            }
        }
    }
}
```

slot 的填充内容属于**调用方**：它读取调用方的 state，handler 在调用方中运行。默认内容属于声明它的组件。slot 可以放在 `if` 或 `match` 分支里，但不能放在 `for` 里（`E3502`）。

## 把应用拆成多个文件

`src/` 下的每个 `.vs` 文件都是一个模块，模块名来自路径：

| 文件 | 模块 |
| --- | --- |
| `src/kit.vs` | `kit` |
| `src/pages/settings.vs` | `pages::settings` |
| `src/ui/mod.vs` | `ui` |

用 `export` 标出允许其他文件使用的声明，再用 `import` 按名字导入：

```vs [src/kit.vs]
export const ACCENT: Color = #fb7299

export component Card {
    view {
        Column { padding: 16dp; corner_radius: 12dp; background: theme.colors.surface; slot }
    }
}

export style Filled for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
}
```

```vs [src/pages/settings.vs]
import kit::{Card, Filled, ACCENT}

export component SettingsPage {
    view {
        Card {
            Text("Settings") { color: ACCENT }
            Button("Save") { styles: [Filled] }
        }
    }
}
```

- import 路径总是从 `src/` 算起，与当前文件在哪无关。
- 没有通配符导入，每一项都要写名字。导入时可以用 `as` 改名：`import kit::Card as Panel`，或在花括号里 `import kit::{Card as Panel}`。
- 导入一个存在但未 export 的名字会报错，并附带补上 `export` 的修复建议。
- 组件、record、enum、函数、常量、style 和 theme 都可以 export。

### 文件挂载哪个组件

Rust 用 `viso::view!` 挂载一个文件的 view。它挂载该文件唯一 export 的组件（没有 export 时取文件里唯一的组件）：

```rust [src/app.rs]
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("app.vs")(cx);
}
```

根组件的 input 由 Rust 以具名参数传入，`cargo check` 时就会检查：

```rust
viso::view!("message.vs", id: *id)
```

更多见 [与 Rust 集成](/zh/guide/rust-integration)。

## 组合组件

大的 view 由小组件拼起来。下面是一个用共享 kit 搭的页面：

```vs [src/pages/recipe.vs]
import kit::{Card, Section}

component Fact {
    input label: String
    input value: String

    view {
        Row {
            width: fill
            Text(label) { width: fill; color: theme.colors.muted }
            Text(value) { font_weight: FontWeight::semibold }
        }
    }
}

export component RecipePage {
    state serves = 2

    view {
        Column {
            padding: 16dp
            gap: 16dp
            Card {
                Fact { label: "Serves"; value: "{serves}" }
                Fact { label: "Time"; value: "30 min" }
            }
            Section {
                title: "Ingredients"
                actions {
                    Button("More") { on click { serves += 1 } }
                }
                Text("{serves * 100} g flour")
            }
        }
    }
}
```

没有 state 的组件就是模板，不需要另一个概念。有 state 的组件，每个**实例**各有一份：两个 `Counter {}` 各自计数，keyed `for` 的每一行也各自保留自己的 state。

::: tip 原理
组件实例在编译期内联进挂载它的 view。实例本身不在树里多出节点——`Card` 就是它 view 描述的那个 `Column`——它的 state 作为外层 view 的隐藏 state，按实例位置区分。所以拆组件不需要付出运行时代价。
:::

组件不能直接或间接地挂载自己（`E3711`）。

## 下一步

- [状态](/zh/guide/state)——`state`、`computed` 与绑定
- [视图](/zh/guide/views)——`view { }` 里能写的一切
- [样式](/zh/guide/styling)——用 `style` 共享外观
