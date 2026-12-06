# 检查与格式化

Viso 在任何东西运行之前就检查你的源码。本页介绍 `viso check`（不构建就找出问题）、`viso fmt`（用唯一的规范格式排版 `.vs` 文件）、`viso explain`（解释某条诊断的含义）以及 `viso schema`（查看某个 widget 接受什么）。

## `viso check`

```bash
viso check
```

```text
checked `my_app`: 1 file, no problems
```

`viso check` 会解析并类型检查每个 `.vs` 文件，解析名字和 import，按 schema 校验属性、事件和 native 调用，检查响应式依赖图、shader、消息目录和资源引用，按构建的方式 lower 每个 view，并校验 `Viso.toml`——全程不运行 Cargo。它快到可以每次保存都跑一遍。

问题会打印在对应行，附上期望的内容，通常还有修复方法：

```text
error[C0006]: `package.version` is required to package
 = note: add `version = "1.0.0"` under `[package]`
```

### 边写边检查 {#check-as-you-work}

```bash
viso check --watch
```

每次改动后重新检查，直到你按 Ctrl-C。编辑器通过[语言服务器](/zh/guide/editor-setup)在你输入时就拿到同样的诊断。

### 针对某个 target 检查 {#check-for-a-target}

```bash
viso check ios
viso check web-dom
```

指定 target 时，`viso check` 按该 target 的构建方式解析配置，并按它的设备具备的输入检查源码：iOS、Android 和 Web 上是触摸，桌面上是键盘、鼠标和手柄。不指定时，检查本机以及 `Viso.toml` 配置了的移动端 target。

`viso check web-dom` 和 `viso check web-hybrid` 还会 lower 页面，并报告 DOM 页面无法表达的东西——比如只能由 GPU 绘制的节点——以及应该改用什么。

### 连 Rust 代码一起检查 {#check-the-rust-code-too}

```bash
viso check --cargo
```

为了保持 `check` 够快，默认不检查 Rust。`--cargo` 会以该 target 的 Rust target、feature 和 profile 运行 `cargo check`，并把它的错误作为带 span 的诊断报告出来。

### 严格的无障碍与本地化检查 {#strict-accessibility-and-localization}

无障碍和本地化方面的问题默认是警告。准备好了就把它们变成错误：

```bash
viso check --a11y strict    # missing labels and roles are errors
viso check --i18n strict    # text shown without `tr`, and literal text, are errors
```

模板在两者下都没有问题，所以新项目从第一天起就可以开着。见[无障碍](/zh/guide/accessibility)和[本地化](/zh/guide/i18n)。

::: tip 提示
在 CI 里：
```bash
viso fmt --check
viso check --a11y strict --i18n strict --json
```
`--json` 把输出变成每行一个 JSON 事件；没有错误时退出码为 `0`，有任何错误为 `1`。
:::

## `viso fmt`

```bash
viso fmt                  # the .vs files of src/ and tests/, and Viso.toml
viso fmt src/app.vs       # one file, or a directory
viso fmt --check          # write nothing; fail when a file is not formatted
viso fmt --simplify       # write each value short first
```

只有一种规范格式，没有可供争论的选项。只有文本真的变了的文件才会被写入。解析失败的文件会被报告并原样保留。

`--check` 时退出码为 `1`，并列出每个需要改动的文件及第一处不同的行——在 CI 里用它。`Viso.toml` 只规范空白；key、值、顺序和注释都保持你写的样子。

`--simplify` 会先把 package 中每个文件的值改成短写法：`Align::center` 写作 `center`，`Border { width: 1dp }` 写作 `{ width: 1dp }`，`CornerRadius::top(16dp)` 写作 `top(16dp)`，提升处的 `Option::Some(640dp)` 写作 `640dp`。每处改写都由编译器验证：会多出错误、或让视图无法挂载的改写保持原样。在编辑器里，语言服务器把这些改写作为 code action 提供。

语言服务器用同样的格式排版，所以编辑器里的保存时格式化和 `viso fmt` 永远一致。

## `viso explain`

每条诊断都有稳定的代码。`viso explain` 说明它为什么出现、怎么修：

```bash
viso explain C0006
```

```text
C0006 required configuration key is missing
config

A key the configuration needs is absent: `[package] name` everywhere, and the keys
a packaging step needs when it runs.

Fix:
  Add the key to `Viso.toml`.

Suggested actions:
  viso config validate
```

```bash
viso explain E3101            # a compiler code
viso explain ENV_LOCK_HELD    # a CLI code
viso explain --list           # every code with its title
```

| 代码族 | 来源 |
|---|---|
| `E####` | 编译器：语法、名字、类型、effect、capability、shader、hot reload |
| `C####` | `Viso.toml` 和 `VISO_*` 环境变量 |
| `CLI_*`、`ENV_*`、`BUILD_*`、`RUN_*`、`TEST_*`、`DEVICE_*`、`PACKAGE_*`、`EXPORT_*`…… | CLI 自身 |

完整列表见[诊断参考](/zh/reference/diagnostics)。

## `viso schema`

view 里能用的任何东西——widget、你自己的组件、native 函数或类型——的类型化接口：

```bash
viso schema Button                 # a widget's properties and events
viso schema Button.text            # one member
viso schema viso::widgets::Button  # by full path
viso schema text::upper            # a native function
viso schema --search text          # every symbol and member whose path contains `text`
viso schema --list widgets         # widgets, components, natives or types
```

你自己的组件也会出现，并附上声明它的文件和行号。加上 `--json` 时，答案是单个 `result` 事件——很适合需要编写 `.vs` 代码的工具和 AI agent。

## 下一步 {#next}

- [测试](/zh/guide/testing)
- [调试](/zh/guide/debugging)，包括 `viso dump`
- [`viso check` 的全部选项](/zh/reference/cli#viso-check)
