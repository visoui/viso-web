# Declarations

This page covers everything that can appear at the top of a `.vs` file and inside a component or system: imports, attributes, records, enums, functions, actions, tasks, effects, resources, components and their members, systems and native declarations. Views, styles and themes have their own page: [Views](/reference/dsl/views).

## Compilation unit

```text
compilation_unit = { import_decl }, { top_level_decl }, EOF ;
```

A `.vs` file has no header. Its language version comes from `Viso.toml` and its module path from where it sits under `src/`: `src/kit.vs` is module `kit`, `src/pages/tasks.vs` (or `src/pages/tasks/mod.vs`) is `pages::tasks`. Modules are resolved by the compiler from the import graph, never by registration order.

The same language has three entry points:

| Entry | Accepts |
| --- | --- |
| A `.vs` file, loaded with `view!("app.vs")` or by the CLI | Imports followed by top-level declarations |
| `ui! { … }` in Rust | View items producing exactly one root node (`E3002` otherwise), no declarations |
| `component! { … }` in Rust | Optional imports and attributes, then one component (the `component` keyword may be left out) |

All three share name resolution, type checking, diagnostics and runtime behavior. See [Rust integration](/guide/rust-integration).

## Import

```text
import_decl   = "import", module_path, [ import_suffix ] ;
module_path   = identifier, { "::", label } ;
import_suffix = "as", identifier
              | "::", "{", import_item, { ",", import_item }, [ "," ], "}" ;
import_item   = identifier, [ "as", identifier ] ;
```

```vs
import viso::i18n::tr
import viso::time
import viso::math::{clamp, round}
import kit::{Page, Sample, Filled as Primary}
import model::User as AppUser
```

- `import a::b::C` brings one name into scope; `import viso::time` brings the module, used as `time::sleep(100ms)`.
- There are no wildcard imports (`::*`).
- An imported name must be `export`ed by its module. If it exists but isn't exported, `E2001` points at it and offers to add `export`; if it doesn't exist, `E2001` suggests the nearest exported name.
- Lookup order is: this module's declarations, then imports, then the prelude. A local name shadows a prelude one.
- The prelude needs no import: the built-in types, the standard widgets, event payload types, and layout enums and records such as `Align`, `Sizing`, `EdgeInsets`, `Border`, `Shadow`.
- Import cycles are allowed only through types; a cycle between values is an error.

## Attributes

```text
attribute      = "@", label, { "::", label }, [ "(", [ attribute_args ], ")" ] ;
attribute_args = attribute_arg, { ",", attribute_arg }, [ "," ] ;
attribute_arg  = expression | label, ":", expression ;
```

Attributes go before the item they annotate. They never change tokenization or precedence.

| Attribute | On | Effect |
| --- | --- | --- |
| `@derive(Eq, Hash, StableKey, …)` | `record`, `enum` | Derives standard traits, or a derive a library declares (e.g. the game library's `InputAction`) |
| `@primary` | One component `input` | Lets callers write it in parentheses: `Card("Profile")` |
| `@bindable(event)` | Component `input` | Pairs the input with an event so callers can `bind` it |
| `@styleable` | Component `input` | Lets a `style` set it |
| `@selector` | `Bool` `input` / `state` / `computed` | Publishes it as a style state selector |
| `@persist("key")` | Component or system `state` | Saves the state under `key` and restores it at the next launch |
| `@shared("key")` | Component `state` | Holds one value for every view of the window that shares `key` (see [Sharing state](/guide/state#sharing-state)) |
| `@sensitive` | Component `state` | Keeps the value out of dev snapshots written to disk |
| `@stable("id")` | Declarations, view nodes, members | Gives a stable identity that survives edits during hot reload |
| `@const` | `fn` | Function can be evaluated at compile time |
| `@migrate(from: "T")` | `fn` | Converts a state of old type `T` across a hot reload |
| `@local`, `@probe` | System `state` | Presentation-only state; state traced every tick in tests |
| `@after(S, …)`, `@before(S, …)` | `system` | Orders systems |
| `@shader_value`, `@max_iterations(n)`, `@sampler(…)` | Shader code | See [Shaders](/guide/shaders) |

## Top-level declarations

```text
top_level_decl = { attribute }, [ "export" ], declaration ;
declaration    = component_decl | system_decl | record_decl | enum_decl
               | trait_decl | impl_decl | type_alias_decl | const_decl
               | function_decl | action_decl | task_decl
               | style_decl | theme_decl | shader_decl | native_decl ;
```

`export` makes a declaration importable from other modules. It does not change its lifetime.

| Surface | Declarations |
| --- | --- |
| Core | `component`, `input`, `state`, `computed`, `action`, `view`, `record`, `enum`, `system`, `fn` |
| Standard | `effect`, `task`, `resource`, `slot`, `style`, `theme` |
| Preview | `trait`, `impl`, generic parameters and `where`, `dyn` traits, `requires` clauses, hand-written `native` declarations |

::: info Preview
Preview features work and are tested, but their syntax or meaning may still change in a 1.x minor release, with migration diagnostics. You don't need them for ordinary apps: native functions come from Rust, and capabilities are inferred.
:::

## Record

```text
record_decl  = "record", identifier, [ generic_params ], [ implements_clause ],
               [ where_clause ], "{", { record_field }, "}" ;
record_field = { attribute }, label, ":", type, [ "=", const_expression ] ;
```

```vs
@derive(Eq)
record Item {
    name: String
    price: I64
    count: I64 = 1
}

fn latte() -> Item {
    { name: "Latte", price: 4 }   // `count` takes its default
}
```

A record is a nominal type with a fixed set of fields; an unknown field is an error. A field with a default may be left out when you build one. See [record expressions](/reference/dsl/expressions#records).

## Enum

```text
enum_decl    = "enum", identifier, [ generic_params ], [ implements_clause ],
               [ where_clause ], "{", { enum_variant }, "}" ;
enum_variant = { attribute }, label, [ "(", [ type_list ], ")" | "{", { record_field }, "}" ] ;
```

```vs
export enum LoadState<T, E> {
    idle
    loading
    ready(T)
    failed(E)
}

fn first() -> LoadState<String, String> {
    loading
}
```

- Variants are written as paths: `LoadState::idle`. Where the expected type is known (a property binding, a record field, an argument, a typed `let`, an assignment, a `return`, the other side of `==`), the bare variant works too: `align: center`, `load = idle`. Match patterns keep the path.
- `@derive(…)` takes bare trait names: `Eq`, `Hash`, `StableKey`, `Snapshot`, or a derive a native library declares. Anything else is `E2001`; a derive used on the wrong kind of type is `E2201`.

## Trait

::: warning Preview
An advanced feature: it works, but its syntax may still change in a 1.x release.
:::

```text
trait_decl   = "trait", identifier, [ generic_params ], [ ":", trait_bounds ],
               [ where_clause ], "{", { trait_member }, "}" ;
trait_member = { attribute }, ( fn_signature | action_signature | task_signature ), [ block ]
             | "type", identifier, [ ":", trait_bounds ]
             | "const", identifier, ":", type ;
```

```vs
trait Shape {
    fn area(self) -> I64
    fn twice(self) -> I64 { return self.area() * 2 }
}
```

A trait declares functions, actions, tasks, associated types and constants, and super traits. A member with a body is a default. Traits cannot declare state, views or fields.

## Impl

::: warning Preview
An advanced feature: it works, but its syntax may still change in a 1.x release.
:::

```text
impl_decl   = "impl", [ generic_params ], ( type_path, "for", type | type ),
              [ where_clause ], "{", { impl_member }, "}" ;
```

```vs
record Rect { w: I64; h: I64 }

impl Shape for Rect {
    fn area(self) -> I64 { return self.w * self.h }
}

impl Rect {
    const UNIT: I64 = 1
    fn square(s: I64) -> Rect { return { w: s, h: s } }
}
```

`impl Trait for Type` implements a trait; `impl Type` adds inherent members. A first parameter `self` makes a method, called as `r.area()`; without it the member is an associated function, called as `Rect::square(3)`. Overlapping impls are `E2202`.

## Type alias and const

```text
type_alias_decl = "type", identifier, [ generic_params ], "=", type ;
const_decl      = "const", identifier, ":", type, "=", const_expression ;
```

```vs
type Names = List<String>

const LIVES: I64 = 3
export const BRAND: Color = #2ecc71
```

A `const` needs an explicit type, and its value must be computable without I/O, state, actions, tasks or anything non-deterministic. It is evaluated at most once per module. Component members can be `const` too, visible only inside that component.

## Parameters

```text
parameter_list    = [ ( self_parameter | parameter ), { ",", parameter }, [ "," ] ] ;
parameter         = [ "mut" ], identifier, ":", type, [ "=", default_expression ] ;
return_type       = [ "->", type ] ;
capability_clause = "requires", "{", module_path, { ",", module_path }, [ "," ], "}" ;
```

- Parameters always have a type. A missing return type means `Unit`.
- Default values are allowed only on trailing parameters of `fn`, `action` and `task`, and must be pure.
- Capabilities a function needs are inferred from what it calls. A `requires { network::http }` clause (preview) states them as a contract; a call made without the needed capability is an error (`E2601`). Capabilities are granted in `Viso.toml`, see [Viso.toml](/reference/viso-toml).

## Functions: `fn`

```text
function_decl = "fn", identifier, [ generic_params ], "(", parameter_list, ")",
                return_type, [ where_clause ], [ capability_clause ], block ;
```

```vs
fn tenths(n: I64) -> String {
    "{n / 10}.{n % 10}s"
}

fn total(items: List<Item>) -> I64 {
    let mut sum = 0
    for item in items { sum += item.price * item.count }
    sum
}
```

A `fn` is pure: it may read its parameters, constants, inputs, states and computeds, but may not write state, `emit`, call an action or start a task. When a view or computed calls it, what it reads becomes their dependency. `@const fn` can run at compile time.

## Actions

```text
action_decl = "action", identifier, [ generic_params ], "(", parameter_list, ")",
              return_type, [ where_clause ], [ capability_clause ], block ;
```

```vs
action increment(by: I64 = 1) {
    count += by
    emit changed(count)
}
```

An action is a synchronous unit of work that may change state:

- Each call runs in a transaction. Nested actions share the outermost one. It commits when the action returns and rolls back on a runtime fault.
- Computeds, effects and the UI update once, after the commit.
- It may call functions and other actions, `emit` events and `start` tasks (without waiting for them). It may not `await`.

Event handlers (`on click { … }`) run exactly like an action body.

## Tasks

```text
task_decl = "task", identifier, [ generic_params ], "(", parameter_list, ")",
            return_type, [ where_clause ], [ capability_clause ], block ;
```

```vs
import viso::time

task search(q: String) -> List<String> {
    await time::sleep(400ms)
    let mut out: List<String> = []
    for f in fruits() { if f.contains(q) { out.push(f) } }
    out
}
```

A task is asynchronous and cancellable:

- `await` is allowed only in tasks (`E4101` elsewhere).
- A task captures a snapshot of its arguments and the state it started with, and hands its result back through its return value. Reading component state after an `await` is `E4102`.
- It is cancelled automatically when its component goes away, when its list key changes, or when a hot reload cannot migrate it. Cancellation is not an error.
- Actions and handlers launch tasks with [`start`](/reference/dsl/expressions#start). Another task can `await` it directly.

## Effects

```text
effect_decl = "effect", identifier, [ "when", "(", expression, { ",", expression }, [ "," ], ")" ],
              [ "run", path ], "{", { statement }, [ "cleanup", block ], "}" ;
```

```vs
effect note_count when (count) run EffectRun::change {
    transaction {
        runs = untracked(runs) + 1
    }
}

effect load when (prefs) {
    transaction {
        compact = prefs.compact_lists
        sounds = prefs.sounds
    }
}
```

| Written | Runs |
| --- | --- |
| No `when` | Once, on mount (`EffectRun::mount`, the only policy allowed) |
| `when (a, b)` | On mount and whenever `a` or `b` changes (`EffectRun::mount_and_change`) |
| `when (a) run EffectRun::change` | Only on changes after mount |

- Effects run after a transaction commits, never during one.
- Dependencies are exactly the `when` list. Reading another reactive value in the body is `E4201` unless it is wrapped in `untracked(…)`.
- The body cannot assign state directly; wrap writes (and component action calls) in `transaction { … }`. Native calls are fine.
- `cleanup { … }` runs once before the next run, before unmount, and before a hot reload replaces the effect. It must not write state or start long-lived tasks.
- An effect that triggers itself is reported as a cycle (`E4202`).

## Resources

```text
resource_decl = "resource", identifier, ":", type, "{", { resource_item }, "}" ;
resource_item = "load", "=", expression
              | "key", "=", expression
              | "policy", "=", "[", [ expression, { ",", expression }, [ "," ] ], "]"
              | "scope", "=", expression ;
```

```vs
resource profile: Resource<Profile, String> {
    load = fetch(who as I64 + 1, attempt, flaky)
    key = "{who}/{attempt}/{flaky}"
    policy = [ResourcePolicy::keep_latest, ResourcePolicy::cache_for(30s)]
}
```

| Item | Required | Meaning |
| --- | --- | --- |
| `load` | Yes, once | A task call whose result type matches `Resource<T, E>` |
| `key` | Yes, once | Reloads when it changes; must be a `StableKey` |
| `policy` | No, default `[]` | `ResourcePolicy::keep_latest`, `debounce(d)`, `cache_for(d)`, `cache_errors` (needs `cache_for`), each at most once |
| `scope` | No | `ResourceScope::component` (default: each instance loads its own) or `ResourceScope::shared` (one load per key across instances) |

Item order doesn't matter; a missing `load` or `key` is `E4301`, a bad policy `E4302`. Read the state with `match profile.state { … }` over `ResourceState::idle`, `loading`, `ready(v)`, `error(e)` and `reloading(v)`. See [Async](/guide/async).

## Components

```text
component_decl   = "component", identifier, [ generic_params ], [ implements_clause ],
                   [ where_clause ], "{", { component_member }, "}" ;
component_member = { attribute }, ( input_decl | state_decl | computed_decl | event_decl
                 | const_decl | function_decl | action_decl | task_decl
                 | effect_decl | resource_decl | native_member_decl | view_decl ) ;
```

```vs
export component Section {
    input title: String
    input caption: String = ""
    event closed()

    state open = true
    computed label = "{title}"

    view {
        Column {
            width: fill
            gap: 10dp
            Row {
                Text(label) { font_size: 17sp; font_weight: semibold }
                slot actions
            }
            if open { slot }
        }
    }
}
```

- A component declares exactly one `view`.
- `input`, `event` and the `slot`s in its view are its public interface; `state`, `computed`, actions and named nodes are private.
- There is no inheritance. Reuse is composition, slots, styles and traits.
- Member names are visible only inside their component; local bindings shadow members, members shadow module declarations.
- A component used in another view is inlined where it is mounted: its states become hidden states of the host, kept by name across hot reloads. A component that mounts itself, directly or not, is `E3711`.

### Input

```text
input_decl = "input", identifier, ":", type, [ "=", default_expression ] ;
```

```vs
@primary input title: String
input enabled: Bool = true
input tint: Option<Color> = None
```

- An input is a read-only value from the parent. Assigning to it is `E2110`.
- An input without a default is required. The default must be pure and cannot read another input, state, computed or the clock.
- At most one input can be `@primary` (`E3109` otherwise); callers then write `Section("Profile")`.

### State

```text
state_decl = "state", identifier, [ ":", type ], "=", expression ;
```

```vs
state count = 0
state items: List<Item> = basket()
state laps: List<String> = []
@persist("gallery.visits")
state visits = 0
```

- Each instance owns its state. Only actions, handlers, effect transactions and task completion handlers write it.
- States initialize in source order. An initializer may read inputs, constants, earlier states and pure functions; reading a later state, a `computed` or a `resource`, also through a `fn` it calls, is `E2104`. Use `computed` for anything order-independent.
- The type may be left out when the initializer gives exactly one concrete type; write it for empty lists and `None` (`state laps: List<String> = []`).

### Computed

```text
computed_decl = "computed", identifier, [ ":", type ], "=", expression ;
```

```vs
computed doubled: I64 = count * 2
computed parity: String = if count % 2 == 0 { "even" } else { "odd" }
computed label = "{items.len()} items"
```

A computed is a cached, pure derivation. It may refer to computeds declared before or after it; the compiler orders them and reports a cycle with its full path (`E2105`), a computed reading itself or reaching itself through the `fn`s it calls included. It re-evaluates only when something it read changed.

### Event

```text
event_decl = "event", identifier, "(", [ identifier, ":", type, { ",", identifier, ":", type } ], ")" ;
```

```vs
event changed(value: I64)
event submitted(text: String, source: SubmitSource)
```

- Events have named parameters and no return value. Component events don't bubble.
- `emit changed(count)` or `emit changed(value: count)` raises one from an action or handler of the same component; an unknown event or wrong arguments is `E3202`.
- The caller handles it like any event: `on changed({ value }) { … }`. See [event handlers](/reference/dsl/views#event-handlers).
- `@bindable(changed) input value: I64` pairs an input with an event whose first parameter has the same type (`E3701` otherwise), so callers can write `bind value <=> my_state`.

### Slot

Slots are declared where they are placed, in the view: `slot` (the default slot) and `slot name` (a named slot). See [Slots](/reference/dsl/views#slots).

## Systems

```text
system_decl   = "system", identifier, [ generic_params ], [ implements_clause ],
                [ where_clause ], "{", { system_member }, "}" ;
system_member = { attribute }, ( input_decl | state_decl | computed_decl | const_decl
              | function_decl | action_decl | task_decl | effect_decl
              | resource_decl | native_member_decl ) ;
```

```vs
import viso::game::{Startup, GameStart, FixedUpdate, FixedFrame}

export system Night implements Startup + FixedUpdate {
    state points = 0
    @persist("best")
    state top = 0

    action startup(cx: GameStart) {
        points = 0
    }

    action fixed_update(frame: FixedFrame) {
        points += 1
    }
}
```

A system is a component without a view, events or slots. The runtime scheduler creates and drives it through traits such as `FixedUpdate`; its state lives outside the UI tree. Use systems for game logic, audio, background sync and indexing rather than ticking inside a widget's handler. UI members in a system are `E9109`. See [Games](/guide/game).

## Native declarations

::: warning Preview
You normally don't write these: native functions and types come from Rust crates through their generated schema and are used with a plain `import`. See [Rust integration](/guide/rust-integration).
:::

```text
native_decl = "native", ( "fn" | "action" | "task" ), identifier, "(", parameter_list, ")",
              return_type, [ capability_clause ]
            | "native", "type", identifier ;
```

```vs
native fn hash(text: String) -> I64
native task fetch_name(id: I64) -> Result<String, String> requires { network::http }
```

| Kind | Meaning |
| --- | --- |
| `native fn` | Read-only; callable from views and computeds when the schema marks it pure |
| `native action` | Synchronous side effect |
| `native task` | Asynchronous, cancellable side effect |

Parameter and return types must be schema types (`Bool`, `I64`, `F32`, `F64`, `Duration`, `String`, `()`, `List<T>`, `Option<T>`, `Result<T, E>`, registered native types). A declaration that disagrees with the registered schema, or that nothing implements at link time, is `E6101`.

## What each callable may do

| Caller | Call `fn` | Call `action` | `start` a task | `await` a task |
| --- | --- | --- | --- | --- |
| View, computed | Yes | No (`E2502`) | No | No |
| `fn` | Yes | No (`E2501`) | No | No |
| Action, event handler | Yes | Yes | Yes | No |
| Effect | Yes | Only inside `transaction` | Yes | No |
| Task | Yes | No | No | Yes |
| Task `success` / `error` handler | Yes | Yes | Yes | No |

Writing state and `emit` follow the action column.
