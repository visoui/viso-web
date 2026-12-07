# 설치 {#installation}

이 페이지에서는 명령줄 도구 `viso`와 `.vs` 언어 서버를 컴퓨터에 설치하는 방법과 각 타깃의 요구 사항을 설명합니다. 준비를 마치면 첫 번째 앱을 만들고 실행할 수 있습니다.

## 사전 요구 사항 {#prerequisites}

- **Rust** 1.98 이상을 [rustup](https://rustup.rs)으로 설치합니다.
- **C 링커**: macOS에서는 Xcode Command Line Tools, Windows에서는 Visual Studio Build Tools, Linux에서는 `cc`가 필요합니다.
- **GPU 드라이버**: macOS에서는 Metal, Windows에서는 Direct3D 12, Linux에서는 Vulkan을 사용합니다.

데스크톱의 요구 사항은 이것이 전부입니다. 모바일 및 웹 타깃에는 조금 더 준비해야 합니다. [타깃별 요구 사항](#what-each-target-needs)을 참고하세요.

## CLI 설치 {#install-the-cli}

crates.io에서 CLI를 설치합니다.

```bash
cargo install viso-cli
```

`viso`가 `~/.cargo/bin`에 설치됩니다. 정상적으로 작동하는지 확인하세요.

```bash
viso --version
viso doctor
```

`viso doctor`는 컴퓨터의 Rust 툴체인, 링커, GPU 백엔드, 웹 도구, 언어 서버를 검사하고 부족한 항목과 설치 방법을 출력합니다.

::: tip 저장소 체크아웃으로 작업하기
아직 출시되지 않은 변경 사항을 사용하거나 Viso 자체를 개발하려면 복제한 저장소에서 CLI를 설치하고, `--framework`로 새 프로젝트가 해당 저장소를 참조하도록 지정하세요.

```bash
git clone https://github.com/visoui/viso viso
cargo install --path viso/tools/cli
viso new my_app --framework path/to/viso
```
:::

## 언어 서버 설치 {#install-the-language-server}

편집기는 `viso-lsp`를 통해 `.vs` 파일의 진단, 자동 완성, 호버 정보, 이름 변경, 포맷팅 기능을 제공합니다. CLI와 동일한 버전을 설치하세요.

```bash
cargo install viso-lsp
```

체크아웃에서 설치할 때는 대신 `cargo install --path viso/crates/lsp`를 사용합니다. `viso lsp --stdio`는 `viso`와 같은 위치 또는 `PATH`에서 서버를 찾으며, `viso doctor`는 서버가 없거나 버전이 다르면 경고합니다. VSCode 또는 Zed 설정은 [편집기 설정](/guide/editor-setup)을 참고하세요.

## 업데이트 {#update}

CLI와 언어 서버를 최신 릴리스로 업데이트한 다음, 프로젝트 디렉터리에서 프로젝트를 해당 버전으로 업그레이드합니다.

```bash
viso update            # cargo install the newest viso and viso-lsp
viso upgrade           # in a project: its viso crates to the CLI's version
```

`viso update --check`는 새 릴리스가 있는지만 알려 줍니다. 터미널에서 명령을 실행할 때도 2시간마다 자동으로 알립니다(`VISO_NO_UPDATE_CHECK=1`로 비활성화할 수 있습니다). 체크아웃에서 설치한 CLI는 해당 체크아웃에서 업데이트합니다. [`viso update`](/reference/cli#viso-update)와 [`viso upgrade`](/reference/cli#viso-upgrade)를 참고하세요.

## 셸 자동 완성 {#shell-completion}

`viso completion`은 셸의 자동 완성 스크립트를 생성합니다. 명령, 옵션, 타깃, 구성 키, 시뮬레이터 및 에뮬레이터 프로필, 테스트 시나리오를 자동 완성할 수 있습니다.

::: code-group

```bash [zsh]
viso completion zsh > ~/.zfunc/_viso    # with ~/.zfunc on your fpath
```

```bash [bash]
viso completion bash > ~/.local/share/bash-completion/completions/viso
```

```bash [fish]
viso completion fish > ~/.config/fish/completions/viso.fish
```

```powershell [PowerShell]
viso completion powershell >> $PROFILE
```

:::

`viso`를 업그레이드한 후 스크립트를 다시 생성하세요.

## 타깃별 요구 사항 {#what-each-target-needs}

`viso doctor <target>`는 특정 타깃에 아직 부족한 항목을 알려 줍니다. `--fix` 옵션을 사용하면 누락된 Rust 타깃을 `rustup`으로 추가하는 등 가능한 범위에서 작고 되돌릴 수 있는 수정만 수행합니다.

```bash
viso doctor web-gpu --fix
viso doctor android
```

| 타깃 | 요구 사항 | 설치 방법 |
|---|---|---|
| 데스크톱 | Rust, 링커, GPU 드라이버 | [사전 요구 사항](#prerequisites) 참고 |
| `headless` | 데스크톱 요구 사항 외에는 없음 | — |
| `ios` | macOS, 라이선스에 동의한 Xcode, iOS Simulator 런타임 | `viso ios use <runtime> --download` |
| `android` | Android SDK, NDK, 에뮬레이터, 시스템 이미지, JDK | `viso android use 36`으로 테스트된 구성 다운로드 |
| `web-gpu`, `web-dom`, `web-hybrid` | Rust의 `wasm32-unknown-unknown` 타깃, 최적화 빌드용 `wasm-opt`. 첫 웹 빌드에서 `Cargo.lock`에 고정된 `wasm-bindgen` 설치 | `viso doctor web-gpu --fix`, Binaryen의 `wasm-opt` |

::: info Viso의 다운로드 저장 위치
Viso가 설치하는 SDK 및 도구(예: 웹 빌드에 필요한 `wasm-bindgen`)와 직접 생성한 시뮬레이터 및 에뮬레이터 프로필은 `~/.viso/`에 저장됩니다. `VISO_HOME`으로 위치를 변경할 수 있습니다. 이 디렉터리의 내용은 프로젝트나 버전 관리에 포함하지 않습니다.
:::

모바일 환경에 대한 자세한 내용은 [모바일](/guide/mobile)을, 브라우저에 대한 내용은 [웹](/guide/web)을 참고하세요.

## 다음 단계 {#next}

[첫 번째 앱 만들기 →](/guide/first-app)
