# Persistence

Mark a state `@persist("key")` and it outlives the app: it is loaded before the view mounts and saved as it changes. This page covers the rules, what can be stored, how a stored value survives a change of type, and where the data ends up on each platform.

## Persist a state

Put `@persist` on the `state` and give it a key:

```vs [src/tally.vs]
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

Storing data is a capability the package must be granted, in `Viso.toml`:

```toml [Viso.toml]
[package]
name = "tally"
capabilities = ["storage.persist"]
```

That is all: no Rust code, no setup. `count` keeps counting across launches; `taps` starts from zero every run.

```rust [src/main.rs]
use viso::prelude::*;

struct Tally;

impl Application for Tally {
    fn new(_cx: &mut AppCx) -> Self {
        Tally
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("tally.vs")(cx);
    }
}

fn main() {
    viso::run::<Tally>();
}
```

## When values load and save

- **Load:** before the view's tree is built, so the first frame already shows the stored value. A key with nothing stored yet starts from the state's initializer.
- **Save:** a second after the first change, only the states whose value changed. The changes in between — a drag, a burst of typing — are saved together, once. Writes go to disk on a background thread.
- **Durable:** when the app goes to the background, a window closes, or the app quits, the pending writes are flushed and the app waits until they are on disk.

## Rules

| Rule | Otherwise |
|---|---|
| `@persist` goes on a `state` of a component or a system | `E9106` |
| The key is a non-empty string literal, unique in the app | `E9106`, pointing at the first use |
| The package grants `storage.persist` | `E9106` at compile time |
| The component is the view's own root component, not one mounted inside another component's view (each key holds one value) | `E9106` |
| The type can be stored | `E9106`, saying which part cannot |
| The state is not also `@sensitive`, which must never reach the disk | `E9106` |

Almost every value type can be stored: numbers, `Bool`, `String`, enums, records, `List`, `Option`, `Result`, tuples and ranges, nested as deep as you like. Closures cannot, nor native handles that declare no snapshot.

Keep persisted state in the component you mount from Rust (the one `view!` names) and pass it down as inputs.

## Records and lists

Whole records and lists persist the same way. The larder example keeps the user's preferences and recipes:

```vs
export component Larder {
    @persist("larder.prefs")
    state prefs: Preferences = Preferences {}
    @persist("larder.mine")
    state mine: List<Recipe> = []

    state timers: List<KitchenTimer> = []

    // ...
}
```

A stored value carries its type and the shape of its records and enums, so it is read back correctly even after your code changes.

## Changing a persisted type

When the stored type and the declared type differ, Viso converts the value with the same rules hot reload uses:

| From → to | Result |
|---|---|
| a type to the same type | kept |
| an integer to a wider integer, `F32` to `F64` | kept |
| an integer to another integer or a float | kept when the value fits exactly |
| `T` to `Option<U>` | converted, then `Some` |
| `List<T>` to `List<U>`, `Option<T>` to `Option<U>` | each element converted |
| a record that gained a field with a default | the new field takes its default; removed fields are dropped |
| an enum | matched by variant name; a removed variant cannot convert |

For anything else, write a migration function. `from` is the old type as source spells it:

```vs
@migrate(from: "I64")
fn positive(old: I64) -> Bool { old > 0 }
```

The function takes exactly one parameter of the old type and declares its return type, which must be the state's new type.

When nothing converts the value, the state starts from its initializer and the problem is reported. The stored value is kept until the state first changes, so going back to the old build still finds it.

## When loading or saving fails

A value that cannot be loaded or converted, or a write that fails, never stops the app. The state uses its initializer and the error goes to standard error:

```text
[viso] error[E9111]: @persist `tally.count`: ...
```

On a platform that names no data directory for the app, nothing is stored; the first view with a persisted state reports it once.

A value stored by a Viso release that identifies types differently still loads: its records and enums are matched with yours by name. One whose record or enum names are ambiguous, or that holds a native type, starts from its initializer with an `E9111` report.

## Where the data lives

Each value is a file under a `persist/` directory in the app's data directory. `<app>` is the executable's name.

| Platform | Directory |
|---|---|
| macOS | `~/Library/Application Support/<app>/persist/` |
| iOS | the app container's `Library/Application Support/persist/` |
| Linux and the BSDs | `$XDG_STATE_HOME/<app>/persist/` (default `~/.local/state/<app>/persist/`) |
| Windows | `%LOCALAPPDATA%\<app>\persist\` |
| Android | the app's files directory (`getFilesDir()`), `persist/` |
| Web | the page origin's `localStorage`, keys prefixed with `<app>/` |

Files are written to a temporary file, synced and renamed into place, so a crash never leaves half a value. To reset an app during development, delete its `persist/` directory.

::: warning
`@persist` is plain local storage, not encrypted. Keep passwords and tokens in the platform keychain, for example with the `viso-secure-storage` extension (see [Extensions](/ecosystem/extensions)).
:::

## Persistence in games

`@persist` works on a `system`'s state too, for best scores and settings:

```vs
export system Night implements Startup + FixedUpdate + CollisionListener {
    state points = 0
    @persist("best")
    state top = 0

    // ...
}
```

A game's states load before its first tick. Writes happen at tick boundaries, only for values that changed, at most once a second by default, and never block a tick. Suspending or closing the game flushes them. See [Games](/guide/game).

## From Rust

Rust code persists through the same store, with no `.vs` file and no capability to grant:

```rust
fn build(&mut self, cx: &mut BuildCx<'_>) {
    // Starts from what was stored under the key, else from `false`.
    let dark: State<bool> = cx.persisted("settings.dark", false);

    // The next launch opens on the pages the stack held.
    let nav = router_view(Route::Inbox, routes! {
        Route::Inbox => inbox,
        Route::Message(id) => |cx| message(cx, *id),
    })
    .persist("main")
    .build(cx);
}
```

- **A cell:** `cx.persisted(key, initial)` returns a `State<T>` for `i32`, `f32`, `bool`, `Rgba` or `String`. It loads at build. A stored value of another kind (the key's type changed) is left alone and the cell starts from `initial`. It is saved like a `@persist` state: a second after the first change, and flushed when the app goes to the background, a window closes or the app quits.
- **A back stack:** `RouterView::persist(name)` saves the stack each time it changes. The route type writes and reads itself as text through `Display` and `FromStr`, the same text a deep link can use. If a stored route no longer parses, the stack ends just before it. If not even the root parses, the view opens on its initial route.
- **A scroll offset:** `Scroll::persist(key)`, or `cx.persist_scroll(viewport, key)` for a viewport built by hand, opens the viewport at the stored offset once its first layout has measured its content. A viewport on a page covered by another waits until that page shows.

Keys from Rust live beside the `.vs` ones, under the prefixes `state/`, `route/` and `scroll/`.

## Hot reload

Hot reload keeps the values already loaded. A state you newly mark `@persist` while the app runs loads its stored value by key. A Rust edit restarts the app under `viso run`. Before the old process ends, everything waiting to be saved is written, so the new process opens on the same persisted cells, stacks and offsets. A router view without `persist` reopens on its initial route. See [Hot reload](/guide/hot-reload).

## Testing

The example's tests swap the store for one in memory (from the `viso-view` crate, a dev-dependency), so each test starts empty and can inspect what was written:

```rust
use viso_view::persist::{MemoryStore, SharedStore};

let memory = MemoryStore::default();
viso_view::install_persistence(Some(SharedStore::new(memory.clone())));
// mount the view, click, then:
assert_eq!(memory.keys(), ["tally.count"]);
```

Source: [examples/persist](https://github.com/visoui/viso/tree/main/examples/persist).
