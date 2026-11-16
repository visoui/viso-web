# 导出到 Web 项目

`viso export` 把一个 view 变成由别的 Web 项目拥有的源码：纯 HTML 和 CSS，或者一个 SolidJS 组件。本页介绍哪些东西能导出、每个导出器怎么用，以及再次导出时如何保护你手动改过的内容。

```bash
viso export html           # dist-html/: index.html, styles.css, app.js
viso export solid          # web-solid/: a Vite project with a SolidJS component
```

::: info 说明
导出还是构建？`viso build web-dom` 产出的页面继续跑在 Viso 上——带 hot reload、Viso VM 和它的资源系统。`viso export` 产出的是独立的代码：它从你的 `.vs` 源码生成，不会被读回，你可以把它拷出去像其他代码一样维护。Web target 见 [Web](/zh/guide/web)。
:::

## 选择组件 {#choosing-the-component}

两个导出器都导出 `src/app.vs` 导出的组件，或你指定的那个，其 input 取默认值：

```bash
viso export html ui::Card --out card
viso export solid ui::Card --out card-solid
```

## 哪些能导出 {#what-exports}

导出器读取编译器对你的 view 的处理结果——节点、样式、行为和资源——在写出任何东西之前先把每一部分分类。每个部分要么直接映射到 Web（`Button` 就是 `<button>`，column 就是 flex box，label 就是它的无障碍名称），要么通过一个生成的小 helper 映射，要么无法导出。

能导出的有：

- state、action 和事件 handler，computed 值；
- 列表和条件分支，以及 region 挂载的组件；
- task、effect 和资源；
- 主题；
- 所有 locale 的本地化文字，加载时选出最接近浏览器语言的那个；
- 自适应环境——窗口尺寸、size class、安全区域、减弱动画——以浏览器报告的为准。

没有任何东西会被悄悄丢掉。无法导出的东西会在对应行报错，点名是哪个节点、它需要什么、应该改用什么：

```text
error[EXPORT_HTML_GPU_ONLY_NODE]: a `Ripple` paints with a shader, which no HTML element runs
 --> src/app.vs:14:13
   |
14 |             Ripple { width: 120dp; height: 120dp; }
   |             ^^^^^^
 = note: build for the browser with the Viso renderer: `viso build web-gpu`, or with DOM and GPU islands: `viso build web-hybrid`
 = note: or rewrite the node with widgets HTML has
```

游戏 system 不能导出。

## `viso export html`

```bash
viso export html
viso export html --static          # no JavaScript; fail on anything that needs it
viso export html --out site
```

输出是语义化的 HTML、带 class 和变量的 CSS，以及——只在 view 运行时会变化时才有的——`app.js`，直接更新元素的纯 JavaScript。它不依赖任何框架。页面用到的资源会复制到 `assets/` 下。同样的源码永远得到同样的字节。

`--static` 用于必须在没有脚本时也能工作的页面：需要 JavaScript 才能变化的 view 会直接报错（`EXPORT_HTML_DYNAMIC_REQUIRED`）。

## `viso export solid`

```bash
viso export solid
cd web-solid
npm install
npm run dev
```

```text
web-solid/
├── package.json        solid-js, vite, vite-plugin-solid, typescript
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── index.tsx
    ├── App.tsx                          mounts the exported component
    ├── components/<Name>.tsx            JSX, signals, props
    ├── components/<Name>.behavior.ts    the behavior, as TypeScript
    ├── viso/runtime.js (+ .d.ts)        value semantics and the store
    ├── styles.css
    └── assets/
```

组件的 input 变成它的 props。Viso 不会运行包管理器：再次导出时，`node_modules/`、`dist/` 和 lockfile 都保持不动。Vite 需要 Node.js 20.19 或更新。导出完成后，`viso export solid` 会按 `export.solid.package_manager` 指定的包管理器打印接下来要运行的命令——`npm`（默认）、`pnpm`、`yarn` 或 `bun`。

Solid 导出器和 HTML 导出器做同样的取舍——两者共用同一套 lowering——所以一个支持的，另一个也支持。

## 再次导出 {#exporting-again}

导出目录整体替换：先写在旁边，再换进来，所以失败时旧目录完好无损。目录里的 `.viso-generated.json` 记录它写出的每个文件和哈希。

如果目录里有不是导出写的文件，或者你后来改过的文件，导出会以 `EXPORT_CONFLICT` 停下并列出它们。`--force` 照样替换：

```bash
viso export html --force
```

::: warning 注意
项目根目录、它的上级目录、`src/` 和 `assets/` 永远不能作为导出目录。
:::

## 配置 {#configuration}

```toml [Viso.toml]
[export.html]
out_dir = "dist-html"

[export.solid]
out_dir = "web-solid"
package_manager = "pnpm"
```

`--out` 相对当前目录；`out_dir` 相对项目根目录，并且必须在项目内。

## 下一步 {#next}

- [Web target](/zh/guide/web)
- [`viso export` 的选项](/zh/reference/cli#viso-export)
