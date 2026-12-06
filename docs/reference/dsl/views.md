# Views

This page defines the `view` block and everything inside it: nodes, property bindings, two-way bindings, event handlers, slots, conditionals, keyed lists and `match`, plus the `style` and `theme` declarations that views read. For the widgets themselves, see [Widgets](/reference/widgets).

## View declaration

```text
view_decl           = "view", view_block ;
view_block          = "{", { view_structure_item }, "}" ;
view_structure_item = { attribute }, ( named_node | anonymous_node | slot_item
                    | view_if | view_for | view_match ) ;
```

```vs
export component App {
    state clicks = 0

    view {
        Column {
            gap: 16dp
            Text("Clicked {clicks} times")
            Button("Click") { on click { clicks += 1 } }
        }
    }
}
```

- A component has exactly one `view`, and its root block produces exactly one node (`E3002` otherwise). Wrap several roots in `Fragment`, which adds no layout box of its own.
- A view block holds only structure: nodes, slots, `if`, `for` and `match`. Bindings and handlers live inside node bodies.
- A view is pure. It may read inputs, states, computeds, resource states, `theme` and `env`, and call pure `fn`s. It may not use `let`, assign, `return`, `emit`, `start`, or call actions (`E2502`).
- The view's root must be a node, not a control-flow region (`E3711`).

## Nodes

```text
named_node       = "node", identifier, ":", node_head ;
anonymous_node   = node_head ;
node_head        = type_path, [ "(", expression, ")" ], [ node_body ] ;
node_body        = "{", { node_member }, "}" ;
node_member      = { attribute }, ( property_binding | two_way_binding | event_handler
                 | slot_fill | named_node | anonymous_node | slot_item
                 | view_if | view_for | view_match ) ;
```

```vs
Column {
    Text("Hello")
    Spinner
    node field: TextInput {
        placeholder: "Message"
        bind value <=> draft
    }
}
```

- A node is a widget or component type, an optional [primary argument](#primary-property) and an optional body. A node with neither drops the braces: `Spinner`.
- Bare child nodes go into the widget's default slot. A node body mixes properties, handlers and children freely.
- There is no `child` keyword; writing it is `E3001`.
- The primary argument and the `{` of the body must be on the same line as the type.

### Named nodes

`node name: Type { … }` gives a node a stable identity (it keeps focus, scroll and animation state across hot reloads) and, inside the component's actions, handlers, tasks and effects, a binding `name: NodeRef<Type>`. Named nodes are not visible in views, computeds or styles (`E2001`).

```vs
action reply() {
    draft = ""
    field.focus()
}
```

| Method | On | Effect |
| --- | --- | --- |
| `focus()`, `blur()` | Focusable nodes | Move focus programmatically |
| `scroll_into_view(smooth?)` | Any node | Scroll the nearest viewport just enough to show it |
| `scroll_to(offset, smooth?)`, `scroll_by(delta, smooth?)` | `Scroll` | Scroll to or by an offset |
| `scroll_to_key(key, smooth?)`, `scroll_to_index(i, smooth?)` | `VirtualList` | Bring a row to the start edge |
| `zoom_to(scale, smooth?)`, `zoom_by(factor, smooth?)` | `InteractiveViewer` | Zoom about the viewer's center |
| `animate(target, spec)`, `play(track)` | Any node | Run an animation, see [Styling](/guide/styling) |

Node methods return `()` (`animate` and `play` return an `Animation` you can `cancel()` or `finish()`) and take effect once the transaction settles, so a node mounted by the same action can be reached. Calling one on a node that isn't mounted does nothing. A named node inside a `for` body only seeds the row's identity and binds no `NodeRef`.

## Property binding

```text
property_binding = property_path, ":", expression ;
property_path    = label, { ".", label } ;
```

```vs
Text(title) {
    font_size: 17sp
    color: theme.colors.muted
    semantics.role: heading
    transition.color: { duration: 120ms }
}
```

- A binding is reactive: when anything the expression reads changes, only that property updates, with the invalidation its schema declares.
- The right side must be pure.
- The property must exist on the node (`E3101`) and can be bound once per node (`E3102`).
- Dotted paths reach property groups (`semantics.*`, `transition.*`) and properties a parent provides to its children (`grid.column`, `stack.align`, `absolute.top`, …). A parent-provided property under the wrong parent is `E3702`.
- Where the expected type is an enum, a bare variant is enough: `align: center`, `width: fill`, `font_weight: semibold`, and with its values `width: fill { weight: 2.0 }` or `corner_shape: superellipse(3.0)`. Where it is a record, the record's name can go: `border: { width: 1dp, color: theme.colors.outline }`, `shadow: [{ y: 6dp, blur: 16dp, color: #00000038 }, { y: 1dp, color: #ffffff40, inset: true }]`. A call names the expected type's function: `corner_radius: top(16dp)`, `padding: axes(16dp, 8dp)`. If the name is also a value or a function in scope, that's ambiguous (`E2002`). See [Expressions](/reference/dsl/expressions#values-written-short).
- Some values promote automatically: `T` to `Option<T>`, a length to `Sizing`, `EdgeInsets` or `CornerRadius`, a `Color` to `Fill`, `T` to `List<T>`. So `max_width: 640dp`, `padding: 12dp` and `background: #fff` all work. See [Widgets](/reference/widgets#value-promotions).

### Primary property

A widget or component may have one primary property, written in parentheses after the type:

```vs
Text("Hello")
Text(label) { color: theme.colors.muted }
Button("Save") { on click { save() } }
Image(asset("logo.png"))
```

- `T(expr)` is exactly a one-way binding of the primary property. It is the only way to write it: binding it inside the body is `E3109`, with a fix.
- A type without a primary property rejects the parentheses (`E3101`).
- Standard primaries: `Text.text`, `Button.text`, `LinkLabel.text`, `Toggle.label`, `CheckBox.label`, `Image.source`, `Svg.source`, `Video.source`, `QrCode.text`. A component marks its own with `@primary input`.

## Two-way binding

```text
two_way_binding = "bind", property_path, "<=>", assignable_path, [ "using", type_path ] ;
assignable_path = identifier, { ".", label | "[", expression, "]" } ;
```

```vs
TextInput { bind value <=> draft }
CheckBox("Flaky server") { bind checked <=> flaky }
Slider { bind value <=> settings.volume }
```

- The property must be two-way in its schema (`E3103`). For components, mark the input `@bindable(event)`.
- The right side must be a state of this component, optionally through fields and indexes (a *state lens*). Inputs, computeds, constants, locals and call results are `E3107`.
- Without a converter both sides have the same type exactly (`E2103`); no promotion or widening happens.
- A property is bound either one way (`:`) or two way (`bind`), not both.
- The widget still fires its change event, so you can add `on changed(e) { … }` next to `bind`.

### Converters

`using Converter` maps between a state's type and the property's type through `TwoWayConverter<Model, View>`:

```vs
record Tenths {}

impl TwoWayConverter<I64, F32> for Tenths {
    fn to_view(model: I64) -> F32 { return (model as F32) / 10.0 }
    fn to_model(view: F32) -> Option<I64> {
        if view > 8.0 { return None }
        return Some((view * 10.0) as I64)
    }
}
```

```vs
Slider { min: 0.0; max: 10.0; step: 1.0; bind value <=> level using Tenths }
```

`to_model` returning `None` rejects the edit and leaves the state unchanged. A type that doesn't implement the trait is `E2201`.

## Event handlers

```text
event_handler = "on", [ "capture" | "bubble" ], identifier, [ "(", pattern, ")" ], block ;
```

```vs
Button("+") { on click { count += 1 } }

TextInput {
    bind value <=> query
    on changed(e) { look(e.value) }
    on submitted { send() }
}

Stepper {
    value: serves
    on changed({ value }) { emit serves_changed(value) }
}
```

- A handler is always a block, even for one statement. `on click => …` is `E3201`.
- The optional pattern binds the event's payload and must be irrefutable (`E2303`). A record pattern without a path picks fields out directly: `on changed({ value })`. Leave the parentheses out to ignore the payload.
- The node must accept the event (`E3202`): widgets take their own events plus the [standard events](/reference/widgets#standard-events); components take the standard events plus the events they declare.
- A handler runs like an action: in a transaction, allowed to write state, `emit`, call actions and `start` tasks, not to `await`.
- A handler runs once per input event per node. Without a phase it runs at the target and while bubbling; `on capture` runs on the way down from the root and at the target.
- To control propagation, call methods on the payload: `e.stop_propagation()`, `e.stop_immediate_propagation()`, `e.prevent_default()`. Returning a value never cancels an event.

::: warning Planned
Some standard events are declared but not delivered yet: `pointer_cancel`, `scroll`, `focus` and `blur`. A handler for one of them is `E3711`.
:::

## Slots

A slot is a place in a component's view that the caller fills. It is declared where it is placed.

```text
slot_item = "slot", [ identifier ], [ view_block ] ;
slot_fill = identifier, view_block ;
```

```vs
export component Section {
    input title: String

    view {
        Column {
            Row {
                Text(title) { font_weight: semibold }
                slot actions
            }
            slot
        }
    }
}
```

```vs
Section {
    title: "Ingredients"
    actions {
        Button("Add") { on click { add() } }
    }
    Text("Flour")
    Text("Eggs")
}
```

- `slot` is the default slot: the caller's bare child nodes land there, in order. `slot name` is a named slot, filled with `name { … }`.
- `slot name { … }` with a block has default content, shown when the caller doesn't fill it and replaced entirely when it does.
- Filled content belongs to the caller: it reads the caller's state and its handlers run in the caller.
- Each slot name appears at most once in a view, `slot` at most once, and never inside a `for` (`E3502`). Slots may sit inside `if` / `match` branches.
- Filling an unknown slot is `E3501`; bare children for a component without a default slot is `E3003`; filling the same slot twice is `E3502`.
- A component can forward its slot into a child: `Card { slot }`, `Card { header { slot title } }`.
- Native widgets have only a default slot. Its cardinality (any number, at most one, none) is checked statically (`E3502`): `if` counts its branches (zero without `else`), `for` and `slot` count as any number.

## Conditionals and `preserve`

```text
view_if = "if", head_expression, [ "preserve", string_literal ], view_block,
          [ "else", ( view_if | view_block ) ] ;
```

```vs
if caption != "" {
    Text(caption) { font_size: 13sp; color: theme.colors.muted }
}

if logged_in preserve "user-panel" {
    UserPanel { user: user }
} else if loading {
    Spinner
} else {
    LoginPanel
}
```

- The condition is a `Bool`.
- Leaving a branch destroys its nodes, state, effects, tasks and resources.
- With `preserve "id"`, leaving the branch keeps its instance in a small cache; coming back reuses the same nodes and state. The cache keeps the most recent instance per branch and evicts the oldest under memory pressure.
- The id must be a string literal, unique in the component (`E3301`). For dynamic collections use a keyed list instead.
- In the header, a bare record expression needs parentheses (`E2801`): `if (Point { x: 1.0, y: 2.0 }) == origin { … }`.

## Keyed lists

```text
view_for = "for", pattern, "in", head_expression, "key", head_expression, view_block ;
```

```vs
for item in items key item.id {
    TodoRow { item: item }
}

for (i, row) in rows.enumerate() key row.id {
    Text("{i + 1}. {row.name}")
}
```

- `key` is required in views (`E3401`). The key type must be a `StableKey`: integers, `Bool`, `Char`, `String`, payload-free enums, and tuples or records of those. Floats never are (`E2701`).
- The key may read only the loop pattern, immutable outside values and pure functions (`E3402`).
- The key decides identity: a moved item moves its node, state, focus, animations and tasks instead of being rebuilt. Keys must be unique within one list in one frame; a duplicate is a runtime fault and the list keeps its last good items.
- The loop pattern must be irrefutable (`E2303`).
- For long or unbounded lists, put the `for` inside a [`VirtualList`](/reference/widgets#virtuallist), which mounts only the visible rows.

## View `match`

```text
view_match     = "match", head_expression, "{", view_match_arm,
                 { ( "," | NEWLINE ), view_match_arm }, [ "," ], "}" ;
view_match_arm = pattern, [ "if", expression ], "=>", view_block ;
```

```vs
match profile.state {
    ResourceState::idle => { Text("Nothing asked for yet.") }
    ResourceState::loading => { Spinner { label: "Loading" } }
    ResourceState::ready(p) => { Text(p.name) { font_weight: bold } }
    ResourceState::error(why) => { Text(why) { color: theme.colors.error } }
    ResourceState::reloading(p) => { Text(p.name) { opacity: 0.5 } }
}
```

- Each arm's right side is a view block in braces.
- Exhaustiveness and reachability work as in a behavior `match`: missing cases are `E2301`, unreachable arms warn with `E2302`.
- Guards (`if …`) must be pure `Bool` expressions. Pattern bindings are visible only in their guard and block.

## Style

```text
style_decl = "style", identifier, "for", type_path, [ ":", type_path, { "+", type_path } ],
             "{", { property_binding | style_when }, "}" ;
style_when   = "when", selector, "{", { property_binding }, "}" ;
selector     = selector_and, { "||", selector_and } ;
selector_and = selector_not, { "&&", selector_not } ;
selector_not = [ "!" ], ( identifier | "(", selector, ")" ) ;
```

```vs
export style Filled for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 16dp, end: 16dp, top: 9dp, bottom: 9dp }
    transition.background: { duration: 120ms }

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        scale: 0.97
    }
    when disabled {
        background: theme.colors.outline
        color: theme.colors.muted
    }
}
```

Apply styles with the `styles` property; later styles override earlier ones, and properties set on the node override every style:

```vs
Button("Save") { styles: [Filled]; on click { save() } }
Button("Lap") { styles: [Tonal]; enabled: running }
```

- A style binds only styleable properties of its target type, with pure expressions. It cannot declare handlers, state or tasks.
- `style A for Button: Base + Other` builds on other styles of the same target; bases apply first, and the base graph may not have cycles.
- `when` blocks apply in source order; later ones win. Write them resting → `hover` → `pressed` → `focus_visible` → `disabled`.
- A style name in an expression is a compile-time `StyleRef<T>`. There is no lookup by string.

| Selector | True when |
| --- | --- |
| `hover` | The pointer is over the node (never on touch) |
| `pressed` | The primary button is down on the node and still inside it |
| `focused` | The node has focus |
| `focus_visible` | Focused, and focus arrived by keyboard or assistive technology |
| `disabled` | `enabled` is `false` |
| `checked` | A `Toggle` or `CheckBox` is on |
| `selected` | A direct child chosen by `Tabs` or `RadioGroup` |
| `expanded` | A `Disclosure` is open |
| `invalid` | An input's `invalid` is `true` |
| `dragging` | The node is being dragged, or its data is being carried |
| `drop_over` | Carried data is over the node and it accepts it |

On your own components, `@styleable` inputs can be set by a style and `@selector` members (`Bool` inputs, states or computeds) can be used in `when`. Interaction selectors such as `hover` don't switch component inputs yet (`E3711`). See [Styling](/guide/styling).

## Theme

```text
theme_decl = "theme", identifier, [ ":", type_path ], "{", { identifier, "=", expression }, "}" ;
```

```vs
// `Light` is another theme declared in the package.
theme Brand: Light {
    colors = { primary: #00a86b, ..theme.colors }
    spacing = { large: 20dp }
}
```

- A theme is a constant value of the prelude record `Theme`; each item gives one of its fields, at most once and of the right type (`E2103`).
- `: Base` names another theme declaration; fields you don't give come from it, and inside the items `theme` reads the base's value. Without a base, every field without a default must be given. The base graph may not have cycles (`E2003`).
- Items must be pure (`E2501`). Use module-level `const`s for named values.
- Views, styles and themes read the active theme through `theme`; reading it anywhere else is `E2111`. Replacing the theme re-evaluates exactly the bindings that read it.

| Field | Type | Contents |
| --- | --- | --- |
| `colors` | `ColorPalette` (required) | `background` `foreground` `surface` `on_surface` `primary` `on_primary` `primary_hover` `accent` `muted` `outline` `error` `on_error` `focus_ring` `scrim`, all `Color` |
| `typography` | `TypographyScale` | `base_size: Sp = 14sp`, `caption_size: Em = 0.85em`, `title_size: Em = 1.25em`, `headline_size: Em = 1.6em`, `family: FontFamily = system_ui` |
| `spacing` | `SpacingScale` | `xsmall = 2dp`, `small = 4dp`, `medium = 8dp`, `large = 16dp`, `xlarge = 24dp` |
| `radius` | `RadiusScale` | `small = 4dp`, `medium = 8dp`, `large = 12dp` |
| `elevation` | `ElevationScale` (required) | `low`, `medium`, `high`, all `Shadow` |
| `motion` | `MotionScale` | `short = 100ms`, `medium = 200ms`, `long = 350ms`, `standard = Easing::ease_out`, `emphasized = Easing::ease_in_out` |

An app without its own theme uses the built-in light or dark theme, following `env.color_scheme`. Actions and handlers choose the scheme with `prefer_light()`, `prefer_dark()` and `follow_system()` from `viso::appearance`:

```vs
import viso::appearance::{prefer_light, prefer_dark, follow_system}
```

```vs
SegmentedControl {
    bind selected <=> chosen
    on selected_changed(e) {
        match e.value {
            0 => { prefer_light() }
            1 => { prefer_dark() }
            _ => { follow_system() }
        }
    }
    Text("Light")
    Text("Dark")
    Text("System")
}
```

::: info
Switching the app to one of your declared themes is done from the Rust host today; `.vs` code reads whichever theme is active through `theme`.
:::

## Related diagnostics

| Code | Meaning |
| --- | --- |
| `E3001` | `child` is not view syntax |
| `E3002` | A block doesn't produce the node count its slot accepts |
| `E3003` | Bare children for a component without a default slot |
| `E3101` | Unknown property, or parentheses on a type without a primary property |
| `E3102` | Property bound twice |
| `E3103` | `bind` on a property that isn't two-way |
| `E3107` | `bind` source isn't a state lens |
| `E3109` | Primary property misplaced |
| `E3201` | `on event => …` instead of a block |
| `E3202` | Unknown event or wrong payload |
| `E3301` | Invalid or duplicate `preserve` id |
| `E3401` | View `for` without `key` |
| `E3402` | Key expression reads something unstable |
| `E3501` | Unknown slot |
| `E3502` | Slot used twice, inside `for`, or cardinality conflict |
| `E3702` | Parent-provided property under the wrong parent |
| `E3711` | View cannot be mounted as written |
