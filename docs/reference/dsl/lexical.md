# Lexical structure

This page defines how a `.vs` file is split into tokens: comments, identifiers, keywords, operators, where an item ends, and every kind of literal, including units like `16dp` and `250ms`. Grammar snippets use EBNF: `{ x }` repeats, `[ x ]` is optional, `|` separates alternatives.

## Source files

| Rule | Detail |
| --- | --- |
| Extension | `.vs` |
| Encoding | UTF-8. A leading BOM is accepted; `viso fmt` removes it |
| Line endings | LF or CRLF; the formatter writes LF |
| Indentation | Tabs count as whitespace; the formatter converts them to 4 spaces |
| Forbidden | NUL characters outside strings and comments |
| Header | None. The language version comes from `Viso.toml`, the module path from the file's path under `src/` |

Positions in diagnostics are available as Unicode scalar, UTF-8 byte and UTF-16 offsets, so editors and the language server agree on columns.

## Whitespace and comments

Whitespace is exactly space, tab, line feed and carriage return. Any other Unicode space outside a string or comment is reported as an invisible character (`E1209`).

```vs
// line comment, to the end of the line

/* block comment;
   /* they nest */ */

/// doc comment for the declaration that follows

//! doc comment for the module
```

| Form | Meaning |
| --- | --- |
| `// …` | Line comment |
| `/* … */` | Block comment, nestable. An unclosed one is `E1202` |
| `/// …` | Documentation of the next declaration, kept as metadata for tools |
| `//! …` | Documentation of the module |

## Identifiers

```text
identifier       = normal_identifier | raw_identifier ;
normal_identifier = xid_start, { xid_continue } ;
raw_identifier   = "r#", xid_start, { xid_continue } ;
xid_start        = "_" | Unicode_XID_Start ;
xid_continue     = "_" | Unicode_XID_Continue ;
```

- Identifiers are Unicode (XID) and compared after NFC normalization. Two declarations that differ only before normalization are `E1101`.
- Mixed-script identifiers that look like other words (a Cyrillic `а` in `pаy`) warn with `E1102`. Ordinary mixes such as `café`, `名前かな` or `ユーザーID` are fine.
- A raw identifier `r#type` lets you name something with a strict keyword's spelling. You rarely need it: see [labels](#labels-and-binding-names).

| Kind of name | Convention | Example |
| --- | --- | --- |
| Modules, values, properties, states, functions | `snake_case` | `user_name`, `load_profile` |
| Types, components, systems, traits | `UpperCamelCase` | `TodoRow`, `LoadState` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_ITEMS` |

## Keywords

Keywords are case-sensitive and come in two tiers. Libraries cannot add keywords.

### Strict keywords

Always keywords; never usable as a binding or declaration name (`E1301`).

```text
import export as
component system record enum trait impl type
implements where for
fn action task const native shader
let mut return break continue
if else match while loop in
true false None self Self dyn await
```

### Reserved words

Also strict, but no syntax uses them. They exist so the compiler can give a precise error (`child` gives `E3001`, for instance).

```text
child store merge extend inherit class
macro unsafe extern static yield try
```

### Contextual keywords

These lex as ordinary identifiers and only act as keywords in fixed positions. Everywhere else, including every binding position, they are plain names: `let move = 1`, `state: s` (a property named `state`) and `emit(x)` (a call) are all fine.

```text
input state computed event slot effect resource view
style theme requires capability
on capture bubble emit transaction start move
when run cleanup success error cancelled
node bind using preserve key
load policy scope
vertex fragment compute uniform instance varying texture sampler
```

| Where | Recognized as a keyword |
| --- | --- |
| Start of a statement or expression | `emit name`, `start name`, `transaction {`, `move \|` |
| Start of a top-level declaration | `style Name`, `theme Name` |
| Start of a component or system member | `input` / `state` / `computed` / `event` / `effect` / `resource` followed by a name; `view {` |
| Start of a node member | `node name :`, `on name`, `on capture` / `on bubble`, `bind name`, `slot` |
| View control flow | `preserve "…"` after an `if` head; `key` in a view `for` |
| Resource body | `load =`, `key =`, `policy =`, `scope =` |
| `start` body | `policy =`, `success (`, `error (`, `cancelled {` |
| Effect | `when (`, `run`, `cleanup {` |
| End of a callable signature | `requires {` |
| Two-way binding / style | `using` after `bind`; `when` at the start of a style item |
| Shader member | `uniform` / `instance` / `varying` / `texture` / `sampler` followed by a name; `vertex (`, `fragment (`, `compute (` |

`capability` is reserved for schemas and has no syntax of its own yet.

### Labels and binding names

- **Label positions** accept any identifier or keyword, without `r#`: a member after `.` or `?.`, a path segment after `::`, record field names and field labels, named-argument labels, attribute argument labels, property paths, enum variant names. So `token.type`, `Token::match` and `record Rule { type: String }` are valid.
- **Binding positions** (`let`, parameters, pattern bindings, closure parameters, import aliases, every declaration name) accept contextual keywords but not strict ones (`E1301`).
- A record field shorthand (`User { id }`) is also a binding reference, so it follows binding rules.

### Not keywords

- `theme` and `env` are ordinary names bound to injected context: `theme` is readable in views, styles and themes; `env` only in views. Elsewhere they are unresolved (`E2001`).
- `viso` is the standard library's root module.
- `Bool`, `I64`, `F32`, `String` and the other built-in types are prelude names, not keywords.
- Suffixes such as `i32`, `f32`, `dp`, `ms` are part of a numeric literal when they touch the digits.

## Punctuation and operators

```text
Delimiters:  ( ) { } [ ] , ; : :: @
Operators:   = += -= *= /= %= &= |= ^= <<= >>=
             + - * / %   ! ~   & | ^ << >>
             == != < <= > >=   && || ??
             . ?. ?   .. ..=   -> =>   <=>
```

| Token | Used for |
| --- | --- |
| `:` | Type annotations, named node types, record fields, named arguments, and property bindings in views and styles |
| `=` | Assignment in behavior, initializers, and configuration items (`load = …`, `policy = …`) |
| `::` | Paths only |
| `=>` | `match` arms only; never event handlers |
| `<=>` | Two-way binding only |

There is no `:=`, `+:`, `<:`, `>:` or `^:`.

## Newlines and semicolons

An *item* is a declaration, member, property binding, event handler, statement or view item. A newline ends an item once it is complete; `;` separates items written on one line.

```vs
state count = 0
let mut i = 0; let mut j = 1
count += 1
Text(label) { font_size: 13sp; color: theme.colors.muted }
```

- An incomplete item continues on the next line: after `let x =` or `if ready`, the newline is just whitespace.
- Two items on one line need `;` between them (`E1404` otherwise), except after an item that ends with `}`: `Row { Button("A") Button("B") }`.
- Newlines inside `( )` and `[ ]` are whitespace. In a record expression `{ }`, a newline separates fields like `,` does.
- A line that **starts** with one of these tokens continues the previous one: `.` `?.` `?` `::` `,` `:` `=` and every compound assignment, `->` `=>` `as` `else`, and the binary operators that cannot be prefixes (`* / % << >> & | ^ == != < <= > >= && || ?? .. ..=`).
- A line that starts with `+`, `-`, `(`, `[` or `{` begins a new item. So the opening bracket of a call, an index, a record or a node body must stay on the same line as what precedes it.
- `return` or `break` followed by a newline has no value.
- `match` arms are separated by newlines or `,`.
- A `;` at the end of a line or before `}` is redundant; `viso fmt` removes it.

```vs
let total = base
    + tax          // starts with `+`: a NEW item, not a continuation
let total = base +
    tax            // continues: the first line was incomplete
let query = text
    .trim()          // starts with `.`: continues
    .to_lowercase()
```

::: warning
The first `total` above is two items: `let total = base` and a stray `+ tax`. Put a binary `+` or `-` at the end of the line when you break an expression.
:::

## Integer literals

```text
integer_literal = decimal | "0x" hex | "0o" octal | "0b" binary , [ integer_suffix ] ;
integer_suffix  = "i8" | "i16" | "i32" | "i64" | "u8" | "u16" | "u32" | "u64" ;
```

```vs
42
1_000_000
0xFFu8
0o755
0b1010_0101
7i32
```

- `_` may only sit between two digits: not first after the prefix, not last, not doubled (`E1206`).
- An unsuffixed integer takes its type from context; with no context it is `I64` (`I32` in shaders).
- A constant that does not fit its target type is an error; nothing is truncated.
- A sign is always a unary operator, never part of the literal.

## Float literals

```text
float_literal = digits, ".", digits, [ exponent ], [ float_suffix ]
              | digits, exponent, [ float_suffix ] ;
exponent      = ( "e" | "E" ), [ "+" | "-" ], digits ;
float_suffix  = "f32" | "f64" ;
```

```vs
let host_default = 1.25      // F64
let shader_value: F32 = 1.25 // typed straight to F32
let explicit = 1.25f32
let big = 6.02e23
```

- A float needs digits on both sides of the dot: write `0.5` and `1.0`, never `.5` or `1.`. That is why `1..2` always lexes as a range.
- Hex floats don't exist. `NaN` and infinity come from library constants, not literals.
- An unsuffixed float takes its type from context; with no context it is `F64` (`F32` in shaders).
- There is no `Float` type: writing it anywhere a type goes is `E2101`. Use `F32` or `F64`.
- A suffix must touch the digits, with no space before it.

## String and character literals

```vs
"hello"
"line 1\nline 2"
"unicode: \u{1F680}"
"Count: {count}"
r"no escapes here"
r#"contains "quotes""#
'a'
'\n'
'🚀'
```

| Escape | Meaning |
| --- | --- |
| `\\` `\"` `\'` | Backslash, double quote, single quote |
| `\n` `\r` `\t` `\0` | Newline, carriage return, tab, NUL |
| `\xNN` | Exactly two hex digits, U+0000 to U+007F only |
| `\u{H…}` | 1 to 6 hex digits, at most U+10FFFF, no surrogates |

- Ordinary strings and character literals cannot span lines; write `\n`. An unclosed string is `E1201`; a bad escape is `E1205`.
- Raw strings `r"…"`, `r#"…"#`, `r##"…"##` take no escapes. Up to 255 `#` (`E1210` beyond); the closing delimiter repeats the same count.
- A `Char` holds exactly one Unicode scalar value after escapes (`E1208`).

### String interpolation

Inside an ordinary string, `{ expression }` is a hole: the expression is evaluated and its text spliced in. A doubled brace writes a literal brace.

```vs
"{user.name} has {items.len()} items"
"{n / 10}.{n % 10}s"
"{if done { "done" } else { "open" }}"
"literal braces: {{ and }}"
```

- A hole holds one complete expression (calls, `if`, `match`, nested strings). It cannot be empty and cannot contain a newline.
- The value must be displayable (`E2108` otherwise). `Bool`, every integer and float type, `Char`, `String`, `Dp` / `Px` / `Sp` / `Em` / `Percent`, `Duration`, `Angle` and `Frequency` are. Records, enums, `Option`, `List`, `Color` and `MixedLength` are not: map them to text yourself, for example with a `match`.
- There are no format specifiers and no locale. Localized numbers, dates and word order belong in `tr(...)`.
- A string with holes is an expression of type `String`, not a literal, so it cannot go where a literal is required: import paths, attribute arguments, `asset(...)`, `preserve`.
- Raw strings and character literals never interpolate.

::: tip
On text people read (`Text`, `Button`, `semantics.label`, …), a string with literal words around a hole warns with `E3705`, because word order differs between languages. Use `tr("key", name: value)` instead. A lone `"{n}"` is fine.
:::

## Color literals

```text
#RGB   #RGBA   #RRGGBB   #RRGGBBAA
```

```vs
const BRAND: Color = #2ecc71
const OVERLAY: Color = #00000080
```

- Channels are in RGBA order; a missing alpha is `FF`.
- The value is an sRGB-encoded `Color`. Convert explicitly when you need linear values.
- Any non-hex digit is an error (`E1207`).

## Unit literals

A number immediately followed by a unit suffix is a typed quantity. The suffix set is closed: libraries cannot add units, and an unknown suffix is `E1204`.

| Quantity | Suffix | Type | Notes |
| --- | --- | --- | --- |
| Logical length | `dp` | `Dp` | The layout unit |
| Device pixels | `px` | `Px` | `1px` = `1 / scale_factor` dp |
| Font-scaled length | `sp` | `Sp` | Follows the user's text size setting; Viso's `rem` |
| Font-relative length | `em` | `Em` | The node's resolved font size |
| Percentage | `%` | `Percent` | A ratio: `50%` is `0.5` |
| Time | `ns` `us` `ms` `s` `min` | `Duration` | |
| Angle | `deg` `rad` `turn` | `Angle` | |
| Frequency | `hz` `khz` | `Frequency` | |

`Dp`, `Px`, `Sp`, `Em` and `Percent` form the **length family**. Mixing them gives a `MixedLength`, which has no suffix of its own.

```vs
14sp
16dp
1px
1.5em
50%
250ms
5min
90deg
60hz
```

```text
unit_literal = digits, [ ".", digits ], unit_suffix
             | digits, [ ".", digits ], "%" ;
```

- No exponent: `1e2dp` is `E1203`. Since `e` only starts an exponent when a digit follows, `1em` and `1.5em` are always lengths and `1e5` is always a float.
- `%` is a percent suffix only when it touches the number and is followed by whitespace, a delimiter, an operator or the end of the file. `50%3` and `50 % 3` are both modulo; `100%-8dp` and `100% - 8dp` are both a percentage minus a length.

::: info
Inside Rust's `ui!` and `component!` macros, Rust's own lexer rejects `1em`. Write `em` lengths in `.vs` files.
:::

### Arithmetic on units

For any dimensional type `T` (a length, `Duration`, `Angle`, `Frequency`):

| Expression | Result |
| --- | --- |
| `T + T`, `T - T`, `-T` | `T` |
| `T * n`, `n * T`, `T / n` (`n` is `F32` or an untyped number) | `T` |
| `T / T` | `F64` |
| `T == T`, `T < T`, … | `Bool` |
| `T * T`, `T % T` | Not allowed |

Across the length family:

| Expression | Result |
| --- | --- |
| Two different lengths added or subtracted, e.g. `100% - 16dp` | `MixedLength` |
| `MixedLength` ± a length or another `MixedLength`; scaled by a number; negated | `MixedLength` |
| Comparing a `MixedLength`, or multiplying two | Not allowed (`E2107`) |
| A length with a non-length quantity, e.g. `1s + 1dp` | Not allowed (`E2103`) |
| `Percent` plus a bare number, e.g. `50% + 0.5` | Not allowed (`E2107`) |

```vs
let total: Duration = 1s + 250ms
let half_turn: Angle = 180deg
let inset: Dp = 16dp * 2
let content_width = 100% - 2 * inset   // MixedLength
```

```vs
let x: Dp = 10dp + 5px      // E2106: a MixedLength cannot become Dp before layout
let y = 1s + 2dp            // E2103: different quantities
let z = (100% - 8dp) < 200dp // E2107: a MixedLength cannot be compared before layout
```

A `MixedLength` is like CSS `calc()` restricted to `+`, `-` and scaling: it is resolved during layout, never converted at runtime. It has no `min` / `max` / `clamp`; use `min_width`, `max_width` and friends.

### How lengths resolve

Every length resolves to `Dp`:

| Unit | Resolves to | Based on |
| --- | --- | --- |
| `1dp` | `1` | — |
| `1px` | `1 / scale_factor` | The window's scale factor |
| `c sp` | The platform's text-scale curve at `c` (`c × env.text_scale` where it is linear) | The user's font size setting |
| `1em` | The node's resolved font size | Its `font_size`, else its parent's; the root uses `theme.typography.base_size` (default `14sp`) |
| `1%` | `0.01 ×` the property's basis | Declared per property (below) |

| Property | `%` is relative to |
| --- | --- |
| `width`, `min_width`, `max_width`, horizontal padding / margin | The parent's available content width |
| `height`, `min_height`, `max_height`, vertical padding / margin | The parent's available content height |
| A container's `gap` | The container's own content size on that axis |
| `corner_radius` | The node's shorter side |
| `font_size` | The parent's resolved font size |
| `line_height` | The node's resolved font size |

A length property without a percent basis rejects `%` (`E3104`). `100%` is not "fill the remaining space": use `width: fill` for that. See [Layout](/guide/layout).

### CSS units you won't find

| CSS | Use instead |
| --- | --- |
| `rem` | `sp`, or `theme.typography.base_size` |
| `vw` `vh` `vmin` `vmax` | `%` of the parent, `env.window.logical_size` |
| `fr` | Grid tracks (`Track::fr(1.0)`), see [Widgets](/reference/widgets#grid) |
| `ex` `ch` `lh` `cap`, `cm` `mm` `in` `pt` `pc` | Not supported |

## Bool, Option and Result

```vs
true
false
None
Some(42)
Ok(profile)
Err("not found")
Option::Some(theme.colors.accent)
Option::None
```

- `true`, `false` and `None` are keywords.
- `Some`, `Ok` and `Err` are ordinary variant constructors that every module can name; `Option::Some(x)`, `Result::Ok(x)` and `Result::Err(e)` are the same thing spelled in full.
- `None` takes its type from context; with no context it is a type inference error.
- There is no `null`, `undefined` or `nil`.

## Related diagnostics

| Code | Meaning |
| --- | --- |
| `E1101` | Two names equal after NFC normalization |
| `E1102` | Confusable mixed-script identifier (warning) |
| `E1201` | Unterminated string |
| `E1202` | Unterminated block comment |
| `E1203` | Malformed number (bad prefix digits, exponent on a unit, …) |
| `E1204` | Unknown unit suffix |
| `E1205` | Invalid escape sequence |
| `E1206` | Misplaced `_` in a number |
| `E1207` | Invalid color literal |
| `E1208` | Character literal is not exactly one character |
| `E1209` | Invalid or invisible source character |
| `E1210` | Too many `#` on a raw string |
| `E1301` | Strict keyword used as a name |
| `E1404` | Missing token, e.g. `;` between two items on one line |

Run `viso explain <code>` for the full story, or see [Diagnostics](/reference/diagnostics).
