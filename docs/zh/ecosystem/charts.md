# 图表

`viso-charts` 能画带坐标轴的折线、面积、柱状、散点、K 线、OHLC 和气泡图，表示整体构成的饼图、环形图、径向柱状图和漏斗图，还有雷达图和 sparkline。它是 extra，不在默认 widget 集里。加上依赖后，在 Rust 里链式调用几下就能画出图表。

## 特性 {#what-you-get}

每张图表是一个绘图节点。数据只换算一次，变成绘图区内的比例，所以窗口缩放时只需重绘。十万个点的折线，实际绘制的点数不超过盒子的像素列数。

- **易读的坐标轴**：`y` 轴取整刻度，过千用紧凑写法（`2K`、`1.5M`）。`x` 轴用类别标签或整刻度，太密时自动隔几个标一个。网格线是细线，零线更醒目。
- **区分度高的配色**：八种色相按固定顺序排列，相邻颜色在常见色觉缺陷下也能分清，分浅色和深色两套。隐藏某条序列时，其余序列颜色不变。
- **可点击的图例**：两条以上序列时显示图例，每项都是复选框，点击即显示或隐藏对应序列，坐标轴随剩下的序列重新计算。
- **跟随指针的读数**：折线和面积图在最近的 `x` 位置画十字准线，读出所有序列；柱状图高亮指针下的整条带；散点图选中 24pt 内最近的点。触摸点按效果相同。
- **平移与缩放**：带坐标轴的图表可以沿 `x` 平移、缩放，范围限定在数据之内：滚轮或双指捏合以指针为中心缩放，拖动平移，`y` 轴自动适配可见部分。过密的 K 线会合并，保持可读。
- **键盘与读屏**：整张图表是一个 tab stop。左右键（从右往左的布局中镜像）、Home、End 移动读数，Enter 选中，Escape 收起。读数框是 polite live region，读屏软件会随读数移动播报内容。

## 添加 {#add-it}

```toml [Cargo.toml]
[dependencies]
viso-charts = "0.1"
```

## 一个仪表盘 {#a-dashboard}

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

每个 builder 的第一个参数是图表的无障碍标签。如果先声明的闭包（比如上面的 `on_select`）要操作图表，就在构建前用 `cx.handle()` 先拿到 `ChartHandle`；否则直接用 `build` 返回的 handle。

::: tip 在 `.vs` 页面中使用图表
图表在 Rust 中构建。要放进 `.vs` view，就把它包成一个 [Rust widget](/zh/guide/native-widgets)：在 widget 的 `build` 里调用 `line_chart(..).build(cx)`，数据通过 widget 的属性传入。OpenStreetMap 示例就是这样包装地图视图的。
:::

## API

### Builder

| 函数 | 绘制 |
|---|---|
| `line_chart(label, Vec<Series>)` | 2pt 宽、圆角连接的折线 |
| `area_chart(label, Vec<Series>)` | 折线下方铺一层同色淡彩，`y` 范围包含 0 |
| `bar_chart(label, Vec<Series>)` | 最宽 24pt、数值端为圆角的柱，`y` 范围包含 0 |
| `scatter_chart(label, Vec<Series>)` | 以底色描边的圆点 |
| `candlestick_chart(label, Vec<Series>)` | 用 `series_ohlc` 画 K 线（开盘到收盘的实体加最高到最低的影线），其他序列画成叠在上面的折线 |
| `ohlc_chart(label, Vec<Series>)` | OHLC 线：最高到最低一竖，两侧短横表示开盘和收盘 |
| `bubble_chart(label, Vec<Series>)` | 在每个 `series_sized` 点上画圆，面积按大小 |
| `pie_chart(label, parts)`、`donut_chart(label, parts)` | 每部分一个扇区；环形图在中间显示总量或读数所在的部分 |
| `radial_bar_chart(label, parts)` | 每部分一圈，弧长为它占一整圈的比例 |
| `funnel_chart(label, parts)` | 从上到下每个阶段一条带，读数显示该阶段占第一阶段的比例 |
| `radar_chart(label, Vec<Series>)` | 每个类别一根辐条，每条序列一个面 |
| `sparkline(label, values)` | 行内小折线，可用 `.area()`、`.color(..)`、`.size(..)`、`.style(..)` |

### 序列 {#series}

| 函数 | |
|---|---|
| `series(name, values)` | 每个类别一个值，没有类别时按下标 |
| `series_xy(name, points)` | `(x, y)` 点，用于数值 `x` 轴和散点图 |
| `series_ohlc(name, candles)`、`series_ohlc_xy(name, (x, candle))` | `Candle::new(open, high, low, close)`，按类别排列或各有自己的 `x` |
| `series_sized(name, (x, y, size))` | 气泡图的点 |
| `parts([(name, value), ..])` | 整体的各部分，用于饼图、环形图、径向柱状图和漏斗图 |
| `.color(Rgba)` | 覆盖调色板中的颜色 |

### `Chart` 选项 {#chart-options}

| 方法 | 作用 |
|---|---|
| `.categories([..])` | 给 `x` 轴上的位置命名 |
| `.stacked()` | 序列叠加（面积图与柱状图） |
| `.smooth()` | 用不会冲过数据点的平滑曲线连接 |
| `.zoomable()` | 沿 `x` 平移缩放（滚轮、捏合、拖动；`+`、`-`、`0`、Page Up、Page Down） |
| `.guides()` | 在可见范围的最高值和最低值处画带标注的虚线 |
| `.trend()` | 为每条序列画一条最小二乘趋势虚线 |
| `.y_range(lo, hi)` | 固定 `y` 轴范围，向外取整到整刻度 |
| `.legend(bool)` | 显示或隐藏图例，默认两条序列以上时显示 |
| `.max_x_labels(n)` | `x` 轴最多标注 `n` 个位置 |
| `.x_format(f)`、`.y_format(f)`、`.value_format(f)` | 坐标轴标签和读数的格式 |
| `.on_select(\|ev, ChartPoint\| ..)` | 点击读数或按 Enter 时调用 |
| `.style(ChartStyle)`、`.size(Sizing)` | 外观与尺寸 |
| `.handle(h)`、`.build(cx)` | 绑定预先拿到的 handle，构建后返回它 |

### `ChartHandle`

| 方法 | |
|---|---|
| `set_series(ev, Vec<Series>)` | 换上新数据，颜色跟随位置不变，已隐藏的序列保持隐藏 |
| `set_categories(ev, Option<Vec<String>>)` | 重新命名 `x` 轴上的位置 |
| `set_view(ev, from, to)`、`view(cx)` | 设置或读取 `x` 方向的可见范围，用比例表示（`0.0..1.0` 为全部） |
| `hovered(cx)` | 读数当前所在的 `ChartPoint`（如果有） |
| `is_hidden(cx, index)` | 该序列是否已在图例中隐藏 |

`ChartPoint { series, index }` 表示读数读的是什么，只有散点图的点才有 `series`（为 `Some`）。

### `ChartStyle`

内置两套外观：`ChartStyle::light()` 与 `ChartStyle::dark()`。所有字段都是公开的：`palette`（八种颜色）、`surface`、`text`、`muted`、`grid`、`baseline`、`hover`、`tooltip`、`font_size`、`line_width`、`area_alpha`、`bar_radius`、`bar_width`、`gap`、`dot_radius`，以及 `up` 和 `down`（涨跌 K 线）、`hole`（环形图的孔）、`bubble_min` 和 `bubble_max` 等。

`format_tick(value, step)` 与 `format_value(value)` 是默认的数字格式，自己的标签也可以直接复用。

源码：[extras/charts](https://github.com/visoui/viso/tree/main/extras/charts)。
