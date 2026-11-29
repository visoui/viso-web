# Platform support

Viso apps run on the desktop, on iOS and Android, in the browser, headless for tests, and on embedded Linux boards. This page lists each platform with its GPU backend and how far it has been verified, what your machine needs to build for it, and which CLI target to use.

## At a glance

| Platform | CLI target | GPU backend | Status |
|---|---|---|---|
| macOS | this machine | Metal | Verified |
| Windows | this machine | Direct3D 12 | Built; not yet run on a Windows machine |
| Linux | this machine | Vulkan, on X11 or Wayland | Verified in X11 and Wayland sessions on Mesa's software drivers; hardware GPUs not yet verified |
| iOS | `ios` | Metal | Verified on the iOS Simulator |
| Android | `android` | Vulkan, falling back to OpenGL ES 3 | Verified on the Android Emulator (Vulkan and OpenGL ES) |
| Web | `web-gpu` | WebGPU; CPU raster into a 2D canvas without it | Verified in Chromium |
| Web | `web-dom` | None: the view becomes DOM elements | Available (preview); build, check and dev session verified in headless Chrome |
| Web | `web-hybrid` | DOM page with one WebGPU island | Available (preview); build, check and dev session verified in headless Chrome |
| Headless | `headless` | CPU raster, no window | Verified; what `viso test` runs on |
| Embedded Linux | a device target you name | OpenGL ES 3 or CPU raster, over DRM/KMS | Verified on an aarch64 VM with a virtual display |

**Verified** means apps were built, launched and checked rendering on that platform. **Preview** means the target is available and verified, but younger than the others and may still change. **Built** means the platform layer is implemented and compiles lint-clean for that target, but has not yet been run there.

## Desktop

The desktop has no target name: `viso run`, `viso build` and `viso package` build for the machine you are on. Each desktop OS builds its own apps.

| | macOS | Windows | Linux |
|---|---|---|---|
| GPU backend | Metal | Direct3D 12 | Vulkan |
| Window | AppKit | Win32, per-monitor DPI | X11 or Wayland, chosen at run time |
| Text input | AppKit text input, IME | IMM32 IME | XIM and `text-input-v3` IME |
| System fonts | CoreText | DirectWrite | fontconfig |
| Accessibility | NSAccessibility | UI Automation | AT-SPI |
| Package | `.app` and `.dmg` | `.zip` and `.msix` | `.tar.gz` with a `.desktop` entry |

On Linux, Viso uses Wayland when `WAYLAND_DISPLAY` is set and X11 otherwise. Light and dark appearance comes from the desktop portal.

::: warning Not yet verified
- **Windows**: everything is built and compile-checked for `x86_64-pc-windows-msvc`, but nothing has run on a Windows machine yet: the Direct3D 12 device, WASAPI audio, and `signtool` signing of the executable and the MSIX.
- **Linux**: the examples are launched and checked under X11 (Xvfb) and Wayland (sway), on Mesa's software Vulkan (lavapipe) and OpenGL ES (llvmpipe). Hardware GPUs and full desktop sessions such as GNOME and KDE are not yet verified.
- **macOS**: Developer ID signing and notarization are built, and not yet verified with real credentials.
:::

## Mobile

During development, mobile apps run on a simulator or emulator that Viso manages. `viso package` makes the packages you install on devices and submit to stores. See [Mobile](/guide/mobile) and [Packaging](/guide/packaging).

| | iOS | Android |
|---|---|---|
| GPU backend | Metal | Vulkan, or OpenGL ES 3 where Vulkan does not open |
| App shell | UIKit, `CADisplayLink` frames | `Activity` with a `SurfaceView`, Choreographer frames |
| Input | multi-touch, hardware keyboard, `UITextInput` IME | multi-touch, keys, `InputConnection` IME |
| System | safe area, keyboard frame, rotation, appearance, lifecycle, pasteboard | insets, density, dark mode, lifecycle, clipboard |
| Accessibility | UIAccessibility | `AccessibilityNodeProvider` |
| `viso run` / `viso build` | the iOS Simulator | the Android Emulator |
| `viso package` | `.ipa` for devices | `.apk` and `.aab` |

Android picks its GPU API when the app starts. Pin one in `Viso.toml`:

```toml
[target.android]
gpu = "auto"   # auto | vulkan | gles
```

With `auto`, both backends are in the package; Vulkan is tried first and the app says why when it falls back to OpenGL ES. To force one for a single run:

```bash
viso run android --env VISO_GPU=gles
```

::: warning Not yet verified
- **Physical devices**: `.ipa` and `.apk` packages are built but not yet installed and run on a phone or tablet.
- **Android Vulkan**: Vulkan and the OpenGL ES fallback are verified on an API 36 emulator, rotation included. Vulkan on a real Android device is not yet verified.
- **iOS gestures**: one-finger pans and taps are verified on the Simulator. Pinch, rotate and two-finger tilt are not yet verified there or on a device.
:::

## Web

All three web targets compile the app to WebAssembly. `web-gpu` is the most mature; `web-dom` and `web-hybrid` are available as a preview. See [Web](/guide/web).

| Target | What runs in the page | Use it for |
|---|---|---|
| `web-gpu` | The full Viso renderer on WebGPU | Apps and games that should look and behave exactly like native |
| `web-dom` | The view as DOM elements, behavior running in WebAssembly | Browser semantics, accessibility and search engines |
| `web-hybrid` | A DOM page with one `Island` component drawn by the renderer | A DOM page with one rich, GPU-drawn part |

- **`web-gpu`** needs a browser with WebGPU and a secure context (`localhost` is one). Where the browser has no WebGPU, the page draws the same pixels with the CPU raster into a 2D canvas.
- **`web-dom`** cannot draw GPU-only nodes such as `ShaderView`; `viso check web-dom` reports them as `WEB_GPU_ONLY_NODE`.
- **`web-hybrid`** needs exactly one `Island` in its view (`WEB_HYBRID_NO_ISLAND` otherwise), and WebGPU for the island.

There is no WebGL backend.

::: warning Not yet verified
The web targets are verified in Chromium: `web-gpu` with WebGPU and with its CPU fallback, `web-dom` and `web-hybrid` in headless Chrome. Safari and Firefox are not yet verified.
:::

## Headless

`headless` draws with the CPU raster into memory: no window, no GPU, deterministic pixels. `viso test` runs UI tests on it, so tests need no display or GPU in CI. You can also build it for tooling:

```bash
viso build headless
viso check headless
```

## Embedded Linux boards

A board is a device target: a `[target.<name>]` table in `Viso.toml` with a name you choose. Its `profile` picks how it draws:

| Profile | Draws with | Display |
|---|---|---|
| `embedded-gpu` | OpenGL ES 3 (or Vulkan with `gpu = "vulkan"`) | DRM/KMS |
| `embedded-cpu` | The CPU raster | DRM/KMS |

```toml
[target.panel]
profile = "embedded-gpu"
triple  = "aarch64-unknown-linux-gnu"
display = { width = 1024, height = 600, format = "xrgb8888", rotation = 90 }
deploy  = "root@192.168.1.20"
```

```bash
viso build panel            # dist/panel/
viso run panel              # a dev session on the board, over SSH
viso run kiosk --emulate    # an embedded-cpu board in a window on this Mac
```

`--emulate` works on macOS for `embedded-cpu` targets only. See [`Viso.toml`](/reference/viso-toml) for every device target key.

::: warning Not yet verified
Embedded builds are verified on an aarch64 Linux VM with a virtual KMS display, where the CPU-drawn frames are byte-identical to the macOS emulation. Physical boards are not yet verified.
:::

## GPU backends

| Backend | Used on | Shader code it runs |
|---|---|---|
| Metal | macOS, iOS | MSL |
| Direct3D 12 | Windows | HLSL |
| Vulkan | Linux, Android, `embedded-gpu` with `gpu = "vulkan"` | SPIR-V |
| OpenGL ES 3 | Android fallback, `embedded-gpu` boards | GLSL ES 3.00 |
| WebGPU | `web-gpu`, the `web-hybrid` island | WGSL |
| CPU raster | `headless`, `embedded-cpu`, the web without WebGPU | none: shaders run on an interpreter |

::: info How it works
The backend is fixed when the app is compiled, from its Rust target, so drawing has no runtime dispatch. Android and the web are the exceptions: they choose once, at start-up, between the two backends they carry. Built-in shaders ship precompiled for each backend, and your `.vs` shaders are compiled to the backend's language, so no shader compiler ships with your app. Color emoji are drawn from the font files themselves (COLR, CBDT and sbix), so they look the same everywhere.
:::

`viso doctor` reports the GPU backend of your machine; a machine with none fails with `ENV_GPU`.

## What your machine needs

| Target | Needs | Set up with |
|---|---|---|
| this machine | Rust, the system C linker (Xcode Command Line Tools, Visual Studio Build Tools, or `cc`), a GPU driver | rustup, `viso doctor` |
| `ios` | macOS, Xcode with its license accepted, an iOS Simulator runtime | `viso ios use <runtime> --download` |
| `android` | The Android SDK, NDK, build tools, emulator and a system image; a JDK 17 or newer | `viso android use 36` |
| `web-gpu`, `web-dom`, `web-hybrid` | The `wasm32-unknown-unknown` Rust target, `wasm-opt` for shipping builds; the first web build installs the `wasm-bindgen` `Cargo.lock` pins | `viso doctor web-gpu --fix` |
| `headless` | Nothing beyond the desktop | — |
| a device target | The Rust target of its `triple`; SSH access to the board for `viso run` | — |

`viso doctor <target>` tells you what a target still needs, and `--fix` adds a missing Rust target. `viso android use` downloads the Android components of any level `viso android list` shows, the tested set for 36, 35 and 34, and checks each one; `viso android remove` uninstalls a level again; an SDK named by `ANDROID_HOME` or `ANDROID_SDK_ROOT` is used instead when you have one. See [Installation](/guide/installation).

```bash
viso doctor
viso doctor android
viso doctor web-gpu --fix
```

## CLI targets

The target is the first argument. Leave it out for this machine.

| Target | `viso run` | `viso build` | `viso package` |
|---|---|---|---|
| this machine | a window here | `dist/macos/`, `dist/windows/` or `dist/linux/` | `.app` and `.dmg`, `.zip` and `.msix`, or `.tar.gz` |
| `ios` | the iOS Simulator | a Simulator `.app` | `.ipa` |
| `android` | the Android Emulator | an APK for the emulator | `.apk` and `.aab` |
| `web-gpu`, `web-dom`, `web-hybrid` | a browser page | `dist/web/` | `site/` and a `.zip` |
| `headless` | — (use `viso test`) | `dist/headless/` | — |
| a device target | the board, over SSH | `dist/<name>/` | — |

```bash
viso run ios --device iphone
viso run android
viso run web-gpu web-dom          # several web targets in one session
viso build web-gpu --profile shipping
viso package android
viso check android                # check sources as built for Android
```

`viso check` and `viso doctor` take the same target names; `viso test` takes them with `--target` and runs on `headless` by default. See the [CLI reference](/reference/cli) for every command and flag.
