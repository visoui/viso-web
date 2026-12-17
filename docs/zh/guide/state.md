# 状态

state 是组件持有、并随时间变化的数据。用 `state` 声明，用 `computed` 派生，在 handler 和 action 里修改，并可与控件双向绑定。state 变化时，Viso 只更新屏幕上真正读取它的部分。

## 动手试试：计数器

```vs [src/counter.vs]
export component Counter {
    state count = 0

    view {
        Row {
            gap: 12dp
            align: center
            Button("−") { on click { count -= 1 } }
            Text("{count}") { font_size: 24sp }
            Button("+") { on click { count += 1 } }
        }
    }
}
```

这里发生了三件事：`state count = 0` 声明了一个存放 `I64` 的单元，`Text` 通过字符串插值绑定到它，handler 给它赋值。点 `+`，文字随之改变——其他东西都不会重建。

## 声明 state

```vs
state count = 0                        // I64，推断得出
state name = ""                        // String
state volume: F32 = 0.8                // 显式类型
state picked: Option<I64> = None
state tags: List<String> = []
state form: Signup = Signup {}         // 全部字段有默认值的 record
```

初值能确定类型时可以省略类型；空列表、`None` 以及非 `I64`/`F64` 的数字需要写明。

### 初始化顺序

state 按书写顺序初始化。初值可以读取组件的 input、常量、纯函数，以及写在它**上面**的 state：

```vs
input start: I64 = 0

state min_count = start
state count = min_count      // 可以：min_count 在上面
```

不能读取写在下面的 state、`computed`、resource，也不能读取当前时间这类不纯的东西。如果某个值依赖其他值、又不想受书写顺序约束，它就该是 `computed`。

### state 中的 record 与 enum

更复杂的状态用同一文件里（或导入的）record 和 enum 建模：

```vs
record Signup {
    name: String = ""
    email: String = ""
    terms: Bool = false
}

@derive(Eq)
enum Phase {
    editing
    sending
    failed(String)
    done
}

export component SignUpForm {
    state form: Signup = Signup {}
    state phase: Phase = editing
    // ...
}
```

`@derive(Eq)` 让值可以用 `==` 比较，例如 `phase == sending`。

## 修改 state

state 在 **handler**（`on click { .. }`）和 **action** 里修改。可以赋值、用复合运算符，也可以调用原地修改的列表和字符串方法：

```vs
on click { count += 1 }
on click { name = "" ; picked = Some(3) }
on click { tags.push("new") }
on click { tags.retain(|t| t != "old") }
on click { form = Signup {} }
```

要改 record 的某个字段，用 `..` 从旧值构造新值：

```vs
on click { form = Signup { terms: true, ..form } }
```

### Action

action 是有名字的状态修改，可在多处调用。它接收带类型的参数，可以像函数一样使用 `let`、`if`、`for` 和 `return`：

```vs
record Item {
    id: I64
    name: String
    price: I64 = 0
    count: I64 = 1
}

export component Basket {
    state items: List<Item> = []
    state next_id = 1

    action add(name: String) {
        items.push({ id: next_id, name: name })
        next_id += 1
    }

    action remove(id: I64) {
        items.retain(|item| item.id != id)
    }

    view {
        Column {
            Button("Add coffee") { on click { add("Coffee") } }
            for item in items key item.id {
                Row {
                    gap: 8dp
                    Text(item.name) { width: fill }
                    Button("Remove") { on click { remove(item.id) } }
                }
            }
        }
    }
}
```

每个 handler 作为一个**事务**运行：它的所有写入在结束时一起提交，屏幕只更新一次——不会出现改到一半的状态。handler 出错时，它的写入一个都不保留。

::: info 说明
view 本身是纯的：在 `view { }` 中、handler 之外，不能给 state 赋值，也不能写 `let` 或 `emit`。handler 里也不能 `await`——改为启动一个 task，见 [异步](/zh/guide/async)。
:::

## Computed

`computed` 是由 input、state 和其他 computed 派生出的值。只有它读取的东西变了才重新求值，否则使用缓存：

```vs
export component Cart {
    state items: List<Item> = [
        Item { id: 1, name: "Coffee beans", price: 14 },
        Item { id: 2, name: "Oat milk", price: 3, count: 2 },
    ]
    state coupon = ""

    computed subtotal: I64 = total(items)
    computed discount: I64 = if coupon.trim().to_uppercase() == "VISO10" { subtotal / 10 } else { 0 }
    computed due: I64 = subtotal - discount
    computed label = "{items.len()} items"

    view {
        Column {
            gap: 8dp
            Text(label)
            Text("Due: ${due}") { font_weight: bold }
            TextInput { placeholder: "Coupon"; bind value <=> coupon }
        }
    }
}

fn total(items: List<Item>) -> I64 {
    let mut sum = 0
    for item in items { sum += item.price * item.count }
    sum
}
```

- computed 必须是纯的——不写入、不做 I/O。
- 与 state 不同，computed 之间可以任意顺序互相引用；编译器会排序，出现环时报告完整的环路。
- computed 可以读取 `env` 和 `theme`，因此派生出的布局判断适合写在这里：`computed wide: Bool = env.size_class == SizeClass::Expanded`。

::: tip state 还是 computed？
能从其他值算出来的，就写成 `computed`。在 `state` 里存一份副本，意味着要手动保持两个值同步。
:::

## 双向绑定

文本框、开关这类控件既显示一个值、又会改变它。`bind` 把这样的属性与一个 state 双向连接：

```vs
export component Profile {
    state name = ""
    state newsletter = false
    state volume: F32 = 0.5

    view {
        Column {
            gap: 12dp
            TextInput { placeholder: "Your name"; bind value <=> name }
            Toggle("Newsletter") { bind checked <=> newsletter }
            Slider { min: 0.0; max: 1.0; bind value <=> volume }
            Text("Hello, {name}!")
        }
    }
}
```

也可以绑定到 state 的某个字段或元素：

```vs
TextInput { bind value <=> form.email }
SegmentedControl { bind selected <=> form.plan; Text("Free"); Text("Pro") }
```

规则：

- 左侧必须是 widget 的双向属性；右侧必须是一个 `state`（或它的字段/元素）——不能是 input、computed 或常量（`E3107`）。
- 两侧类型必须相同。类型不同时用 `using` 加转换器（见下文）。
- 同一属性要么用 `:` 单向绑定，要么用 `bind` 双向绑定，不能同时。
- Handler 把 state 写回编辑前的值时（例如在 `on submitted` 里清空粘贴进来的验证码，或在 `on changed` 里拒绝某次编辑），widget 会重新显示这个值。

常用的双向属性：

| Widget | 属性 | 类型 |
| --- | --- | --- |
| `TextInput`、`SearchField`、`ComboBox`、`CodeField` | `value` | `String` |
| `Toggle`、`CheckBox` | `checked` | `Bool` |
| `Slider`、`Knob` | `value` | `F32` |
| `NumberField`、`Stepper` | `value` | `F64` |
| `Tabs`、`RadioGroup`、`SegmentedControl` | `selected` | `U32` |
| `Disclosure` | `expanded` | `Bool` |
| `Modal`、`Sheet` | `open` | `Bool` |
| `ColorPicker` | `value` | `Color` |

自己的组件用 `@bindable` 获得双向 input——见 [组件](/zh/guide/components#two-way-inputs)。任一 widget 的完整列表可以用 `viso schema <Widget>` 查看。

### 转换器

转换器在 state 的类型与属性的类型之间转换。`to_model` 返回 `None` 时拒绝这次修改，state 保持不变：

```vs
record Tenths {}

impl TwoWayConverter<I64, F32> for Tenths {
    fn to_view(model: I64) -> F32 { (model as F32) / 10.0 }
    fn to_model(view: F32) -> Option<I64> {
        if view > 8.0 { return None }
        Some((view * 10.0) as I64)
    }
}

export component Dial {
    state level = 0

    view {
        Slider { min: 0.0; max: 10.0; step: 1.0; bind value <=> level using Tenths }
    }
}
```

经转换器绑定的 `TextInput` 在正在输入的文本读作 state 的值时保留它：在显示 `I64` 的输入框里键入 `007`，写入 `7`，屏幕上仍是 `007`，不会在光标下被改写成 `7`。别处写入的、显示不同的值才替换这段文本。

## 共享 state {#sharing-state}

每个组件实例都拥有自己的 state。屏幕上两个地方要显示同一个值时，怎么共享取决于它们是不是在同一个视图里。

**同一个视图里**，把 state 放在包含两者的组件里，通过 input 往下传，修改通过 event 往上报。state 一变，所有读取它的绑定都会重新求值，不管在哪个子组件里：

```vs
component AddButton {
    event added()
    view {
        Button("Add to cart") { on click { emit added() } }
    }
}

component CartBadge {
    input count: I64
    view {
        Text("{count} in the cart")
    }
}

export component Shop {
    state count = 0

    view {
        Column {
            gap: 12dp
            CartBadge { count: count }
            AddButton { on added { count += 1 } }
        }
    }
}
```

如果子组件既显示又修改这个值，用 `@bindable` 后父组件可以直接写 `bind value <=> count`（见[组件](/zh/guide/components#two-way-inputs)）。

**跨视图**时，给 state 标上 `@shared("key")`。窗口里所有以同一个 key 声明 state 的视图共用一个值：[`RouterView`](/zh/guide/navigation#用-routerview-做类型化路由) 显示的各个页面、包着它们的外壳，以及任何其他 `view!` 根。

```vs [src/settings.vs]
component Settings {
    @shared("mail.signature")
    state signature = "Sent from Viso"

    view {
        Button("Sign as Ann") { on click { signature = "Ann" } }
    }
}
```

```vs [src/message.vs]
component Message {
    input id: I64
    @shared("mail.signature")
    state signature = "Sent from Viso"

    view {
        Column {
            Text("Message #{id}")
            Text(signature)
        }
    }
}
```

- 第一个挂载的视图用自己的初始值给 key 赋值。之后挂载的视图采用 key 当前的值，所以签名改过之后再推入的消息页显示 `Ann`。
- 任何一个视图里的写入都会立即到达其他视图，它们的绑定、computed 和 effect 像对待自己的 state 一样更新。
- 窗口打开期间 key 一直保留它的值，即使暂时没有共享它的视图挂载着。每个窗口各有一份。
- 一个 key 在整个 package 里只有一种类型，一个组件在一个 key 下只共享一个 state，而且只有视图自身的组件能共享：放在另一个组件视图里的组件改用 input 接收这个值。违反这些规则报 `E3714`。
- `@persist` 和 `@shared` 可以一起用：持久化读回的值就是第一个视图给 key 的值。

## 保留 state

- state 的寿命与组件实例相同。位于 `if` 分支里的组件，分支消失时 state 也随之丢失——除非分支标了 `preserve`（见 [视图](/zh/guide/views#preserve)）。
- keyed `for` 的行移动时保留各自的 state；被移除的行丢弃其 state。
- 开发时，[热重载](/zh/guide/hot-reload) 按名字在编辑之间保留 state。
- `@persist("key")` 让 state 跨越应用的多次启动——见 [持久化](/zh/guide/persistence)：

```vs
export component Tally {
    @persist("tally.count")
    state count = 0

    view {
        Button("Count: {count}") { on click { count += 1 } }
    }
}
```

## 响应变化

需要在 state 变化之后*做*点什么——记日志、保存、启动工作——就用 `effect`。它在一次变化提交之后运行，绝不在变化当中运行：

```vs
effect note_count when (count) run EffectRun::change {
    transaction {
        runs = untracked(runs) + 1
    }
}
```

effect、task 与 resource 详见 [异步](/zh/guide/async)。

::: tip 更新是如何精确定位的
Viso 在编译时从源码建立依赖图：每个绑定都知道自己读取了哪些 state、input 和 computed。事务提交时，只有读取了变化值的绑定重新求值，而且每个绑定只标记其属性影响到的部分——改颜色只重绘一个节点，改宽度只重新布局其子树，`if` 条件变了只切换一个分支。没有虚拟 DOM，也不会整棵 view 重建。用 `viso dump reactive-ir <Component>` 可以看到这张图。
:::

源码：[examples/03-state](https://github.com/visoui/viso/tree/main/examples/03-state)、[examples/07-text-input](https://github.com/visoui/viso/tree/main/examples/07-text-input)。

## 下一步

- [视图](/zh/guide/views)——条件、列表与 handler
- [持久化](/zh/guide/persistence)——`@persist`
- [异步](/zh/guide/async)——task、effect 与 resource
