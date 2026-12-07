---
title: "데모"
description: "저장소의 실제 Viso 앱: 채팅, 레시피, 게임, 차트, 지도 및 셰이더."
aside: false
outline: false
prev: false
next: false
---

# 데모

여기 있는 모든 데모는 [Viso 저장소](https://github.com/visoui/viso/tree/main/examples)의 실제 앱입니다. 몇 개의 `.vs` 파일과 약간의 Rust로 구성됩니다. 데모를 열어 기능을 확인하거나 소스 코드를 읽거나 자신의 컴퓨터에서 실행해 보세요. **Live** 배지가 있는 데모는 WebGPU를 통해 이 브라우저에서도 바로 실행됩니다.

> 일부 데모의 레이블과 설명은 아직 영어로 제공됩니다.

<DemoGallery />

::: tip 직접 데모 실행하기
저장소를 복제한 후 데모 패키지를 실행하세요. 명령은 각 데모 패널에 표시됩니다.

```bash
git clone https://github.com/visoui/viso
cd viso
cargo run --release -p viso-example-01-counter
```

실행하는 동안 `.vs` 파일을 편집하여 [핫 리로드](/guide/hot-reload) 동작을 확인하세요.
:::
