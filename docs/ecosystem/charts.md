# Charts

`viso-charts` draws line, area, bar, scatter, candlestick, OHLC and bubble charts of named series against axes; pie, donut, radial bar and funnel charts of the parts of a whole; radar charts; and sparklines. It's an extra, so it isn't part of the default widget set. Add it and build charts from Rust with a few chained calls.

## What you get

Each chart is a single plot node. Its data is converted to fractions of the plot once, so resizing the window only repaints. A line of a hundred thousand points draws only as many points as the box has pixel columns.

- **Axes that read well.** Round ticks on `y`, compact past a thousand (`2K`, `1.5M`). Category labels or round ticks on `x`, thinned out when they would crowd. Hairline gridlines, with a stronger line at zero.
- **Colors that stay apart.** Eight hues in a fixed order, picked so neighbours stay distinct under the common color-vision deficiencies, in light and dark variants. A series keeps its color when another one is hidden.
- **A legend you can click.** With two series or more, each legend entry is a check box that hides or shows its series. The axes rescale to what's left.
- **A readout that follows you.** On lines and areas, a crosshair at the nearest `x` reads every series. On bars, the band under the pointer lights up. On a scatter, the nearest dot within 24 points is picked. A tap works the same way.
- **Pan and zoom.** A chart against axes can pan and zoom along `x`, held to its data: the wheel or a pinch zooms about the pointer, a drag pans, and `y` fits what's in view. Dense candles merge so they stay readable.
- **Keyboard and screen readers.** The chart is one tab stop. Left and Right (mirrored in right-to-left layouts), Home and End move the readout, Enter selects, and Escape hides it. The readout is a polite live region, so assistive technologies announce it as it moves.

## Add it

```toml [Cargo.toml]
[dependencies]
viso-charts = "0.1"
```

## A dashboard

```rust [src/main.rs]
use viso::prelude::*;
use viso_charts::{ChartHandle, bar_chart, line_chart, series, sparkline};

struct Dashboard;

impl Application for Dashboard {
    fn new(_cx: &mut AppCx) -> Self {
        Dashboard
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        let revenue: ChartHandle = cx.handle();
        cx.flex(
            FlexStyle {
                axis: Axis::Column,
                gap: 20.0,
                padding: Inset::all(20.0),
                size: Sizing::fill(),
                ..Default::default()
            },
            |cx| {
                line_chart(
                    "Revenue",
                    vec![
                        series("2025", [12.0, 15.0, 14.0, 19.0]),
                        series("2026", [14.0, 18.0, 21.0, 24.0]),
                    ],
                )
                .categories(["Q1", "Q2", "Q3", "Q4"])
                .smooth()
                .size(Sizing::fixed(600.0, 300.0))
                .on_select(move |ev, _at| {
                    // Swap in new data when a quarter is picked.
                    revenue.set_series(ev, vec![series("Forecast", [20.0, 22.0, 25.0, 27.0])]);
                })
                .handle(revenue)
                .build(cx);

                bar_chart("Signups", vec![series("Web", [3.0, 5.0]), series("App", [2.0, 4.0])])
                    .categories(["May", "June"])
                    .stacked()
                    .size(Sizing::fixed(600.0, 240.0))
                    .build(cx);

                sparkline("Latency", [41.0, 38.0, 44.0, 52.0, 47.0]).build(cx);
            },
        );
    }
}

fn main() {
    viso::run::<Dashboard>();
}
```

The first argument of each builder is the chart's accessible label. Mint a `ChartHandle` with `cx.handle()` before building when a closure declared earlier, such as the `on_select` above, needs to drive the chart. Otherwise use the handle `build` returns.

::: tip Charts in a `.vs` page
Charts are built from Rust. To place one inside a `.vs` view, wrap it in a [Rust widget](/guide/native-widgets) whose `build` calls `line_chart(..).build(cx)` and whose properties carry the data. The OpenStreetMap example wraps the map view the same way.
:::

## API

### Builders

| Function | Draws |
|---|---|
| `line_chart(label, Vec<Series>)` | Lines, 2 points wide, with round joins |
| `area_chart(label, Vec<Series>)` | Lines with a wash of their color underneath. The `y` range includes 0 |
| `bar_chart(label, Vec<Series>)` | Bars up to 24 points wide with a rounded value end. The `y` range includes 0 |
| `scatter_chart(label, Vec<Series>)` | Dots ringed in the surface color |
| `candlestick_chart(label, Vec<Series>)` | Candles (body from open to close over a high–low wick) from `series_ohlc`; other series draw as lines over them |
| `ohlc_chart(label, Vec<Series>)` | OHLC bars: a high–low stroke with open and close ticks |
| `bubble_chart(label, Vec<Series>)` | A circle at each `series_sized` point, its area by its size |
| `pie_chart(label, parts)`, `donut_chart(label, parts)` | A wedge per part. The donut reads the total, or the part under the readout, in its middle |
| `radial_bar_chart(label, parts)` | A ring per part, each arc its share of a full turn |
| `funnel_chart(label, parts)` | A band per stage, top to bottom; the readout shows each stage's share of the first |
| `radar_chart(label, Vec<Series>)` | A spoke per category and a face per series |
| `sparkline(label, values)` | A small inline line, with `.area()`, `.color(..)`, `.size(..)` and `.style(..)` |

### Series

| Function | |
|---|---|
| `series(name, values)` | One value per category, or per index when there are no categories |
| `series_xy(name, points)` | `(x, y)` points, for numeric `x` axes and scatters |
| `series_ohlc(name, candles)`, `series_ohlc_xy(name, (x, candle))` | `Candle::new(open, high, low, close)` values, per category or at their own `x` |
| `series_sized(name, (x, y, size))` | Points for a bubble chart |
| `parts([(name, value), ..])` | The parts of a whole, for pie, donut, radial bar and funnel charts |
| `.color(Rgba)` | Overrides the palette color |

### `Chart` options

| Method | Effect |
|---|---|
| `.categories([..])` | Names the places along `x` |
| `.stacked()` | Stacks series on top of each other (areas and bars) |
| `.smooth()` | Runs lines through their points in a curve that never overshoots |
| `.zoomable()` | Pans and zooms along `x` (wheel, pinch, drag; `+`, `-`, `0`, Page Up and Page Down) |
| `.guides()` | Dashed, labelled rules at the highest and lowest value in view |
| `.trend()` | A dashed least-squares line through each series |
| `.y_range(lo, hi)` | Fixes the `y` axis, rounded out to round ticks |
| `.legend(bool)` | Shows or hides the legend. On by default for two series or more |
| `.max_x_labels(n)` | Labels at most `n` places along `x` |
| `.x_format(f)`, `.y_format(f)`, `.value_format(f)` | Format axis labels and readout values |
| `.on_select(\|ev, ChartPoint\| ..)` | Runs when the readout is clicked or Enter is pressed |
| `.style(ChartStyle)`, `.size(Sizing)` | Look and size |
| `.handle(h)`, `.build(cx)` | Binds a pre-minted handle, then builds and returns it |

### `ChartHandle`

| Method | |
|---|---|
| `set_series(ev, Vec<Series>)` | Draws new data. Colors stay with their slot, and hidden series stay hidden |
| `set_categories(ev, Option<Vec<String>>)` | Renames the places along `x` |
| `set_view(ev, from, to)`, `view(cx)` | Sets or reads the part of the data in view along `x`, as fractions (`0.0..1.0` is all) |
| `hovered(cx)` | The `ChartPoint` the readout is on, if any |
| `is_hidden(cx, index)` | Whether the legend hid that series |

`ChartPoint { series, index }` names what the readout reads. `series` is `Some` only for a scatter's dot.

### `ChartStyle`

`ChartStyle::light()` and `ChartStyle::dark()` are the two built-in looks. Every field is public: `palette` (eight colors), `surface`, `text`, `muted`, `grid`, `baseline`, `hover`, `tooltip`, `font_size`, `line_width`, `area_alpha`, `bar_radius`, `bar_width`, `gap`, `dot_radius`, plus `up` and `down` (rising and falling candles), `hole` (a donut's hole), `bubble_min` and `bubble_max`, among others.

`format_tick(value, step)` and `format_value(value)` are the default number formats, which you can reuse in your own labels.

Source: [extras/charts](https://github.com/visoui/viso/tree/main/extras/charts).
