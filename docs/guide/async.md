# Async work

Views change state in `action`s, wait in `task`s, react to changes in `effect`s and load data by key with `resource`s. Async work belongs to the component that started it: when the component goes away, its work is cancelled, and results always come back to the UI as ordinary state changes.

## The pieces

| Declaration | What it is | Can `await` | Writes state |
|---|---|---|---|
| `action` | a synchronous unit of change, one transaction | no | yes |
| `task` | a suspendable computation that returns a value | yes | no, it returns its result |
| `start` | the statement an action uses to run a task, with handlers for its outcome | — | handlers do |
| `effect` | code that runs after a committed change of the values it lists | no | inside `transaction { }` |
| `resource` | data loaded by a key, with loading, ready and error states | its loader does | — |

## Actions

An action runs synchronously and commits its writes as one transaction. If it faults, the whole transaction rolls back. The handlers one input event runs, a node's and its ancestors' as the event bubbles, share one transaction: when a later one faults, the writes of those before it roll back too, and the rest do not run. Computed values, effects and the UI update once, after the commit.

```vs
action increment(by: I64 = 1) {
    count += by
    emit changed(count)
}
```

Actions cannot `await`. To wait for something, an action starts a task.

## Tasks and `start`

A task is declared like a function and may `await`. An action runs it with `start`, naming a slot with `as` and handling the outcome:

```vs
import viso::time

export component Larder {
    state notice = ""
    state showing = false

    // A notice shows for three seconds.
    task linger() -> I64 {
        await time::sleep(3s)
        0
    }

    // Shows `message`; a later notice shows its own three seconds.
    action show(message: String) {
        notice = message
        showing = true
        start linger() as lingering {
            policy = [TaskPolicy::keep_latest]
            success (_v) { showing = false }
        }
    }

    view { /* ... */ }
}
```

A task returning a `Result` gets an `error` handler for its `Err`, and any task can have a `cancelled` handler:

```vs
task send(attempt: I64) -> Result<String, String> {
    await time::sleep(600ms)
    if attempt == 1 { return Err("The server is busy. Try again.") }
    Ok("ok")
}

action submit() {
    phase = Phase::sending
    tries += 1
    start send(tries) as sending_job {
        policy = [TaskPolicy::keep_latest]
        success (_v) { phase = Phase::done }
        error (why) { phase = Phase::failed(why) }
        cancelled { phase = Phase::editing }
    }
}
```

What to know:

- A task sees a snapshot of its arguments and the component's inputs and states taken when it starts. It cannot write state; it hands back its result.
- Each handler runs on the UI as a new transaction, so it reads current state and writes freely.
- The action does not wait: `start` returns at once.
- `start` takes only a task call, not a function or an action.

## Task policies

A named slot (`as slot`) holds the running task. Its `policy` says what a new `start` on the same slot does while one is still running:

| Policy | A new start while one runs |
|---|---|
| `TaskPolicy::keep_latest` | cancels the running one (its `cancelled` handler runs) and starts the new one |
| `TaskPolicy::drop_new` | is ignored |
| `TaskPolicy::queue` | waits its turn, one at a time |
| `TaskPolicy::parallel(n)` | runs with up to `n` at once, the rest waiting |

`keep_latest` makes search-as-you-type correct with no extra code: each keystroke starts the search again, and only the last query's answer lands.

```vs
task search(q: String) -> List<String> {
    await time::sleep(400ms)
    let mut out: List<String> = []
    for f in fruits() { if f.contains(q) { out.push(f) } }
    out
}

action look(q: String) {
    start search(q.trim().to_lowercase()) as searching {
        policy = [TaskPolicy::keep_latest]
        success (list) { found = list }
        cancelled { superseded += 1 }
    }
}
```

```vs
TextInput {
    placeholder: "Type a fruit"
    bind value <=> query
    on changed(e) { look(e.value) }
}
```

A `start` block takes exactly one policy, and only on a named slot (`E4302` otherwise).

## Timers and clocks

`viso::time` has what timers need:

| Native | Kind | Does |
|---|---|---|
| `time::sleep(d)` | task | waits for the `Duration` `d` (`100ms`, `3s`) |
| `time::now()` | action | seconds the host clock has run, as `F64` |
| `Stopwatch::start()`, `.elapsed_ms()` | handle | measure an interval |

`sleep` is timed by the frame clock, so it is deterministic in headless tests. A repeating timer is a task whose `success` starts the next one:

```vs
task tick() -> I64 {
    await time::sleep(100ms)
    1
}

// Counts tenths of a second while running.
action step() {
    start tick() as ticker {
        policy = [TaskPolicy::keep_latest]
        success (_n) {
            if running {
                ticks += 1
                step()
            }
        }
    }
}
```

## Effects

An effect runs after a transaction commits, when the values in its `when (...)` list changed. It is how a view reacts to a change it did not make itself, such as a new input:

```vs
component Composer {
    input chat: I64
    state draft = ""

    // A conversation opened anew starts with an empty field.
    effect fresh when (chat) {
        transaction {
            draft = ""
        }
    }

    view { /* ... */ }
}
```

When it runs is set by `run`:

| Policy | Runs | Default when |
|---|---|---|
| `EffectRun::mount` | once, when the component mounts | there is no `when` |
| `EffectRun::change` | each time a listed value changes, not on mount | — |
| `EffectRun::mount_and_change` | on mount and on each change | there is a `when` list |

```vs
effect note_count when (count) run EffectRun::change {
    transaction {
        runs = untracked(runs) + 1
    }
}
```

The rules:

- The dependencies are exactly the `when` list. Reading any other reactive value in the body is a diagnostic unless it is wrapped in `untracked(...)`.
- An effect writes state, or calls a component action, only inside `transaction { ... }`. The writes land in the next frame.
- An effect may end with a `cleanup { ... }` block. Cleanup runs before the effect runs again, when the component goes away and before a hot reload replaces it. It cannot write state.
- An effect that keeps waking itself for 16 frames is stopped and reported (`E4202`).

An effect can start work too: the larder's timers page restarts its one-second clock whenever the number of running timers changes.

```vs
effect clock when (running) {
    transaction { if running > 0 { tick() } }
}
```

## Resources

A resource is data loaded by a key. It reloads when the key changes and is always in one of five states, so the view shows each case with a `match`:

```vs
export component ProfileCard {
    state who: U32 = 0

    task fetch(id: I64) -> Result<Profile, String> {
        await time::sleep(700ms)
        Ok(person(id))
    }

    resource profile: Resource<Profile, String> {
        load = fetch(who as I64 + 1)
        key = who
        policy = [ResourcePolicy::keep_latest, ResourcePolicy::cache_for(30s)]
    }

    view {
        Column {
            match profile.state {
                ResourceState::idle => { Text("Nothing asked for yet.") }
                ResourceState::loading => { Spinner { label: "Loading" } }
                ResourceState::ready(p) => { Text(p.name) }
                ResourceState::error(why) => {
                    Column {
                        Text(why) { color: theme.colors.error }
                        Button("Try again") { on click { profile.reload() } }
                    }
                }
                ResourceState::reloading(p) => { Text(p.name) { opacity: 0.5 } }
            }
        }
    }
}
```

`load` and `key` are required. A result is written only if the key is still the one it was loaded for, so a stale answer never overwrites a newer one. `profile.reload()` loads the key again, past the cache, showing `reloading(v)` meanwhile when there was a value; it is how "Try again" retries here. It belongs in an action or handler, like a write.

| Policy | Effect |
|---|---|
| `ResourcePolicy::keep_latest` | cancels the load in flight when the key moves on |
| `ResourcePolicy::debounce(d)` | waits until the key has been still for `d` |
| `ResourcePolicy::cache_for(d)` | keeps each answer for `d`; coming back to a key shows it at once |
| `ResourcePolicy::cache_errors` | caches errors too (needs `cache_for`) |

`scope = ResourceScope::shared` makes every instance of the component share one load and one cache per key; the default, `ResourceScope::component`, gives each instance its own.

## Network requests

`.vs` has no built-in HTTP. Instead, the app gives its views domain functions written in Rust, such as `search(query)` or `profile(id)`, implemented with the `viso-net` extension, which sends requests through each platform's own network stack. A native `task` returns a future; `.vs` awaits it like any task.

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};

static OSM: NativeLibrary = NativeLibrary {
    path: "osm",
    version: 1,
    functions: &[
        // The places a query names, those near the view first.
        native!(task "search" async |_cx, query: String, lat: f64, lon: f64, zoom: f64| -> Result<Vec<Place>, String> {
            Ok(async move { Ok(osm::search(query, lat, lon, zoom).await) })
        })
        .requires(&["network.http"]),
    ],
    types: &[Place::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

```rust [src/osm.rs]
async fn get(request: viso_net::RequestBuilder) -> Result<Json, String> {
    let response = request.send().await.map_err(|e| e.to_string())?;
    if !response.is_success() {
        return Err(format!("The server answered {}", response.status()));
    }
    response.json::<Json>().await.map_err(|e| e.to_string())
}
```

```vs [src/app.vs]
import osm::{Place, search}

task find_places(q: String, la: F64, lo: F64, z: F64) -> Result<List<Place>, String> {
    await search(q, la, lo, z)
}

action run_search() {
    busy = true
    start find_places(query.trim(), at_lat, at_lon, at_zoom) as looking {
        policy = [TaskPolicy::keep_latest]
        success (answer) { busy = false; results = answer }
        error (e) { busy = false; problem = e }
    }
}
```

The function declares the `network.http` capability, and the package grants it. Android release builds also need the network permission:

```toml [Viso.toml]
[package]
name = "osm-map"
capabilities = ["network.http"]

[package.permissions]
network = "Loads the map and looks up places from OpenStreetMap"
```

URLs, authentication, retries and decoding stay in Rust; the view sees typed records and a `Result`. See [Rust integration](/guide/rust-integration) for writing native libraries, and the osm-map example for the whole app.

## Cancellation

Tasks are cancelled for you:

- a `keep_latest` slot starts a new task over a running one;
- the component that started the task is unmounted (a page closed, an `if` turned false, a `for` item removed);
- a hot reload replaces the code (each `cancelled` handler runs with the old code first).

A cancelled task's `cancelled` handler runs when it was superseded or reloaded; when its component is gone, nothing of it runs. Cancellation is not an error.

A task that faults (an overflow, a division by zero, an index out of range: a bug, not an `Err`) ends with no result: its `cancelled` handler runs, so a `sending` phase does not hang, and the fault is reported. A resource whose loader faults goes back to where it stood before the load: `reloading(v)` to `ready(v)`, `loading` to `idle`. A native task is cancelled by dropping its future, which for `viso-net` cancels the request.

## Async in Rust

Rust code reaches the same machinery through `EventCx::spawn_then`, which runs a future and calls back on the UI with its output:

```rust
// `fetch_count()` is an `async fn` of yours returning an `i32`.
let loaded = cx.state_of(0);
cx.component(&button("Load").on_click(move |ev| {
    ev.spawn_then(fetch_count(), move |cx, n| {
        loaded.set(cx, n);
    });
}));
```

The future needs no async runtime of its own. `spawn_then` returns the task's id; `ev.cancel_task(id)` drops it, and its callback never runs. A timer is a sleep: `viso::time::sleep(d)` waits on the same frame clock as `.vs`'s `time::sleep`.

```rust
let hint = cx.state_of(false);
cx.component(&button("Show hint later").on_click(move |ev| {
    ev.spawn_then(viso::time::sleep(Duration::from_secs(2)), move |cx, ()| {
        hint.set(cx, true);
    });
}));
```

`cx.effect(node, |cx| ..)` runs its body after the frame, and again whenever a state the body read changes. What it spawns with `cx.spawn` or `cx.spawn_then` belongs to that run: it is cancelled when the effect runs again or `node` goes. `cx.on_cleanup(|cx| ..)` registers an undo that can write state; it runs before the next run, and after `node` goes.

```rust
let query = cx.state_of(String::new());
let results = cx.state_of(0);
let list = /* … the node the results show in … */;
cx.effect(list, move |cx| {
    let q = query.get(cx).unwrap_or_default();
    // Typing again cancels the last search: a debounce.
    cx.spawn_then(async move {
        viso::time::sleep(Duration::from_millis(300)).await;
        search(&q).await
    }, move |cx, n| {
        results.set(cx, n);
    });
    None
});
```

See [Rust integration](/guide/rust-integration).

Sources: [examples/05-async](https://github.com/visoui/viso/tree/main/examples/05-async), [examples/gallery](https://github.com/visoui/viso/tree/main/examples/gallery) (tasks and resources pages), [examples/larder](https://github.com/visoui/viso/tree/main/examples/larder), [examples/osm-map](https://github.com/visoui/viso/tree/main/examples/osm-map).
