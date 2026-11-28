# Editor setup

Viso has extensions for VSCode and Zed. Both get their smarts from `viso-lsp`, the language server that ships with the CLI, so diagnostics in your editor are exactly what `viso check` reports. This page sets up either editor, and any other editor that speaks LSP.

## The language server

`viso-lsp` provides, for `.vs` files:

- diagnostics as you type — the same as `viso check`;
- completion of widget properties and events, component members, locals, native library paths, types and keywords;
- hover, go to definition, find references and rename;
- code actions that apply the fixes diagnostics suggest;
- semantic tokens;
- formatting with the `viso fmt` layout.

Install it at the same version as the CLI:

```bash
cargo install viso-lsp
```

If you installed the CLI from a checkout, install the server from it too: `cargo install --path viso/crates/lsp`.

`viso lsp --stdio` starts it: it finds `viso-lsp` next to `viso` or on your `PATH` and hands it the editor's stdin and stdout. `viso doctor` warns when the server is missing or its version differs from the CLI's.

## VSCode

The extension adds `.vs` syntax highlighting, the language server, and three views over your running app.

::: info Install from source
The extensions are not on the marketplaces yet. Build them from the `viso-ide` repository:

```bash
cd viso-ide/vscode
npm install
code --extensionDevelopmentPath=$PWD path/to/my_app
```
:::

### Rust files

In `.rs` files the extension also:

- highlights the Viso code inside `ui! { … }` and `component! { … }`;
- gives completion, hover and go to definition inside those bodies (rustc reports their errors, through the macro);
- turns `view!("app.vs")` into a link to the file.

### The Viso views

The Viso activity-bar container holds three views over the app of the project you are editing:

| View | Runs | Shows |
|---|---|---|
| **Inspector** | `viso inspect tree` | the nodes, window by window, with box and semantics; click a node to open the `.vs` line that declares it |
| **Events** | `viso inspect events` | input, focus and every node marked dirty and why; a state change opens the state's declaration |
| **Profile** | `viso profile` | p50/p95/max of every frame phase and counter, and the trace it wrote |

They ask the `viso run` session on this machine by default — start one with `viso run`, then open the views. Commands: **Viso: Inspect Tree**, **Viso: Follow Events**, **Viso: Stop Following Events**, **Viso: Profile** and **Viso: Restart Language Server**.

### Settings

| Setting | Default | Meaning |
|---|---|---|
| `viso.server.path` | empty | the `viso-lsp` to run; empty runs `viso lsp --stdio` |
| `viso.cli.path` | empty | the `viso` the views run; empty uses `viso` on the `PATH` |
| `viso.inspect.target` | empty | the app the views ask: empty for this machine's `viso run` session, a target (`ios`, `android`, `web-gpu`, …) for that target's session, or `headless` for a headless run that needs no session |
| `viso.inspect.scenario` | empty | the UI scenario under `tests/ui/` a `headless` run plays |
| `viso.profile.seconds` | `5` | how long **Viso: Profile** samples |
| `viso.trace.server` | `off` | trace LSP messages: `off`, `messages` or `verbose` |

::: tip Inspect without running the app
Set `viso.inspect.target` to `headless` and `viso.inspect.scenario` to one of your scenarios. The Inspector then shows the tree as it is at the end of that scenario, built and run headless — handy for checking accessibility labels.
:::

## Zed

The Zed extension adds Tree-sitter highlighting, outline, brackets and indentation for `.vs`, and runs `viso-lsp` for everything else.

To install it, build the grammar and add the extension as a dev extension:

```bash
cd viso-ide/tree-sitter-viso
npm install
npx tree-sitter generate
```

Then in Zed run **zed: install dev extension** and pick `viso-ide/zed/`.

Zed looks for the server at the `lsp.viso-lsp.binary.path` setting, then `viso-lsp` on the `PATH`, then `viso lsp`.

::: info Zed and Rust files
Zed's extensions cannot add injections to its built-in Rust language, so Viso code inside `ui! { … }` is highlighted only in VSCode, and Zed has no links for `view!("x.vs")`. Semantic tokens paint over the Tree-sitter highlighting only in Zed versions whose LSP client requests them.
:::

## Other editors

Any editor with an LSP client works. Associate the `.vs` extension with a language, and start the server with:

```bash
viso lsp --stdio
```

It speaks LSP over stdin and stdout; logs go to stderr.

## Next

- [Checking and formatting](/guide/checking)
- [Debugging](/guide/debugging): what the Inspector, Events and Profile views run underneath
