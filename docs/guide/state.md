# State

State is the data a component owns and changes over time. Declare it with `state`,
derive values from it with `computed`, change it in handlers and actions, and bind it
two-way to controls. When state changes, Viso updates exactly the parts of the screen
that read it.

## Try it: a counter

```vs [src/counter.vs]
export component Counter {
    state count = 0

    view {
        Row {
            gap: 12dp
            align: center
            Button("−") { on click { count -= 1 } }
            Text("{count}") { font_size: 24sp }
            Button("+") { on click { count += 1 } }
        }
    }
}
```

Three things happen here: `state count = 0` declares a cell holding an `I64`, the
`Text` binds to it through string interpolation, and the handlers assign to it. Click
`+` and the text changes — nothing else is rebuilt.

## Declaring state

```vs
state count = 0                        // I64, inferred
state name = ""                        // String
state volume: F32 = 0.8                // an explicit type
state picked: Option<I64> = None
state tags: List<String> = []
state form: Signup = Signup {}         // a record with defaults
```

The type can be left out whenever it is clear from the initial value; write it for
empty lists, `None`, and numbers that aren't `I64`/`F64`.

### Initialization order

States initialize in the order they are written. An initializer may read the
component's inputs, constants, pure functions and the states **above** it:

```vs
input start: I64 = 0

state min_count = start
state count = min_count      // fine: min_count is declared above
```

It may not read a state declared below it, a `computed`, a resource, or anything
impure like the current time. If a value depends on other values regardless of order,
it should be a `computed`.

### Records and enums in state

Model richer state with records and enums declared in the same file (or imported):

```vs
record Signup {
    name: String = ""
    email: String = ""
    terms: Bool = false
}

@derive(Eq)
enum Phase {
    editing
    sending
    failed(String)
    done
}

export component SignUpForm {
    state form: Signup = Signup {}
    state phase: Phase = editing
    // ...
}
```

`@derive(Eq)` lets you compare values with `==`, as in `phase == sending`.

## Changing state

State changes in **handlers** (`on click { .. }`) and **actions**. You can assign,
use compound operators, and call the list and string methods that modify in place:

```vs
on click { count += 1 }
on click { name = "" ; picked = Some(3) }
on click { tags.push("new") }
on click { tags.retain(|t| t != "old") }
on click { form = Signup {} }
```

To change one field of a record, build a new value from the old one with `..`:

```vs
on click { form = Signup { terms: true, ..form } }
```

### Actions

An action is a named state change you can call from several places. It takes typed
parameters and can use `let`, `if`, `for` and `return` like a function:

```vs
record Item {
    id: I64
    name: String
    price: I64 = 0
    count: I64 = 1
}

export component Basket {
    state items: List<Item> = []
    state next_id = 1

    action add(name: String) {
        items.push({ id: next_id, name: name })
        next_id += 1
    }

    action remove(id: I64) {
        items.retain(|item| item.id != id)
    }

    view {
        Column {
            Button("Add coffee") { on click { add("Coffee") } }
            for item in items key item.id {
                Row {
                    gap: 8dp
                    Text(item.name) { width: fill }
                    Button("Remove") { on click { remove(item.id) } }
                }
            }
        }
    }
}
```

Every handler runs as one **transaction**: all of its writes are committed together at
the end, and the screen updates once — never in a half-changed state. If a handler
faults, none of its writes are kept.

::: info
The view itself is pure: you cannot assign state, `let` or `emit` inside `view { }`
outside a handler. Handlers can't `await` either — start a task instead, see
[Async](/guide/async).
:::

## Computed values

A `computed` is a value derived from inputs, state and other computeds. It
re-evaluates only when something it read changes, and is cached otherwise:

```vs
export component Cart {
    state items: List<Item> = [
        Item { id: 1, name: "Coffee beans", price: 14 },
        Item { id: 2, name: "Oat milk", price: 3, count: 2 },
    ]
    state coupon = ""

    computed subtotal: I64 = total(items)
    computed discount: I64 = if coupon.trim().to_uppercase() == "VISO10" { subtotal / 10 } else { 0 }
    computed due: I64 = subtotal - discount
    computed label = "{items.len()} items"

    view {
        Column {
            gap: 8dp
            Text(label)
            Text("Due: ${due}") { font_weight: bold }
            TextInput { placeholder: "Coupon"; bind value <=> coupon }
        }
    }
}

fn total(items: List<Item>) -> I64 {
    let mut sum = 0
    for item in items { sum += item.price * item.count }
    sum
}
```

- Computeds must be pure — no writes, no I/O.
- Unlike state, they can reference each other in any order; the compiler sorts them
  and reports a cycle with its full path.
- A computed can read `env` and `theme`, so derived layout decisions belong here:
  `computed wide: Bool = env.size_class == SizeClass::Expanded`.

::: tip State or computed?
If you can calculate it from other values, make it a `computed`. Storing a copy in
`state` means keeping two values in sync by hand.
:::

## Two-way binding

Controls like text fields and toggles both show a value and change it. `bind` connects
such a property to a state in both directions:

```vs
export component Profile {
    state name = ""
    state newsletter = false
    state volume: F32 = 0.5

    view {
        Column {
            gap: 12dp
            TextInput { placeholder: "Your name"; bind value <=> name }
            Toggle("Newsletter") { bind checked <=> newsletter }
            Slider { min: 0.0; max: 1.0; bind value <=> volume }
            Text("Hello, {name}!")
        }
    }
}
```

You can bind to a field or an element of a state, too:

```vs
TextInput { bind value <=> form.email }
SegmentedControl { bind selected <=> form.plan; Text("Free"); Text("Pro") }
```

Rules:

- The left side must be a two-way property of the widget; the right side must be a
  `state` (or a field/element of one) — not an input, computed or constant (`E3107`).
- Both sides must have the same type. To bind across types, add a converter with
  `using` (below).
- A property is either bound one-way with `:` or two-way with `bind`, not both.
- A handler that writes the state back to what it was before the edit, such as
  clearing a pasted code in `on submitted` or refusing an edit in `on changed`,
  makes the widget show that value again.

Common two-way properties:

| Widget | Property | Type |
| --- | --- | --- |
| `TextInput`, `SearchField`, `ComboBox`, `CodeField` | `value` | `String` |
| `Toggle`, `CheckBox` | `checked` | `Bool` |
| `Slider`, `Knob` | `value` | `F32` |
| `NumberField`, `Stepper` | `value` | `F64` |
| `Tabs`, `RadioGroup`, `SegmentedControl` | `selected` | `U32` |
| `Disclosure` | `expanded` | `Bool` |
| `Modal`, `Sheet` | `open` | `Bool` |
| `ColorPicker` | `value` | `Color` |

Your own components get two-way inputs with `@bindable` — see
[Components](/guide/components#two-way-inputs). Run `viso schema <Widget>` for the
full list on any widget.

### Converters

A converter translates between the state's type and the property's. `to_model`
returning `None` rejects the edit and leaves the state unchanged:

```vs
record Tenths {}

impl TwoWayConverter<I64, F32> for Tenths {
    fn to_view(model: I64) -> F32 { (model as F32) / 10.0 }
    fn to_model(view: F32) -> Option<I64> {
        if view > 8.0 { return None }
        Some((view * 10.0) as I64)
    }
}

export component Dial {
    state level = 0

    view {
        Slider { min: 0.0; max: 10.0; step: 1.0; bind value <=> level using Tenths }
    }
}
```

A `TextInput` bound through a converter keeps the text being typed while it reads
as the state's value: typing `007` into a field showing an `I64` writes `7` and leaves
`007` on screen, instead of rewriting it to `7` under the caret. A value written from
elsewhere that shows differently replaces the text.

## Sharing state {#sharing-state}

Each component instance owns its state. When two parts of the screen show one value, how
they share it depends on whether they are in the same view.

**In one view**, keep the state in the component that contains both, pass it down as an
input, and send changes back up as events. A change re-evaluates every binding that reads
the state, in whichever child it is:

```vs
component AddButton {
    event added()
    view {
        Button("Add to cart") { on click { emit added() } }
    }
}

component CartBadge {
    input count: I64
    view {
        Text("{count} in the cart")
    }
}

export component Shop {
    state count = 0

    view {
        Column {
            gap: 12dp
            CartBadge { count: count }
            AddButton { on added { count += 1 } }
        }
    }
}
```

For a child that shows a value and edits it, `@bindable` lets the parent write
`bind value <=> count` instead (see [Components](/guide/components#two-way-inputs)).

**Across views**, mark the state `@shared("key")`. Every view of the window that declares a
state under the same key holds one value: the pages a [`RouterView`](/guide/navigation#typed-routes-with-routerview)
shows, the shell around them, and any other `view!` root.

```vs [src/settings.vs]
component Settings {
    @shared("mail.signature")
    state signature = "Sent from Viso"

    view {
        Button("Sign as Ann") { on click { signature = "Ann" } }
    }
}
```

```vs [src/message.vs]
component Message {
    input id: I64
    @shared("mail.signature")
    state signature = "Sent from Viso"

    view {
        Column {
            Text("Message #{id}")
            Text(signature)
        }
    }
}
```

- The first view to mount gives the key its initializer's value. A view that mounts later
  takes the value the key holds, so a message page pushed after the signature changed
  shows `Ann`.
- A write in any view reaches every other one at once, and their bindings, computeds and
  effects update as for their own state.
- The key keeps its value while the window is open, even with no view mounted that shares
  it. Each window has its own.
- A key holds one type across the package, a component shares one state under a key, and
  only a view's own component can share: a component placed inside another's view takes
  the value as an input instead. Breaking these rules is `E3714`.
- `@persist` and `@shared` go together: the persisted value is what the first view gives
  the key.

## Keeping state

- State lives as long as the component instance. A component inside an `if` branch
  loses its state when the branch goes away — unless the branch is marked
  `preserve` (see [Views](/guide/views#preserve)).
- Rows of a keyed `for` keep their state as they move; a removed row's state is
  dropped.
- During development, [hot reload](/guide/hot-reload) keeps state by name across
  edits.
- `@persist("key")` saves a state across app launches — see
  [Persistence](/guide/persistence):

```vs
export component Tally {
    @persist("tally.count")
    state count = 0

    view {
        Button("Count: {count}") { on click { count += 1 } }
    }
}
```

## Reacting to changes

When you need to *do* something after state changes — log, save, start work — use an
`effect`. It runs after a change is committed, never during one:

```vs
effect note_count when (count) run EffectRun::change {
    transaction {
        runs = untracked(runs) + 1
    }
}
```

Effects, tasks and resources are covered in [Async](/guide/async).

::: tip How updates are targeted
Viso builds a dependency graph from your source when it compiles: each binding knows
which states, inputs and computeds it reads. When a transaction commits, only the
bindings that read a changed value re-evaluate, and each marks only what its property
affects — a color change repaints one node, a width change re-lays out its subtree, a
changed `if` condition swaps one branch. There is no virtual DOM and no full view
rebuild. You can see the graph with `viso dump reactive-ir <Component>`.
:::

Sources: [examples/03-state](https://github.com/visoui/viso/tree/main/examples/03-state), [examples/07-text-input](https://github.com/visoui/viso/tree/main/examples/07-text-input).

## Next

- [Views](/guide/views) — conditions, lists and handlers
- [Persistence](/guide/persistence) — `@persist`
- [Async](/guide/async) — tasks, effects and resources
