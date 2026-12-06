# Reference

Precise, scannable descriptions of the Viso DSL, the built-in widgets and the tools. Use the [guide](/guide/what-is-viso) to learn a topic; come here to look up the exact rule, property or flag.

## The language

<LinkCards :items="[
  { icon: '🔤', title: 'Lexical structure', details: 'Comments, identifiers, keywords, newlines, and string, color and unit literals.', link: '/reference/dsl/lexical' },
  { icon: '📦', title: 'Declarations', details: 'Imports, attributes, records, enums, functions, actions, tasks, effects, resources, components and systems.', link: '/reference/dsl/declarations' },
  { icon: '🧱', title: 'Views', details: 'Nodes, property and two-way bindings, event handlers, slots, if, keyed for, match, style and theme.', link: '/reference/dsl/views' },
  { icon: '🧮', title: 'Statements and expressions', details: 'Blocks, operator precedence, calls, if and match, closures, patterns and error propagation.', link: '/reference/dsl/expressions' },
  { icon: '🏷️', title: 'Types', details: 'Built-in types, inference, numeric literals, conversions, generics, Option and Result.', link: '/reference/dsl/types' }
]" />

## Framework and tools

<LinkCards :items="[
  { icon: '🧩', title: 'Widgets', details: 'Every built-in widget with its properties, defaults, events and slots.', link: '/reference/widgets' },
  { icon: '📚', title: 'Standard library', details: 'Text, math, color, time, clipboard, appearance, input, events and navigation.', link: '/reference/stdlib' },
  { icon: '🎮', title: 'Game API', details: 'Every hook, world, query, physics, scene and kit call a game can make.', link: '/reference/game' },
  { icon: '⌨️', title: 'CLI', details: 'Every viso command and flag: new, run, check, test, build, package and more.', link: '/reference/cli' },
  { icon: '⚙️', title: 'Viso.toml', details: 'The project manifest: package and capabilities, build profiles, web and mobile targets, i18n, images and export.', link: '/reference/viso-toml' },
  { icon: '🩺', title: 'Diagnostics', details: 'How diagnostics read, viso explain, and every diagnostic code.', link: '/reference/diagnostics' },
  { icon: '🖥️', title: 'Platform support', details: 'Desktop, mobile, web and headless targets, their GPU backends and status.', link: '/reference/platform-support' }
]" />

## Notation

Grammar snippets on these pages use EBNF in `text` blocks:

| Notation | Meaning |
| --- | --- |
| `"if"` | The literal token |
| `a, b` | `a` followed by `b` |
| `a \| b` | `a` or `b` |
| `[ a ]` | Optional |
| `{ a }` | Zero or more |
| `NEWLINE` | A newline that ends an item, see [Newlines and semicolons](/reference/dsl/lexical#newlines-and-semicolons) |

Code samples in `vs` blocks are Viso DSL. Diagnostic codes such as `E2103` link the rules to what the compiler reports; `viso explain E2103` prints the full explanation.
