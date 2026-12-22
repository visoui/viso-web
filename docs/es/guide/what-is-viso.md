# ¿Qué es Viso? {#what-is-viso}

Viso es un framework nativo de Rust, centrado en la GPU, para crear aplicaciones que se ejecutan en escritorios, teléfonos, navegadores y placas embebidas con una sola base de código. Esta página explica qué significa, a quién se dirige Viso y cómo es escribir una aplicación Viso.

## En un párrafo {#in-one-paragraph}

Describes tu UI de forma declarativa en el **lenguaje Viso** (archivos `.vs` o pequeños bloques `ui!` / `component!` integrados en Rust) y escribes el resto de la aplicación en Rust normal. Durante el desarrollo, `viso run` mantiene la aplicación en ejecución y aplica **recarga en caliente** a cada cambio en `.vs`, conservando el estado. Para producción, las mismas fuentes se compilan previamente a Rust puro: sin intérprete, sin análisis de fuentes al arrancar, sin herramientas de desarrollo residuales. Internamente, un árbol de UI retenido, invalidación precisa y un renderizador GPU por lotes mantienen bajo el coste de cada fotograma.

## Una muestra de Viso {#a-taste-of-viso}

Esta es la aplicación que crea `viso new`: una vista en `.vs` y tres líneas de Rust para montarla.

::: code-group

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: fill
            height: fill
            align: center
            justify: center
            gap: 20dp
            background: theme.colors.background
            Text(tr("app.clicks", count: clicks)) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Button(tr("app.click")) {
                styles: [Primary]
                on click { clicks += 1 }
            }
        }
    }
}

// The main action: filled with the theme's primary color.
style Primary for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 20dp, end: 20dp, top: 10dp, bottom: 10dp }
    font_weight: semibold

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
    }
}
```

```rust [src/app.rs]
use viso::prelude::*;

pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

:::

`state clicks = 0` es reactivo: cuando el controlador del botón lo modifica, solo se vuelve a medir y pintar el texto enlazado. No hay que llamar a `redraw()` ni comparar árboles.

## Tres formas de escribir una vista {#three-ways-to-write-a-view}

El lenguaje Viso tiene tres puntos de entrada. No son tres lenguajes: todos pasan por el mismo compilador, las mismas comprobaciones de tipos y el mismo runtime.

::: code-group

```rust [view! — a .vs file]
// The page lives in src/home.vs and hot reloads on its own.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("home.vs")(cx);
}
```

```rust [ui! — an inline fragment]
// A small, stateless piece of UI right in Rust.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    ui! { Column { Text("Hello") } }(cx);
}
```

```rust [component! — an inline component]
// A complete component with its own state, next to the Rust that uses it.
viso::component! {
    Tally {
        state count = 0
        view {
            Column {
                padding: 16dp
                gap: 8dp
                Text("{count} so far")
                Button("Count") {
                    on click { count += 1 }
                }
            }
        }
    }
}
```

:::

Usa archivos `.vs` para páginas, temas y elementos grandes: ofrecen el ciclo de edición más rápido. Usa `ui!` para fragmentos pequeños, pruebas y ejemplos, y `component!` para componentes pequeños próximos al código Rust. Consulta [Componentes](/guide/components) e [Integración con Rust](/guide/rust-integration).

## Las ideas detrás de Viso {#the-ideas-behind-it}

**Declarativo por fuera, retenido por dentro.** Escribes qué es la UI; Viso construye un árbol retenido una vez y actualiza exactamente los nodos afectados por tu estado. Un cambio de color repinta; un cambio de texto recalcula medidas; un desplazamiento solo cambia una transformación. Ningún cambio local reconstruye el árbol completo.

**Tipado por defecto.** Las propiedades, eventos y estados se tipan y comprueban antes de ejecutar nada. `viso check` detecta en milisegundos una propiedad mal escrita, una traducción ausente o un botón inaccesible, con un código de diagnóstico estable y una corrección sugerida.

**Dinámico en desarrollo, AOT en producción.** Una compilación de desarrollo contiene un pequeño runtime que acepta parches tipados de `viso run`. Una compilación de producción no contiene nada de esto: las vistas y su comportamiento se compilan a Rust, y el sistema de recarga en caliente no solo se desactiva, sino que desaparece.

**GPU primero.** Cada destino dibuja mediante un backend seleccionado en tiempo de compilación: Metal en plataformas Apple, Direct3D 12 en Windows, Vulkan en Linux y Android, WebGPU en el navegador, con procesamiento por lotes automático del que no necesitas preocuparte.

**Una herramienta.** El comando `viso` crea, comprueba, formatea, ejecuta, prueba, inspecciona, analiza el rendimiento, empaqueta y exporta tu aplicación en cada destino. También habla JSON, de modo que los trabajos de CI, editores y agentes de IA pueden controlarlo sin analizar texto en inglés.

## Dónde se ejecuta {#where-it-runs}

| Destino | Cómo ejecutarlo |
|---|---|
| macOS, Windows, Linux | `viso run` |
| iOS (simulador) | `viso run ios` |
| Android (emulador) | `viso run android` |
| Navegador, renderizador Viso sobre WebGPU | `viso run web-gpu` |
| Navegador, salida DOM | `viso run web-dom` |
| Navegador, DOM con islas GPU | `viso run web-hybrid` |
| Placas Linux embebidas | `viso run <board>` |

Los detalles de cada plataforma están en [Compatibilidad de plataformas](/reference/platform-support).

## A quién se dirige {#who-it-is-for}

- **Desarrolladores de Rust** que desean una UI nativa y rápida sin abandonar Rust ni conectarse a otro runtime de lenguaje.
- **Equipos de aplicaciones** que distribuyen el mismo producto en escritorio, móvil y web y quieren una sola base de código, una sola suite de pruebas y un único proceso de empaquetado.
- **Creadores de herramientas y juegos** que necesitan dibujo GPU personalizado, shaders y un bucle de juego determinista de paso fijo junto a una UI normal; consulta [Juegos](/guide/game).
- **Desarrolladores de sistemas embebidos** que construyen paneles y quioscos, donde importan el tamaño del binario, el presupuesto de memoria y una alternativa de rasterizado por software.

## Cómo se compara {#how-it-compares}

Si ya has usado un toolkit de UI declarativa, mucho te resultará familiar: componentes, estado, valores calculados y una disposición de filas, columnas y pilas. La diferencia está principalmente debajo:

- La vista se **compila**, no se interpreta durante la ejecución. El compilador sabe de qué estado depende cada propiedad, por lo que las actualizaciones son específicas, sin DOM virtual ni seguimiento de dependencias en tiempo de ejecución.
- **La recarga en caliente es transaccional.** Un cambio se compila y valida en tu equipo antes de llegar a la aplicación; si no compila, nunca llega y la aplicación sigue ejecutando su última versión válida.
- **Rust puro es una opción de primera clase.** Puedes construir toda la UI con builders de Rust, usar el lenguaje Viso para todo o combinar ambos.
- **La accesibilidad y la localización forman parte del sistema de tipos**, no son un añadido tardío: roles, etiquetas y textos traducidos se comprueban como cualquier otra propiedad.

Para consultar mediciones y una tabla comparativa de funciones con Makepad, Rune, NSH y GPUI, visita [Comparación](/guide/comparison).

## Próximos pasos {#next-steps}

- [Instalar la CLI](/es/guide/installation)
- [Crear tu primera aplicación](/guide/first-app)
- [Aprender cómo funciona la recarga en caliente](/guide/hot-reload)
