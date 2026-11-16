# Build a todo list

In this tutorial you build a small todo app in `.vs`: type a task, press Enter, tick it off when it is done, remove it, and find your list still there the next time you open the app. Along the way you meet the pieces almost every Viso app uses: records and lists in state, text input, keyed lists, components that talk through events, translations and persistence.

::: info What you need
The Viso CLI and a checkout of the framework (see [Before you start](/tutorials/#before-you-start)). About 30 minutes.
:::

## 0. Create the project

Create an app from the default template and run it:

```bash
viso new todos --framework path/to/viso
cd todos
viso run
```

A window opens with a click counter. You will replace `src/app.vs`, the app's view, step by step. Leave `src/main.rs` and `src/app.rs` as they are: they load the bundled font and mount `app.vs`. The template also has a UI test for the counter; delete it, since the counter is about to go away (you write a new test in step 6):

```bash
rm tests/ui/clicks.tape
```

Keep `viso run` open while you work. Every time you save a `.vs` file, the running app updates in place and keeps its state. If an edit does not compile, the app keeps the last good version and shows the error over the window.

## 1. A list in state

A todo is a `record`: a value with named fields. `done` has a default, so a `Todo` can be written without it. The component's `state` holds a `List<Todo>`, and the view shows one `Text` per item.

Replace `src/app.vs` with:

```vs [src/app.vs]
// A todo list: a list of records in a state, shown one row per item.

record Todo {
    id: I64
    title: String
    done: Bool = false
}

fn starter() -> List<Todo> {
    [
        Todo { id: 1, title: "Read the Viso guide" },
        Todo { id: 2, title: "Build a todo app" },
        Todo { id: 3, title: "Ship it", done: true },
    ]
}

export component App {
    state todos: List<Todo> = starter()

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            for todo in todos key todo.id {
                Text(todo.title)
            }
        }
    }
}
```

Three things to notice:

- `for todo in todos key todo.id { … }` repeats its body for each item. The `key` tells Viso which row is which, so when the list changes, rows are kept, moved or removed instead of rebuilt. Use a value that is unique and stable, like an id: never the position.
- `export component App` is the component `view!("app.vs")` mounts: a file's exported component.
- Sizes have units: `dp` for lengths, `sp` for font sizes.

## 2. Add items

Now the list starts empty and fills from a text field. `draft` holds what is being typed; `bind value <=> draft` keeps the field and the state in sync both ways. `can_add` is a `computed`: it re-evaluates only when `draft` changes, and the Add button reads it.

```vs [src/app.vs]
// A todo list: type a title, press Enter or Add, and it joins the list.

record Todo {
    id: I64
    title: String
    done: Bool = false
}

export component App {
    state todos: List<Todo> = []
    state draft = ""
    state next_id = 1

    computed can_add: Bool = draft.trim() != ""

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                Text(todo.title)
            }
        }
    }
}
```

The `action add()` does the work. It pushes a new `Todo`, bumps the id counter, clears the field, and puts the keyboard focus back into it: `node field: TextInput` names the node so the action can call `field.focus()`. Pressing Enter in the field fires `submitted`, which calls the same action.

::: tip Why `semantics.label`?
A placeholder disappears as soon as you type, so screen readers need a stable name for the field. Viso checks accessibility as it compiles; see [Accessibility](/guide/accessibility).
:::

## 3. Tick items off

Each row gets a `CheckBox`. Its `checked` shows the item's `done`, and `on changed({ value })` reports the new value: the handler destructures the event's `value` field.

```vs [src/app.vs]
// A todo list: add items, and tick them off when they are done.

record Todo {
    id: I64
    title: String
    done: Bool = false
}

export component App {
    state todos: List<Todo> = []
    state draft = ""
    state next_id = 1

    computed can_add: Bool = draft.trim() != ""

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    // Lists are values: build the new list and assign it.
    action set_done(id: I64, done: Bool) {
        let mut out: List<Todo> = []
        for todo in todos {
            if todo.id == id { out.push(Todo { done: done, ..todo }) } else { out.push(todo) }
        }
        todos = out
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                Row {
                    width: fill
                    gap: 10dp
                    align: Align::center
                    CheckBox {
                        checked: todo.done
                        semantics.label: todo.title
                        on changed({ value }) { set_done(todo.id, value) }
                    }
                    Text(todo.title) {
                        width: fill
                        color: if todo.done { theme.colors.muted } else { theme.colors.on_surface }
                    }
                }
            }
        }
    }
}
```

Lists in state are values. To change one item, `set_done` builds a new list and assigns it. `Todo { done: done, ..todo }` copies `todo` with one field replaced. Assigning `todos` updates exactly the rows whose item changed: the keys say which.

## 4. Components, events and removing

The row is getting big, so move it into its own component. `TodoRow` takes its item as an `input` and declares two `event`s. It owns no state: it reports what the user did with `emit`, and the list, which owns the data, decides what happens. This is the pattern for every reusable component.

`remove` uses `retain`, which keeps the items its closure accepts. A footer shows how many items are left and clears the finished ones.

The footer text has a number in it, and how you say "1 item" or "2 items" differs between languages, so it comes from the translation catalog with `tr`. Replace `i18n/en.toml` with:

```toml [i18n/en.toml]
[todos]
left = "{count, plural, =0 {All done} one {# item left} other {# items left}}"
remove = "Remove {title}"
```

Then replace `src/app.vs`:

```vs [src/app.vs]
// A todo list: add items, tick them off, remove them.

import viso::i18n::tr

record Todo {
    id: I64
    title: String
    done: Bool = false
}

fn left(todos: List<Todo>) -> I64 {
    let mut n = 0
    for todo in todos {
        if !todo.done { n += 1 }
    }
    n
}

// One row: a check box, the title and a remove button. The row owns no
// state; it reports what the user did and the list decides.
component TodoRow {
    input todo: Todo
    event toggled(id: I64, done: Bool)
    event removed(id: I64)

    view {
        Row {
            width: fill
            gap: 10dp
            align: Align::center
            CheckBox {
                checked: todo.done
                semantics.label: todo.title
                on changed({ value }) { emit toggled(todo.id, value) }
            }
            Text(todo.title) {
                width: fill
                color: if todo.done { theme.colors.muted } else { theme.colors.on_surface }
            }
            Button("Remove") {
                semantics.label: tr("todos.remove", title: todo.title)
                on click { emit removed(todo.id) }
            }
        }
    }
}

export component App {
    state todos: List<Todo> = []
    state draft = ""
    state next_id = 1

    computed can_add: Bool = draft.trim() != ""
    computed remaining: I64 = left(todos)

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    action set_done(id: I64, done: Bool) {
        let mut out: List<Todo> = []
        for todo in todos {
            if todo.id == id { out.push(Todo { done: done, ..todo }) } else { out.push(todo) }
        }
        todos = out
    }

    action remove(id: I64) {
        todos.retain(|todo| todo.id != id)
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                TodoRow {
                    todo: todo
                    on toggled({ id, done }) { set_done(id, done) }
                    on removed({ id }) { remove(id) }
                }
            }
            if !todos.is_empty() {
                Row {
                    width: fill
                    gap: 8dp
                    align: Align::center
                    Text(tr("todos.left", count: remaining)) { width: fill; color: theme.colors.muted }
                    Button("Clear done") {
                        enabled: remaining < todos.len()
                        on click { todos.retain(|todo| !todo.done) }
                    }
                }
            }
        }
    }
}
```

`tr` keys are checked when the app compiles: a misspelled key, or a missing `count` argument, is an error rather than a blank label. Translating the app is now a matter of adding `i18n/de.toml`, `i18n/zh.toml` and so on; see [Internationalization](/guide/i18n).

::: info Why not `"Remove " + todo.title`?
Word order differs between languages, so Viso warns when a label is built by joining strings with `+` or by mixing literal text with `{holes}`. Pass the values to a message instead: `tr("todos.remove", title: todo.title)`.
:::

## 5. Keep the list

Close the app and your todos are gone. To keep them, mark the states with `@persist("key")`. A persisted state is read back before the view mounts, so the first frame already shows the saved list, and every change is stored as it is committed. `draft` stays a plain state: a half-typed task does not need to survive.

Persistence is a capability the package must ask for. Add it to `Viso.toml`:

```toml [Viso.toml]
[package]
name = "todos"
language = "1.0"
capabilities = ["storage.persist"]

[i18n]
source = "en"
```

Then mark the two states. Only the top of `App` changes:

```vs
export component App {
    @persist("todos.items")
    state todos: List<Todo> = []
    @persist("todos.next_id")
    state next_id = 1
    state draft = ""
```

::: details The complete file

```vs [src/app.vs]
// A todo list that outlives the app: the list and the next id are
// stored as they change and read back at the next launch.

import viso::i18n::tr

record Todo {
    id: I64
    title: String
    done: Bool = false
}

fn left(todos: List<Todo>) -> I64 {
    let mut n = 0
    for todo in todos {
        if !todo.done { n += 1 }
    }
    n
}

// One row: a check box, the title and a remove button. The row owns no
// state; it reports what the user did and the list decides.
component TodoRow {
    input todo: Todo
    event toggled(id: I64, done: Bool)
    event removed(id: I64)

    view {
        Row {
            width: fill
            gap: 10dp
            align: Align::center
            CheckBox {
                checked: todo.done
                semantics.label: todo.title
                on changed({ value }) { emit toggled(todo.id, value) }
            }
            Text(todo.title) {
                width: fill
                color: if todo.done { theme.colors.muted } else { theme.colors.on_surface }
            }
            Button("Remove") {
                semantics.label: tr("todos.remove", title: todo.title)
                on click { emit removed(todo.id) }
            }
        }
    }
}

export component App {
    @persist("todos.items")
    state todos: List<Todo> = []
    @persist("todos.next_id")
    state next_id = 1
    state draft = ""

    computed can_add: Bool = draft.trim() != ""
    computed remaining: I64 = left(todos)

    action add() {
        if !can_add { return }
        todos.push(Todo { id: next_id, title: draft.trim() })
        next_id += 1
        draft = ""
        field.focus()
    }

    action set_done(id: I64, done: Bool) {
        let mut out: List<Todo> = []
        for todo in todos {
            if todo.id == id { out.push(Todo { done: done, ..todo }) } else { out.push(todo) }
        }
        todos = out
    }

    action remove(id: I64) {
        todos.retain(|todo| todo.id != id)
    }

    view {
        Column {
            width: fill
            padding: 24dp
            gap: 8dp
            Text("Todos") { font_size: 28sp; font_weight: FontWeight::bold }
            Row {
                width: fill
                gap: 8dp
                align: Align::center
                node field: TextInput {
                    width: fill
                    placeholder: "What needs doing?"
                    semantics.label: "New todo"
                    bind value <=> draft
                    on submitted { add() }
                }
                Button("Add") {
                    enabled: can_add
                    on click { add() }
                }
            }
            for todo in todos key todo.id {
                TodoRow {
                    todo: todo
                    on toggled({ id, done }) { set_done(id, done) }
                    on removed({ id }) { remove(id) }
                }
            }
            if !todos.is_empty() {
                Row {
                    width: fill
                    gap: 8dp
                    align: Align::center
                    Text(tr("todos.left", count: remaining)) { width: fill; color: theme.colors.muted }
                    Button("Clear done") {
                        enabled: remaining < todos.len()
                        on click { todos.retain(|todo| !todo.done) }
                    }
                }
            }
        }
    }
}
```

:::

Run the app, add a few items, quit, and run it again: the list is back. Values live in the app's data directory on desktop and mobile, and in `localStorage` on the web. Without the capability, `viso check` reports an error at each `@persist`. See [Persistence](/guide/persistence).

## 6. Test it

A UI test drives the app the way a user does and checks what it shows through its accessibility tree. Create `tests/ui/todos.tape`:

```text [tests/ui/todos.tape]
# Adding, ticking off and removing a todo.
click "New todo"
type "Buy milk"
key Enter
expect "Buy milk"
expect "1 item left"
click checkbox "Buy milk"
expect checkbox "Buy milk" checked
expect "All done"
click button "Remove Buy milk"
expect no "Buy milk"
```

Run it:

```bash
viso test ui
```

Each scenario runs headless in its own process, with software rendering, so it gives the same result on every machine and in CI. See [Testing](/guide/testing) for snapshots and more steps.

## What you used

| Concept | Where |
|---|---|
| `record`, field defaults, `{ ..todo }` updates | `Todo`, `set_done` |
| `state`, `computed`, `action` | `App` |
| `for … key` | the list of rows |
| `bind value <=> …`, `on submitted`, node references | the text field |
| `input`, `event`, `emit` | `TodoRow` |
| `tr` with arguments and plurals | the footer, the remove label |
| `@persist` and the `storage.persist` capability | step 5 |
| UI tapes | step 6 |

<VisoDemo id="larder" />

## Next

- Make the list adapt to a phone: [Layout](/guide/layout) and [Styling](/guide/styling).
- Load todos from a server with a `task` and a `resource`: [Async](/guide/async).
- See the same patterns at full size in the *Larder* demo's shopping list.

