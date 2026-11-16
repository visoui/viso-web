# Components

A component is a reusable piece of UI: it takes inputs, owns state, raises events, and
describes what it looks like in a `view`. This page shows how to declare components,
pass data in and out, leave room for the caller's content with slots, and split an app
across files.

## Your first component

```vs [src/greeting.vs]
export component Greeting {
    input name: String

    view {
        Text("Hello, {name}!")
    }
}
```

Use it like any built-in widget, giving its inputs in the node body:

```vs
Greeting { name: "Ada" }
```

A component has exactly one `view`, and the view has exactly one root node. Everything
else is optional.

## What goes in a component

| Member | What it is | Visible to callers |
| --- | --- | --- |
| `input name: T` | A read-only value the caller passes in | yes |
| `event name(..)` | Something the component tells its caller | yes |
| `slot` (in the view) | A place for the caller's own nodes | yes |
| `state name = ..` | A value the component owns and changes | no |
| `computed name = ..` | A value derived from inputs and state | no |
| `action name(..) { }` | A named, reusable change to state | no |
| `fn name(..) -> T { }` | A pure helper function | no |
| `task`, `effect`, `resource` | Async work and side effects, see [Async](/guide/async) | no |
| `view { }` | What the component draws | — |

Inputs, events and slots are the component's public interface; everything else is a
private implementation detail. State is covered in [State](/guide/state), the view in
[Views](/guide/views).

## Inputs

An input without a default is required; one with a default is optional:

```vs
component Badge {
    input label: String
    input count: I64 = 0
    input muted: Bool = false

    view {
        Row {
            gap: 6dp
            padding: EdgeInsets::axes(inline: 10dp, block: 4dp)
            corner_radius: 10dp
            background: if muted { theme.colors.surface } else { theme.colors.primary }
            Text(label) { color: if muted { theme.colors.muted } else { theme.colors.on_primary } }
            if count > 0 {
                Text("{count}") { font_weight: FontWeight::bold; color: theme.colors.on_primary }
            }
        }
    }
}
```

```vs
Badge { label: "Inbox"; count: unread }
Badge { label: "Archive"; muted: true }
```

- Inputs are **read-only** inside the component. Assigning to one is an error (`E2110`);
  to ask for a change, raise an event (below).
- Inputs are **reactive**: when the caller's value changes, only the bindings that read
  that input update.
- A default must be a pure constant expression; it cannot read another input or state.

### The primary input

Mark at most one input `@primary` and callers can pass it in parentheses, the way
`Text("..")` and `Button("..")` take their text:

```vs
component Card {
    @primary input title: String
    input subtitle: String = ""

    view {
        Column {
            Text(title) { font_weight: FontWeight::semibold }
            Text(subtitle) { color: theme.colors.muted }
        }
    }
}
```

```vs
Card("Profile") { subtitle: "Signed in" }
```

### Properties that aren't inputs

Any property on a component node that isn't one of its inputs applies to the root node
of the component's view. So you can size or place an instance without declaring an
input for it:

```vs
Card("Profile") { width: 320dp; margin: 8dp }
```

## Events

An event is how a component reports something to its caller. Declare it with named
parameters and raise it with `emit`:

```vs
component Rating {
    input value: I64
    event changed(value: I64)

    view {
        Row {
            gap: 4dp
            for n in [1, 2, 3, 4, 5] key n {
                Button(if n <= value { "★" } else { "☆" }) {
                    semantics.label: "{n} stars"
                    on click { emit changed(n) }
                }
            }
        }
    }
}
```

The caller handles it with `on`, like a built-in event. The payload is a record whose
fields are the event's parameters — take the whole thing, or destructure it:

```vs
Rating { value: stars; on changed(e) { stars = e.value } }
Rating { value: stars; on changed({ value }) { stars = value } }
```

An event with no parameters is declared `event pressed()` and handled without
parentheses: `on pressed { .. }`. An event nobody handles does nothing.

### Two-way inputs {#two-way-inputs}

When a component shows a value *and* lets the user change it, pair the input with its
change event using `@bindable`:

```vs [src/settings.vs]
component SwitchRow {
    input title: String
    @bindable(changed)
    input checked: Bool
    event changed(value: Bool)

    view {
        Row {
            width: fill
            gap: 12dp
            align: Align::center
            Text(title) { width: fill }
            Toggle {
                semantics.label: title
                checked: checked
                on changed({ value }) { emit changed(value) }
            }
        }
    }
}
```

Now a caller can bind it to a state with `bind` — exactly like a built-in `Toggle`:

```vs
SwitchRow { title: "Alerts"; bind checked <=> alerts }
```

Or keep it controlled one-way and handle the event itself:

```vs
SwitchRow {
    title: "Previews"
    checked: preview
    on changed({ value }) { emit preview_changed(value) }
}
```

The event named by `@bindable` must take the input's type as its first parameter.

## Slots {#slots}

A slot is a hole in a component's view that the caller fills with its own nodes.

### The default slot

Write `slot` where the caller's children go. Bare nodes in the caller's body land there:

```vs
export component Card {
    input padded: Bool = true

    view {
        Column {
            width: fill
            gap: 8dp
            padding: if padded { 16dp } else { 0dp }
            corner_radius: 14dp
            background: theme.colors.surface
            border: Border { width: 1dp, color: theme.colors.outline }
            slot
        }
    }
}
```

```vs
Card {
    Text("Ingredients") { font_weight: FontWeight::semibold }
    Text("2 eggs, 200 g flour")
}
```

### Named slots

Give a slot a name to offer more than one place. The caller fills it with
`name { .. }`; anything outside a named fill still goes to the default slot:

```vs
export component Section {
    input title: String

    view {
        Column {
            width: fill
            gap: 10dp
            Row {
                width: fill
                align: Align::center
                Text(title) { width: fill; font_size: 17sp; font_weight: FontWeight::semibold }
                slot actions
            }
            slot
        }
    }
}
```

```vs
Section {
    title: "Steps"
    actions {
        Button("Add step") { on click { add_step() } }
    }
    for step in steps key step.key {
        Text(step.text)
    }
}
```

### Default content

A slot can carry content of its own, shown when the caller leaves it empty and replaced
when the caller fills it:

```vs
component Dialog {
    input message: String
    event closed()

    view {
        Column {
            gap: 12dp
            Text(message)
            slot buttons {
                Button("OK") { on click { emit closed() } }
            }
        }
    }
}
```

A slot's fill belongs to the **caller**: it reads the caller's state and its handlers
run in the caller. Default content belongs to the component that declares it. A slot
may sit inside an `if` or `match` branch, but not inside a `for` (`E3502`).

## Splitting an app across files

Every `.vs` file under `src/` is a module named after its path:

| File | Module |
| --- | --- |
| `src/kit.vs` | `kit` |
| `src/pages/settings.vs` | `pages::settings` |
| `src/ui/mod.vs` | `ui` |

Mark what other files may use with `export`, then `import` it by name:

```vs [src/kit.vs]
export const ACCENT: Color = #fb7299

export component Card {
    view {
        Column { padding: 16dp; corner_radius: 12dp; background: theme.colors.surface; slot }
    }
}

export style Filled for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
}
```

```vs [src/pages/settings.vs]
import kit::{Card, Filled, ACCENT}

export component SettingsPage {
    view {
        Card {
            Text("Settings") { color: ACCENT }
            Button("Save") { styles: [Filled] }
        }
    }
}
```

- Import paths are always from `src/`, whatever file you import from.
- There is no wildcard import; name each item. Rename on the way in with `as`:
  `import kit::Card as Panel`, or inside braces `import kit::{Card as Panel}`.
- Importing a name that exists but isn't exported is an error with a fix that adds the
  `export`.
- Components, records, enums, functions, constants, styles and themes can all be
  exported.

### Which component a file mounts

Rust mounts a file's view with `viso::view!`. It mounts the file's single exported
component (or its only component, if none is exported):

```rust [src/app.rs]
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("app.vs")(cx);
}
```

A root component's inputs come from Rust as named arguments — checked by `cargo check`:

```rust
viso::view!("message.vs", id: *id)
```

See [Rust integration](/guide/rust-integration) for more.

## Composing components

Big views are small components stacked together. A page built from a shared kit:

```vs [src/pages/recipe.vs]
import kit::{Card, Section}

component Fact {
    input label: String
    input value: String

    view {
        Row {
            width: fill
            Text(label) { width: fill; color: theme.colors.muted }
            Text(value) { font_weight: FontWeight::semibold }
        }
    }
}

export component RecipePage {
    state serves = 2

    view {
        Column {
            padding: 16dp
            gap: 16dp
            Card {
                Fact { label: "Serves"; value: "{serves}" }
                Fact { label: "Time"; value: "30 min" }
            }
            Section {
                title: "Ingredients"
                actions {
                    Button("More") { on click { serves += 1 } }
                }
                Text("{serves * 100} g flour")
            }
        }
    }
}
```

A component with no state is just a template — there is no separate concept for it.
Each *instance* of a component with state gets its own copy of that state: two
`Counter {}` nodes count independently, and each row of a keyed `for` keeps its own.

::: tip How it works
Component instances are inlined into the view that mounts them at compile time. An
instance adds no node of its own to the tree — a `Card` is exactly the `Column` its
view describes — and its state lives as hidden state of the enclosing view, keyed by
the instance's position. That is why components are free to use for structure.
:::

A component cannot mount itself, directly or through another component (`E3711`).

## Next

- [State](/guide/state) — `state`, `computed` and binding
- [Views](/guide/views) — everything that goes inside `view { }`
- [Styling](/guide/styling) — share looks with `style`
