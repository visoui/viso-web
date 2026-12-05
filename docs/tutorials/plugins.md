# Use platform plugins

In this tutorial you build *Trip notes*, a small app that asks the device where it is, shares that place through the system's share sheet, and keeps a note in the OS credential store. Each of those is a [platform plugin](/ecosystem/extensions) from `viso-ext`: a plain Rust crate with one API over each platform's own service. You wrap what the views need in a native library, and the views call it like any other function.

::: info What you need
The Viso CLI (see [Before you start](/tutorials/#before-you-start)). About 20 minutes. It helps to have read [Native libraries](/guide/rust-integration#native-libraries), but the tutorial explains each piece as it comes.
:::

## 0. Create the project

The `workspace` template puts the app's Rust code in a crate of its own, `crates/core`, whose native library the views import. Create a project from it:

```bash
viso new trip_notes --template workspace
cd trip_notes
```

The template's task list is about to go. Delete its Rust module and its UI test:

```bash
rm crates/core/src/tasks.rs tests/ui/tasks.tape
```

## 1. Add the plugins

The plugins are ordinary dependencies. Add three to the core crate, under its `[dependencies]`:

```toml [crates/core/Cargo.toml]
[dependencies]
viso = { workspace = true }
viso-geolocator = "0.1"
viso-share = "0.1"
viso-secure-storage = "0.1"
```

Asking where the device is needs the user's permission, and each OS wants to hear why. Say it once in `Viso.toml`:

```toml [Viso.toml]
[package.permissions]
location = "Shows where you are and lets you share it"
```

`viso build`, `viso run` and `viso package` turn that into the Info.plist string on Apple platforms and the `<uses-permission>` entries on Android. Each plugin carries what else its platform half needs (Java code, manifest entries, entitlements), and the build merges it into the app.

## 2. Wrap them in a native library

The views never touch a plugin directly. They import a native library, a set of Rust functions with typed signatures, and the core crate decides what those functions do. Replace `crates/core/src/lib.rs`:

```rust [crates/core/src/lib.rs]
//! What the views ask of the device: where it is, the share sheet, and a
//! note kept in the OS credential store (`import trip::{..}` in `.vs`).

use viso::native::{NativeData, NativeLibrary, native};
use viso_geolocator::{Geolocator, LocationAccuracy, PermissionState};
use viso_secure_storage::SecureStorage;
use viso_share::ShareSheet;

/// The app's entry in the OS credential store.
const APP_ID: &str = "com.example.tripnotes";

/// Where the device is.
#[derive(Debug, Clone, Copy, PartialEq, NativeData)]
#[native(path = "trip::Here")]
pub struct Here {
    pub lat: f64,
    pub lon: f64,
    pub accuracy: f64,
}

/// A link to `lat`, `lon` on OpenStreetMap.
pub fn map_link(lat: f64, lon: f64) -> String {
    format!("https://www.openstreetmap.org/?mlat={lat:.5}&mlon={lon:.5}#map=16/{lat:.5}/{lon:.5}")
}

/// The native libraries this crate gives the views: `trip`.
pub static NATIVES: &[&NativeLibrary] = &[&TRIP];

static TRIP: NativeLibrary = NativeLibrary {
    path: "trip",
    version: 1,
    functions: &[
        // One position fix, after asking for permission.
        native!(task "locate" async |_cx| -> Result<Here, String> {
            let geolocator = Geolocator::new();
            Ok(async move {
                match geolocator.request_permission().await {
                    Ok(PermissionState::Granted) => {}
                    _ => return Ok(Err("Location is off for this app".to_owned())),
                }
                Ok(match geolocator.current_position(LocationAccuracy::High).await {
                    Ok(p) => Ok(Here { lat: p.latitude, lon: p.longitude, accuracy: p.accuracy }),
                    Err(e) => Err(e.to_string()),
                })
            })
        }),
        // The system's share sheet, with a link to the place.
        native!(action "share_place" |_cx, lat: f64, lon: f64| -> () {
            let _ = ShareSheet::new()
                .set_title("Share this place")
                .add_url(map_link(lat, lon))
                .share();
            Ok(())
        }),
        // The note kept last, or nothing.
        native!(task "load_note" async |_cx| -> String {
            let reply = SecureStorage::new(APP_ID).get("note");
            Ok(async move {
                Ok(match reply.await {
                    Ok(Some(bytes)) => String::from_utf8(bytes).unwrap_or_default(),
                    _ => String::new(),
                })
            })
        }),
        // Keeps the note; whether it was kept.
        native!(task "save_note" async |_cx, text: String| -> bool {
            let reply = SecureStorage::new(APP_ID).set("note", text.as_bytes());
            Ok(async move { Ok(reply.await.is_ok()) })
        }),
    ],
    types: &[Here::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};

#[cfg(test)]
mod tests {
    use super::*;

    /// `natives.json` describes `NATIVES`; `BLESS=1 cargo test` writes it
    /// again after a change to the library.
    #[test]
    fn schema() {
        viso::native::check(NATIVES, "natives.json");
    }

    #[test]
    fn a_link_points_the_map_at_the_place() {
        assert_eq!(
            map_link(48.8584, 2.2945),
            "https://www.openstreetmap.org/?mlat=48.85840&mlon=2.29450#map=16/48.85840/2.29450"
        );
    }
}
```

Three kinds of function are at work here:

| Function | Kind | Why |
|---|---|---|
| `locate` | `task` | asking for permission and waiting for a fix takes time, so the body returns a future |
| `share_place` | `action` | opening the share sheet is a side effect that returns at once |
| `load_note`, `save_note` | `task` | the credential store answers on its own thread on Linux and Android |

A few things to notice:

- Every plugin call returns a `Reply`, a one-shot future that needs no async runtime. The native starts the call, then awaits it inside the future it hands back. If the view drops the task, the future and the request go with it.
- `locate` returns `Result<Here, String>`: the user turning location off is an expected outcome, not a fault, so it comes back as a value the view can show.
- `Here` derives `NativeData` and is listed in `types`, which makes it a record `.vs` can read: `here.lat`, `here.lon`.
- A platform without a service answers `ServiceError::Unsupported` at run time instead of failing to build, so the same code builds for the desktop, phones and the web.

## 3. Write the schema

`viso check` and the editor compile `.vs` without building Rust, so they read the library's interface from `natives.json`. The `schema` test compares that file with the code; run it with `BLESS=1` to write it:

```bash
BLESS=1 cargo test -p trip_notes-core
```

Run the same test without `BLESS` in CI: it fails when someone changes a native and forgets the schema.

## 4. The view

Now the views can `import trip::{..}`. Replace `src/app.vs`:

```vs [src/app.vs]
import viso::i18n::tr
import trip::{Here, locate, share_place, load_note, save_note}

export component App {
    state here: Option<Here> = Option::None
    state problem = ""
    state draft = ""
    state saved = 0

    task find_me() -> Result<Here, String> {
        await locate()
    }

    task read_note(_saved: I64) -> Result<String, String> {
        Ok(await load_note())
    }

    task keep_note(text: String) -> Bool {
        await save_note(text)
    }

    computed located: Bool = match here {
        Option::Some(_) => true
        Option::None => false
    }

    resource note: Resource<String, String> {
        load = read_note(saved)
        key = saved
        policy = [ResourcePolicy::keep_latest]
    }

    action find() {
        problem = ""
        start find_me() as finding {
            policy = [TaskPolicy::keep_latest]
            success (spot) { here = Option::Some(spot) }
            error (message) { problem = message }
        }
    }

    action keep() {
        start keep_note(draft) as keeping {
            policy = [TaskPolicy::keep_latest]
            success (_ok) {
                draft = ""
                saved += 1
            }
        }
    }

    view {
        Column {
            width: fill
            height: fill
            padding: 24dp
            gap: 16dp
            background: theme.colors.background
            Text(tr("app.title")) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Row {
                gap: 8dp
                Button(tr("app.locate")) {
                    on click { find() }
                }
                Button(tr("app.share")) {
                    enabled: located
                    on click {
                        match here {
                            Option::Some(p) => { share_place(p.lat, p.lon) }
                            Option::None => {}
                        }
                    }
                }
            }
            match here {
                Option::Some(p) => {
                    Text(tr("app.here", lat: p.lat, lon: p.lon)) { color: theme.colors.foreground }
                }
                Option::None => {
                    Text(tr("app.nowhere")) { color: theme.colors.muted }
                }
            }
            if problem != "" {
                Text(problem) { color: theme.colors.error }
            }
            TextInput {
                width: fill
                placeholder: tr("app.note")
                semantics.label: tr("app.note")
                bind value <=> draft
                on submitted { keep() }
            }
            Button(tr("app.keep")) {
                enabled: draft != ""
                on click { keep() }
            }
            match note.state {
                ResourceState::ready(text) => {
                    Text(if text == "" { tr("app.empty") } else { text }) {
                        color: theme.colors.muted
                    }
                }
                _ => {
                    Text(tr("app.loading")) { color: theme.colors.muted }
                }
            }
        }
    }
}
```

And its strings:

```toml [i18n/en.toml]
[app]
title = "Trip notes"
locate = "Where am I?"
share = "Share"
here = "You are at {lat}, {lon}"
nowhere = "No position yet"
note = "A note for this trip"
keep = "Keep"
empty = "No note kept yet"
loading = "Loading…"
```

How the view uses the library:

- **Where am I?** runs `find_me` with `start … as finding`. `success` gets the `Ok` value of the task's `Result`, and `error` its `Err`, so a refused permission lands in `problem`. Pressed again, `keep_latest` cancels the request still running and starts a new one.
- **Share** is enabled once there is a position, and calls the `share_place` action straight from its handler.
- **The note** is a `resource`: it loads `read_note(saved)` when the component mounts, and again each time its key `saved` changes. Keeping a note bumps `saved`, so the text under the field is always what the store holds.

Check it, then run it:

```bash
viso check
viso run
```

The first press of **Where am I?** brings up the system's location prompt with your reason from `Viso.toml`. Keep a note, quit, and start the app again: the note is still there, read back from the Keychain, the Credential Manager, the Secret Service or the Android keystore.

::: tip On a phone
`viso run ios` and `viso run android` build the same app for a device or a simulator; the plugins switch to CoreLocation, `UIActivityViewController`, the Android location manager and so on, with no change to your code. See [Mobile](/guide/mobile).
:::

## 5. Test it

The `a_link_points_the_map_at_the_place` test above checks the Rust half. A UI test checks what the app shows. Create `tests/ui/start.tape`:

```text [tests/ui/start.tape]
# The app opens with no position and no note.
expect "No position yet"
expect "No note kept yet"
```

```bash
cargo test --workspace
viso test ui
```

Most plugins also have a `mock` that answers from a script (`Geolocator::mock`, `SecureStorage::in_memory`, …), for tests of permission flows and error paths without the real OS service.

## What you used

| Concept | Where |
|---|---|
| A plugin as a Cargo dependency | `crates/core/Cargo.toml` |
| `[package.permissions]` | `Viso.toml` |
| `native!(task …)`, `native!(action …)`, `NativeData` | `crates/core/src/lib.rs` |
| `natives.json` and `BLESS=1` | the `schema` test |
| `import trip::{..}`, `task`, `start … as`, `resource` | `src/app.vs` |

## Next steps

- The [plugin catalog](/ecosystem/extensions) lists every plugin with a short example: HTTP, the camera, Bluetooth, push notifications, biometrics and more.
- [Rust integration](/guide/rust-integration) covers native libraries in full, including capabilities and platform-only natives.
- [Async work](/guide/async) explains tasks, resources and their policies.
