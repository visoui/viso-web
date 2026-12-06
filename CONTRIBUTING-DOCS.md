# Writing pages for viso.im

Shared conventions for every page of the site (VitePress 1.6).

## Layout

- English pages live under `docs/<section>/<page>.md`; the Chinese twin lives at
  `docs/zh/<section>/<page>.md`. Every page exists in both languages with the same
  structure, same code blocks, same headings (translated).
- Start each page with a single `# Title` (no frontmatter needed), then a short
  1–3 sentence intro that says what the reader will be able to do.
- Code fences: `vs` for Viso DSL (`.vs` files, registered grammar), `rust`, `toml`,
  `bash`, `text`. Add a title with `[file]` when the code is a file:
  ```` ```vs [src/app.vs] ````. Use `::: code-group` for alternatives (e.g. `.vs` vs `ui!`).
- Containers: `::: tip`, `::: info`, `::: warning`, `::: danger`, `::: details`.
  Chinese pages give the container a Chinese title: `::: tip 提示`, `::: warning 注意`,
  `::: info 说明`, `::: details 详情`.
- Links between pages: absolute, no extension: `/guide/state`, `/reference/cli#viso-run`.
  Chinese pages link to `/zh/...`. Only link to pages in the page list below
  (dead links fail the build). Link to source on GitHub with
  `https://github.com/visoui/viso/tree/main/<path>`.

## Page list (the whole site)

guide/: what-is-viso, installation, first-app, project-structure, components, state,
views, layout, styling, text, assets, accessibility, i18n, persistence, navigation,
async, rust-integration, native-widgets, shaders, game, game-world, game-characters,
game-3d, game-audio, hot-reload, checking, testing, debugging, editor-setup, web,
mobile, desktop, packaging, export, troubleshooting
tutorials/: index, todo, game-2d, game-3d, custom-shader, plugins
reference/: index, dsl/lexical, dsl/declarations, dsl/views, dsl/expressions,
dsl/types, widgets, stdlib, game, cli, viso-toml, diagnostics, platform-support
demos/: index
ecosystem/: index, extensions, charts, code-editor, map, game
blog/: index, hello-viso, viso-harmonyos-developer-call

## Accuracy rules

- The framework lives at `/Users/x/code/vizo/viso`. Sources of truth: `Viso_*.md`
  specs (Chinese, normative), `docs/cli/*.md` (English user docs), the CLI templates in
  `tools/cli/templates/`, and the runnable `examples/` and `extras/`.
- Every code sample must be valid against the spec *and* look like the examples.
  Prefer adapting real code from `examples/` or the templates. Never invent syntax,
  widgets, properties, commands or flags. When unsure, grep the repo
  (`crates/dsl`, `crates/widgets`, `crates/view`, `crates/schema`) to confirm.
- Specs describe some things that are not implemented yet. Check the "当前实现"
  sections, `todo*.md` and the CLI docs; mark planned features with
  `::: warning Planned` / `::: warning 规划中` instead of presenting them as available.
- Never mention Makepad, ADRs, spec section numbers, internal todo files or version
  history. Write for app developers, not framework implementers: explain what and how,
  keep internals to short "how it works" asides.
- Viso 0.1 is published on crates.io: install the CLI with `cargo install viso-cli`
  (the binary is `viso`) and the language server with `cargo install viso-lsp`;
  `viso new my_app` creates a project depending on
  `viso = { version = "0.1.0", default-features = false }`. Extras are crates too
  (`viso-charts = "0.1"`, …). Mention `--framework path/to/viso` (and
  `cargo install --path viso/tools/cli`) only as the way to work against a checkout.
  Running the repository's `examples/` still needs a clone.

## Tone

Friendly, confident, concise, example-first. Short paragraphs, tables for option lists,
one idea per section. Chinese pages are natural Chinese (not literal translation);
keep identifiers, commands and common terms (component, state, view, hot reload, GPU)
as-is where Chinese developers would.
