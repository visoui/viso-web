# Build a Call App

A one-to-one voice and video call needs four things: a way for the two sides to find each other (signaling), a path between them through NATs and firewalls (STUN and TURN), the call itself (WebRTC), and a ring that reaches the user even when the app is in the background. This guide walks through each, following [`examples/call`](https://github.com/visoui/viso/tree/main/examples/call) in the Viso repository: a `.vs` app with a contacts list, an incoming-call screen and a call screen, over a native library in Rust and a small signaling server.

| Plugin | Does |
|---|---|
| [`viso-rtc`](/ecosystem/extensions#viso-rtc) | The call: a `Peer` carrying the microphone, the camera and the other side's tracks, its stats and quality |
| [`viso-net`](/ecosystem/extensions#viso-net) | The WebSocket to the signaling server |
| [`viso-call`](/ecosystem/extensions#viso-call) | Ringing and the system's call screen: CallKit, Telecom, a notification on the desktop |
| [`viso-audio`](/ecosystem/extensions) | The earpiece or the loudspeaker (`routes`, `set_route`) |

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

## Signaling

WebRTC doesn't say how the two sides first talk to each other; your server does. It only needs to pass a few messages between two signed-in users: one side's offer to the other, the answer back, and each side's ICE candidates as they're found. The example's server is about 250 lines of plain Rust (`tungstenite` over a `std` `TcpListener`, a thread per connection). Clients sign in by name, and the server relays JSON signals by name:

```json
→ {"type":"hello","name":"ada"}
← {"type":"welcome","name":"ada","ice_servers":[{"urls":["stun:stun.l.google.com:19302"]}]}
← {"type":"presence","online":["ada","grace"]}
→ {"type":"send","to":"grace","signal":{"type":"call","id":"…","video":true}}
← {"type":"signal","from":"grace","signal":{"type":"accept","id":"…","video":true}}
```

The signals are `call` and `accept` (ringing and answering), `offer` and `answer` (each carrying an SDP), `candidate`, and `hangup` with a reason. The call's sound and pictures never pass through this server.

On the client, the caller creates the offer once the callee accepts. The callee answers it, and both pass candidates across as `Event::Candidate` reports them:

```rust
use viso_rtc::{AudioSource, Event, Peer, State, VideoInput};

let peer = Peer::new(config)?;
let mic = peer.add_audio(AudioSource::Microphone)?;
let camera = peer.add_video(VideoInput::Pictures)?;
let _feed = camera.send_camera();

// The caller:
send(Signal::Offer { sdp: peer.create_offer().await? });
// ... and when the answer comes:
peer.accept_answer(&answer).await?;

// The callee, given the offer:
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

A candidate can arrive before the other side's description does. Keep those candidates and pass them to `add_candidate` once `accept_offer` or `accept_answer` has run. The other side's pictures show in any view through `Video { url: "live:remote" }`, and your own camera through `CameraView`.

## STUN and TURN

On one machine or one network, the two sides reach each other directly through their local addresses, with no extra servers. Across the internet, each side needs a STUN server to learn its public address. Some networks (strict NATs, corporate firewalls) can't reach each other at all, and their calls go through a TURN server that relays the media. Offer TURN over UDP, and over TLS on port 443 for networks that only let web traffic out:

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

A `turns:` server needs a certificate for its name, as a website does: native apps check it as the system checks a website's, and browsers do the same. Some firewalls look into what passes on 443 and let only TLS through, so TLS there reaches more networks than plain TCP. Keep the server list in one place: the example's signaling server sends it to each client in its `welcome`, so a change of TURN server needs no app update. Give each user short-lived TURN credentials from your server rather than shipping a fixed password. `peer.stats().path` tells you whether a call is direct or relayed.

## Ringing

A call that only rings inside the app is missed whenever the app isn't in front. `viso-call` hands the call to the system, which rings it on the lock screen and shows it in the system's call screen. What the user does there comes back as a `CallEvent`:

```rust
use viso_call::{CallEvent, CallId, Calls, Config, Handle, IncomingCall, OutgoingCall};

let calls = Calls::new(Config::new("Call"));
let mut events = calls.events();

// Your signaling says grace calls: the system rings.
calls.report_incoming(IncomingCall::new(id.clone(), Handle::generic("grace")).video(true)).await?;

// You call grace: the system knows of the call, and says when it may go ahead.
calls.start_outgoing(OutgoingCall::new(CallId::new(), Handle::generic("grace"))).await?;

match events.next().await {
    CallEvent::Answered(id) => send(Signal::Accept { id }),
    CallEvent::Started(id) => send(Signal::Call { id }),
    CallEvent::AudioStarted => open_media(),
    CallEvent::Declined(id) | CallEvent::Missed(id) => send(Signal::Hangup { id }),
    _ => {}
}
```

Open the `Peer` and the microphone on `AudioStarted`, not on `Answered`. On iOS, CallKit owns the audio session and activates it a moment after the answer. Opening the microphone earlier gets silence. The rest of the flow is the same on every platform:

1. The caller calls `start_outgoing`, and on `Started` sends `call`.
2. The callee calls `report_incoming`, and the system rings.
3. The callee answers, on the system's screen or in the app (`calls.answer`), and sends `accept`.
4. Each side opens its media on `AudioStarted`. The caller offers and the callee answers.
5. On `State::Connected`, call `calls.connected(&id)`, and the system's screen starts its clock.
6. A hang-up from either side ends the call: `calls.end(&id, EndReason::RemoteEnded)` for the other side's, `calls.hang_up(&id)` for your own.

When the app isn't running at all, a push has to wake it. Send a VoIP push (iOS, through PushKit; get the token from `calls.push_token()`) or a high-priority FCM data message (Android, through `viso-push`), with the call under `viso_call`:

```json
{"viso_call": {"id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
               "handle": "grace", "kind": "generic", "name": "Grace", "video": true}}
```

The system rings as the push arrives, before your code runs. Once the app is up, `CallEvent::Pushed` tells it of the call, and it connects to your server to accept it. On macOS, Windows, Linux and the web, the call rings as an urgent notification while your app shows it.

A push is also the only way to ring an app in the background on Android. On recent Android versions (16, at least), about 5 seconds after an app with no call under way leaves the screen (the screen turns off, another app comes to the front, or a call ends while the app is behind), the system cuts its network and closes its sockets. Your signaling connection drops, and reconnecting fails until the app is back in front. `viso-call`'s foreground service keeps the network for as long as a call is under way and stops when the call ends. Reconnect when `Application::on_lifecycle` receives `Lifecycle::Resumed` rather than waiting out your retry delay; the example's driver does this.

## Feeding the views

The call's state lives in Rust, on a thread of its own, so signaling and ringing go on whatever the UI is doing. The example's driver waits on everything at once: commands from the views, the socket, `calls.events()`, the peer's events and a one-second tick. It publishes a `Status` record with a version number. The views read it through a task that finishes as soon as the version moves past the one they have:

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

A call ringing, the other side answering, someone going offline: each reaches the views as it happens, with no polling. Buttons call actions such as `dial`, `answer`, `hang_up` and `set_muted`, and the next status shows the result.

## Testing

`Calls::mock` stands in for the system's call integration: it carries out requests at once, and plays the user with `answer`, `hang_up` and `push`. The example's tests start the signaling server on a free loopback port and have two clients in one process call each other. They check through `peer.stats()` that sound and pictures flow both ways, then mute, turn the camera off, hang up, and try a declined, a busy and an unanswered call. The views are driven headless, as in [Testing](/guide/testing).

To try it by hand, run the server and two clients:

```bash
cd examples/call
cargo run --release -p viso-example-call-server
viso run -- --name ada --synthetic
cargo run -- --name grace --synthetic
```

`--synthetic` sends a test tone and a moving pattern, so two windows on one machine don't fight over the camera and feed each other's speakers back. The iOS simulator and the Android emulator join the same server (`viso run ios --env CALL_NAME=lin`), and so does a browser (`viso run web-gpu --env CALL_NAME=web`).

On the iOS simulator, `viso-call` leaves calls to the app. The simulator has no screen to host a call, and its CallKit ends every call at once. On a real iPhone, calls ring through CallKit.

## Group calls

`viso-rtc` connects two sides directly. For more people, use [`viso-livekit`](/ecosystem/extensions#viso-livekit): each participant sends its tracks once to a LiveKit server, which forwards them to everyone else. Ringing works the same way. Report the room's call to `viso-call`, and join the room on `AudioStarted`.
