# Platform plugins

The `viso-ext` repository holds Viso's platform plugins. Each one is a Rust crate that wraps an OS service (HTTP, the keychain, the camera, GPS, push…) behind one API, using each platform's own implementation. This page lists them all and shows how to use the ones you'll reach for most.

See [Ecosystem](/ecosystem/) for adding a plugin to `Cargo.toml`, naming its permissions in `Viso.toml`, and wrapping it for `.vs`.

## Catalog

Platforms: **mac** macOS · **iOS** · **And** Android · **Win** Windows · **Lin** Linux and the BSDs · **Web** the browser.

### Network and data

| Crate | What it does | Platforms |
|---|---|---|
| `viso-net` | HTTP, WebSocket and WebTransport client: base URL, interceptors, retries, JSON and ASUN bodies, multipart uploads, streamed downloads, cancellation, mocks | mac · iOS · And · Win · Lin · Web |
| `viso-rtc` | Calls over WebRTC: peer connections carrying voice, video and data channels, to other apps and browsers | mac · iOS · And · Win · Lin · Web |
| `viso-livekit` | LiveKit rooms: group calls, voice rooms and live streams through a LiveKit server, shared with browsers on LiveKit's web client | mac · iOS · And · Win · Lin · Web |
| `viso-secure-storage` | Small secrets (tokens, passwords, keys) in the OS credential store, scoped to the app | mac · iOS · And · Win · Lin |
| `viso-connectivity` | Current connection types (Wi-Fi, cellular, ethernet…) and a watch for changes | mac · iOS · And · Win · Lin · Web |
| `viso-network` | The Wi-Fi network's name, BSSID, addresses, subnet mask and gateway | mac · iOS · And · Win · Lin |
| `viso-dir` | Standard directories: config, cache, data, documents, downloads… | mac · iOS · And · Win · Lin |
| `viso-background` | Background tasks the OS runs while the app is suspended or closed | iOS · And · mac (while running) · Web |
| `viso-push` | Push notifications: the device token and incoming messages over APNs, FCM and Web Push | mac · iOS · And · Web |
| `viso-updater` | Self-updates for desktop apps from a signed feed: check, download, verify, replace the installed app, restart | mac · Win · Lin |
| `viso-crash` | Crash reports: panics, native crashes, uncaught Objective-C and Java exceptions and hangs, with the last lines the app kept; sent at a later launch or handed to the app | mac · iOS · And · Win · Lin |
| `viso-iap` | In-app purchases: products, purchases, transactions, restores and subscription status, with the proof the app's server checks; StoreKit 2 and Play Billing | mac · iOS · And |
| `viso-calendar` | The user's calendars and reminders: read, add, change and remove events, repeating ones too, and reminders; EventKit and CalendarContract | mac · iOS · And |
| `viso-sqlite` | A local SQLite database: migrations by `user_version`, typed rows and transactions, each call on the database's own thread; rusqlite | mac · iOS · And · Win · Lin |

### Media and devices

| Crate | What it does | Platforms |
|---|---|---|
| `viso-camera` | The camera provider behind the core `CameraView` widget | mac · iOS · And · Win · Lin · Web |
| `viso-scanner` | Barcodes and QR codes from the camera or an image: format, text and corners; a `CodeScanner` with a viewfinder and outlines; Vision and rxing | mac · iOS · And · Win · Lin · Web |
| `viso-audio` | Audio devices, realtime output and input streams, a mixer for sounds and music, recording to WAV or AAC | mac · iOS · And · Win · Lin · Web |
| `viso-ble` | Bluetooth Low Energy central: scan, connect, GATT services, read, write and notify | mac · iOS · And · Win · Lin |
| `viso-geolocator` | One position fix, a watch that follows the device, the last known fix, permission | mac · iOS · And · Win · Lin · Web |
| `viso-sensors` | Accelerometer, gyroscope, magnetometer and barometer (mobile); ambient light (And · Win · Lin) | iOS · And · Win · Lin |
| `viso-battery` | Battery level, charging state, power-save mode, and a watch for changes | mac · iOS · And · Win · Lin |
| `viso-brightness` | Screen brightness: the system's level, an app-only level, and keeping the screen awake | mac · iOS · And · Win · Lin · Web |
| `viso-device` | Device and OS information, with a struct per platform | mac · iOS · And · Win · Lin |
| `viso-video` | Frame-accurate video decoding, and hardware encoding to H.264/HEVC MP4 files or H.264/HEVC/AV1 packet streams; VP8 streams decoded in software | mac · iOS · And · Win · Lin |
| `viso-screen-capture` | A display or a window as a stream of BGRA frames | mac · Win · Lin (X11) · Web |
| `viso-midi` | MIDI ports: list, open, receive and send | mac · iOS · Win · Lin |
| `viso-xr-remote` | Remote rendering to an XR headset: frames drawn on a desktop, streamed, with the headset's tracking sent back | desktop host · Lin / And headset |

### System UI

| Crate | What it does | Platforms |
|---|---|---|
| `viso-share` | The system share sheet, with text, URLs and files | mac · iOS · And · Win · Lin · Web |
| `viso-file-picker` | Native open and save dialogs, plus photo and video pickers. No permission needed | mac · iOS · And · Win · Lin · Web |
| `viso-call` | The system's call UI: calls ring on the lock screen and show in the system's call screen and log (CallKit, Telecom); VoIP pushes ring them while the app is closed | iOS · And · mac · Win · Lin · Web |
| `viso-local-notification` | Show, replace and withdraw local notifications with action buttons, hear the user's responses, and ask permission | mac · iOS · And · Win · Lin · Web |
| `viso-home-widget` | Home-screen widgets and Live Activities: what the app's widget shows and when, and something under way the user follows from the Lock Screen and the Dynamic Island (WidgetKit, ActivityKit, app widgets) | iOS · And |
| `viso-auth` | Biometric checks: Touch ID, Face ID, Optic ID, Windows Hello, BiometricPrompt, fprintd, WebAuthn | mac · iOS · And · Win · Lin · Web |
| `viso-auth-web` | OAuth and SSO through a system-managed browser session | iOS |
| `viso-open` | Open a URI (`https:`, `tel:`, `mailto:`, `file:`…) in the app that handles it | mac · iOS · And · Win · Lin |
| `viso-print` | Print a PDF through the OS print dialog | mac · iOS · And · Win · Lin · Web |
| `viso-pty` | A pseudo-terminal and the child process on it, for terminal views | mac · And · Win · Lin |
| `viso-hotkey` | Global hotkeys the app hears whatever program has the keyboard; a conflict with another program is reported | mac · Win · Lin (X11, Wayland portal) |

The web view (`viso-webview`) and PDF documents (`viso-pdf`) are [extras](/ecosystem/#extras) that ship with the framework.

### Maps

| Crate | What it does | Platforms |
|---|---|---|
| `viso-tiles` | Map tiles from PMTiles and MBTiles archives (on disk or over HTTP), XYZ servers with a disk cache, TileJSON, offline region downloads | mac · iOS · And · Win · Lin · Web |
| `viso-map-nav` | Offline place search, routing, turn-by-turn navigation and elevation profiles | all (pure Rust) |
| `viso-map-build` | A desktop command that builds tiles, a search index and a routing graph from OpenStreetMap | desktop |

These three work with the `viso-map` extra. See [Maps](/ecosystem/map).

::: info Helper crates
`viso-common` holds the types every plugin shares: `Reply`, `ServiceError`, `ServiceResult`, `PermissionState` and `FileLocation`. Each plugin re-exports what it uses, so you rarely depend on it directly. `viso-android-env` gives plugins the Java VM and the current Activity on Android. Viso's Android backend sets it up, so plugins work without any setup code.
:::

A plugin answers `ServiceError::Unsupported` where a platform lacks the service. It never fails to compile, so one codebase builds everywhere and you branch at run time.

## viso-net

One client, configured once, sends requests through URLSession, HttpURLConnection, libcurl, WinHTTP or `fetch`. Each build carries only its own platform's backend and gets the system's certificates, proxies, VPN and cookies.

```toml [Cargo.toml]
[dependencies]
viso-net = { version = "0.3", features = ["json"] }
```

`asun` is on by default. `json` adds serde JSON bodies.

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

A non-2xx status fails with `Error::Status` and leaves the response there to read. Dropping the future cancels the request. `viso_net::Mock` answers tests without a server.

### WebTransport

The `webtransport` feature adds WebTransport sessions over HTTP/3: streams both ways, streams one way, and datagrams. In the browser it uses the page's own `WebTransport`. No other platform's network stack has one, so everywhere else the crate carries QUIC itself, which adds about 1.6 MiB to a release build, and trusts servers as the system does.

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

A datagram arrives whole or not at all, in any order, so it suits state the next one replaces, such as positions in a game. Clones of a session share it: one task can read datagrams while another takes the streams the server opens with `accept_bi` and `accept_uni`. Once the session closes, those return `None` and sending fails with `Error::SessionClosed`. A stream the other side resets fails with `Error::Reset` and its code.

For a dev server with a self-signed certificate, pass the certificate's SHA-256 hash with `.certificate_hash(hash)`. The browser accepts such a certificate only if it is valid for at most two weeks. The browser sends none of the app's headers and reports a refused session only as `Error::Connect`. A `Mock` client does not carry sessions.

To call it from `.vs`, wrap it in a native task that needs `network.http`. This one is from the OpenStreetMap example:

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

::: tip
Android release builds only allow HTTPS. Dev builds also allow plain HTTP, so you can reach a server on your machine.
:::

## viso-rtc

A peer-to-peer connection to another app or a browser over WebRTC, carrying voice, video and data channels. Your app does the signaling, for example over a `viso-net` WebSocket to your own server: it passes one side's offer to the other, the answer back, and each side's candidates as they are found.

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

The other side calls `accept_offer`, sends back the answer it returns, and passes your candidates to `add_candidate`. A browser's `RTCPeerConnection` works as the other side: pass its `candidate` strings to `add_candidate`, and pass yours to its `addIceCandidate` with `sdpMLineIndex: 0`.

`Delivery::Ordered` delivers every message in order, `Unordered` delivers every message as soon as it arrives, and `Unreliable` sends each message once and never resends it. `send` waits for the channel to open and for buffer room. A message can be up to 256 KiB, the same as in browsers. Dropping the last clone of a `Peer` closes the call and tells the other side.

Add a track to send voice, from the microphone or from samples your app pushes with `push`:

```rust
use viso_rtc::{AudioSource, Event};

let mic = peer.add_audio(AudioSource::Microphone)?;
mic.set_muted(true);

// Among the events:
Event::Audio(theirs) => show_speaking(theirs.level()),
```

The other side's tracks play on the device as they arrive, mixed together. Keep the `RemoteAudio` to mute it, change its volume, or show a speaking indicator from `level()`; call `read` to take the sound yourself instead of playing it. Voice is sent as Opus at 48 kHz with in-band FEC and DTX, and echo is cancelled where the platform supports it. A jitter buffer keeps the delay just above the path's jitter, between 20 and 200 ms: it speeds up or slows down speech imperceptibly to stay on target, and conceals a lost packet or recovers it from the next one. On loopback, a voice is heard about 60 ms after it's spoken. Name `microphone` under `[package.permissions]`; the user is asked when the microphone opens. A track added after the call is set up emits `Event::NegotiationNeeded`.

The voice bitrate follows the path: it drops when the other side reports loss or a growing queue, down to 16 kbit/s, and climbs back as the path clears, up to `Config::max_audio_bitrate` (32 kbit/s by default, at most 64). `peer.stats()` reports how the call is doing, updated every second: round trip, loss in each direction, bitrates, jitter, the jitter buffer delay, the path (whether each end is a host, server-reflexive, or relayed address, and whether it goes over TCP), and the codecs. `Event::Quality` fires when the path gets better or worse (`Good`, `Poor`, `Bad`), so the call UI can show a signal indicator:

```rust
use viso_rtc::{Event, Quality};

Event::Quality(Quality::Bad) => show_banner("Poor connection"),
// ...
let stats = peer.stats();
if stats.path.is_some_and(|p| p.is_relayed()) { /* through TURN */ }
```

Add a video track to send pictures. With the `camera` feature, `send_camera` sends what the camera shown by a `CameraView` captures, so the preview and the call share one capture; in the browser it opens the camera for the call with `getUserMedia`. With `screen`, `send_screen` shares a display or window through `viso-screen-capture`. Otherwise push NV12 or BGRA pictures yourself with `push`:

```toml [Cargo.toml]
[dependencies]
viso-rtc = { version = "0.3", features = ["camera"] }
```

```rust
use viso_rtc::{Event, VideoInput};

let camera = peer.add_video(VideoInput::Pictures)?;
let _feed = camera.send_camera(); // keep it for the call

// Among the events:
Event::Video(theirs) => showing = Some(theirs.show_as("far")),
```

```vs
CameraView { facing: CameraFacing::front }   // the preview, and what is sent
Video { url: "live:far"; playing: true }      // the other side
```

`show_as` shows the other side's track in every `Video` whose `url` is `live:<name>`, for as long as you keep the `Showing` it returns. A view opened before the call waits for the track, and the next call's track shown under the same name replaces it. Pictures are shown in step with the call's sound. To draw them yourself, take each one with `RemoteVideo::frame`.

Video goes in the best codec both sides share: AV1, then H.265, then H.264, then VP8. Each side offers the codecs it decodes, best first, and the sender picks the first of the other side's that it can encode. AV1 and H.265 count only where the platform has a hardware encoder for them; H.264 works everywhere (Constrained Baseline, Main or High, whichever the other side prefers). So each direction may use a different codec. VP8 is receive-only: it is decoded in software on every platform, for browsers that send it, and never sent natively. `Config::video_codecs` narrows or reorders the list, and `peer.add_video_in(input, codecs)` limits one track to some of it. Encoding and decoding are the platform's, in hardware where it has it. The bandwidth estimate is shared among the video tracks after the voice takes its share. A camera track lowers its resolution as the path narrows, from 720p down to 180p, keeping 30 frames a second, and raises it again once the path has had room for a few seconds. A screen track keeps its size so text stays sharp, and lowers its frame rate instead, down to 2 a second. A lost picture is repaired by a keyframe the receiver asks for. `set_muted(true)` stops sending without removing the track. Name `camera` under `[package.permissions]`.

When the other side stops sending a track, or sends another one in its place, the `RemoteAudio` or `RemoteVideo` you hold reports `is_ended()`, and a replacement arrives as a new `Event::Audio` or `Event::Video`.

Calls across the internet need servers: STUN tells the device the address its network shows the world, and TURN relays the call where neither side can reach the other directly, over UDP or TCP. Add them as a browser's `iceServers`:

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

`IcePolicy::Relay` sends everything through TURN, so the other side never learns the device's own addresses. `turns:` (TURN over TLS) checks the server's certificate as the system checks a website's. Native apps carry TLS on ARM64 and x86-64 CPUs; on other CPUs a server's other URLs are used instead.

If nothing arrives from the other side for five seconds, the state becomes `Disconnected`; once `Config::timeout` (30 seconds by default) passes, it becomes `Failed`. When the path is lost or the device's networks change, for example Wi-Fi to cellular, the side that made the first offer emits `Event::NegotiationNeeded`. Answer it with a new `create_offer`: the offer restarts ICE and the call finds a new path. You can also ask for a restart yourself with `restart_ice()`.

The crate runs its own WebRTC stack on its own network thread, so its futures don't need an async runtime. It uses the system's crypto on Apple platforms and Windows and pure Rust elsewhere, so no C toolchain is needed on any target.

In the browser, the same API runs on the browser's own `RTCPeerConnection`. The browser makes descriptions asynchronously, which is why `create_offer`, `accept_offer` and `accept_answer` are async on every target. The microphone opens through `getUserMedia` with echo cancellation, and pictures you push are drawn into a canvas the call sends. The other side's sound plays through an `<audio>` element per track, so `read` returns silence on the web; `show_as` and `frame` work as they do natively. The browser offers its codecs in the same order, AV1, H.265, H.264, VP8, of those it has, and sends the first of the other side's that it can.

## viso-livekit

Rooms on a [LiveKit](https://livekit.io) server: group calls, voice rooms and live streams. Where `viso-rtc` connects two sides peer to peer, a room holds as many participants as the server allows. Each participant sends its tracks once, and the server forwards them to the others. The client is written in Rust on `viso-rtc` and `viso-net`, with no LiveKit SDK or C code underneath.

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

The token is a JWT your server issues. It names the room and the participant, says what the participant may do, and is signed with your LiveKit API secret, so keep the secret on your server. For tests and tools, the `token` feature builds one with `AccessToken`.

Room events cover participants joining, leaving, and changing their name or metadata; tracks being published, muted and unpublished; who is speaking, loudest first; each participant's connection quality; data; and the room's metadata. By default, tracks are subscribed to as soon as they're published. Join with `RoomOptions::default().auto_subscribe(false)` to subscribe only when you call `room.set_subscribed(sid, true)`. A subscribed track is a `viso-rtc` `RemoteAudio` or `RemoteVideo`: its sound plays on the device, and its pictures show in a `Video` view through `show_as` or can be read with `frame`. Call `room.set_video_size(sid, width, height)` with the size a video is shown at, and the server sends the layer that fits when the publisher sends several (as browsers do with simulcast). `room.set_track_enabled(sid, false)` pauses a track so the server stops sending it.

Publish sound from the microphone or from samples you push. Publish video from the camera (`send_camera`), a shared screen (`send_screen`), or pictures you push. The platform encodes the video in the best codec this device sends and the server accepts: AV1, then H.265 (hardware encoders only), then H.264. A track in AV1 or H.265 names H.264 as its backup. When a participant who can't decode the first codec subscribes, the server asks for the backup, and the pictures are encoded in H.264 as well. Each encoding pauses while nobody receives it. `RoomOptions::default().video_codecs([VideoCodec::H264])` narrows the list, for publishing and subscribing alike. `set_muted` tells the other participants; `unpublish` takes the track out of the room. `room.send_data(payload, DataOptions::default())` sends to everyone, reliably and in order. Add `.lossy()` to send each message only once, `.to(identity)` to address particular participants, and `.topic(..)` to label the message.

When the connection drops, whether the signal or the media, the room resumes by itself. It emits `ConnectionState::Reconnecting`, reopens the signal, restarts ICE, and keeps its tracks and subscriptions, then emits `ConnectionState::Connected`. If the session can't be resumed, the room emits `RoomEvent::Disconnected` with the reason, and you join again.

Browsers on LiveKit's web client (`livekit-client`) can share the room as they are: their default, VP8, is decoded in software on every platform. H.264 works everywhere too (`publishDefaults: { videoCodec: "h264" }`), while AV1 and H.265 work where the device decodes them. Alternatively, publish AV1 with H.264 as the backup (`backupCodec: { codec: "h264" }`, which `livekit-client` only honors with `dynacast: true`). Their sound and data need no changes.

The client runs in the browser too. Its peer connections there are the browser's own, through `viso-rtc`'s web backend, and the room is driven on the page's event loop, so the same code joins from a web build.

## viso-call

Your app's calls ring and show as the device's own: on the lock screen, in the system's call screen and in its call log. What the user does there (answer, decline, hang up, mute, hold, the keypad) comes back to the app as a `CallEvent`. The plugin only rings and shows calls; the sound and video go through `viso-rtc` or `viso-livekit`.

```rust
use viso_call::{CallEvent, CallId, Calls, Config, EndReason, Handle, IncomingCall};

// In the app's `new`, so a call a push rang is heard.
let calls = Calls::new(Config::new("Chat"));
let mut events = calls.events();

// Your signaling says a call comes in: the system rings it.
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
// The other side hung up.
calls.end(&id, EndReason::RemoteEnded);
```

Tell the system what you know of each call: one coming in (`report_incoming`), one you place (`start_outgoing`), one reaching the other side or connected (`connecting`, `connected`), one the other side ended (`end`). Your own buttons go through `answer`, `hang_up`, `set_muted` and `set_held`, so the system's screen stays in step. Each change arrives once and in order: an answer to a call no longer ringing is dropped, and ending a call while it rings is reported as `Declined`. Open the call's audio on `AudioStarted` and close it on `AudioStopped`.

A call can also arrive by push while the app isn't running. The system rings it as the push arrives, and `CallEvent::Pushed` tells the app once it's up, with the push's JSON. Your server puts the call under `viso_call`:

```json
{"viso_call": {"id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
               "handle": "ada", "kind": "generic", "name": "Ada", "video": false},
 "room": "…"}
```

| Platform | Rings with | Pushes |
|---|---|---|
| iOS | CallKit: the system's call screen, the lock screen, Recents | PushKit VoIP pushes (`calls.push_token()`) |
| Android | Telecom (self-managed calls) and a full-screen call notification | FCM data messages, through `viso-push` |
| macOS · Linux | an urgent notification with Answer and Decline | your app's own |
| Windows · Web | an urgent notification without buttons; the app shows the call | your app's own |

On iOS, CallKit activates the audio session, and `viso-audio` streams wait until it does. A call back from Recents or a contact arrives as `CallEvent::Dial`. On Android, a foreground service keeps the app, its microphone and camera running during a call, and answering opens the app over the lock screen. A pushed call rings for at most a minute while the app isn't up to end it, and then arrives as `Missed`. On the desktop and the web, the notification only rings: your app shows the call, and the notification is withdrawn once the call stops ringing.

The plugin carries the VoIP and audio background modes and the push entitlement for iOS, and the Telecom permissions and services for Android. Name `microphone` (and `camera` for video calls) under `[package.permissions]`. `Calls::mock` carries out requests at once and plays the user, for tests.

## viso-secure-storage

Keeps a value in the Keychain on macOS and iOS, the Credential Manager on Windows, the Secret Service on Linux, and the Android keystore. Every call returns a `Reply`.

```rust
use viso_secure_storage::SecureStorage;

let storage = SecureStorage::new("com.example.notes");
storage.set("token", b"s3cr3t").await?;
let token: Option<Vec<u8>> = storage.get("token").await?;
storage.remove("token").await?;
```

Wrapped for `.vs`:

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

Values should stay small (a Windows credential holds at most 2560 bytes). On the web every call answers `Unsupported`. `SecureStorage::in_memory(..)` is a store for tests.

## viso-camera

The core already has the `CameraView` widget. This plugin provides the pictures, using AVCaptureSession, Camera2, Media Foundation, GStreamer or `getUserMedia`. Frames reach the GPU in the memory they were captured into. Install it once before the app runs:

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

`viso_camera::tap` lends your code each picture a playing camera captures, on the CPU, while the views keep showing it; `viso-rtc`'s `send_camera` uses it to send the camera into a call. It hands BGRA rows on macOS, iOS, Windows and the web (read back from the picture the page shows), NV12 planes or BGRA rows on Linux, and NV12 planes on Android 10 and later. Keep the returned `Tap` for as long as you want pictures.

Pausing releases the camera, and playing asks for it again. `viso_camera::permission()` and `request_permission()` let you check or ask ahead of time. See [`CameraView`](/reference/widgets#cameraview) for all its properties.

## viso-scanner

Barcodes and QR codes, read from the camera's pictures as they are captured or from an image. Each `Code` comes with its format, its text and its four corners in the picture. Apple platforms read with Vision (`VNDetectBarcodesRequest`). Android, Windows, Linux and the web read with rxing, a pure-Rust port of ZXing, so no Play services or ML Kit are needed.

In `.vs`, `CodeScanner` (`dsl` feature) shows the camera with a viewfinder and an outline round each code it sees, and reports each code once as it comes into view:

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

| Property | Meaning |
|---|---|
| `formats` | the formats to read, by name: `qr`, `micro_qr`, `data_matrix`, `aztec`, `pdf417`, `ean_13`, `ean_8`, `upc_a`, `upc_e`, `code_128`, `code_39`, `code_93`, `codabar`, `itf`, `databar`, `databar_expanded`; none reads every one |
| `facing` | the camera, back unless set |
| `playing` | `false` releases the camera and stops scanning |
| `viewfinder` | `false` hides the viewfinder; codes are then read across the whole picture |
| `mirror` | as on a `CameraView` |

A code is reported again only after it has been out of view for a second. `import viso::scanner::{scan_file}` reads the codes in an image file. The camera comes from `viso-camera`, installed as the app starts, with the `camera` permission in `Viso.toml`.

From Rust, `Scanner::start(Options::new().formats(&[Format::Qr]))` reads the pictures of every camera that is open and playing, and `next().await` answers the newest scan. A picture that arrives while another is being read is skipped, so scans never fall behind the camera. `read(&picture, formats)` reads a picture in memory, and `read_image(bytes, formats)` reads an image file on a thread of its own. On the web the reading runs on the page's thread, five pictures a second at most 800 texels across.

## viso-geolocator

CoreLocation, Android's `LocationManager` (no Play services), WinRT, GeoClue2 or `navigator.geolocation`.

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

As a `.vs` task returning a record:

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

Name `location` under `[package.permissions]`. `distance_between` and `bearing_between` compute distance and bearing between two coordinates, and `Geolocator::mock` scripts fixes for tests.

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

| Platform | Shown through |
|---|---|
| macOS · iOS | `NSSharingServicePicker` · `UIActivityViewController` |
| Android | the Android Sharesheet (`ACTION_SEND`) |
| Windows | the WinRT Share UI |
| Linux | the XDG desktop portal, with `xdg-open` as a fallback |
| Web | `navigator.share`. Text and URLs only, and only from a click or key handler |

The [overview](/ecosystem/#use-a-plugin-from-vs) shows it wrapped as a `.vs` action.

## viso-file-picker

```rust
use viso_file_picker::FileDialog;

let picked = FileDialog::new()
    .set_title("Open a video")
    .pick_video()
    .await?;
// picked.contents: the bytes; picked.location: a path, a content:// URI, or none.
```

`pick_file`, `pick_files`, `pick_image`, `pick_video`, `pick_image_or_video` and `save_data` cover the common dialogs. `add_filter` and `set_mime_type` narrow what can be picked. On the web, open the picker from a click handler. The [video player example](https://github.com/visoui/viso/tree/main/examples/video-player) wraps it as a `.vs` task.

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

| Platform | Service | Token |
|---|---|---|
| iOS · macOS | APNs | the device token, in hex |
| Android | FCM through Google Play services (no Firebase SDK) | the FCM registration token |
| Web | the browser's push service | the subscription, as JSON |

The plugin carries the APNs entitlement, the `remote-notification` background mode, the Android receiver and permissions, and the web service-worker script, and Viso merges them into your package. Create the `Push` before the app finishes launching so you also hear the notification that launched it. To show notifications, ask permission with `viso-local-notification`. `Push::mock` delivers test messages.

A message whose data has a `link` opens the app with it when the user taps the notification, whether the tap launches the app or the app is already running. The link reaches `Application::on_open_url` and `on open_url` in `.vs` like any other [link the app opens](/guide/navigation#deep-links), so pushes and web links go through the same routing:

```json
{"aps": {"alert": {"title": "Ann", "body": "Lunch?"}}, "link": "myapp://chat/42"}
```

In `.vs`, turn on the plugin's `dsl` feature (`viso-push = { version = "0.3", features = ["dsl"] }`) and import `viso::push`:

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
                success (token) { /* send it to the server */ }
            }
        }
    }

    view {
        Text(last?.title ?? "No messages")
    }
}
```

`register(vapid_key, firebase)` takes the server's VAPID key for the web and, for Android, `Some(firebase(project_id, app_id, api_key, sender_id))` from `google-services.json`. `next_message(seen)` waits for the first message numbered after `seen`, and keeps the newest 64, so every view sees each message. A `PushMessage` has `number`, `title`, `body`, `link`, `opened` and `data`; `field(m, key)` reads one data value. In a headless test, `viso_push::dsl::use_push(Push::mock(&mock))` swaps in the mock.

On Android, put `link` in the FCM message's `data`. On the web the page goes to a link of its own origin: a link that differs from the page's URL only in its `#` fragment reaches the running app, and any other link loads that page. The message still arrives in `messages()`, marked as opened.

A notification shows the picture its message names: an `https` URL in the data's `image`, or FCM's `notification.image`.

```json
{"aps": {"alert": {"title": "Ann", "body": "Look"}, "mutable-content": 1}, "image": "https://example.com/beach.jpg"}
```

On iOS this needs the plugin's `images` feature (`features = ["images"]`). It adds a notification service extension, `VisoNotificationService`, to the app. The system runs it on each push whose `aps` has `"mutable-content": 1`, and it downloads the picture and attaches it; if the download fails or runs out of time, the notification shows without it. FCM's `fcm_options.image` works too. For a device build, add a provisioning profile for `<bundle_id>.VisoNotificationService` to [`extension_profiles`](/guide/packaging#ios-app-extensions). Android downloads the picture itself, up to 5 MB within 8 seconds, and shows it when the notification is expanded. On the web, browsers that support notification images (Chrome) show it. macOS shows no picture.

## viso-ble

```rust
use viso_ble::{Bluetooth, ScanFilter};

let bt = Bluetooth::new();
bt.start_scan(ScanFilter::default()).await?;
let _sub = bt
    .watch_scan_results(|r| println!("found {:?} ({} dBm)", r.platform_name, r.rssi))
    .await?;
```

A `Device` from `bt.device(id)` can `connect`, `discover_services`, `read_characteristic`, `write_characteristic`, `set_notify` with `watch_characteristic`, `read_rssi` and `read_battery_level`. A feed stays open as long as you hold its `Subscription`. `request_mtu`, `create_bond` and `remove_bond` are Android-only. Name `bluetooth` under `[package.permissions]`. The Android permissions come with the plugin.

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

The same id replaces a notification. On macOS and iOS, notifications only work in an app run from its bundle. A bare executable answers `Unsupported` instead of crashing.

A notification can carry buttons, and `notifier.responses()` tells you what the user did with it: opened it, chose an action, or dismissed it.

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

A `foreground_action` brings the app forward; a plain `action` is handled without it. macOS, iOS and Linux show the buttons. Windows and the web report only opened and dismissed. Android shows the notification without buttons for now. An urgent notification is time-sensitive on Apple's systems (it breaks through a Focus only for an app with the `com.apple.developer.usernotifications.time-sensitive` entitlement), critical on Linux, and stays up on the web.

## viso-home-widget

Home-screen widgets and Live Activities, with no Swift or Kotlin of the app's own. The crate's widget shows a title over a large value, with a line under it, on a color or on any PNG, such as a chart the app drew or a photo. Tapping it opens the app with a link. iOS uses WidgetKit and ActivityKit, Android an app widget and an ongoing notification.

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

| Call | Does |
|---|---|
| `show(content)`, `set_timeline(kind, timeline)`, `clear(kind)` | what the widget shows, and from when; the system moves to the next entry on time without waking the app |
| `placed()`, `request_pin()`, `reload(kind)` | the widgets on the user's home screens; ask Android's launcher to place one; draw them again |
| `start(name, state)`, `update(id, state)`, `end(id, last, dismissal)`, `running()` | a Live Activity: a title, a value, a line, a progress or a countdown to an end, a tint, a link |

On iOS 16.2 and later, the app carries the `VisoWidget` extension, which the packager compiles from the crate. The widget comes in the home screen's three sizes and the Lock Screen's three. The app and the extension share an app group Viso names. A device build signs the extension with a profile from `[package.ios] extension_profiles` (see [iOS app extensions](/guide/packaging#ios-app-extensions)). The Live Activity shows on the Lock Screen and in the Dynamic Island.

On Android the widget is an app widget the user resizes. A Live Activity is an ongoing notification with a bar or a chronometer, which Android 16 QPR1 and later may promote to a status-bar chip. It needs leave to notify, which `viso-local-notification` asks for. An ended activity stays up for four hours unless it is dismissed `Immediately` or `At` an instant.

An app that wants a widget of its own turns the crate's off and still sets timelines here:
- on iOS, with `default-features = false`;
- on Android, by setting the `viso_widget_enabled` bool resource to `false`.

Its widget then reads the JSON the crate writes, from the app group on iOS and from the shared preferences on Android. The crate's README gives the format.

In `.vs`, the `viso::home_widget` library (`dsl` feature) has `show_widget`, `clear_widget`, `placed_widgets`, `pin_widget`, `start_activity`, `update_activity`, `end_activity` and `running_activities`. Colors are `#RRGGBB` or `#RRGGBBAA`, and times are milliseconds since the epoch. `Widgets::mock` and `Activities::mock` keep everything in memory for tests.

## viso-crash

Crash reports. Call `install` first in `main`. Every crash after it leaves a report in the app's data folder, which a later launch sends to your server or hands to the app.

```rust
fn main() {
    viso_crash::install(
        viso_crash::Config::new().send_to("https://crash.example.com/notes"),
    );
    viso::run::<App>();
}
```

| Crash | What its report holds |
|---|---|
| A Rust panic | its message, location, thread and backtrace, and a minidump where native crashes are caught |
| A native crash | on a desktop, a minidump of every thread; on iOS and Android, what the system recorded: MetricKit's diagnostic or the tombstone, and the crashed thread's frames |
| An uncaught exception | an Objective-C one on macOS and iOS, a Java one on Android: its name, reason and stack |
| A hang | an Android ANR with its traces, or a hang MetricKit records |

Each report also carries the app's version, the last 50 lines kept with `breadcrumb` (or logged through `log`, with the `log` feature), and the tags set with `set_tag`. It is sent as a multipart form with the minidump as `upload_file_minidump`, the field Breakpad, Crashpad and Sentry servers read. `Crashes::send_all(url)` sends them when the app chooses, for example once the user agrees, and `Crashes::reports()` lists them. The frames are named with the symbols `viso package` keeps beside each package; see [Debug symbols](/guide/packaging#debug-symbols).

On a desktop a native crash is written by a monitor, the app's own program started a second time, which is why `install` comes first. iOS tells of a crash through MetricKit at a later launch. Android 11 and later records native crashes and ANRs, which are read at the next launch. The web keeps no reports. In `.vs`, the `viso::crash` library (`dsl` feature) has `reports`, `send`, `discard`, `breadcrumb` and `set_tag`.

## viso-calendar

The user's calendars and reminders: read events and reminders, and add, change and remove them once the user allows it. Apple platforms use EventKit, Android the calendar provider (`CalendarContract`).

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

| Call | Answers |
|---|---|
| `permission(kind)`, `request_permission(kind)` | where the user's leave for `Kind::Events` or `Kind::Reminders` stands; the request asks while it is undecided |
| `calendars(kind)` | each `Calendar`: title, color, account, whether it is writable and the default |
| `events(from, to, calendars)` | the events between two instants, each occurrence of a repeating one on its own |
| `save_event(event, span)`, `remove_event(event, span)` | add an event (an empty `id`) or change or remove one; for an occurrence of a repeating event, `Span::This` takes it alone and `Span::Future` takes it and the later ones |
| `reminders(filter, calendars)`, `save_reminder(r)`, `remove_reminder(r)` | Apple's reminders: incomplete, completed or all; a due day or instant, a priority, a completion time |

An event's `When` is a span between two instants in a time zone, or whole `Day`s. `Recurrence` covers daily, weekly, monthly and yearly repeats, with an interval, weekdays and an end. A rule it cannot express is kept when the event is changed and its recurrence is left alone. On Android, in a local calendar or before a new event syncs, an occurrence changed alone becomes an event of its own, because the provider keeps exceptions only to series its server knows. Android has no reminders store. Windows, Linux and the web keep no calendars, so every call fails with `Unsupported`. Name `calendars` and `reminders` under `[package.permissions]`.

In `.vs`, the `viso::calendar` library (`dsl` feature) has `request_permission`, `calendars`, `events`, `save_event`, `remove_event`, `reminders`, `save_reminder` and `remove_reminder`. Times are milliseconds since the epoch, and `now()` reads the wall clock. `.vs` cannot build native records, so `new_event`, `edit_event`, `set_alarms`, `set_repeat`, `new_reminder`, `edit_reminder` and `set_completed` build them. `Store::mock` keeps the calendars in memory for tests.

## viso-sqlite

A local SQLite database, as a file under the app's data folder. Each call runs on the database's own thread and answers later, so the UI never waits for the disk. SQLite comes from rusqlite, compiled into the app from its C sources, so every platform has the same version.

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

| Call | Answers |
|---|---|
| `Database::open(path, migrations)`, `Database::in_memory(migrations)` | the database, brought to the last migration: a file under the app's `databases/` folder, or one in memory for tests |
| `execute(sql, params)`, `insert(sql, params)`, `execute_batch(sql)` | the rows changed; the new row's id; nothing |
| `query::<T>(sql, params)`, `query_one::<T>(sql, params)` | the rows as `T`s; the first, if any |
| `transaction(body)` | what the body answers. Its `Ok` commits, and its `Err` or a panic rolls back |

`user_version` counts the migrations a database has had. `open` runs each one it lacks in a transaction of its own, so a migration never runs twice, and one that fails leaves the database as it was. A row reads as a type of the app's own that implements `FromRow`, a tuple such as `(String, Option<i64>)`, or one column's type such as `i64`. The process keeps a writer and a reader connection to each file, in WAL mode with foreign keys on, and caches their prepared statements. A `query` that only reads runs on the reader, beside a write in progress, and sees every write answered before it. `Database::call` hands over rusqlite's own connection for anything else. On the web every call fails with `Unsupported`.

In `.vs`, the `viso::sqlite` library (`dsl` feature) has the tasks `open`, `execute`, `insert`, `execute_many`, `query` and `query_one`, which name a database by its path. Parameters are `Value`s such as `Value::text(title)` and `Value::int(3)`. A `Row`'s columns are read by index with `text`, `int`, `real` and `is_null`.

## viso-iap

In-app purchases on the App Store (StoreKit 2) and Google Play (Play Billing). Make the `Store` as the app starts and take its `transactions()` then: renewals, a parent's approval, a purchase on another device and anything left unfinished come there.

```rust
use viso_iap::{Options, Outcome, Store};

let store = Store::new();
let mut transactions = store.transactions();
let products = store.products(&["coins.100", "pro.monthly"]).await?;
if let Outcome::Purchased(transaction) = store.purchase("coins.100", &Options::new()).await? {
    // Your server checks `transaction.proof` with the store, then grants it.
    store.consume(&transaction).await?;
}
```

| Call | Answers |
|---|---|
| `products(ids)` | each `Product` the store sells this user: kind, title, `price.display` in their currency, a subscription's period and offers |
| `purchase(id, options)` | `Outcome::Purchased(transaction)`, or `Outcome::Pending` (Ask to Buy, a slow payment; it comes on the stream later); `Cancelled` when the user backs out |
| `finish(t)`, `consume(t)` | tell the store the app granted it: `finish` for what the user keeps, `consume` for what is used up and bought again |
| `entitlements()`, `restore()` | what the user owns; `restore` first brings the device's copy up to date, for a "Restore purchases" button |
| `subscriptions(ids)` | each subscription's `Status`: active, grace period, billing retry, expired, revoked |

The plugin verifies nothing your server should: every `Transaction` carries its `Proof`, the App Store's signed JWS or Google Play's purchase token, which the server checks with the store before granting anything. Google Play refunds a purchase left unfinished for three days.

On Android the plugin's `android/maven.txt` declares Play Billing, so Viso fetches it into the APK (see [Android libraries](/guide/packaging#android-libraries)); the Play Store must be signed in. On Apple platforms the plugin's Swift half is built with Xcode; a macOS app using it needs macOS 12. In `.vs`, the `viso::iap` library (`dsl` feature) has `products`, `purchase`, `finish`, `consume`, `entitlements`, `restore`, `subscriptions`, `next_transaction` and `owns`; `Store::mock` answers from a catalog in tests.

## Other plugins at a glance

| Crate | Entry point |
|---|---|
| `viso-audio` | `viso_audio::play(&Config::default(), \|frames\| ..)`, `capture(..)`, `Mixer`, `Sound`, `record(..)`, `request_permission()`; a call's `routes()` and `set_route(&route)` (earpiece, speaker, headset) |
| `viso-auth` | `Authenticator::new().availability()`, `.authenticate("unlock your notes")`, `Prompt::new(..).biometrics_only()` |
| `viso-background` | `viso_background::tasks! { "com.example.sync" => sync }`, `Scheduler::new().schedule(&Request::new(..).every(..))` |
| `viso-battery` | `Battery::new().level()`, `.state()`, `.is_in_power_save_mode()`, `.watch_state(..)` |
| `viso-brightness` | `Brightness::new().system()`, `.set_application(1.0)`, `.keep_awake(true)`, `.watch_system()` |
| `viso-connectivity` | `Connectivity::new().check()`, `.watch(..)` |
| `viso-device` | `device_info()` → `DeviceInfo::{Android, Ios, MacOs, Linux, Windows}` |
| `viso-dir` | `BaseDirs::new()`, `UserDirs::new()`, `ProjectDirs` |
| `viso-hotkey` | `Hotkeys::new().register(Hotkey::primary(Key::Space).shift(), "Show the launcher")` → its id, or `HotkeyError::Taken`; `.presses()`; `Hotkey::try_from(shortcut)` from a `HotkeyEditor` (`viso` feature); `viso::hotkey` in `.vs` takes a `KeyChord` (`dsl` feature) |
| `viso-network` | `NetworkInfo::new().wifi_name()`, `.wifi_ip()`, `.wifi_gateway_ip()`, … (`Ok(None)` when the OS withholds a value) |
| `viso-midi` | `inputs()`, `outputs()`, `open_input(&port, ..)`, `open_output(&port)`, `Loopback` for tests |
| `viso-open` | `Uri::new("tel:+86 123 456 789").open()` |
| `viso-print` | `PrintJob::new(pdf).title("Invoice").print()`, `is_supported()` |
| `viso-pty` | `spawn(&Command::new("bash"), cols, rows)` → a `Pty` to write, resize and kill, and an `Output` to read |
| `viso-screen-capture` | `sources()`, `start(&source, CaptureOptions, on_frame)`, `request_permission()` |
| `viso-sensors` | `watch_accelerometer(SensorInterval::NORMAL, \|e\| ..)`, `watch_gyroscope`, `watch_light`, … |
| `viso-video` | `VideoDecoder::open(path)`, `.seek(..)`, `.next_frame()`; `VideoEncoder::create(..)`, `.push(picture, pts)`; `StreamEncoder::set_bitrate(..)` |
| `viso-updater` | `Updater::from_build()?.check().await` → `Some(update)`; `update.download_with(\|got, of\| ..)`, `.install()`, `.restart()`; `viso::updater` in `.vs` (`dsl` feature) |
| `viso-xr-remote` | `RemoteHost::bind(addr)` on the desktop, `RemoteClient` on the headset |

Each crate's documentation lists per-platform notes such as minimum Android API 26, entitlements, and what happens without a desktop session bus. Several crates have a default `desktop` feature for Linux's D-Bus services. Turn it off for embedded boards without a session bus.
