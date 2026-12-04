# 地图

Viso 的地图由四部分组成：`viso-map` 是矢量地图视图，`viso-tiles` 读取瓦片归档和瓦片服务，`viso-map-nav` 负责离线搜索、路线规划和逐向导航，`viso-map-build` 把 OpenStreetMap 数据转换成另外三者能读的文件。小到门店地图，大到完全离线的导航应用，都能用它们搭起来。

## 特性 {#what-you-get}

地图是一座方形瓦片金字塔。每张瓦片只在工作线程上解码、三角化一次，生成保留的绘制内容。平移、同级缩放和旋转都只移动一个变换，所以持续拖动时不重绘、不上传、不分配内存。线宽以屏幕点为单位；标注在相机静止时按网格做碰撞，然后淡入。标注按读者的语言显示（`name:xx`，没有就用当地名称），支持包括中日韩在内的各种文字，沿路的标注始终保持正向。标注的光晕是原生的文字描边：光晕用不透明的颜色开销最小，半透明的每个标注要单独占一层。

把相机倾斜到最多 60°，瓦片会变成 3D 模型：建筑物立成受光照的实体，有 DEM 栅格源时地面还会随地形起伏。栅格与山体阴影图层、GeoJSON 数据、折线、多边形、米制圆、marker（普通组件）、聚合和带精度圈的定位点，都跟随同一个相机。

地图还能显示天气和光照。雷达动画把一组按时间排列的栅格帧交叉淡入播放；风场粒子沿风矢量场拖出渐隐的轨迹；按时间和地点算出的 `Sun` 会在地面投下建筑阴影，并照亮倾斜视角下的实体。样式还可以在林地上撒树：俯视时是平面树冠，倾斜后是立起来的树。

| 操作 | 效果 |
|---|---|
| 拖动 | 平移，松手后惯性滑行 |
| 双指捏合、旋转 | 以手指为中心缩放和旋转，接近正北时自动回正 |
| 双指同时上下滑、Alt+拖动 | 倾斜 |
| 滚轮、触控板 | 以指针为中心缩放，双指滚动平移 |
| 双击 / 双指点按 | 放大 / 缩小 |
| 方向键、`+` `-`、Shift+方向键、`N` | 平移、缩放、旋转与倾斜；`N` 回到正北并俯视 |

对读屏软件来说，地图是一张图片，其值会读出经纬度和缩放级别。

## 添加 {#add-it}

```toml [Cargo.toml]
[dependencies]
viso-map = "0.1"
# 来自与应用并排的 viso-ext checkout
viso-tiles = { path = "../viso-ext/viso-tiles" }
viso-net = { path = "../viso-ext/viso-net", default-features = false }
# Offline search and routing
viso-map-nav = { path = "../viso-ext/viso-map-nav" }
```

通过 HTTP 获取瓦片需要在 `[package.permissions]` 下写 `network`。`.vs` 里用到网络的 native 还需要 `network.http` capability，见[生态概览](/zh/ecosystem/#permissions)。

## OpenStreetMap 瓦片 {#openstreetmap-tiles}

改编自 [examples/osm-map](https://github.com/visoui/viso/tree/main/examples/osm-map)：显示 OpenStreetMap 的标准栅格图层，并配 256 MB 磁盘缓存，看过的地方立即显示，离线也能看：

```rust
use std::rc::Rc;
use viso::prelude::*;
use viso_map::style::{Color, Layer, Style};
use viso_map::{Camera, LngLat, MemorySource, RasterSource, ServiceError, TileId, map_view};
use viso_tiles::{TileSource as _, XyzSource};

const TILES: &str = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

fn tiles() -> impl viso_map::TileSource {
    let client = viso_net::Client::builder()
        .header("User-Agent", "my-app/1.0 (you@example.com)")
        .build();
    let xyz = XyzSource::new(&client, TILES).zooms(0, 19);
    #[cfg(not(target_arch = "wasm32"))]
    let xyz = match viso_tiles::DiskCache::for_app("com", "Example", "Atlas", 256 << 20) {
        Ok(cache) => xyz.cache(cache),
        Err(_) => xyz,
    };
    let xyz = Rc::new(xyz);
    move |t: TileId| {
        let reply = xyz.tile(t.z, t.x, t.y);
        async move { reply.await.map_err(|e| ServiceError::Failed(e.to_string())) }
    }
}

fn build_map(cx: &mut BuildCx<'_>) {
    map_view(MemorySource::new())
        .camera(Camera::new(LngLat::new(-0.1278, 51.5074), 13.0))
        .style(Style::new("osm", Color::rgb(170, 211, 223)).with(Layer::raster("osm", "osm")))
        .raster_source("osm", RasterSource::new(tiles(), 0, 19))
        .size(Sizing::fill())
        .label("Map")
        .on_tap(|_ev, at| println!("tapped {:?}", at.place))
        .build(cx);
}
```

任何 `Fn(TileId) -> impl Future<Output = ServiceResult<Option<Vec<u8>>>>` 闭包都是 `TileSource`，瓦片可以来自任何地方。drop 掉请求的 future 即取消请求。

::: warning 瓦片使用政策
`tile.openstreetmap.org` 是共享服务，有[使用政策](https://operations.osmfoundation.org/policies/tiles/)。请发送真实的 `User-Agent`，保持缓存开启；访问量大时请用自己的瓦片服务器或离线归档。
:::

## 离线矢量地图 {#offline-vector-maps}

`viso-map-build` 把 OpenStreetMap 区域数据转换成三个文件：矢量瓦片（0–14 级，[Shortbread](https://shortbread-tiles.org) schema）、地点搜索索引和路网。

```bash
curl -LO https://download.geofabrik.de/europe/luxembourg-latest.osm.pbf
cargo run --release --manifest-path ../viso-ext/Cargo.toml -p viso-map-build -- \
    build luxembourg-latest.osm.pbf -o luxembourg
#   luxembourg.pmtiles   vector tiles
#   luxembourg.search    place search index
#   luxembourg.graph     routing graph
```

| 命令 | |
|---|---|
| `build <extract.osm.pbf> -o <prefix>` | 生成全部三个文件；选项有 `--min-zoom`、`--max-zoom`、`--threads`、`--mbtiles`、`--no-gzip`、`--no-tiles`、`--no-search`、`--no-graph` |
| `inspect <file.pmtiles> [--check] [z/x/y]` | 查看元数据、解码检查每张瓦片，或输出单张瓦片 |
| `search <file.search> "cafe" --near lon,lat` | 试一个搜索 |
| `route <file.graph> lon,lat lon,lat --mode bike` | 试一条路线 |

用 `viso-tiles` 打开归档，再配一套内置样式交给视图：

```rust
use std::sync::Arc;
use viso_map::style::builtin;
use viso_map::{ServiceError, TileId, TileSource};
use viso_tiles::{Pmtiles, TileSource as _};

fn source(archive: Arc<Pmtiles>) -> impl TileSource {
    move |t: TileId| {
        let reply = archive.tile(t.z, t.x, t.y);
        async move { reply.await.map_err(|e| ServiceError::Failed(e.to_string())) }
    }
}

// Build the view with `.style(builtin::shortbread_light())`, then, once
// `Pmtiles::open("luxembourg.pmtiles").await` has answered:
let info = viso_tiles::TileSource::info(&*archive);
map.set_source(cx, source(archive), (info.min_zoom, info.max_zoom));
```

在 Web 上，`Pmtiles::open_url(&client, url)` 通过 HTTP range 请求读取同一份归档。

## 搜索、路线与导航 {#search-routes-and-navigation}

`viso-map-nav` 只是对内存中数据的纯计算，不负责绘制，在哪个线程运行由你决定。搜索和路线规划只要几毫秒，但区域很大时最好放到 UI 线程之外。

```rust
use viso_map_nav::{Fix, LonLat, Mode, NavSession, NavState, RouteGraph, SearchIndex, SearchOptions};

let places = SearchIndex::open("luxembourg.search")?;
let here = LonLat::new(6.1296, 49.6116);
let hits = places.search("cafe", &SearchOptions { near: Some(here), ..Default::default() });

let graph = RouteGraph::open("luxembourg.graph")?;
let route = graph.route(here, hits[0].position, Mode::Foot).expect("a route");
for m in &route.maneuvers {
    println!("{} ({:.0} m)", m.instruction(), m.distance);
}

let mut nav = NavSession::new(route);
let update = nav.update(Fix::new(here, 0.0));
if update.state == NavState::OffRoute {
    nav.reroute(&graph, &Fix::new(here, 0.0));
}
```

搜索会忽略重音符号、补全最后一个词、容忍一两个拼写错误，还能理解多种语言的类别词（“cafe”“Kaffee”“咖啡”“pharmacie”）。`Car`、`Bike`、`Foot` 三种模式的路线都遵守单行道、通行限制、路障和转向限制。[examples/map](https://github.com/visoui/viso/tree/main/examples/map) 导航示例中，长按地图即规划路线，驾驶模拟时相机倾斜 50°。

## 在 `.vs` 中使用 {#from-vs}

地图视图在 Rust 中构建。要放进 `.vs` 页面，就把它包成一个 [Rust widget](/zh/guide/native-widgets)，提供页面需要的属性和事件。OpenStreetMap 示例的 `OsmMap` widget 就是这样做的：

```vs [src/app.vs]
OsmMap {
    width: fill
    height: fill
    start_lat: lat
    start_lon: lon
    start_zoom: zoom
    places: results
    selected: selected
    on moved(c) {
        at_lat = c.lat
        at_lon = c.lon
        at_zoom = c.zoom
    }
    on marker_tapped(id) { selected = id }
}
```

它的 `build` 调用 `map_view(..)`，把点按转成 widget 事件，并在属性变化时驱动 `MapHandle`。见 [`examples/osm-map/src/map.rs`](https://github.com/visoui/viso/tree/main/examples/osm-map/src/map.rs)。

## API

### `map_view(source)` builder

| 方法 | |
|---|---|
| `.center(lon, lat)`、`.zoom(z)`、`.bearing(deg)`、`.pitch(deg)`、`.camera(Camera)` | 初始位置 |
| `.style(Style)` | `builtin::openmaptiles_light/dark()`、`builtin::shortbread_light/dark()`，或自定义 `Style` |
| `.raster_source(name, RasterSource)` | 栅格与山体阴影图层 |
| `.source_zooms(min, max)`、`.limits(Limits)`、`.padding(Padding)` | 缩放范围、相机边界、内边距 |
| `.shape(..)`、`.marker(Marker)`、`.cluster(Cluster)`、`.puck(Puck)` | 覆盖物 |
| `.data(name, GeoJson)` | 用样式中同名图层绘制的 GeoJSON |
| `.languages(&["en", "fr"])`、`.icons(IconSet)` | 标注语言与图标 |
| `.radar(Radar)`、`.radar_paused()`、`.wind(Wind)`、`.sun(Sun)` | 雷达动画（`Radar::new([(time, RasterSource), ..])`）、`WindField` 上的风场粒子，以及太阳（`Sun::at(unix_seconds, place)`） |
| `.on_tap`、`.on_long_press`、`.on_marker_tap`、`.on_viewport` | 回调，参数为 `MapPoint`（`.place` 是 `LngLat`）、marker id 或静止时的 `Camera` |
| `.size(Sizing)`、`.label(..)`、`.handle(MapHandle)`、`.build(cx)` | |

### `MapHandle`

| 方法 | |
|---|---|
| `jump_to`、`ease_to(.., secs)`、`fly_to(.., Option<secs>)`、`fit_bounds(w, bounds, padding, bearing, max_zoom)` | 移动相机 |
| `pan_by`、`zoom_by`、`rotate_to`、`tilt_to` | 相对移动 |
| `add_shape`、`set_shape`、`remove_shape` | `Polyline`、`Polygon`、`Circle`（半径以米计） |
| `set_marker`、`move_marker`、`remove_marker`、`set_cluster`、`set_puck` | marker 与定位点 |
| `set_style`、`set_source`、`set_raster_source`、`set_data`、`set_languages`、`set_padding` | 替换显示内容 |
| `set_radar`、`play_radar`、`seek_radar`、`radar_time`、`set_wind`、`set_sun` | 天气与光照 |
| `camera`、`project`、`unproject`、`features_at(point, radius)` | 查询 |

### 地理数据文件 {#geodata-files}

`viso_map::ingest` 模块能读 GeoTIFF 和 Cloud Optimized GeoTIFF 栅格、GeoPackage 瓦片与要素，以及 WKB/EWKB 几何。读取器从文件、内存缓冲区或远程文件（按 range 请求）取字节，只取视图实际显示的部分。`CogSource` 和 `GpkgTiles` 是地图视图可以直接绘制的瓦片源，`GeoPackage::features` 返回可交给 `.data(..)` 的 `GeoJson`。

### `viso-tiles`

| 类型 | |
|---|---|
| `Pmtiles` | PMTiles v3，可从文件、字节或 HTTP range 请求读取（`open`、`open_url`）；写入用 `PmtilesWriter` |
| `Mbtiles` | 直接读 SQLite 文件的 MBTiles；写入用 `MbtilesWriter` |
| `XyzSource` | 基于 `viso-net` 的 `{z}/{x}/{y}` 模板，可用 `.subdomains`、`.scheme`、`.zooms`、`.cache(DiskCache)` |
| `DiskCache` | 遵守 `ETag`、`Last-Modified`、`max-age`；`DiskCache::for_app(qualifier, org, app, bytes)` |
| `TileJson` | TileJSON 文档；`XyzSource::from_tilejson` |
| `Download`、`Region` | 把任意数据源中的一块区域和缩放范围下载成 PMTiles 或 MBTiles，可断点续传、报告进度 |

### `viso-map-nav`

| 类型 | |
|---|---|
| `SearchIndex`、`SearchOptions`、`SearchHit`、`Address` | 地点搜索，支持自动补全，按重要性和距离排序 |
| `RouteGraph`、`Router`、`Mode`、`Route`、`Maneuver` | 用 A* 求最快路线，并转成文字的转向指示 |
| `NavSession`、`Fix`、`NavUpdate`、`NavState` | 根据定位跟踪路线，判断到达与偏离 |
| `elevation` | 从 SRTM `.hgt` 文件与 terrain-RGB 瓦片读取海拔，生成沿路线的剖面 |

地图数据 © OpenStreetMap 贡献者，依据开放数据库许可协议（ODbL）提供。
