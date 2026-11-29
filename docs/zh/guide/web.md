# Web

Viso 应用在浏览器里有三种跑法：用完整的 Viso 渲染器跑在 WebGPU 上，作为真正的 DOM 页面，或者作为带 GPU 岛的 DOM 页面。本页说明如何选择、如何在浏览器里带着 hot reload 开发，以及如何构建一个可以部署的站点。

## Web target {#the-web-targets}

| Target | 是什么 | 适合 |
|---|---|---|
| `web-gpu` | 浏览器里的 Viso 渲染器：WebAssembly 加 WebGPU，与桌面绘制的像素完全一致 | 应用、工具、游戏、自定义 shader |
| `web-dom` | 根 view 被 lower 成 HTML 和 CSS，由浏览器布局，行为跑在 WebAssembly 里 | 内容页面、浏览器原生文字、无障碍和搜索引擎 |
| `web-hybrid` | 一个 `web-dom` 页面，里面有由 Viso 渲染器绘制的 GPU 岛 | 包着图表、画布、3D 查看器的 DOM 页面 |

如果要把 view 以源码形式交给已有的 Web 项目，见[导出](/zh/guide/export)。

## 需要什么 {#what-you-need}

三者都需要 Rust target `wasm32-unknown-unknown`。`viso doctor` 会检查它，`--fix` 会把它装上：

```bash
viso doctor web-gpu --fix
```

`wasm-bindgen` 不用自己装。Web 构建使用应用 `Cargo.lock` 锁定的版本：如果 `PATH` 上的 `wasm-bindgen` 正是这个版本就直接用它，否则第一次构建时会用 `cargo install wasm-bindgen-cli --locked` 把这个版本装到 `~/.viso/tools/wasm-bindgen/<version>/` 下，之后的构建都复用它：

```text
installing wasm-bindgen 0.2.128, the version `Cargo.lock` pins, into `~/.viso/tools/wasm-bindgen/0.2.128`
```

加了 `--offline` 时不会下载任何东西，所以第一次安装需要联网一次。

优化构建还需要 Binaryen 的 `wasm-opt`。`web-gpu` 需要支持 WebGPU 的浏览器，并且页面必须是 secure context——`localhost` 就是。

## 在浏览器里运行 {#run-it-in-a-browser}

```bash
viso run web-gpu                    # build, serve, open the default browser
viso run web-gpu --browser chrome   # chrome, safari or firefox
viso run web-gpu --browser none     # serve only; open the printed URL yourself
viso run web-dom
viso run web-hybrid
```

浏览器里同样有 hot reload：

- **`web-gpu`**：保存 `.vs` 编辑会原地给页面打 patch，保留状态；Rust 编辑会重新构建并刷新。
- **`web-dom`**：`.vs`、消息目录或资源的编辑会重写页面并刷新，不重新编译 Rust。
- **`web-hybrid`**：`.vs` 编辑会重新构建应用并刷新页面。

可以在同一个 session 里并排运行多个 Web target——以及桌面。每次编辑只为它们编译一次：

```bash
viso run web-gpu web-dom            # both pages, one server: /web-gpu/ and /web-dom/
viso run web-gpu --desktop          # the browser and a native window together
```

## `viso serve`

`viso serve` 是同一种 dev session，只是不自己打开浏览器——用来在别处或其他设备上打开页面：

```bash
viso serve web-gpu                  # http://127.0.0.1:8000/
viso serve web-gpu --open           # and open it
viso serve web-gpu --port 9000
viso serve web-gpu --lan            # to the other devices on your network
viso serve web-gpu --host 0.0.0.0 --lan
viso serve                          # the target [web] default_target names
```

除非传了 `--lan`，它只监听 loopback 接口。默认端口被占用时会顺延到下一个空闲端口并提示；显式 `--port` 被占用则报错。在 `Viso.toml` 里设置默认值：

```toml [Viso.toml]
[web]
default_target = "web-gpu"

[web.serve]
port = 9000
open = true
```

::: warning 注意
`--lan` 会暴露 session：网络上任何设备都能加载页面并驱动 dev session——`viso serve` 会提醒你。另外，其他设备的浏览器只在 secure context 下提供 WebGPU，而局域网地址上的纯 HTTP 页面不是；`web-dom` 页面则没有这个问题。
:::

dev server 会发送 `X-Content-Type-Options: nosniff`、同源资源策略，以及限制脚本来源的 Content Security Policy（应用自己的请求、图片和字体不受限制）。`Host` 与所服务地址不符的请求会被拒绝，以防 DNS rebinding。

### 预览 release 或 shipping 构建 {#preview-a-release-or-shipping-build}

想看看最终发布的是什么、有多大，就用别的 profile 来 serve：

```bash
viso serve web-gpu --profile release
viso serve web-gpu --profile shipping --open
```

它会把该 profile 构建一次，然后像正式托管那样提供 `dist/web/` 里的 bundle：按浏览器接受的编码返回 `.br` 或 `.gz` 副本，为多线程 bundle 发送跨源隔离头，安全头与上文相同。这里没有 dev session——没有热重载、不会重连——改了代码要重新运行。开始服务前，它会报告页面要下载多少：

```text
[viso] the page downloads 841 KiB at startup, 1.14 MiB more as the app needs it (6.42 MiB uncompressed)
[viso] serving at http://127.0.0.1:8000/
```

每个文件按它最小的那份副本计；"more as the app needs it" 是[拆分](#how-each-profile-builds-for-the-web)构建中懒加载的那部分模块。预览一次只服务一个 target，`--no-hot-reload` 对它不适用。按 Ctrl-C 结束。

## DOM 页面 {#dom-pages}

用 `web-dom` 时，页面就是你的根 `.vs` view——`src/app.vs` 导出的组件——被转换成语义化的 HTML 和 CSS。它的 state、handler、列表、computed 值、effect 和 task 都跑在 WebAssembly 里的 Viso VM 上。永远不变的文字会直接渲染进 HTML。

并不是 GPU 能画的所有东西都有 DOM 对应物。`viso check web-dom` 会 lower 页面，并在对应行告诉你它无法表达的东西——`ShaderView`、3D 视口、Rust 构建的 widget、router 或游戏——以及应该怎么改：

```bash
viso check web-dom
```

## Hybrid 页面与岛 {#hybrid-pages-and-islands}

`web-hybrid` 让你保留 DOM 页面，同时用 Viso 渲染器绘制其中一部分。把 GPU 部分包进 `Island`：

```vs [src/app.vs]
component Chart {
    input title: String
    event picked(at: I64)
    state hits = 0
    view {
        Column {
            width: 200dp
            height: 100dp
            Text("{title}") {
                on click { hits += 1; emit picked(hits) }
            }
        }
    }
}

export component App {
    state name = "Sales"
    state last = 0
    view {
        Column {
            Text("picked {last}")
            Island {
                width: 200dp
                height: 100dp
                Chart { title: name; on picked(event) { last = event.at } }
            }
        }
    }
}
```

岛外的页面是 DOM；岛里的组件画在 canvas 上。input 从页面流进岛，岛的事件运行页面的 handler。在不拆分 view 的 target 上，`Island` 就只是包着子节点的一个 stack。

::: warning 注意
目前的限制：一个岛恰好包含一个同文件声明的组件，一个页面暂时只能有一个岛。`viso check web-hybrid` 会报告第二个岛，或者放在列表、条件分支里的岛。
:::

## 构建站点 {#build-a-site}

```bash
viso build web-gpu                       # dev
viso build web-gpu --profile shipping    # optimized for size, precompressed
viso build web-dom --profile shipping
```

`dist/web/` 里的 bundle 是一个静态站点：

```text
index.html
sw.js                        when a linked package carries a service worker
<app>.<hash>.js
<app>_bg.<hash>.wasm
<app>_bg.<hash>.wasm.br      shipping: Brotli and gzip copies
<app>_bg.<hash>.wasm.gz
```

`web-dom` 或 `web-hybrid` 的 bundle 还会有页面的 `styles.<hash>.css` 和 `page.<hash>.js`。

文件按内容命名，所以服务器可以永久缓存它们，只需重新验证 `index.html` 和 `sw.js`。`.wasm` 要以 `application/wasm` 提供，并对接受压缩的客户端提供 `.br` / `.gz` 副本。

### 各 profile 如何构建 Web {#how-each-profile-builds-for-the-web}

所有 key 都在 `Viso.toml` 的 `[profile.<name>.web]` 下：

| Key | 取值 | `dev` | `release` | `shipping` |
|---|---|---|---|---|
| `optimize` | `none`、`speed`、`size`（经由 `wasm-opt`） | `none` | `speed` | `size` |
| `strip` | 去掉 name 和 producers section | 跟随 profile 的 `strip` | ← | ← |
| `source_maps` | 为浏览器调试器保留调试信息 | 跟随 profile 的 `source_maps` | ← | ← |
| `brotli`、`gzip` | 预压缩副本 | `false` | `false` | `true` |
| `fonts` | `full` 整份嵌入字体；`subset` 只嵌入启动子集，其余按需下载 | `full` | `subset` | `subset` |
| `font_prefetch` | 首帧之后立即下载完整字体文件 | `true` | `true` | `true` |
| `split` | `auto`、`on`、`off`：把模块拆成启动部分和懒加载部分 | `auto` | `auto` | `auto` |
| `threads` | `auto`、`on`、`off`：共享内存的多线程模块 | `auto` | `auto` | `auto` |

```toml [Viso.toml]
[profile.shipping.web]
optimize = "size"
brotli = true
```

shipping 的 Web 构建需要 `wasm-opt`；没有它时，dev 和 release 构建会警告并保留未优化的模块。

::: tip 为什么 dev 模块这么大
dev 的 `.wasm` 未经优化并保留调试信息，好让浏览器调试器显示 Rust 源码和函数名——它的大部分体积（小应用也有几百 MB）就是这些 DWARF。dev 下什么都不压缩、不精简。在 `[profile.dev.web]` 下设 `source_maps = false` 可让 dev 模块小很多；想看真实下载大小，就[预览 shipping 构建](#preview-a-release-or-shipping-build)。
:::

::: details 详情
拆分与线程：`split = "auto"` 会拆分不带调试信息的 shipping 构建——由 headless Chromium（`VISO_CHROME`）加载一次页面，记下启动时调用了哪些函数，其余全部移进懒加载模块。缺少工具时会警告并发布单个模块。懒加载部分超过 8 MiB 时也一样：Chrome 只能异步实例化这么大的模块，而懒加载部分必须能当场实例化。

`threads = "on"` 用 nightly 工具链构建共享内存模块，让后台工作和游戏音频跑在 worker 上。这样的页面必须带 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp` 提供（`viso serve` 会自动发送），而这会挡住没有 CORP 或 CORS 的跨源资源——所以 `auto` 等于关闭。
:::

## 打包 {#package-it}

```bash
viso package web-gpu
```

会把同一个 bundle 写成 `dist/web/site/`，外加 `<name>-<version>-web-gpu.zip`。见[打包](/zh/guide/packaging)。

## 下一步 {#next}

- [把 view 导出为 HTML 或 SolidJS 组件](/zh/guide/export)
- [`viso serve` 的选项](/zh/reference/cli#viso-serve)
- [Viso.toml 里的 `[web]`](/zh/reference/viso-toml#web)
