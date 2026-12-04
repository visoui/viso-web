# Maps

Viso's map stack has four parts. `viso-map` is the vector map view. `viso-tiles` reads tile archives and tile servers. `viso-map-nav` does offline search, routing and turn-by-turn navigation. `viso-map-build` turns OpenStreetMap data into files the other three can read. With them you can build anything from a store locator to a fully offline navigator.

## What you get

The map is a pyramid of square tiles. Each tile is decoded and tessellated once on a worker thread into a retained drawing. Panning, zooming within a level and rotating only move a transform, so a steady drag repaints, uploads and allocates nothing. Line widths are in screen points, and labels collide on a grid while the camera rests, then fade in. They follow the reader's language (`name:xx`, falling back to the local name), render any script including CJK, and line labels stay upright along their roads. A label's halo is a native text outline: an opaque halo color costs least, a translucent one takes a layer per label.

Tilt the camera up to 60° and the tiles become 3D models. Buildings stand as lit solids, and with a DEM raster source the ground follows the terrain. Raster and hillshade layers, GeoJSON data, polylines, polygons, metric circles, markers (ordinary components), clusters and a location puck with its accuracy ring all sit on the same camera.

The view also plays weather and light. A radar loop crossfades a time series of raster frames, wind particles trail through a field of wind vectors, and a `Sun` placed by time and position casts building shadows on the ground and lights tilted solids. Styles can scatter trees over woods: flat crowns from above, standing trees when tilted.

| Input | Does |
|---|---|
| Drag | Pans, and coasts on when released |
| Pinch, two-finger twist | Zooms about the fingers and rotates, settling to north when close |
| Two fingers sliding up or down, Alt+drag | Tilts |
| Wheel, trackpad | Zooms about the pointer, two-finger scroll pans |
| Double tap / two-finger tap | Zooms in / out |
| Arrows, `+` `-`, Shift+arrows, `N` | Pan, zoom, rotate and tilt, then north and flat again |

For screen readers, the map is an image whose value reads the coordinates and zoom.

## Add it

```toml [Cargo.toml]
[dependencies]
viso-map = "0.1"
# From a viso-ext checkout beside your app
viso-tiles = { path = "../viso-ext/viso-tiles" }
viso-net = { path = "../viso-ext/viso-net", default-features = false }
# Offline search and routing
viso-map-nav = { path = "../viso-ext/viso-map-nav" }
```

Tiles fetched over HTTP need `network` under `[package.permissions]`. Your `.vs` natives that reach the network also need the `network.http` capability. See [Ecosystem](/ecosystem/#permissions).

## OpenStreetMap tiles

This setup, adapted from [examples/osm-map](https://github.com/visoui/viso/tree/main/examples/osm-map), shows OpenStreetMap's standard raster layer with a 256 MB disk cache, so places you've seen draw instantly, even offline:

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

Any closure `Fn(TileId) -> impl Future<Output = ServiceResult<Option<Vec<u8>>>>` is a `TileSource`, so tiles can come from anywhere. Dropping a request's future cancels it.

::: warning Tile usage policy
`tile.openstreetmap.org` is a shared service with a [usage policy](https://operations.osmfoundation.org/policies/tiles/). Send a real `User-Agent`, keep the cache on, and use your own tile server or an offline archive for anything heavy.
:::

## Offline vector maps

`viso-map-build` turns an OpenStreetMap extract into three files: vector tiles (zoom 0–14, [Shortbread](https://shortbread-tiles.org) schema), a place-search index and a routing graph.

```bash
curl -LO https://download.geofabrik.de/europe/luxembourg-latest.osm.pbf
cargo run --release --manifest-path ../viso-ext/Cargo.toml -p viso-map-build -- \
    build luxembourg-latest.osm.pbf -o luxembourg
#   luxembourg.pmtiles   vector tiles
#   luxembourg.search    place search index
#   luxembourg.graph     routing graph
```

| Command | |
|---|---|
| `build <extract.osm.pbf> -o <prefix>` | All three files. `--min-zoom`, `--max-zoom`, `--threads`, `--mbtiles`, `--no-gzip`, `--no-tiles`, `--no-search`, `--no-graph` |
| `inspect <file.pmtiles> [--check] [z/x/y]` | Metadata, decode every tile, or dump one |
| `search <file.search> "cafe" --near lon,lat` | Try a query |
| `route <file.graph> lon,lat lon,lat --mode bike` | Try a route |

Open the archive with `viso-tiles` and give it to the view with one of the built-in styles:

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

On the web, `Pmtiles::open_url(&client, url)` reads the same archive over HTTP range requests.

## Search, routes and navigation

`viso-map-nav` is plain computation over in-memory data. It draws nothing, so you choose where it runs. Searches and routes take milliseconds, but run them off the UI thread for large regions.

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

Search folds accents, completes the last word, tolerates one or two typos, and understands categories in several languages ("cafe", "Kaffee", "咖啡", "pharmacie"). Routes for `Car`, `Bike` and `Foot` follow one-ways, access rules, barriers and turn restrictions. The [examples/map](https://github.com/visoui/viso/tree/main/examples/map) navigator plans a route from a long-press and drives it with the camera tilted 50°.

## From `.vs`

The map view is built from Rust. To use it in a `.vs` page, wrap it in a [Rust widget](/guide/native-widgets) with the properties and events your page needs. The OpenStreetMap example's `OsmMap` widget does exactly that:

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

Its `build` calls `map_view(..)`, turns taps into widget events, and drives the `MapHandle` when the properties change. See [`examples/osm-map/src/map.rs`](https://github.com/visoui/viso/tree/main/examples/osm-map/src/map.rs).

## API

### `map_view(source)` builder

| Method | |
|---|---|
| `.center(lon, lat)`, `.zoom(z)`, `.bearing(deg)`, `.pitch(deg)`, `.camera(Camera)` | Where it opens |
| `.style(Style)` | `builtin::openmaptiles_light/dark()`, `builtin::shortbread_light/dark()`, or your own `Style` |
| `.raster_source(name, RasterSource)` | Raster and hillshade layers |
| `.source_zooms(min, max)`, `.limits(Limits)`, `.padding(Padding)` | Zoom range, camera bounds, insets |
| `.shape(..)`, `.marker(Marker)`, `.cluster(Cluster)`, `.puck(Puck)` | Overlays |
| `.data(name, GeoJson)` | GeoJSON drawn by the style's layers of that name |
| `.languages(&["en", "fr"])`, `.icons(IconSet)` | Label languages and icons |
| `.radar(Radar)`, `.radar_paused()`, `.wind(Wind)`, `.sun(Sun)` | A radar loop (`Radar::new([(time, RasterSource), ..])`), wind particles over a `WindField`, and the sun (`Sun::at(unix_seconds, place)`) |
| `.on_tap`, `.on_long_press`, `.on_marker_tap`, `.on_viewport` | Callbacks with a `MapPoint` (`.place` is a `LngLat`), a marker id, or the resting `Camera` |
| `.size(Sizing)`, `.label(..)`, `.handle(MapHandle)`, `.build(cx)` | |

### `MapHandle`

| Method | |
|---|---|
| `jump_to`, `ease_to(.., secs)`, `fly_to(.., Option<secs>)`, `fit_bounds(w, bounds, padding, bearing, max_zoom)` | Move the camera |
| `pan_by`, `zoom_by`, `rotate_to`, `tilt_to` | Relative moves |
| `add_shape`, `set_shape`, `remove_shape` | `Polyline`, `Polygon`, `Circle` (radius in metres) |
| `set_marker`, `move_marker`, `remove_marker`, `set_cluster`, `set_puck` | Markers and the location puck |
| `set_style`, `set_source`, `set_raster_source`, `set_data`, `set_languages`, `set_padding` | Swap what it shows |
| `set_radar`, `play_radar`, `seek_radar`, `radar_time`, `set_wind`, `set_sun` | Weather and light |
| `camera`, `project`, `unproject`, `features_at(point, radius)` | Queries |

### Geodata files

The `viso_map::ingest` module reads GeoTIFF and Cloud Optimized GeoTIFF rasters, GeoPackage tiles and features, and WKB/EWKB geometry. Readers pull bytes from a file, a buffer or a remote file by range requests, so only the parts a view shows are fetched. `CogSource` and `GpkgTiles` are tile sources the map view draws directly, and `GeoPackage::features` returns `GeoJson` for `.data(..)`.

### `viso-tiles`

| Type | |
|---|---|
| `Pmtiles` | PMTiles v3 from a file, from bytes, or over HTTP range requests (`open`, `open_url`), plus `PmtilesWriter` |
| `Mbtiles` | MBTiles read straight from the SQLite file, plus `MbtilesWriter` |
| `XyzSource` | `{z}/{x}/{y}` templates over `viso-net`, with `.subdomains`, `.scheme`, `.zooms`, `.cache(DiskCache)` |
| `DiskCache` | Honours `ETag`, `Last-Modified` and `max-age`. `DiskCache::for_app(qualifier, org, app, bytes)` |
| `TileJson` | TileJSON documents. `XyzSource::from_tilejson` |
| `Download`, `Region` | Fetch a box and zoom range from any source into PMTiles or MBTiles, resumable, with progress |

### `viso-map-nav`

| Type | |
|---|---|
| `SearchIndex`, `SearchOptions`, `SearchHit`, `Address` | Place search with autocomplete and ranking by importance and distance |
| `RouteGraph`, `Router`, `Mode`, `Route`, `Maneuver` | Fastest routes with A*, worded as maneuvers |
| `NavSession`, `Fix`, `NavUpdate`, `NavState` | Follows a route from position fixes, and detects arrival and leaving the route |
| `elevation` | Heights from SRTM `.hgt` files and terrain-RGB tiles, with profiles along a route |

Map data © OpenStreetMap contributors, available under the Open Database Licence.
