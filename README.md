# viso-website

The source of [viso.im](https://viso.im): the home page, demos, guide, tutorials, reference,
ecosystem and blog of Viso, in English (`docs/`) and Chinese (`docs/zh/`). Built with
[VitePress](https://vitepress.dev).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in docs/.vitepress/dist
npm run preview
```

## Layout

```text
docs/
├── index.md                 home (custom components, see theme/components/Home*.vue)
├── guide/ tutorials/ reference/ demos/ ecosystem/ blog/
├── zh/                      the Chinese twin of every page, same paths
├── public/                  logo, demo posters, live demo bundles
└── .vitepress/
    ├── config.mts           nav, sidebars, locales, search, .vs highlighting
    ├── viso.tmLanguage.json the .vs grammar (from viso-ide/vscode)
    └── theme/
        ├── components/      Home*, DemoGallery, VisoDemo, LinkCards, BlogList
        ├── data/demos.ts    the demo catalogue (gallery, showcase, VisoDemo)
        └── styles/          brand variables and global polish
```

Writing conventions for pages are in [CONTRIBUTING-DOCS.md](CONTRIBUTING-DOCS.md).

## Live demos

Demos run in the browser from WebGPU bundles built out of the Viso checkout:

```bash
npm run demos                      # every demo in demos.ts
bash scripts/build-demos.sh counter gallery
VISO_DIR=/path/to/viso npm run demos
```

Bundles land in `docs/public/demos/<id>/` (not committed) and `manifest.json` lists them;
the gallery shows a **Live** badge and a “Run live” button for those ids when the visitor's
browser has WebGPU, and the screenshot otherwise.

## Deploying

The build is a static site. Serve `.wasm` as `application/wasm`. On Cloudflare Pages or
Vercel: build command `npm run build`, output directory `docs/.vitepress/dist`.
