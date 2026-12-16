# 声明

本页涵盖 `.vs` 文件顶层以及 component、system 内部可以出现的所有内容：import、attribute、record、enum、函数、action、task、effect、resource、component 及其成员、system 和 native 声明。view、style 和 theme 另有专页：[View](/zh/reference/dsl/views)。

## 编译单元

```text
compilation_unit = { import_decl }, { top_level_decl }, EOF ;
```

`.vs` 文件没有文件头。语言版本来自 `Viso.toml`，模块路径来自文件在 `src/` 下的位置：`src/kit.vs` 是模块 `kit`，`src/pages/tasks.vs`（或 `src/pages/tasks/mod.vs`）是 `pages::tasks`。模块由编译器按 import 图解析，与注册顺序无关。

同一门语言有三种入口：

| 入口 | 接受的内容 |
| --- | --- |
| `.vs` 文件，由 `view!("app.vs")` 或 CLI 加载 | import 加顶层声明 |
| Rust 中的 `ui! { … }` | 恰好产生一个根节点的 view 结构项（否则报 `E3002`），不能写声明 |
| Rust 中的 `component! { … }` | 可选的 import 和 attribute，然后是一个 component（`component` 关键字可省略） |

三者共享名称解析、类型检查、诊断和运行时行为。参见 [Rust 集成](/zh/guide/rust-integration)。

## Import

```text
import_decl   = "import", module_path, [ import_suffix ] ;
module_path   = identifier, { "::", label } ;
import_suffix = "as", identifier
              | "::", "{", import_item, { ",", import_item }, [ "," ], "}" ;
import_item   = identifier, [ "as", identifier ] ;
```

```vs
import viso::i18n::tr
import viso::time
import viso::math::{clamp, round}
import kit::{Page, Sample, Filled as Primary}
import model::User as AppUser
```

- `import a::b::C` 引入一个名字；`import viso::time` 引入整个模块，用 `time::sleep(100ms)` 访问。
- 没有通配符 import（`::*`）。
- 被 import 的名字必须由其模块 `export`。名字存在但未导出时，`E2001` 指向它并提供"加上 `export`"的修复；名字不存在时，`E2001` 给出最接近的导出名。
- 查找顺序：本模块的声明，然后是 import，最后是 prelude。本地名字会遮蔽 prelude 中的同名符号。
- prelude 无需 import：内建类型、标准 widget、事件 payload 类型，以及 `Align`、`Sizing`、`EdgeInsets`、`Border`、`Shadow` 等布局用的 enum 和 record。
- import 环只允许经由类型形成；值之间的环是错误。

## Attribute

```text
attribute      = "@", label, { "::", label }, [ "(", [ attribute_args ], ")" ] ;
attribute_args = attribute_arg, { ",", attribute_arg }, [ "," ] ;
attribute_arg  = expression | label, ":", expression ;
```

attribute 写在它修饰的条目之前，不会改变词法或优先级。

| Attribute | 作用对象 | 效果 |
| --- | --- | --- |
| `@derive(Eq, Hash, StableKey, …)` | `record`、`enum` | 派生标准 trait，或库声明的派生（如游戏库的 `InputAction`） |
| `@primary` | component 的一个 `input` | 调用方可以写在括号里：`Card("Profile")` |
| `@bindable(event)` | component 的 `input` | 把 input 与 event 配对，调用方可以 `bind` 它 |
| `@styleable` | component 的 `input` | 允许 `style` 设置它 |
| `@selector` | `Bool` 类型的 `input` / `state` / `computed` | 公开为 style 状态选择器 |
| `@persist("key")` | component 或 system 的 `state` | 以 `key` 保存该 state，下次启动时恢复 |
| `@shared("key")` | component 的 `state` | 窗口里所有共享 `key` 的视图共用一个值（见[共享 state](/zh/guide/state#sharing-state)） |
| `@sensitive` | component 的 `state` | 写到磁盘的开发快照不包含它的值 |
| `@stable("id")` | 声明、view 节点、成员 | 稳定身份，热重载编辑后仍能对应上 |
| `@const` | `fn` | 函数可在编译期求值 |
| `@migrate(from: "T")` | `fn` | 热重载时把旧类型 `T` 的 state 转换过来 |
| `@local`、`@probe` | system 的 `state` | 仅表现层使用的 state；测试中每个 tick 输出的 state |
| `@after(S, …)`、`@before(S, …)` | `system` | 规定 system 的运行顺序 |
| `@shader_value`、`@max_iterations(n)`、`@sampler(…)` | shader 代码 | 见 [Shader](/zh/guide/shaders) |

## 顶层声明

```text
top_level_decl = { attribute }, [ "export" ], declaration ;
declaration    = component_decl | system_decl | record_decl | enum_decl
               | trait_decl | impl_decl | type_alias_decl | const_decl
               | function_decl | action_decl | task_decl
               | style_decl | theme_decl | shader_decl | native_decl ;
```

`export` 让声明可以被其他模块 import，不影响它的生命周期。

| 层级 | 声明 |
| --- | --- |
| Core | `component`、`input`、`state`、`computed`、`action`、`view`、`record`、`enum`、`system`、`fn` |
| Standard | `effect`、`task`、`resource`、`slot`、`style`、`theme` |
| Preview | `trait`、`impl`、泛型参数与 `where`、`dyn` trait、`requires` 子句、手写 `native` 声明 |

::: info 预览
Preview 功能已经实现并经过测试，但其语法或语义仍可能在 1.x 的次版本中调整，调整时会附带迁移诊断。普通应用用不到它们：native 函数来自 Rust，capability 会自动推断。
:::

## Record

```text
record_decl  = "record", identifier, [ generic_params ], [ implements_clause ],
               [ where_clause ], "{", { record_field }, "}" ;
record_field = { attribute }, label, ":", type, [ "=", const_expression ] ;
```

```vs
@derive(Eq)
record Item {
    name: String
    price: I64
    count: I64 = 1
}

fn latte() -> Item {
    { name: "Latte", price: 4 }   // `count` takes its default
}
```

record 是名义类型，字段集合固定，未知字段是错误。有默认值的字段在构造时可以省略。参见 [record 表达式](/zh/reference/dsl/expressions#record)。

## Enum

```text
enum_decl    = "enum", identifier, [ generic_params ], [ implements_clause ],
               [ where_clause ], "{", { enum_variant }, "}" ;
enum_variant = { attribute }, label, [ "(", [ type_list ], ")" | "{", { record_field }, "}" ] ;
```

```vs
export enum LoadState<T, E> {
    idle
    loading
    ready(T)
    failed(E)
}

fn first() -> LoadState<String, String> {
    loading
}
```

- variant 用路径书写：`LoadState::idle`。期望类型已知时（属性绑定、record 字段、实参、带类型的 `let`、赋值、`return`、`==` 的另一侧），也可以只写 variant 名：`align: center`、`load = idle`。match pattern 仍写路径。
- `@derive(…)` 的参数是裸 trait 名：`Eq`、`Hash`、`StableKey`、`Snapshot`，或 native 库声明的派生。其他名字报 `E2001`；派生用错了类型种类报 `E2201`。

## Trait

::: warning 预览
高级功能：已经可用，但语法仍可能在 1.x 版本中调整。
:::

```text
trait_decl   = "trait", identifier, [ generic_params ], [ ":", trait_bounds ],
               [ where_clause ], "{", { trait_member }, "}" ;
trait_member = { attribute }, ( fn_signature | action_signature | task_signature ), [ block ]
             | "type", identifier, [ ":", trait_bounds ]
             | "const", identifier, ":", type ;
```

```vs
trait Shape {
    fn area(self) -> I64
    fn twice(self) -> I64 { return self.area() * 2 }
}
```

trait 可以声明函数、action、task、关联类型、关联常量和父 trait。带函数体的成员是默认实现。trait 不能声明 state、view 或字段。

## Impl

::: warning 预览
高级功能：已经可用，但语法仍可能在 1.x 版本中调整。
:::

```text
impl_decl   = "impl", [ generic_params ], ( type_path, "for", type | type ),
              [ where_clause ], "{", { impl_member }, "}" ;
```

```vs
record Rect { w: I64; h: I64 }

impl Shape for Rect {
    fn area(self) -> I64 { return self.w * self.h }
}

impl Rect {
    const UNIT: I64 = 1
    fn square(s: I64) -> Rect { return { w: s, h: s } }
}
```

`impl Trait for Type` 为类型实现 trait；`impl Type` 添加固有成员。第一个参数是 `self` 的成员是方法，以 `r.area()` 调用；没有 `self` 的是关联函数，以 `Rect::square(3)` 调用。impl 重叠报 `E2202`。

## 类型别名与常量

```text
type_alias_decl = "type", identifier, [ generic_params ], "=", type ;
const_decl      = "const", identifier, ":", type, "=", const_expression ;
```

```vs
type Names = List<String>

const LIVES: I64 = 3
export const BRAND: Color = #2ecc71
```

`const` 必须显式写类型，值必须不经 I/O、state、action、task 和任何不确定因素即可求出，每个模块至多求值一次。component 成员也可以是 `const`，只在该 component 内可见。

## 参数

```text
parameter_list    = [ ( self_parameter | parameter ), { ",", parameter }, [ "," ] ] ;
parameter         = [ "mut" ], identifier, ":", type, [ "=", default_expression ] ;
return_type       = [ "->", type ] ;
capability_clause = "requires", "{", module_path, { ",", module_path }, [ "," ], "}" ;
```

- 参数一律写类型。省略返回类型即为 `Unit`。
- 默认值只能出现在 `fn`、`action`、`task` 的尾部参数上，且必须是纯表达式。
- 函数所需的 capability 由它调用的内容自动推断。`requires { network::http }` 子句（预览）把它写成显式合同；调用方缺少所需 capability 时报 `E2601`。capability 在 `Viso.toml` 中授予，见 [Viso.toml](/zh/reference/viso-toml)。

## 函数：`fn`

```text
function_decl = "fn", identifier, [ generic_params ], "(", parameter_list, ")",
                return_type, [ where_clause ], [ capability_clause ], block ;
```

```vs
fn tenths(n: I64) -> String {
    "{n / 10}.{n % 10}s"
}

fn total(items: List<Item>) -> I64 {
    let mut sum = 0
    for item in items { sum += item.price * item.count }
    sum
}
```

`fn` 是纯函数：可以读取参数、常量、input、state 和 computed，但不能写 state、不能 `emit`、不能调用 action、不能启动 task。view 或 computed 调用它时，它读取的内容会计入调用方的依赖。`@const fn` 可以在编译期执行。

## Action

```text
action_decl = "action", identifier, [ generic_params ], "(", parameter_list, ")",
              return_type, [ where_clause ], [ capability_clause ], block ;
```

```vs
action increment(by: I64 = 1) {
    count += by
    emit changed(count)
}
```

action 是可以修改 state 的同步工作单元：

- 每次调用都在一个事务中运行。嵌套的 action 共用最外层事务。action 返回时提交，发生运行时故障时回滚。
- 提交之后，computed、effect 和 UI 统一更新一次。
- 可以调用函数和其他 action，可以 `emit` 事件、`start` task（不等待它完成），不能 `await`。

事件处理器（`on click { … }`）的运行方式和 action 函数体完全相同。

## Task

```text
task_decl = "task", identifier, [ generic_params ], "(", parameter_list, ")",
            return_type, [ where_clause ], [ capability_clause ], block ;
```

```vs
import viso::time

task search(q: String) -> List<String> {
    await time::sleep(400ms)
    let mut out: List<String> = []
    for f in fruits() { if f.contains(q) { out.push(f) } }
    out
}
```

task 是可取消的异步计算：

- `await` 只能出现在 task 中（在别处报 `E4101`）。
- task 捕获启动时参数和 state 的快照，通过返回值交还结果。在 `await` 之后读取 component state 报 `E4102`。
- component 销毁、所在列表项的 key 变化、或热重载无法迁移它时，task 会自动取消。取消不算错误。
- action 和事件处理器用 [`start`](/zh/reference/dsl/expressions#start) 启动 task；其他 task 可以直接 `await` 它。

## Effect

```text
effect_decl = "effect", identifier, [ "when", "(", expression, { ",", expression }, [ "," ], ")" ],
              [ "run", path ], "{", { statement }, [ "cleanup", block ], "}" ;
```

```vs
effect note_count when (count) run EffectRun::change {
    transaction {
        runs = untracked(runs) + 1
    }
}

effect load when (prefs) {
    transaction {
        compact = prefs.compact_lists
        sounds = prefs.sounds
    }
}
```

| 写法 | 何时运行 |
| --- | --- |
| 不写 `when` | 挂载时运行一次（`EffectRun::mount`，也只允许这个策略） |
| `when (a, b)` | 挂载时以及 `a` 或 `b` 变化时（`EffectRun::mount_and_change`） |
| `when (a) run EffectRun::change` | 只在挂载之后的变化时 |

- effect 在事务提交之后运行，不会在事务中途运行。
- 依赖就是 `when` 列表。函数体里读取其他响应式值报 `E4201`，除非包在 `untracked(…)` 里。
- 函数体不能直接给 state 赋值，写入（以及调用 component 的 action）要放进 `transaction { … }`。native 调用不受限制。
- `cleanup { … }` 在下次运行前、卸载前、热重载替换前各运行恰好一次，不能写 state，也不能启动长期运行的 task。
- effect 触发自身会被报告为环（`E4202`）。

## Resource

```text
resource_decl = "resource", identifier, ":", type, "{", { resource_item }, "}" ;
resource_item = "load", "=", expression
              | "key", "=", expression
              | "policy", "=", "[", [ expression, { ",", expression }, [ "," ] ], "]"
              | "scope", "=", expression ;
```

```vs
resource profile: Resource<Profile, String> {
    load = fetch(who as I64 + 1, attempt, flaky)
    key = "{who}/{attempt}/{flaky}"
    policy = [ResourcePolicy::keep_latest, ResourcePolicy::cache_for(30s)]
}
```

| 条目 | 必填 | 含义 |
| --- | --- | --- |
| `load` | 是，恰好一次 | 一个 task 调用，结果类型与 `Resource<T, E>` 一致 |
| `key` | 是，恰好一次 | 变化时重新加载，必须是 `StableKey` |
| `policy` | 否，默认 `[]` | `ResourcePolicy::keep_latest`、`debounce(d)`、`cache_for(d)`、`cache_errors`（需要 `cache_for`），每种至多一次 |
| `scope` | 否 | `ResourceScope::component`（默认：每个实例各自加载）或 `ResourceScope::shared`（所有实例按 key 共享一次加载） |

条目顺序无关；缺少 `load` 或 `key` 报 `E4301`，策略不合法报 `E4302`。读取状态用 `match profile.state { … }`，分支为 `ResourceState::idle`、`loading`、`ready(v)`、`error(e)`、`reloading(v)`。参见[异步](/zh/guide/async)。

## Component

```text
component_decl   = "component", identifier, [ generic_params ], [ implements_clause ],
                   [ where_clause ], "{", { component_member }, "}" ;
component_member = { attribute }, ( input_decl | state_decl | computed_decl | event_decl
                 | const_decl | function_decl | action_decl | task_decl
                 | effect_decl | resource_decl | native_member_decl | view_decl ) ;
```

```vs
export component Section {
    input title: String
    input caption: String = ""
    event closed()

    state open = true
    computed label = "{title}"

    view {
        Column {
            width: fill
            gap: 10dp
            Row {
                Text(label) { font_size: 17sp; font_weight: semibold }
                slot actions
            }
            if open { slot }
        }
    }
}
```

- 每个 component 恰好声明一个 `view`。
- `input`、`event` 以及 view 中的 `slot` 构成公开接口；`state`、`computed`、action 和具名节点是私有实现。
- 没有继承。复用靠组合、slot、style 和 trait。
- 成员名只在所属 component 内可见；局部绑定遮蔽成员，成员遮蔽模块声明。
- 在别的 view 中使用的 component 会在挂载处内联：它的 state 成为宿主的隐藏 state，热重载时按名字保留。component 直接或间接挂载自身报 `E3711`。

### Input

```text
input_decl = "input", identifier, ":", type, [ "=", default_expression ] ;
```

```vs
@primary input title: String
input enabled: Bool = true
input tint: Option<Color> = None
```

- input 是父组件传入的只读值，给它赋值报 `E2110`。
- 没有默认值的 input 是必填的。默认值必须是纯表达式，不能读取其他 input、state、computed 或当前时间。
- 至多一个 input 可以标 `@primary`（否则报 `E3109`），调用方就可以写 `Section("Profile")`。

### State

```text
state_decl = "state", identifier, [ ":", type ], "=", expression ;
```

```vs
state count = 0
state items: List<Item> = basket()
state laps: List<String> = []
@persist("gallery.visits")
state visits = 0
```

- 每个实例拥有自己的 state。只有 action、事件处理器、effect 的事务和 task 的完成处理器能写它。
- state 按源码顺序初始化。初始化表达式可以读取 input、常量、前面的 state 和纯函数；读取后面的 state、`computed` 或 `resource`（包括经它调用的 `fn` 间接读取）报 `E2104`。与顺序无关的派生值请用 `computed`。
- 初始化表达式能确定唯一具体类型时可以省略类型；空列表和 `None` 需要写类型（`state laps: List<String> = []`）。

### Computed

```text
computed_decl = "computed", identifier, [ ":", type ], "=", expression ;
```

```vs
computed doubled: I64 = count * 2
computed parity: String = if count % 2 == 0 { "even" } else { "odd" }
computed label = "{items.len()} items"
```

computed 是带缓存的纯派生值。它可以引用前面或后面声明的 computed，编译器会排序，出现环时报告完整路径（`E2105`），读取自身或经调用的 `fn` 绕回自身也算。只有它读取的值变化时才重新求值。

### Event

```text
event_decl = "event", identifier, "(", [ identifier, ":", type, { ",", identifier, ":", type } ], ")" ;
```

```vs
event changed(value: I64)
event submitted(text: String, source: SubmitSource)
```

- event 的参数都要命名，没有返回值。component 的 event 不冒泡。
- 在同一 component 的 action 或处理器中用 `emit changed(count)` 或 `emit changed(value: count)` 发出；事件未知或参数不对报 `E3202`。
- 调用方像处理其他事件一样处理它：`on changed({ value }) { … }`。参见[事件处理器](/zh/reference/dsl/views#事件处理器)。
- `@bindable(changed) input value: I64` 把 input 与第一个参数类型相同的 event 配对（否则报 `E3701`），调用方就能写 `bind value <=> my_state`。

### Slot

slot 在 view 中声明，声明处即放置处：`slot`（默认 slot）和 `slot name`（具名 slot）。参见 [Slot](/zh/reference/dsl/views#slot)。

## System

```text
system_decl   = "system", identifier, [ generic_params ], [ implements_clause ],
                [ where_clause ], "{", { system_member }, "}" ;
system_member = { attribute }, ( input_decl | state_decl | computed_decl | const_decl
              | function_decl | action_decl | task_decl | effect_decl
              | resource_decl | native_member_decl ) ;
```

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame}

export system Night implements Startup + FixedUpdate {
    state points = 0
    @persist("best")
    state top = 0

    action startup(cx: GameStart) {
        points = 0
    }

    action fixed_update(frame: FixedFrame) {
        points += 1
    }
}
```

system 是没有 view、event 和 slot 的 component。运行时调度器通过 `FixedUpdate` 等 trait 创建并驱动它，它的 state 不在 UI 树中。游戏逻辑、音频、后台同步和索引都应该用 system，而不是在 widget 的处理器里做 tick。在 system 中写 UI 成员报 `E9109`。参见[游戏](/zh/guide/game)。

## Native 声明

::: warning 预览
通常不需要手写：native 函数和类型来自 Rust crate 生成的 schema，直接 `import` 即可使用。参见 [Rust 集成](/zh/guide/rust-integration)。
:::

```text
native_decl = "native", ( "fn" | "action" | "task" ), identifier, "(", parameter_list, ")",
              return_type, [ capability_clause ]
            | "native", "type", identifier ;
```

```vs
native fn hash(text: String) -> I64
native task fetch_name(id: I64) -> Result<String, String> requires { network::http }
```

| 种类 | 含义 |
| --- | --- |
| `native fn` | 只读；schema 标记为纯时可在 view 和 computed 中调用 |
| `native action` | 同步副作用 |
| `native task` | 异步、可取消的副作用 |

参数和返回类型必须是 schema 类型（`Bool`、`I64`、`F32`、`F64`、`Duration`、`String`、`()`、`List<T>`、`Option<T>`、`Result<T, E>`、已注册的 native 类型）。声明与已注册的 schema 不一致，或链接时没有实现，报 `E6101`。

## 各类可调用项的权限

| 调用方 | 调用 `fn` | 调用 `action` | `start` task | `await` task |
| --- | --- | --- | --- | --- |
| view、computed | 可以 | 不可以（`E2502`） | 不可以 | 不可以 |
| `fn` | 可以 | 不可以（`E2501`） | 不可以 | 不可以 |
| action、事件处理器 | 可以 | 可以 | 可以 | 不可以 |
| effect | 可以 | 只能在 `transaction` 内 | 可以 | 不可以 |
| task | 可以 | 不可以 | 不可以 | 可以 |
| task 的 `success` / `error` 处理器 | 可以 | 可以 | 可以 | 不可以 |

写 state 和 `emit` 的权限与 `action` 一列相同。
