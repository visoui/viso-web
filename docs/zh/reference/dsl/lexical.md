# 词法结构

本页说明 `.vs` 文件如何切分成 Token：注释、标识符、关键字、运算符、条目在哪里结束，以及各种字面量，包括 `16dp`、`250ms` 这样的单位字面量。文法片段使用 EBNF：`{ x }` 表示重复，`[ x ]` 表示可选，`|` 分隔备选项。

## 源文件

| 规则 | 说明 |
| --- | --- |
| 扩展名 | `.vs` |
| 编码 | UTF-8。可以带 BOM，`viso fmt` 会去掉它 |
| 换行 | LF 或 CRLF，格式化后统一为 LF |
| 缩进 | Tab 算作空白，格式化时转成 4 个空格 |
| 禁止 | 字符串和注释之外的 NUL 字符 |
| 文件头 | 不需要。语言版本来自 `Viso.toml`，模块路径来自文件在 `src/` 下的路径 |

诊断中的位置可以按 Unicode Scalar、UTF-8 字节和 UTF-16 码元三种坐标查询，编辑器和语言服务器的列号因此一致。

## 空白与注释

空白只有空格、Tab、换行（LF）和回车（CR）四种。字符串和注释之外出现其他 Unicode 空白字符时，按不可见字符报告（`E1209`）。

```vs
// line comment, to the end of the line

/* block comment;
   /* they nest */ */

/// doc comment for the declaration that follows

//! doc comment for the module
```

| 写法 | 含义 |
| --- | --- |
| `// …` | 单行注释 |
| `/* … */` | 块注释，可嵌套。未闭合报 `E1202` |
| `/// …` | 下一个声明的文档，作为元数据留给工具使用 |
| `//! …` | 模块的文档 |

## 标识符

```text
identifier       = normal_identifier | raw_identifier ;
normal_identifier = xid_start, { xid_continue } ;
raw_identifier   = "r#", xid_start, { xid_continue } ;
xid_start        = "_" | Unicode_XID_Start ;
xid_continue     = "_" | Unicode_XID_Continue ;
```

- 标识符支持 Unicode（XID），按 NFC 规范化之后比较。两个声明只在规范化之前不同，报 `E1101`。
- 混用多种文字、看起来像别的词的标识符（比如 `pаy` 里的西里尔字母 `а`）会给出 `E1102` 警告。`café`、`名前かな`、`ユーザーID` 这类正常组合不会报。
- 原始标识符 `r#type` 让你用严格关键字的拼写命名。实际上很少用到，见[标签位置](#标签位置与绑定位置)。

| 名称类别 | 约定 | 示例 |
| --- | --- | --- |
| 模块、值、属性、state、函数 | `snake_case` | `user_name`、`load_profile` |
| 类型、component、system、trait | `UpperCamelCase` | `TodoRow`、`LoadState` |
| 常量 | `UPPER_SNAKE_CASE` | `MAX_ITEMS` |

## 关键字

关键字区分大小写，分两层。库不能新增关键字。

### 严格关键字

永远是关键字，不能用作任何绑定名或声明名（`E1301`）。

```text
import export as
component system record enum trait impl type
implements where for
fn action task const native shader
let mut return break continue
if else match while loop in
true false None self Self dyn await
```

### 保留字

同样是严格关键字，但没有任何语法使用它们。保留它们是为了让编译器给出明确的错误，例如写 `child` 会得到 `E3001`。

```text
child store merge extend inherit class
macro unsafe extern static yield try
```

### 上下文关键字

这些词按普通标识符词法化，只在固定位置才起关键字作用。在其他位置，包括所有绑定位置，它们都是普通名字：`let move = 1`、`state: s`（名为 `state` 的属性）和 `emit(x)`（普通调用）都合法。

```text
input state computed event slot effect resource view
style theme requires capability
on capture bubble emit transaction start move
when run cleanup success error cancelled
node bind using preserve key
load policy scope
vertex fragment compute uniform instance varying texture sampler
```

| 位置 | 识别为关键字的形式 |
| --- | --- |
| 语句或表达式开头 | `emit name`、`start name`、`transaction {`、`move \|` |
| 顶层声明开头 | `style Name`、`theme Name` |
| component 或 system 成员开头 | `input` / `state` / `computed` / `event` / `effect` / `resource` 后跟名字；`view {` |
| 节点成员开头 | `node name :`、`on name`、`on capture` / `on bubble`、`bind name`、`slot` |
| View 控制流 | `if` 头部之后的 `preserve "…"`；View `for` 里的 `key` |
| resource 主体 | `load =`、`key =`、`policy =`、`scope =` |
| `start` 主体 | `policy =`、`success (`、`error (`、`cancelled {` |
| effect | `when (`、`run`、`cleanup {` |
| 可调用项签名末尾 | `requires {` |
| 双向绑定 / style | `bind` 之后的 `using`；style 条目开头的 `when` |
| shader 成员 | `uniform` / `instance` / `varying` / `texture` / `sampler` 后跟名字；`vertex (`、`fragment (`、`compute (` |

`capability` 留给 Schema 使用，目前没有自己的语法。

### 标签位置与绑定位置

- **标签位置**接受任意标识符或关键字，不需要 `r#`：`.` 或 `?.` 之后的成员名、`::` 之后的路径段、record 字段名与字段标签、具名参数标签、attribute 参数标签、属性路径、enum variant 名。所以 `token.type`、`Token::match`、`record Rule { type: String }` 都合法。
- **绑定位置**（`let`、参数、pattern 绑定、闭包参数、import 别名以及所有声明名）可以用上下文关键字，不能用严格关键字（`E1301`）。
- record 字段简写（`User { id }`）同时也是对绑定的引用，因此按绑定位置的规则处理。

### 不是关键字的词

- `theme` 和 `env` 是普通名字，绑定到注入的上下文：`theme` 在 view、style 和 theme 中可读，`env` 只在 view 中可读，在别处读取报未解析（`E2001`）。
- `viso` 是标准库的根模块。
- `Bool`、`I64`、`F32`、`String` 等内建类型是 prelude 中的名字，不是关键字。
- `i32`、`f32`、`dp`、`ms` 等后缀紧贴数字时属于数值字面量的一部分。

## 分隔符与运算符

```text
Delimiters:  ( ) { } [ ] , ; : :: @
Operators:   = += -= *= /= %= &= |= ^= <<= >>=
             + - * / %   ! ~   & | ^ << >>
             == != < <= > >=   && || ??
             . ?. ?   .. ..=   -> =>   <=>
```

| Token | 用途 |
| --- | --- |
| `:` | 类型标注、具名节点的类型、record 字段、具名参数，以及 view 和 style 中的属性绑定 |
| `=` | 行为代码中的赋值、初始化，以及配置项（`load = …`、`policy = …`） |
| `::` | 只用于路径 |
| `=>` | 只用于 `match` 分支，不能用于事件处理器 |
| `<=>` | 只用于双向绑定 |

不存在 `:=`、`+:`、`<:`、`>:`、`^:`。

## 换行与分号

*条目*指声明、成员、属性绑定、事件处理器、语句和 view 结构项。条目在语法上完整后，换行即结束它；同一行写多个条目时用 `;` 分隔。

```vs
state count = 0
let mut i = 0; let mut j = 1
count += 1
Text(label) { font_size: 13sp; color: theme.colors.muted }
```

- 条目还不完整时会延续到下一行：`let x =` 或 `if ready` 之后的换行只是空白。
- 同一行的两个条目之间必须写 `;`（否则报 `E1404`），以 `}` 结尾的条目之后除外：`Row { Button("A") Button("B") }`。
- `( )` 和 `[ ]` 内的换行都是空白。record 表达式的 `{ }` 中，换行和 `,` 一样分隔字段。
- 下一行以这些 Token **开头**时，延续上一行：`.` `?.` `?` `::` `,` `:` `=` 及所有复合赋值，`->` `=>` `as` `else`，以及不能作前缀的二元运算符（`* / % << >> & | ^ == != < <= > >= && || ?? .. ..=`）。
- 以 `+`、`-`、`(`、`[`、`{` 开头的行开始一个新条目。因此调用、下标、record 和节点主体的左括号必须与前面的部分写在同一行。
- `return`、`break` 后紧跟换行时不带值。
- `match` 分支以换行或 `,` 分隔。
- 行尾或 `}` 前的 `;` 是多余的，`viso fmt` 会删掉。

```vs
let total = base
    + tax          // starts with `+`: a NEW item, not a continuation
let total = base +
    tax            // continues: the first line was incomplete
let query = text
    .trim()          // starts with `.`: continues
    .to_lowercase()
```

::: warning 注意
上面第一个 `total` 其实是两个条目：`let total = base` 和一个孤立的 `+ tax`。折行时把二元 `+`、`-` 留在行尾。
:::

## 整数字面量

```text
integer_literal = decimal | "0x" hex | "0o" octal | "0b" binary , [ integer_suffix ] ;
integer_suffix  = "i8" | "i16" | "i32" | "i64" | "u8" | "u16" | "u32" | "u64" ;
```

```vs
42
1_000_000
0xFFu8
0o755
0b1010_0101
7i32
```

- `_` 只能夹在两个数字之间：不能紧跟前缀、不能在末尾、不能连续（`E1206`）。
- 无后缀整数的类型由上下文决定；没有上下文时为 `I64`（shader 中为 `I32`）。
- 常量超出目标类型范围是编译错误，不会截断。
- 正负号始终是一元运算符，不属于字面量。

## 浮点字面量

```text
float_literal = digits, ".", digits, [ exponent ], [ float_suffix ]
              | digits, exponent, [ float_suffix ] ;
exponent      = ( "e" | "E" ), [ "+" | "-" ], digits ;
float_suffix  = "f32" | "f64" ;
```

```vs
let host_default = 1.25      // F64
let shader_value: F32 = 1.25 // typed straight to F32
let explicit = 1.25f32
let big = 6.02e23
```

- 小数点两侧都要有数字：写 `0.5` 和 `1.0`，不能写 `.5` 或 `1.`。所以 `1..2` 总是词法化为区间。
- 没有十六进制浮点。`NaN` 和无穷大由库常量提供，不是字面量。
- 无后缀浮点数的类型由上下文决定；没有上下文时为 `F64`（shader 中为 `F32`）。
- 没有 `Float` 类型：在任何写类型的位置写它都报 `E2101`，请用 `F32` 或 `F64`。
- 后缀必须紧贴数字，前面不能有空白。

## 字符串与字符字面量

```vs
"hello"
"line 1\nline 2"
"unicode: \u{1F680}"
"Count: {count}"
r"no escapes here"
r#"contains "quotes""#
'a'
'\n'
'🚀'
```

| 转义 | 含义 |
| --- | --- |
| `\\` `\"` `\'` | 反斜杠、双引号、单引号 |
| `\n` `\r` `\t` `\0` | 换行、回车、Tab、NUL |
| `\xNN` | 恰好两位十六进制，只能是 U+0000 到 U+007F |
| `\u{H…}` | 1 到 6 位十六进制，不超过 U+10FFFF，不能是代理项 |

- 普通字符串和字符字面量不能跨行，换行要写 `\n`。未闭合的字符串报 `E1201`，非法转义报 `E1205`。
- 原始字符串 `r"…"`、`r#"…"#`、`r##"…"##` 不处理转义。`#` 最多 255 个（超出报 `E1210`），结束定界符的 `#` 数量必须相同。
- `Char` 在转义解码后必须恰好是一个 Unicode Scalar Value（`E1208`）。

### 字符串插值

普通字符串中的 `{ 表达式 }` 是一个"洞"：表达式求值后转成文本拼进去。连写两个大括号表示字面大括号。

```vs
"{user.name} has {items.len()} items"
"{n / 10}.{n % 10}s"
"{if done { "done" } else { "open" }}"
"literal braces: {{ and }}"
```

- 洞里是一个完整的表达式（调用、`if`、`match`、嵌套字符串都可以），不能为空，也不能换行。
- 值的类型必须可显示，否则报 `E2108`。`Bool`、所有整数和浮点类型、`Char`、`String`、`Dp` / `Px` / `Sp` / `Em` / `Percent`、`Duration`、`Angle`、`Frequency` 可以显示；record、enum、`Option`、`List`、`Color`、`MixedLength` 不行，需要自己转成文本，比如用 `match`。
- 没有格式说明符，也不读取 Locale。数字、日期的本地化格式和语序交给 `tr(...)`。
- 含洞的字符串是 `String` 类型的表达式，不是字面量，所以不能出现在要求字面量的位置：import 路径、attribute 参数、`asset(...)`、`preserve`。
- 原始字符串和字符字面量不做插值。

::: tip 提示
在给人看的文本上（`Text`、`Button`、`semantics.label` 等），洞两边带字面文字的字符串会给出 `E3705` 警告，因为不同语言的语序不同。请改用 `tr("key", name: value)`。只有一个洞的 `"{n}"` 没问题。
:::

## 颜色字面量

```text
#RGB   #RGBA   #RRGGBB   #RRGGBBAA
```

```vs
const BRAND: Color = #2ecc71
const OVERLAY: Color = #00000080
```

- 通道顺序为 RGBA，省略 Alpha 时为 `FF`。
- 值是 sRGB 编码的 `Color`，需要线性值时显式转换。
- 出现非十六进制字符即报错（`E1207`）。

## 单位字面量

数字紧跟单位后缀，就是带类型的量。后缀集合是封闭的：库不能新增单位，未知后缀报 `E1204`。

| 量纲 | 后缀 | 类型 | 说明 |
| --- | --- | --- | --- |
| 逻辑长度 | `dp` | `Dp` | 布局的基准单位 |
| 设备像素 | `px` | `Px` | `1px` = `1 / scale_factor` dp |
| 随字体缩放的长度 | `sp` | `Sp` | 跟随用户的字号设置，相当于 Viso 的 `rem` |
| 相对字号的长度 | `em` | `Em` | 节点解析后的字号 |
| 百分比 | `%` | `Percent` | 比例：`50%` 即 `0.5` |
| 时间 | `ns` `us` `ms` `s` `min` | `Duration` | |
| 角度 | `deg` `rad` `turn` | `Angle` | |
| 频率 | `hz` `khz` | `Frequency` | |

`Dp`、`Px`、`Sp`、`Em`、`Percent` 合称**长度族**。它们混合运算得到 `MixedLength`，它没有自己的后缀。

```vs
14sp
16dp
1px
1.5em
50%
250ms
5min
90deg
60hz
```

```text
unit_literal = digits, [ ".", digits ], unit_suffix
             | digits, [ ".", digits ], "%" ;
```

- 不能带指数：`1e2dp` 报 `E1203`。`e` 只有后面紧跟数字时才开始指数，所以 `1em`、`1.5em` 总是长度，`1e5` 总是浮点数。
- `%` 只有紧贴数字、且后面是空白、分隔符、运算符或文件结尾时才是百分号后缀。`50%3` 和 `50 % 3` 都是取模；`100%-8dp` 和 `100% - 8dp` 都是百分比减长度。

::: info 说明
在 Rust 的 `ui!`、`component!` 宏里，Rust 自己的词法分析器会拒绝 `1em`。`em` 长度请写在 `.vs` 文件中。
:::

### 量纲运算

对任一量纲类型 `T`（长度、`Duration`、`Angle`、`Frequency`）：

| 表达式 | 结果 |
| --- | --- |
| `T + T`、`T - T`、`-T` | `T` |
| `T * n`、`n * T`、`T / n`（`n` 为 `F32` 或未定型数值） | `T` |
| `T / T` | `F64` |
| `T == T`、`T < T` 等 | `Bool` |
| `T * T`、`T % T` | 不允许 |

长度族之间：

| 表达式 | 结果 |
| --- | --- |
| 两种不同长度相加减，例如 `100% - 16dp` | `MixedLength` |
| `MixedLength` 加减长度或另一个 `MixedLength`、乘除数值、取负 | `MixedLength` |
| 比较 `MixedLength`，或两个相乘 | 不允许（`E2107`） |
| 长度与非长度量纲混合，例如 `1s + 1dp` | 不允许（`E2103`） |
| `Percent` 加裸数字，例如 `50% + 0.5` | 不允许（`E2107`） |

```vs
let total: Duration = 1s + 250ms
let half_turn: Angle = 180deg
let inset: Dp = 16dp * 2
let content_width = 100% - 2 * inset   // MixedLength
```

```vs
let x: Dp = 10dp + 5px      // E2106: a MixedLength cannot become Dp before layout
let y = 1s + 2dp            // E2103: different quantities
let z = (100% - 8dp) < 200dp // E2107: a MixedLength cannot be compared before layout
```

`MixedLength` 相当于只允许 `+`、`-` 和数乘的 CSS `calc()`：它在布局阶段求值，运行时不做隐式换算。它没有 `min` / `max` / `clamp`，请用 `min_width`、`max_width` 等属性。

### 长度如何解析

所有长度最终解析为 `Dp`：

| 单位 | 解析为 | 依据 |
| --- | --- | --- |
| `1dp` | `1` | — |
| `1px` | `1 / scale_factor` | 窗口的缩放因子 |
| `c sp` | 平台字体缩放曲线在 `c` 处的值（线性平台为 `c × env.text_scale`） | 用户的字号设置 |
| `1em` | 节点解析后的字号 | 节点的 `font_size`，否则继承父节点；根节点取 `theme.typography.base_size`（默认 `14sp`） |
| `1%` | 属性基准的 `0.01` 倍 | 由属性声明（见下表） |

| 属性 | `%` 相对于 |
| --- | --- |
| `width`、`min_width`、`max_width`、水平方向的 padding / margin | 父节点内容盒的可用宽度 |
| `height`、`min_height`、`max_height`、垂直方向的 padding / margin | 父节点内容盒的可用高度 |
| 容器的 `gap` | 容器自身内容盒在该轴上的尺寸 |
| `corner_radius` | 节点自身较短的一边 |
| `font_size` | 父节点解析后的字号 |
| `line_height` | 节点自身解析后的字号 |

没有百分比基准的长度属性不接受 `%`（`E3104`）。`100%` 不等于"占满剩余空间"，那应该写 `width: fill`。参见[布局](/zh/guide/layout)。

### 不支持的 CSS 单位

| CSS | 替代写法 |
| --- | --- |
| `rem` | `sp`，或 `theme.typography.base_size` |
| `vw` `vh` `vmin` `vmax` | 相对父节点的 `%`、`env.window.logical_size` |
| `fr` | Grid 轨道（`Track::fr(1.0)`），见[Widget](/zh/reference/widgets#grid) |
| `ex` `ch` `lh` `cap`、`cm` `mm` `in` `pt` `pc` | 不支持 |

## Bool、Option 与 Result

```vs
true
false
None
Some(42)
Ok(profile)
Err("not found")
Option::Some(theme.colors.accent)
Option::None
```

- `true`、`false`、`None` 是关键字。
- `Some`、`Ok`、`Err` 是普通的 variant 构造器，每个模块都能直接使用；`Option::Some(x)`、`Result::Ok(x)`、`Result::Err(e)` 是完整写法，含义相同。
- `None` 的类型由上下文推断；没有上下文时是类型推断错误。
- 没有 `null`、`undefined`、`nil`。

## 相关诊断

| 代码 | 含义 |
| --- | --- |
| `E1101` | 两个名字在 NFC 规范化后相同 |
| `E1102` | 易混淆的混合文字标识符（警告） |
| `E1201` | 字符串未闭合 |
| `E1202` | 块注释未闭合 |
| `E1203` | 数值格式错误（前缀后的数字不合法、单位带指数等） |
| `E1204` | 未知单位后缀 |
| `E1205` | 非法转义序列 |
| `E1206` | 数字中 `_` 的位置不对 |
| `E1207` | 非法颜色字面量 |
| `E1208` | 字符字面量不是恰好一个字符 |
| `E1209` | 非法或不可见的源码字符 |
| `E1210` | 原始字符串的 `#` 过多 |
| `E1301` | 把严格关键字用作名字 |
| `E1404` | 缺少 Token，例如同一行两个条目之间缺少 `;` |

运行 `viso explain <code>` 查看完整说明，或参见[诊断](/zh/reference/diagnostics)。
