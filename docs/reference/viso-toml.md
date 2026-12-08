# Viso.toml reference

`Viso.toml` sits at the project root and describes the project: its identity, how it is built and packaged, and how its tests, games and web pages behave. This page lists every section and key, with its type, default and an example.

Only `[package] name` is required. Everything else has a default.

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"

[i18n]
source = "en"
```

## How values are checked and resolved

Every command that reads the project checks `Viso.toml` first, each problem at its line:

| Code | Problem |
|---|---|
| `C0004` | an unknown key — the diagnostic suggests the one you probably meant |
| `C0005` | a value of the wrong type |
| `C0006` | a required key is missing (`name` always; packaging keys when you package) |
| `C0007` | a value out of range or not one of the allowed values |
| `C0008` | a profile tries to turn hot reload on in `release` or `shipping` |
| `C0009` | a `[profile.<name>]` that is not `dev`, `release` or `shipping` |

Each key is resolved on its own, from the first layer that sets it:

```text
command-line flags                       flag
VISO_* environment variables             env
[profile.<name>] in Viso.toml            profile
the rest of Viso.toml                    manifest
Viso's defaults                          default
```

The environment variables are `VISO_PROFILE`, `VISO_OPT_LEVEL`, `VISO_SOURCE_MAPS`, `VISO_STRIP` and `VISO_SYMBOLS`; one that does not parse is an error (`C0010`). `viso config show` lists every key with its value and the layer it came from; see [`viso config`](/reference/cli#viso-config).

::: info Not in Viso.toml
The target is never configuration — it is always the command's argument. Your default simulator or emulator lives in `.viso/local.toml` on your machine, and secrets such as signing passwords come from the environment.
:::

## `[package]`

The project's identity.

| Key | Type | Default | Meaning |
|---|---|---|---|
| `name` | string | **required** | the project name; names every artifact |
| `language` | string | — | the Viso language version the `.vs` sources are written in; `viso new` writes `"1.0"` |
| `version` | string | — | the version, `1.0.0`: one to three numbers, optionally `-pre` and `+build`. Required to package |
| `build` | integer | `1` | the build number, rising with every upload of one version: iOS `CFBundleVersion`, Android `versionCode`; 1 to 2100000000 |
| `bundle_id` | string | — | reverse-DNS identifier, `com.example.notes`. Required to package for macOS, iOS and Android |
| `display_name` | string | `name` | the name under the app's icon; at most 30 characters |
| `orientation` | string | `"any"` | `any`, `portrait` or `landscape`, for mobile |
| `capabilities` | array of strings | `[]` | the capabilities the package is granted, checked at compile time and granted at run time: `storage.persist`, `network.http`, `clipboard.write`, … |

```toml
[package]
name = "notes"
language = "1.0"
display_name = "Notes"
bundle_id = "com.example.notes"
version = "1.0.0"
build = 42
orientation = "portrait"
capabilities = ["storage.persist"]
```

A capability your code needs but the package is not granted is a compile error — for example, `@persist` state needs `storage.persist`. See [Persistence](/guide/persistence).

### `[package.icons]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `source` | string | — | a square PNG of at least 1024 px, relative to the project root; every icon size is rendered from it. Without it, packages show the system's default icon (a warning) |

`[package.icons.<platform>]` gives one platform an icon of its own, with the same `source` key. The platforms are `macos`, `windows`, `linux`, `ios` and `android`; a platform without its own table uses `[package.icons] source`.

```toml
[package.icons]
source = "assets/icon.png"           # every platform not named below

[package.icons.android]
source = "assets/icon_android.png"

[package.icons.ios]
source = "assets/icon_ios.png"       # opaque: iOS shows no transparency
```

### `[package.permissions]`

Each permission the app asks for, with the reason the system shows. The reason must not be empty.

| Key | Platform effect |
|---|---|
| `camera`, `microphone`, `location`, `photos`, `contacts`, `bluetooth`, `notifications` | Info.plist usage strings and entitlements on Apple platforms, `<uses-permission>` on Android, MSIX capabilities |
| `biometrics` | `NSFaceIDUsageDescription` on iOS, `USE_BIOMETRIC` on Android |
| `calendars` | `NSCalendarsFullAccessUsageDescription` and the older `NSCalendarsUsageDescription` with the calendars entitlement on Apple platforms, `READ_CALENDAR` and `WRITE_CALENDAR` on Android, `appointments` in an MSIX |
| `reminders` | `NSRemindersFullAccessUsageDescription` and `NSRemindersUsageDescription` on Apple platforms; nothing elsewhere |
| `network` | `INTERNET` and `ACCESS_NETWORK_STATE` on Android, `internetClient` in an MSIX; a release build reaches the network only when it declares it |

```toml
[package.permissions]
camera = "Scans receipts into notes"
network = "Syncs notes with your account"
```

### `[package.links]`

URLs that open the app; see [Packaging](/guide/packaging#links-that-open-the-app).

| Key | Type | Default | Meaning |
|---|---|---|---|
| `schemes` | array of strings | `[]` | custom schemes, lowercase, without `://`, 2 to 39 characters, not one the system owns (`http`, `https`, `file`, `mailto`, …) |
| `hosts` | array of strings | `[]` | lowercase DNS names whose `https` links open the app on iOS and Android; `*.` takes every subdomain |

```toml
[package.links]
schemes = ["notes"]
hosts = ["notes.example.com"]
```

### `[[package.documents]]`

A kind of file that opens the app, one table each; see [Packaging](/guide/packaging#files-that-open-the-app).

| Key | Type | Default | Meaning |
|---|---|---|---|
| `name` | string | required | what the system calls such files, 1 to 60 characters |
| `extensions` | array of strings | required | lowercase, without the dot: letters, digits, `-`, `_`, `+`; each in one type only |
| `mime` | array of strings | `[]` | lowercase MIME types such as `text/markdown`; a common extension's is known already |
| `role` | string | `"editor"` | `editor` opens and saves them; `viewer` only shows them |
| `owned` | bool | `false` | the kind is the app's own, which it declares to the system |

```toml
[[package.documents]]
name = "Notes Document"
extensions = ["note"]
owned = true
```

### `[[package.shortcuts]]` {#package-shortcuts}

A shortcut offered beside the app's icon before the app first runs, one table each: the Linux desktop entry's actions and iOS's static quick actions. See [Menus, Tray & Icons](/guide/desktop#shortcuts-beside-the-app-s-icon).

| Key | Type | Default | Meaning |
|---|---|---|---|
| `id` | string | required | what `on_app_shortcut` receives: ASCII letters, digits and `-`, up to 64; each once |
| `title` | string | required | 1 to 40 characters |
| `subtitle` | string | none | up to 80 characters, shown under the title on iOS |

```toml
[[package.shortcuts]]
id = "new-note"
title = "New Note"
```

### `[package.update]` {#package-update}

The feed a desktop app checks for updates, and the key what it installs must be signed with. Give both keys or neither. See [Updates for desktop apps](/guide/packaging#updates-for-desktop-apps).

| Key | Type | Default | Meaning |
|---|---|---|---|
| `feed` | string | — | the feed's URL: `https`, or `http` only to `localhost`, `127.0.0.1` or `[::1]` |
| `public_key` | string | — | the Ed25519 public key `viso updater keygen` printed, in Base64 |

```toml
[package.update]
feed = "https://example.com/notes/update.json"
public_key = "WMbijmNn6dZQXunA6b/2bG8t1/ljjvDRhHMWIU2XMu4="
```

### `[package.macos]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `identity` | string | the keychain's first `Developer ID Application:` | the signing identity, as the keychain names it |
| `notary_profile` | string | — | the keychain profile `xcrun notarytool store-credentials` saved, used to notarize |
| `provisioning_profile` | string | — | a Developer ID provisioning profile to embed, relative to the project root; needed for entitlements only a profile allows, such as push |

### `[package.ios]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `team_id` | string | — | the Apple Developer team: 10 uppercase letters and digits |
| `identity` | string | Apple Distribution, then Development, from the keychain | the signing identity |
| `provisioning_profile` | string | — | the provisioning profile to embed and sign with, relative to the project root |
| `extension_profiles` | array of strings | — | the provisioning profiles of the app's extensions, relative to the project root; each signs the extension whose id (`<bundle_id>.<Name>`) it names |
| `app_group` | string | `group.<bundle_id>` | the app group the app and its extensions share, when a package asks for one: `group.` and a reverse domain |

### `[package.android]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `keystore` | string | the debug keystore | the release keystore, relative to the project root |
| `key_alias` | string | — | the key in it; required with `keystore` |
| `abis` | array of strings | `["arm64-v8a"]` | the ABIs the package carries: `arm64-v8a`, `armeabi-v7a`, `x86_64`, `x86` |

The keystore's passwords never go here: they are read from `VISO_ANDROID_KEYSTORE_PASSWORD` and `VISO_ANDROID_KEY_PASSWORD`.

### `[package.windows]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `identity` | string | — | the signing certificate in the system store: its subject name or SHA-1 thumbprint |
| `timestamp_url` | string | — | an `http://` or `https://` RFC 3161 timestamp server |
| `publisher` | string | `CN=<display_name>` | the publisher an MSIX names: the certificate's exact subject, such as `CN=Example Ltd, O=Example Ltd, C=US`; required to sign an MSIX |

```toml
[package.windows]
identity = "Example Ltd"
timestamp_url = "http://timestamp.example.com"
publisher = "CN=Example Ltd, O=Example Ltd, C=US"
```

## `[profile.<name>]`

How a profile builds. `<name>` is `dev`, `release` or `shipping` — there are no others.

| Key | Type | `dev` | `release` | `shipping` | Meaning |
|---|---|---|---|---|---|
| `opt_level` | integer or string | `0` | `3` | `"s"` | `0`, `1`, `2`, `3`, `"s"` (or `"size"`) |
| `source_maps` | bool | `true` | `false` | `false` | keep debug info |
| `strip` | bool | `false` | `false` | `true` | strip symbols |
| `symbols` | bool | `false` | `true` | `true` | `viso package` keeps the program's debug symbols in `symbols/` beside the package; see [Debug symbols](/guide/packaging#debug-symbols) |

```toml
[profile.release]
source_maps = true

[profile.shipping]
opt_level = 3
```

Whether a build carries the dev runtime and hot reload is fixed by the profile — `dev` does, `release` and `shipping` do not — and no key changes it: `hot_reload = true` under `release` or `shipping` is an error.

### `[profile.<name>.web]`

How a web build of the profile is optimized. See [Web](/guide/web#how-each-profile-builds-for-the-web).

| Key | Type | `dev` | `release` | `shipping` | Meaning |
|---|---|---|---|---|---|
| `optimize` | string | `"none"` | `"speed"` | `"size"` | `none`, `speed` or `size`, through `wasm-opt` |
| `strip` | bool | the profile's `strip` | ← | ← | remove the name and producers sections |
| `source_maps` | bool | the profile's `source_maps` | ← | ← | keep debug info for the browser's debugger |
| `brotli` | bool | `false` | `false` | `true` | a `.br` copy beside each file |
| `gzip` | bool | `false` | `false` | `true` | a `.gz` copy beside each file |
| `split` | string | `"auto"` | `"auto"` | `"auto"` | `auto`, `on` or `off`: split the module into a startup and a lazy part; `auto` splits shipping builds without debug info |
| `threads` | string | `"auto"` | `"auto"` | `"auto"` | `auto`, `on` or `off`: a shared-memory threaded module; `auto` is off |
| `fonts` | string | `"full"` | `"subset"` | `"subset"` | `full` embeds packaged fonts; `subset` embeds a startup subset and fetches the whole file when a glyph needs it |
| `font_prefetch` | bool | `true` | `true` | `true` | fetch the whole font files right after the first frame |

```toml
[profile.shipping.web]
optimize = "size"
brotli = true
split = "auto"
```

## `[web]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `default_target` | string | — | `web-gpu`, `web-dom` or `web-hybrid`: what `viso serve` serves without a target. It does not change `run`, `build`, `package` or `check` |

### `[web.serve]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `port` | integer | `8000` | the dev server's port, 1 to 65535; when busy, the next free one is used |
| `open` | bool | `false` | open the page in a browser on start |

```toml
[web]
default_target = "web-gpu"

[web.serve]
port = 9000
open = true
```

## `[target.android]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `min_sdk` | integer | — | the minimum Android API level |
| `gpu` | string | `"auto"` | `auto` (Vulkan where the device opens it, else OpenGL ES 3; both compiled in), `vulkan` or `gles` (only that one) |

```toml
[target.android]
min_sdk = 26
gpu = "auto"
```

With `auto`, the launch variable `VISO_GPU=vulkan|gles` forces one: `viso run android --env VISO_GPU=gles`.

## `[target.ios]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `minimum_os` | string | — | the minimum iOS version, `"17.0"`: one to three numbers |

## `[target.<name>]` — device targets

Every other `[target.<name>]` declares a **device target**: an embedded board you name, built with `viso build <name>` into `dist/<name>/`, and run with `viso run <name>`.

```toml
[target.panel]
profile = "embedded-gpu"
triple  = "aarch64-unknown-linux-gnu"
display = { width = 1024, height = 600, format = "xrgb8888", rotation = 90 }
budget  = { heap = "48MiB", glyph_atlas = "4MiB", images = "16MiB" }
fonts   = { charset = ["latin", "gb2312"], bake = [14, 18, 24] }
locales = ["zh-Hans", "en"]
workers = 1
deploy  = "root@192.168.1.20"
```

| Key | Type | Default | Meaning |
|---|---|---|---|
| `profile` | string | **required** | the footprint profile: `desktop`, `mobile`, `web`, `embedded-gpu` (Linux, GLES 3 or Vulkan, DRM/KMS display) or `embedded-cpu` (Linux, software raster, DRM/KMS display) |
| `triple` | string | this machine's | the Rust target triple; a Linux triple for an embedded profile |
| `gpu` | string | `"gles"` | `gles` or `vulkan`, for `embedded-gpu` only |
| `display` | table | the panel's preferred mode | `width` and `height` in pixels (1–16384, written together), `format` (`xrgb8888`, `rgb565`, `argb8888`), `rotation` (`0`, `90`, `180`, `270`, clockwise) |
| `budget` | table | the profile's | byte budgets: `heap`, `gpu`, `faces`, `shaping`, `glyph_atlas`, `images`, each a size such as `"48MiB"` or a number of bytes |
| `workers` | integer | the profile's | threads beside the main one, 0 to 256 |
| `fonts` | table | — | embedded profiles only: `charset` (`ascii`, `latin`, `greek`, `cyrillic`, `gb2312`, `U+XXXX`, `U+XXXX-YYYY`) — characters dynamic text may show, which fonts are subset to; `bake` (sizes 1–1024 px per em) — glyphs rasterized at build time; `rasterizer` (bool, default `true`) — `false` links no glyph rasterizer and needs `bake` |
| `locales` | array of strings | the catalogs' locales | embedded profiles only: the BCP 47 locales the board's text is in |
| `deploy` | string | — | `user@host[:port]`: the board `viso run <name>` deploys to over SSH; an IPv6 host in brackets when a port follows |
| `images` | table | `[images]` | the same keys as [`[images]`](#images), overriding them for this board |

A name starts with a lowercase letter, then lowercase letters, digits, `-` and `_`, at most 64 characters, and cannot be a built-in target (`ios`, `headless`, `web-gpu`, …) or another `dist/` directory (`macos`, `windows`, `linux`, `web`).

`viso run <name> --emulate` runs an `embedded-cpu` target in a window on a Mac, with its panel size, budgets and workers.

## `[i18n]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `source` | string | `"en"` | the BCP 47 locale whose catalog, `i18n/<source>.toml`, declares every message |

See [Localization](/guide/i18n).

## `[images]`

How a release build (`release` or `shipping`; `dev` never converts) converts the images under `assets/` to the texture format its target samples. Web and headless builds do not convert.

| Key | Type | Default | Meaning |
|---|---|---|---|
| `convert` | bool | `true` | `false` ships the files as written, decoded on the device |
| `quality` | string | `"high"` | `lossless`, `high`, `balanced` or `compact`: how much look the build may trade for bytes |
| `svg` | string | `"vector"` | `vector` ships paths; `raster` rasterizes SVGs at build time so the device links no SVG parser; a `tint` recolors either the same way |
| `svg_scale` | number | `2` (`1` on a board) | pixels per document unit for a rasterized SVG |
| `fit` | bool | `true` | on a board with a display size, scale down images larger than they can show |

```toml
[images]
quality = "balanced"
svg = "raster"
```

See [Assets](/guide/assets).

## `[test.surface]`

The surface every window of a headless run gets — in `viso test`, `viso snapshot` and headless `inspect`/`profile`.

| Key | Type | Default | Meaning |
|---|---|---|---|
| `width` | integer | `1280` | logical pixels, 1 to 16384 |
| `height` | integer | `720` | logical pixels, 1 to 16384 |
| `scale` | number | `1` | device pixels per logical pixel, above 0 and at most 8 |

```toml
[test.surface]
width = 390
height = 844
scale = 3
```

A UI scenario's `surface` header overrides it. See [Testing](/guide/testing).

## `[simulation]`

The game simulation. See [Games](/guide/game).

| Key | Type | Default | Meaning |
|---|---|---|---|
| `tick_rate` | integer | `60` | fixed ticks per second, 1 to 1000 |
| `determinism` | string | `"same_binary"` | `same_binary`: the same build on the same target replays tick for tick; `cross_platform`: every Tier-1 target produces identical snapshot hashes |
| `physics` | string | the host's choice | the physics engine: `arcade`, or a plugin's such as `rigid` or `planar` |
| `collision_delivery` | string | `"event_major"` | `event_major`: each contact to every listener before the next; `listener_major`: every contact to one listener before the next |
| `max_contacts` | integer | `1024` | the contacts a tick delivers to its collision listeners at most, 1 to 1048576 |
| `net` | string | — | `rollback` or `server`; leave it out for a single-player game |

```toml
[simulation]
tick_rate = 60
physics = "planar"
```

## `[world]`

A game world's layout and streaming budgets. Absent keys take the game runtime's defaults.

| Key | Type | Meaning |
|---|---|---|
| `cell_size` | number | the side, in metres, of the ground-plane cells entities are grouped by (above 0, at most 100000); one region when absent |
| `reduced_every` | integer | a reduced region's rows are queried one tick in this many, 1 to 65535 (default `4`) |
| `stream_lead` | integer | ticks from deciding to load a cell to splicing it in, 1 to 600 |
| `resident_cells` | integer | the most cells resident at once, 1 to 65535 |
| `prefetch_radius` | integer | whole metres around a focus within which cells decode ahead, 0 to 100000 |
| `decode_threads` | integer | threads decoding cells, 0 to 64 |
| `pool_bytes` | size | free pages kept for reuse |
| `dormant_bytes` | size | dormant cells kept as pages |
| `gpu_bytes` | size | what a viewport keeps resident on the GPU |
| `upload_bytes_per_frame` | size | what a viewport uploads in a frame |

Sizes are a string with a unit of `B`, `KiB`, `MiB` or `GiB` (`"64MiB"`), or a number of bytes. `viso game bake` uses `cell_size` to bake scenes into levels.

## `[packs.<name>]`

Asset archives fetched apart from the sources — CC0 models, say — and unpacked under `assets/packs/<name>/` by `viso game fetch`. The name is lowercase letters, digits, `-` and `_`.

| Key | Type | Default | Meaning |
|---|---|---|---|
| `url` | string | **required** | where the zip is fetched from: `https://`, or `file://` for a mirror on disk |
| `sha256` | string | **required** | the archive's digest, 64 hex digits; a download that does not match is refused |
| `strip` | string | — | keep only this directory of the archive, its prefix dropped (`"Models/GLB format"`) |

```toml
[packs.blocks]
url = "https://example.com/blocks.zip"
sha256 = "0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0"
strip = "Models/GLB format"
```

## `[export.html]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `out_dir` | string | `"dist-html"` | where `viso export html` writes, relative to the project root and inside it |

## `[export.solid]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `out_dir` | string | `"web-solid"` | where `viso export solid` writes, relative to the project root and inside it |
| `package_manager` | string | `"npm"` | the package manager the printed next steps use: `npm`, `pnpm`, `yarn` or `bun` |

See [Export](/guide/export).

## `[workspace]`

| Key | Type | Default | Meaning |
|---|---|---|---|
| `members` | array of strings | `[]` | member project directories, relative to this root |

## A complete example

```toml [Viso.toml]
[package]
name = "notes"
language = "1.0"
display_name = "Notes"
bundle_id = "com.example.notes"
version = "1.0.0"
build = 42
capabilities = ["storage.persist", "network.http"]

[package.icons]
source = "assets/icon.png"

[package.permissions]
camera = "Scans receipts into notes"
network = "Syncs notes with your account"

[package.links]
schemes = ["notes"]

[[package.documents]]
name = "Notes Document"
extensions = ["note"]
owned = true

[package.android]
keystore = "signing/release.jks"
key_alias = "upload"

[i18n]
source = "en"

[profile.release]
source_maps = true

[profile.shipping.web]
optimize = "size"

[web]
default_target = "web-gpu"

[web.serve]
port = 9000

[test.surface]
width = 390
height = 844
scale = 3

[export.html]
out_dir = "dist-html"
```
