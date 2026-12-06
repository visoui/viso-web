# Statements and expressions

This page defines the behavior part of the language: blocks, statements, the operators and their precedence, calls, `if` and `match`, closures, patterns, `let` scoping and error propagation. It applies to the bodies of `fn`, `action`, `task`, effects and event handlers, and to every expression in a view.

## Blocks and tail expressions

```text
block    = "{", [ statement, { item_end, statement } ], [ ";" ], "}" ;
item_end = ";" | NEWLINE ;
```

```vs
fn square(x: I64) -> I64 {
    x * x
}

fn classify(value: I64) -> String {
    return match value {
        0 => "zero"
        _ => "other"
    }
}
```

- If a block's last item is an expression, it is the block's value (the *tail*), with or without a trailing `;`.
- Where the expected type is `Unit` (an action, a handler, a `fn` without a return type), the tail's value is discarded.
- An unparenthesized `if` or `match` at the start of an item is always a statement. It still provides the block's value when it is the last item; but `if a { 1 } else { 2 } - 1` is two items, and `match x { … }.f()` is `E1403`. Parenthesize, or use `return`, to build a bigger expression from them.
- View blocks, node bodies, styles, themes and resource bodies are not ordinary blocks and have no tail.

## Statements

```text
statement = { attribute }, ( let_statement | assignment | expression
          | "return", [ expression ] | "break", [ expression ] | "continue"
          | emit_statement | start_statement | "transaction", block
          | if_statement | match_expression
          | "while", head_expression, block
          | "for", pattern, "in", head_expression, block
          | "loop", block ) ;

let_statement = "let", [ "mut" ], pattern, [ ":", type ], "=", expression ;
assignment    = assignable_path, ( "=" | "+=" | "-=" | "*=" | "/=" | "%="
              | "&=" | "|=" | "^=" | "<<=" | ">>=" ), expression ;
if_statement  = "if", head_expression, block, [ "else", ( if_statement | block ) ] ;
```

```vs
action bump(name: String, by: I64) {
    let mut out: List<Item> = []
    for item in items {
        if item.name == name {
            let next = if item.count + by < 0 { 0 } else { item.count + by }
            out.push(Item { name: item.name, price: item.price, count: next })
        } else {
            out.push(item)
        }
    }
    items = out
}
```

- Assignment is a statement, not an expression: `a = b = c` doesn't exist.
- The target's root must be a `state` or a `let mut` / `mut` local, reached through `.field` and `[index]`. Anything else (an input, computed, constant, parameter, immutable local, `env`, a call result) is `E2110`.
- Writing `state` is allowed in actions, handlers, effect `transaction` blocks and task completion handlers only: `E2501` in other bodies, `E2502` in views and computeds.
- `return` is allowed only in callables and closures; `break` and `continue` only in loops, not across a closure; `break value` only in `loop` (`E2803` for each).
- A behavior `for` has no `key`; only a view `for` does.
- `let`, `for` and closure-parameter patterns must be irrefutable (`E2303`).

### `emit`

```text
emit_statement = "emit", identifier, "(", [ argument, { ",", argument } ], ")" ;
```

```vs
emit changed(count)
emit submitted(text: draft, source: SubmitSource::keyboard)
```

Raises one of the component's own events, from an action or handler. Arguments go by position or by name; an unknown event, unknown or repeated parameter, or a missing argument is `E3202`.

### `start`

```text
start_statement = "start", call, [ "as", identifier ], [ "{", { start_handler }, "}" ] ;
start_handler   = "policy", "=", "[", expression, "]"
                | "success", "(", pattern, ")", block
                | "error", "(", pattern, ")", block
                | "cancelled", block ;
```

```vs
action look(q: String) {
    searches += 1
    start search(q.trim().to_lowercase()) as searching {
        policy = [TaskPolicy::keep_latest]
        success (list) { found = list }
        cancelled { superseded += 1 }
    }
}
```

- `start` takes a task call only; a function or action call is `E4401`. It doesn't wait: the action carries on.
- Every started task belongs to the current component instance and is cancelled when it unmounts.
- `success`, `error` and `cancelled` are handlers that run on the UI thread, each in a new transaction, so they may write state and start more tasks. Each appears at most once.
- `as name` creates a task slot. A named slot takes exactly one policy (`E4302` otherwise):

| Policy | A new `start` while one is running… |
| --- | --- |
| `TaskPolicy::keep_latest` | Cancels the running one |
| `TaskPolicy::drop_new` | Is ignored |
| `TaskPolicy::queue` | Waits its turn |
| `TaskPolicy::parallel(n)` | Runs alongside, up to `n` at once |

### `transaction`

```vs
effect load when (prefs) {
    transaction {
        compact = prefs.compact_lists
        sounds = prefs.sounds
    }
}
```

`transaction { … }` groups state writes into one commit. Effects must use it to write state; in actions and handlers it simply joins the current transaction. It is not allowed in a plain `fn`.

## Operators and precedence

Higher rows bind tighter.

| Level | Operators | Associativity | Meaning |
| ---: | --- | --- | --- |
| 1 | `()` `[]` `.` `?.` `?` | Left | Call, index, member, optional member, try |
| 2 | `!` `~` `+` `-` `await` | Right | Prefix unary |
| 3 | `as` | Left | Explicit conversion |
| 4 | `*` `/` `%` | Left | Multiply, divide, remainder |
| 5 | `+` `-` | Left | Add, subtract |
| 6 | `<<` `>>` | Left | Shift |
| 7 | `&` | Left | Bitwise and |
| 8 | `^` | Left | Bitwise xor |
| 9 | `\|` | Left | Bitwise or |
| 10 | `==` `!=` `<` `<=` `>` `>=` | None | Comparison |
| 11 | `&&` | Left, short-circuit | Logical and |
| 12 | `\|\|` | Left, short-circuit | Logical or |
| 13 | `??` | Right, short-circuit | Option fallback |
| 14 | `..` `..=` | None | Range |

- Bitwise operators bind tighter than comparisons (as in Rust, unlike C): `flags & MASK == 0` is `(flags & MASK) == 0`.
- Comparisons don't chain: `0 < x < 10` and `a == b == c` are `E2802`. Write `0 < x && x < 10`.
- `a..b` is half-open, `a..=b` inclusive. Both ends are required, and ranges don't chain. Their types are `Range<T>` and `RangeInclusive<T>`.
- `lhs ?? rhs` needs `lhs: Option<T>` and `rhs: T`, and gives `T`; `rhs` is evaluated only when `lhs` is `None`. On a known non-`Option`, it is `E2103`.
- `await` is allowed only in tasks (`E4101`).
- Integer arithmetic is checked: overflow, division by zero and out-of-range shifts are runtime faults, never wraparound. Floats follow IEEE 754.
- Unit arithmetic (`16dp * 2`, `100% - 8dp`, `1s + 250ms`) has its own rules: see [Lexical structure](/reference/dsl/lexical#arithmetic-on-units).

### Head expressions

In the head of `if`, `while`, `for`, `match` and their view forms, a bare record expression would swallow the block, so it must be parenthesized (`E2801`):

```vs
if ready { Spinner }
for item in (Query { limit: 10 }.run()) key item.id { Text(item.name) }
```

## Primary expressions

```text
primary = literal | interpolated_string | path | "self" | "Self"
        | "(", expression, ")"                              (* grouping *)
        | "(", expression, ",", [ expression, { ",", expression }, [ "," ] ], ")"  (* tuple *)
        | "[", [ expression, { ",", expression }, [ "," ] ], "]" (* list *)
        | record_expression | block | if_expression | match_expression | closure ;
```

```vs
let point = (3, 4)
let fruits = ["apple", "pear"]
let empty: List<String> = []
let next = LoadState::ready(user)
```

A one-element tuple needs a trailing comma: `(x,)`. Literals are listed in [Lexical structure](/reference/dsl/lexical).

### Records

```text
record_expression  = path, [ "::", generic_args ], "{",
                     [ record_initializer, { ( "," | NEWLINE ), record_initializer }, [ "," ] ], "}" ;
record_initializer = label, ":", expression | identifier | "..", expression ;
```

```vs
Item { name: "Coffee beans", price: 14, count: 1 }

Preferences {
    measures: if measures == 1 { UnitSystem::imperial } else { UnitSystem::metric }
    servings: servings as I64
    compact_lists: compact
}

User { id, name, avatar: None }      // shorthand: `id` is `id: id`
User { name: "New", ..old_user }     // update: the rest comes from `old_user`
Pair::<String, I64> { first: "age", second: 42 }
```

- Fields are separated by `,` or by newlines.
- Every field without a default must be given, unless a `..base` supplies them. `..base` comes last and at most once.
- Unknown, repeated or invisible fields are errors.
- Generic records take a turbofish (`Pair::<…> { … }`); `Pair<String, I64> { … }` is not an expression (`E2004`).
- In expression position `Type { … }` is a record; in view position it is a node. The two never mix.

## Calls

```text
call     = postfix, [ "::", generic_args ], "(", [ argument, { ",", argument }, [ "," ] ], ")" ;
argument = expression | label, ":", expression ;
```

```vs
increment()
increment(by: 5)
clamp(x, 0.0, 1.0)
tr("recipe.items", count: recipe.ingredients.len())
decode::<User>(bytes)
q.trim().to_lowercase()
```

- Positional arguments come before named ones; no parameter is given twice; parameters with defaults may be left out.
- `receiver.method(args)` calls a method with the receiver as its first argument.
- Explicit generic arguments always use the turbofish; `foo<T>(x)` parses as comparisons (`E2004`).
- `value?.field` and `value?.method()` need `value: Option<T>` and give an `Option` (not nested). On a known non-`Option`, it is `E2103` with a fix to use `.`.
- `expr?` propagates: on `None` or `Err(e)` it returns that from the enclosing callable, which must return a compatible `Option` or `Result`.
- There is no dynamic method lookup by string.

## Values written short

Where the type a value is to have is known, the value can leave the type's name out:

```vs
enum Mode { light; dark }

fn label(mode: Mode) -> String {
    if mode == dark { "Dark" } else { "Light" }
}

export component Settings {
    state mode: Mode = light

    view {
        Grid {
            columns: [fixed(160dp), fr(1.0)]
            border: { width: 1dp, color: theme.colors.outline }
            corner_radius: top(16dp)
            shadow: [{ y: 6dp, blur: 16dp, color: #00000038 }, { y: 1dp, color: #ffffff40, inset: true }]
            Text(label(mode)) { font_weight: semibold }
            Button("Switch") {
                on click { mode = if mode == dark { light } else { dark } }
            }
        }
    }
}
```

Here `light` and `dark` are `Mode::light` and `Mode::dark`, `fixed(160dp)` is `Track::fixed(160dp)`, the `{ width: … }` literal is a `Border`, the two in `shadow` are `Shadow`s, `top(16dp)` is `CornerRadius::top(16dp)` and `semibold` is `FontWeight::semibold`.

The type is known in a property value, a record field, an argument, a list item, a typed `let`, `state`, `computed` or `input`, a field's or parameter's default, an assignment, a `return` or a block's last expression, the branches of an `if` or `match` there, and the other side of `==` or `!=` when one side is an enum.

- **A variant** of the expected enum (or its `Option`): `center`, `fill { weight: 2.0 }`, `superellipse(3.0)`.
- **A record** without its name: a `{` followed by `label:` or `..base` is a record of the type expected, of its `Option`, or of the items of its `List`. Where an enum is expected, name the variant (`fill { weight: 2.0 }`): an enum may have several record variants. `{}` is still an empty block.
- **A function** of the expected type: a call of a name that is no variant calls the type's function of that name, one without `self` that returns the type: `top(16dp)`, `axes(16dp, 8dp)`.
- A name that is also a value or a function in scope is ambiguous (`E2002`); the fixes offer both spellings. Parentheses opt out: `(center)` is the value named `center`.
- Match patterns keep the path, because a bare name in a pattern binds. `Some`, `None`, `Ok` and `Err` are bare everywhere.
- Where nothing gives the type (`let x = center`), write the path.

::: tip
`viso fmt --simplify` rewrites existing code this way. The compiler checks each rewrite and keeps only those the file still compiles with.
:::

## `if` expressions

```text
if_expression = "if", head_expression, block, "else", ( if_expression | block ) ;
```

```vs
let label = if count == 1 {
    "1 item"
} else {
    "{count} items"
}

Button(if running { "Stop" } else { "Start" })
```

Used as a value, `if` needs an `else`, and every branch's tail must have the same type (`E2103`). As a statement, `else` is optional.

## `match` expressions

```text
match_expression = "match", head_expression, "{", match_arm, { ( "," | NEWLINE ), match_arm }, [ "," ], "}" ;
match_arm        = pattern, [ "if", expression ], "=>", ( expression | block ) ;
```

```vs
fn person(id: I64) -> Profile {
    match id {
        1 => Profile { name: "Ada Lovelace", city: "London", posts: 42 }
        2 => Profile { name: "Grace Hopper", city: "New York", posts: 17 }
        _ => Profile { name: "Alan Turing", city: "Manchester", posts: 8 }
    }
}

computed scheme: String = match env.color_scheme {
    ColorScheme::light => "light"
    ColorScheme::dark => "dark"
}
```

- A match must be exhaustive (`E2301`, listing up to four missing patterns). Arms with a guard don't count toward exhaustiveness.
- An arm covered by earlier ones warns with `E2302`.
- Guards must be `Bool` and side-effect free.
- All arms have one result type; a statement `match` has type `Unit`.

## Closures

```text
closure   = [ "move" ], ( "||" | "|", parameter, { ",", parameter }, [ "," ], "|" ),
            [ "->", type ], ( expression | block ) ;
parameter = [ "mut" ], pattern, [ ":", type ] ;
```

```vs
fn count_where(items: List<Item>, keep: Fn(Item) -> Bool) -> I64 {
    let mut n = 0
    for item in items { if keep(item) { n += 1 } }
    n
}

action tidy() {
    todos.retain(|t| !t.done)
    let cheap = count_where(items, |item| item.price < 5)
    let format = |value: I64| -> String { "Value: {value}" }
    summary = format(cheap)
}
```

- Parameter and return types come from the expected function type (`Fn(A) -> R`, `FnMut(A) -> R`). Without one, unannotated parameters are `E2401`; a wrong parameter count is `E2103`.
- Parameter patterns must be irrefutable.
- A closure that escapes (stored, run later, sent to a task) must be `move`, which copies or retains what it captures. Component state is never captured by reference.
- A closure line can't start with `|` on its own; wrap it in parentheses.

::: warning Planned
`ActionFn` and `TaskFn` function types (and closures that `await`) are parsed but not usable as types yet.
:::

## Patterns

```text
pattern  = alt, { "|", alt } ;
alt      = [ "mut" ], identifier, "@", range | range ;
range    = primary, [ ( ".." | "..=" ), primary ] ;
primary  = "_" | literal_pattern | [ "mut" ], identifier
         | "(", pattern, ",", [ pattern, { ",", pattern }, [ "," ] ], ")"  (* tuple *)
         | "[", [ item, { ",", item } ], "]"         (* list; item = pattern | "..", [ identifier ] *)
         | type_path, "(", [ pattern, { ",", pattern } ], ")"
         | type_path, "{", [ field, { ",", field } ], "}"
         | "{", [ field, { ",", field } ], "}"       (* fields of the matched record *)
         | identifier, "::", label, { "::", label }  (* payload-free variant *)
         | "(", pattern, ")" ;
field    = label, ":", pattern | identifier | ".." ;
literal_pattern = [ "-" ], integer | char | string | "true" | "false" | "None" ;
```

```vs
match state {
    LoadState::idle => {}
    LoadState::ready(user) => { show(user) }
    LoadState::failed(error) | LoadState::cancelled(error) => { log_error(error) }
}

match key {
    'a'..='z' | 'A'..='Z' => { letters += 1 }
    _ => {}
}

match items {
    [] => "none"
    [one] => one.name
    [first, ..] => "{first.name} and more"
}

let (x, y) = point
let { name, price, .. } = item
```

| Irrefutable (always match) | Refutable (may fail) |
| --- | --- |
| `_`, a binding, `mut` binding | Literals and ranges |
| Tuples and records made only of irrefutable parts, of a type with one shape | Enum variants of a type with more than one |
| `{ field, .. }` on a record or event payload | List patterns, or-patterns |

- A bare single identifier is always a binding. A payload-free variant needs at least two segments (`LoadState::idle`); a variant with a payload is followed by `(…)` or `{…}`. Case never decides.
- Each branch of an or-pattern binds the same names with compatible types.
- Integer literals match only integers within range. Floats can't be matched with patterns; compare with `==`.
- Exhaustiveness splits `Bool` into `true`/`false`, enums (and `Option`, `Result`) into variants, integers and `Char` into ranges, and lists by length. `String` needs a `_` or binding arm.
- Wrong-typed patterns are `E2103`; an unknown field is `E2001`.

## `let`, shadowing and scope

```vs
let mut total: I64 = 0
for item in items {
    total += item.value
}
let total = "{total}"   // shadows the earlier `total`
```

- `let` is immutable; reassigning needs `let mut` (or `mut` in a pattern or parameter), otherwise `E2110`.
- A block may shadow names from outer scopes, including with a different type. A binding takes effect after its initializer, so `let x = x + 1` reads the outer `x`.
- Locals may shadow component members, with a warning. Members can't shadow a `state`, `input` or `computed`.

## `return`, errors and faults

- `return expr` must match the callable's return type; a bare `return` is for `Unit`.
- Expected failures are values: return `Result<T, E>` or `Option<T>`, and propagate with `?`.
- There is no `panic!` and no unchecked panic in the language.
- Runtime faults are separate from errors. When one happens, the current transaction rolls back, the faulty call stops, and the UI keeps its last good state:

| Fault | Code |
| --- | --- |
| Instruction budget, call depth or native call quota exceeded | `E7101` |
| Memory budget exceeded | `E7102` |
| Integer overflow, division by zero, shift out of range | `E7103` |
| Index out of bounds | `E7104` |
| Function can't run (compile error, unlinked native, missing input) | `E7105` |
| Native call without the capability it needs | `E6103` |
| Native function returned an error or panicked | `E7106` |

## Related diagnostics

| Code | Meaning |
| --- | --- |
| `E1403` | Unexpected tokens, e.g. a method call after an unparenthesized `match` |
| `E2004` | Generic arguments in an expression without a turbofish |
| `E2103` | Type mismatch |
| `E2110` | Assignment target isn't writable |
| `E2301` | Non-exhaustive `match` |
| `E2302` | Unreachable arm (warning) |
| `E2303` | Refutable pattern where one must always match |
| `E2401` | Closure parameter type can't be inferred |
| `E2501` | Side effect where it isn't allowed |
| `E2502` | Side effect in a view or computed |
| `E2801` | Bare record expression in a control-flow head |
| `E2802` | Chained comparison |
| `E2803` | `return`, `break` or `continue` out of place |
| `E3202` | `emit` of an unknown event or wrong arguments |
| `E4101` | `await` outside a task |
| `E4302` | Invalid task policy |
| `E4401` | `start` of something that isn't a task |
