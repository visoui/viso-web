# Installation

This page gets the `viso` command-line tool and the `.vs` language server onto your machine, and tells you what each target needs. Afterwards you can create and run your first app.

## Prerequisites

- **Rust** 1.98 or newer, installed with [rustup](https://rustup.rs).
- **A C linker** for your system: the Xcode Command Line Tools on macOS, the Visual Studio Build Tools on Windows, `cc` on Linux.
- **A GPU driver**: Metal on macOS, Direct3D 12 on Windows, Vulkan on Linux.

That is all the desktop needs. Mobile and web targets need a little more — see [What each target needs](#what-each-target-needs).

## Install the CLI

Install the CLI from crates.io:

```bash
cargo install viso-cli
```

This puts `viso` in `~/.cargo/bin`. Check that it works:

```bash
viso --version
viso doctor
```

`viso doctor` examines your machine — the Rust toolchain, the linker, the GPU backend, the web tools, the language server — and prints what is missing and how to get it.

::: tip Working against a checkout
To try unreleased changes or hack on Viso itself, install the CLI from a clone and point new projects at it with `--framework`:

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## Install the language server

Editors get diagnostics, completion, hover, rename and formatting for `.vs` files from `viso-lsp`. Install the same version as the CLI:

```bash
cargo install viso-lsp
```

From a checkout, use `cargo install --path viso/crates/lsp` instead. `viso lsp --stdio` finds it next to `viso` or on your `PATH`, and `viso doctor` warns when it is missing or a different version. To set up VSCode or Zed, see [Editor setup](/guide/editor-setup).

## Update

Update the CLI and the language server to the newest release, then move a project to it from the project's directory:

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check` only tells whether a release is out, and a command run at a terminal says so on its own once every two hours (`VISO_NO_UPDATE_CHECK=1` turns that off). A CLI installed from a checkout is updated from the checkout instead. See [`viso update`](/reference/cli#viso-update) and [`viso upgrade`](/reference/cli#viso-upgrade).

## Shell completion

`viso completion` writes a completion script for your shell. Completions cover commands, options, targets, configuration keys, simulator and emulator profiles, and test scenarios.

::: code-group

```bash [zsh]
viso completion zsh > ~/.zfunc/_viso    # with ~/.zfunc on your fpath
```

```bash [bash]
viso completion bash > ~/.local/share/bash-completion/completions/viso
```

```bash [fish]
viso completion fish > ~/.config/fish/completions/viso.fish
```

```powershell [PowerShell]
viso completion powershell >> $PROFILE
```

:::

Regenerate the script after you upgrade `viso`.

## What each target needs

`viso doctor <target>` tells you what a target still needs. With `--fix` it makes the small, reversible fixes it can — adding a missing Rust target with `rustup` — and nothing else:

```bash
viso doctor web-gpu --fix
viso doctor android
```

| Target | What it needs | How to get it |
|---|---|---|
| desktop | Rust, a linker, a GPU driver | see [Prerequisites](#prerequisites) |
| `headless` | nothing beyond the desktop | — |
| `ios` | macOS, Xcode with its license accepted, an iOS Simulator runtime | `viso ios use <runtime> --download` |
| `android` | the Android SDK, NDK, emulator and a system image, and a JDK | `viso android use 36` downloads a tested set |
| `web-gpu`, `web-dom`, `web-hybrid` | the `wasm32-unknown-unknown` Rust target, `wasm-opt` for optimized builds; the first web build installs the `wasm-bindgen` your `Cargo.lock` pins | `viso doctor web-gpu --fix`, Binaryen's `wasm-opt` |

::: info Where Viso keeps its downloads
SDKs and tools Viso installs (such as the `wasm-bindgen` a web build needs) and the simulator and emulator profiles you create live under `~/.viso/`. Set `VISO_HOME` to move it. Nothing there belongs in a project or in version control.
:::

For the mobile environments in detail, see [Mobile](/guide/mobile); for the browser, see [Web](/guide/web).

## Next

[Create your first app →](/guide/first-app)
