# Viso란 무엇인가요? {#what-is-viso}

Viso는 하나의 코드베이스에서 데스크톱, 휴대폰, 브라우저, 임베디드 보드에서 동작하는 앱을 만드는 Rust 네이티브 GPU 우선 프레임워크입니다. 이 페이지에서는 그 의미, Viso의 대상 사용자, 그리고 Viso 앱을 작성하는 경험을 설명합니다.

## 한 문단으로 설명하면 {#in-one-paragraph}

UI는 **Viso 언어**(`.vs` 파일 또는 Rust 안의 작은 `ui!` / `component!` 인라인 블록)로 선언적으로 작성하고 앱의 나머지는 일반 Rust로 작성합니다. 개발 중에 `viso run`은 앱을 계속 실행하면서 모든 `.vs` 변경을 상태가 유지된 채 **핫 리로드**합니다. 릴리스에서는 동일한 소스를 순수 Rust로 미리 컴파일합니다. 인터프리터, 시작 시 소스 파싱, 남아 있는 개발용 훅이 없습니다. 내부적으로는 유지형 UI 트리, 정밀한 무효화, 배치 처리 GPU 렌더러로 프레임 비용을 낮춥니다.

## Viso 맛보기 {#a-taste-of-viso}

`viso new`가 만드는 앱입니다. `.vs`의 뷰와 이를 마운트하는 세 줄의 Rust로 구성됩니다.

::: code-group

```vs [src/app.vs]
import viso::i18n::tr

export component App {
    state clicks = 0

    view {
        Column {
            width: fill
            height: fill
            align: center
            justify: center
            gap: 20dp
            background: theme.colors.background
            Text(tr("app.clicks", count: clicks)) {
                font_size: 28sp
                color: theme.colors.foreground
            }
            Button(tr("app.click")) {
                styles: [Primary]
                on click { clicks += 1 }
            }
        }
    }
}

// The main action: filled with the theme's primary color.
style Primary for Button {
    background: theme.colors.primary
    color: theme.colors.on_primary
    corner_radius: 10dp
    padding: { start: 20dp, end: 20dp, top: 10dp, bottom: 10dp }
    font_weight: semibold

    when hover {
        background: theme.colors.primary_hover
    }
    when pressed {
        background: theme.colors.primary_hover
    }
}
```

```rust [src/app.rs]
use viso::prelude::*;

pub struct App;

impl Application for App {
    fn new(cx: &mut AppCx) -> Self {
        cx.use_packaged_fonts(viso::packaged_fonts!());
        App
    }

    fn build(&mut self, cx: &mut BuildCx<'_>) {
        viso::view!("app.vs")(cx);
    }
}
```

```rust [src/main.rs]
mod app;

use app::App;

fn main() {
    viso::run::<App>();
}
```

:::

`state clicks = 0`은 반응형입니다. 버튼의 핸들러가 값을 바꾸면 해당 값에 바인딩된 텍스트만 다시 측정되고 그려집니다. `redraw()`를 호출하거나 트리 차이를 비교할 필요가 없습니다.

## 뷰를 작성하는 세 가지 방법 {#three-ways-to-write-a-view}

Viso 언어에는 세 가지 진입점이 있습니다. 서로 다른 세 언어가 아니라 모두 같은 컴파일러, 타입 검사, 런타임을 거칩니다.

::: code-group

```rust [view! — a .vs file]
// The page lives in src/home.vs and hot reloads on its own.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    viso::view!("home.vs")(cx);
}
```

```rust [ui! — an inline fragment]
// A small, stateless piece of UI right in Rust.
fn build(&mut self, cx: &mut BuildCx<'_>) {
    ui! { Column { Text("Hello") } }(cx);
}
```

```rust [component! — an inline component]
// A complete component with its own state, next to the Rust that uses it.
viso::component! {
    Tally {
        state count = 0
        view {
            Column {
                padding: 16dp
                gap: 8dp
                Text("{count} so far")
                Button("Count") {
                    on click { count += 1 }
                }
            }
        }
    }
}
```

:::

페이지, 테마, 규모가 큰 요소에는 `.vs` 파일을 사용하세요. 가장 빠른 편집 주기를 얻을 수 있습니다. 작은 코드 조각, 테스트 및 예제에는 `ui!`를, Rust 코드와 가까이 위치하는 작은 컴포넌트에는 `component!`를 사용하세요. [컴포넌트](/guide/components) 및 [Rust 통합](/guide/rust-integration)을 참고하세요.

## 설계 철학 {#the-ideas-behind-it}

**겉은 선언형, 내부는 유지형.** UI가 무엇인지 작성하면 Viso는 유지형 트리를 한 번 구성하고 상태의 영향을 받는 노드만 정확히 업데이트합니다. 색이 바뀌면 다시 그리고, 텍스트가 바뀌면 다시 측정하며, 스크롤은 변환만 이동합니다. 지역적인 변경 때문에 전체 트리를 다시 구성하지 않습니다.

**기본적으로 타입 지정.** 속성, 이벤트, 상태는 타입이 지정되고 실행 전에 검사됩니다. `viso check`는 잘못 작성된 속성 이름, 누락된 번역, 접근할 수 없는 버튼을 밀리초 단위로 찾아 안정적인 진단 코드와 수정 제안을 제공합니다.

**개발 중에는 동적, 릴리스에서는 AOT.** 개발 빌드에는 `viso run`에서 타입이 지정된 패치를 받는 작은 개발용 런타임이 포함됩니다. 릴리스 빌드에는 포함되지 않습니다. 뷰와 동작은 Rust로 컴파일되고 핫 리로드 기능은 단순히 꺼지는 것이 아니라 완전히 제외됩니다.

**GPU 우선.** 모든 타깃은 빌드 시 선택한 백엔드를 통해 그립니다. Apple 플랫폼에서는 Metal, Windows에서는 Direct3D 12, Linux와 Android에서는 Vulkan, 브라우저에서는 WebGPU를 사용하며 자동 배치 처리를 지원하므로 신경 쓸 필요가 없습니다.

**하나의 도구.** `viso` 명령은 각 타깃에서 앱을 생성, 검사, 포맷, 실행, 테스트, 조사, 프로파일링, 패키징 및 내보내기합니다. JSON도 지원하므로 CI 작업, 편집기, AI 에이전트가 영어 텍스트를 파싱하지 않고 제어할 수 있습니다.

## 실행 환경 {#where-it-runs}

| 타깃 | 실행 방법 |
|---|---|
| macOS, Windows, Linux | `viso run` |
| iOS(시뮬레이터) | `viso run ios` |
| Android(에뮬레이터) | `viso run android` |
| 브라우저, WebGPU 기반 Viso 렌더러 | `viso run web-gpu` |
| 브라우저, DOM 출력 | `viso run web-dom` |
| 브라우저, GPU 아일랜드가 포함된 DOM | `viso run web-hybrid` |
| 임베디드 Linux 보드 | `viso run <board>` |

플랫폼별 세부 정보는 [플랫폼 지원](/reference/platform-support)에 있습니다.

## 대상 사용자 {#who-it-is-for}

- **Rust 개발자**: Rust를 떠나거나 다른 언어 런타임을 연결하지 않고 네이티브의 빠른 UI를 원하는 개발자.
- **앱 개발 팀**: 동일 제품을 데스크톱, 모바일, 웹에 배포하며 하나의 코드베이스, 하나의 테스트 스위트, 통합 패키징 절차를 원하는 팀.
- **도구 및 게임 개발자**: 일반 UI와 함께 사용자 정의 GPU 그리기, 셰이더, 결정론적 고정 틱 게임 루프가 필요한 개발자. [게임](/guide/game)을 참고하세요.
- **임베디드 개발자**: 바이너리 크기, 메모리 예산, 소프트웨어 래스터화 대체 경로가 중요한 패널 및 키오스크를 만드는 개발자.

## 다른 도구와 비교 {#how-it-compares}

선언형 UI 툴킷을 사용해 본 적이 있다면 컴포넌트, 상태, 계산값, 행·열·스택 레이아웃은 익숙할 것입니다. 차이점은 주로 내부에 있습니다.

- 뷰는 실행 시 해석되는 것이 아니라 **컴파일**됩니다. 컴파일러는 각 속성이 어떤 상태에 의존하는지 알기 때문에 가상 DOM이나 런타임 의존성 추적 없이 필요한 대상만 업데이트합니다.
- **핫 리로드는 트랜잭션 방식입니다.** 수정 사항이 앱에 도달하기 전에 컴퓨터에서 컴파일되고 검증됩니다. 컴파일에 실패한 수정은 앱에 도달하지 않으며, 앱은 마지막 정상 버전으로 계속 실행됩니다.
- **순수 Rust를 일급 선택지로 지원합니다.** Rust 빌더로 UI 전체를 구축하거나 모든 내용을 Viso 언어로 작성하거나 두 방법을 함께 사용할 수 있습니다.
- **접근성과 현지화는 타입 시스템의 일부**이며 나중에 추가되는 기능이 아닙니다. 역할, 레이블, 번역 텍스트는 다른 속성과 동일하게 검사됩니다.

Makepad, Rune, NSH, GPUI와의 측정 결과 및 기능 비교표는 [비교](/guide/comparison)를 참고하세요.

## 다음 단계 {#next-steps}

- [CLI 설치](/ko/guide/installation)
- [첫 번째 앱 만들기](/guide/first-app)
- [핫 리로드 작동 방식 알아보기](/guide/hot-reload)
