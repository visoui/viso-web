---
layout: home
markdownStyles: false
title: Viso
titleTemplate: "Bonjour, je suis VISO — UI native Rust, axée sur le GPU"
---

<HomeHero />

<HomeFeatures />

<HomeCode>
<template #vs>

```vs
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

</template>
<template #macro>

```rust
use viso::prelude::*;

viso::component! {
    Tally {
        @persist("tally.count")
        state count = 0
        state taps = 0
        view {
            Column {
                padding: 16dp
                gap: 8dp
                Text("{count} in all, {taps} this run")
                Button("Count") {
                    min_width: 96dp; min_height: 32dp
                    on click { count += 1; taps += 1 }
                }
            }
        }
    }
}

struct App;

impl Application for App {
    fn new(_cx: &mut AppCx) -> Self { App }
    fn build(&mut self, cx: &mut BuildCx<'_>) {
        Tally::build(cx);
    }
}

fn main() {
    viso::run::<App>();
}
```

</template>
<template #builder>

```rust
use viso::prelude::*;

struct Counter;

impl Application for Counter {
    fn new(_cx: &mut AppCx) -> Self { Counter }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let count = cx.state_of(0);

        cx.flex(FlexStyle { axis: Axis::Row, gap: 12.0, ..Default::default() }, |cx| {
            cx.component(
                &button("Count")
                    .size(Sizing::fixed(96.0, 48.0))
                    .on_click(move |ev| {
                        count.update(ev, |n| n + 1);
                    }),
            );

            // A bar that re-derives its label and repaints when `count` changes.
            let bar = cx.leaf(LeafStyle {
                size: Sizing::fixed(160.0, 24.0),
                style: BoxStyle::solid(Rgba { r: 0.15, g: 0.75, b: 0.45, a: 1.0 }).with_radius(4.0),
            });
            let bar = cx.semantics(bar, Semantics::role(Role::Label).with_label("Count"));
            cx.bind(count, bar, DirtyClass::SEMANTICS);
            cx.bind(count, bar, DirtyClass::PAINT);
        });
    }
}

fn main() {
    viso::run::<Counter>();
}
```

</template>
</HomeCode>

<HomePlatforms />

<HomeShowcase />

<HomeEcosystem />

<HomeCta />
