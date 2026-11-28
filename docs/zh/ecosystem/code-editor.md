# 代码编辑器

`viso-code-editor` 是一个完整的代码编辑器 widget：rope 文档、多光标、撤销历史、语法高亮、折叠、自动换行、inlay hint、查找替换，还能接入语言服务器。可以用来做脚本控制台、配置编辑器，也可以做一整个 IDE。

## 特性 {#what-you-get}

编辑器只绘制屏幕上可见的行。每一行是虚拟列表中的一行，用稳定 id 作 key，所以在视口上方输入时，下方的行只是平移，不会重建。十万行的文件滚动和编辑起来与短文件一样流畅。文本排在等宽网格上，格宽是实测出来的。宽字符和回退字体的字形各占独立的格子，不会错位。

行号栏显示行号、折叠标记和该行最严重的诊断，横向滚动时保持不动。诊断在对应范围下画波浪线，指针停在上面会显示信息。接入语言服务后，还有补全、悬停提示、inlay hint 和跳转到定义。

`.vs` 文件用 Viso 编译器自己的 tokenizer 高亮，颜色和语言永远一致。另外还内置 34 种语言的词法高亮：Rust、C、C++、C#、Java、Kotlin、Swift、Go、Dart、Zig、JavaScript 与 TypeScript（含 JSX）、Python、Ruby、Lua、SQL、JSON、TOML、INI、YAML、Markdown、HTML、XML、CSS、SCSS、shell、GLSL、HLSL、WGSL、Metal、Protobuf 和 patch。标记语言里嵌入的代码会按它自己的语言高亮。

## 添加 {#add-it}

```toml [Cargo.toml]
[dependencies]
viso-code-editor = { version = "0.1", features = ["lsp"] }
```

| Feature | 默认 | 提供 |
|---|---|---|
| `vs` | 开 | 用编译器的 tokenizer 高亮 `.vs` |
| `lsp` | 关 | `LspClient`：通过服务器进程的 stdio 通信的 LSP 客户端，用于桌面系统 |

## 窗口里的编辑器 {#an-editor-in-a-window}

改编自 [examples/code-editor](https://github.com/visoui/viso/tree/main/examples/code-editor)，原示例会打开一个文件，用主修饰键加 S 保存：

```rust [src/main.rs]
use viso::prelude::*;
use viso_code_editor::{EditorSlot, code_editor};

struct Editor {
    text: String,
    slot: EditorSlot,
}

impl Application for Editor {
    fn new(_cx: &mut AppCx) -> Self {
        Editor {
            text: std::fs::read_to_string("src/app.vs").unwrap_or_default(),
            slot: EditorSlot::default(),
        }
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let editor = code_editor(self.text.clone())
            .language(viso_code_editor::lang::for_path("app.vs"))
            .size(Sizing::fill())
            .label("app.vs")
            .handle(&self.slot)
            .on_change(|_ev, session| {
                let _lines = session.doc().line_count();
            });
        cx.flex(
            FlexStyle {
                axis: Axis::Column,
                size: Sizing::fill(),
                ..Default::default()
            },
            |cx| editor.build(cx),
        );
    }
}

fn main() {
    viso::run::<Editor>();
}
```

`lang::for_path` 按文件名选择语言（扩展名，或 `Makefile`、`Cargo.lock` 这样的完整文件名），不认识的就当纯文本。`lang::detect(path, text)` 还会看第一行：`#!` 解释器、XML 声明或 doctype。构建完成后 slot 里存着 `EditorHandle`，在任何处理器里都可以用 `slot.borrow().as_ref().map(|h| h.text())` 读取当前文本。

### 语言服务器 {#a-language-server}

开启 `lsp` feature 后，启动服务器并交给编辑器：

```rust
use std::rc::Rc;
use viso_code_editor::lsp::{LspClient, OpenDocument, file_uri};

let uri = file_uri(&file);
let root = file.parent().map(file_uri);
let client = LspClient::spawn(
    &exe,
    &["--stdio"],
    OpenDocument { root: root.as_deref(), uri: &uri, language: "viso", text: &text },
)?;
let editor = code_editor(text).service(Rc::new(client));
```

示例依次通过 `VISO_LSP`、可执行文件所在目录、`PATH` 查找 `viso-lsp`。诊断显示为波浪线，悬停可看说明，F12 或按住主修饰键点击可跳到声明处。手机和 Web 上不能启动进程，示例在那里会跳过语言服务器。

### 自定义语言 {#your-own-language}

高亮是一套逐行的 token API，块注释这类跨行结构通过行与行之间传递的状态处理：

```rust
use viso_code_editor::highlight::{Language, Token, TokenKind};

struct Ini;

impl Language for Ini {
    fn name(&self) -> &str {
        "INI"
    }

    fn line(&self, _state: u32, line: &str, out: &mut Vec<Token>) -> u32 {
        if line.starts_with(';') {
            out.push(Token::new(line.len(), TokenKind::Comment));
        } else if line.starts_with('[') {
            out.push(Token::new(line.len(), TokenKind::Type));
        }
        0
    }

    fn line_comment(&self) -> Option<&str> {
        Some(";")
    }
}

// code_editor(text).language(std::rc::Rc::new(Ini))
```

要从自己的代码提供补全、悬停、诊断、定义或 inlay hint，就实现 `service::LanguageService`。每个请求都有什么也不返回的默认实现，有什么就实现什么。

### Diff 视图 {#a-diff-view}

`diff_view(old, new)` 把两段文本左右并排显示，用 `.layout(DiffLayout::Inline)` 则合成一列。按行做最小 diff，改动行内变化的单词会高亮。没变的部分折叠起来，每处改动前后只留 `.context(n)` 行（默认 3 行）。

```rust
use viso_code_editor::{DiffLayout, DiffSlot, diff_view, lang};

let diff = DiffSlot::default();
diff_view(before, after)
    .language(lang::for_path("app.vs"))
    .layout(DiffLayout::SideBySide)
    .handle(&diff)
    .build(cx);
```

`DiffHandle` 可以在改动之间跳转（`next_change(cx, back)`），展开或折叠所有折叠段，还能拿到两侧的 `EditorHandle`。只需要结果时，`diff` 模块单独提供行级和词级 diff。

## 快捷键 {#keys}

下表中的 “Cmd” 在 Apple 平台上是 ⌘，在其他平台上是 Ctrl。

| 按键 | 命令 |
|---|---|
| Cmd+D | 把下一个匹配加入选区 |
| Cmd+Shift+L | 选中所有匹配 |
| Cmd+L | 选中整行 |
| Alt+Up / Down | 上下移动行 |
| Alt+Shift+Up / Down | 向上 / 向下复制行 |
| Cmd+Alt+Up / Down | 在上方 / 下方添加光标 |
| Cmd+/ | 切换注释 |
| Cmd+] / Cmd+[ · Tab / Shift+Tab | 增加 / 减少缩进 |
| Cmd+Shift+K | 删除行 |
| Cmd+Enter / Cmd+Shift+Enter | 在下方 / 上方新开一行 |
| Cmd+F | 查找 |
| Cmd+Alt+F（Apple）· Ctrl+H | 查找替换 |
| Cmd+G / F3（加 Shift 查找上一个） | 查找下一个 |
| Cmd+Alt+[ / ]（Apple）· Ctrl+Shift+[ / ] | 折叠 / 展开 |
| Cmd+Shift+9 / Cmd+Shift+0 | 全部折叠 / 全部展开 |
| Ctrl+Space | 补全 |
| F12 | 跳转到定义 |
| Cmd+Shift+I | 悬停提示 |

文本输入、光标移动、撤销与重做遵循平台文本框的惯例，包括输入法组字。

## API

### `code_editor(text)` builder

| 方法 | |
|---|---|
| `.language(Rc<dyn Language>)` | 高亮，以及注释、括号配对、缩进规则 |
| `.config(Config)` | 编辑行为（见下） |
| `.theme(Theme)` | `Theme::dark()`、`Theme::light()`，或自定义各类 token 的外观 |
| `.font_size(f32)`、`.line_height(factor)`、`.family(FontFamily)` | 文本度量，默认 13、1.5、等宽字体 |
| `.gutter(bool)`、`.line_numbers(bool)` | 显示或隐藏行号栏及行号 |
| `.size(Sizing)`、`.label(..)` | 尺寸与无障碍名称 |
| `.service(Rc<dyn LanguageService>)` | 语言服务或 `LspClient` |
| `.on_definition(\|w, &Definition\| ..)` | 定义位于另一个文档时调用 |
| `.setup(\|&mut Session\| ..)` | 首次绘制前设置光标、折叠、inlay 与装饰 |
| `.on_change(\|ev, &Session\| ..)` | 每次编辑后调用 |
| `.handle(&EditorSlot)`、`.build(cx)` | handle 存放位置、构建 |

### `Config`

| 字段 | 默认值 |
|---|---|
| `tab_size` | `4` |
| `insert_spaces` | `true` |
| `wrap` | `false` |
| `auto_pairs` | `true` |
| `auto_indent` | `true` |
| `read_only` | `false` |

### `EditorHandle`

| 方法 | |
|---|---|
| `text()` | 全部文本 |
| `with(\|&Session\| ..)`、`edit(cx, \|&mut Session\| ..)` | 读取 session；或修改后重绘 |
| `run(cx, Command)` | 执行任意编辑器命令，效果与按键相同 |
| `open_find(cx, replace)`、`close_find(cx)` | 查找栏 |

### `Session`

视图下面的模型，也可以单独使用：`text()`、`doc()`、`selections()`、`set_text`、`set_selections`、`undo`、`redo`、`fold`、`unfold`、`fold_all`、`unfold_all`、`set_inlays`（每个 `Inlay` 都有类型 `InlayKind::Type`、`Parameter` 或 `Other`，决定它的样式）、`decorations_mut()`（按名称分层的装饰，如 `Decoration::diagnostic(range, Severity, message)`）、`search()`、`slice(range)`。

源码：[extras/code-editor](https://github.com/visoui/viso/tree/main/extras/code-editor)。
