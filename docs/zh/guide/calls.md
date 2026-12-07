# 做一个通话应用

一对一的语音、视频通话需要四样东西：让双方找到彼此的途径（信令）、穿过 NAT 和防火墙的路径（STUN 与 TURN）、通话本身（WebRTC），以及应用在后台时也能叫到用户的响铃。本篇跟着 Viso 仓库里的 [`examples/call`](https://github.com/visoui/viso/tree/main/examples/call) 逐一讲解：一个 `.vs` 应用，有联系人列表、来电界面和通话界面，底下是一个 Rust 原生库和一个小型信令服务器。

| 插件 | 作用 |
|---|---|
| [`viso-rtc`](/zh/ecosystem/extensions#viso-rtc) | 通话本身：`Peer` 承载麦克风、摄像头和对方的轨道，提供统计与质量 |
| [`viso-net`](/zh/ecosystem/extensions#viso-net) | 连到信令服务器的 WebSocket |
| [`viso-call`](/zh/ecosystem/extensions#viso-call) | 响铃与系统通话界面：CallKit、Telecom，桌面上是通知 |
| [`viso-audio`](/zh/ecosystem/extensions) | 听筒或扬声器（`routes`、`set_route`） |

```toml [Cargo.toml]
[dependencies]
viso-rtc = { version = "0.1", features = ["camera", "view"] }
viso-net = "0.1"
viso-call = "0.1"
viso-audio = "0.1"
```

```toml [Viso.toml]
[package.permissions]
microphone = "Talks to the people you call"
camera = "Shows you in video calls"
network = "Reaches the call server"
```

## 信令

WebRTC 不规定双方最初怎么联系，这由你的服务器来做。它只需在两个已登录的用户之间转发几条消息：一方的 offer 给另一方，answer 传回来，再加上双方陆续找到的 ICE candidate。示例的服务器大约 250 行纯 Rust（`tungstenite` 跑在 `std` 的 `TcpListener` 上，每个连接一个线程）。客户端用名字登录，服务器按名字转发 JSON 信令：

```json
→ {"type":"hello","name":"ada"}
← {"type":"welcome","name":"ada","ice_servers":[{"urls":["stun:stun.l.google.com:19302"]}]}
← {"type":"presence","online":["ada","grace"]}
→ {"type":"send","to":"grace","signal":{"type":"call","id":"…","video":true}}
← {"type":"signal","from":"grace","signal":{"type":"accept","id":"…","video":true}}
```

信令包括 `call` 和 `accept`（响铃与接听）、`offer` 和 `answer`（各带一份 SDP）、`candidate`，以及带原因的 `hangup`。通话的声音和画面从不经过这台服务器。

客户端这边，被叫接听后主叫创建 offer，被叫回 answer；`Event::Candidate` 报出的 candidate 双方各自转给对方：

```rust
use viso_rtc::{AudioSource, Event, Peer, State, VideoInput};

let peer = Peer::new(config)?;
let mic = peer.add_audio(AudioSource::Microphone)?;
let camera = peer.add_video(VideoInput::Pictures)?;
let _feed = camera.send_camera();

// 主叫：
send(Signal::Offer { sdp: peer.create_offer().await? });
// ……answer 到了之后：
peer.accept_answer(&answer).await?;

// 被叫，拿到 offer 后：
send(Signal::Answer { sdp: peer.accept_offer(&offer).await? });

while let Some(event) = peer.next_event().await {
    match event {
        Event::Candidate(candidate) => send(Signal::Candidate { candidate }),
        Event::Video(theirs) => showing = Some(theirs.show_as("remote")),
        Event::State(State::Connected) => calls.connected(&id)?,
        Event::Quality(quality) => show_bars(quality),
        _ => {}
    }
}
```

candidate 可能比对方的描述先到。先把它们存起来，等 `accept_offer` 或 `accept_answer` 执行完再交给 `add_candidate`。对方的画面可以在任何视图里用 `Video { url: "live:remote" }` 显示，自己的摄像头用 `CameraView`。

## STUN 与 TURN

同一台机器或同一个网络里，双方用本地地址就能直连，不需要额外的服务器。跨互联网时，每一方都需要一台 STUN 服务器来得知自己的公网地址。有些网络（严格的 NAT、公司防火墙）之间根本连不通，这时通话改走 TURN 服务器中转媒体。TURN 要提供 UDP，并在 443 端口提供 TLS，给只放行网页流量的网络用：

```rust
use viso_rtc::{Config, IceServer};

let config = Config::new()
    .ice_server(IceServer::new("stun:stun.l.google.com:19302"))
    .ice_server(
        IceServer::new("turn:turn.example.com:3478")
            .url("turns:turn.example.com:443")
            .credentials("ada", "secret"),
    );
```

`turns:` 服务器要像网站一样有对应域名的证书：原生应用按系统校验网站的方式校验它，浏览器也一样。有些防火墙会检查 443 端口上的流量，只放行 TLS，所以在 443 上用 TLS 比用普通 TCP 能穿过更多网络。服务器列表只放在一个地方：示例的信令服务器在 `welcome` 里把它发给每个客户端，换 TURN 服务器不用更新应用。TURN 凭据应由你的服务器给每个用户发短期有效的，不要在应用里写死密码。`peer.stats().path` 能告诉你通话是直连还是中转。

## 响铃

只在应用里响的电话，应用一不在前台就会漏接。`viso-call` 把通话交给系统，由系统在锁屏上响铃，并显示在系统通话界面里。用户在那里的操作会以 `CallEvent` 回来：

```rust
use viso_call::{CallEvent, CallId, Calls, Config, Handle, IncomingCall, OutgoingCall};

let calls = Calls::new(Config::new("Call"));
let mut events = calls.events();

// 信令说 grace 打来了：系统响铃。
calls.report_incoming(IncomingCall::new(id.clone(), Handle::generic("grace")).video(true)).await?;

// 你打给 grace：系统登记这通电话，并告诉你何时可以开始。
calls.start_outgoing(OutgoingCall::new(CallId::new(), Handle::generic("grace"))).await?;

match events.next().await {
    CallEvent::Answered(id) => send(Signal::Accept { id }),
    CallEvent::Started(id) => send(Signal::Call { id }),
    CallEvent::AudioStarted => open_media(),
    CallEvent::Declined(id) | CallEvent::Missed(id) => send(Signal::Hangup { id }),
    _ => {}
}
```

在 `AudioStarted` 时才打开 `Peer` 和麦克风，而不是在 `Answered` 时。iOS 上音频会话归 CallKit 管，它会在接听后稍晚一点才激活会话，提前打开麦克风只会录到静音。其余流程在各平台上都一样：

1. 主叫调用 `start_outgoing`，收到 `Started` 后发 `call`。
2. 被叫调用 `report_incoming`，系统响铃。
3. 被叫在系统界面或应用里（`calls.answer`）接听，发 `accept`。
4. 双方在 `AudioStarted` 时打开媒体，主叫发 offer，被叫回 answer。
5. 收到 `State::Connected` 时调用 `calls.connected(&id)`，系统界面开始计时。
6. 任一方挂断都会结束通话：对方挂断用 `calls.end(&id, EndReason::RemoteEnded)`，自己挂断用 `calls.hang_up(&id)`。

应用完全没在运行时，要靠推送把它叫醒。发一条 VoIP 推送（iOS，走 PushKit，token 用 `calls.push_token()` 获取）或高优先级的 FCM 数据消息（Android，经 `viso-push`），通话信息放在 `viso_call` 下：

```json
{"viso_call": {"id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
               "handle": "grace", "kind": "generic", "name": "Grace", "video": true}}
```

推送一到系统就响铃，这时你的代码还没运行。应用起来后，`CallEvent::Pushed` 会告诉它这通电话，它再连上你的服务器去接听。在 macOS、Windows、Linux 和 Web 上，来电以紧急通知响铃，通话由应用自己显示。

在 Android 上，应用进入后台后也只能靠推送响铃。在较新的 Android 版本上（至少 Android 16），没有通话进行中的应用离开屏幕（屏幕熄灭、别的应用切到前台，或通话在应用处于后台时结束）大约 5 秒后，系统会切断它的网络并关闭它的 socket。信令连接随之断开，在应用回到前台之前重连都会失败。`viso-call` 的前台服务在通话期间保住网络，通话结束时随之停止。收到 `Application::on_lifecycle` 的 `Lifecycle::Resumed` 时立即重连，不要等重试间隔走完；示例的 driver 就是这样做的。

## 把状态交给视图

通话状态放在 Rust 里，跑在单独的线程上，所以无论 UI 在做什么，信令和响铃都照常进行。示例的 driver 同时等待所有来源：视图发来的命令、socket、`calls.events()`、peer 的事件和每秒一次的计时。它发布一个带版本号的 `Status` 记录。视图通过一个 task 读取它，这个 task 在版本号超过视图手上的那个时立即返回：

```rust [src/lib.rs]
native!(fn "status" |_cx| -> Status { Ok(client().status()) }),
native!(task "next" async |_cx, seen: i64| -> Status {
    let client = client();
    Ok(async move { Ok(client.changed(seen).await) })
}),
native!(action "dial" |_cx, name: String, video: bool| -> () {
    client().dial(name, video);
    Ok(())
}),
```

```vs [src/app.vs]
import call::{Status, status, next}

export component CallApp {
    state s: Status = status()

    task follow(seen: I64) -> Status {
        await next(seen)
    }

    action watch() {
        start follow(s.version) as following {
            policy = [TaskPolicy::keep_latest]
            success (now) {
                s = now
                watch()
            }
        }
    }

    effect begin { transaction { watch() } }
}
```

来电响铃、对方接听、有人下线，每件事都会在发生时传到视图，不需要轮询。按钮调用 `dial`、`answer`、`hang_up`、`set_muted` 等 action，结果在下一个状态里体现。

## 测试

`Calls::mock` 代替系统的通话集成：它立即执行请求，并通过 `answer`、`hang_up`、`push` 扮演用户。示例的测试在回环的空闲端口上启动信令服务器，让同一进程里的两个客户端互相拨打。测试用 `peer.stats()` 确认声音和画面双向都在传，然后依次测静音、关摄像头、挂断，以及拒接、占线、无人接听。视图用无头方式驱动，做法见[测试](/zh/guide/testing)。

手动试的话，先起服务器，再开两个客户端：

```bash
cd examples/call
cargo run --release -p viso-example-call-server
viso run -- --name ada --synthetic
cargo run -- --name grace --synthetic
```

`--synthetic` 发送测试音和移动的测试图案，这样同一台机器上的两个窗口不会抢摄像头，也不会互相回授扬声器的声音。iOS 模拟器和 Android 模拟器可以连同一台服务器（`viso run ios --env CALL_NAME=lin`），浏览器也行（`viso run web-gpu --env CALL_NAME=web`）。

在 iOS 模拟器上，`viso-call` 把通话交给应用自己显示：模拟器没有承载通话的界面，它的 CallKit 会立即结束每一通电话。真机 iPhone 上来电通过 CallKit 响铃。

## 多人通话

`viso-rtc` 只在两方之间直连。人更多时，用 [`viso-livekit`](/zh/ecosystem/extensions#viso-livekit)：每个参与者把自己的轨道只发一次给 LiveKit 服务器，由服务器转发给其他人。响铃的做法不变：把房间的通话报给 `viso-call`，在 `AudioStarted` 时加入房间。
