# 使用平台插件

本教程做一个小应用 *Trip notes*：询问设备当前在哪里，通过系统分享面板分享这个地点，再把一条笔记保存在操作系统的凭据存储里。这三件事各由 `viso-ext` 中的一个[平台插件](/zh/ecosystem/extensions)完成：插件是普通的 Rust crate，用同一套 API 封装各平台自己的服务。你把视图需要的功能包成一个 native library，视图像调用普通函数一样调用它。

::: info 准备
需要 Viso CLI（见[开始之前](/zh/tutorials/#开始之前)）。大约 20 分钟。读过 [Native library](/zh/guide/rust-integration#native-library) 会有帮助，不过教程会在用到时逐一解释。
:::

## 0. 创建项目

`workspace` 模板把应用的 Rust 代码放进单独的 crate `crates/core`，视图导入它的 native library。用这个模板创建项目：

```bash
viso new trip_notes --template workspace
cd trip_notes
```

模板自带的任务清单马上要换掉，先删除它的 Rust 模块和 UI 测试：

```bash
rm crates/core/src/tasks.rs tests/ui/tasks.tape
```

## 1. 添加插件

插件就是普通依赖。在 core crate 的 `[dependencies]` 下加上三个：

```toml [crates/core/Cargo.toml]
[dependencies]
viso = { workspace = true }
viso-geolocator = "0.1"
viso-share = "0.1"
viso-secure-storage = "0.1"
```

获取设备位置需要用户授权，各个系统都要求说明理由。在 `Viso.toml` 里写一次即可：

```toml [Viso.toml]
[package.permissions]
location = "Shows where you are and lets you share it"
```

`viso build`、`viso run` 和 `viso package` 会把它变成 Apple 平台的 Info.plist 说明文字和 Android 的 `<uses-permission>`。平台那一半还需要的其他东西（Java 代码、manifest 条目、entitlements）由各插件自带，构建时合并进应用。

## 2. 包成 native library

视图从不直接接触插件。视图导入的是 native library，也就是一组带类型签名的 Rust 函数，函数具体做什么由 core crate 决定。替换 `crates/core/src/lib.rs`：

```rust [crates/core/src/lib.rs]
//! What the views ask of the device: where it is, the share sheet, and a
//! note kept in the OS credential store (`import trip::{..}` in `.vs`).

use viso::native::{NativeData, NativeLibrary, native};
use viso_geolocator::{Geolocator, LocationAccuracy, PermissionState};
use viso_secure_storage::SecureStorage;
use viso_share::ShareSheet;

/// The app's entry in the OS credential store.
const APP_ID: &str = "com.example.tripnotes";

/// Where the device is.
#[derive(Debug, Clone, Copy, PartialEq, NativeData)]
#[native(path = "trip::Here")]
pub struct Here {
    pub lat: f64,
    pub lon: f64,
    pub accuracy: f64,
}

/// A link to `lat`, `lon` on OpenStreetMap.
pub fn map_link(lat: f64, lon: f64) -> String {
    format!("https://www.openstreetmap.org/?mlat={lat:.5}&mlon={lon:.5}#map=16/{lat:.5}/{lon:.5}")
}

/// The native libraries this crate gives the views: `trip`.
pub static NATIVES: &[&NativeLibrary] = &[&TRIP];

static TRIP: NativeLibrary = NativeLibrary {
    path: "trip",
    version: 1,
    functions: &[
        // One position fix, after asking for permission.
        native!(task "locate" async |_cx| -> Result<Here, String> {
            let geolocator = Geolocator::new();
            Ok(async move {
                match geolocator.request_permission().await {
                    Ok(PermissionState::Granted) => {}
                    _ => return Ok(Err("Location is off for this app".to_owned())),
                }
                Ok(match geolocator.current_position(LocationAccuracy::High).await {
                    Ok(p) => Ok(Here { lat: p.latitude, lon: p.longitude, accuracy: p.accuracy }),
                    Err(e) => Err(e.to_string()),
                })
            })
        }),
        // The system's share sheet, with a link to the place.
        native!(action "share_place" |_cx, lat: f64, lon: f64| -> () {
            let _ = ShareSheet::new()
                .set_title("Share this place")
                .add_url(map_link(lat, lon))
                .share();
            Ok(())
        }),
        // The note kept last, or nothing.
        native!(task "load_note" async |_cx| -> String {
            let reply = SecureStorage::new(APP_ID).get("note");
            Ok(async move {
                Ok(match reply.await {
                    Ok(Some(bytes)) => String::from_utf8(bytes).unwrap_or_default(),
                    _ => String::new(),
                })
            })
        }),
        // Keeps the note; whether it was kept.
        native!(task "save_note" async |_cx, text: String| -> bool {
            let reply = SecureStorage::new(APP_ID).set("note", text.as_bytes());
            Ok(async move { Ok(reply.await.is_ok()) })
        }),
    ],
    types: &[Here::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};

#[cfg(test)]
mod tests {
    use super::*;

    /// `natives.json` describes `NATIVES`; `BLESS=1 cargo test` writes it
    /// again after a change to the library.
    #[test]
    fn schema() {
        viso::native::check(NATIVES, "natives.json");
    }

    #[test]
    fn a_link_points_the_map_at_the_place() {
        assert_eq!(
            map_link(48.8584, 2.2945),
            "https://www.openstreetmap.org/?mlat=48.85840&mlon=2.29450#map=16/48.85840/2.29450"
        );
    }
}
```

这里用到三种函数：

| 函数 | 种类 | 原因 |
|---|---|---|
| `locate` | `task` | 请求授权、等待定位都要时间，所以函数体返回一个 future |
| `share_place` | `action` | 打开分享面板是立即返回的副作用 |
| `load_note`、`save_note` | `task` | 在 Linux 和 Android 上，凭据存储在自己的线程里应答 |

几点说明：

- 每个插件调用都返回 `Reply`，一个不需要 async 运行时的一次性 future。native 先发起调用，再在返回的 future 里 await 它。视图丢弃这个 task 时，future 和请求一起取消。
- `locate` 返回 `Result<Here, String>`：用户关闭了定位是预料之中的结果，不是故障，所以作为值返回，视图可以显示出来。
- `Here` derive 了 `NativeData` 并列在 `types` 里，于是成为 `.vs` 可读的 record：`here.lat`、`here.lon`。
- 没有某项服务的平台会在运行时返回 `ServiceError::Unsupported`，而不是编译失败，所以同一份代码可以构建到桌面、手机和 Web。

## 3. 写出 schema

`viso check` 和编辑器编译 `.vs` 时不构建 Rust，它们从 `natives.json` 读取库的接口。`schema` 测试会把这个文件和代码对比；加上 `BLESS=1` 运行就会写出它：

```bash
BLESS=1 cargo test -p trip_notes-core
```

在 CI 里不加 `BLESS` 运行同一个测试：有人改了 native 却忘了更新 schema 时，它就会失败。

## 4. 视图

现在视图可以 `import trip::{..}` 了。替换 `src/app.vs`：

```vs [src/app.vs]
import viso::i18n::tr
import trip::{Here, locate, share_place, load_note, save_note}

export component App {
    state here: Option<Here> = Option::None
    state problem = ""
    state draft = ""
    state saved = 0

    task find_me() -> Result<Here, String> {
        await locate()
    }

    task read_note(_saved: I64) -> Result<String, String> {
        Ok(await load_note())
    }

    task keep_note(text: String) -> Bool {
        await save_note(text)
    }

    computed located: Bool = match here {
        Option::Some(_) => true
        Option::None => false
    }

    resource note: Resource<String, String> {
        load = read_note(saved)
        key = saved
        policy = [ResourcePolicy::keep_latest]
    }

    action find() {
        problem = ""
        start find_me() as finding {
            policy = [TaskPolicy::keep_latest]
            success (spot) { here = Option::Some(spot) }
            error (message) { problem = message }
        }
    }

    action keep() {
        start keep_note(draft) as keeping {
            policy = [TaskPolicy::keep_latest]
            success (_ok) {
                draft = ""
                saved += 1
            }
        }
    }

    view {
        Column {
            width: fill
            height: fill
            padding: 24dp
            gap: 16dp
            background: theme.colors.background
            Text(tr("app.title")) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Row {
                gap: 8dp
                Button(tr("app.locate")) {
                    on click { find() }
                }
                Button(tr("app.share")) {
                    enabled: located
                    on click {
                        match here {
                            Option::Some(p) => { share_place(p.lat, p.lon) }
                            Option::None => {}
                        }
                    }
                }
            }
            match here {
                Option::Some(p) => {
                    Text(tr("app.here", lat: p.lat, lon: p.lon)) { color: theme.colors.foreground }
                }
                Option::None => {
                    Text(tr("app.nowhere")) { color: theme.colors.muted }
                }
            }
            if problem != "" {
                Text(problem) { color: theme.colors.error }
            }
            TextInput {
                width: fill
                placeholder: tr("app.note")
                semantics.label: tr("app.note")
                bind value <=> draft
                on submitted { keep() }
            }
            Button(tr("app.keep")) {
                enabled: draft != ""
                on click { keep() }
            }
            match note.state {
                ResourceState::ready(text) => {
                    Text(if text == "" { tr("app.empty") } else { text }) {
                        color: theme.colors.muted
                    }
                }
                _ => {
                    Text(tr("app.loading")) { color: theme.colors.muted }
                }
            }
        }
    }
}
```

以及它的文案：

```toml [i18n/en.toml]
[app]
title = "Trip notes"
locate = "Where am I?"
share = "Share"
here = "You are at {lat}, {lon}"
nowhere = "No position yet"
note = "A note for this trip"
keep = "Keep"
empty = "No note kept yet"
loading = "Loading…"
```

视图是这样使用这个库的：

- **Where am I?** 用 `start … as finding` 运行 `find_me`。`success` 拿到 task 返回的 `Result` 中的 `Ok` 值，`error` 拿到 `Err`，所以授权被拒会写进 `problem`。再按一次时，`keep_latest` 会取消仍在进行的请求，重新开始。
- **Share** 在有位置之后才可用，直接在处理函数里调用 `share_place` action。
- **笔记**是一个 `resource`：组件挂载时加载 `read_note(saved)`，之后 key `saved` 每变一次就重新加载。保存笔记会让 `saved` 加一，所以输入框下面显示的始终是存储里的内容。

先检查，再运行：

```bash
viso check
viso run
```

第一次点 **Where am I?** 会弹出系统的定位授权提示，上面写着你在 `Viso.toml` 里给的理由。保存一条笔记，退出后重新打开应用：笔记还在，是从 Keychain、Credential Manager、Secret Service 或 Android keystore 读回来的。

::: tip 在手机上
`viso run ios` 和 `viso run android` 会为真机或模拟器构建同一个应用；插件自动换成 CoreLocation、`UIActivityViewController`、Android 的定位服务等，你的代码不用改。见[移动端](/zh/guide/mobile)。
:::

## 5. 测试

上面的 `a_link_points_the_map_at_the_place` 测试检查 Rust 那一半。UI 测试检查应用显示的内容。创建 `tests/ui/start.tape`：

```text [tests/ui/start.tape]
# The app opens with no position and no note.
expect "No position yet"
expect "No note kept yet"
```

```bash
cargo test --workspace
viso test ui
```

多数插件还提供按脚本应答的 `mock`（`Geolocator::mock`、`SecureStorage::in_memory` 等），不经过真实的系统服务就能测试授权流程和出错路径。

## 回顾

| 概念 | 位置 |
|---|---|
| 把插件作为 Cargo 依赖 | `crates/core/Cargo.toml` |
| `[package.permissions]` | `Viso.toml` |
| `native!(task …)`、`native!(action …)`、`NativeData` | `crates/core/src/lib.rs` |
| `natives.json` 与 `BLESS=1` | `schema` 测试 |
| `import trip::{..}`、`task`、`start … as`、`resource` | `src/app.vs` |

## 下一步

- [插件目录](/zh/ecosystem/extensions)列出了每个插件和简短示例：HTTP、相机、蓝牙、推送通知、生物识别等。
- [Rust 集成](/zh/guide/rust-integration)完整介绍 native library，包括 capability 和仅限部分平台的 native。
- [异步任务](/zh/guide/async)讲解 task、resource 及其策略。
