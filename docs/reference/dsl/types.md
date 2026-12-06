# Types

Viso DSL is statically typed: every value, property, state and event payload has a type the compiler knows, with inference where it is unambiguous and no implicit `dynamic` fallback. This page lists the built-in types and the rules for inference, numeric literals, conversions, generics, traits, `Option` and `Result`.

## Built-in types

### Scalars

| Type | Values |
| --- | --- |
| `Bool` | `true`, `false` |
| `I8` `I16` `I32` `I64` | Signed integers of that width |
| `U8` `U16` `U32` `U64` | Unsigned integers of that width |
| `F32` `F64` | IEEE 754 floats |
| `Char` | One Unicode scalar value |
| `String` | UTF-8 text |
| `Bytes` | A byte string |
| `Unit` | The empty value `()`; what a callable without a return type returns |
| `Never` | The type of expressions that never finish; fits any type |
| `Color` | An sRGB color, written `#rrggbb` |

There is no `Int`, `UInt` or `Float`, and no integer whose width depends on the platform. Writing `Float` is `E2101`. Pick the width: `F64` is the default on the host, `F32` is what shaders and most UI properties use.

### Dimensional types

| Type | Literal | Meaning |
| --- | --- | --- |
| `Dp` | `16dp` | Logical length, the layout unit |
| `Px` | `1px` | Device pixels |
| `Sp` | `14sp` | Length that scales with the user's text size |
| `Em` | `1.5em` | Multiple of the node's font size |
| `Percent` | `50%` | Ratio; for lengths, relative to a basis the property declares |
| `MixedLength` | `100% - 16dp` | A sum of the five above, resolved at layout |
| `Duration` | `250ms`, `2s`, `5min` | Time |
| `Angle` | `90deg`, `0.5turn` | Angle |
| `Frequency` | `60hz` | Frequency |

Their arithmetic and resolution rules are in [Lexical structure](/reference/dsl/lexical#unit-literals).

### Built-in generic types

| Type | Meaning |
| --- | --- |
| `List<T>` | An ordered list with value semantics |
| `Option<T>` | `Some(v)` or `None` |
| `Result<T, E>` | `Ok(v)` or `Err(e)` |
| `Resource<T, E>` | A [resource](/reference/dsl/declarations#resources); its `.state` is a `ResourceState<T, E>` |
| `ResourceState<T, E>` | `idle`, `loading`, `ready(T)`, `error(E)`, `reloading(T)` |
| `Range<T>`, `RangeInclusive<T>` | `a..b`, `a..=b` |
| `(A, B, …)` | Tuples |
| `Fn(A, …) -> R`, `FnMut(A, …) -> R` | Function types |
| `NodeRef<T>` | A [named node](/reference/dsl/views#named-nodes), in actions and handlers |
| `StyleRef<T>` | A style for `T`, as listed in `styles: […]` |
| `Animation` | A running animation started with `animate` or `play` |

::: warning Planned
`Map<K, V>`, `Set<T>`, `Handle<T>`, `WeakHandle<T>` and the function types `ActionFn` / `TaskFn` parse but are not usable types yet. An array `[T; n]` or a slice `[T]` is an error (`E2103`): a list of values is `List<T>`, which the fix writes for you.
:::

### Prelude types

Every module also sees, without an import, the types the standard widgets use: layout enums and records (`Sizing`, `Track`, `Axis`, `Align`, `Justify`, `Alignment2D`, `EdgeInsets`, `Border`, `Shadow`, `Fill`, `Offset`, …), text types (`FontWeight`, `FontFamily`, `TextAlign`, …), asset handles (`ImageAsset`, `SvgAsset`, `VideoAsset`, `ModelAsset`, `SoundAsset`, `LookAsset`), which only `asset("…")` makes, widget enums such as `ImageFit`, `CameraFacing` and `QrEcc`, event payloads (`ClickEvent`, `PointerEvent`, `KeyEvent`, `TextChanged`, …), animation types (`Transition`, `Easing`, `Animate`, …), the environment (`ColorScheme`, `SizeClass`, `LayoutDirection`, `Locale`, …) and the theme records (`Theme`, `ColorPalette`, …). Native libraries add their own types through `import`, e.g. `import viso::time::Stopwatch`. See [Widgets](/reference/widgets).

## Type syntax

```text
type          = function_type | tuple_type | "Self" | type_path | "dyn", trait_bounds ;
type_path     = identifier, [ generic_args ], { "::", label, [ generic_args ] } ;
generic_args  = "<", generic_arg, { ",", generic_arg }, [ "," ], ">" ;
generic_arg   = type | "const", const_expression ;
function_type = ( "Fn" | "FnMut" ), "(", [ type, { ",", type } ], ")", "->", type ;
tuple_type    = "(", type, ",", [ type, { ",", type }, [ "," ] ], ")" ;
```

```vs
state items: List<Item> = []
state pick: Option<EntityId> = None
state step: Fn(I64) -> I64 = |x| x + 1
resource profile: Resource<Profile, String> { load = fetch(1); key = 1 }
```

Angle brackets belong to type positions only. In an expression, explicit generic arguments use a turbofish: `decode::<User>(bytes)`, `Pair::<A, B> { … }`.

## Where types are inferred

| Inferred | Must be written |
| --- | --- |
| `let` bindings | `input` |
| Private `state` and `computed` | Event parameters |
| Closure parameters, when the expected function type is known | Record fields |
| Generic arguments of a call | Parameters and return types of `fn`, `action`, `task` |
| Untyped numeric literals | Trait members and native declarations |
| The common type of `if` / `match` branches | The outer type of a `resource` |
| | System inputs and state, shader interfaces |

If a value's type can't be inferred, it is an error; nothing becomes `dynamic`. Write the type for empty lists and `None`: `state laps: List<String> = []`.

## Numeric literals

An unsuffixed literal has no runtime type of its own; it takes the type its context expects:

```vs
let a: I32 = 1     // an I32
let b: F32 = 1.0   // an F32
let c = 1          // I64, the host default
let d = 1.0        // F64, the host default
let e = 7u8        // suffix: U8
```

- Without context, integers are `I64` and floats `F64` (`I32` and `F32` inside shaders).
- The literal must fit its type: `let x: U8 = 300` is an error, not a truncation.
- A float literal may be typed straight to `F32` when it rounds to it; this is not an `F64` → `F32` conversion.

## Conversions

### Implicit widening

Only these widen automatically:

```text
I8 -> I16 -> I32 -> I64
U8 -> U16 -> U32 -> U64
F32 -> F64
Dp | Px | Sp | Em | Percent -> MixedLength
```

### Everything else is explicit

Never implicit (`E2102`): signed ↔ unsigned, integer ↔ float, `F64` → `F32`, wide → narrow integers, between different dimensional types (including `MixedLength` to a concrete unit), `Color` ↔ vectors, `Bool` ↔ integers, `String` ↔ numbers.

```vs
let ratio = count as F64 / total as F64
let servings = prefs.servings as F64
let who = selected as I64 + 1
```

`as` is the explicit conversion; it binds tighter than `*` and `+`. A `MixedLength` never converts to a concrete unit outside layout (`E2106`).

### Property value promotions

On the right side of a property binding or a record field (not in `let` or function arguments), the schema type also allows: `T` → `Option<T>`, a length → `Sizing` or `EdgeInsets`, `Color` → `Fill`, and `T` → `List<T>`. At most one widening and one promotion happen per binding. See [Widgets](/reference/widgets#value-promotions).

## Nominal and structural types

- Records, enums, components, systems and native types are **nominal**: two records with the same fields are still different types.
- Tuples and function types are **structural**.
- There is no inheritance and no record width subtyping: a record with extra fields is not a subtype.
- `Never` fits any type.
- A concrete type converts to a `dyn Trait` it implements where that is the expected type.
- Generic types are invariant: a `List<Dp>` is not a `List<MixedLength>`.
- There is no null; absence is `Option<T>`.

## Generics

::: warning Preview
User-defined generics work, but are an advanced feature whose syntax may still change in a 1.x release.
:::

```text
generic_params = "<", generic_param, { ",", generic_param }, [ "," ], ">" ;
generic_param  = identifier, [ ":", trait_bounds ], [ "=", type ]
               | "const", identifier, ":", type, [ "=", const_expression ] ;
trait_bounds   = type_path, { "+", type_path } ;
where_clause   = "where", type, ":", trait_bounds, { ",", type, ":", trait_bounds } ;
```

```vs
fn total<T: Shape>(xs: List<T>) -> I64 {
    let mut t = 0
    for x in xs { t += x.twice() }
    return t
}

fn area_of<T>(x: T) -> I64 where T: Shape { return x.area() }

action go() {
    let a = total([Sq { s: 3 }, Sq { s: 1 }])        // T inferred as Sq
    let b = total::<Rect>([{ w: 2, h: 5 }])    // T given explicitly
}
```

- A generic function is checked once with opaque parameters, then specialized per set of arguments.
- Arguments come from a turbofish, the expected type or the call's arguments; if none decide, it is `E2103`.
- Const generic arguments are marked with `const`: `Matrix<F32, const 4, const 4>`. Const parameters may be integers, `Bool`, `Char` or enums.
- Instantiation is bounded: nesting deeper than 32, more than 4096 instances, or argument types larger than 256 nodes is `E2203`.
- There is no variance annotation and no specialization. An unmet bound is `E2201`; overlapping or ambiguous impls are `E2202`.

## Traits and bounds

A trait can declare functions, actions, tasks, associated types, associated constants and super traits, with optional default bodies. See [Trait](/reference/dsl/declarations#trait) and [Impl](/reference/dsl/declarations#impl).

Method lookup tries the type's inherent members, then members of traits it implements; if more than one candidate remains, it is an ambiguity error, never "last import wins". A `dyn Trait` value dispatches through a method table; a trait whose methods have their own type parameters or mention `Self` outside the receiver can't be used as `dyn` (`E2201`).

### `StableKey`

`StableKey` types can be [list keys](/reference/dsl/views#keyed-lists) and `resource` keys: their equality and hash are stable across processes and hot reloads.

| `StableKey` | Not `StableKey` |
| --- | --- |
| `Bool`, every integer type, `Char`, `String` | `F32`, `F64` |
| Enums without payloads | `List<T>`, `Resource<T, E>`, `NodeRef<T>` |
| Tuples and records whose fields are all `StableKey`, with `@derive(Eq, Hash, StableKey)` on records | Anything holding a process-local ID |

```vs
@derive(Eq, Hash, StableKey)
record TodoId {
    value: U64
}
```

Floats can't be keys because of NaN, signed zero and rounding; quantize them to an integer ID instead. A non-key type in key position is `E2701`.

## `Option` and `Result`

```vs
import viso::time

record Person { name: String }
record Card { best: Option<Person> }

task fetch(id: I64) -> Result<String, String> {
    await time::sleep(700ms)
    if id < 0 { return Err("no such person") }
    Ok("Ada")
}

fn best_name(card: Card) -> String {
    card.best?.name ?? "nobody"
}
```

| Form | Meaning |
| --- | --- |
| `Some(v)`, `None`, `Ok(v)`, `Err(e)` | Constructors; `Option::Some(v)` and `Result::Ok(v)` are the same |
| `match o { Some(v) => …, None => … }` | Handle each case; exhaustiveness is checked |
| `o ?? fallback` | The value inside `o`, or `fallback` |
| `o?.field`, `o?.method()` | Reach inside an `Option`, giving an `Option` |
| `expr?` | Return `None` / `Err(e)` early from the enclosing callable |

Use `Result` for failures a caller should handle, such as a network error from a native task; runtime faults are a separate mechanism (see [faults](/reference/dsl/expressions#return-errors-and-faults)).

## `List` and `String` methods

| `List<T>` method | Type | Meaning |
| --- | --- | --- |
| `len()` | `I64` | Number of elements |
| `is_empty()` | `Bool` | `len() == 0` |
| `get(i)` | `Option<T>` | `None` when out of range |
| `first()`, `last()` | `Option<T>` | `None` when empty |
| `contains(x)` | `Bool` | `T` must be comparable |
| `enumerate()` | `List<(I64, T)>` | Each element with its index from `0` |
| `push(x)` | `()` | Append |
| `insert(i, x)` | `()` | Insert at `i`; out of range is a fault |
| `remove(i)` | `T` | Remove and return element `i`; out of range is a fault |
| `pop()` | `Option<T>` | Remove and return the last one |
| `clear()` | `()` | Remove everything |
| `retain(keep)` | `()` | Keep the elements for which `keep: Fn(T) -> Bool` is true |

- The editing methods (`push`, `insert`, `remove`, `pop`, `clear`, `retain`) need a writable receiver: a `state`, a `let mut` local, or a field or element of one (`E2110`), in a body that may write (`E2501` / `E2502`). Editing a state list invalidates it like an assignment.
- Lists have value semantics: an edit never changes a copy you read earlier. Storage is shared until written.

| `String` method | Type | Meaning |
| --- | --- | --- |
| `len()` | `I64` | Number of Unicode scalar values |
| `is_empty()` | `Bool` | `len() == 0` |
| `contains(s)`, `starts_with(s)`, `ends_with(s)` | `Bool` | Substring tests |
| `trim()` | `String` | Without leading and trailing whitespace |
| `to_lowercase()`, `to_uppercase()` | `String` | Unicode case mapping, independent of locale |

An unknown method is `E2001` with the nearest name; wrong arguments are `E2103`.

## Related diagnostics

| Code | Meaning |
| --- | --- |
| `E2101` | `Float` is not a type |
| `E2102` | Implicit numeric conversion not allowed |
| `E2103` | Type mismatch |
| `E2106` | `MixedLength` narrowed to a unit before layout |
| `E2107` | Illegal dimensional operation |
| `E2201` | Trait bound not satisfied |
| `E2202` | Overlapping or ambiguous impl |
| `E2203` | Unbounded generic instantiation |
| `E2401` | Closure parameter type can't be inferred |
| `E2701` | Type can't be a `StableKey` |
