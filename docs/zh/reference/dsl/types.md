# 类型

Viso DSL 是静态类型的：每个值、属性、state 和事件 payload 的类型编译器都知道；在不产生歧义的地方可以推断，不会隐式退回 `dynamic`。本页列出内建类型，以及类型推断、数值字面量、类型转换、泛型、trait、`Option` 和 `Result` 的规则。

## 内建类型

### 标量

| 类型 | 取值 |
| --- | --- |
| `Bool` | `true`、`false` |
| `I8` `I16` `I32` `I64` | 对应位宽的有符号整数 |
| `U8` `U16` `U32` `U64` | 对应位宽的无符号整数 |
| `F32` `F64` | IEEE 754 浮点数 |
| `Char` | 一个 Unicode Scalar Value |
| `String` | UTF-8 文本 |
| `Bytes` | 字节串 |
| `Unit` | 空值 `()`；没写返回类型的可调用项返回它 |
| `Never` | 永远不会完成的表达式的类型，可以放进任何类型 |
| `Color` | sRGB 颜色，写作 `#rrggbb` |

没有 `Int`、`UInt`、`Float`，也没有随平台变化位宽的整数。写 `Float` 报 `E2101`。请选定位宽：宿主上默认是 `F64`，shader 和大多数 UI 属性用 `F32`。

### 量纲类型

| 类型 | 字面量 | 含义 |
| --- | --- | --- |
| `Dp` | `16dp` | 逻辑长度，布局的基准单位 |
| `Px` | `1px` | 设备像素 |
| `Sp` | `14sp` | 随用户字号设置缩放的长度 |
| `Em` | `1.5em` | 节点字号的倍数 |
| `Percent` | `50%` | 比例；用于长度时相对于属性声明的基准 |
| `MixedLength` | `100% - 16dp` | 以上五种的组合，在布局时求值 |
| `Duration` | `250ms`、`2s`、`5min` | 时间 |
| `Angle` | `90deg`、`0.5turn` | 角度 |
| `Frequency` | `60hz` | 频率 |

它们的运算和解析规则见[词法结构](/zh/reference/dsl/lexical#单位字面量)。

### 内建泛型类型

| 类型 | 含义 |
| --- | --- |
| `List<T>` | 有序列表，值语义 |
| `Option<T>` | `Some(v)` 或 `None` |
| `Result<T, E>` | `Ok(v)` 或 `Err(e)` |
| `Resource<T, E>` | [resource](/zh/reference/dsl/declarations#resource)；它的 `.state` 是 `ResourceState<T, E>` |
| `ResourceState<T, E>` | `idle`、`loading`、`ready(T)`、`error(E)`、`reloading(T)` |
| `Range<T>`、`RangeInclusive<T>` | `a..b`、`a..=b` |
| `(A, B, …)` | tuple |
| `Fn(A, …) -> R`、`FnMut(A, …) -> R` | 函数类型 |
| `NodeRef<T>` | [具名节点](/zh/reference/dsl/views#具名节点)，在 action 和处理器中使用 |
| `StyleRef<T>` | 作用于 `T` 的 style，写在 `styles: […]` 里 |
| `Animation` | 由 `animate` 或 `play` 启动的动画 |

::: warning 规划中
`Map<K, V>`、`Set<T>`、`Handle<T>`、`WeakHandle<T>` 以及 `ActionFn` / `TaskFn` 函数类型已经能解析，但还不能作为类型使用。数组 `[T; n]` 和切片 `[T]` 会报错（`E2103`）：值的列表写 `List<T>`，修复会替你改好。
:::

### Prelude 类型

每个模块无需 import 就能使用标准 widget 用到的类型：布局用的 enum 和 record（`Sizing`、`Track`、`Axis`、`Align`、`Justify`、`Alignment2D`、`EdgeInsets`、`Border`、`Shadow`、`Fill`、`Offset` 等）、文本类型（`FontWeight`、`FontFamily`、`TextAlign` 等）、资源句柄（`ImageAsset`、`SvgAsset`、`VideoAsset`、`ModelAsset`、`SoundAsset`、`LookAsset`，只能由 `asset("…")` 生成）、widget 用的 enum（如 `ImageFit`、`CameraFacing` 和 `QrEcc`）、事件 payload（`ClickEvent`、`PointerEvent`、`KeyEvent`、`TextChanged` 等）、动画类型（`Transition`、`Easing`、`Animate` 等）、环境（`ColorScheme`、`SizeClass`、`LayoutDirection`、`Locale` 等）以及 theme 相关的 record（`Theme`、`ColorPalette` 等）。native 库的类型通过 `import` 引入，例如 `import viso::time::Stopwatch`。参见 [Widget](/zh/reference/widgets)。

## 类型语法

```text
type          = function_type | tuple_type | "Self" | type_path | "dyn", trait_bounds ;
type_path     = identifier, [ generic_args ], { "::", label, [ generic_args ] } ;
generic_args  = "<", generic_arg, { ",", generic_arg }, [ "," ], ">" ;
generic_arg   = type | "const", const_expression ;
function_type = ( "Fn" | "FnMut" ), "(", [ type, { ",", type } ], ")", "->", type ;
tuple_type    = "(", type, ",", [ type, { ",", type }, [ "," ] ], ")" ;
```

```vs
state items: List<Item> = []
state pick: Option<EntityId> = None
state step: Fn(I64) -> I64 = |x| x + 1
resource profile: Resource<Profile, String> { load = fetch(1); key = 1 }
```

尖括号只用于类型位置。在表达式中，显式泛型参数要用 turbofish：`decode::<User>(bytes)`、`Pair::<A, B> { … }`。

## 哪里会推断类型

| 可以推断 | 必须写明 |
| --- | --- |
| `let` 绑定 | `input` |
| 私有的 `state` 和 `computed` | 事件参数 |
| 已知期望函数类型时的闭包参数 | record 字段 |
| 调用的泛型参数 | `fn`、`action`、`task` 的参数和返回类型 |
| 未定型的数值字面量 | trait 成员和 native 声明 |
| `if` / `match` 各分支的统一类型 | `resource` 的外层类型 |
| | system 的 input 和 state、shader 接口 |

无法推断类型的值是错误，不会变成 `dynamic`。空列表和 `None` 需要写类型：`state laps: List<String> = []`。

## 数值字面量

无后缀字面量本身没有运行时类型，它取上下文期望的类型：

```vs
let a: I32 = 1     // an I32
let b: F32 = 1.0   // an F32
let c = 1          // I64, the host default
let d = 1.0        // F64, the host default
let e = 7u8        // suffix: U8
```

- 没有上下文时，整数为 `I64`，浮点数为 `F64`（shader 中分别为 `I32` 和 `F32`）。
- 字面量必须在类型范围内：`let x: U8 = 300` 是错误，不会截断。
- 浮点字面量能舍入到 `F32` 时可以直接定型为 `F32`，这不是 `F64` → `F32` 的转换。

## 类型转换

### 隐式拓宽

只有下面这些会自动拓宽：

```text
I8 -> I16 -> I32 -> I64
U8 -> U16 -> U32 -> U64
F32 -> F64
Dp | Px | Sp | Em | Percent -> MixedLength
```

### 其余一律显式

以下转换永远不会隐式发生（`E2102`）：有符号 ↔ 无符号、整数 ↔ 浮点、`F64` → `F32`、宽整数 → 窄整数、不同量纲之间（包括 `MixedLength` 到具体单位）、`Color` ↔ 向量、`Bool` ↔ 整数、`String` ↔ 数字。

```vs
let ratio = count as F64 / total as F64
let servings = prefs.servings as F64
let who = selected as I64 + 1
```

`as` 是显式转换，它比 `*` 和 `+` 绑定得更紧。`MixedLength` 在布局之外永远不能转成具体单位（`E2106`）。

### 属性值提升

在属性绑定或 record 字段的右侧（`let` 和函数参数不适用），schema 类型还允许：`T` → `Option<T>`、长度 → `Sizing` 或 `EdgeInsets`、`Color` → `Fill`、`T` → `List<T>`。每次绑定至多发生一次拓宽和一次提升。参见 [Widget](/zh/reference/widgets#值提升)。

## 名义类型与结构类型

- record、enum、component、system 和 native 类型是**名义类型**：字段相同的两个 record 仍是不同类型。
- tuple 和函数类型是**结构类型**。
- 没有继承，也没有 record 宽度子类型：多出字段的 record 不是子类型。
- `Never` 可以放进任何类型。
- 在期望类型为 `dyn Trait` 的位置，具体类型可以转为它所实现的 `dyn Trait`。
- 泛型类型是不变的：`List<Dp>` 不是 `List<MixedLength>`。
- 没有 null，缺失用 `Option<T>` 表示。

## 泛型

::: warning 预览
用户自定义泛型可以使用，但属于高级功能，语法仍可能在 1.x 版本中调整。
:::

```text
generic_params = "<", generic_param, { ",", generic_param }, [ "," ], ">" ;
generic_param  = identifier, [ ":", trait_bounds ], [ "=", type ]
               | "const", identifier, ":", type, [ "=", const_expression ] ;
trait_bounds   = type_path, { "+", type_path } ;
where_clause   = "where", type, ":", trait_bounds, { ",", type, ":", trait_bounds } ;
```

```vs
fn total<T: Shape>(xs: List<T>) -> I64 {
    let mut t = 0
    for x in xs { t += x.twice() }
    return t
}

fn area_of<T>(x: T) -> I64 where T: Shape { return x.area() }

action go() {
    let a = total([Sq { s: 3 }, Sq { s: 1 }])        // T inferred as Sq
    let b = total::<Rect>([{ w: 2, h: 5 }])    // T given explicitly
}
```

- 泛型函数以不透明参数检查一次，再按每组实参单态化。
- 实参来自 turbofish、期望类型或调用参数；都无法确定时报 `E2103`。
- const 泛型实参要用 `const` 标记：`Matrix<F32, const 4, const 4>`。const 参数可以是整数、`Bool`、`Char` 或 enum。
- 实例化有上限：嵌套超过 32 层、实例超过 4096 个、或实参类型超过 256 个节点，报 `E2203`。
- 没有型变标注，也没有特化。约束不满足报 `E2201`；impl 重叠或有歧义报 `E2202`。

## Trait 与约束

trait 可以声明函数、action、task、关联类型、关联常量和父 trait，可以带默认实现。参见 [Trait](/zh/reference/dsl/declarations#trait) 和 [Impl](/zh/reference/dsl/declarations#impl)。

方法查找先看类型的固有成员，再看它实现的 trait 的成员；仍有多个候选时是歧义错误，不会"最后一个 import 胜出"。`dyn Trait` 值通过方法表分派；若 trait 的方法有自己的类型参数，或在接收者之外提到了 `Self`，它就不能用作 `dyn`（`E2201`）。

### `StableKey`

`StableKey` 类型可以作为[列表 key](/zh/reference/dsl/views#keyed-列表) 和 `resource` 的 key：它们的相等性和哈希在不同进程和热重载之间保持稳定。

| 是 `StableKey` | 不是 `StableKey` |
| --- | --- |
| `Bool`、所有整数类型、`Char`、`String` | `F32`、`F64` |
| 无 payload 的 enum | `List<T>`、`Resource<T, E>`、`NodeRef<T>` |
| 字段全是 `StableKey` 的 tuple 和 record（record 需写 `@derive(Eq, Hash, StableKey)`） | 任何持有进程内 ID 的类型 |

```vs
@derive(Eq, Hash, StableKey)
record TodoId {
    value: U64
}
```

浮点数不能作 key，因为 NaN、正负零和舍入会破坏一致性；请把它量化成整数 ID。在 key 位置使用非 key 类型报 `E2701`。

## `Option` 与 `Result`

```vs
import viso::time

record Person { name: String }
record Card { best: Option<Person> }

task fetch(id: I64) -> Result<String, String> {
    await time::sleep(700ms)
    if id < 0 { return Err("no such person") }
    Ok("Ada")
}

fn best_name(card: Card) -> String {
    card.best?.name ?? "nobody"
}
```

| 写法 | 含义 |
| --- | --- |
| `Some(v)`、`None`、`Ok(v)`、`Err(e)` | 构造器；`Option::Some(v)`、`Result::Ok(v)` 含义相同 |
| `match o { Some(v) => …, None => … }` | 分别处理每种情况，检查穷尽性 |
| `o ?? fallback` | `o` 里的值，或 `fallback` |
| `o?.field`、`o?.method()` | 访问 `Option` 内部，结果仍是 `Option` |
| `expr?` | 从所在可调用项提前返回 `None` / `Err(e)` |

调用方需要处理的失败（例如 native task 返回的网络错误）用 `Result` 表达；运行时故障是另一套机制（见[语句与表达式](/zh/reference/dsl/expressions)中的故障一节）。

## `List` 与 `String` 的方法

| `List<T>` 方法 | 类型 | 含义 |
| --- | --- | --- |
| `len()` | `I64` | 元素个数 |
| `is_empty()` | `Bool` | `len() == 0` |
| `get(i)` | `Option<T>` | 越界为 `None` |
| `first()`、`last()` | `Option<T>` | 空列表为 `None` |
| `contains(x)` | `Bool` | `T` 必须可比较 |
| `enumerate()` | `List<(I64, T)>` | 每个元素及其下标，从 `0` 开始 |
| `push(x)` | `()` | 追加到末尾 |
| `insert(i, x)` | `()` | 插入到 `i`，越界是故障 |
| `remove(i)` | `T` | 移除并返回第 `i` 个，越界是故障 |
| `pop()` | `Option<T>` | 移除并返回最后一个 |
| `clear()` | `()` | 清空 |
| `retain(keep)` | `()` | 只保留 `keep: Fn(T) -> Bool` 为真的元素 |

- 修改类方法（`push`、`insert`、`remove`、`pop`、`clear`、`retain`）要求接收者可写：`state`、`let mut` 局部变量或它们的字段、元素（`E2110`），且所在函数体允许写入（`E2501` / `E2502`）。修改 state 列表与赋值一样触发失效。
- 列表是值语义：修改不会影响之前读出的副本。存储在写入前是共享的。

| `String` 方法 | 类型 | 含义 |
| --- | --- | --- |
| `len()` | `I64` | Unicode Scalar Value 的个数 |
| `is_empty()` | `Bool` | `len() == 0` |
| `contains(s)`、`starts_with(s)`、`ends_with(s)` | `Bool` | 子串判断 |
| `trim()` | `String` | 去掉首尾空白 |
| `to_lowercase()`、`to_uppercase()` | `String` | 按 Unicode 规则转换大小写，与 Locale 无关 |

未知方法报 `E2001` 并给出最接近的名字；参数不对报 `E2103`。

## 相关诊断

| 代码 | 含义 |
| --- | --- |
| `E2101` | `Float` 不是类型 |
| `E2102` | 不允许的隐式数值转换 |
| `E2103` | 类型不匹配 |
| `E2106` | `MixedLength` 在布局前被收窄为具体单位 |
| `E2107` | 非法的量纲运算 |
| `E2201` | trait 约束不满足 |
| `E2202` | impl 重叠或有歧义 |
| `E2203` | 泛型实例化无上限 |
| `E2401` | 无法推断闭包参数类型 |
| `E2701` | 该类型不能作 `StableKey` |
