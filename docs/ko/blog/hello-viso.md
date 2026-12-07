---
title: "안녕하세요, VISO입니다"
description: "모든 화면에서 아름다운 앱을 만드는 Rust 네이티브 GPU 우선 프레임워크 Viso와 첫 공개 프리뷰를 소개합니다."
date: 2026-11-16
author: Viso 팀
tag: 릴리스
prev: false
next: false
---

# 안녕하세요, VISO입니다

<p style="color: var(--vp-c-text-3); margin-top: -8px">2026년 11월 16일 · Viso 팀</p>

오늘 데스크톱, 모바일, 웹을 위한 Rust 네이티브 GPU 우선 앱 프레임워크 **Viso**를 공개합니다. 아직 다듬어야 할 부분도 있는 프리뷰입니다. 직접 사용하고 한계까지 시험해 보면서 의견을 들려주세요.

## 왜 또 다른 UI 프레임워크인가요? {#why-another-ui-framework}

저희는 다음 세 가지를 하나도 포기하지 않고 함께 얻고 싶었습니다.

1. **네이티브처럼 느껴지는 실행 성능**: 유지형 GPU 렌더러, 핫 패스의 평탄한 데이터, 바뀐 부분만 처리하는 업데이트.
2. **명확한 엔지니어링 경계**: UI에 집중하는 코어와 나머지 기능을 제공하는 선택형 패키지.
3. **매우 작은 멘탈 모델**: 하나의 선언형 언어, 하나의 진입점, 하나의 CLI.

전체 공개 API는 여기서 시작합니다.

```rust
use viso::prelude::*;

fn main() {
    viso::run::<App>();
}
```

## 하나의 작은 언어 {#one-small-language}

뷰, 상태, 스타일은 Viso 자체 선언형 언어로 `.vs` 파일에 작성합니다.

```vs
export component Tally {
    @persist("tally.count")
    state count = 0
    state taps = 0

    view {
        Column {
            padding: 16dp
            gap: 8dp
            Text("{count} in all, {taps} this run")
            Button("Count") {
                min_width: 96dp; min_height: 32dp
                on click { count += 1; taps += 1 }
            }
        }
    }
}
```

같은 언어는 `ui!`와 `component!`를 통해 Rust에서도 인라인으로 사용할 수 있습니다. 세 방식 모두 동일한 타입 검사와 컴파일러 파이프라인을 거칩니다. 개발 중에는 뷰가 동적으로 로드되어 파일을 저장하면 실행 중인 앱에 상태를 유지한 채 [핫 리로드](/guide/hot-reload)가 적용됩니다. 릴리스 빌드에서는 미리 Rust로 변환하므로 앱과 함께 인터프리터를 배포하지 않습니다.

## 프리뷰에 포함된 내용 {#whats-in-the-preview}

- **프레임워크**: 레이아웃, 복잡한 문자 체계 및 이모지의 정확한 텍스트 셰이핑, 이미지, SVG, 사용자 정의 셰이더, 접근성 시맨틱, ICU 복수형 기반 i18n, 영속성.
- **`viso` CLI**: `new`, `run`, `check`, `fmt`, `test`, `snapshot`, `inspect`, `profile`, `build`, `package`, `export`. 모두 도구를 위한 JSON 모드를 제공합니다.
- **편집기 지원**: 언어 서버와 VSCode 및 Zed 확장 기능.
- **확장 라이브러리**: 차트, 코드 편집기, 지도, 2D/3D 게임 프로필을 갖춘 게임 엔진.
- **플랫폼 플러그인**: 네트워크, 카메라, 위치 정보, BLE, 푸시, 보안 저장소, 공유, 웹뷰 등. 각각 모든 플랫폼에서 하나의 Rust API를 제공합니다.

웹에서는 세 가지 타깃을 제공합니다. `web-gpu`는 WebAssembly와 WebGPU를 통해 전체 렌더러를 실행하고, `web-dom`은 브라우저 시맨틱과 접근성 및 검색 엔진을 위해 뷰를 실제 DOM 요소로 변환하며, `web-hybrid`는 DOM 페이지와 WebGPU 아일랜드를 결합합니다.

현재 가장 완성도 높은 플랫폼은 macOS입니다. iOS Simulator, Android 에뮬레이터, 브라우저에서 데모를 실행할 수 있으며 Linux와 Windows도 따라잡고 있습니다. 자세한 현황은 [플랫폼 지원](/reference/platform-support)을 참고하세요.

## 직접 사용해 보세요 {#try-it}

crates.io에서 CLI를 설치하고 앱을 생성합니다.

```bash
cargo install viso-cli
viso new hello
cd hello && viso run
```

그런 다음 `src/app.vs`를 열고 무언가 변경한 후 저장합니다.

[가이드](/ko/guide/what-is-viso)부터 시작하거나 [할 일 앱 튜토리얼](/tutorials/todo)을 따라 만들고 [데모](/ko/demos/)를 둘러보세요.

## 다음 계획 {#whats-next}

- Linux와 Windows를 macOS 수준으로 강화하고 더 많은 기기를 지원합니다.
- 여러분의 피드백을 바탕으로 많은 부분을 개선합니다.

[GitHub](https://github.com/visoui/viso)에서 이슈, 아이디어, 풀 리퀘스트를 환영합니다. 만나서 반갑습니다!
