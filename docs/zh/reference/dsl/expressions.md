# 语句与表达式

本页定义语言的行为部分：块、语句、运算符及其优先级、调用、`if` 与 `match`、闭包、pattern、`let` 作用域以及错误传播。它适用于 `fn`、`action`、`task`、effect 和事件处理器的函数体，以及 view 中的每个表达式。

## 块与尾表达式

```text
block    = "{", [ statement, { item_end, statement } ], [ ";" ], "}" ;
item_end = ";" | NEWLINE ;
```

```vs
fn square(x: I64) -> I64 {
    x * x
}

fn classify(value: I64) -> String {
    return match value {
        0 => "zero"
        _ => "other"
    }
}
```

- 块的最后一个条目如果是表达式，它就是块的值（*尾表达式*），后面写不写 `;` 都一样。
- 期望类型为 `Unit` 时（action、处理器、没写返回类型的 `fn`），尾表达式的值被丢弃。
- 条目开头未加括号的 `if` 或 `match` 总是语句。它作为最后一个条目时仍然提供块的值；但 `if a { 1 } else { 2 } - 1` 是两个条目，`match x { … }.f()` 报 `E1403`。要用它们组成更大的表达式，请加括号或用 `return`。
- view 块、节点主体、style、theme 和 resource 主体都不是普通块，没有尾表达式。

## 语句

```text
statement = { attribute }, ( let_statement | assignment | expression
          | "return", [ expression ] | "break", [ expression ] | "continue"
          | emit_statement | start_statement | "transaction", block
          | if_statement | match_expression
          | "while", head_expression, block
          | "for", pattern, "in", head_expression, block
          | "loop", block ) ;

let_statement = "let", [ "mut" ], pattern, [ ":", type ], "=", expression ;
assignment    = assignable_path, ( "=" | "+=" | "-=" | "*=" | "/=" | "%="
              | "&=" | "|=" | "^=" | "<<=" | ">>=" ), expression ;
if_statement  = "if", head_expression, block, [ "else", ( if_statement | block ) ] ;
```

```vs
action bump(name: String, by: I64) {
    let mut out: List<Item> = []
    for item in items {
        if item.name == name {
            let next = if item.count + by < 0 { 0 } else { item.count + by }
            out.push(Item { name: item.name, price: item.price, count: next })
        } else {
            out.push(item)
        }
    }
    items = out
}
```

- 赋值是语句，不是表达式：不存在 `a = b = c`。
- 赋值目标的根必须是 `state` 或 `let mut` / `mut` 局部变量，可以经由 `.field` 和 `[index]` 访问。其他目标（input、computed、常量、参数、不可变局部变量、`env`、调用结果）报 `E2110`。
- 只有 action、处理器、effect 的 `transaction` 块和 task 的完成处理器能写 `state`：在其他函数体中报 `E2501`，在 view 和 computed 中报 `E2502`。
- `return` 只能出现在可调用项和闭包中；`break`、`continue` 只能在循环中，不能跨越闭包；带值的 `break` 只能用在 `loop` 中（以上均报 `E2803`）。
- 行为代码里的 `for` 没有 `key`，只有 view 里的 `for` 有。
- `let`、`for` 和闭包参数的 pattern 必须不可反驳（`E2303`）。

### `emit`

```text
emit_statement = "emit", identifier, "(", [ argument, { ",", argument } ], ")" ;
```

```vs
emit changed(count)
emit submitted(text: draft, source: SubmitSource::keyboard)
```

在 action 或处理器中发出所在 component 自己声明的事件。参数可以按位置或按名字给出；事件未知、参数名未知或重复、缺少参数都报 `E3202`。

### `start`

```text
start_statement = "start", call, [ "as", identifier ], [ "{", { start_handler }, "}" ] ;
start_handler   = "policy", "=", "[", expression, "]"
                | "success", "(", pattern, ")", block
                | "error", "(", pattern, ")", block
                | "cancelled", block ;
```

```vs
action look(q: String) {
    searches += 1
    start search(q.trim().to_lowercase()) as searching {
        policy = [TaskPolicy::keep_latest]
        success (list) { found = list }
        cancelled { superseded += 1 }
    }
}
```

- `start` 只接受 task 调用；对普通函数或 action 调用报 `E4401`。它不等待，action 会继续执行。
- 每个启动的 task 都归属于当前 component 实例，实例卸载时自动取消。
- `success`、`error`、`cancelled` 是在 UI 线程上运行的处理器，各自在新事务中执行，所以可以写 state、启动更多 task。每种至多出现一次。
- `as name` 创建一个 task slot。具名 slot 恰好接受一个策略（否则报 `E4302`）：

| 策略 | 已有一个在运行时，新的 `start`… |
| --- | --- |
| `TaskPolicy::keep_latest` | 取消正在运行的那个 |
| `TaskPolicy::drop_new` | 被忽略 |
| `TaskPolicy::queue` | 排队等候 |
| `TaskPolicy::parallel(n)` | 并行运行，最多同时 `n` 个 |

### `transaction`

```vs
effect load when (prefs) {
    transaction {
        compact = prefs.compact_lists
        sounds = prefs.sounds
    }
}
```

`transaction { … }` 把若干 state 写入合并为一次提交。effect 写 state 必须用它；在 action 和处理器中，它只是加入当前事务。普通 `fn` 中不允许使用。

## 运算符与优先级

越靠上的行绑定越紧。

| 级别 | 运算符 | 结合性 | 含义 |
| ---: | --- | --- | --- |
| 1 | `()` `[]` `.` `?.` `?` | 左 | 调用、下标、成员、可选成员、try |
| 2 | `!` `~` `+` `-` `await` | 右 | 前缀一元运算 |
| 3 | `as` | 左 | 显式转换 |
| 4 | `*` `/` `%` | 左 | 乘、除、取余 |
| 5 | `+` `-` | 左 | 加、减 |
| 6 | `<<` `>>` | 左 | 移位 |
| 7 | `&` | 左 | 按位与 |
| 8 | `^` | 左 | 按位异或 |
| 9 | `\|` | 左 | 按位或 |
| 10 | `==` `!=` `<` `<=` `>` `>=` | 不结合 | 比较 |
| 11 | `&&` | 左，短路 | 逻辑与 |
| 12 | `\|\|` | 左，短路 | 逻辑或 |
| 13 | `??` | 右，短路 | Option 回退值 |
| 14 | `..` `..=` | 不结合 | 区间 |

- 位运算比比较绑定得更紧（与 Rust 一致，与 C 不同）：`flags & MASK == 0` 即 `(flags & MASK) == 0`。
- 比较不能链式书写：`0 < x < 10`、`a == b == c` 报 `E2802`。请写 `0 < x && x < 10`。
- `a..b` 是半开区间，`a..=b` 是闭区间。两端都必须写，区间不能链式出现。类型分别是 `Range<T>` 和 `RangeInclusive<T>`。
- `lhs ?? rhs` 要求 `lhs: Option<T>`、`rhs: T`，结果为 `T`；只有 `lhs` 为 `None` 时才求值 `rhs`。左侧是已知的非 `Option` 类型时报 `E2103`。
- `await` 只能出现在 task 中（`E4101`）。
- 整数运算会检查：溢出、除以零和移位越界都是运行时故障，不会回绕。浮点遵循 IEEE 754。
- 单位运算（`16dp * 2`、`100% - 8dp`、`1s + 250ms`）有专门的规则，见[词法结构](/zh/reference/dsl/lexical#量纲运算)。

### 头部表达式

在 `if`、`while`、`for`、`match` 及其 view 形式的头部，未加括号的 record 表达式会吞掉后面的块，因此必须加括号（`E2801`）：

```vs
if ready { Spinner }
for item in (Query { limit: 10 }.run()) key item.id { Text(item.name) }
```

## 基本表达式

```text
primary = literal | interpolated_string | path | "self" | "Self"
        | "(", expression, ")"                              (* grouping *)
        | "(", expression, ",", [ expression, { ",", expression }, [ "," ] ], ")"  (* tuple *)
        | "[", [ expression, { ",", expression }, [ "," ] ], "]" (* list *)
        | record_expression | block | if_expression | match_expression | closure ;
```

```vs
let point = (3, 4)
let fruits = ["apple", "pear"]
let empty: List<String> = []
let next = LoadState::ready(user)
```

单元素 tuple 需要尾随逗号：`(x,)`。字面量见[词法结构](/zh/reference/dsl/lexical)。

### Record

```text
record_expression  = path, [ "::", generic_args ], "{",
                     [ record_initializer, { ( "," | NEWLINE ), record_initializer }, [ "," ] ], "}" ;
record_initializer = label, ":", expression | identifier | "..", expression ;
```

```vs
Item { name: "Coffee beans", price: 14, count: 1 }

Preferences {
    measures: if measures == 1 { UnitSystem::imperial } else { UnitSystem::metric }
    servings: servings as I64
    compact_lists: compact
}

User { id, name, avatar: None }      // shorthand: `id` is `id: id`
User { name: "New", ..old_user }     // update: the rest comes from `old_user`
Pair::<String, I64> { first: "age", second: 42 }
```

- 字段之间用 `,` 或换行分隔。
- 所有没有默认值的字段都必须给出，除非由 `..base` 提供。`..base` 必须放在最后，至多一次。
- 未知、重复或不可见的字段是错误。
- 泛型 record 要用 turbofish（`Pair::<…> { … }`）；`Pair<String, I64> { … }` 不是表达式（`E2004`）。
- 在表达式位置，`Type { … }` 是 record；在 view 位置是节点。两者不会混淆。

## 调用

```text
call     = postfix, [ "::", generic_args ], "(", [ argument, { ",", argument }, [ "," ] ], ")" ;
argument = expression | label, ":", expression ;
```

```vs
increment()
increment(by: 5)
clamp(x, 0.0, 1.0)
tr("recipe.items", count: recipe.ingredients.len())
decode::<User>(bytes)
q.trim().to_lowercase()
```

- 位置参数在前，具名参数在后；同一参数不能给两次；有默认值的参数可以省略。
- `receiver.method(args)` 调用方法，接收者作为第一个参数。
- 显式泛型参数一律用 turbofish；`foo<T>(x)` 会被解析为比较运算（`E2004`）。
- `value?.field` 和 `value?.method()` 要求 `value: Option<T>`，结果为 `Option`（不会嵌套）。用在已知的非 `Option` 类型上报 `E2103`，并给出改成 `.` 的修复。
- `expr?` 传播错误：遇到 `None` 或 `Err(e)` 时从所在可调用项返回它，该可调用项必须返回兼容的 `Option` 或 `Result`。
- 不存在按字符串的动态方法查找。

## 省略类型名

值将要具有的类型已知时，可以省略类型名：

```vs
enum Mode { light; dark }

fn label(mode: Mode) -> String {
    if mode == dark { "Dark" } else { "Light" }
}

export component Settings {
    state mode: Mode = light

    view {
        Grid {
            columns: [fixed(160dp), fr(1.0)]
            border: { width: 1dp, color: theme.colors.outline }
            corner_radius: top(16dp)
            shadow: [{ y: 6dp, blur: 16dp, color: #00000038 }, { y: 1dp, color: #ffffff40, inset: true }]
            Text(label(mode)) { font_weight: semibold }
            Button("Switch") {
                on click { mode = if mode == dark { light } else { dark } }
            }
        }
    }
}
```

这里 `light`、`dark` 即 `Mode::light`、`Mode::dark`，`fixed(160dp)` 即 `Track::fixed(160dp)`，`{ width: … }` 字面量是 `Border`，`shadow` 里的两个是 `Shadow`，`top(16dp)` 即 `CornerRadius::top(16dp)`，`semibold` 即 `FontWeight::semibold`。

类型已知的位置有：属性值、record 字段、实参、list 元素、带类型的 `let`、`state`、`computed` 或 `input`、字段与参数的默认值、赋值、`return` 或块的最后一个表达式、这些位置上 `if`/`match` 的各分支，以及一侧为 enum 时 `==`、`!=` 的另一侧。

- **Variant**：期望 enum（或其 `Option`）的 variant：`center`、`fill { weight: 2.0 }`、`superellipse(3.0)`。
- **Record**：省略 record 名。`{` 后紧跟 `标签:` 或 `..base` 时，是期望类型、其 `Option` 或其 `List` 元素的 record。期望 enum 时要写 variant 名（`fill { weight: 2.0 }`），因为一个 enum 可以有多个 record variant。`{}` 仍是空块。
- **函数**：调用的名字不是 variant 时，调用期望类型上同名、没有 `self`、返回该类型的函数：`top(16dp)`、`axes(16dp, 8dp)`。
- 名字同时是作用域中的值或函数时属于歧义（`E2002`），修复会给出两种写法。括号可以退出简写：`(center)` 是名为 `center` 的值。
- match pattern 仍写路径，因为 pattern 中的裸名是绑定。`Some`、`None`、`Ok`、`Err` 在任何地方都可以裸写。
- 没有地方给出类型时（`let x = center`），写完整路径。

::: tip 提示
`viso fmt --simplify` 会把已有代码改成这种写法。编译器会逐处验证，只保留文件仍能编译的改写。
:::

## `if` 表达式

```text
if_expression = "if", head_expression, block, "else", ( if_expression | block ) ;
```

```vs
let label = if count == 1 {
    "1 item"
} else {
    "{count} items"
}

Button(if running { "Stop" } else { "Start" })
```

作为值使用时，`if` 必须有 `else`，各分支尾表达式的类型必须相同（`E2103`）。作为语句时 `else` 可以省略。

## `match` 表达式

```text
match_expression = "match", head_expression, "{", match_arm, { ( "," | NEWLINE ), match_arm }, [ "," ], "}" ;
match_arm        = pattern, [ "if", expression ], "=>", ( expression | block ) ;
```

```vs
fn person(id: I64) -> Profile {
    match id {
        1 => Profile { name: "Ada Lovelace", city: "London", posts: 42 }
        2 => Profile { name: "Grace Hopper", city: "New York", posts: 17 }
        _ => Profile { name: "Alan Turing", city: "Manchester", posts: 8 }
    }
}

computed scheme: String = match env.color_scheme {
    ColorScheme::light => "light"
    ColorScheme::dark => "dark"
}
```

- match 必须穷尽（`E2301`，最多列出四个缺失的 pattern）。带守卫的分支不计入穷尽性。
- 被前面分支完全覆盖的分支会给出 `E2302` 警告。
- 守卫必须是 `Bool` 且没有副作用。
- 所有分支的结果类型相同；作为语句的 `match` 类型为 `Unit`。

## 闭包

```text
closure   = [ "move" ], ( "||" | "|", parameter, { ",", parameter }, [ "," ], "|" ),
            [ "->", type ], ( expression | block ) ;
parameter = [ "mut" ], pattern, [ ":", type ] ;
```

```vs
fn count_where(items: List<Item>, keep: Fn(Item) -> Bool) -> I64 {
    let mut n = 0
    for item in items { if keep(item) { n += 1 } }
    n
}

action tidy() {
    todos.retain(|t| !t.done)
    let cheap = count_where(items, |item| item.price < 5)
    let format = |value: I64| -> String { "Value: {value}" }
    summary = format(cheap)
}
```

- 参数和返回类型取自期望的函数类型（`Fn(A) -> R`、`FnMut(A) -> R`）。没有期望类型时，未标注类型的参数报 `E2401`；参数个数不符报 `E2103`。
- 参数 pattern 必须不可反驳。
- 会逃逸的闭包（被存储、稍后运行、交给 task）必须写 `move`，它会复制或持有所捕获的值。component 的 state 永远不会被按引用捕获。
- 闭包不能以单独一行的 `|` 开头，需要用括号包起来。

::: warning 规划中
`ActionFn` 和 `TaskFn` 函数类型（以及包含 `await` 的闭包）已经能解析，但还不能作为类型使用。
:::

## Pattern

```text
pattern  = alt, { "|", alt } ;
alt      = [ "mut" ], identifier, "@", range | range ;
range    = primary, [ ( ".." | "..=" ), primary ] ;
primary  = "_" | literal_pattern | [ "mut" ], identifier
         | "(", pattern, ",", [ pattern, { ",", pattern }, [ "," ] ], ")"  (* tuple *)
         | "[", [ item, { ",", item } ], "]"         (* list; item = pattern | "..", [ identifier ] *)
         | type_path, "(", [ pattern, { ",", pattern } ], ")"
         | type_path, "{", [ field, { ",", field } ], "}"
         | "{", [ field, { ",", field } ], "}"       (* fields of the matched record *)
         | identifier, "::", label, { "::", label }  (* payload-free variant *)
         | "(", pattern, ")" ;
field    = label, ":", pattern | identifier | ".." ;
literal_pattern = [ "-" ], integer | char | string | "true" | "false" | "None" ;
```

```vs
match state {
    LoadState::idle => {}
    LoadState::ready(user) => { show(user) }
    LoadState::failed(error) | LoadState::cancelled(error) => { log_error(error) }
}

match key {
    'a'..='z' | 'A'..='Z' => { letters += 1 }
    _ => {}
}

match items {
    [] => "none"
    [one] => one.name
    [first, ..] => "{first.name} and more"
}

let (x, y) = point
let { name, price, .. } = item
```

| 不可反驳（总能匹配） | 可反驳（可能匹配失败） |
| --- | --- |
| `_`、绑定、`mut` 绑定 | 字面量和区间 |
| 只由不可反驳部分组成、且类型只有一种构造形式的 tuple 和 record | 类型有多个 variant 时的 enum variant |
| 作用于 record 或事件 payload 的 `{ field, .. }` | list pattern、or-pattern |

- 单独一个标识符永远是绑定。无 payload 的 variant 至少要写两段（`LoadState::idle`）；带 payload 的 variant 后面紧跟 `(…)` 或 `{…}`。不根据大小写判断。
- or-pattern 的每个分支必须绑定相同的名字，类型兼容。
- 整数字面量只匹配范围内的整数类型。浮点数不能用 pattern 匹配，请用 `==` 比较。
- 穷尽性检查把 `Bool` 拆成 `true`/`false`，enum（以及 `Option`、`Result`）拆成各 variant，整数和 `Char` 拆成区间，列表按长度拆分。`String` 需要一个 `_` 或绑定分支。
- 类型不符的 pattern 报 `E2103`；未知字段报 `E2001`。

## `let`、遮蔽与作用域

```vs
let mut total: I64 = 0
for item in items {
    total += item.value
}
let total = "{total}"   // shadows the earlier `total`
```

- `let` 默认不可变；重新赋值需要 `let mut`（或 pattern、参数中的 `mut`），否则报 `E2110`。
- 块中可以遮蔽外层作用域的名字，类型也可以不同。绑定在初始化表达式之后才生效，所以 `let x = x + 1` 读取的是外层的 `x`。
- 局部变量可以遮蔽 component 成员，但会给出警告。成员不能遮蔽 `state`、`input` 或 `computed`。

## `return`、错误与故障

- `return expr` 必须与可调用项的返回类型一致；不带值的 `return` 用于 `Unit`。
- 可预期的失败是值：返回 `Result<T, E>` 或 `Option<T>`，用 `?` 传播。
- 语言中没有 `panic!`，也没有不受检查的 panic。
- 运行时故障与错误是两回事。故障发生时，当前事务回滚，出错的调用停止，UI 保持上一次正确的状态：

| 故障 | 代码 |
| --- | --- |
| 超出指令预算、调用深度或 native 调用配额 | `E7101` |
| 超出内存预算 | `E7102` |
| 整数溢出、除以零、移位越界 | `E7103` |
| 下标越界 | `E7104` |
| 函数无法运行（编译错误、native 未链接、缺少 input） | `E7105` |
| native 调用缺少所需的 capability | `E6103` |
| native 函数返回错误或 panic | `E7106` |

## 相关诊断

| 代码 | 含义 |
| --- | --- |
| `E1403` | 意外的 Token，例如在未加括号的 `match` 之后调用方法 |
| `E2004` | 表达式中的泛型参数没有用 turbofish |
| `E2103` | 类型不匹配 |
| `E2110` | 赋值目标不可写 |
| `E2301` | `match` 不穷尽 |
| `E2302` | 不可达的分支（警告） |
| `E2303` | 在必须总能匹配的位置使用了可反驳 pattern |
| `E2401` | 无法推断闭包参数类型 |
| `E2501` | 在不允许的位置产生副作用 |
| `E2502` | 在 view 或 computed 中产生副作用 |
| `E2801` | 控制流头部有未加括号的 record 表达式 |
| `E2802` | 链式比较 |
| `E2803` | `return`、`break` 或 `continue` 位置不对 |
| `E3202` | `emit` 了未知事件或参数不对 |
| `E4101` | 在 task 之外使用 `await` |
| `E4302` | task 策略不合法 |
| `E4401` | `start` 的目标不是 task |
