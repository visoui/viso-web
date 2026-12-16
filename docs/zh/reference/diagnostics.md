# 诊断

Viso 报告的每个问题——无论出在 `.vs` 源码、`Viso.toml`，还是周边工具里——都带一个稳定的错误码。本页介绍如何读懂一条诊断、如何用 `viso explain` 查看任意错误码的完整说明，并列出所有错误码及其一句话含义。

## 诊断的结构

下面是 state 名拼错时 `viso check` 的输出：

```text
error[E2001]: no value named `clciks` is in scope
 --> src/app.vs:8:28
  |
8 |                 on click { clciks += 1 }
  |                            ^^^^^^
2 |     state clicks = 0
  |           ------ `clicks` is declared here
  = note: did you mean `clicks`?
  = help: replace with `clicks`

checked `my_app`: 1 file, 1 error
```

| 部分 | 含义 |
|---|---|
| `error[E2001]` | 严重级别和稳定错误码。错误码的含义永远不变。 |
| `: no value named …` | 消息，出问题的名字直接写在里面。 |
| `--> src/app.vs:8:28` | 主 span 所在的文件、行和列。 |
| `^^^^^^` | 主 span：准确指出哪里错了。 |
| `------ label` | 相关 span，比如先前的声明或环上的另一个成员。位于其他文件的相关 span 前面会有一行 `::: path:line:column`。 |
| `= note:` | 一行消息之外的补充说明。 |
| `= help:` | 建议的修复。没有修复的 error 会给出 `` = help: run `viso explain <code>` ``。 |
| `checked …` | 汇总行：检查了多少文件、多少 error 和 warning。 |

配置问题的格式完全一样，只是指向 `Viso.toml`：

```text
error[C0004]: unknown key `package.verison`
 --> Viso.toml:4:1
  |
4 | verison = "1.0.0"
  | ^^^^^^^
  = note: did you mean `version`?
```

没有源码位置的问题（比如缺 SDK、命令行写错）只打印标题、说明和下一步要运行的命令：

```text
error[DEVICE_AMBIGUOUS]: several android emulator profiles and no default
 = note: profiles: pixel, tablet
 = note: set a default with `[android] device = "pixel"` in `.viso/local.toml`
 = help: run `viso run android --device pixel`
```

### 修复建议

每条 `help:` 都是一个修复。修复要么带着源码编辑，要么给出一条要运行的命令。源码编辑会标明能否无人值守地直接应用：

| Applicability | 含义 |
|---|---|
| `machine-applicable` | 一定是你想要的；工具可以不经确认直接应用。 |
| `maybe-incorrect` | 合理的猜测（比如最相近名字的建议），需要人来确认。 |

在编辑器里，language server 会把每个修复作为 code action 提供。参见[检查代码](/zh/guide/checking)。

## 严重级别

| 级别 | 效果 |
|---|---|
| `error` | 构建无法继续。`viso check` 以 `1` 退出。 |
| `warning` | 会报告，但不会让命令失败，也不改变退出码。 |
| `note` | 提示信息，比如一次游戏编辑走的是哪一层重载。 |

每个编译器错误码都有默认级别，见下方各表。无障碍和本地化相关的发现默认是 warning，可以这样提升为 error：

```bash
viso check --a11y strict   # E3704 and E3708 become errors
viso check --i18n strict   # E3705 becomes an error, and literal text is reported too
```

## 诊断从哪里来

| 来源 | 时机 |
|---|---|
| `viso check` | 不构建，直接解析、类型检查并 lower 每个 `.vs` 文件，同时校验 `Viso.toml`。 |
| `viso check --cargo` | 另外运行 `cargo check`，报告其错误及 Rust 错误码（`E0308` 等）。 |
| `viso build`、`viso run` | 每次构建前做同样的检查。 |
| dev session | 被拒绝的 hot reload 编辑会保留最后一个正确的版本，并打印拒绝它的错误码。 |
| 运行中的 app | stage 为 `runtime` 的错误码（预算超限、算术故障、capability 被拒）在 app 运行时产生。 |
| language server | 边写边给出与 `viso check` 相同的诊断。 |

```bash
viso check                 # the project's .vs sources and Viso.toml
viso check ios             # as built for iOS
viso check --watch         # again after every save
```

在 `viso run` 中，被拒绝的编辑只打印一行，app 继续运行最后一个正确的版本：

```text
✗ src/app.vs candidate       kept r41   E2001
```

所有命令见 [CLI 参考](/zh/reference/cli)。

## `viso explain`

`viso explain` 会说明某个错误码为什么出现、给出一个触发它的例子，并告诉你怎么修。它不需要项目，接受任何错误码：编译器的、配置的或 CLI 的，不区分大小写。

```bash
viso explain E3101
viso explain C0006
viso explain ENV_LOCK_HELD
viso explain --list        # every code with its title
```

```text
E3101 Unknown Property
error, compiler, view

A node binds a property that its type's schema does not declare. Widgets expose a fixed schema, user components expose their `input`s, parent-provided properties such as `grid.row` come from the parent container; any other name is rejected. The usual cause is a misspelling, and the diagnostic suggests the nearest known name. In a `style`, a property that is not styleable is reported the same way.

Example:
    component A {
        view {
            Text("a") { opacty: 0.5 }
        }
    }

Fix:
  Use a property the schema declares (often the suggested spelling); query the schema to see every property of the type.

    Text("a") { opacity: 0.5 }

Suggested actions:
  viso schema <Component>
  viso schema <Component> --json
```

第二行依次是默认级别（仅编译器错误码有）、由谁产生（`compiler`、`config` 或 `cli`）以及编译阶段。保留的错误码会注明 `reserved: specified, not raised yet`。

未知的错误码会以 `EXPLAIN_UNKNOWN` 失败，并提示最相近的错误码。像 `E0308` 这样的 Rust 编译器错误码会被识别出来，并提示你运行 `rustc --explain E0308`。

## JSON 输出

加上 `--json` 后，每个命令都向 stdout 写 JSON Lines。每条诊断是一个 `diagnostic` 事件，编译器、配置和 CLI 的错误码格式相同。下面是拼错 `width` 时那条 `E3101` 的 payload（已格式化）：

```text
{
  "schema_version": "1.0",
  "severity": "error",
  "code": "E3101",
  "message": "`Column` has no property `widht`",
  "primary": {
    "file": "src/app.vs", "byte_start": 85, "byte_end": 90,
    "line": 6, "column_utf16": 13, "end_line": 6, "end_column_utf16": 18
  },
  "related": [],
  "expected": [],
  "actual": null,
  "notes": ["did you mean `width`?"],
  "fixes": [{
    "title": "replace with `width`",
    "applicability": "maybe-incorrect",
    "edits": [{ "file": "src/app.vs", "byte_start": 85, "byte_end": 90, "replacement": "width" }]
  }]
}
```

`viso explain <code> --json` 返回一个 `result` 事件，payload 包含 `code`、`producer`、`severity`、`stage`、`title`、`explanation`、`example`、`example_kind`（`source` 或 `text`）、`fix`、`fixed` 和 `suggested_commands`，保留的错误码另有 `reserved: true`。每次运行的最后一个事件都是带退出码的 `summary`。

## 错误码分类

| 分类 | 产生者 | 涵盖 |
|---|---|---|
| `E1xxx` | 编译器 | 语言版本、标识符、字面量与 token、关键字、语法 |
| `E2xxx` | 编译器 | 名字、类型、trait 与泛型、pattern、closure、effect、capability、key |
| `E3xxx` | 编译器 | view：property、event、slot、`for` 的 key、style、无障碍、本地化、资源 |
| `E4xxx` | 编译器 | task 与 `await`、effect 与响应式环、resource、`start` |
| `E5xxx` | 编译器 | hot reload 与稳定身份 |
| `E6xxx` | 编译器 | native 声明与 capability |
| `E7xxx` | 运行时 | 执行与内存预算、算术与索引故障 |
| `E8xxx` | 编译器 | shader |
| `E9xxx` | 编译器 | 游戏：system、simulation、持久化、输入、音频 |
| `C0xxx` | 配置 | `Viso.toml`、profile、`VISO_*` 变量、target、workspace |
| `CLI_*`、`ENV_*` 等 | CLI | 工具本身：环境、构建、打包、设备、测试 |

在同一个编译器分类里，第二位数字进一步细分主题：`E31xx` 是 property 绑定，`E32xx` 是 event，`E35xx` 是 slot，依此类推。`E0xxx` 段的错误码属于 Rust，不属于 Viso。

## 编译器错误码

保留的错误码已经有规范定义，但目前还不会产生。

### E1 — 词法与语法

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E1001 | error | manifest | `Viso.toml` 里的 `language` 版本不是当前编译器实现的版本。 |
| E1101 | error | resolve | 两个声明的名字只在 Unicode 规范化形式上不同。 |
| E1102 | warning | lex | 标识符混用了外形相近的文字，比如拉丁单词里夹着西里尔字母 `а`。 |
| E1201 | error | lex | 字符串、raw string 或字符字面量没有闭合。 |
| E1202 | error | lex | `/*` 注释一直到文件末尾都没有闭合。 |
| E1203 | error | lex | 数值字面量格式错误。 |
| E1204 | error | lex | 数字后缀不是已知的单位或数值类型。 |
| E1205 | error | lex | 字符串或字符里有未定义或格式错误的转义。 |
| E1206 | error | lex | 数字分隔符 `_` 不在两个数字之间。 |
| E1207 | error | lex | 颜色字面量不是 `#` 加 3、4、6 或 8 位十六进制数。 |
| E1208 | error | lex | 字符字面量不是恰好一个字符。 |
| E1209 | error | lex | 源码中有不能出现在 Viso 文本里的字符。 |
| E1210 | error | lex | raw string 的 `#` 定界符超过 255 个。 |
| E1301 | error | parse | 把 `fn`、`type` 等严格关键字用作名字。 |
| E1401 | error | parse | `(`、`[` 或 `{` 没有闭合。 |
| E1402 | error | parse | `)`、`]` 或 `}` 没有对应的开定界符。 |
| E1403 | error | parse | 此处的 token 无法开始任何声明、成员或语句。 |
| E1404 | error | parse | 缺少必需的 token，比如 `=`、`:`，或同一行两项之间的 `;`。 |
| E1405 | error | parse | 此处需要一个表达式。 |
| E1406 | error | parse | 嵌套超过 256 层。 |
| E1407 | error | parse | 单个文件的有效 token 超过 2^20 个。 |

### E2 — 名字、类型与 effect

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E2001 | error | resolve | 名字在作用域里找不到对应的东西。 |
| E2002 | error | resolve | 一个名字对应多个声明。 |
| E2003 | error | resolve | 值的初始化相互依赖成环。 |
| E2004 | error | parse | 表达式里的泛型实参需要 turbofish（`::<T>`）或 `const` 标记。 |
| E2005 | error | resolve | 可挂载的源文件没有声明 component。 |
| E2006 | error | resolve | 源文件声明了多个 component，却没说明挂载哪一个。 |
| E2101 | error | resolve | 没有 `Float` 类型；请用 `F32` 或 `F64`。 |
| E2102 | error | type | 不是无损拓宽的数值转换必须显式写出。 |
| E2103 | error | type | 表达式的类型与所在位置期望的不符。 |
| E2104 | error | type | `state` 的初始化读取了在它之后声明的 state、`computed` 或 `resource`（直接或经 `fn`）。 |
| E2105 | error | type | computed 值相互依赖成环，或依赖自身（直接或经调用的 `fn`）。 |
| E2106 | error | type | `100% - 8dp` 这类 `MixedLength` 在布局前不能定型为具体单位。 |
| E2107 | error | type | 这种长度运算在布局前没有意义。 |
| E2108 | error | type | 字符串插值的洞里放了没有 `Display` 的类型。 |
| E2109 | error | type | 长度除以常量 0。 |
| E2110 | error | type | 赋值目标不是 `state`、`let mut`、`mut` 参数或以它们为根的路径。 |
| E2111 | error | type | 在提供 `env`、`theme` 或 `tr` 的作用域之外读取它们。 |
| E2112 | error | type | 编译期求值的 native 或 tick 时长参数拒绝了实参。 |
| E2113 | error | type | 嵌套 `Option`（保留：已撤销，`Option<Option<T>>` 是普通类型）。 |
| E2201 | error | type | 泛型实参不满足 trait bound，或 `impl` 与其 trait 不符。 |
| E2202 | error | type | 同一类型上有两个 trait impl 都能适用。 |
| E2203 | error | type | 泛型实例化超出深度、数量或规模限制。 |
| E2301 | error | type | `match` 没有覆盖所有值。 |
| E2302 | warning | type | 某个 match 分支已被前面的分支完全覆盖，永远不会执行。 |
| E2303 | error | type | `let`、`for` 或 closure 参数的 pattern 可能匹配失败。 |
| E2401 | error | type | 无法推断 closure 的参数类型。 |
| E2501 | error | effect | 这种函数体里不允许这次调用。 |
| E2502 | error | effect | view 或 computed 值里有副作用。 |
| E2601 | error | effect | 调用需要调用方不具备的 capability。 |
| E2701 | error | type | resource 或 view `for` 的 key 类型不能作为 `StableKey`。 |
| E2702 | error | runtime | 带 key 的 `for` 有两行 key 相同（保留）。 |
| E2801 | error | parse | `if`/`while`/`for`/`match` 头部的 record 表达式需要加括号。 |
| E2802 | error | parse | 非结合运算符被链式使用，如 `a < b < c`。 |
| E2803 | error | type | `break`、`continue` 或 `return` 出现在不允许的位置。 |

### E3 — View

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E3001 | error | view | `child` 在 view 中是保留字。 |
| E3002 | error | view | 必须产生一个根节点的 view 块产生了零个或多个（保留）。 |
| E3003 | error | view | 节点有直接子项，但它的类型没有 default slot。 |
| E3101 | error | view | 节点绑定了其类型未声明的 property。 |
| E3102 | error | view | 同一节点或 style 中同一 property 绑定了多次。 |
| E3103 | error | view | 在不支持双向绑定的 property 上用了 `bind`。 |
| E3104 | error | view | 百分比长度用在没有 percent basis 的 property 上。 |
| E3105 | warning | view | 运行时布局中，百分比长度没有确定的参照长度。 |
| E3106 | warning | view | 运行时长度解析为无穷或 NaN。 |
| E3107 | error | view | `bind` 右侧不是可写的 state lens。 |
| E3108 | error | view | grid 的 `areas` 或子节点的 `grid.*` 不指向任何单元格。 |
| E3109 | error | view | 主属性位置不对、重复或声明有误。 |
| E3201 | error | view | 事件处理用了已删除的箭头语法 `on event => …`。 |
| E3202 | error | view | handler 指向节点没有的 event，或 `emit` 与其 event 不符。 |
| E3301 | error | view | `preserve` 的名字不是组件内唯一的静态字符串。 |
| E3401 | error | view | view 里的 `for` 没有 `key`。 |
| E3402 | warning | view | 带有逐项状态的重复内容没有稳定的 key。 |
| E3501 | error | view | 填充了组件没有的 slot。 |
| E3502 | error | view | slot 被多次放置或填充，或含义不唯一。 |
| E3701 | error | view | `@bindable` input 与其 event 配对错误。 |
| E3702 | error | view | 父节点提供的 property（`grid.*`、`stack.*`、`absolute.*`）写在了父节点不提供它的节点上。 |
| E3703 | error | view | `transition` 指向不可动画的 property，或类型不符。 |
| E3704 | warning | view | 可交互节点没有 role 或可访问名称。 |
| E3705 | warning | view | 可本地化文本用拼接或字面格式化构造。 |
| E3706 | error | view | `tr` 的 key 或参数与消息目录不符，或消息目录本身有错。 |
| E3707 | error | view | `VirtualList` 的 item template 用法错误。 |
| E3708 | warning | view | 可交互节点无法用键盘操作。 |
| E3709 | error | view | 运行时尚未支持的 property 被设了非默认值（保留）。 |
| E3710 | error | view | `@styleable` 或 `@selector` 用法错误。 |
| E3711 | error | view | view 的某部分无法 lower 成运行时能挂载的东西。 |
| E3712 | error | view | `@migrate` 函数声明有误。 |
| E3713 | error | view | `asset("…")` 路径非法、文件不存在或类型不受支持。 |
| E3714 | error | view | `@shared` state 无效：位置不对、缺少 key、同一 key 两种类型，或共享 state 的组件放在了另一个组件的视图里。 |

### E4 — 异步、响应式与 resource

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E4101 | error | async | 在 `task` 之外使用 `await`。 |
| E4102 | error | async | task 在挂起之后读取可变 state。 |
| E4201 | error | effect | effect 读取了不在 `when (…)` 列表里的值。 |
| E4202 | error | runtime | 一帧之内 state 更新不断相互触发。 |
| E4203 | error | effect | effect 的 `run` 策略与其依赖不匹配。 |
| E4204 | error | runtime | 布局与自适应环境在一帧之内无法稳定。 |
| E4301 | error | resource | `resource` 缺少 `load` 或 `key`，或重复出现。 |
| E4302 | error | resource | resource 或 task 的 policy 非法、重复或冲突。 |
| E4401 | error | async | `start` 或 resource 的 `load` 调用的不是 task。 |
| E4501 | error | async | 启动的 task 没有所属的组件实例。 |

### E5 — Hot reload 与身份

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E5101 | warning | hot_reload | 重载时 state 的值无法转换成新类型，被重置。 |
| E5102 | error | hot_reload | 新构建中两个 state 声称同一个稳定身份；重载被拒绝。 |
| E5103 | note | hot_reload | 一次游戏编辑所走的重载层级及其背后的改动。 |
| E5104 | error | resolve | 同一模块里两个声明的 `@stable("id")` 相同。 |
| E5105 | error | resolve | `@sensitive` 不在组件的 `state` 上。 |

### E6 — Native 与 capability

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E6101 | error | native | native 声明与 native schema 不符。 |
| E6102 | error | native | native 值的使用违反了其所有权或线程域。 |
| E6103 | error | runtime | native 需要的 capability 未被授予。 |
| E6104 | error | native | 正在构建的目标平台上没有该 native 的实现。 |

### E7 — 运行时故障

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E7101 | error | runtime | behavior 调用超出指令数、调用深度或 native 调用预算。 |
| E7102 | error | runtime | behavior 代码超出内存预算。 |
| E7103 | error | runtime | 整数溢出、除以零或移位越界。 |
| E7104 | error | runtime | 列表索引越界。 |
| E7105 | error | runtime | 函数根本无法运行，比如缺少函数体、native 或必需的 input。 |
| E7106 | error | runtime | native 函数返回错误或 panic。 |

### E8 — Shader

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E8101 | error | shader | shader 使用了仅限 host 的类型。 |
| E8102 | error | shader | shader 使用了 `F64`；shader 只用 32 位类型计算。 |
| E8103 | error | shader | shader 里的循环没有静态上限。 |
| E8104 | error | shader | uniform 或 instance 成员没有 GPU buffer layout。 |
| E8105 | error | shader | 使用了 shader 子集之外的构造，比如 closure 或递归。 |
| E8106 | error | shader | render shader 违反入口、builtin 或 varying 的阶段规则。 |
| E8107 | error | shader | `ShaderView` 或节点 `paint` 使用的 brush shader 违反 brush profile。 |

### E9 — 游戏与 simulation

| 错误码 | 级别 | 阶段 | 含义 |
|---|---|---|---|
| E9101 | error | simulation | `@before`/`@after` 给 system 排出了环。 |
| E9102 | error | runtime | 一个 fixed tick 超出指令或 native 调用预算。 |
| E9103 | error | simulation | simulation 代码访问了本地或表现层状态。 |
| E9104 | error | simulation | simulation 代码使用了非确定性来源。 |
| E9105 | error | simulation | simulation state 的类型无法做快照。 |
| E9106 | error | simulation | `@persist` state 无效：key 重复、类型不可持久化或位置不对。 |
| E9107 | warning | simulation | 输入动作缺少目标设备的绑定。 |
| E9108 | error | simulation | `AudioProcess` hook 在实时线程上阻塞或分配内存。 |
| E9109 | error | simulation | `system` 声明了 UI 成员、调用了 `start` 或 `tr`。 |
| E9110 | error | simulation | `@probe` 不在 system 的 simulation `state` 上。 |
| E9111 | error | runtime | 持久化 state 加载、转换或写入失败。 |
| E9112 | error | simulation | `@query` 函数声明有误。 |
| E9113 | error | runtime | 回滚会话中的插件或物理引擎无法逐 tick 保存状态。 |
| E9114 | error | runtime | 多人会话的构建没有声明 `[simulation] net` 模型。 |
| E9115 | error | simulation | `@every(n)` 用法错误。 |
| E9116 | error | runtime | `[simulation] physics` 指定的物理引擎没有安装。 |

## 配置错误码

配置错误码来自读取 `Viso.toml`、`VISO_*` 环境变量和命令的 target。级别取决于产生的位置，大多数是 error。用 `viso config validate` 可以单独检查 manifest，所有 key 见 [`Viso.toml`](/zh/reference/viso-toml)。

| 错误码 | 含义 |
|---|---|
| C0001 | 当前目录及所有上级目录都没有 `Viso.toml`。 |
| C0002 | `Viso.toml` 存在但无法读取。 |
| C0003 | `Viso.toml` 不是合法的 TOML。 |
| C0004 | 未知的 key，通常是拼写错误；会提示最接近的 key。 |
| C0005 | 值的 TOML 类型不对。 |
| C0006 | 缺少必需的 key，比如 `[package] name` 或打包所需的 key。 |
| C0007 | 值不在允许的集合或范围内。 |
| C0008 | 不能在 release 或 shipping profile 中开启 hot reload。 |
| C0009 | 未知的构建 profile。 |
| C0010 | `VISO_*` 环境变量无法解析。 |
| C0011 | 当前构建或本机不提供这个 target。 |
| C0012 | workspace 成员没有 `Viso.toml`。 |
| C0013 | 链接包的平台片段（`Info.plist`、`manifest.xml` 等）读不出来。 |
| C0014 | 两个平台片段对同一项的声明不一致。 |

## CLI 错误码

CLI 自己的错误码按失败的对象命名，每个错误码对应唯一的退出码。

| 退出码 | 含义 |
|---|---|
| `0` | 成功。 |
| `1` | 源码、配置或测试失败：诊断、未满足的断言、快照不符。 |
| `2` | 命令行写错了。 |
| `3` | 环境缺东西：SDK、工具、设备；或者锁被占用。 |
| `4` | 构建失败。 |
| `5` | 运行失败：app 崩溃，或测试 runner 崩溃。 |
| `6` | 打包、签名或导出失败。 |
| `7` | 内部或协议故障。 |
| `130` | 被中断。 |

### 用法与内部

| 错误码 | 退出码 | 含义 |
|---|---|---|
| CLI_USAGE | 2 | 命令行无法解析，或要求了命令不支持的事。 |
| INTERNAL_PANIC | 7 | CLI 自身出错，这是 Viso 的 bug。 |

### 环境

| 错误码 | 退出码 | 含义 |
|---|---|---|
| ENV_CURRENT_DIR | 3 | 无法读取当前目录。 |
| ENV_STDOUT | 3 | 无法写标准输出。 |
| ENV_SOURCE_UNREADABLE | 3 | 命令需要的源文件无法读取。 |
| ENV_CARGO_MANIFEST | 3 | 项目根目录没有 `Cargo.toml`。 |
| ENV_CARGO | 3 | 无法运行 Cargo。 |
| ENV_NO_EXECUTABLE | 3 | 构建没有产出可执行文件，或产出了多个。 |
| ENV_DEV_CHANNEL | 3 | 无法打开 dev 通道。 |
| ENV_DEVICE | 3 | 模拟器工具链缺失或出错。 |
| ENV_DEVICE_TARGET | 3 | 该 device target 运行在板卡上，不在本机。 |
| ENV_DEPLOY | 3 | 连不上板卡，或无法把 app 拷过去。 |
| ENV_EMULATE | 3 | 本机无法仿真该 device target 的 profile。 |
| ENV_NO_DEV_SESSION | 3 | 项目没有正在运行的 `viso run` 会话，或连不上。 |
| ENV_TAPE_WRITE | 3 | 无法写入录制的 tape。 |
| ENV_TEST_INPUT | 3 | 找不到或读不了测试场景或 tape。 |
| ENV_SNAPSHOT_TARGET | 3 | 本机不能在该 target 上拍快照。 |
| ENV_SNAPSHOT_WRITE | 3 | 无法写入 golden 快照或比较结果。 |
| ENV_LSP | 3 | 找不到 `viso-lsp` 或无法启动。 |
| ENV_DUMP_WRITE | 3 | 无法把 dump 写入 `--out` 文件。 |
| ENV_SOURCE_WRITE | 3 | 命令要改写的源文件无法写入。 |
| ENV_LOCK_HELD | 3 | 另一个 `viso` 进程持有命令需要的锁。 |
| ENV_REMOVE | 3 | 无法删除文件或目录。 |
| ENV_BUILD_WRITE | 3 | 无法写入构建产物。 |
| ENV_TOOL | 3 | 构建需要的工具未安装或无法运行。 |
| ENV_TEST_TARGET | 3 | 该测试域在本机的这个 target 上无法运行。 |
| ENV_RUST_TOOLCHAIN | 3 | 没有安装 Rust，或版本低于 Viso 的要求。 |
| ENV_RUST_TARGET | 3 | 没有安装所需 target 的 Rust 标准库。 |
| ENV_GPU | 3 | 本机没有 Viso 可用的 GPU backend。 |
| ENV_ANDROID_SDK | 3 | 找不到带 NDK、build tools 和 platform 的 Android SDK。 |
| ENV_ANDROID_LIBRARY | 3 | package 声明的 Android 库无法解析或下载。 |
| ENV_ANDROID_LICENSE | 3 | 未接受 Android 组件的许可。 |
| ENV_DOWNLOAD | 3 | 无法下载工具链压缩包或资源包。 |
| ENV_DOWNLOAD_INTEGRITY | 3 | 下载的压缩包与锁定的不一致。 |
| ENV_INSTALL | 3 | 校验通过的压缩包无法解压到位。 |
| ENV_OFFLINE | 3 | 指定了 `--offline`，但有东西需要下载。 |
| ENV_IOS_HOST | 3 | iOS Simulator 只能在 macOS 上运行。 |
| ENV_XCODE | 3 | 没有安装 Xcode，或它不是当前选中的 developer 目录。 |
| ENV_XCODE_LICENSE | 3 | 未接受 Xcode 许可。 |

### 构建、打包与导出

| 错误码 | 退出码 | 含义 |
|---|---|---|
| BUILD_FAILED | 4 | `cargo build` 失败。 |
| BUILD_WEB_NO_FONTS | 4 | web 构建没有打包任何字体，文字画不出来。 |
| BUILD_PACKAGE | 4 | 构建好的 app 无法按其 target 打包。 |
| PACKAGE_SIGNING | 6 | 无法按 `--signing` 的要求签名。 |
| PACKAGE_UNSIGNED | 6 | 包的签名不足以在其他设备上安装。 |
| PACKAGE_ARCHIVE | 6 | 无法生成包或其压缩包。 |
| PACKAGE_UPDATE_KEY | 6 | 更新签名密钥不是项目的密钥。 |
| PACKAGE_UPDATE_UNSIGNED | 6 | 未设置更新签名密钥，包里没有更新条目。 |
| PACKAGE_UPDATE_FEED | 6 | 无法用给出的条目生成更新源。 |
| PACKAGE_SYMBOLS | 6 | 没有工具能把调试符号从程序里拆出来，安装包不带调试符号。 |
| EXPORT_HTML_DYNAMIC_REQUIRED | 1 | 要求了 `--static`，但 view 在运行时会变化。 |
| EXPORT_HTML_GPU_ONLY_NODE | 1 | 只有 Viso 渲染器能画的节点没有 HTML 形式。 |
| EXPORT_SOLID_GPU_ONLY_NODE | 1 | 只有 Viso 渲染器能画的节点没有 SolidJS 形式。 |
| EXPORT_UNSUPPORTED | 1 | view 的某部分没有导出器能写出的形式。 |
| EXPORT_BUDGET | 1 | 导出的 view 超出导出预算的某项限制。 |
| EXPORT_NO_VIEW | 1 | 项目没有可导出的 view。 |
| EXPORT_CONFLICT | 6 | 导出目录里有不是本次导出写的文件，或文件之后被改过。 |
| EXPORT_WRITE | 6 | 无法写入导出结果。 |

### Web target

| 错误码 | 退出码 | 含义 |
|---|---|---|
| WEB_GPU_ONLY_NODE | 1 | `web-dom` 页面里有只有 Viso 渲染器能画的节点。 |
| WEB_DOM_UNSUPPORTED | 1 | view 的某部分在 `web-dom` 页面中没有对应形式。 |
| WEB_DOM_NO_VIEW | 1 | 项目没有用于 `web-dom` 页面的 view。 |
| WEB_HYBRID_NO_ISLAND | 1 | `web-hybrid` 页面的 view 里没有 `Island`。 |

### 运行与测试

| 错误码 | 退出码 | 含义 |
|---|---|---|
| RUN_APP_FAILED | 5 | app 无法启动、崩溃或以失败退出。 |
| RUN_TEST_CRASHED | 5 | 测试 runner 无法启动、崩溃或没有交回报告。 |
| RUN_SNAPSHOT_FAILED | 5 | 无法拍下场景的快照。 |
| RUN_SHEET_FAILED | 5 | 无法绘制游戏场景的帧表。 |
| TEST_INPUT_INVALID | 1 | 测试场景或 tape 无法解析，或与构建不匹配。 |
| TEST_SNAPSHOT_MISMATCH | 1 | 快照与 golden 不一致。 |
| TEST_SNAPSHOT_MISSING | 1 | 快照没有 golden，或 golden 没有对应快照。 |
| TEST_SNAPSHOT_INVALID | 1 | golden 快照或其 sidecar 读不出来。 |
| TEST_EXPECTATION | 1 | 测试断言未满足。 |
| EXPLAIN_UNKNOWN | 1 | 没有这个名字的诊断错误码。 |

### 项目与设备

| 错误码 | 退出码 | 含义 |
|---|---|---|
| NEW_NAME_INVALID | 2 | 包名不被 Cargo 接受。 |
| NEW_PATH_TAKEN | 2 | 项目目录是一个文件，或里面已有文件。 |
| NEW_FRAMEWORK | 2 | `--framework` 路径不是 `viso` crate，也不是包含它的 checkout。 |
| NEW_GIT | 3 | Git 无法把新项目初始化为仓库。 |
| NEW_WRITE | 7 | 无法写入项目文件；没有留下任何残留。 |
| DEVICE_MISSING | 3 | 没有任何模拟器 profile。 |
| DEVICE_UNKNOWN | 2 | `--device` 或配置的默认值指向不存在的 profile。 |
| DEVICE_AMBIGUOUS | 2 | 有多个 profile，且没有默认值。 |
| DEVICE_ID_INVALID | 2 | profile ID 不合法。 |
| DEVICE_EXISTS | 2 | 已有同 ID 的 profile。 |
| DEVICE_SYSTEM | 3 | 没有已安装的系统镜像或 runtime 适合该 profile。 |
| ANDROID_API_UNSUPPORTED | 2 | 该 Android API level 不在 Viso 能安装的范围内。 |
| ANDROID_API_NOT_INSTALLED | 2 | 该 Android API level 没有装在 Viso 的 SDK 里。 |
| ANDROID_API_IN_USE | 2 | 有模拟器 profile 在用要删除的 Android API level。 |
| ANDROID_ADB_FAILED | 3 | `adb` 报告失败。 |
| IOS_RUNTIME_INVALID | 2 | 给出的 iOS runtime 不是版本号。 |
| IOS_RUNTIME_MISSING | 2 | iOS runtime 未安装，且没有要求安装。 |
| IOS_RUNTIME_NOT_INSTALLED | 2 | 已安装的 iOS 模拟器 runtime 里没有给出的版本。 |
| IOS_RUNTIME_IN_USE | 2 | 有模拟器 profile 在用要删除的 iOS runtime。 |
| IOS_RUNTIME_BUNDLED | 2 | 该 iOS runtime 不是 `simctl` 能删除的磁盘镜像。 |

### 开发工具

| 错误码 | 退出码 | 含义 |
|---|---|---|
| DUMP_INPUT | 2 | 传给 `viso dump` 的文件不是项目里的 `.vs` 源文件。 |
| INSPECT_SELECTOR | 2 | 传给 `viso inspect query` 的选择器无法解析。 |
| INSPECT_UNSUPPORTED | 3 | app 的 inspector 无法回答所问的内容。 |
| INSPECT_LINT | 1 | `viso inspect lint` 发现了用户会碰到的问题：没有名字的控件、被截断的文本、对比度不足或互相重叠的控件。 |
| INSPECT_ANSWER_INVALID | 7 | app 的检查结果不完整或无法解码。 |
| PROFILE_APP_GONE | 5 | profile 期间 app 关闭或崩溃。 |
| PROFILE_WRITE | 3 | 无法写入 profile 的 trace。 |
| PROFILE_ANSWER_INVALID | 7 | app 的帧数据不完整或无法解码。 |
| GAME_NOT_RUNNING | 3 | 指定文件挂载的 view 中没有在运行的游戏。 |
| GAME_AMBIGUOUS | 2 | 游戏名匹配到多个已挂载的 view。 |
| GAME_UNKNOWN_STATE | 1 | 游戏中没有这个 system 或 state。 |
| GAME_BUSY | 3 | 游戏正在回放 tape，或已经在录制。 |
| GAME_NO_HISTORY | 3 | 游戏还没有可回放的历史。 |
| GAME_ENDED | 5 | 录制结束前游戏已经结束。 |
| GAME_FAULT | 5 | 录制时 World 没能重新启动。 |
| GAME_BAKE | 1 | 场景没能 bake 成关卡。 |
| GAME_ANSWER_INVALID | 7 | 运行中会话的应答无法解码，或超出 dev 帧大小。 |
