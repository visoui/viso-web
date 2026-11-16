# 做一个待办清单

本教程用 `.vs` 做一个小小的待办应用：输入任务、按回车添加、完成后打勾、删除，下次打开应用时清单还在。一路上你会用到几乎每个 Viso 应用都会用到的东西：state 中的 record 与列表、文本输入、带 key 的列表、通过 event 通信的组件、翻译和持久化。

::: info 准备
需要 Viso CLI 和一份框架源码（见[开始之前](/zh/tutorials/#开始之前)）。大约 30 分钟。
:::

## 0. 创建项目

用默认模板创建应用并运行：

```bash
viso new todos --framework path/to/viso
cd todos
viso run
```

会打开一个点击计数器窗口。接下来你会一步步替换 `src/app.vs`，也就是应用的视图。`src/main.rs` 和 `src/app.rs` 保持不动：它们负责加载内置字体并挂载 `app.vs`。模板里还有一个针对计数器的 UI 测试，计数器马上就要被替换掉了，先把它删掉（第 6 步会写新的测试）：

```bash
rm tests/ui/clicks.tape
```

开发时让 `viso run` 一直开着。每次保存 `.vs` 文件，运行中的应用都会原地更新并保留状态。如果改动编译不过，应用会保持上一个正确的版本，并在窗口上显示错误。

## 1. 把列表放进 state

待办项是一个 `record`：带具名字段的值。`done` 有默认值，所以写 `Todo` 时可以省略它。组件的 `state` 保存一个 `List<Todo>`，视图为每一项显示一个 `Text`。

把 `src/app.vs` 替换为：

```vs [src/app.vs]
// A todo list: a list of records in a state, shown one row per item.

record Todo {
    id: I64
    title: String
    done: Bool = false
}

fn starter() -> List<Todo> {
    [
        Todo { id: 1, title: "Read the Viso guide" },
        Todo { id: 2, title: "Build a todo app" },
        Todo { id: 3, title: "Ship it", done: true },
    ]
}

export component App {
    state todos: List<Todo> = starter()

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            for todo in todos key todo.id {
                Text(todo.title)
            }
        }
    }
}
```

有三点值得注意：

- `for todo in todos key todo.id { … }` 为每一项重复其内容。`key` 告诉 Viso 哪一行对应哪一项，列表变化时行会被保留、移动或删除，而不是整体重建。请使用唯一且稳定的值（比如 id），不要用下标。
- `export component App` 就是 `view!("app.vs")` 挂载的组件：文件中导出的那个组件。
- 尺寸带单位：长度用 `dp`，字号用 `sp`。

## 2. 添加待办

现在列表从空开始，通过文本框添加。`draft` 保存正在输入的内容；`bind value <=> draft` 让输入框和 state 双向同步。`can_add` 是一个 `computed`：只有 `draft` 变化时才重新计算，“Add”按钮读取它。

```vs [src/app.vs]
// A todo list: type a title, press Enter or Add, and it joins the list.

record Todo {
    id: I64
    title: String
    done: Bool = false
}

export component App {
    state todos: List<Todo> = []
    state draft = ""
    state next_id = 1

    computed can_add: Bool = draft.trim() != ""

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                Text(todo.title)
            }
        }
    }
}
```

`action add()` 负责具体工作：追加一个新的 `Todo`、递增 id 计数、清空输入框，并把键盘焦点放回输入框。`node field: TextInput` 给节点起了名字，所以 action 可以调用 `field.focus()`。在输入框里按回车会触发 `submitted`，调用同一个 action。

::: tip 提示：为什么要 `semantics.label`？
占位文字一输入就消失了，读屏软件需要一个稳定的名字来称呼这个输入框。Viso 在编译时就会检查无障碍问题，见[无障碍](/zh/guide/accessibility)。
:::

## 3. 打勾完成

每一行加一个 `CheckBox`。`checked` 显示该项的 `done`，`on changed({ value })` 报告新值：处理函数解构了事件的 `value` 字段。

```vs [src/app.vs]
// A todo list: add items, and tick them off when they are done.

record Todo {
    id: I64
    title: String
    done: Bool = false
}

export component App {
    state todos: List<Todo> = []
    state draft = ""
    state next_id = 1

    computed can_add: Bool = draft.trim() != ""

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    // Lists are values: build the new list and assign it.
    action set_done(id: I64, done: Bool) {
        let mut out: List<Todo> = []
        for todo in todos {
            if todo.id == id { out.push(Todo { done: done, ..todo }) } else { out.push(todo) }
        }
        todos = out
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                Row {
                    width: fill
                    gap: 10dp
                    align: Align::center
                    CheckBox {
                        checked: todo.done
                        semantics.label: todo.title
                        on changed({ value }) { set_done(todo.id, value) }
                    }
                    Text(todo.title) {
                        width: fill
                        color: if todo.done { theme.colors.muted } else { theme.colors.on_surface }
                    }
                }
            }
        }
    }
}
```

state 中的列表是值。要修改其中一项，`set_done` 会构建一个新列表再赋值回去。`Todo { done: done, ..todo }` 复制 `todo` 并替换一个字段。给 `todos` 赋值后，只有内容变化的那些行会更新，由 key 决定是哪些行。

## 4. 组件、事件与删除

这一行越来越大了，把它抽成独立组件。`TodoRow` 通过 `input` 接收待办项，并声明两个 `event`。它自己不持有 state：用 `emit` 报告用户做了什么，由持有数据的列表决定怎么处理。所有可复用组件都应该这样写。

`remove` 使用 `retain`，只保留闭包接受的项。底部栏显示剩余数量，并可以清除已完成的项。

底部文字里带数字，而“1 项”“2 项”的说法因语言而异，所以它用 `tr` 从翻译目录中取。把 `i18n/en.toml` 替换为：

```toml [i18n/en.toml]
[todos]
left = "{count, plural, =0 {All done} one {# item left} other {# items left}}"
remove = "Remove {title}"
```

然后替换 `src/app.vs`：

```vs [src/app.vs]
// A todo list: add items, tick them off, remove them.

import viso::i18n::tr

record Todo {
    id: I64
    title: String
    done: Bool = false
}

fn left(todos: List<Todo>) -> I64 {
    let mut n = 0
    for todo in todos {
        if !todo.done { n += 1 }
    }
    n
}

// One row: a check box, the title and a remove button. The row owns no
// state; it reports what the user did and the list decides.
component TodoRow {
    input todo: Todo
    event toggled(id: I64, done: Bool)
    event removed(id: I64)

    view {
        Row {
            width: fill
            gap: 10dp
            align: Align::center
            CheckBox {
                checked: todo.done
                semantics.label: todo.title
                on changed({ value }) { emit toggled(todo.id, value) }
            }
            Text(todo.title) {
                width: fill
                color: if todo.done { theme.colors.muted } else { theme.colors.on_surface }
            }
            Button("Remove") {
                semantics.label: tr("todos.remove", title: todo.title)
                on click { emit removed(todo.id) }
            }
        }
    }
}

export component App {
    state todos: List<Todo> = []
    state draft = ""
    state next_id = 1

    computed can_add: Bool = draft.trim() != ""
    computed remaining: I64 = left(todos)

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    action set_done(id: I64, done: Bool) {
        let mut out: List<Todo> = []
        for todo in todos {
            if todo.id == id { out.push(Todo { done: done, ..todo }) } else { out.push(todo) }
        }
        todos = out
    }

    action remove(id: I64) {
        todos.retain(|todo| todo.id != id)
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                TodoRow {
                    todo: todo
                    on toggled({ id, done }) { set_done(id, done) }
                    on removed({ id }) { remove(id) }
                }
            }
            if !todos.is_empty() {
                Row {
                    width: fill
                    gap: 8dp
                    align: Align::center
                    Text(tr("todos.left", count: remaining)) { width: fill; color: theme.colors.muted }
                    Button("Clear done") {
                        enabled: remaining < todos.len()
                        on click { todos.retain(|todo| !todo.done) }
                    }
                }
            }
        }
    }
}
```

`tr` 的 key 在应用编译时就会检查：key 拼错或缺少 `count` 参数都会报错，而不是显示空白。之后要翻译应用，只需添加 `i18n/de.toml`、`i18n/zh.toml` 等文件，见[国际化](/zh/guide/i18n)。

::: info 说明：为什么不写 `"Remove " + todo.title`？
不同语言的语序不同，所以当标签用 `+` 拼接字符串、或把字面文字和 `{插值}` 混在一起时，Viso 会给出警告。应该把值作为参数传给消息：`tr("todos.remove", title: todo.title)`。
:::

## 5. 保存清单

关掉应用，待办就没了。要保留它们，给 state 加上 `@persist("key")`。持久化的 state 会在视图挂载前读回，所以第一帧就显示保存的清单；每次提交的变化都会被存储。`draft` 仍然是普通 state：输入到一半的任务不需要保留。

持久化是包需要申请的一项 capability。把它加到 `Viso.toml`：

```toml [Viso.toml]
[package]
name = "todos"
language = "1.0"
capabilities = ["storage.persist"]

[i18n]
source = "en"
```

然后标记这两个 state。只有 `App` 的开头部分变化：

```vs
export component App {
    @persist("todos.items")
    state todos: List<Todo> = []
    @persist("todos.next_id")
    state next_id = 1
    state draft = ""
```

::: details 完整文件

```vs [src/app.vs]
// A todo list that outlives the app: the list and the next id are
// stored as they change and read back at the next launch.

import viso::i18n::tr

record Todo {
    id: I64
    title: String
    done: Bool = false
}

fn left(todos: List<Todo>) -> I64 {
    let mut n = 0
    for todo in todos {
        if !todo.done { n += 1 }
    }
    n
}

// One row: a check box, the title and a remove button. The row owns no
// state; it reports what the user did and the list decides.
component TodoRow {
    input todo: Todo
    event toggled(id: I64, done: Bool)
    event removed(id: I64)

    view {
        Row {
            width: fill
            gap: 10dp
            align: Align::center
            CheckBox {
                checked: todo.done
                semantics.label: todo.title
                on changed({ value }) { emit toggled(todo.id, value) }
            }
            Text(todo.title) {
                width: fill
                color: if todo.done { theme.colors.muted } else { theme.colors.on_surface }
            }
            Button("Remove") {
                semantics.label: tr("todos.remove", title: todo.title)
                on click { emit removed(todo.id) }
            }
        }
    }
}

export component App {
    @persist("todos.items")
    state todos: List<Todo> = []
    @persist("todos.next_id")
    state next_id = 1
    state draft = ""

    computed can_add: Bool = draft.trim() != ""
    computed remaining: I64 = left(todos)

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    action set_done(id: I64, done: Bool) {
        let mut out: List<Todo> = []
        for todo in todos {
            if todo.id == id { out.push(Todo { done: done, ..todo }) } else { out.push(todo) }
        }
        todos = out
    }

    action remove(id: I64) {
        todos.retain(|todo| todo.id != id)
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                TodoRow {
                    todo: todo
                    on toggled({ id, done }) { set_done(id, done) }
                    on removed({ id }) { remove(id) }
                }
            }
            if !todos.is_empty() {
                Row {
                    width: fill
                    gap: 8dp
                    align: Align::center
                    Text(tr("todos.left", count: remaining)) { width: fill; color: theme.colors.muted }
                    Button("Clear done") {
                        enabled: remaining < todos.len()
                        on click { todos.retain(|todo| !todo.done) }
                    }
                }
            }
        }
    }
}
```

:::

运行应用，添加几项，退出后再运行：清单回来了。桌面和移动端的数据存放在应用的数据目录，Web 上存放在 `localStorage`。如果没有声明 capability，`viso check` 会在每个 `@persist` 处报错。见[持久化](/zh/guide/persistence)。

## 6. 测试

UI 测试像用户一样操作应用，并通过无障碍树检查界面内容。创建 `tests/ui/todos.tape`：

```text [tests/ui/todos.tape]
# Adding, ticking off and removing a todo.
click "New todo"
type "Buy milk"
key Enter
expect "Buy milk"
expect "1 item left"
click checkbox "Buy milk"
expect checkbox "Buy milk" checked
expect "All done"
click button "Remove Buy milk"
expect no "Buy milk"
```

运行：

```bash
viso test ui
```

每个场景都在独立进程中以 headless 方式、使用软件渲染运行，所以在任何机器和 CI 上结果都一致。快照和更多步骤见[测试](/zh/guide/testing)。

## 回顾

| 概念 | 位置 |
|---|---|
| `record`、字段默认值、`{ ..todo }` 更新 | `Todo`、`set_done` |
| `state`、`computed`、`action` | `App` |
| `for … key` | 行列表 |
| `bind value <=> …`、`on submitted`、节点引用 | 输入框 |
| `input`、`event`、`emit` | `TodoRow` |
| 带参数和复数的 `tr` | 底部栏、删除按钮的标签 |
| `@persist` 与 `storage.persist` capability | 第 5 步 |
| UI tape | 第 6 步 |

<VisoDemo id="larder" />

## 下一步

- 让清单适配手机：[布局](/zh/guide/layout)与[样式](/zh/guide/styling)。
- 用 `task` 和 `resource` 从服务器加载待办：[异步](/zh/guide/async)。
- 在 *Larder* 示例的购物清单里看看同样的模式在完整应用中的样子。

