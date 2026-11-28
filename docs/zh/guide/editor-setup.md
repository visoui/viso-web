# 编辑器配置

Viso 有 VSCode 和 Zed 扩展。两者的智能功能都来自 CLI 附带的语言服务器 `viso-lsp`，所以编辑器里的诊断和 `viso check` 报告的完全一样。本页介绍如何配置这两个编辑器，以及其他任何支持 LSP 的编辑器。

## 语言服务器 {#the-language-server}

`viso-lsp` 为 `.vs` 文件提供：

- 边输入边出的诊断——与 `viso check` 相同；
- 补全：widget 的属性和事件、组件成员、局部变量、native 库路径、类型和关键字；
- hover、跳转到定义、查找引用和重命名；
- 应用诊断所建议修复的 code action；
- semantic token；
- 按 `viso fmt` 的格式排版。

安装与 CLI 同一版本：

```bash
cargo install viso-lsp
```

如果 CLI 是从 checkout 安装的，服务器也从同一个 checkout 安装：`cargo install --path viso/crates/lsp`。

`viso lsp --stdio` 会启动它：在 `viso` 旁边或 `PATH` 上找到 `viso-lsp`，把编辑器的 stdin 和 stdout 交给它。服务器缺失或版本与 CLI 不一致时，`viso doctor` 会警告。

## VSCode

这个扩展提供 `.vs` 语法高亮、语言服务器，以及三个查看运行中应用的视图。

::: info 说明
扩展还没有发布到扩展市场，需要从 `viso-ide` 仓库构建：

```bash
cd viso-ide/vscode
npm install
code --extensionDevelopmentPath=$PWD path/to/my_app
```
:::

### Rust 文件 {#rust-files}

在 `.rs` 文件里，扩展还会：

- 高亮 `ui! { … }` 和 `component! { … }` 里的 Viso 代码；
- 在这些代码块里提供补全、hover 和跳转到定义（它们的错误由 rustc 通过宏报告）；
- 把 `view!("app.vs")` 变成指向该文件的链接。

### Viso 视图 {#the-viso-views}

活动栏里的 Viso 容器有三个视图，查看你正在编辑的项目的应用：

| 视图 | 运行 | 显示 |
|---|---|---|
| **Inspector** | `viso inspect tree` | 逐个窗口的节点及其盒子和语义；点击节点打开声明它的 `.vs` 行 |
| **Events** | `viso inspect events` | 输入、焦点以及每个被标记为 dirty 的节点和原因；点击 state 变化打开该 state 的声明 |
| **Profile** | `viso profile` | 每个帧阶段和计数的 p50/p95/max，以及写出的 trace |

默认它们询问本机的 `viso run` session——先用 `viso run` 启动一个，再打开视图。命令有：**Viso: Inspect Tree**、**Viso: Follow Events**、**Viso: Stop Following Events**、**Viso: Profile** 和 **Viso: Restart Language Server**。

### 设置 {#settings}

| 设置 | 默认值 | 含义 |
|---|---|---|
| `viso.server.path` | 空 | 要运行的 `viso-lsp`；为空时运行 `viso lsp --stdio` |
| `viso.cli.path` | 空 | 视图运行的 `viso`；为空时用 `PATH` 上的 `viso` |
| `viso.inspect.target` | 空 | 视图询问的应用：为空是本机的 `viso run` session，填 target（`ios`、`android`、`web-gpu`……）是该 target 的 session，填 `headless` 是无需 session 的 headless 运行 |
| `viso.inspect.scenario` | 空 | `headless` 运行时播放的 `tests/ui/` 下的 UI scenario |
| `viso.profile.seconds` | `5` | **Viso: Profile** 的采样时长 |
| `viso.trace.server` | `off` | 跟踪 LSP 消息：`off`、`messages` 或 `verbose` |

::: tip 提示
把 `viso.inspect.target` 设为 `headless`，`viso.inspect.scenario` 设为你的某个 scenario。这样 Inspector 显示的就是该 scenario 结束时的节点树，以 headless 方式构建运行——检查无障碍标签时特别方便。
:::

## Zed

Zed 扩展为 `.vs` 提供 Tree-sitter 高亮、大纲、括号和缩进，其余一切交给 `viso-lsp`。

安装时先构建语法，再作为开发扩展添加：

```bash
cd viso-ide/tree-sitter-viso
npm install
npx tree-sitter generate
```

然后在 Zed 里运行 **zed: install dev extension**，选择 `viso-ide/zed/`。

Zed 按以下顺序查找服务器：`lsp.viso-lsp.binary.path` 设置，然后是 `PATH` 上的 `viso-lsp`，最后是 `viso lsp`。

::: info 说明
Zed 的扩展无法给它内置的 Rust 语言添加注入，所以 `ui! { … }` 里的 Viso 代码只在 VSCode 里有高亮，Zed 里也没有 `view!("x.vs")` 的链接。只有 LSP 客户端会请求 semantic token 的 Zed 版本，才会在 Tree-sitter 高亮之上叠加 semantic token。
:::

## 其他编辑器 {#other-editors}

任何带 LSP 客户端的编辑器都可以。把 `.vs` 扩展名关联到一种语言，然后这样启动服务器：

```bash
viso lsp --stdio
```

它通过 stdin 和 stdout 说 LSP 协议，日志写到 stderr。

## 下一步 {#next}

- [检查与格式化](/zh/guide/checking)
- [调试](/zh/guide/debugging)：Inspector、Events 和 Profile 视图背后运行的命令
