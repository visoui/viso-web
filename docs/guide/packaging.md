# Building and packaging

`viso build` makes something that runs; `viso package` makes something that ships — optimized, with its name, version and icon, signed. This page covers both: build profiles, the metadata a package needs, permissions and deep links, document types, signing on each platform, and the manifest every build leaves behind.

## `viso build`

```bash
viso build                             # for this machine, dev profile
viso build --release                   # the release profile
viso build ios                         # an iOS Simulator .app
viso build android                     # an APK for the emulator
viso build web-gpu --profile shipping  # the smallest web bundle, precompressed
viso build headless                    # for tests and tooling
```

`viso build` builds and stops — nothing is launched. Output goes to `dist/<platform>/` with an `artifact.json` beside it:

```text
Built headless (dev) in 4.3 s
  binary     dist/headless/my_app         25.7 MiB
  manifest   dist/headless/artifact.json  341 B
```

Before Cargo runs, the build does every check `viso check` does; an error stops it there. Builds are cached by everything that goes into them, and an unchanged build is reused and reported as `unchanged`. `dist/<platform>/` is swapped in atomically: it always holds either the old complete output or the new one.

### Profiles

A **target** is where the app runs; a **profile** is how it is built. There are exactly three:

| Profile | For | `opt_level` | `strip` | `source_maps` | `symbols` | Dev runtime |
|---|---|---|---|---|---|---|
| `dev` | `viso run`, day-to-day builds | `0` | no | yes | no | yes |
| `release` | trying a release build | `3` | no | no | yes | no |
| `shipping` | what you ship; `viso package`'s default | `s` (size) | yes | no | yes | no |

```bash
viso build --profile release
viso build --release          # the same
```

A profile's settings come from `[profile.<name>]` in `Viso.toml`, over its defaults:

```toml [Viso.toml]
[profile.release]
source_maps = true

[profile.shipping]
opt_level = 3
```

`viso config show --profile shipping` shows what a profile resolves to and where each value came from.

::: info No `web-release`
Profiles never combine with targets into names like `web-release` or `android-debug`. Write `viso build web-gpu --profile release`.
:::

## `viso package`

```bash
viso package                   # this machine: macOS, Windows or Linux
viso package ios               # an .ipa
viso package android           # an APK and an app bundle
viso package web-gpu           # a site directory and a zip
viso package --dry-run         # say what it would make, build nothing
```

It builds the `shipping` profile by default. `--profile release` is allowed; `dev` is not — a package never contains the dev runtime.

| Platform | What it writes in `dist/<platform>/` |
|---|---|
| macOS | `<Display Name>.app`, and `<name>-<version>-<arch>.dmg` with an `/Applications` link |
| Windows | `<name>-<version>-<arch>.zip`, and with an icon `<name>-<version>-<arch>.msix` |
| Linux | `<name>-<version>-<arch>.tar.gz`: the executable, a `.desktop` entry, a 512 px icon |
| iOS | `<name>-<version>.ipa`, for devices, its icon compiled into an asset catalog |
| Android | `<name>-<version>.apk` and `.aab`, one library per ABI |
| Web (`web-gpu`, `web-dom`, `web-hybrid`) | `site/` and `<name>-<version>-<target>.zip` |

Archives are written by Viso itself: the same files give the same bytes.

### Debug symbols

`release` and `shipping` packages keep the program's debug symbols in `dist/<platform>/symbols/`, beside the package, never in it. A crash report from the field (see [`viso-crash`](/ecosystem/extensions#viso-crash)) can name its frames only with the symbols of the build that crashed, so keep each release's `symbols/` with it.

| Platform | What `symbols/` holds |
|---|---|
| macOS, iOS | `<bin>.dSYM`, packed by `dsymutil` as the program links |
| Windows | `<bin>.pdb`, written by the linker |
| Linux | `<bin>.debug`, split off with `objcopy`; the program it ships is linked to it by name |
| Android | `native-debug-symbols.zip`, each ABI's unstripped library, as Play Console takes it |

The program is built with line tables, which give each frame's function, file and line, unless `source_maps` keeps all its debug info. What ships carries none of it. On Linux and Android the program also gets a build id, which crash servers match it to its symbols by. On Linux the split needs `objcopy` or `llvm-objcopy`, on the path or in the Rust toolchain (`rustup component add llvm-tools`). Without one, `PACKAGE_SYMBOLS` warns and the package keeps no symbols. A web package's debug info is its [source maps](/guide/web#how-each-profile-builds-for-the-web). To package without symbols, set `symbols = false` in `[profile.<name>]` or `VISO_SYMBOLS=false`.

## Describe the app

`viso package` reads `[package]` in `Viso.toml`:

```toml [Viso.toml]
[package]
name = "notes"
display_name = "Notes"          # the name under the icon; `name` by default
bundle_id = "com.example.notes" # needed on macOS, iOS and Android
version = "1.0.0"               # needed everywhere
build = 42                      # iOS CFBundleVersion, Android versionCode; 1 by default
orientation = "portrait"        # any, portrait or landscape

[package.icons]
source = "assets/icon.png"      # a square PNG of at least 1024 px
```

Every icon size is rendered from the one source, or from a platform's own under `[package.icons.ios]`, `[package.icons.android]` and the like; [Menus, Tray & Icons](/guide/desktop#the-app-icon) says what each platform gets, and how macOS treats an icon that isn't a rounded square. It is all checked before anything is built, each problem at its line:

```text
error[C0006]: `package.version` is required to package
 = note: add `version = "1.0.0"` under `[package]`

error[C0006]: `package.bundle_id` is required to package for macOS
 = note: add `bundle_id = "com.example.app"` under `[package]`

warning[C0006]: no `[package.icons] source`: the app shows the system's default icon
 = note: add `[package.icons]` with `source = "assets/icon.png"`, a square PNG of at least 1024 pixels
```

### Permissions

```toml [Viso.toml]
[package.permissions]           # what the app asks for, and the reason the system shows
camera = "Scans receipts into notes"
microphone = "Records voice notes"
network = "Syncs notes with your account"
```

| Permission | Becomes |
|---|---|
| `camera`, `microphone`, `location`, `photos`, `contacts`, `bluetooth`, `notifications` | Info.plist usage strings and entitlements on Apple platforms, `<uses-permission>` on Android, capabilities in a Windows MSIX |
| `biometrics` | Face ID's reason on iOS, `USE_BIOMETRIC` on Android; Touch ID and Windows Hello ask without one |
| `calendars` | the calendars' reasons and entitlement on Apple platforms, `READ_CALENDAR` and `WRITE_CALENDAR` on Android, `appointments` in an MSIX |
| `reminders` | the reminders' reasons on Apple platforms; Android and Windows keep no reminders |
| `network` | `INTERNET` on Android, a capability in an MSIX; a release build reaches the network only when it declares it |

### Links that open the app

```toml [Viso.toml]
[package.links]
schemes = ["notes"]             # notes://… opens the app
hosts = ["notes.example.com"]   # https://notes.example.com/… opens it on iOS and Android
```

Each becomes what the platform reads: `CFBundleURLTypes` and associated domains on Apple platforms, intent filters on Android, a protocol extension in an MSIX, a scheme handler in the Linux `.desktop` entry. Each host's site must vouch for the app with `/.well-known/apple-app-site-association` (iOS) and `/.well-known/assetlinks.json` (Android): `viso package` writes both under `dist/<platform>/well-known/`, ready to upload — the iOS one names the app under its team (`[package.ios] team_id`, else the provisioning profile's), the Android one the certificate the APK is signed with. An app Google Play re-signs needs the Play Console's fingerprint in `assetlinks.json` too. Development builds declare the same links, so a simulator or emulator opens them too; `viso run --open-url notes://open/42` starts the app with a link, as the system would hand it over.

The app receives every link — the one that started it and each that arrives while it runs, in order — in `Application::on_open_url`:

```rust
fn on_open_url(&mut self, cx: &mut viso::ui::EventCx<'_>, url: &str) {
    if let Some(id) = url.strip_prefix("notes://open/") {
        // write state, spawn a task, open a window
    }
}
```

In `.vs`, any node can handle it with `on open_url(e)`, after the app; [`viso::url`](/reference/stdlib#viso-url) takes `e.url` apart. See [Navigation](/guide/navigation#deep-links) for routing a link to a page.

### Files that open the app

```toml [Viso.toml]
[[package.documents]]
name = "Notes Document"     # what the system calls such files
extensions = ["note"]
owned = true                # a kind of the app's own, declared by it

[[package.documents]]
name = "Markdown"
extensions = ["md", "markdown"]
role = "viewer"             # "editor" (the default) opens and saves them
```

A file of one of these kinds then opens the app from Finder or Explorer, an "Open With" menu, or a drop on its Dock icon. Each type becomes `CFBundleDocumentTypes` on Apple platforms (with an exported type declaration for an `owned` one, `<bundle id>.<extension>`), an `ACTION_VIEW` intent filter on Android, a file type association in an MSIX, and `MimeType=` in the Linux `.desktop` entry, beside a shared-mime-info file (`<name>.xml`, for `~/.local/share/mime/packages/`) naming the extensions the system does not know. `mime` gives the MIME types; common extensions (`txt`, `md`, `json`, `pdf`, `png`, …) have theirs already.

The app receives the files in `Application::on_open_files`, in order with its links:

```rust
fn on_open_files(&mut self, cx: &mut viso::ui::EventCx<'_>, paths: &[std::path::PathBuf]) {
    for path in paths {
        // read it, open a window for it
    }
}
```

In `.vs`, `on open_files(e)` hears the same batch as `e.paths`. Read and save a document through `viso::documents`, which works on it where it came from:

```rust
fn on_open_files(&mut self, cx: &mut viso::ui::EventCx<'_>, paths: &[std::path::PathBuf]) {
    let path = paths[0].clone();
    cx.spawn(async move {
        let Ok(bytes) = viso::documents::read(&path).await else { return };
        // … the user edits it …
        let _ = viso::documents::save(&path, bytes).await;
    });
}
```

Both run off the app's thread, and a save writes the whole document in place. On Android the path is a copy in the app's cache, and `save` writes it back over the document through the app that lent it. That works when the lending app allowed writing, as an "Edit" usually does. Saving a document lent read-only fails with the reason. On iOS an editor's document (`role = "editor"`, the default) opens in place, from Files or iCloud Drive, and stays open to the app for the rest of the run. A viewer-only app gets a copy in `Documents/Inbox`. On the web, `viso package web` writes a `manifest.webmanifest` when the project has an icon or document types, so the site installs as an app. Once installed in Chrome or Edge, it opens those files: each arrives as `/opened/<n>/<name>`, and the browser asks the user before the first save. Elsewhere the path is the file itself. On Windows and Linux a second start of the app hands its files to the instance already running; a Windows build not installed from an MSIX adds itself to "Open with" for its extensions when it starts.

### Shortcuts beside the icon

`[[package.shortcuts]]` lists actions offered beside the app's icon from the first install: actions in the Linux `.desktop` entry, which start the executable with `--viso-shortcut=<id>`, and `UIApplicationShortcutItems` in the iOS `Info.plist`. Elsewhere the app sets them when it runs. See [Menus, Tray & Icons](/guide/desktop#shortcuts-beside-the-app-s-icon).

### What linked packages declare

A package your app links — a plugin from the [extensions](/ecosystem/extensions), or your app itself — can carry platform declarations beside its code. Linking it is then all you do:

```text
some-plugin/
├── android/java/…            Java compiled into the APK
├── android/manifest.xml      joins the Android manifest
├── android/res/…             Android resources linked into the APK
├── android/maven.txt         Android libraries from Maven the APK takes in
├── ios/Info.plist            merges into the iOS Info.plist
├── ios/entitlements.plist    entitlements the iOS app is signed with
├── ios/extensions/<Name>/    an iOS app extension, compiled from Swift
├── macos/Info.plist          merges into the macOS Info.plist
├── macos/entitlements.plist  entitlements the macOS app is signed with
└── web/worker.js             runs in the app's service worker
```

Manifests and plists merge key by key; the app's own files come last, so it can add what only it knows. Two conflicting declarations are an error naming both files, checked before anything is built.

#### iOS app extensions

A home-screen widget, a notification service or a share sheet is an app extension: a small program of its own that the app carries and the system runs apart from it. A package carries one as `ios/extensions/<Name>/`:

```text
ios/extensions/VisoWidget/
├── Info.plist            its NSExtension: the extension point, a principal class
├── Widget.swift          its Swift, at any depth
└── entitlements.plist    optional
```

Viso compiles the Swift with the SDK's `swiftc` into `PlugIns/<Name>.appex`. The extension's id is `<bundle_id>.<Name>` and its version is the app's. `$(PRODUCT_MODULE_NAME)` in its `Info.plist` reads as `Name`, and a `MinimumOSVersion` there raises its lowest iOS above the app's. A build reuses what an earlier one compiled from the same Swift. `Name` is a Swift module name.

An app and its extensions share data through an app group. An entitlements file of the app or of an extension that names `com.apple.security.application-groups` with an empty array asks Viso for one: `[package.ios] app_group`, or `group.<bundle_id>` when that is not set. Viso signs the app and every extension with it and writes it as `VisoAppGroup` into each one's Info.plist, where they read it at run time. On a device, each extension is signed under its own provisioning profile, from `[package.ios] extension_profiles`, and every profile must allow the group.

A package can carry an extension only for apps that turn on one of its features. Its `Cargo.toml` names the feature under `[package.metadata.viso.extensions]`; an app without that feature gets no extension, and needs no profile for it:

```toml
[package.metadata.viso.extensions]
VisoNotificationService = { feature = "images" }
```

#### Android resources

A package's `android/res/` holds Android resources laid out the usual way: `values/`, `layout/`, `xml/`, `drawable/` and so on. Viso compiles them with `aapt2` and links them into the APK with the app's own. All packages share one resource namespace, so a resource that a later package defines again replaces the earlier one, and the app's own replace everyone's. Prefix your names (`viso_widget_title`). Manifest fragments refer to them as usual (`@xml/viso_widget_info`). For your Java to read them, name the Java package of their `R` class in `Cargo.toml`:

```toml
[package.metadata.viso.android]
namespace = "dev.viso.widget"
```

Your Java then reads `dev.viso.widget.R.layout.viso_widget`. That `R` holds every resource the app has.

#### Android libraries

Some Android SDKs ship only as Maven libraries: Play Billing, for one, is an AAR. A package that needs one names it in `android/maven.txt`, one `group:artifact:version` a line:

```text
# The Play Billing client.
com.android.billingclient:billing:9.1.0
```

Only an app that links that package downloads anything. Viso resolves the libraries as Gradle does (every dependency, each at the highest version the graph asks for), fetches them from Google's Maven repository or Maven Central into `~/.viso/android/maven`, and checks each file against the SHA-1 its repository publishes. The APK and the bundle take in each library's classes, resources, manifest entries, native libraries and assets. Fetched once, a library builds offline. A module that cannot be resolved or fetched stops the build with `ENV_ANDROID_LIBRARY`.

## Signing

```bash
viso package --signing auto        # the default
viso package --signing required    # only with a real identity
viso package --signing off
```

`auto` signs with the identity you configured or one it finds. Short of one, it signs as far as the platform allows — ad hoc on macOS, the debug keystore on Android, not at all on iOS and Windows — and warns `PACKAGE_UNSIGNED`. `required` fails with `PACKAGE_SIGNING` instead. An identity you named that cannot be found is an error under `auto` too: Viso never quietly signs with something else.

| Platform | Identity | `auto` without one |
|---|---|---|
| macOS | `[package.macos] identity`, else the keychain's first `Developer ID Application:`; hardened runtime, timestamped, then notarized and stapled | ad hoc (runs on this Mac only) |
| iOS | `[package.ios] identity` (else Apple Distribution, then Development, from the keychain) and `provisioning_profile`; each app extension under the one of `extension_profiles` that names it | not signed |
| Android | `[package.android] keystore` and `key_alias`; passwords from the environment | the debug keystore |
| Windows | `[package.windows] identity`, a certificate in the system store, with `signtool` | not signed |
| Linux, web | — | — |

::: code-group

```toml [macOS]
[package.macos]
identity = "Developer ID Application: Example (ABCDE12345)"
notary_profile = "example-notary"    # saved with `xcrun notarytool store-credentials`
```

```toml [iOS]
[package.ios]
team_id = "ABCDE12345"
provisioning_profile = "signing/notes.mobileprovision"
extension_profiles = ["signing/notes-widget.mobileprovision"]   # one per app extension
```

```toml [Android]
[package.android]
keystore = "signing/release.jks"
key_alias = "upload"
abis = ["arm64-v8a", "armeabi-v7a"]   # arm64-v8a, armeabi-v7a, x86_64, x86
```

```toml [Windows]
[package.windows]
identity = "Example Ltd"                           # subject name or SHA-1 thumbprint
timestamp_url = "http://timestamp.example.com"
publisher = "CN=Example Ltd, O=Example Ltd, C=US"  # the certificate's exact subject
```

:::

::: danger Secrets never go in `Viso.toml`
Keys stay in the keychain or certificate store. The Android keystore's password is read from `VISO_ANDROID_KEYSTORE_PASSWORD` (and `VISO_ANDROID_KEY_PASSWORD` when the key's differs) by the signing tools themselves. macOS notarization can also take an App Store Connect API key from `VISO_NOTARY_KEY`, `VISO_NOTARY_KEY_ID` and `VISO_NOTARY_ISSUER`. Logs, `--verbose` output and `artifact.json` name identities, never secrets.
:::

```bash
export VISO_ANDROID_KEYSTORE_PASSWORD=…   # from your CI's secret store
viso package android --signing required
```

### Windows

The executable carries its icon and version, linked in when it is built. Windows versions are four numbers of at most 65535 each, so `version` and `build` must fit.

With an icon, `viso package` also writes an MSIX. A signed MSIX needs `publisher` set to the signing certificate's exact subject; Windows refuses one whose publisher and signature differ. An unsigned MSIX installs on a development machine with:

```powershell
Add-AppxPackage -AllowUnsigned .\notes-1.0.0-x86_64.msix
```

## Updates for desktop apps

A desktop app can update itself with the [`viso-updater`](/ecosystem/extensions#network-and-data) plugin, from a feed you serve. First, make the project's update key:

```bash
viso updater keygen
```

It prints a public key and a secret. The public key goes in `Viso.toml` and is built into the app:

```toml
[package.update]
feed = "https://example.com/notes/update.json"
public_key = "WMbijmNn6dZQXunA6b/2bG8t1/ljjvDRhHMWIU2XMu4="
```

The secret signs each release. It is printed only this once, so keep it in your CI's secret store, never in the repository. With it in `VISO_UPDATE_SIGNING_KEY`, `viso package` on macOS, Windows and Linux writes `update.json` beside the package. That file holds the package's size, its SHA-256, and an Ed25519 signature over both and the version.

- Without the secret, the package is made as usual and `PACKAGE_UPDATE_UNSIGNED` warns.
- A secret whose public key is not the project's fails with `PACKAGE_UPDATE_KEY` before anything is built.

Package each platform, then merge their entries into the feed:

```bash
viso updater feed mac/update.json win/update.json linux/update.json \
    --notes "Faster sync" --out site/notes/update.json
```

Each entry is checked against the project's key. Upload the feed with the packages beside it. If the packages are served from somewhere else, pass that URL with `--base-url`.

The app installs a package only if all of these hold:

- it is a newer version than the app's own;
- its download has the size and SHA-256 its entry says;
- its entry verifies against the key the app was built with.

On macOS the disk image's `.app` replaces the installed bundle. On Windows and Linux the zip's or tar.gz's files replace the program's, in the folder it was unpacked to. An MSIX install is updated by Windows, and phones and the web update through their stores.

## Check before you build

```bash
viso package android --dry-run
```

prints the metadata, the signing identity chosen, the steps and the files it would write — and validates them, so a missing identity or file fails here rather than after a long build:

```text
warning[PACKAGE_UNSIGNED]: the package is signed with the debug keystore: a store refuses it
 = note: name the release keystore in `[package.android] keystore` and `key_alias`

Package android (shipping)
  id           com.example.myapp
  name         My App
  version      1.0.0 (3)
  orientation  any
  permissions  camera
  signing      signed with the debug keystore
  steps        1. compile for arm64-v8a
               2. split each library's debug symbols into symbols/native-debug-symbols.zip
               3. pack and align my_app-1.0.0.apk
               4. lay out the app bundle my_app-1.0.0.aab
               5. sign both with the debug keystore
  output       dist/android/my_app-1.0.0.apk
               dist/android/my_app-1.0.0.aab
               dist/android/symbols
```

## `artifact.json`

Every build and package writes a manifest beside its output:

```json
{"project":"notes","version":"1.0.0","build":42,"target":"macos","profile":"shipping",
 "build_id":"…","toolchain":"rustc 1.99.1 (…)",
 "signing":{"policy":"auto","status":"signed","identity":"Developer ID Application: Example (ABCDE12345)"},
 "artifacts":[{"kind":"app-bundle","path":"Notes.app","size":…,"hash":"sha256:…"},
              {"kind":"dmg","path":"notes-1.0.0-aarch64.dmg","size":…,"hash":"sha256:…"}]}
```

`signing.status` is `none`, `ad-hoc`, `debug-keystore` or `signed`. Publish it with your release so anyone can check what they downloaded.

## A release job

```bash
set -e
viso test --json
viso package --dry-run --signing required
viso package --signing required    # fails rather than shipping unsigned
```

## Next

- [Every `[package]` key](/reference/viso-toml#package)
- [`viso build` and `viso package` options](/reference/cli#viso-package)
