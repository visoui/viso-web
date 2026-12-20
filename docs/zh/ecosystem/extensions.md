# 平台插件

`viso-ext` 仓库里是 Viso 的平台插件。每个插件是一个 Rust crate，用各平台自己的实现封装一项系统服务（HTTP、钥匙串、相机、GPS、推送……），对外只有一套 API。本页列出全部插件，并给出常用插件的用法。

怎样把插件加进 `Cargo.toml`、在 `Viso.toml` 里写权限、为 `.vs` 包装，见[生态概览](/zh/ecosystem/)。

## 插件目录 {#catalog}

平台缩写：**mac** macOS · **iOS** · **And** Android · **Win** Windows · **Lin** Linux 与 BSD · **Web** 浏览器。

### 网络与数据 {#network-and-data}

| Crate | 作用 | 平台 |
|---|---|---|
| `viso-net` | HTTP、WebSocket 与 WebTransport 客户端：base URL、拦截器、重试、JSON 与 ASUN body、multipart 上传、流式下载、取消、mock | mac · iOS · And · Win · Lin · Web |
| `viso-rtc` | WebRTC 通话：点对点连接，承载语音、视频和数据通道，可连其他应用和浏览器 | mac · iOS · And · Win · Lin · Web |
| `viso-livekit` | LiveKit 房间：经 LiveKit 服务器的多人通话、语音房和直播，可与使用 LiveKit 网页客户端的浏览器同房 | mac · iOS · And · Win · Lin · Web |
| `viso-secure-storage` | 把小块机密（token、密码、密钥）存进系统凭据库，按应用隔离 | mac · iOS · And · Win · Lin |
| `viso-connectivity` | 当前连接类型（Wi-Fi、蜂窝、以太网……）及变化监听 | mac · iOS · And · Win · Lin · Web |
| `viso-network` | 当前 Wi-Fi 的名称、BSSID、地址、子网掩码与网关 | mac · iOS · And · Win · Lin |
| `viso-dir` | 标准目录：配置、缓存、数据、文档、下载…… | mac · iOS · And · Win · Lin |
| `viso-background` | 应用挂起或关闭时由系统运行的后台任务 | iOS · And · mac（运行期间）· Web |
| `viso-push` | 推送通知：经 APNs、FCM、Web Push 获取设备 token、接收消息 | mac · iOS · And · Web |
| `viso-updater` | 桌面应用从签名的更新源自行更新：检查、下载、校验、替换已安装的应用、重启 | mac · Win · Lin |
| `viso-crash` | 崩溃报告：panic、原生崩溃、未捕获的 Objective-C 与 Java 异常、卡死，附带应用最近记下的几行；下次启动时发送，或交给应用处理 | mac · iOS · And · Win · Lin |
| `viso-iap` | 应用内购买：商品、购买、交易、恢复购买和订阅状态，附带交给服务端校验的凭证；StoreKit 2 与 Play Billing | mac · iOS · And |
| `viso-calendar` | 用户的日历和提醒事项：读取、新增、修改和删除事件（包括重复事件）和提醒事项；EventKit 与 CalendarContract | mac · iOS · And |
| `viso-sqlite` | 本地 SQLite 数据库：按 `user_version` 迁移、类型化的行和事务，每次调用都在数据库自己的线程上执行；rusqlite | mac · iOS · And · Win · Lin |

### 媒体与设备 {#media-and-devices}

| Crate | 作用 | 平台 |
|---|---|---|
| `viso-camera` | 核心 `CameraView` widget 背后的相机提供者 | mac · iOS · And · Win · Lin · Web |
| `viso-scanner` | 从相机画面或图片里读条码和二维码：格式、内容和四个角；带取景框和轮廓的 `CodeScanner`；用 Vision 和 rxing | mac · iOS · And · Win · Lin · Web |
| `viso-audio` | 音频设备、实时输出/输入流、音效与音乐混音器、录制为 WAV 或 AAC | mac · iOS · And · Win · Lin · Web |
| `viso-ble` | 低功耗蓝牙 central：扫描、连接、GATT 服务、读写与通知 | mac · iOS · And · Win · Lin |
| `viso-geolocator` | 单次定位、跟随设备的持续定位、上次位置、权限 | mac · iOS · And · Win · Lin · Web |
| `viso-sensors` | 加速度计、陀螺仪、磁力计、气压计（移动端）；环境光（And · Win · Lin） | iOS · And · Win · Lin |
| `viso-battery` | 电量、充电状态、省电模式及变化监听 | mac · iOS · And · Win · Lin |
| `viso-brightness` | 屏幕亮度：系统亮度、应用自己的亮度、保持屏幕常亮 | mac · iOS · And · Win · Lin · Web |
| `viso-device` | 设备与系统信息，每个平台一个结构体 | mac · iOS · And · Win · Lin |
| `viso-video` | 逐帧精确的视频解码，以及硬件编码，输出 H.264/HEVC 的 MP4 文件或 H.264/HEVC/AV1 的数据包流；VP8 流用软件解码 | mac · iOS · And · Win · Lin |
| `viso-screen-capture` | 把一个显示器或窗口作为 BGRA 帧流捕获 | mac · Win · Lin (X11) · Web |
| `viso-midi` | MIDI 端口：列出、打开、接收与发送 | mac · iOS · Win · Lin |
| `viso-xr-remote` | XR 头显远程渲染：桌面端绘制画面并串流，头显回传追踪数据 | 桌面端主机 · Lin / And 头显 |

### 系统界面 {#system-ui}

| Crate | 作用 | 平台 |
|---|---|---|
| `viso-share` | 系统分享面板，可分享文本、URL、文件 | mac · iOS · And · Win · Lin · Web |
| `viso-file-picker` | 原生打开/保存对话框、照片与视频选择器，不需要权限 | mac · iOS · And · Win · Lin · Web |
| `viso-call` | 系统通话界面：来电在锁屏响铃，显示在系统通话界面和通话记录里（CallKit、Telecom）；应用关闭时 VoIP 推送也能响铃 | iOS · And · mac · Win · Lin · Web |
| `viso-local-notification` | 显示、替换、撤回带按钮的本地通知，接收用户的响应，申请权限 | mac · iOS · And · Win · Lin · Web |
| `viso-home-widget` | 主屏小组件与实时活动：应用的小组件显示什么、何时显示，以及用户在锁屏和灵动岛上跟进的进行中事项（WidgetKit、ActivityKit、App Widget） | iOS · And |
| `viso-auth` | 生物识别：Touch ID、Face ID、Optic ID、Windows Hello、BiometricPrompt、fprintd、WebAuthn | mac · iOS · And · Win · Lin · Web |
| `viso-auth-web` | 通过系统托管的浏览器会话完成 OAuth 与 SSO | iOS |
| `viso-open` | 用对应的应用打开 URI（`https:`、`tel:`、`mailto:`、`file:`……） | mac · iOS · And · Win · Lin |
| `viso-print` | 经系统打印对话框打印 PDF | mac · iOS · And · Win · Lin · Web |
| `viso-pty` | 伪终端及其上运行的子进程，供终端视图使用 | mac · And · Win · Lin |
| `viso-hotkey` | 全局快捷键：无论键盘在哪个程序手里，应用都能收到；与其他程序冲突时会报告 | mac · Win · Lin（X11、Wayland portal） |

Web 视图（`viso-webview`）和 PDF 文档（`viso-pdf`）是随框架提供的 [extra](/zh/ecosystem/#extras)。

### 地图 {#maps}

| Crate | 作用 | 平台 |
|---|---|---|
| `viso-tiles` | 地图瓦片：PMTiles 与 MBTiles 归档（本地或 HTTP）、带磁盘缓存的 XYZ 服务、TileJSON、离线区域下载 | mac · iOS · And · Win · Lin · Web |
| `viso-map-nav` | 离线地点搜索、路线规划、逐向导航、海拔剖面 | 全平台（纯 Rust） |
| `viso-map-build` | 桌面命令行工具，从 OpenStreetMap 生成瓦片、搜索索引和路网 | 桌面 |

这三个插件与 `viso-map` extra 配合使用，见[地图](/zh/ecosystem/map)。

::: info 辅助 crate
`viso-common` 存放所有插件共用的类型：`Reply`、`ServiceError`、`ServiceResult`、`PermissionState`、`FileLocation`。各插件会重新导出自己用到的类型，所以一般不需要直接依赖它。`viso-android-env` 在 Android 上为插件提供 Java VM 和当前 Activity。Viso 的 Android 后端已经设置好它，插件不需要额外的初始化代码。
:::

平台缺少某项服务时，插件返回 `ServiceError::Unsupported`，不会编译失败。所以同一份代码可以在所有平台上构建，运行时再分支处理。

## viso-net

只需配置一次客户端，请求就会经由 URLSession、HttpURLConnection、libcurl、WinHTTP 或 `fetch` 发出。每个构建只包含本平台的后端，并直接使用系统的证书、代理、VPN 和 cookie。

```toml [Cargo.toml]
[dependencies]
viso-net = { version = "0.3", features = ["json"] }
```

`asun` 默认开启，`json` 提供基于 serde 的 JSON body。

```rust
use std::time::Duration;

let api = viso_net::Client::builder()
    .base_url("https://api.example.com/v1")
    .timeout(Duration::from_secs(15))
    .interceptor(viso_net::Retry::new(2))
    .on_request(|request| {
        request.headers.set("Authorization", format!("Bearer {}", token()));
        Ok(())
    })
    .build();

let users: Vec<User> = api.get("/users").query("page", 2).send().await?.json().await?;
api.post("/users").json(&new_user).send().await?;

let form = viso_net::Form::new().text("title", "Trip").file("photo", &path, "image/jpeg");
api.post("/photos").multipart(form).on_send(|sent, of| show(sent, of)).send().await?;
api.get("/backup").send().await?.save(&backup_path).await?;

let mut socket = api.websocket("/live").protocols(["v1"]).connect().await?;
socket.send("hello").await?;
```

非 2xx 状态码会以 `Error::Status` 失败，响应仍然可读。drop 掉 future 即取消请求。测试时用 `viso_net::Mock` 应答，不需要真实服务器。

### WebTransport

开启 `webtransport` feature 后可以建立 WebTransport 会话，走 HTTP/3，提供双向流、单向流和 datagram。浏览器里用页面自带的 `WebTransport`。其他平台的系统网络栈都没有 WebTransport，所以 crate 自带 QUIC，release 构建大约多 1.6 MiB；服务器证书按系统的信任来校验。

```toml [Cargo.toml]
[dependencies]
viso-net = { version = "0.3", features = ["webtransport"] }
```

```rust
let session = api.webtransport("/game").bearer(token()).connect().await?;

let (mut send, recv) = session.open_bi().await?;
send.write(b"join").await?;
send.finish()?;
let welcome = recv.read_to_end(64 << 10).await?;

session.send_datagram(&position)?;
while let Some(datagram) = session.receive_datagram().await? {
    show(datagram);
}
```

datagram 要么完整到达，要么丢失，顺序也不保证，适合发下一条就会覆盖上一条的状态，比如游戏里的位置。会话 clone 之后共用同一个连接：一个 task 读 datagram，另一个用 `accept_bi` 和 `accept_uni` 接服务器打开的流。会话关闭后，这些方法返回 `None`，发送会以 `Error::SessionClosed` 失败。对方 reset 的流会以 `Error::Reset` 失败，并带上错误码。

开发用的服务器如果是自签名证书，用 `.certificate_hash(hash)` 传入证书的 SHA-256 哈希。浏览器只接受有效期不超过两周的这类证书。浏览器不会发送 app 设置的请求头，会话被拒绝时也只报 `Error::Connect`。`Mock` 客户端不承载会话。

要在 `.vs` 里调用，把它包成一个需要 `network.http` 的 native task。下面摘自 OpenStreetMap 示例：

```rust [src/lib.rs]
native!(task "search" async |_cx, query: String, lat: f64, lon: f64, zoom: f64| -> Result<Vec<Place>, String> {
    Ok(async move { Ok(osm::search(query, lat, lon, zoom).await) })
})
.requires(&["network.http"]),
```

```toml [Viso.toml]
[package]
capabilities = ["network.http"]

[package.permissions]
network = "Loads the map and looks up places"
```

::: tip 提示
Android 的 release 构建只允许 HTTPS。dev 构建也允许明文 HTTP，方便连接本机上的服务器。
:::

## viso-rtc

通过 WebRTC 与另一个应用或浏览器建立点对点连接，承载语音、视频和数据通道。信令由你的应用负责，例如通过 `viso-net` 的 WebSocket 连到你自己的服务器：把一方的 offer 交给另一方，把 answer 传回来，再把双方陆续找到的 candidate 互相转交。

```toml [Cargo.toml]
[dependencies]
viso-rtc = "0.3"
```

```rust
use viso_rtc::{Delivery, Event, Peer};

let peer = Peer::new(Default::default())?;
let chat = peer.open_channel("chat", Delivery::Ordered)?;
signal.send(peer.create_offer().await?).await?;
peer.accept_answer(&signal.answer().await?).await?;

while let Some(event) = peer.next_event().await {
    match event {
        Event::Candidate(candidate) => signal.send(candidate).await?,
        Event::Channel(theirs) => read(theirs),
        Event::State(state) => show(state),
        _ => {}
    }
}
chat.send("hello").await?;
```

另一方调用 `accept_offer`，把返回的 answer 发回来，并把你的 candidate 交给 `add_candidate`。浏览器的 `RTCPeerConnection` 可以直接作为另一方：把它的 `candidate` 字符串交给 `add_candidate`，把你的 candidate 交给它的 `addIceCandidate`，并带上 `sdpMLineIndex: 0`。

`Delivery::Ordered` 按顺序送达每条消息，`Unordered` 每条消息一到就交付，`Unreliable` 每条消息只发一次、不重传。`send` 会等通道打开、等缓冲有空间。单条消息最大 256 KiB，与浏览器一致。最后一个 `Peer` 克隆被 drop 时通话关闭，并通知对方。

添加一条音轨即可发送语音，来源可以是麦克风，也可以是应用用 `push` 推入的采样：

```rust
use viso_rtc::{AudioSource, Event};

let mic = peer.add_audio(AudioSource::Microphone)?;
mic.set_muted(true);

// 在事件中：
Event::Audio(theirs) => show_speaking(theirs.level()),
```

对方的音轨一到就在设备上播放，多条混音输出。保留 `RemoteAudio` 就能对它静音、调音量，或用 `level()` 显示说话指示；调用 `read` 则改由你自己取声音，不再自动播放。语音以 48 kHz 的 Opus 发送，开启带内 FEC 和 DTX，平台支持时会做回声消除。抖动缓冲把延迟控制在略高于路径抖动的水平（20 到 200 ms 之间）：它会以听不出来的方式加快或放慢语音来贴合目标，丢包时做隐藏，或者用下一个包把它恢复出来。在本机回环上，说出的话约 60 ms 后就能听到。在 `[package.permissions]` 下声明 `microphone`，麦克风打开时会询问用户。通话建立后再添加的音轨会触发 `Event::NegotiationNeeded`。

语音码率随路径变化：对方报告丢包或排队变长时降低，最低 16 kbit/s；路径恢复后逐步回升，最高到 `Config::max_audio_bitrate`（默认 32 kbit/s，最多 64）。`peer.stats()` 每秒更新一次通话状况：往返时延、双向丢包、码率、抖动、抖动缓冲延迟、路径（两端各是本机地址、服务器反射地址还是中继地址，以及是否走 TCP）和编解码器。路径变好或变差时会发出 `Event::Quality`（`Good`、`Poor`、`Bad`），方便通话界面显示信号指示：

```rust
use viso_rtc::{Event, Quality};

Event::Quality(Quality::Bad) => show_banner("网络不佳"),
// ...
let stats = peer.stats();
if stats.path.is_some_and(|p| p.is_relayed()) { /* 经 TURN 中继 */ }
```

添加视频轨道来发送画面。开启 `camera` feature 后，`send_camera` 发送 `CameraView` 所显示的相机拍到的画面，预览和通话共用一次采集（在浏览器里则用 `getUserMedia` 为通话打开相机）；开启 `screen` 后，`send_screen` 通过 `viso-screen-capture` 共享某个显示器或窗口；也可以用 `push` 自己推送 NV12 或 BGRA 画面：

```toml [Cargo.toml]
[dependencies]
viso-rtc = { version = "0.3", features = ["camera"] }
```

```rust
use viso_rtc::{Event, VideoInput};

let camera = peer.add_video(VideoInput::Pictures)?;
let _feed = camera.send_camera(); // 通话期间一直持有

// 在事件里：
Event::Video(theirs) => showing = Some(theirs.show_as("far")),
```

```vs
CameraView { facing: CameraFacing::front }   // 预览，也是发出去的画面
Video { url: "live:far"; playing: true }      // 对方的画面
```

`show_as` 把对方的轨道显示在所有 `url` 为 `live:<名字>` 的 `Video` 里，只要你还持有它返回的 `Showing`。通话前就打开的视图会等这条轨道；下一次通话用同一个名字显示的轨道会接替它。画面与通话的声音同步显示。想自己绘制时，用 `RemoteVideo::frame` 逐帧取画面。

视频走双方共有的最好的编码：先 AV1，再 H.265，再 H.264，最后 VP8。每一方按从好到差的顺序提供自己能解码的编码，发送方从对方的列表里取第一个自己能编码的。AV1 和 H.265 只在平台有对应的硬件编码器时才算数；H.264 到处都能用（Constrained Baseline、Main 或 High，取对方偏好的那个）。所以两个方向用的编码可能不同。VP8 只收不发：在所有平台上用软件解码，供发 VP8 的浏览器使用，原生端从不发送。`Config::video_codecs` 可以缩小或重排这个列表，`peer.add_video_in(input, codecs)` 把单条轨道限定在其中几种。编解码由平台完成，有硬件就走硬件。带宽估计在语音拿走自己那份之后，分给各条视频轨道。相机轨道在链路变窄时降低分辨率，从 720p 一直降到 180p，帧率保持每秒 30 帧；链路宽裕几秒后再升回来。屏幕轨道保持尺寸以便文字清晰，改为降低帧率，最低每秒 2 帧。丢失的画面由接收方请求的关键帧修复。`set_muted(true)` 停止发送，但不移除轨道。在 `[package.permissions]` 下声明 `camera`。

对方停止发送某条轨道，或在原处换成另一条时，你持有的 `RemoteAudio` 或 `RemoteVideo` 的 `is_ended()` 变为 true，新轨道作为新的 `Event::Audio` 或 `Event::Video` 到来。

跨互联网通话需要服务器：STUN 告诉设备它的网络对外显示的地址，TURN 在双方无法直接互通时中继通话，支持 UDP 和 TCP。像浏览器的 `iceServers` 那样添加：

```rust
use viso_rtc::{Config, IcePolicy, IceServer, Peer};

let peer = Peer::new(
    Config::new()
        .ice_server(IceServer::new("stun:stun.example.com"))
        .ice_server(
            IceServer::new("turn:turn.example.com")
                .url("turn:turn.example.com?transport=tcp")
                .credentials("user", "secret"),
        ),
)?;
```

`IcePolicy::Relay` 让所有流量都走 TURN，对方永远拿不到设备自己的地址。`turns:`（基于 TLS 的 TURN）按系统校验网站的方式校验服务器证书。原生应用在 ARM64 和 x86-64 CPU 上支持 TLS；其他 CPU 上会改用该服务器的其他 URL。

五秒内收不到对方的任何数据，状态变为 `Disconnected`；超过 `Config::timeout`（默认 30 秒）则变为 `Failed`。路径断开或设备网络变化（比如 Wi-Fi 切到蜂窝）时，最初发起 offer 的一方会发出 `Event::NegotiationNeeded`。收到后重新调用 `create_offer`：这个 offer 会重启 ICE，通话随之找到新路径。也可以调用 `restart_ice()` 主动请求重启。

这个 crate 在自己的网络线程上运行自带的 WebRTC 协议栈，所以它的 future 不需要异步运行时。加密在 Apple 平台和 Windows 上用系统自带的，其他平台用纯 Rust 实现，所以任何目标都不需要 C 工具链。

在浏览器里，同一套 API 跑在浏览器自己的 `RTCPeerConnection` 上。浏览器异步生成 SDP，所以 `create_offer`、`accept_offer` 和 `accept_answer` 在所有平台上都是 async。麦克风通过 `getUserMedia` 打开并开启回声消除，你推送的画面会绘制到一个 canvas 上再发出去。对方的声音由每条轨道各自的 `<audio>` 元素播放，所以 Web 上 `read` 只会读到静音；`show_as` 和 `frame` 的用法与原生一致。浏览器按同样的顺序（AV1、H.265、H.264、VP8）提供它具备的编码，并发送对方列表里第一个它能发的。

## viso-livekit

[LiveKit](https://livekit.io) 服务器上的房间：多人通话、语音房和直播。`viso-rtc` 是两端点对点直连，房间则能容纳服务器允许的任意多位参与者：每位参与者的轨道只发一次，由服务器转发给其他人。客户端用 Rust 写在 `viso-rtc` 和 `viso-net` 之上，底下没有 LiveKit SDK，也没有 C 代码。

```toml [Cargo.toml]
[dependencies]
viso-livekit = { version = "0.3", features = ["camera"] }
```

```rust
use viso_livekit::{PublishOptions, RemoteTrack, Room, RoomEvent, RoomOptions};
use viso_rtc::AudioSource;

let room = Room::connect("wss://example.livekit.cloud", &token, RoomOptions::default()).await?;
let mic = room.publish_audio(AudioSource::Microphone, PublishOptions::default()).await?;

while let Some(event) = room.next_event().await {
    match event {
        RoomEvent::ParticipantJoined(who) => show_joined(&who.identity),
        RoomEvent::TrackSubscribed { track: RemoteTrack::Video(video), .. } => {
            showing = Some(video.show_as("speaker"));
        }
        RoomEvent::ActiveSpeakers(now) => show_speaking(&now),
        RoomEvent::Data(message) => chat(message.from, message.payload),
        RoomEvent::Disconnected(why) => break,
        _ => {}
    }
}
```

```vs
Video { url: "live:speaker"; playing: true }
```

token 是你的服务器签发的 JWT：写明房间和参与者、参与者能做什么，用 LiveKit 的 API secret 签名，所以 secret 要留在服务器上。测试和工具里可以开 `token` feature，用 `AccessToken` 生成。

房间事件包括：参与者加入、离开、改名或改 metadata；轨道发布、静音和撤回；谁在说话（最响的在前）；每位参与者的连接质量；数据；以及房间的 metadata。默认轨道一发布就订阅。用 `RoomOptions::default().auto_subscribe(false)` 加入，则只在调用 `room.set_subscribed(sid, true)` 时才订阅。订阅到的轨道就是 `viso-rtc` 的 `RemoteAudio` 或 `RemoteVideo`：声音在设备上播放，画面通过 `show_as` 显示在 `Video` 视图里，也可以用 `frame` 读取。用 `room.set_video_size(sid, width, height)` 告诉服务器视频显示的尺寸，发布方发多层时（浏览器开 simulcast 就是这样），服务器会发送合适的那一层。`room.set_track_enabled(sid, false)` 暂停一条轨道，服务器随即停止发送。

声音可以来自麦克风或你推送的采样；视频可以来自相机（`send_camera`）、共享屏幕（`send_screen`）或你推送的画面，由平台编码成本机能发、服务器也接受的最好的编码：先 AV1，再 H.265（仅限硬件编码器），最后 H.264。AV1 或 H.265 的轨道会把 H.264 声明为备用编码。有解码不了首选编码的参与者订阅时，服务器会要备用编码，画面就会再编一份 H.264。没人接收的那份编码会暂停。`RoomOptions::default().video_codecs([VideoCodec::H264])` 可以缩小这个列表，发布和订阅都受它约束。`set_muted` 会通知其他参与者；`unpublish` 把轨道撤出房间。`room.send_data(payload, DataOptions::default())` 发给所有人，可靠且有序。加 `.lossy()` 则每条消息只发一次，`.to(identity)` 指定接收的参与者，`.topic(..)` 给消息打标签。

连接断开时，无论是信令还是媒体，房间都会自己恢复：先发出 `ConnectionState::Reconnecting`，重新打开信令、重启 ICE，保留原有的轨道和订阅，再发出 `ConnectionState::Connected`。会话无法恢复时，房间发出带原因的 `RoomEvent::Disconnected`，由你重新加入。

使用 LiveKit 网页客户端（`livekit-client`）的浏览器不用改设置就能同房：它们默认发布的 VP8 在所有平台上用软件解码。H.264 也到处都能用（`publishDefaults: { videoCodec: "h264" }`），AV1 和 H.265 在设备能解码时可用。也可以发布 AV1，并把 H.264 设为备用（`backupCodec: { codec: "h264" }`，`livekit-client` 只有在 `dynacast: true` 时才会用它）。声音和数据无需改动。

本客户端也能在浏览器里运行：那里的 peer connection 就是浏览器自己的（经 `viso-rtc` 的 Web 后端），房间在页面的事件循环上驱动，所以同一份代码在 Web 构建里也能入房。

## viso-call

让应用的通话像系统自带的电话一样响铃和显示：锁屏上、系统通话界面里、系统通话记录里都有。用户在那里的操作（接听、拒接、挂断、静音、保持、拨号盘）会以 `CallEvent` 回到应用。这个插件只负责响铃和显示，声音和视频走 `viso-rtc` 或 `viso-livekit`。

```rust
use viso_call::{CallEvent, CallId, Calls, Config, EndReason, Handle, IncomingCall};

// 放在应用的 `new` 里，这样推送带来的来电也能收到。
let calls = Calls::new(Config::new("Chat"));
let mut events = calls.events();

// 信令说有来电：交给系统响铃。
let id = CallId::new();
calls
    .report_incoming(IncomingCall::new(id.clone(), Handle::generic("ada")).name("Ada"))
    .await?;
loop {
    match events.next().await {
        CallEvent::Answered(id) => {
            join_room(&id).await;
            calls.connected(&id)?;
        }
        CallEvent::AudioStarted => start_sound(),
        CallEvent::AudioStopped => stop_sound(),
        CallEvent::Declined(_) | CallEvent::Missed(_) | CallEvent::Ended(_) => break,
        _ => {}
    }
}
// 对方挂断了。
calls.end(&id, EndReason::RemoteEnded);
```

把你知道的通话状态告诉系统：来电（`report_incoming`）、去电（`start_outgoing`）、正在接通或已接通（`connecting`、`connected`）、对方结束（`end`）。应用自己的按钮走 `answer`、`hang_up`、`set_muted`、`set_held`，系统界面就能保持同步。每个变化只到一次，顺序合理：通话不再响铃后的接听会被丢弃，响铃时结束会报成 `Declined`。收到 `AudioStarted` 时打开通话音频，收到 `AudioStopped` 时关闭。

应用没在运行时，来电也可以经推送到达：推送一到系统就响铃，应用起来后 `CallEvent::Pushed` 会带着推送的 JSON 告诉它。服务器把通话放在 `viso_call` 下：

```json
{"viso_call": {"id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
               "handle": "ada", "kind": "generic", "name": "Ada", "video": false},
 "room": "…"}
```

| 平台 | 响铃方式 | 推送 |
|---|---|---|
| iOS | CallKit：系统通话界面、锁屏、最近通话 | PushKit VoIP 推送（`calls.push_token()`） |
| Android | Telecom（自管理通话）加全屏来电通知 | FCM 数据消息，经 `viso-push` |
| macOS · Linux | 带接听、拒接按钮的紧急通知 | 应用自己的 |
| Windows · Web | 不带按钮的紧急通知，通话由应用自己显示 | 应用自己的 |

iOS 上由 CallKit 激活音频会话，`viso-audio` 的流会等它激活。从最近通话或联系人回拨会以 `CallEvent::Dial` 到达。Android 上通话期间有前台服务保住应用和它的麦克风、摄像头，接听会在锁屏之上打开应用；应用没起来结束它时，推送来的来电最多响一分钟，然后以 `Missed` 到达。桌面和 Web 上通知只负责响铃：通话由应用自己显示，停止响铃后通知就撤回。

插件自带 iOS 的 VoIP 与音频后台模式和推送 entitlement，以及 Android 的 Telecom 权限与服务。应用在 `[package.permissions]` 下写上 `microphone`（视频通话再加 `camera`）。测试时用 `Calls::mock`，它立即执行请求并扮演用户。

## viso-secure-storage

数据存放位置：macOS 与 iOS 是钥匙串，Windows 是凭据管理器，Linux 是 Secret Service，Android 是 Android keystore。每个调用都返回 `Reply`。

```rust
use viso_secure_storage::SecureStorage;

let storage = SecureStorage::new("com.example.notes");
storage.set("token", b"s3cr3t").await?;
let token: Option<Vec<u8>> = storage.get("token").await?;
storage.remove("token").await?;
```

包装给 `.vs` 用：

```rust [src/lib.rs]
use viso::native::{NativeLibrary, native};
use viso_secure_storage::SecureStorage;

pub static NATIVES: &[&NativeLibrary] = &[&VAULT];

const APP_ID: &str = "com.example.notes";

static VAULT: NativeLibrary = NativeLibrary {
    path: "vault",
    version: 1,
    functions: &[
        // Whether a sign-in token is kept.
        native!(task "signed_in" async |_cx| -> bool {
            let reply = SecureStorage::new(APP_ID).get("token");
            Ok(async move { Ok(matches!(reply.await, Ok(Some(_)))) })
        }),
    ],
    types: &[],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

```vs [src/app.vs]
import vault::{signed_in}

export component Account {
    state known = false

    task check() -> Bool {
        await signed_in()
    }

    action refresh() {
        start check() as checking {
            success (yes) { known = yes }
        }
    }

    view {
        Column {
            gap: 8dp
            Button("Check sign-in") {
                on click { refresh() }
            }
            Text(if known { "Signed in" } else { "Signed out" })
        }
    }
}
```

值应该尽量小（Windows 凭据最多 2560 字节）。在 Web 上所有调用都返回 `Unsupported`。测试可以用 `SecureStorage::in_memory(..)`。

## viso-camera

核心已经提供 `CameraView` widget，这个插件负责供给画面，底层是 AVCaptureSession、Camera2、Media Foundation、GStreamer 或 `getUserMedia`。画面直接从采集时所在的内存交给 GPU。在应用运行前安装一次：

```rust [src/main.rs]
fn main() {
    viso_camera::install();
    viso::run::<Camera>();
}
```

```toml [Viso.toml]
[package.permissions]
camera = "Shows what the camera sees"
```

```vs [src/camera.vs]
export component Camera {
    state playing = true
    state back = false
    state shown = false

    view {
        Column {
            width: 100%
            gap: 8dp
            CameraView {
                facing: if back { CameraFacing::back } else { CameraFacing::front }
                width: 100%
                height: 480dp
                bind playing <=> playing
                on loaded(size) { shown = true }
                semantics.label: "The camera's picture"
            }
            Row {
                gap: 8dp
                Button(if playing { "Pause" } else { "Play" }) {
                    on click { playing = !playing }
                }
                Button(if back { "Front camera" } else { "Back camera" }) {
                    on click { back = !back }
                }
                Text(if shown { "Capturing" } else { "Opening the camera" })
            }
        }
    }
}
```

`viso_camera::tap` 把正在播放的相机拍到的每一帧在 CPU 上借给你的代码，视图照常显示；`viso-rtc` 的 `send_camera` 就是用它把相机画面送进通话。macOS、iOS、Windows 和 Web 上给 BGRA 行（Web 上从页面显示的画面读回），Linux 上给 NV12 平面或 BGRA 行，Android 10 及以上给 NV12 平面。想要画面多久，就持有返回的 `Tap` 多久。

暂停时释放相机，播放时重新申请。`viso_camera::permission()` 与 `request_permission()` 可以提前查询或申请权限。`CameraView` 的全部属性见 [widget 参考](/zh/reference/widgets#cameraview)。

## viso-scanner

扫条码和二维码：可以边拍边读相机画面，也可以读一张图片。每个 `Code` 带格式、内容和它在画面里的四个角。Apple 平台用 Vision（`VNDetectBarcodesRequest`）读；Android、Windows、Linux 和 Web 用 rxing（ZXing 的纯 Rust 移植）读，不需要 Play 服务或 ML Kit。

在 `.vs` 里，`CodeScanner`（`dsl` feature）显示相机画面，带取景框，并给看到的每个码画上轮廓；每个码进入视野时报告一次：

```toml [Cargo.toml]
viso-scanner = { version = "0.3", features = ["dsl"] }
```

```vs [src/scan.vs]
export component Scan {
    state found = "Point the camera at a code"
    state scanning = true

    view {
        Column {
            CodeScanner {
                formats: ["qr", "ean_13"]
                playing: scanning
                width: 320dp
                height: 320dp
                on scanned(code) {
                    found = "{code.format}: {code.text}"
                    scanning = false
                }
            }
            Text(found)
            Button("Scan again") {
                on click { scanning = true }
            }
        }
    }
}
```

| 属性 | 含义 |
|---|---|
| `formats` | 要读的格式名：`qr`、`micro_qr`、`data_matrix`、`aztec`、`pdf417`、`ean_13`、`ean_8`、`upc_a`、`upc_e`、`code_128`、`code_39`、`code_93`、`codabar`、`itf`、`databar`、`databar_expanded`；不写就读全部 |
| `facing` | 用哪个相机，默认后置 |
| `playing` | 设为 `false` 会释放相机并停止扫描 |
| `viewfinder` | 设为 `false` 隐藏取景框，此时整个画面里的码都会读 |
| `mirror` | 与 `CameraView` 的同名属性相同 |

同一个码离开视野超过一秒后才会再次报告。`import viso::scanner::{scan_file}` 可以读图片文件里的码。相机由 `viso-camera` 提供，在应用启动时安装，并在 `Viso.toml` 里声明 `camera` 权限。

在 Rust 里，`Scanner::start(Options::new().formats(&[Format::Qr]))` 读所有已打开且在播放的相机的画面，`next().await` 返回最新的一次扫描。正在读一帧时来的新帧会直接跳过，所以扫描永远不会落后于相机。`read(&picture, formats)` 读内存里的画面，`read_image(bytes, formats)` 在单独的线程里读图片文件。Web 上在页面线程里读，每秒最多五帧，长边最多 800 像素。

## viso-geolocator

底层是 CoreLocation、Android 的 `LocationManager`（不依赖 Play 服务）、WinRT、GeoClue2 或 `navigator.geolocation`。

```rust
use viso_geolocator::{Geolocator, LocationAccuracy, LocationSettings, PermissionState};

let geolocator = Geolocator::new();
if geolocator.request_permission().await? != PermissionState::Granted {
    return Ok(());
}
let here = geolocator.current_position(LocationAccuracy::High).await?;
println!("{}, {} within {} m", here.latitude, here.longitude, here.accuracy);

// Every move of 10 m or more, until the watch is dropped.
let mut watch = geolocator.watch_position(LocationSettings {
    accuracy: LocationAccuracy::BestForNavigation,
    distance_filter: 10.0,
});
while let Some(report) = watch.next().await {
    if let Ok(position) = report {
        println!("moved to {}, {}", position.latitude, position.longitude);
    }
}
```

做成返回 record 的 `.vs` task：

```rust [src/lib.rs]
use viso::native::{NativeData, NativeLibrary, native};
use viso_geolocator::{Geolocator, LocationAccuracy, PermissionState};

#[derive(Debug, Clone, Copy, PartialEq, NativeData)]
#[native(path = "geo::Here")]
pub struct Here {
    pub lat: f64,
    pub lon: f64,
    pub accuracy: f64,
}

static GEO: NativeLibrary = NativeLibrary {
    path: "geo",
    version: 1,
    functions: &[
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
    ],
    types: &[Here::TYPE],
    traits: &[],
    derives: &[],
    widgets: &[],
    session: None,
};
```

在 `[package.permissions]` 下写上 `location`。`distance_between` 和 `bearing_between` 计算两个坐标之间的距离和方位角，测试时可以用 `Geolocator::mock` 按脚本给出定位结果。

## viso-share

```rust
use viso_share::ShareSheet;

ShareSheet::new()
    .set_title("Share")
    .set_subject("Trip notes")
    .add_text("Shared from a Viso app")
    .add_url("https://viso.im/")
    .add_file_with_mime_type(path, "text/plain")
    .share()?;
```

| 平台 | 实现 |
|---|---|
| macOS · iOS | `NSSharingServicePicker` · `UIActivityViewController` |
| Android | Android Sharesheet（`ACTION_SEND`） |
| Windows | WinRT Share UI |
| Linux | XDG desktop portal，不可用时退回 `xdg-open` |
| Web | `navigator.share`，只支持文本和 URL，且只能在点击或按键处理器中调用 |

包装成 `.vs` action 的写法见[生态概览](/zh/ecosystem/#use-a-plugin-from-vs)。

## viso-file-picker

```rust
use viso_file_picker::FileDialog;

let picked = FileDialog::new()
    .set_title("Open a video")
    .pick_video()
    .await?;
// picked.contents: the bytes; picked.location: a path, a content:// URI, or none.
```

`pick_file`、`pick_files`、`pick_image`、`pick_video`、`pick_image_or_video` 和 `save_data` 覆盖常见的对话框，`add_filter` 和 `set_mime_type` 用来限定可选的文件。在 Web 上要从点击处理器里打开选择器。[视频播放器示例](https://github.com/visoui/viso/tree/main/examples/video-player)把它包成了 `.vs` task。

## viso-push

```rust
use viso_push::{Config, Firebase, Push};

let push = Push::new();
let mut messages = push.messages();
let config = Config::new()
    .firebase(Firebase {
        project_id: "notes-1234".into(),
        app_id: "1:123456789012:android:0123456789abcdef".into(),
        api_key: "AIza…".into(),
        sender_id: "123456789012".into(),
    })
    .vapid_key("BN4GvZtEZiZuqFJiLNpT1Bc…");
let token = push.register(&config).await?;
// Send `token` to your server, which pushes to it.
let message = messages.next().await;
if message.is_opened() {
    // The user tapped its notification.
}
```

| 平台 | 服务 | Token |
|---|---|---|
| iOS · macOS | APNs | 十六进制的设备 token |
| Android | 经 Google Play 服务的 FCM（不需要 Firebase SDK） | FCM 注册 token |
| Web | 浏览器的推送服务 | JSON 形式的订阅 |

插件自带 APNs entitlement、`remote-notification` 后台模式、Android receiver 与权限，以及 Web service worker 脚本，Viso 打包时会把它们合并进来。要在应用启动完成前创建 `Push`，这样才能收到启动应用的那条通知。显示通知前要用 `viso-local-notification` 申请权限。测试时可以用 `Push::mock` 投递消息。

消息的数据里带 `link` 时，用户点开通知就用这个链接打开应用，冷启动和运行中都一样。链接和[应用打开的其他链接](/zh/guide/navigation#deep-links)一样送到 `Application::on_open_url` 和 `.vs` 里的 `on open_url`，推送和网页链接走同一套路由：

```json
{"aps": {"alert": {"title": "Ann", "body": "Lunch?"}}, "link": "myapp://chat/42"}
```

在 `.vs` 里用推送：打开插件的 `dsl` feature（`viso-push = { version = "0.3", features = ["dsl"] }`），再导入 `viso::push`：

```vs
import viso::push::{PushMessage, register, next_message, field}

export component Inbox {
    state last: Option<PushMessage> = None

    task signup() -> Result<String, String> {
        await register(Some("BN4G…"), None)
    }

    task follow(seen: I64) -> PushMessage {
        await next_message(seen)
    }

    action watch(seen: I64) {
        start follow(seen) as following {
            success (m) { last = Some(m); watch(m.number) }
        }
    }

    effect begin {
        transaction {
            watch(0)
            start signup() as signing {
                success (token) { /* 发给服务器 */ }
            }
        }
    }

    view {
        Text(last?.title ?? "没有消息")
    }
}
```

`register(vapid_key, firebase)` 的第一个参数是 Web 用的服务器 VAPID 公钥，第二个是 Android 用的 Firebase 项目：`Some(firebase(project_id, app_id, api_key, sender_id))`，值取自 `google-services.json`。`next_message(seen)` 等到编号大于 `seen` 的第一条消息；最新的 64 条会保留，所以每个视图都能收到每一条。`PushMessage` 有 `number`、`title`、`body`、`link`、`opened` 和 `data`，用 `field(m, key)` 读取一个数据字段。无头测试里用 `viso_push::dsl::use_push(Push::mock(&mock))` 换成 mock。

Android 上把 `link` 放在 FCM 消息的 `data` 里。Web 上，链接和页面同源时页面会跳过去：只有 `#` 片段不同的链接送到正在运行的应用，其他链接会加载那个页面。消息本身照样进 `messages()`，标为已点开。

消息指定的图片会显示在通知里：数据里的 `image`，或 FCM 的 `notification.image`，必须是 `https` 地址。

```json
{"aps": {"alert": {"title": "Ann", "body": "Look"}, "mutable-content": 1}, "image": "https://example.com/beach.jpg"}
```

iOS 上要打开插件的 `images` feature（`features = ["images"]`），它会给应用加一个通知服务扩展 `VisoNotificationService`。`aps` 里带 `"mutable-content": 1` 的推送，系统会先交给它：它下载图片、作为附件挂上；下载失败或超时，通知就不带图显示。FCM 的 `fcm_options.image` 也认。真机构建要在 [`extension_profiles`](/zh/guide/packaging#ios-app-extensions) 里加一个 `<bundle_id>.VisoNotificationService` 的 provisioning profile。Android 自己下载图片（最多 5 MB、8 秒内），展开通知时显示。Web 上，支持通知图片的浏览器（Chrome）会显示。macOS 不显示图片。

## viso-ble

```rust
use viso_ble::{Bluetooth, ScanFilter};

let bt = Bluetooth::new();
bt.start_scan(ScanFilter::default()).await?;
let _sub = bt
    .watch_scan_results(|r| println!("found {:?} ({} dBm)", r.platform_name, r.rssi))
    .await?;
```

`bt.device(id)` 得到的 `Device` 支持 `connect`、`discover_services`、`read_characteristic`、`write_characteristic`、`set_notify` 配合 `watch_characteristic`、`read_rssi` 和 `read_battery_level`。持有 `Subscription` 期间推送会一直送达。`request_mtu`、`create_bond`、`remove_bond` 仅限 Android。在 `[package.permissions]` 下写上 `bluetooth`，Android 权限由插件自带。

## viso-local-notification

```rust
use viso_local_notification::{Notification, Notifier, PermissionState};

let notifier = Notifier::new("Notes");
if notifier.request_permission().await? == PermissionState::Granted {
    notifier
        .notify(Notification::new("reminder", "Stand-up", "In five minutes"))
        .await?;
}
notifier.withdraw("reminder");
```

相同的 id 会替换已有的通知。macOS 与 iOS 上，只有从 bundle 启动的应用才能发通知，单独的可执行文件会返回 `Unsupported`，不会崩溃。

通知可以带按钮，`notifier.responses()` 告诉你用户怎么处理了它：点开、选了某个按钮，或者划掉。

```rust
use viso_local_notification::{Notification, Response};

let mut responses = notifier.responses();
notifier
    .notify(
        Notification::new("call", "Ada", "Incoming call")
            .foreground_action("answer", "Answer")
            .action("decline", "Decline")
            .urgent(true),
    )
    .await?;
match responses.next().await {
    Response::Action { action, .. } if action == "answer" => answer(),
    Response::Action { .. } | Response::Dismissed { .. } => decline(),
    Response::Opened { .. } => show_call(),
}
```

`foreground_action` 会把应用切到前台，普通的 `action` 不会。macOS、iOS 和 Linux 会显示按钮；Windows 和 Web 只回报点开和划掉；Android 目前显示不带按钮的通知。紧急通知在苹果系统上是 time-sensitive（只有带 `com.apple.developer.usernotifications.time-sensitive` entitlement 的应用才能穿透专注模式），在 Linux 上是 critical，在 Web 上会一直留着。

## viso-home-widget

主屏小组件与实时活动（Live Activity），应用不用写一行 Swift 或 Kotlin。插件自带的小组件显示一个标题、一个大号数值和其下的一行字，背景可以是纯色，也可以是任意 PNG：应用画好的图表、一张照片都行；点一下用一个链接打开应用。iOS 上用 WidgetKit 与 ActivityKit，Android 上用 App Widget 与常驻通知。

```rust
use std::time::{Duration, SystemTime};
use viso_home_widget::{Activities, ActivityState, Color, Content, Dismissal, Timeline, Widgets, TEMPLATE};

let widgets = Widgets::new();
let midnight = SystemTime::now() + Duration::from_secs(3 * 3600);
let timeline = Timeline::now(
    Content::new().title("Steps").value("8 214").background(Color::rgb(0x1E, 0x88, 0xE5)),
)
.then(midnight, Content::new().title("Steps").value("0"));
widgets.set_timeline(TEMPLATE, &timeline).await?;

let activities = Activities::new();
let id = activities
    .start("Order 1042", &ActivityState::new("Out for delivery").value("3 stops").progress(0.6))
    .await?;
activities.end(&id, Some(&ActivityState::new("Delivered")), Dismissal::Default).await?;
```

| 调用 | 作用 |
|---|---|
| `show(content)`、`set_timeline(kind, timeline)`、`clear(kind)` | 小组件显示什么、从何时起显示；系统到点自己切到下一条，不用唤醒应用 |
| `placed()`、`request_pin()`、`reload(kind)` | 用户主屏上放了哪些小组件；请 Android 启动器放一个；让它们重画 |
| `start(name, state)`、`update(id, state)`、`end(id, last, dismissal)`、`running()` | 实时活动：标题、数值、一行字、进度或到结束时刻的倒计时、强调色、链接 |

iOS 16.2 起，应用会带上 `VisoWidget` 扩展，由打包器从插件编译。小组件有主屏的三种尺寸和锁屏的三种尺寸。应用与扩展共用一个由 Viso 命名的 App Group。真机构建时，用 `[package.ios] extension_profiles` 里的 profile 给扩展签名（见 [iOS app extension](/zh/guide/packaging#ios-app-extensions)）。实时活动显示在锁屏和灵动岛上。

Android 上的小组件是用户可以调整大小的 App Widget。实时活动是一条带进度条或计时器的常驻通知，Android 16 QPR1 起系统可能把它提升为状态栏上的胶囊。它需要通知权限，用 `viso-local-notification` 申请。活动结束后，通知默认再留四小时；也可以选 `Immediately` 立即撤掉，或者用 `At` 留到某个时刻。

想要自己样式的小组件，可以关掉插件自带的，时间线照样用这个插件设置：
- iOS 上用 `default-features = false`；
- Android 上把 bool 资源 `viso_widget_enabled` 设为 `false`。

然后由应用自己的小组件读取插件写下的 JSON：iOS 上在 App Group 里，Android 上在 SharedPreferences 里。格式见插件的 README。

`.vs` 里，`viso::home_widget` 库（`dsl` feature）提供 `show_widget`、`clear_widget`、`placed_widgets`、`pin_widget`、`start_activity`、`update_activity`、`end_activity` 和 `running_activities`。颜色写作 `#RRGGBB` 或 `#RRGGBBAA`，时间是自 epoch 起的毫秒数。测试时用 `Widgets::mock` 与 `Activities::mock`，所有数据都留在内存里。

## viso-crash

崩溃报告。在 `main` 里最先调用 `install`，之后的每次崩溃都会在应用的数据目录里留下一份报告，之后某次启动时发到你的服务器，或交给应用自己处理。

```rust
fn main() {
    viso_crash::install(
        viso_crash::Config::new().send_to("https://crash.example.com/notes"),
    );
    viso::run::<App>();
}
```

| 崩溃 | 报告里有什么 |
|---|---|
| Rust panic | 消息、位置、线程和回溯；能捕获原生崩溃的平台上还有一份 minidump |
| 原生崩溃 | 桌面上是所有线程的 minidump；iOS 和 Android 上是系统的记录：MetricKit 的诊断或 tombstone，以及崩溃线程的调用帧 |
| 未捕获的异常 | macOS、iOS 上的 Objective-C 异常，Android 上的 Java 异常：名称、原因和调用栈 |
| 卡死 | Android 的 ANR 及其 traces，或 MetricKit 记录的卡死 |

每份报告还带有应用版本、用 `breadcrumb` 记下（或开启 `log` feature 后经 `log` 输出）的最近 50 行，以及用 `set_tag` 设置的标签。报告以 multipart 表单发送，minidump 放在 `upload_file_minidump` 字段，Breakpad、Crashpad 和 Sentry 的服务端都读这个字段。`Crashes::send_all(url)` 由应用决定何时发送（比如用户同意之后），`Crashes::reports()` 列出所有报告。调用帧要用 `viso package` 在每个安装包旁边保留的符号文件来还原，见[调试符号](/zh/guide/packaging#debug-symbols)。

桌面上原生崩溃由一个监视进程写出，也就是应用自己的程序再启动一次，所以 `install` 必须最先调用。iOS 通过 MetricKit 在之后某次启动时告知崩溃。Android 11 及以上会记录原生崩溃和 ANR，在下次启动时读取。Web 上不保存报告。在 `.vs` 里，`viso::crash` 库（`dsl` feature）提供 `reports`、`send`、`discard`、`breadcrumb` 和 `set_tag`。

## viso-calendar

用户的日历和提醒事项：用户授权后，可以读取日历事件和提醒事项，也可以新增、修改和删除。Apple 平台用 EventKit，Android 用日历 provider（`CalendarContract`）。

```rust
use std::time::{Duration, SystemTime};
use viso_calendar::{Alarm, Event, Kind, Span, Store, When};

let store = Store::new();
if store.request_permission(Kind::Events).await?.is_granted() {
    let now = SystemTime::now();
    let week = store.events(now, now + Duration::from_secs(7 * 86_400), &[] as &[&str]).await?;
    let start = now + Duration::from_secs(3600);
    let mut event = Event::new("Dentist", When::at(start, start + Duration::from_secs(1800)));
    event.alarms.push(Alarm::minutes_before(30));
    store.save_event(&event, Span::This).await?;
}
```

| 调用 | 返回 |
|---|---|
| `permission(kind)`、`request_permission(kind)` | 用户对 `Kind::Events` 或 `Kind::Reminders` 的授权状态；还没决定时，request 会询问用户 |
| `calendars(kind)` | 每个 `Calendar`：名称、颜色、所属账户、是否可写、是否为默认日历 |
| `events(from, to, calendars)` | 两个时刻之间的事件；重复事件的每次发生都单独列出 |
| `save_event(event, span)`、`remove_event(event, span)` | 新增事件（`id` 为空），或修改、删除已有事件；对重复事件的某一次发生，`Span::This` 只改这一次，`Span::Future` 改这一次及之后各次 |
| `reminders(filter, calendars)`、`save_reminder(r)`、`remove_reminder(r)` | Apple 的提醒事项：未完成、已完成或全部；可设截止日期或时刻、优先级、完成时间 |

事件的 `When` 可以是某个时区里两个时刻之间的一段时间，也可以是整天（`Day`）。`Recurrence` 支持按天、周、月、年重复，可以设间隔、星期几和结束条件。`Recurrence` 表达不了的规则，只要修改事件时没有改动重复设置，就会原样保留。在 Android 上，本地日历里的事件，或者还没同步过的新事件，单独修改某一次发生时，这一次会脱离原系列，成为一个独立事件，因为日历 provider 只认服务器上已有的系列的例外。Android 没有提醒事项。Windows、Linux 和 Web 没有日历，所有调用都返回 `Unsupported`。在 `[package.permissions]` 里声明 `calendars` 和 `reminders`。

在 `.vs` 里，`viso::calendar` 库（`dsl` feature）提供 `request_permission`、`calendars`、`events`、`save_event`、`remove_event`、`reminders`、`save_reminder` 和 `remove_reminder`。时间都是自 epoch 起的毫秒数，`now()` 读取当前的墙上时间。`.vs` 不能自己构造原生记录，所以用 `new_event`、`edit_event`、`set_alarms`、`set_repeat`、`new_reminder`、`edit_reminder` 和 `set_completed` 来构造。测试里用 `Store::mock`，把日历存在内存里。

## viso-sqlite

本地 SQLite 数据库，存成应用数据目录下的一个文件。每次调用都在数据库自己的线程上执行，稍后返回结果，界面不会等磁盘。SQLite 用的是 rusqlite，从 C 源码编进应用，所以各个平台上的版本都一样。

```rust
use viso_sqlite::{Database, FromRow, Result, Row, params};

struct Note {
    id: i64,
    title: String,
}

impl FromRow for Note {
    fn from_row(row: &Row<'_>) -> Result<Self> {
        Ok(Note { id: row.get("id")?, title: row.get("title")? })
    }
}

let db = Database::open("notes.db", &[
    "CREATE TABLE note (id INTEGER PRIMARY KEY, title TEXT NOT NULL)",
    "ALTER TABLE note ADD COLUMN done INTEGER NOT NULL DEFAULT 0",
])
.await?;
db.insert("INSERT INTO note (title) VALUES (?)", params!["Groceries"]).await?;
let notes: Vec<Note> = db.query("SELECT id, title FROM note ORDER BY id", params![]).await?;
```

| 调用 | 返回 |
|---|---|
| `Database::open(path, migrations)`、`Database::in_memory(migrations)` | 迁移到最后一版的数据库：应用 `databases/` 目录下的文件，或者测试用的内存数据库 |
| `execute(sql, params)`、`insert(sql, params)`、`execute_batch(sql)` | 改动的行数；新行的 id；无 |
| `query::<T>(sql, params)`、`query_one::<T>(sql, params)` | 读成 `T` 的所有行；第一行（可能没有） |
| `transaction(body)` | body 的返回值。返回 `Ok` 就提交，返回 `Err` 或 panic 就回滚 |

`user_version` 记录数据库做过几次迁移。`open` 会把缺的迁移逐个执行，每个都在单独的事务里，所以同一次迁移不会执行两遍，失败的迁移也会让数据库保持原样。行可以读成实现了 `FromRow` 的自定义类型，也可以读成 `(String, Option<i64>)` 这样的元组，或者 `i64` 这样的单列类型。每个文件在进程里有一个写连接和一个读连接，用 WAL 模式、打开外键约束，并缓存预编译语句。只读的 `query` 在读连接上执行，不会排在进行中的写操作后面，能看到它之前已经返回的所有写入。其他用法可以通过 `Database::call` 直接拿 rusqlite 的连接。Web 上所有调用都返回 `Unsupported`。

`.vs` 里，`viso::sqlite` 库（`dsl` feature）提供 `open`、`execute`、`insert`、`execute_many`、`query` 和 `query_one` 这几个 task，用路径指定数据库。参数是 `Value`，比如 `Value::text(title)`、`Value::int(3)`。`Row` 的列用 `text`、`int`、`real`、`is_null` 按下标读取。

## viso-iap

App Store（StoreKit 2）和 Google Play（Play Billing）上的应用内购买。应用启动时创建 `Store` 并调用 `transactions()`：续订、家长批准、在别的设备上的购买，以及之前没有完成的交易，都从这里来。

```rust
use viso_iap::{Options, Outcome, Store};

let store = Store::new();
let mut transactions = store.transactions();
let products = store.products(&["coins.100", "pro.monthly"]).await?;
if let Outcome::Purchased(transaction) = store.purchase("coins.100", &Options::new()).await? {
    // 你的服务端先向商店校验 `transaction.proof`，再发放商品。
    store.consume(&transaction).await?;
}
```

| 调用 | 返回 |
|---|---|
| `products(ids)` | 商店卖给这个用户的每个 `Product`：类型、名称、按用户货币显示的 `price.display`，订阅还有周期和优惠 |
| `purchase(id, options)` | `Outcome::Purchased(transaction)`，或 `Outcome::Pending`（Ask to Buy、到账慢的付款，之后从交易流里来）；用户取消时为 `Cancelled` |
| `finish(t)`、`consume(t)` | 告诉商店应用已经发放：用户保留的东西用 `finish`，用完可以再买的用 `consume` |
| `entitlements()`、`restore()` | 用户现在拥有的东西；`restore` 会先把设备上的副本和商店同步，用于「恢复购买」按钮 |
| `subscriptions(ids)` | 每个订阅的 `Status`：有效、宽限期、扣款重试、已过期、已撤销 |

该由服务端做的校验，插件一律不做：每个 `Transaction` 都带着 `Proof`，即 App Store 签名的 JWS 或 Google Play 的购买 token，服务端向商店校验通过后才发放。Google Play 上三天内没有完成的购买会被退款。

Android 上插件的 `android/maven.txt` 声明了 Play Billing，Viso 会把它下载进 APK（见 [Android 库](/zh/guide/packaging#android-libraries)），Play 商店需要已登录。Apple 平台上插件的 Swift 部分用 Xcode 编译；用到它的 macOS 应用需要 macOS 12。在 `.vs` 里，`viso::iap` 库（`dsl` feature）提供 `products`、`purchase`、`finish`、`consume`、`entitlements`、`restore`、`subscriptions`、`next_transaction` 和 `owns`；测试里用 `Store::mock` 按商品目录应答。

## 其他插件速览 {#other-plugins-at-a-glance}

| Crate | 入口 |
|---|---|
| `viso-audio` | `viso_audio::play(&Config::default(), \|frames\| ..)`、`capture(..)`、`Mixer`、`Sound`、`record(..)`、`request_permission()`；通话的 `routes()` 与 `set_route(&route)`（听筒、扬声器、耳机） |
| `viso-auth` | `Authenticator::new().availability()`、`.authenticate("unlock your notes")`、`Prompt::new(..).biometrics_only()` |
| `viso-background` | `viso_background::tasks! { "com.example.sync" => sync }`、`Scheduler::new().schedule(&Request::new(..).every(..))` |
| `viso-battery` | `Battery::new().level()`、`.state()`、`.is_in_power_save_mode()`、`.watch_state(..)` |
| `viso-brightness` | `Brightness::new().system()`、`.set_application(1.0)`、`.keep_awake(true)`、`.watch_system()` |
| `viso-connectivity` | `Connectivity::new().check()`、`.watch(..)` |
| `viso-device` | `device_info()` → `DeviceInfo::{Android, Ios, MacOs, Linux, Windows}` |
| `viso-dir` | `BaseDirs::new()`、`UserDirs::new()`、`ProjectDirs` |
| `viso-network` | `NetworkInfo::new().wifi_name()`、`.wifi_ip()`、`.wifi_gateway_ip()`……（系统不给时返回 `Ok(None)`） |
| `viso-midi` | `inputs()`、`outputs()`、`open_input(&port, ..)`、`open_output(&port)`，测试用 `Loopback` |
| `viso-open` | `Uri::new("tel:+86 123 456 789").open()` |
| `viso-print` | `PrintJob::new(pdf).title("Invoice").print()`、`is_supported()` |
| `viso-pty` | `spawn(&Command::new("bash"), cols, rows)` → 可写入、调整大小、结束的 `Pty`，以及用来读取的 `Output` |
| `viso-hotkey` | `Hotkeys::new().register(Hotkey::primary(Key::Space).shift(), "Show the launcher")` → 得到 id，或 `HotkeyError::Taken`；`.presses()`；`Hotkey::try_from(shortcut)` 从 `HotkeyEditor` 录到的组合键转换（`viso` feature）；`.vs` 里的 `viso::hotkey` 接受 `KeyChord`（`dsl` feature） |
| `viso-screen-capture` | `sources()`、`start(&source, CaptureOptions, on_frame)`、`request_permission()` |
| `viso-sensors` | `watch_accelerometer(SensorInterval::NORMAL, \|e\| ..)`、`watch_gyroscope`、`watch_light`…… |
| `viso-video` | `VideoDecoder::open(path)`、`.seek(..)`、`.next_frame()`；`VideoEncoder::create(..)`、`.push(picture, pts)`；`StreamEncoder::set_bitrate(..)` |
| `viso-updater` | `Updater::from_build()?.check().await` → `Some(update)`；`update.download_with(\|got, of\| ..)`、`.install()`、`.restart()`；`.vs` 里的 `viso::updater`（`dsl` feature） |
| `viso-xr-remote` | 桌面端 `RemoteHost::bind(addr)`，头显端 `RemoteClient` |

各 crate 的文档写有各平台的细节，比如最低 Android API 26、所需 entitlement、没有桌面 session bus 时的行为。有几个 crate 带默认开启的 `desktop` feature，用于 Linux 的 D-Bus 服务；没有 session bus 的嵌入式板子上可以关掉它。
