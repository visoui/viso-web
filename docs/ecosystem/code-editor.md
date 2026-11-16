# Code editor

`viso-code-editor` is a full code editor widget: a rope document, multiple cursors, undo history, syntax highlighting, folding, wrapping, inlay hints, find and replace, and a hook for a language server. Use it for scripting consoles, config editors, or a whole IDE.

## What you get

The editor only draws the lines on screen. Lines are rows of a virtual list, keyed by stable ids, so typing above the viewport shifts the rows below it without rebuilding them. A hundred-thousand-line file scrolls and edits as smoothly as a short one. Text sits on a monospace grid whose cell width is measured, not guessed. Wide characters and fallback glyphs get their own cell so nothing drifts.

The gutter shows line numbers, fold markers and the worst diagnostic on each line. It stays in place when you scroll sideways. Diagnostics underline their ranges with squiggles, and hovering over one shows its message. With a language service you also get completions, hovers, inlay hints and go-to-definition.

`.vs` files are highlighted by the Viso compiler's own tokenizer, so the colors always match the language.

## Add it

```toml [Cargo.toml]
[dependencies]
viso = { path = "../viso/crates/viso" }
viso-code-editor = { path = "../viso/extras/code-editor", features = ["lsp"] }
```

| Feature | Default | Adds |
|---|---|---|
| `vs` | on | `.vs` highlighting through the compiler's tokenizer |
| `lsp` | off | `LspClient`, a Language Server Protocol client over a server process's stdio, for desktop systems |

## An editor in a window

Adapted from [examples/code-editor](https://github.com/visoui/viso/tree/main/examples/code-editor), which opens a file and saves it with the primary modifier and S:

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

`lang::for_path` picks a language by file extension and falls back to plain text. After the build, the slot holds an `EditorHandle`. `slot.borrow().as_ref().map(|h| h.text())` reads the current text from any handler.

### A language server

With the `lsp` feature, start a server and hand it to the editor:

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

The example finds `viso-lsp` through `VISO_LSP`, next to the executable, or on the `PATH`. Diagnostics squiggle, hovering explains them, and F12 or a primary-modifier click jumps to a declaration. Phones and the web can't start processes, so the example skips the server there.

### Your own language

Highlighting is a token API, one line at a time, with a state carried across lines for constructs like block comments:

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

For completions, hovers, diagnostics, definitions or inlay hints from your own code, implement `service::LanguageService`. Every request has a default that answers nothing, so implement only what you have.

## Keys

"Cmd" is ⌘ on Apple platforms and Ctrl elsewhere.

| Keys | Command |
|---|---|
| Cmd+D | Add the next match to the selection |
| Cmd+Shift+L | Select all matches |
| Cmd+L | Select lines |
| Alt+Up / Down | Move lines |
| Alt+Shift+Up / Down | Duplicate lines |
| Cmd+Alt+Up / Down | Add a cursor above / below |
| Cmd+/ | Toggle comment |
| Cmd+] / Cmd+[ · Tab / Shift+Tab | Indent / outdent |
| Cmd+Shift+K | Delete lines |
| Cmd+Enter / Cmd+Shift+Enter | Open a line below / above |
| Cmd+F | Find |
| Cmd+Alt+F (Apple) · Ctrl+H | Find and replace |
| Cmd+G / F3 (Shift for previous) | Find next |
| Cmd+Alt+[ / ] (Apple) · Ctrl+Shift+[ / ] | Fold / unfold |
| Cmd+Shift+9 / Cmd+Shift+0 | Fold all / unfold all |
| Ctrl+Space | Complete |
| F12 | Go to definition |
| Cmd+Shift+I | Hover |

Text input, motion, undo and redo follow the platform's text-field conventions, including IME composition.

## API

### `code_editor(text)` builder

| Method | |
|---|---|
| `.language(Rc<dyn Language>)` | Highlighting and comment, pair and indent rules |
| `.config(Config)` | Editing behavior (below) |
| `.theme(Theme)` | `Theme::dark()` or `Theme::light()`, or your own token looks |
| `.font_size(f32)`, `.line_height(factor)`, `.family(FontFamily)` | Text metrics. Defaults are 13, 1.5 and monospace |
| `.gutter(bool)`, `.line_numbers(bool)` | Show or hide the gutter and its numbers |
| `.size(Sizing)`, `.label(..)` | Size and accessible name |
| `.service(Rc<dyn LanguageService>)` | A language service or `LspClient` |
| `.on_definition(\|w, &Definition\| ..)` | Called when a definition is in another document |
| `.setup(\|&mut Session\| ..)` | Sets cursors, folds, inlays and decorations before the first draw |
| `.on_change(\|ev, &Session\| ..)` | Called after every edit |
| `.handle(&EditorSlot)`, `.build(cx)` | Where the handle goes, and building |

### `Config`

| Field | Default |
|---|---|
| `tab_size` | `4` |
| `insert_spaces` | `true` |
| `wrap` | `false` |
| `auto_pairs` | `true` |
| `auto_indent` | `true` |
| `read_only` | `false` |

### `EditorHandle`

| Method | |
|---|---|
| `text()` | The whole text |
| `with(\|&Session\| ..)`, `edit(cx, \|&mut Session\| ..)` | Read the session, or change it and redraw |
| `run(cx, Command)` | Runs any editor command, as a key would |
| `open_find(cx, replace)`, `close_find(cx)` | The find bar |

### `Session`

The model under the view, usable on its own. `text()`, `doc()`, `selections()`, `set_text`, `set_selections`, `undo`, `redo`, `fold`, `unfold`, `fold_all`, `unfold_all`, `set_inlays`, `decorations_mut()` (named layers of `Decoration::diagnostic(range, Severity, message)` and other looks), `search()` and `slice(range)`.

Source: [extras/code-editor](https://github.com/visoui/viso/tree/main/extras/code-editor).
