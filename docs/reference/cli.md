# CLI reference

Every `viso` command, its arguments and options, with examples. For a guided introduction, start with [Your first app](/guide/first-app); `viso --help` and `viso <command> --help` show the same information in your terminal.

## Overview

```text
PROJECT                 new, doctor, config, upgrade
MOBILE DEV ENVIRONMENT  android, ios
DEVELOP                 run, build, serve
LANGUAGE                fmt, check, schema, explain, dump, lsp
TEST / DEBUG            test, snapshot, preview, inspect, profile, game
DELIVERY                package, updater, export
MAINTENANCE             update, clean, completion
```

### Targets

A **target** is where the app runs. This machine is the default and has no name: `viso run` runs here. Every other target is named — as the first argument for `run`, `build`, `serve`, `package`, `check`, `doctor` and `profile`, and with `--target` for `test`, `snapshot` and `inspect`.

| Target | Where |
|---|---|
| *(none)* | this machine: macOS, Windows or Linux |
| `ios` | the iOS Simulator |
| `android` | the Android Emulator |
| `web-gpu` | a browser, the Viso renderer on WebGPU |
| `web-dom` | a browser, DOM output |
| `web-hybrid` | a browser, DOM with WebGPU islands |
| `headless` | no window and no device, for tests and tooling |
| `<name>` | a device target `Viso.toml` declares as `[target.<name>]` (`run`, `build` and `check` only) |

Platform names are not targets: `viso run macos` is a usage error.

### Profiles

A **profile** is how it is built: `dev`, `release` or `shipping`, chosen with `--profile`. `viso build` defaults to `dev`, `viso package` to `shipping`, and `viso run` always builds `dev`. See [Packaging](/guide/packaging#profiles).

## Global options

Every command takes these where they apply, before or after the command name:

| Option | Meaning |
|---|---|
| `--project <PATH>` | use the project at `PATH` (a directory or its `Viso.toml`) instead of the one found upward |
| `--json` | write JSON events to stdout, one per line, instead of text |
| `-q`, `--quiet` | print only errors, requested paths and the summary |
| `-v`, `--verbose` | also print the resolved configuration, the tools run and stage times |
| `--color <WHEN>` | `auto` (a terminal without `NO_COLOR`), `always` or `never` |
| `--offline` | use no network: Cargo and downloads work from what is on disk |
| `--locked` | require `Cargo.lock` to be up to date |
| `--jobs <N>` | run at most `N` jobs at once |
| `--profile <NAME>` | `dev`, `release` or `shipping` |
| `--target-dir <PATH>` | put build output under `PATH` instead of `target/` |
| `-h`, `--help` | show help |
| `-V`, `--version` | show the version |

`--quiet` and `--verbose` conflict. `viso --project apps/notes check` and `viso check --project apps/notes` are the same.

## viso new

Create a project from a template.

```text
viso new <PATH> [--template <NAME>] [--name <NAME>] [--edition <YEAR>]
                [--no-git] [--force-empty-dir] [--framework <PATH>]
```

| Argument / option | Meaning |
|---|---|
| `<PATH>` | the directory to create, with its parents; `.` for the current one |
| `--template <NAME>` | `app` (default), `game`, `web`, `library` or `workspace` (an app at the root of a Cargo workspace, with a domain crate under `crates/`) |
| `--name <NAME>` | the package name; the directory's name otherwise |
| `--edition <YEAR>` | the Rust edition: `2021` or `2024` (default) |
| `--no-git` | do not make the directory a Git repository |
| `--force-empty-dir` | create it in a directory that already has files; none is replaced, and a file the project would write is an error |
| `--framework <PATH>` | depend on the framework at `PATH` (a checkout, or its `crates/viso`) instead of `viso` from crates.io at the CLI's version |

```bash
viso new my_app
viso new my_app --framework ../viso
viso new . --template game
viso new widgets --template library --no-git
viso new my_app --template workspace
```

Templates are built into the CLI and need no network. See [Project structure](/guide/project-structure#templates).

## viso doctor

Examine this machine for developing Viso apps: toolchains, the project, a target's SDK.

```text
viso doctor [TARGET] [--fix]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | `headless`, `ios`, `android`, `web-gpu`, `web-dom` or `web-hybrid`; without one, the host's tools and a word on each target |
| `--fix` | make the local, reversible fixes the checks name — adding a Rust target with `rustup` — each announced before it runs |

```bash
viso doctor
viso doctor web-gpu
viso doctor android --fix
```

Exits `3` when any check is `missing` or `error`; `0` with only warnings.

```text
$ viso doctor
Viso Doctor

[ok] Rust toolchain: rustc 1.100.0 (aarch64-apple-darwin)
[ok] Cargo: cargo 1.100.0 (3acc79c0c 2026-11-05)
[ok] rustup: rustup 1.29.3 (edbc831ce 2026-11-02)
[ok] Viso project: `my_app` at /Users/me/my_app
[ok] Viso framework: viso 0.1.0, as this CLI
[ok] Host compiler and linker: Apple clang version 21.0.0 (clang-2100.4.1.1)
[ok] Host GPU backend: Metal on Apple M4 (metal4)
[ok] WebAssembly target: `wasm32-unknown-unknown` installed
[ok] wasm-bindgen: wasm-bindgen 0.2.130, under the Viso home
[ok] wasm-opt: wasm-opt version 133
[ok] Build output: writable: /Users/me/my_app/target, ~/.viso
[ok] Git: git version 2.54.0 (Apple Git-157)
[warn] Language server: ~/.cargo/bin/viso-lsp is viso-lsp 0.0.0, this CLI is 0.1.0: an editor would check `.vs` by another compiler than `viso check`
[ok] Android SDK: SDK at ~/.viso/android/sdk, installed by `viso android use`
[ok] iOS Simulator runtime: iOS 27.0 (24A434), the newest; `viso ios use` chooses another

Suggested actions:
  cargo install viso-lsp --version 0.1.0
```

Each line is `ok`, `warn`, `missing` or `error`, with what to do about it; *Suggested actions* lists the commands that fix the rest. `viso doctor` never installs an SDK, and `--fix` only adds a missing Rust target. Where Viso keeps what it does install:

```text
~/.viso/android/sdk/          the Android SDK `viso android use` installs
~/.viso/android/, ~/.viso/ios/  emulator and simulator profiles, your default profile
~/.viso/tools/                tools a build installs for you, such as wasm-bindgen
<project>/.viso/local.toml    this project's default simulator or emulator, on this machine
```

Set `VISO_HOME` to move `~/.viso`.

## viso config

Show where each configuration value comes from, or validate the configuration. `viso config` only reads — edit `Viso.toml` to change a value.

| Subcommand | Does |
|---|---|
| `viso config show` | every key, its value and the layer it came from |
| `viso config get <KEY>` | one key, as `config show` names it: `package.name`, `profile.release.opt_level` |
| `viso config path` | the path of the `Viso.toml` in use |
| `viso config validate` | check `Viso.toml` and the `VISO_*` environment, reporting every problem |

```bash
viso config show --profile shipping
viso config get opt_level --profile release
viso config validate --json
```

```text
profile                           dev          default
opt_level                         0            default
source_maps                       true         default
package.name                      my_app       Viso.toml:2:8
package.version                   (unset)      default
```

Each key is resolved on its own, from the first layer that sets it: command-line flag, `VISO_*` environment variable (`VISO_PROFILE`, `VISO_OPT_LEVEL`, `VISO_SOURCE_MAPS`, `VISO_STRIP`, `VISO_SYMBOLS`), `[profile.<name>]` in `Viso.toml`, the rest of `Viso.toml`, Viso's default. See the [Viso.toml reference](/reference/viso-toml).

## viso upgrade

Move the project's framework crates to this CLI's release.

```text
viso upgrade [--dry-run]
```

```bash
viso upgrade --dry-run   # the versions it would write
viso upgrade
```

```text
Cargo.toml: viso "0.1.0" → "0.2.0"
upgraded to viso 0.2.0, Cargo.lock updated
```

Every `viso` and `viso-*` dependency the workspace's `Cargo.toml` files give by version — `[dependencies]`, `[dev-dependencies]`, `[build-dependencies]`, `[target.*]` and `[workspace.dependencies]`, renamed ones too — moves to the CLI's version, keeping its `=`, `^` or `~` and the formatting around it. Then `cargo update --workspace` updates `Cargo.lock`.

- Path, Git and `workspace = true` dependencies, and version ranges, stay as they are.
- A crate the registry has no release of at that version is kept and listed; the run fails with `RELEASE_UNPUBLISHED` when that crate is `viso` itself.
- A project already past the CLI fails with `UPGRADE_AHEAD`: run [`viso update`](#viso-update) first.
- If Cargo cannot resolve the new versions, every manifest is put back and the run fails with `UPGRADE_LOCK`.

## viso android

Manage the Android SDK and the emulator profiles `viso run android` runs on. See [Mobile](/guide/mobile#android).

### viso android list

```text
viso android list [--json] [--offline]
```

Lists the Android versions you can install. It reads the official Android repository's manifests ([which repository](#android-repository)) and shows every stable API level, from 26 (the lowest an app supports) up, that has an SDK platform and a Google APIs system image for this machine. For each it shows what is installed here, what is left to download, and which level is the default. The levels Viso is tested with are marked `tested`.

```text
$ viso android list
API    ANDROID  STATUS      DOWNLOAD   SYSTEM IMAGE                  EOL         NOTES
37.2   17       partial     2.26 GiB   google_apis_ps16k/arm64-v8a   -
37.1   17       partial     2.02 GiB   google_apis_ps16k/arm64-v8a   -
37.0   17       partial     2.02 GiB   google_apis/arm64-v8a         -
36.1   16       partial     1.86 GiB   google_apis/arm64-v8a         -
36     16       installed   -          google_apis/arm64-v8a         -           default, tested
35     15       partial     1.72 GiB   google_apis/arm64-v8a         -           tested
34     14       partial     1.56 GiB   google_apis/arm64-v8a         -           tested
33     13       partial     1.70 GiB   google_apis/arm64-v8a         2026-03-02
32     12.1     partial     1.52 GiB   google_apis/arm64-v8a         2025-03-03
…
26     8.0      partial     760 MiB    google_apis/arm64-v8a         2021-01-01

from the Android repository (dl.google.com), read now; `tested` levels are the sets Viso is tested with
SDK /Users/me/.viso/android/sdk (installed by `viso android use`)
```

| Column | Means |
|---|---|
| `API` | the API level as the repository names it (`36`, `36.1`, `37.0`); the argument of `viso android use` and `viso android emulator create --api` |
| `ANDROID` | the Android release it is, from [endoflife.date](https://endoflife.date/android); `-` when that could not be read |
| `STATUS` | `installed`: every component of the level is in Viso's SDK. `partial`: only some are, usually the ones every level shares (platform-tools, build-tools, NDK, emulator) while its own platform and system image are missing. `available`: none of it is installed yet |
| `DOWNLOAD` | what `viso android use <API>` would still download; `-` when nothing |
| `SYSTEM IMAGE` | the emulator image the level installs: Google APIs, for this machine's architecture (`x86_64` on x86-64 machines, `arm64-v8a` on ARM64 ones such as Apple silicon). Levels with no plain Google APIs image get its 16 KB page-size build, `google_apis_ps16k` |
| `EOL` | when the release stopped getting security updates; `-` while it still does |
| `NOTES` | `default`: the level `viso android use` chose last, which new emulator profiles use when `--api` is omitted. `tested`: one of the component sets Viso is tested with, today 36, 35 and 34 |

Preview releases (`CANARY`, betas) and SDK extension platforms (`36-ext19`) are left out. A level that is not `tested` installs and runs like the tested ones; its archives are checked against the sizes and SHA-1 sums the repository publishes for them.

The last lines name the SDK that builds and emulators use, and where it was found.

#### Which repository {#android-repository}

Viso reads the Android repository from one of two places, which hold the same files byte for byte:

| Repository | Root |
|---|---|
| Google | `https://dl.google.com/android/repository/` |
| Tencent Cloud's mirror | `https://mirrors.cloud.tencent.com/AndroidSDK/` |

Before it reads, Viso asks [ipinfo.io](https://ipinfo.io/json) which country the machine is in. In mainland China (`CN`) it tries the mirror first, anywhere else Google first. If the first one cannot be reached, it uses the other. The order covers the manifests (`repository2-4.xml` and `sys-img/google_apis/sys-img2-4.xml`), every archive `viso android use` downloads, and the license texts it shows. Each archive is checked against the size and SHA-1 in the manifest, whichever repository it came from. The footer of the list names the repository that answered, and so does `catalog.repository` in `--json`.

To skip the ipinfo.io lookup and pick the first repository yourself, set `VISO_ANDROID_MIRROR` to `google` or `tencent`. Behind a proxy, set `HTTPS_PROXY`: Viso downloads through `curl`, which honors it.

**Offline and caching.** Each read is kept in `~/.viso/android/catalog/`, along with the repository it came from. With `--offline`, or when neither repository can be reached (a warning says so), the list comes from that copy, and the footer says how old it is. With no copy yet, only the tested levels are listed.

`--json` gives each level with `api` (a string), `android`, `eol`, `tested`, `status`, `system_image`, `default`, `download_bytes` and `components`. Each component carries its SDK path, revision, whether it is installed, and its download size. The payload also has `catalog`, which says where the list came from (`source`: `fetched`, `cached` or `tested`, `age_s`, and `repository`, the root that answered), and `images`, the system images the SDK in use actually has:

```bash
# the levels and their status
viso android list --json | jq -c 'select(.type=="result") | .payload.apis[] | {api, android, status, tested, default}'
# what installing API 37.0 still downloads, in GB
viso android list --json | jq 'select(.type=="result") | .payload.apis[] | select(.api=="37.0") | .download_bytes / 1e9'
```

```text
{"api":"37.2","android":"17","status":"partial","tested":false,"default":false}
{"api":"37.1","android":"17","status":"partial","tested":false,"default":false}
{"api":"37.0","android":"17","status":"partial","tested":false,"default":false}
{"api":"36.1","android":"16","status":"partial","tested":false,"default":false}
{"api":"36","android":"16","status":"installed","tested":true,"default":true}
…
2.171380069
```

#### When another SDK is in use {#android-list-other-sdk}

If `ANDROID_HOME` or `ANDROID_SDK_ROOT` names an SDK (say Android Studio's), builds and emulators use that SDK, while the `STATUS` column still describes Viso's own SDK. The list then also prints the system images that SDK has, which are the levels `viso android emulator create --api` can use there:

```text
SDK /Users/me/Library/Android/sdk (from `ANDROID_HOME`)
API     SYSTEM IMAGE
37.0    google_apis_playstore_ps16k/arm64-v8a

note: the levels above are those `viso android use` installs into /Users/me/.viso/android/sdk; builds and new emulator profiles use the SDK above (unset `ANDROID_HOME` to use Viso's)
```

In that SDK, system images are installed with Android Studio's SDK Manager or `sdkmanager`, not with `viso android use`. Any installed image works for a profile: `viso android emulator create pixel37 --api 37` takes `37.0`, since a whole-number level matches its minor versions. To go back to Viso's SDK, unset the variable (`unset ANDROID_HOME ANDROID_SDK_ROOT`), or drop it for a single command: `env -u ANDROID_HOME -u ANDROID_SDK_ROOT viso run android`.

The level each existing profile runs is in the `SYSTEM` column of [`viso android emulator list`](#viso-android-emulator).

### viso android use

```text
viso android use <API> [--accept-licenses]
```

Install any level `viso android list` shows and make it the default. Name it as the list does (`36`, `36.1`, `37.2`); a whole number names its `.0` release, so `37` is `37.0`. `--accept-licenses` accepts the SDK licenses without asking. With `--offline` it only switches to a level that is already installed. A level the list does not show is refused with `ANDROID_API_UNSUPPORTED`, and the error lists the ones that can be installed.

```bash
viso android use 36                      # a tested level
viso android use 37 --accept-licenses    # API 37.0, Android 17
viso android use 36 --offline            # switch only if nothing needs downloading
```

It downloads the platform, a Google APIs system image for this machine's architecture, and the platform-tools, build-tools, NDK and emulator. That is several gigabytes the first time; another level later adds only its platform and image. It verifies each archive and unpacks it into `~/.viso/android/sdk/`. A tested level uses the component revisions Viso pins. Any other level uses the newest stable ones the repository lists, read again when the cached list is a day old. If its system image needs a newer emulator than the shared one, the repository's stable emulator comes too. A level Viso is not tested with is installed all the same, and a note says so.

```text
$ viso android use 37 --accept-licenses
[viso] installing API 37.0 (Android 17): 2.02 GiB to download
…
installed API 37.0 (Android 17): platforms;android-37.0, system-images;android-37.0;google_apis;arm64-v8a; it is the default now
note: Viso is not tested with this level; the levels it is tested with are marked `tested` in `viso android list`
```

When `ANDROID_HOME` or `ANDROID_SDK_ROOT` names an SDK, Viso uses that one instead; unset it to use Viso's.

### viso android rm

```text
viso android rm <API> [--force]
```

Uninstall a level: delete its SDK platform and its system images from Viso's SDK (`~/.viso/android/sdk/`). Name it as [`viso android list`](#viso-android-list) does; `37` is `37.0`. The components every level shares (platform-tools, build-tools, NDK, emulator) stay, so the other levels keep working. It needs no network.

```text
$ viso android rm 37
error[ANDROID_API_IN_USE]: emulator profile pixel37 runs API 37.0
 = note: pass `--force` to remove it anyway; those profiles will not start
 = help: run `viso android emulator rm pixel37`

$ viso android emulator rm pixel37
$ viso android rm 37
removed API 37.0: platforms;android-37.0, system-images;android-37.0;google_apis;arm64-v8a (2.02 GiB freed)
the default is API 36 now
```

- **A profile runs it.** The level is kept, because a virtual device whose system image is gone does not start. Delete those profiles first, or pass `--force` to remove the level anyway. The profiles then stay, and start again once `viso android use` reinstalls the level.
- **It was the default.** The newest level still installed becomes the default. With none left, there is no default until the next `viso android use`.
- **It is not installed.** The command fails with `ANDROID_API_NOT_INSTALLED`. It only touches Viso's own SDK, never one that `ANDROID_HOME` or `ANDROID_SDK_ROOT` names; remove those with Android Studio's SDK Manager.

`--json` gives `api`, `removed` (the package paths), `freed_bytes`, the new `default` and the `profiles` that ran it.

To remove Viso's whole Android SDK, shared components included, delete the emulator profiles with `viso android emulator rm`, then the directory: `rm -rf ~/.viso/android/sdk`. `viso android use` sets it up again.

### viso android doctor

```text
viso android doctor [--fix]
```

Check the SDK, its components, the emulator, hardware acceleration, the JDK, the Rust targets and the profiles.

```text
$ viso android doctor
[ok] Android SDK: SDK at ~/.viso/android/sdk, installed by `viso android use`
[ok] Viso Android component set: API 36 (Android 16), every component installed
[ok] Android emulator and adb: emulator and adb installed
[ok] Emulator hardware acceleration: Hypervisor.Framework OS X Version 27.2
[ok] Java compiler: javac 25.0.5.1
[ok] Rust Android target: `aarch64-linux-android` installed
[ok] Android emulator profiles: 1: pixel
```

Building the Android shell needs a JDK 17 or newer (`javac`). `--fix` adds a missing Rust target.

### viso android adb

```text
viso android adb [--device <ID>] [ARGS]...
```

Run the SDK's own `adb`, aimed at a profile's running emulator. Everything after `--` goes to `adb` as is.

```bash
viso android adb devices
viso android adb --device pixel logcat
viso android adb -- shell settings list global
```

#### Install an APK on an emulator or a phone {#install-an-apk}

On an emulator, start its profile and install the APK `viso build android` or [`viso package android`](#package-android) wrote:

```text
$ viso android emulator start pixel
[viso] android pixel: booting
[viso] android pixel: ready
$ viso android adb --device pixel install -r dist/android/my_app-1.0.0.apk
Performing Streamed Install
Success
```

The app appears in the launcher; `viso android adb --device pixel uninstall com.example.myapp` removes it.

On a phone:

1. Open *Settings → About phone* and tap *Build number* seven times to unlock *Developer options*.
2. In *Developer options*, turn on *USB debugging*.
3. Connect it by USB and accept the *Allow USB debugging?* prompt.
4. Install:

   ```bash
   viso android adb devices
   viso android adb install -r dist/android/my_app-1.0.0.apk
   ```

With several devices attached, pass the serial `adb devices` lists: `viso android adb -- -s <serial> install -r …`. Read a device's log with `viso android adb --device pixel logcat` (an emulator) or `viso android adb -- -s <serial> logcat` (a phone); `logcat -d` dumps it and exits.

::: warning Not yet verified
Installing on a physical phone is not yet verified; `viso run android` targets emulators only.
:::

### viso android emulator

| Subcommand | Does |
|---|---|
| `list` | list the profiles and whether each is booted |
| `create <ID> [--preset phone\|tablet] [--api <LEVEL>]` | create a profile and its virtual device; the default API level when `--api` is omitted |
| `start <ID> [--no-window]` | boot a profile's device |
| `stop <ID>` | shut it down |
| `rm <ID>` | delete the profile and its virtual device |

Profile IDs are lowercase letters, digits and `-`.

```bash
viso android emulator create tab --preset tablet --api 35
viso android emulator start pixel --no-window
```

```text
$ viso android emulator list
NAME            PROFILE   STATUS      SYSTEM
pixel           phone     stopped     36
```

You don't have to start a profile before `viso run android`: it boots the one it runs on.

## viso ios

Manage the iOS Simulator runtimes and the profiles `viso run ios` runs on. macOS only. See [Mobile](/guide/mobile#ios).

### viso ios list

The Simulator runtimes installed and available, and the default.

```text
$ viso ios list
RUNTIME       STATUS       DEFAULT
iOS 27.2      available
iOS 27.0      installed    *
iOS 26.3.1    installed
iOS 18.6      installed
```

`available` is the runtime Xcode can install; `DEFAULT` is the one new simulator profiles use.

### viso ios use

```text
viso ios use <RUNTIME> [--download]
```

Make a runtime (`26.3`, `27`, `iOS 27.0`) the default. `--download` has Xcode download it first when it is not installed.
 Runtimes are downloaded only by Xcode (`xcodebuild -downloadPlatform iOS`), only with `--download` or a yes at a terminal; Xcode itself is never changed.

```bash
viso ios use 26.3
viso ios use 27.2 --download
```

### viso ios rm

```text
viso ios rm <RUNTIME> [--force]
```

Uninstall a runtime: delete its disk image with `simctl runtime delete`, which shuts down any simulator booted on it first. Name it as [`viso ios list`](#viso-ios-list) does; `26` is the newest 26.x installed. An `unusable` runtime is removed like any other. It needs no network.

```text
$ viso ios rm 18.6
error[IOS_RUNTIME_IN_USE]: simulator profile iphone18 runs iOS 18.6
 = note: pass `--force` to remove it anyway; those profiles will not boot
 = help: run `viso ios simulator rm iphone18`

$ viso ios simulator rm iphone18
$ viso ios rm 18.6
removed iOS 18.6 (22G86): 8.23 GiB freed
```

- **A profile runs it.** The runtime is kept, because a simulator whose runtime is gone does not boot. Delete those profiles first, or pass `--force` to remove the runtime anyway. The profiles then stay, and boot again once `viso ios use <version> --download` reinstalls it.
- **It was the default.** The newest usable runtime left becomes the default. With none left, there is no default until the next `viso ios use`.
- **It is not installed.** The command fails with `IOS_RUNTIME_NOT_INSTALLED`.
- **It is bundled with Xcode.** A runtime that ships inside Xcode has no disk image to delete; the command fails with `IOS_RUNTIME_BUNDLED`, and the runtime goes only with that Xcode.

`--json` gives `version`, `build`, `identifier`, `image` (the disk image's UUID), `freed_bytes`, the new `default` and the `profiles` that ran it.

### viso ios doctor

```text
viso ios doctor [--fix]
```

Check Xcode, its license, the Simulator runtime, disk space, the Rust targets and the profiles.

```text
$ viso ios doctor
[ok] Xcode: Xcode 27.2 at /Applications/Xcode.app/Contents/Developer
[ok] Xcode license: accepted
[ok] iOS Simulator runtime: iOS 27.0 (24A434), the newest; `viso ios use` chooses another
[ok] Space for a Simulator runtime: 224 GiB free
[ok] Rust iOS Simulator target: `aarch64-apple-ios-sim` installed
[ok] iOS Simulator profiles: 1: iphone
```

An unaccepted license is fixed with `sudo xcodebuild -license accept`.

### viso ios simulator

| Subcommand | Does |
|---|---|
| `list` | list the profiles and whether each is booted |
| `create <ID> [--preset phone\|tablet]` | create a profile and its simulator |
| `start <ID>` | boot it |
| `stop <ID>` | shut it down |
| `rm <ID>` | delete the profile and its simulator |

```text
$ viso ios simulator create iphone
$ viso ios simulator list
NAME            PROFILE   STATUS      SYSTEM
iphone          phone     stopped     com.apple.CoreSimulator.SimRuntime.iOS-27-0
```

## viso run

Build a dev artifact, run it, and hot reload every edit you save until Ctrl-C.

```text
viso run [TARGET]... [OPTIONS] [-- APP_ARGS...]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]...` | where to run: this machine when omitted; `ios`, `android`, `web-gpu`, `web-dom`, `web-hybrid`, or a device target. Several run side by side in one session, each edit compiled once for all of them |
| `--desktop` | run on this machine too, beside the targets named; its app is the session's first |
| `--device <ID>` | the simulator or emulator profile (`ios`, `android`) |
| `--browser <NAME>` | `chrome`, `safari`, `firefox`, or `none` to only serve (`web-*`) |
| `--open` | open the page in a browser (`web-*`), under `--json` too |
| `--no-hot-reload` | keep the session up, compile and report every edit, send nothing to the app |
| `--keep-state` | save the app's state when the session stops and restore it in the next `--keep-state` session; `@sensitive` state and secure fields are left out |
| `--inspect` | follow input, focus and invalidation in the first window, as `viso inspect` does |
| `--profile-frame` | draw frame times over each window and report every frame |
| `--env <KEY=VALUE>` | a variable the app is launched with; repeatable. Read it with `viso::platform::launch_var` |
| `--cwd <PATH>` | the app's working directory (this machine only); the project root by default |
| `--open-url <URL>` | open a link in the app once it starts, as the system hands one over: a URL of a declared scheme, or on `ios`/`android` an `https` link of a declared host; an argument on this machine, `simctl openurl` on a simulator, a `VIEW` intent on an emulator |
| `--emulate` | run an `embedded-cpu` device target in a window on this Mac |
| `-- APP_ARGS...` | arguments passed to the app (desktop and iOS) |

```bash
viso run
viso run ios --device iphone
viso run android --env VISO_GPU=gles
viso run web-gpu --browser none
viso run web-gpu --desktop
viso run --keep-state -- --open demo.vs
```

`viso run` has no `--release`: hot reload exists only in dev builds. A value of `--env` whose name looks secret (`TOKEN`, `SECRET`, `PASSWORD`, `KEY`, …) is never printed. Only one `viso run` runs per project at a time; a second fails with `ENV_LOCK_HELD`.

The first Ctrl-C stops a build in progress and asks the app to quit; a second ends it at once. Simulators and emulators stay booted. See [Hot reload](/guide/hot-reload).

### What a session prints {#run-output}

Once the app is up, `viso run` reports its connection, then one line per edit you save; a rejected edit prints its diagnostic and the app keeps the last version that compiled:

```text
$ viso run
[viso] dev runtime connected at r1 (desktop)
✓ src/app.vs patch r1 -> r2   16 ms   1 node measure-dirty, 1 node layout-dirty, 1 node paint-dirty, 2 nodes semantics-dirty
error[E3101]: `Column` has no property `gapp`
  --> src/app.vs:12:13
   |
12 |             gapp: 48dp
   |             ^^^^
   = note: did you mean `gap`?
   = help: replace with `gap`

✗ src/app.vs candidate       kept r2   E3101,E3711
```

On a simulator or emulator, the profile is booted first, and the app is installed and launched there:

```text
$ viso run ios --device iphone
[viso] ios iphone: booting
[viso] ios iphone: ready
[viso] ios iphone: launched
[viso] dev runtime connected at r1 (ios-simulator)
```

Without `--device`, the profile comes from `.viso/local.toml`, then your default, then the only one there is; with several and no default a terminal asks, and off a terminal the run fails with `DEVICE_AMBIGUOUS` or `DEVICE_MISSING`. See [Mobile](/guide/mobile#run-on-a-profile). With a web target it serves the page as [`viso serve`](#viso-serve) does and opens a browser.

## viso build

Build the app for a target and write it to `dist/`, without running it.

```text
viso build [TARGET] [--release] [--profile <NAME>]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | this machine when omitted; `headless`, `ios`, `android`, `web-gpu`, `web-dom`, `web-hybrid`, or a device target |
| `--release` | the release profile; the same as `--profile release` |

```bash
viso build
viso build web-gpu --profile shipping
viso build ios --release --json
viso build panel              # a device target from Viso.toml
```

| Target | Output |
|---|---|
| this machine | `dist/macos/`, `dist/windows/` or `dist/linux/`: the executable |
| `headless` | `dist/headless/`: the executable |
| `ios` | `dist/ios/`: a Simulator `.app` |
| `android` | `dist/android/`: an APK for the emulator |
| `web-*` | `dist/web/`: a static site |
| device target | `dist/<name>/`: the executable |

Each directory gets an `artifact.json`. See [Packaging](/guide/packaging#viso-build).

```text
$ viso build
Built host (dev) in 3.3 s
  binary     dist/macos/my_app         24.4 MiB
  manifest   dist/macos/artifact.json  342 B
$ viso build android
Built android (dev) in 92.2 s
  apk        dist/android/my_app.apk     40.2 MiB
  manifest   dist/android/artifact.json  355 B
$ viso build ios
Built ios (dev) in 65.8 s
  app-bundle dist/ios/my_app.app/    24.5 MiB
  manifest   dist/ios/artifact.json  350 B
$ viso build web-gpu
Built web-gpu (dev) in 89.2 s
  html       dist/web/index.html                       448 B
  js         dist/web/my_app.5be320ea74e0eb4a.js       88.4 KiB
  wasm       dist/web/my_app_bg.81f60ad4b674b98b.wasm  281 MiB
  manifest   dist/web/artifact.json                    637 B
```

A `dev` build keeps its debug information — hence the size of that web module. Build `--profile shipping` (or [`viso package`](#viso-package)) for what you publish.

## viso serve

Build a dev artifact for a browser and serve it, hot reloading it — without opening a browser session of its own.

```text
viso serve [TARGET]... [--host <IP>] [--port <N>] [--open] [--lan] [--no-hot-reload]
viso serve <TARGET> --profile release|shipping [--host <IP>] [--port <N>] [--open] [--lan]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]...` | `web-gpu`, `web-dom`, `web-hybrid`, each once, each under its own path when there are several; `[web] default_target` when omitted |
| `--host <IP>` | the address to listen at; one off the loopback interface needs `--lan`, and `0.0.0.0` with it listens on every interface |
| `--port <N>` | the port, strictly; `[web.serve] port` or the next free one after it when omitted (default `8000`) |
| `--open` | open the page in the system's browser |
| `--lan` | serve the network too, at this machine's private address |
| `--no-hot-reload` | keep the session up but apply no edit |
| `--profile release\|shipping` | build that profile once and [preview its bundle](#preview-a-build) instead of a dev session |

```bash
viso serve web-gpu
viso serve web-gpu --port 9000 --open
viso serve web-gpu --lan
viso serve web-gpu web-dom       # /web-gpu/ and /web-dom/ on one port
viso serve web-gpu --profile shipping
```

See [Web](/guide/web#viso-serve).

### Open the page {#open-the-page}

The first build compiles the framework for WebAssembly and takes a minute or two. Then it prints the address to open, and serves and hot reloads until Ctrl-C:

```text
$ viso serve web-gpu
[viso] serving at http://127.0.0.1:8000/
```

`viso run web-gpu` is the same session plus a browser (`--browser chrome|safari|firefox|none`). A web build needs the `wasm32-unknown-unknown` target (`viso doctor web-gpu --fix` adds it) and installs the `wasm-bindgen` your `Cargo.lock` pins under `~/.viso/tools/` the first time, unless the one on your `PATH` is that version.

| Target | Browser |
|---|---|
| `web-gpu` | WebGPU on a secure context — `http://127.0.0.1` and `localhost` count, a plain-HTTP LAN address does not. Without WebGPU the page draws the same pixels with the CPU raster into a 2D canvas |
| `web-dom` | any current browser |
| `web-hybrid` | any current browser; WebGPU for the island |

Verified in Chromium; Safari and Firefox are not yet verified. In the open page, a `.vs` edit patches `web-gpu` in place keeping its state, and rewrites and reloads a `web-dom` page; a Rust edit rebuilds and reloads. The page's console output appears in the terminal.

### On a phone {#serve-on-a-phone}

```text
$ viso serve web-dom --lan
[viso] serving at http://127.0.0.1:8000/ and http://192.168.1.20:8000/
```

Open the second address on a device on the same network; hot reload reaches it too. `--host <IP> --lan` picks the interface (`0.0.0.0` for all of them).

::: warning `--lan` exposes the dev session
Anyone on the network can load the page and drive the session while it runs. A phone's browser offers WebGPU only on a secure context, which a LAN address is not, so a `web-gpu` page falls back to the CPU raster there; `web-dom` pages are unaffected.
:::

### Preview a release or shipping build {#preview-a-build}

```text
$ viso serve web-gpu --profile shipping
[viso] the page downloads 841 KiB at startup, 1.14 MiB more as the app needs it (6.42 MiB uncompressed)
[viso] serving at http://127.0.0.1:8000/
```

With `--profile release` or `--profile shipping`, `viso serve` builds that profile once and serves its `dist/web/` bundle as a static host would: the `.br` or `.gz` copy the browser accepts, cross-origin isolation for a threaded bundle, and the dev server's security headers. The size line counts each file at its smallest copy; "more as the app needs it" is the lazily loaded module of a split build, and it is left out when there is none. There is no dev session: no hot reload, no reconnect, so rerun after an edit. A preview takes one target; several, or `--no-hot-reload`, is `CLI_USAGE`. `--open`, `--port`, `--lan` and `[web.serve]` work as for a dev session. See [How each profile builds for the web](/guide/web#how-each-profile-builds-for-the-web).

## viso fmt

Lay `.vs` sources out in the one canonical format.

```text
viso fmt [PATH]... [--check] [--simplify]
```

| Argument / option | Meaning |
|---|---|
| `[PATH]...` | files and directories to format; the project's `src/` and `tests/`, and `Viso.toml`, when none is named |
| `--check` | write nothing; exit `1` naming each file that is not formatted |
| `--simplify` | first write each value short (`center` for `Align::center`), keeping what the file still compiles with |

```bash
viso fmt
viso fmt src/app.vs
viso fmt --check
viso fmt --simplify
```

## viso check

Check the project's `.vs` sources and `Viso.toml` without building.

```text
viso check [TARGET] [--watch] [--cargo] [--a11y <LEVEL>] [--i18n <LEVEL>]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | check for a target's configuration and input devices; a device target by name. Without one: this machine and the mobile targets `Viso.toml` configures |
| `--watch` | check again after every change, until Ctrl-C |
| `--cargo` | check the Rust code too, with `cargo check` |
| `--a11y <LEVEL>` | `warn` (default) or `strict`: accessibility findings as errors |
| `--i18n <LEVEL>` | `warn` (default) or `strict`: localization findings, literal text included, as errors |

```bash
viso check
viso check ios --cargo
viso check --watch --json
viso check --a11y strict --i18n strict
```

See [Checking](/guide/checking).

## viso schema

Show the typed schema of a widget, component, native library, function or type.

```text
viso schema <SYMBOL> | --search <TERM> | --list <GROUP>
```

| Argument / option | Meaning |
|---|---|
| `<SYMBOL>` | by full path or a `::`-suffix, optionally with `.member`: `Button`, `viso::widgets::Button`, `Button.text`, `text::upper` |
| `--search <TERM>` | every symbol and member whose path contains `TERM`, ignoring case |
| `--list <GROUP>` | `widgets`, `components` (the project's), `natives` or `types` |

```bash
viso schema Button
viso schema --search text
viso schema --list components
```

## viso explain

Explain a diagnostic code: why it is raised and how to fix it.

```text
viso explain <CODE> | --list
```

```bash
viso explain E3101
viso explain C0006
viso explain ENV_LOCK_HELD
viso explain --list
```

See the [Diagnostics reference](/reference/diagnostics).

## viso dump

Print one of the compiler's intermediate forms of the project.

```text
viso dump <KIND> [INPUT] [--symbol <PATH>] [--out <FILE>]
```

| Argument / option | Meaning |
|---|---|
| `<KIND>` | `ast`, `hir`, `ui-ir`, `reactive-ir`, `behavior-ir`, `shader-ir`, `system-ir` or `module-graph` |
| `[INPUT]` | a `.vs` file, or a declaration by path or `::`-suffix (`Counter`); every file when omitted |
| `--symbol <PATH>` | narrow a file's dump to one declaration, optionally with `.member` |
| `--out <FILE>` | write to `FILE` instead of printing |

```bash
viso dump ui-ir src/app.vs
viso dump reactive-ir Counter
viso dump behavior-ir --symbol App.increment src/app.vs
```

See [Debugging](/guide/debugging#viso-dump).

## viso lsp

Start the `.vs` language server for an editor, speaking LSP over stdio.

```text
viso lsp --stdio
```

It runs `viso-lsp`, found next to `viso` or on the `PATH`. Does not take `--json`. See [Editor setup](/guide/editor-setup).

## viso test

Run the project's tests.

```text
viso test [DOMAIN] [SCENARIO] [OPTIONS]
```

| Argument / option | Meaning |
|---|---|
| `[DOMAIN]` | `unit`, `ui`, `game` or `all`; every domain when omitted |
| `[SCENARIO]` | one scenario of `ui` or `game`: `tests/<domain>/<SCENARIO>.tape` |
| `--filter <PATTERN>` | only cases whose name contains `PATTERN` |
| `--exact` | `--filter` names a case exactly |
| `--fail-fast` | stop at the first failed case |
| `--nocapture` | show what every case writes |
| `--update-snapshots` | rewrite each missing or changed golden a UI scenario takes, instead of failing |
| `--target <TARGET>` | where UI scenarios run: `headless` (default), `ios`, `android`, `web-gpu` |
| `--device <ID>` | the simulator or emulator profile (`--target ios`, `android`) |
| `--frames <N>` | game: the fixed ticks to run |
| `--seed <SEED>` | game: the random seed, over the tape's |
| `--tape <PATH>` | game: replay this input tape instead of the scenario's |
| `--sheet <PATH>` | game: also draw each run as a PNG sheet of its frames |

```bash
viso test
viso test ui clicks
viso test ui --target ios --device iphone
viso test game jump --frames 600 --seed 1234
viso test ui --update-snapshots
```

::: warning Planned
The `web` domain, and UI scenarios on `--target web-dom` or `web-hybrid`, are not available yet.
:::

See [Testing](/guide/testing).

## viso snapshot

Take the snapshots UI scenarios take, and hold them to their goldens in `tests/snapshots/`.

| Subcommand | Does |
|---|---|
| `viso snapshot capture [NAME] [--output <DIR>]` | render and write each snapshot as its golden |
| `viso snapshot compare [NAME]` | compare each snapshot to its golden; departures go to `target/viso/snapshots/` |
| `viso snapshot update [NAME] [--filter <PATTERN>]` | rewrite only the goldens that are missing or no longer match |

`NAME` is a scenario (`tests/ui/<NAME>.tape`), or a component (`Name`, `module::Name`) shown alone with its inputs at their defaults; every scenario and component golden when omitted. `--target headless` is the only target.

```bash
viso snapshot capture
viso snapshot capture ui::Card
viso snapshot compare
viso snapshot update --filter settings
```

## viso preview

Show a generated `.vs` file's component alone, in a sandboxed headless run.

```text
viso preview <FILE> [COMPONENT] [--grant <CAPABILITY>]... [--output <DIR>]
```

| Argument / option | Meaning |
|---|---|
| `<FILE>` | the `.vs` file, compiled with the project's package |
| `[COMPONENT]` | the component to show; the one the file exports when omitted |
| `--grant <CAPABILITY>` | a capability granted beside `ui.basic`, `gpu.draw.sandboxed` and `asset.read.package`; repeatable |
| `--output <DIR>` | write the snapshot into `DIR` instead of `target/viso/preview/` |

```bash
viso preview gen/card.vs
viso preview gen/card.vs Card --grant clipboard.write
```

A call outside the grants is reported as `E6103` and rolled back; the view keeps running.

## viso inspect

Inspect the running app: its nodes and their source, what it holds for them, what it drew.

```text
viso inspect [--target <TARGET>] [--device <ID>] [--attach <SESSION>] [--run]
viso inspect tree   [APP OPTIONS]
viso inspect query  <SELECTOR> [APP OPTIONS]
viso inspect node   <SELECTOR | INDEX:GENERATION> [APP OPTIONS]
viso inspect frame  [--window <N>] [APP OPTIONS]
viso inspect state  [<NAME>] [--window <N>] [APP OPTIONS]
viso inspect events [--window <N>] [--seconds <S>] [APP OPTIONS]
viso inspect lint   [--rule <RULE>]... [APP OPTIONS]
viso inspect drive  <STEP>... | --file <PATH>  [--target <TARGET>] [--device <ID>]
```

Without a subcommand it attaches to a session and follows the first window's events until Ctrl-C.

| Subcommand | Shows |
|---|---|
| `tree` | every node, window by window, with its box, semantics and declaring source |
| `query <SELECTOR>` | the nodes a selector selects |
| `node <SELECTOR>` | resolved layout, style and content, transform chain, dirty classes, interaction states, event route, bound states, paint primitives |
| `frame` | a window's last frame: counters, draw batches, damage, GPU resources and caches |
| `state [<NAME>]` | a window's states, view by view, then its Rust cells: each value as source writes it, the nodes a change marks, and the computeds, effects and hooks that read it |
| `events` | each input event and the nodes it reached, focus moves, each node marked dirty and why |
| `lint` | what a user would stumble on: `unnamed-interactive` controls, `truncated-text`, `low-contrast` text (below WCAG's 4.5:1, 3:1 from 24 px), controls that `overlap`; `--rule` picks rules, findings exit `1` |
| `drive <STEP>...` | play scenario steps (or `--file` a `.tape`) against the session's first window, each once the app settles; the first failed step exits `1`. Session targets only, not `headless` |

| Option | Meaning |
|---|---|
| `--target <TARGET>` | `headless` (a headless run built for the inspection), or the session of `ios`, `android`, `web-gpu`, `web-dom`, `web-hybrid`; this machine's session when omitted |
| `--device <ID>` | the session's simulator or emulator profile |
| `--scenario <NAME>` | the UI scenario a headless run plays first (`--target headless`) |
| `--window <N>` | the window, by its index in the tree (default `0`) |
| `--seconds <S>` | how long to follow events; until interrupted when omitted |
| `--attach <SESSION>` | a session by the ID `viso run` reports, or its first characters |
| `--run` | start `viso run` first and attach once its app connects |

Selectors: a type (`Button`, a component), `#name`, `.Style`, `[attribute]` or `[attribute=value]`, joined by a space (descendant) or `>` (child); several separated by `,`.

```bash
viso inspect
viso inspect --run --target ios
viso inspect query '[role=check_box][checked]' --json
viso inspect node '#save'
viso inspect state items --json
viso inspect tree --target headless --scenario login
viso inspect events --seconds 10 --json
viso inspect lint --rule low-contrast --target headless --scenario login
viso inspect drive 'click button "Sign in"' 'wait for "Welcome"'
viso inspect drive --file tests/ui/login.tape --json
```

A query with no matches is not an error. See [Debugging](/guide/debugging#viso-inspect).

## viso profile

Sample the frames the running app draws: their time, phase by phase, and the work they count.

```text
viso profile [TARGET] [OPTIONS]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | `headless` (a headless run), or the session of `ios`, `android`, `web-*`; this machine's session when omitted |
| `--device <ID>` | the session's simulator or emulator profile |
| `--frames <N>` | sample `N` frames (1–100000) |
| `--seconds <S>` | sample for `S` seconds; 5 when neither is given, whichever ends first when both are |
| `--output <PATH>` | where to write the trace; under `target/viso/traces/` when omitted |
| `--chrome <PATH>` | also write Chrome trace-event JSON, for Perfetto or `chrome://tracing` |
| `--scenario <NAME>` | the UI scenario a headless run plays while profiled |
| `--drive <CHANGE>` | `resize`, `rescale` or `recreate` the launch window every frame while sampling (not `headless`) |

```bash
viso profile --frames 600
viso profile ios --device iphone --seconds 10 --chrome trace.json
viso profile headless --scenario scroll --json
viso profile --drive resize --frames 120
```

See [Debugging](/guide/debugging#viso-profile).

## viso game

Talk to the game `viso run` is playing, or prepare the package's game data. `<GAME>` names the game by its `.vs` file: a path from the project root, with or without `.vs`, or the file's stem.

| Subcommand | Does |
|---|---|
| `viso game peek <GAME> <SYSTEM.STATE>` | print a state of the running game as JSON |
| `viso game record <GAME> --output <PATH> [--seconds <S> \| --ticks <N>]` | restart the World and record the next stretch of play as an input tape (10 seconds by default) |
| `viso game replay <GAME> [--seconds <S>]` | rerun the last seconds of play on the code running now |
| `viso game bake [--out <DIR>]` | bake each `Scene` constant into a level under `target/viso/levels/` (or `DIR`) |
| `viso game fetch [PACK]... [--force]` | fetch the asset packs `[packs.<name>]` names into `assets/packs/`, checking each `sha256` |

```bash
viso game peek movement Player.score
viso game record movement --output runs/jump.tape --seconds 30
viso game replay movement --seconds 3
viso game fetch
```

See [Games](/guide/game).

## viso package

Build the app as its platform ships it, signed.

```text
viso package [TARGET] [--signing <POLICY>] [--dry-run] [--profile <NAME>]
```

| Argument / option | Meaning |
|---|---|
| `[TARGET]` | this machine when omitted; `ios`, `android`, `web-gpu`, `web-dom` or `web-hybrid` |
| `--signing <POLICY>` | `auto` (default): the identity configured or found, else as far as the platform allows, with a warning; `required`: only with a real identity; `off` |
| `--dry-run` | print the metadata, signing, steps and files, and build nothing |
| `--profile <NAME>` | `shipping` (default) or `release`; `dev` is an error |

```bash
viso package
viso package android --signing required
viso package ios --dry-run
```

See [Packaging](/guide/packaging#viso-package).

A package needs `version`, and on macOS, iOS and Android `bundle_id`, in `[package]`; an icon is optional but warned about:

```toml [Viso.toml]
[package]
name = "my_app"
language = "1.0"
display_name = "My App"
bundle_id = "com.example.myapp"
version = "1.0.0"
build = 1                        # CFBundleVersion / versionCode: raise it for every store upload

[package.icons]
source = "assets/icon.png"       # a square PNG of at least 1024 px
```

`--dry-run` validates all of it, signing included, before a long build:

```text
$ viso package --dry-run
warning[PACKAGE_UNSIGNED]: the app is signed ad hoc: it runs on the Mac that built it, and Gatekeeper refuses it elsewhere
 = note: sign it with a Developer ID Application identity: name it in `[package.macos] identity`, or add its certificate to the keychain

Package macos (shipping)
  id           com.example.myapp
  name         My App
  version      1.0.0 (1)
  signing      signed ad hoc
  steps        1. compile
               2. bundle My App.app
               3. sign it ad hoc
               4. make the disk image my_app-1.0.0-aarch64.dmg
  output       dist/macos/My App.app
               dist/macos/my_app-1.0.0-aarch64.dmg
```

Each desktop OS packages its own apps: macOS on a Mac, Windows on Windows, Linux on Linux. Every key is in [`[package]`](/reference/viso-toml#package); permissions and links are in [Packaging](/guide/packaging#describe-the-app).

### macOS {#package-macos}

```text
$ viso package
Packaged macos (shipping) in 103.4 s, signed ad hoc
  app-bundle dist/macos/My App.app/               6.98 MiB
  dmg        dist/macos/my_app-1.0.0-aarch64.dmg  3.57 MiB
  manifest   dist/macos/artifact.json             527 B
```

An ad hoc signature runs only on the Mac that made it. To distribute outside the App Store:

1. Get a **Developer ID Application** certificate into the keychain (Xcode → Settings → Accounts, or the Apple Developer site); `security find-identity -v -p codesigning` lists it.
2. Save notarization credentials once: `xcrun notarytool store-credentials example-notary --apple-id you@example.com --team-id ABCDE12345`.
3. Name both, then package with `--signing required`:

   ```toml [Viso.toml]
   [package.macos]
   identity = "Developer ID Application: Example (ABCDE12345)"
   notary_profile = "example-notary"
   ```

The app is signed with the hardened runtime and a timestamp, notarized, and the ticket stapled to the app and the disk image. In CI, notarization can take an App Store Connect API key from `VISO_NOTARY_KEY`, `VISO_NOTARY_KEY_ID` and `VISO_NOTARY_ISSUER`. Without an identity, `--signing required` stops before building:

```text
error[PACKAGE_SIGNING]: no Developer ID Application identity to sign the app with
```

::: warning Not yet verified
Signing with a real Developer ID and notarizing are not yet verified with real credentials.
:::

### Windows and Linux {#package-windows-linux}

On Windows, `viso package` writes `dist\windows\my_app-1.0.0-x86_64.zip` and, with an icon, an `.msix`; sign it with `[package.windows] identity`, `timestamp_url` and `publisher` (the certificate's exact subject). An unsigned MSIX installs on a development machine with `Add-AppxPackage -AllowUnsigned .\my_app-1.0.0-x86_64.msix`.

On Linux it writes `dist/linux/my_app-1.0.0-<arch>.tar.gz`: the executable, a `.desktop` entry and a 512 px icon. The entry runs the app by name (`Exec=my_app`): put the executable on your `PATH` and copy the entry to `~/.local/share/applications/` to add it to the desktop's menu.

::: warning Not yet verified
Windows and Linux packages are built and compile-checked but have not been run from these steps; Windows signing with `signtool` is not yet verified.
:::

### Android {#package-android}

```text
$ viso package android
warning[PACKAGE_UNSIGNED]: the package is signed with the debug keystore: a store refuses it
 = note: name the release keystore in `[package.android] keystore` and `key_alias`
Packaged android (shipping) in 91.9 s, signed with the debug keystore
  apk        dist/android/my_app-1.0.0.apk  7.72 MiB
  aab        dist/android/my_app-1.0.0.aab  7.71 MiB
  manifest   dist/android/artifact.json     528 B
```

The `.apk` installs directly ([on an emulator or a phone](#install-an-apk)); the `.aab` is what Google Play takes. It carries `arm64-v8a` unless `[package.android] abis` lists more. For release, create an upload keystore once and name it — the passwords come only from the environment:

```bash
keytool -genkeypair -v -keystore signing/release.jks -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000
```

```toml [Viso.toml]
[package.android]
keystore = "signing/release.jks"
key_alias = "upload"
```

```bash
export VISO_ANDROID_KEYSTORE_PASSWORD=…     # and VISO_ANDROID_KEY_PASSWORD when the key's differs
viso package android --signing required
```

Upload the `.aab` in the Google Play Console; Play App Signing re-signs it, and your keystore stays the upload key. Raise `build` for every upload.

::: warning Not yet verified
Uploading to Google Play is not yet verified.
:::

### iOS {#package-ios}

An `.ipa` runs on devices, which install only a signed one. You need an Apple Developer account, an *Apple Distribution* (or *Apple Development*) certificate in the keychain, and a provisioning profile for the bundle ID — *Ad Hoc* for registered devices, *App Store* for TestFlight and the App Store:

```toml [Viso.toml]
[package.ios]
team_id = "ABCDE12345"
provisioning_profile = "signing/my_app.mobileprovision"
# identity = "Apple Distribution: Example (ABCDE12345)"   # found in the keychain when omitted
```

Without them `--signing auto` writes an unsigned `.ipa` and warns; `--signing required` stops and exits `6`:

```text
$ viso package ios
warning[PACKAGE_UNSIGNED]: the `.ipa` is not signed: no device installs it until it is
 = note: name the provisioning profile in `[package.ios] provisioning_profile`
 = note: add an Apple Distribution certificate to the keychain, or name an identity in `[package.ios] identity`
Packaged ios (shipping) in 120.1 s, unsigned
  ipa        dist/ios/my_app-1.0.0.ipa  3.44 MiB
  manifest   dist/ios/artifact.json     377 B
```

It builds for `aarch64-apple-ios` (`rustup target add aarch64-apple-ios`). The CLI stops at the `.ipa`: install a signed one on your own devices from Xcode's *Devices and Simulators* window or Apple Configurator, and upload one for TestFlight with Apple's Transporter app, raising `build` each time.

::: warning Not yet verified
`.ipa` packages are not yet signed with real credentials, installed on a device or uploaded to TestFlight.
:::

### Web {#package-web}

```text
$ viso package web-gpu
Packaged web-gpu (shipping) in 118.1 s, unsigned
  site       dist/web/site/                     11.9 MiB
  archive    dist/web/my_app-1.0.0-web-gpu.zip  7.87 MiB
  manifest   dist/web/artifact.json             520 B
```

```text
dist/web/site/
├── index.html                          (+ .br, .gz)
├── my_app.516b025752942401.js          (+ .br, .gz)  the glue
├── my_app_bg.5ac07681bf7c0b32.wasm     (+ .br, .gz)  what startup needs: 3.1 MB, 0.95 MB as Brotli
├── my_app_lazy.13b4614ec30ca5bb.wasm   (+ .br, .gz)  everything else, loaded lazily
└── snippets/
```

`site/` is plain static files for any static host — a web server, an object store behind a CDN, GitHub Pages, Netlify, Cloudflare Pages. Serve `.wasm` as `application/wasm`; revalidate `index.html` (and `sw.js`) and cache the hashed files for good; send the `.br` / `.gz` copies to browsers that accept them; use HTTPS, which `web-gpu` needs for WebGPU anywhere but `localhost`. To try it locally:

```bash
cd dist/web/site && python3 -m http.server 8080    # serves .wasm as application/wasm
```

A shipping build needs `wasm-opt` (Binaryen). See [Web](/guide/web#build-a-site) for the profile settings.

## viso updater

Make the key a desktop app's updates are signed with, and the feed it checks for them. See [Updates for desktop apps](/guide/packaging#updates-for-desktop-apps).

```text
viso updater keygen
viso updater feed <ENTRY>... [--notes <TEXT>] [--base-url <URL>] [--out <FILE>]
```

`keygen` needs no project. It prints a new key's public key, for `[package.update] public_key`, and its secret, for `VISO_UPDATE_SIGNING_KEY`. With `--json` it is one `result`: `{"public_key","secret"}`.

`feed` merges the `update.json` each platform's `viso package` wrote into one feed, by default `./update.json`.

| Option | Meaning |
|---|---|
| `<ENTRY>...` | the `update.json` beside each platform's package of the release |
| `--notes <TEXT>` | the release notes the app shows with the update |
| `--base-url <URL>` | where the packages are served, put before each file name; by default each sits beside the feed |
| `--out <FILE>` | the file to write, replaced whole |

Every entry must be of the same version and verify against the project's `public_key`; otherwise the command fails with `PACKAGE_UPDATE_FEED` (exit 6). With `--json` the result is `{"path","version","targets"}`.

```bash
viso updater keygen
viso updater feed dist/*/update.json --notes "Faster sync"
```

## viso export

Generate source a web project owns from the app's view.

```text
viso export html  [COMPONENT] [--out <DIR>] [--static] [--force]
viso export solid [COMPONENT] [--out <DIR>] [--force]
```

| Argument / option | Meaning |
|---|---|
| `[COMPONENT]` | `Name` or `module::Name`; the one `src/app.vs` exports when omitted |
| `--out <DIR>` | the directory to write; `export.<kind>.out_dir`, else `dist-html` / `web-solid` |
| `--static` | (`html`) write no JavaScript; a view that needs it is an error |
| `--force` | replace the directory even where it holds files the export did not write or that were edited since |

```bash
viso export html
viso export html ui::Card --static --out card
viso export solid --force
```

```text
$ viso export html
Exported html in 3 files
  export-dir dist-html/  160 KiB
$ viso export solid
Exported solid in 11 files
  export-dir web-solid/  169 KiB
  next: cd web-solid && npm install && npm run dev
```

`dist-html/` holds `index.html`, `styles.css` and `app.js`; `web-solid/` is a Vite project whose SolidJS component is the view.

See [Export](/guide/export).

## viso update

Update this `viso`, and the `viso-lsp` beside it, to the newest release.

```text
viso update [--check]
```

```bash
viso update --check   # only tell whether a newer release is out
viso update
```

The releases come from the sparse index Cargo reads: the mirror your Cargo configuration replaces crates.io with (`[source.crates-io] replace-with`), else crates.io's. `VISO_REGISTRY_INDEX` names another — an `https://` index root, or a directory laid out as one.

A `viso` Cargo installed from the registry is installed again with `cargo install viso-cli --version =<newest> --locked`, and a registry-installed `viso-lsp` follows at the same version. One installed from a checkout or from Git is not replaced: the run fails with `UPDATE_SOURCE` and names the `cargo install` to run. When the newest release needs a newer Rust than yours, `viso update` installs the newest one your Rust builds and warns with `UPDATE_RUST`. On Windows the running `viso.exe` is moved aside as `viso.old.exe` first and removed on a later run.

Every two hours a command run at a terminal looks for a release in the background, never waiting on the network, and says once when one is out:

```text
[viso] viso 0.2.0 is out, this is 0.1.0: run `viso update`
```

It stays quiet under `--json`, `--quiet` and `--offline`, in CI (`CI` set) and with `VISO_NO_UPDATE_CHECK=1`. What it found is kept in `~/.viso/update-check.json`.

## viso clean

Remove `target/viso/`: builds, caches, dev state, traces and locks. Never touches `dist/` or `~/.viso/`.

```bash
viso clean
viso clean --target-dir /tmp/out
```

Refuses with `ENV_LOCK_HELD` while another `viso` holds a lock there.

## viso completion

Write the script that completes `viso` commands in a shell.

```text
viso completion <SHELL>
```

`SHELL` is `bash`, `zsh`, `fish` or `powershell`.

```bash
viso completion zsh > ~/.zfunc/_viso
source <(viso completion bash)
viso completion fish | source
```

## viso studio

There is no `viso studio`. The graphical views over a running app — the inspector, the event stream and the profiler — live in the [editor extensions](/guide/editor-setup), which run `viso inspect` and `viso profile` underneath.

## JSON output

`--json` switches every command (except `lsp` and `completion`) to a stream of events: one JSON object per line on stdout, written as the command goes, ending with a `summary`.

```json
{"schema":"viso.cli.event","schema_version":1,"seq":0,"type":"summary","timestamp_ms":1792223904138,"session_id":"1328a-18df42252ba20f78","command":"check","payload":{"status":"success","exit_code":0,"elapsed_ms":8,"warning_count":0,"error_count":0,"artifact_count":0,"package":"my_app","file_count":1}}
```

| Event `type` | Carries |
|---|---|
| `progress` | phase, message, current, total |
| `diagnostic` | severity, code, message, location, related spans, notes, fixes |
| `artifact` | kind, path, target, profile, build id, size, hash |
| `device` | a simulator or emulator's state: booting, ready, installing, launched, stopped |
| `test` | name, domain, status (`pass`, `fail`, `skip`), duration |
| `trace` | a game tick's probe values |
| `profile` | frame metrics: p50, p95, max |
| `inspect` | an event in the inspected app: input, focus, dirty |
| `server` | url, host, port, lan |
| `dev` | one edit's outcome in a dev session: `applied`, `rejected`, `held`, `warm_restarted` |
| `doctor_check` | name, status (`ok`, `warn`, `missing`, `error`), suggestion |
| `result` | the answer of a query command: config, schema, explain, dump, `--dry-run` |
| `log` | output of the app, a device or a tool |
| `summary` | status, exit code, elapsed time, counts |

Under `--json`, the app's and tools' output arrive as `log` events, so stdout is never mixed. `summary.payload.exit_code` is always the process's exit code. Within a `schema_version`, events only gain optional fields, new types and new values; ignore what you do not know.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | success |
| `1` | the sources, configuration or tests failed: diagnostics, failed expectations, snapshot mismatches |
| `2` | the command line was wrong: unknown command or flag, conflicting flags, a bad argument |
| `3` | the environment is missing something: an SDK, a tool, a target, a device; or a lock is held |
| `4` | the build failed: Rust compile, link or shader errors |
| `5` | running failed: the app crashed, a device could not be reached, a test runner crashed |
| `6` | packaging, signing or exporting failed |
| `7` | an internal protocol or tooling failure |
| `130` | interrupted (Ctrl-C, SIGINT, SIGTERM) |

Every CLI diagnostic code maps to one exit code: `CLI_*` 2, `ENV_*` 3, `BUILD_*` 4, `RUN_*` 5, `TEST_*` 1, `PACKAGE_*` and `EXPORT_*` 6, `INTERNAL_*` 7.

## In scripts and CI

- **No prompts off a terminal.** A command that would ask a question — which emulator, whether to accept licenses — asks only when stdin, stdout and stderr are all a terminal and `CI` is not set. Otherwise it fails at once with a diagnostic naming the flag that answers it.
- **Cancelling is clean.** The first Ctrl-C or SIGTERM stops new work, ends the tools `viso` started, and finishes or rolls back the step in progress; the command exits `130`. A second Ctrl-C ends it at once.
- **Locks.** Two `viso` processes never write the same thing at once. A build waits for another build of the same target; a second `viso run` in the same project fails with `ENV_LOCK_HELD`. A lock not refreshed for 90 seconds is taken over.
- **Secrets** — such as the Android keystore's passwords — come from the environment and are never printed, not even with `--verbose`.

```bash
set -e
viso doctor --json
viso fmt --check
viso check --a11y strict --json
viso test --json
viso build --profile release
viso package --signing required
```
