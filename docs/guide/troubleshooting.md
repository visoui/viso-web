# Troubleshooting

When something goes wrong, Viso tells you with a stable code and, usually, the command that fixes it. This page shows where to start, explains the problems people hit most, and how to report one.

## Start with `viso doctor`

```bash
viso doctor                # the host's tools, the project, and a word on each target
viso doctor android        # what an Android build needs
viso doctor web-gpu --fix  # and add the missing Rust target
```

```text
Viso Doctor

[ok] Rust toolchain: rustc 1.99.1 (aarch64-apple-darwin)
[ok] Cargo: cargo 1.99.1
[ok] Viso project: `my_app` at /Users/me/my_app
[ok] Host compiler and linker: Apple clang version 21.0.0
[ok] Host GPU backend: Metal on Apple M4 (metal4)
[ok] WebAssembly target: `wasm32-unknown-unknown` installed
[ok] wasm-bindgen: wasm-bindgen 0.2.128, under the Viso home
[warn] wasm-opt: `wasm-opt` is not installed (Binaryen): a release web bundle is left unoptimized, and a shipping one does not build
[ok] Language server: viso-lsp 0.1.0
[ok] Android SDK: SDK at ~/Library/Android/sdk, from `ANDROID_HOME`
[ok] iOS Simulator runtime: iOS 27.0 (24A434), the newest; `viso ios use` chooses another
```

Each check is `ok`, `warn`, `missing` or `error`, with what to do about it. `viso doctor` changes nothing unless you pass `--fix`, and even then it only adds a Rust target with `rustup` — it never installs an SDK behind your back. `viso android doctor` and `viso ios doctor` go deeper into their environments.

## Read the code

Every failure has a code. `viso explain <CODE>` says why it happens and how to fix it:

```bash
viso explain ENV_ANDROID_SDK
viso explain E3101
```

A diagnostic's `help:` line is usually the command to run next. All codes are in the [Diagnostics reference](/reference/diagnostics).

## Common problems

### `C0001` — no `Viso.toml` {#c0001-no-viso-toml}

```text
error[C0001]: no `Viso.toml` in `/Users/me/Downloads` or any parent
 = note: run `viso new <name>` to create a project, or pass `--project <path>`
```

Run the command inside a project, or point at one with `--project <path>`. `viso new <name>` creates one.

### `C0004` — unknown key in `Viso.toml` {#c0004-unknown-key-in-viso-toml}

A key `Viso.toml` does not know. The diagnostic suggests the one you probably meant; check the [Viso.toml reference](/reference/viso-toml). Game settings, for instance, live under `[simulation]`.

### `ENV_LOCK_HELD`

Another `viso` is using what this command needs: a `viso run` in the same project, or a build of the same target. The message names the process. Stop it, or wait. A lock left by a crashed process is taken over after 90 seconds.

### `ENV_RUST_TARGET`

The Rust target a build needs is not installed. `viso doctor <target> --fix` adds it.

### `ENV_ANDROID_SDK` / `ENV_ANDROID_LICENSE`

Run `viso android use 36` and accept the licenses it shows (in scripts, `--accept-licenses`).

### `ENV_XCODE` / `ENV_XCODE_LICENSE`

Install Xcode, select it with `xcode-select`, and accept its license with `sudo xcodebuild -license`.

### `DEVICE_MISSING` / `DEVICE_AMBIGUOUS` / `DEVICE_UNKNOWN`

Create a profile with `viso android emulator create <id>` or `viso ios simulator create <id>`, or pick one with `--device`. See [Mobile](/guide/mobile#run-on-a-profile).

### `ENV_TOOL` on a shipping web build

Install `wasm-opt` from Binaryen.

### `wasm-bindgen` version mismatch

This is handled for you: when the `wasm-bindgen` on your `PATH` is not the version your `Cargo.lock` pins, a web build installs that version once under `~/.viso/tools/wasm-bindgen/` and uses it, and `viso doctor` shows the mismatch only as a warning. Install it yourself only if you want that version on your `PATH`, or if the automatic install fails — under `--offline`, for example:

```bash
cargo install wasm-bindgen-cli --version <version>
```

### `WEB_GPU_ONLY_NODE` / `WEB_DOM_UNSUPPORTED`

A `web-dom` page cannot express something in your view — a shader, a 3D viewport, a Rust-built widget. Wrap it in an `Island` and build `web-hybrid`, build `web-gpu` instead, or rewrite the node. See [Web](/guide/web#dom-pages).

### `BUILD_WEB_NO_FONTS` — the page draws without text

A browser gives a `web-gpu` page (and a `web-hybrid` island) none of the system's fonts, so text draws only in the faces your app packages. Put them under `assets/fonts/` — CJK and emoji ones too if your text has them — and call `cx.use_packaged_fonts(viso::packaged_fonts!())` in `Application::new`. `web-dom` pages draw text in the browser's fonts. See [Text](/guide/text#the-web-has-no-system-fonts).

### A shipping web page stays blank

Look at the browser console. A split module whose lazy part is over 8 MiB cannot load in Chrome, so a build now ships such a module whole and warns `the module is not split`; rebuild with the current `viso`. Any other error there names the cause.

### An edit does not show up

Look at the terminal running `viso run`:

- An edit that does not compile is rejected, and the app keeps its last good version. The diagnostic is in the terminal and over the app's window.
- With `--no-hot-reload`, edits are compiled and reported but never sent.
- An edit inside `ui! { … }` or `component! { … }` is Rust: it takes a rebuild and a warm restart, not an instant patch.
- A font file newly added to `assets/fonts/` is picked up at the next build; edits to existing fonts reload in place.

See [Hot reload](/guide/hot-reload).

### `PACKAGE_UNSIGNED`

The package was signed only as far as the platform allows without an identity — ad hoc, the debug keystore, or not at all. Configure an identity (see [Signing](/guide/packaging#signing)), or pass `--signing required` to make this an error.

### `PACKAGE_UPDATE_KEY`

`VISO_UPDATE_SIGNING_KEY` is not the secret of `[package.update] public_key`. An app built with that key would refuse what it signs. Set the secret `viso updater keygen` printed beside the public key. If the secret is lost, make a new key and ship its public key in a release before the next update. See [Updates for desktop apps](/guide/packaging#updates-for-desktop-apps).

### `EXPORT_CONFLICT`

The export directory holds files the export did not write, or that were edited since. Move your edits elsewhere, or pass `--force`.

### A snapshot test fails on another machine

Snapshots are drawn by the software rasterizer and match everywhere as long as their text draws in packaged fonts. Text that falls back to a system font looks different on each platform: add the face to `assets/fonts/`. Otherwise, look at the `.diff.png` in `target/viso/snapshots/` first. If a snapshot differs only slightly, raise its `tolerance` in `tests/snapshots/<name>.<target>.json`.

### The first launch of a new build seems stuck

On macOS, the system checks a newly linked executable the first time it starts, which can take a moment with no CPU activity. Give it time; `viso run` already pre-launches each new build once to absorb this during warm restarts.

## See what it runs

```bash
viso build -v
```

`--verbose` prints the resolved configuration, every external program `viso` runs with its arguments, and how long each stage took. Secrets are shown as `<hidden>`.

## Start over

```bash
viso clean
```

removes `target/viso/` — builds, caches, dev state, traces and locks. It never touches `dist/` or `~/.viso/`, and refuses while another `viso` holds a lock there. Cargo's own build output under `target/` stays; remove it with `cargo clean` if you need to.

## Report a problem

Include:

- the output of `viso doctor --json`;
- the command you ran, with `--verbose`;
- the exact diagnostic, code included.

File it at [github.com/visoui/viso](https://github.com/visoui/viso/issues).
