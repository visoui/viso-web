# Mobile: iOS and Android

During development a mobile app runs on a **simulator or emulator** that Viso manages for you — with the same hot reload as the desktop. This page sets up the Android SDK and iOS Simulator, creates device profiles, and runs your app on them. Shipping to devices and stores is [`viso package`](/guide/packaging).

```bash
viso run ios
viso run android
```

There is no signing, provisioning or physical device in the dev loop, and you never run `sdkmanager`, `avdmanager` or `simctl` yourself.

## Android

### Set up the SDK

```bash
viso android list         # every API level you can install, read from the Android repository
viso android use 36       # install API 36's tested set and make it the default
viso android rm 35    # uninstall a level, keeping what the others share
viso android doctor       # check the SDK, emulator, acceleration and profiles
```

```text
API    ANDROID  STATUS      DOWNLOAD   SYSTEM IMAGE                  EOL         NOTES
37.2   17       available   3.62 GiB   google_apis_ps16k/arm64-v8a   -
37.1   17       available   3.38 GiB   google_apis_ps16k/arm64-v8a   -
37.0   17       available   3.39 GiB   google_apis/arm64-v8a         -
36.1   16       available   3.23 GiB   google_apis/arm64-v8a         -
36     16       available   3.17 GiB   google_apis/arm64-v8a         -           tested
…
```

`viso android list` reads the official Android repository, so it shows every stable level you can install, newest first. In mainland China it reads Tencent Cloud's mirror of it, and it switches to whichever of the two answers ([which repository](/reference/cli#android-repository)). The ones Viso is tested with (36, 35, 34) are marked `tested`, and the others install and run all the same; see [`viso android list`](/reference/cli#viso-android-list) for the columns and offline use. `viso android use` downloads that level's components — platform tools, build tools, the NDK, the emulator, the platform and a system image for your machine's architecture — each checked against its published size and hash. It asks you to accept the Android SDK licenses first; in scripts, pass `--accept-licenses`. With `--offline` it only switches to a level that is already installed. `viso android rm <API>` uninstalls a level again, keeping what the other levels share.

Building the Android shell also needs a JDK (`javac`); `viso android doctor` checks for it.

::: tip Already have an SDK?
When `ANDROID_HOME` or `ANDROID_SDK_ROOT` names an SDK you already have, Viso uses it instead of its own. `viso android doctor` says which one it found and where.
:::

### Emulator profiles

A profile is a named virtual device:

```bash
viso android emulator create pixel                       # a phone on the default API level
viso android emulator create tab --preset tablet --api 35
viso android emulator list
viso android emulator start pixel --no-window            # boot it without a window
viso android emulator stop pixel
viso android emulator rm tab
```

Profile IDs are lowercase letters, digits and `-`. The ABI and system image follow from your machine and the API level.

### `adb`

```bash
viso android adb devices
viso android adb --device pixel shell getprop
viso android adb --device pixel logcat
viso android adb -- shell settings list global   # everything after -- goes to adb as is
```

`viso android adb` runs the SDK's own `adb`, aimed at a profile's running emulator.

### GPU backend

Android builds carry both Vulkan and OpenGL ES 3 by default, and use Vulkan where the device can open it. To force one while developing:

```bash
viso run android --env VISO_GPU=gles
```

To build with only one, set `[target.android] gpu = "vulkan"` or `"gles"` in [`Viso.toml`](/reference/viso-toml#target-android).

## iOS

`viso ios` works on macOS with Xcode installed and its license accepted.

```bash
viso ios list               # the Simulator runtimes, installed and available
viso ios use 26.3           # make an installed runtime the default
viso ios use 27 --download  # have Xcode download it first
viso ios rm 18.6            # uninstall a runtime, deleting its disk image
viso ios doctor             # check Xcode, its license, the runtime and the profiles
```

Runtimes are installed by Xcode itself; Viso drives it and records your default.

### Simulator profiles

```bash
viso ios simulator create iphone
viso ios simulator create ipad --preset tablet
viso ios simulator list
viso ios simulator start iphone
viso ios simulator stop iphone
viso ios simulator rm ipad
```

## Run on a profile

```bash
viso run ios --device iphone
viso run android --device pixel
```

A profile that is not booted is booted while the app builds. Without `--device`, `viso run` uses, in order:

1. the project's local default, in `.viso/local.toml`;
2. your machine's default, from `~/.viso/<platform>/config.toml`;
3. the only profile there is.

With several and no default, an interactive terminal lists them and asks; with none, it offers to create a standard `phone` profile. Under `--json`, off a terminal and in CI it never asks: it fails with `DEVICE_AMBIGUOUS` or `DEVICE_MISSING` and the command to run.

Set a per-project default in `.viso/local.toml` — it belongs to your machine, so keep it out of version control:

```toml [.viso/local.toml]
[ios]
device = "iphone"

[android]
device = "pixel"
```

### Everything else is the same

On a simulator or emulator, `viso run` does what it does on the desktop:

- `.vs` edits are patched in place, keeping state;
- Rust edits rebuild, package and install in the background, then warm restart;
- a rejected edit shows its error over the app;
- `viso inspect` and `viso profile` work against the session — pass `--target ios` or `--target android`.

The app's output appears in the terminal. For the system log, use `viso android adb --device pixel logcat`.

Ctrl-C ends the session but leaves the simulator or emulator running, so the next `viso run` starts in seconds.

### Launch variables

`--env KEY=VALUE` reaches the app on every target the same way; read it with `viso::platform::launch_var("KEY")`:

```bash
viso run ios --env API_URL=http://localhost:8080
```

A value whose name looks secret (`TOKEN`, `SECRET`, `PASSWORD`, `KEY`, …) is never printed, not even with `--verbose`.

::: warning Timing on simulators
A simulator or emulator runs on your machine's CPU and translates its GPU calls, so `viso profile` numbers from one do not represent a real device.
:::

## Where the state lives

```text
~/.viso/android/      the SDK Viso installed, its emulator profiles, your default
~/.viso/ios/          the simulator profiles, your default
.viso/local.toml      this project's defaults on this machine
```

Set `VISO_HOME` to move `~/.viso`. None of this goes in `Viso.toml`.

## Next

- [Package for the App Store and Play Store](/guide/packaging)
- [`viso android` and `viso ios` reference](/reference/cli#viso-android)
