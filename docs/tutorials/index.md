# Tutorials

Each tutorial builds one small, complete program from an empty project, one step at a time. Every step ends with a file you can paste in and run, so you can stop anywhere and still have something that works.

<LinkCards :items="[
  { icon: '✅', title: 'A todo list', details: 'State, lists, text input, events between components, and persistence: the everyday app toolkit.', link: '/tutorials/todo' },
  { icon: '🎮', title: 'A 2D game', details: 'A side-on platformer: tiles, a sprite sheet, input, collisions, a HUD, a best score and tests.', link: '/tutorials/game-2d' },
  { icon: '🏝️', title: 'A 3D game', details: 'A third-person game on an island: terrain, a follow camera, lights and shadows, night falling, rigid bodies and tests.', link: '/tutorials/game-3d' },
  { icon: '🌊', title: 'A custom shader', details: 'Paint a box with your own fragment shader: parameters, time, helper functions and textures.', link: '/tutorials/custom-shader' },
  { icon: '📍', title: 'Platform plugins', details: 'Location, the share sheet and the OS credential store from viso-ext, wrapped in a native library the views call.', link: '/tutorials/plugins' },
]" />

## What you will build

| Tutorial | You build | You learn |
|---|---|---|
| [Todo list](/tutorials/todo) | A todo app you can add to, tick off and clear, which remembers its items | `record`, `List`, `state` and `computed`, `action`, `for … key`, `TextInput`, `CheckBox`, component `input` and `event`, `tr`, `@persist`, UI tapes |
| [2D game](/tutorials/game-2d) | *Star Hop*: catch as many mints as you can in 45 seconds | `system`, `Startup` / `FixedUpdate` / `CollisionListener`, scenes and tilemaps, sprites, the orthographic camera, `@query`, `GameViewport`, `@persist` in a game, `InputMap`, game and UI tapes |
| [3D game](/tutorials/game-3d) | *Ember Isle*: gather eight embers about an island before night falls, chased by Mossbacks | terrain and scatter, water, sky and fog, prefabs, `InputMap`, the follow camera, sensors and tags, point and spot lights with shadows, `chase`, phases and cards, grading, rigid bodies, sounds and rumble, game and UI tapes |
| [Custom shader](/tutorials/custom-shader) | Animated ripples driven by sliders, and an image under a lens | `shader`, `instance` parameters, built-ins like `uv` and `time`, shader functions, `texture` and `sampler`, `ShaderView` |
| [Platform plugins](/tutorials/plugins) | *Trip notes*: where you are, shared through the system, and a note the OS keeps | plugins as Cargo dependencies, `[package.permissions]`, `native!` tasks and actions, `NativeData`, `natives.json`, `start … as`, `resource` |

The tutorials are independent; take them in any order. If you have never written `.vs`, start with the todo list.

## Before you start

- **Rust** (stable) and the **Viso CLI**:

  ```bash
  cargo install viso-cli
  ```

  See [Installation](/guide/installation) for platform requirements.

- Each tutorial creates its project with `viso new`, which depends on the published `viso` crate. Add `--framework path/to/viso` if you would rather work against a checkout.

- An editor with `.vs` support helps a lot: diagnostics appear as you type. See [Editor setup](/guide/editor-setup).

::: tip Check as you go
`viso check` type-checks every `.vs` file, its assets and its translations without building anything, in a fraction of a second. Run it after each step, or keep `viso run` open: it hot-reloads every edit you save and shows errors over the window.
:::

## After the tutorials

- The [guide](/guide/what-is-viso) explains each concept in depth.
- The [demos](/demos/) are larger apps and games built the same way; their source is in the repository's `examples/` directory.
- The [DSL reference](/reference/index) and the [widget reference](/reference/widgets) list every keyword, property and event.
