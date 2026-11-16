export type DemoCategory = 'ui' | 'game' | 'map' | 'media' | 'graphics' | 'tools'

export interface Demo {
  id: string                // kebab-case, unique; also the live bundle dir name /demos/<id>/
  package: string           // cargo package name in the viso workspace (from its Cargo.toml)
  source: string            // repo path, e.g. 'examples/01-counter'
  category: DemoCategory
  title: { en: string; zh: string }
  description: { en: string; zh: string }  // 1–2 sentences, what it shows off
  tags: string[]            // short feature tags, e.g. ['state', 'button']
  poster?: string           // '/demos/posters/<id>.jpg' if a screenshot exists
  featured?: boolean        // ~6 most impressive ones
  docs?: string             // a library rather than an app: its guide page, shown instead of a run command
}

export const demos: Demo[] = [
  // ── Showcase apps ────────────────────────────────────────────────
  {
    id: 'gallery',
    package: 'viso-example-gallery',
    source: 'examples/gallery',
    category: 'ui',
    title: { en: 'Viso Gallery', zh: 'Viso Gallery 组件画廊' },
    description: {
      en: 'Every built-in widget and framework feature, live: 50 pages of controls, layout, text, forms, animation, persistence and more. A sidebar on wide windows, a navigation stack on narrow ones.',
      zh: '所有内置组件与框架能力的实时演示：控件、布局、文本、表单、动画、持久化等 50 个页面。宽窗口显示侧边栏，窄窗口切换为导航栈。',
    },
    tags: ['widgets', 'router', 'adaptive', 'i18n'],
    poster: '/demos/posters/gallery.jpg',
    featured: true,
  },
  {
    id: 'spectra',
    package: 'viso-example-spectra',
    source: 'examples/spectra',
    category: 'graphics',
    title: { en: 'Spectra', zh: 'Spectra 渲染展示' },
    description: {
      en: 'A showcase of what the renderer draws: an infinite zoom into a galaxy with vectors sharp at 10 000×, shader art written in .vs, thousands of shapes a frame, glass and light, and typography.',
      zh: '渲染器能力展示：矢量在 10 000 倍下依然清晰的银河无限缩放、用 .vs 写的 shader 艺术、每帧数千个图形的压力测试、玻璃与光影，以及排版。',
    },
    tags: ['zoom', 'shaders', 'blur', 'typography'],
    poster: '/demos/posters/spectra.jpg',
    featured: true,
  },
  {
    id: 'vcall',
    package: 'viso-example-vcall',
    source: 'examples/vcall',
    category: 'ui',
    title: { en: 'vcall messenger', zh: 'vcall 即时通讯' },
    description: {
      en: 'A messenger written in .vs on made-up data: chats, contacts, moments and a profile, with a rail, list and conversation that adapt from desktop to phone. Friends answer what you write.',
      zh: '用 .vs 写的即时通讯应用（模拟数据）：聊天、通讯录、朋友圈与个人页，侧栏、列表与会话随窗口从桌面自适应到手机。好友会回复你发的消息。',
    },
    tags: ['adaptive', 'lists', 'i18n', 'chat'],
    poster: '/demos/posters/vcall.jpg',
    featured: true,
  },
  {
    id: 'larder',
    package: 'viso-example-larder',
    source: 'examples/larder',
    category: 'ui',
    title: { en: 'Larder', zh: 'Larder 厨房助手' },
    description: {
      en: 'A kitchen companion in .vs: a recipe box loaded as a resource, a shopping list grouped by aisle, a week planner and kitchen timers. The list, plan and settings persist across launches.',
      zh: '用 .vs 写的厨房助手：以 resource 加载的菜谱、按货架分组的购物清单、一周菜单与厨房计时器。清单、计划与设置在重启后保留。',
    },
    tags: ['persist', 'resource', 'forms', 'navigation'],
    poster: '/demos/posters/larder.jpg',
    featured: true,
  },
  {
    id: 'materials',
    package: 'viso-example-materials',
    source: 'examples/materials',
    category: 'graphics',
    title: { en: 'Materials', zh: 'Materials 材质' },
    description: {
      en: 'Six looks over a moving picture: skeuomorphism, Aqua, background blur, glassmorphism, acrylic and liquid glass whose pills melt into one surface, beside a sidebar of the window’s system material.',
      zh: '在动态画面上叠加的六种质感：拟物、Aqua、背景模糊、玻璃拟态、亚克力，以及会融合成一体的液态玻璃；侧栏使用窗口的系统材质。',
    },
    tags: ['blur', 'glass', 'shadows', 'vibrancy'],
    poster: '/demos/posters/materials.jpg',
  },

  // ── Games ────────────────────────────────────────────────────────
  {
    id: 'game2d',
    package: 'viso-example-game2d',
    source: 'examples/game2d',
    category: 'game',
    title: { en: 'Moonmint (2D platformer)', zh: 'Moonmint（2D 平台跳跃）' },
    description: {
      en: 'A small 2D platformer written in .vs: Pip hops the ledges of a moonlit hollow catching mints before they sour into Grumbles. Sprites and tiles through an orthographic camera, planar rigid physics, and a HUD made of ordinary components.',
      zh: '用 .vs 写的 2D 平台跳跃小游戏：Pip 在月光下的山谷里跳跃，赶在薄荷糖变成 Grumble 之前接住它们。正交相机绘制精灵与瓦片，平面刚体物理，HUD 就是普通组件。',
    },
    tags: ['game', 'sprites', 'physics', 'hud'],
    poster: '/demos/posters/game2d.jpg',
    featured: true,
  },
  {
    id: 'game3d',
    package: 'viso-example-game3d',
    source: 'examples/game3d',
    category: 'game',
    title: { en: 'Starfall Isle (3D)', zh: 'Starfall Isle（3D 小游戏）' },
    description: {
      en: 'A small 3D game written in .vs: Pip gathers the shards of a fallen star across a terraced island and relights the beacon while Mossbacks chase and clockwork Tickers patrol. HUD, title and pause cards sit over a GameViewport.',
      zh: '用 .vs 写的 3D 小游戏：Pip 在梯田小岛上收集坠落星星的碎片并重新点亮灯塔，同时躲避追逐的 Mossback 和巡逻的发条 Ticker。HUD、标题与暂停卡片叠在 GameViewport 之上。',
    },
    tags: ['game', '3d', 'terrain', 'ai'],
    poster: '/demos/posters/game3d.jpg',
    featured: true,
  },

  // ── Maps ─────────────────────────────────────────────────────────
  {
    id: 'map',
    package: 'viso-example-map',
    source: 'examples/map',
    category: 'map',
    title: { en: 'Offline navigator', zh: '离线导航' },
    description: {
      en: 'An offline navigator over real OpenStreetMap data: vector base map, place search and car, bike or walking routes all run on the device. A simulated drive follows the route with a tilted camera, standing buildings and turn-by-turn banners.',
      zh: '基于真实 OpenStreetMap 数据的离线导航：矢量底图、地点搜索以及驾车、骑行、步行路线全部在设备上运行。模拟驾驶时相机倾斜跟随，建筑立体呈现，并显示逐向导航提示。',
    },
    tags: ['vector-tiles', 'routing', 'navigation', 'offline'],
  },
  {
    id: 'osm-map',
    package: 'viso-example-osm-map',
    source: 'examples/osm-map',
    category: 'map',
    title: { en: 'Viso Maps', zh: 'Viso Maps 在线地图' },
    description: {
      en: 'The world from OpenStreetMap’s own services: raster tiles with a disk cache, Nominatim search, nearby places from Overpass and a long press that drops a pin and looks up its address. The page is .vs over a Rust map widget.',
      zh: '直接使用 OpenStreetMap 服务的地图：带磁盘缓存的栅格瓦片、Nominatim 搜索、Overpass 周边地点，长按落点并查询地址。页面用 .vs 编写，地图是一个 Rust 组件。',
    },
    tags: ['raster-tiles', 'search', 'network', 'native-widget'],
  },

  // ── Media ────────────────────────────────────────────────────────
  {
    id: 'video-player',
    package: 'viso-example-video-player',
    source: 'examples/video-player',
    category: 'media',
    title: { en: 'Viso TV', zh: 'Viso TV 视频页' },
    description: {
      en: 'A video page in .vs: a player with bullet comments flying over it, speed, loop and autoplay, episodes, likes and comments, in two columns on a wide window and one on a phone. Plays on the platform’s own decoder, including HLS.',
      zh: '用 .vs 写的视频页：带弹幕的播放器，倍速、循环与自动播放，选集、点赞与评论；宽窗口两栏、手机单栏。使用平台自带解码器播放，支持 HLS。',
    },
    tags: ['video', 'danmaku', 'file-picker', 'adaptive'],
  },
  {
    id: 'video',
    package: 'viso-example-video',
    source: 'examples/video',
    category: 'media',
    title: { en: 'Video', zh: '视频播放' },
    description: {
      en: 'A clip from assets/ played through the platform’s hardware decoder under the framework’s controls, with buttons steering the same two-way `playing` state.',
      zh: '通过平台硬件解码器播放 assets/ 中的视频片段，使用框架自带的控制条，按钮与控制条共享同一个双向绑定的 `playing` 状态。',
    },
    tags: ['video', 'assets', 'binding'],
  },
  {
    id: 'images',
    package: 'viso-example-images',
    source: 'examples/images',
    category: 'media',
    title: { en: 'Images', zh: '图片资源' },
    description: {
      en: 'A photo and an SVG icon from assets/, named with asset("…"), checked at compile time and embedded in the build. A button switches between two photos; only the one shown is decoded.',
      zh: '展示 assets/ 中的照片与 SVG 图标：用 asset("…") 引用，编译期检查并嵌入构建产物。按钮在两张照片间切换，只解码正在显示的那张。',
    },
    tags: ['assets', 'image', 'svg'],
  },

  // ── Graphics ─────────────────────────────────────────────────────
  {
    id: 'custom-shader',
    package: 'viso-example-10-custom-shader',
    source: 'examples/10-custom-shader',
    category: 'graphics',
    title: { en: 'Custom shader', zh: '自定义 Shader' },
    description: {
      en: 'Shaders written in .vs: ripples whose ring count a slider drives through a state, spreading with the window’s clock, and a lens that samples an image through its own sampler.',
      zh: '用 .vs 编写的 shader：涟漪的圈数由滑块经 state 驱动、随窗口时钟扩散；另一个“透镜”shader 通过自己声明的 sampler 采样图片。',
    },
    tags: ['shader', 'ShaderView', 'texture'],
  },
  {
    id: 'charts',
    package: 'viso-charts',
    docs: '/ecosystem/charts',
    source: 'extras/charts',
    category: 'graphics',
    title: { en: 'Charts', zh: 'Charts 图表' },
    description: {
      en: 'Line, area, bar and scatter charts and sparklines from the viso-charts extra: smooth curves, gaps for missing values, stacked bars, a crosshair readout and an accessible legend.',
      zh: '来自 viso-charts 扩展的折线图、面积图、柱状图、散点图与迷你图：平滑曲线、缺失值断开、堆叠柱，以及十字准线读数和无障碍图例。',
    },
    tags: ['charts', 'data-viz', 'extras'],
    poster: '/demos/posters/charts.jpg',
  },

  // ── Framework basics ─────────────────────────────────────────────
  {
    id: 'counter',
    package: 'viso-example-01-counter',
    source: 'examples/01-counter',
    category: 'ui',
    title: { en: 'Counter', zh: '计数器' },
    description: {
      en: 'The first interactive Viso app: a button increments a reactive state, and only the one node bound to it updates, with its count exposed to assistive technology.',
      zh: '第一个可交互的 Viso 应用：按钮递增一个响应式 state，只有绑定它的那个节点会更新，计数同时暴露给辅助技术。',
    },
    tags: ['state', 'button', 'accessibility'],
    poster: '/demos/posters/counter.jpg',
  },
  {
    id: 'hello-world',
    package: 'viso-example-hello-world',
    source: 'examples/hello_world',
    category: 'ui',
    title: { en: 'Hello, world', zh: 'Hello, world' },
    description: {
      en: 'The minimal Viso app: one centered label mixing English, Chinese, Thai and a color emoji, shaped across scripts from the system’s fonts.',
      zh: '最小的 Viso 应用：一个居中的标签混排英文、中文、泰文与彩色 emoji，使用系统字体完成跨文字排版。',
    },
    tags: ['text', 'layout', 'fonts'],
  },
  {
    id: 'persist',
    package: 'viso-example-persist',
    source: 'examples/persist',
    category: 'ui',
    title: { en: 'Persisted tally', zh: '持久化计数' },
    description: {
      en: 'A tally that outlives the app: an @persist state loads before the view mounts and is stored on every change, while a plain state starts over each run.',
      zh: '一个在应用退出后依然保留的计数：@persist 的 state 在视图挂载前加载、每次变化都会保存，普通 state 则每次启动重新开始。',
    },
    tags: ['persist', 'state'],
  },
  {
    id: 'i18n',
    package: 'viso-example-i18n',
    source: 'examples/i18n',
    category: 'ui',
    title: { en: 'Localized inbox', zh: '多语言收件箱' },
    description: {
      en: 'Every label comes from message catalogs through tr, checked at compile time and shown in the reader’s locale with its plural rules and digits, including right-to-left Arabic.',
      zh: '所有文案都通过 tr 取自消息目录，编译期校验，并按读者的 locale 显示对应的复数规则与数字，包括从右到左的阿拉伯语。',
    },
    tags: ['i18n', 'plural', 'rtl'],
  },
  {
    id: 'navigation',
    package: 'viso-example-04-navigation',
    source: 'examples/04-navigation',
    category: 'ui',
    title: { en: 'Navigation', zh: '导航' },
    description: {
      en: 'A mail app’s navigation: routes are a Rust enum, the router keeps a page per route on its back stack, and a mail:// link opens its page over the inbox.',
      zh: '邮件应用的导航：路由是一个 Rust enum，路由视图为每个页面维护返回栈，mail:// 链接可直接打开对应页面。',
    },
    tags: ['router', 'deep-links', 'back-stack'],
  },
  {
    id: 'native-widget',
    package: 'viso-example-11-native-widget',
    source: 'examples/11-native-widget',
    category: 'ui',
    title: { en: 'Native widget', zh: '原生组件' },
    description: {
      en: 'A .vs panel showing a gauge built in Rust: the view binds its level both ways and counts its presses, like any built-in widget.',
      zh: '一个 .vs 面板使用 Rust 编写的仪表组件：视图双向绑定它的 level 并统计点击次数，用法与内置组件一样。',
    },
    tags: ['rust', 'native-widget', 'binding'],
  },
  {
    id: 'pointer',
    package: 'viso-example-pointer',
    source: 'examples/pointer',
    category: 'ui',
    title: { en: 'Cursors and pointer lock', zh: '光标与指针锁定' },
    description: {
      en: 'The mouse beyond clicks: a cursor the app draws itself, the system crosshair, and a panel that locks the pointer and reads its motion as deltas.',
      zh: '点击之外的鼠标能力：应用自绘的光标、系统十字光标，以及锁定指针并以增量读取移动的面板。',
    },
    tags: ['pointer', 'cursor', 'input'],
  },
  {
    id: 'shell',
    package: 'viso-example-shell',
    source: 'examples/shell',
    category: 'ui',
    title: { en: 'Tray and badge', zh: '托盘与角标' },
    description: {
      en: 'The app in the desktop shell beyond its window: a tray icon (the menu bar on macOS) with a tooltip and menu, and a badge on the dock or taskbar icon.',
      zh: '窗口之外的桌面集成：带提示和菜单的系统托盘图标（macOS 上为菜单栏），以及程序坞或任务栏图标上的角标。',
    },
    tags: ['tray', 'menu', 'desktop'],
  },
  {
    id: 'links',
    package: 'viso-example-links',
    source: 'examples/links',
    category: 'ui',
    title: { en: 'Open links', zh: '打开链接' },
    description: {
      en: 'Viso.toml declares a URL scheme, so the system starts the app for visolinks://… or hands it the link while it runs.',
      zh: '在 Viso.toml 中声明 URL scheme，系统会为 visolinks://… 启动应用，或在运行时把链接交给它。',
    },
    tags: ['deep-links', 'url-scheme'],
  },

  // ── Tools ────────────────────────────────────────────────────────
  {
    id: 'code-editor',
    package: 'viso-example-code-editor',
    source: 'examples/code-editor',
    category: 'tools',
    title: { en: 'Code editor', zh: '代码编辑器' },
    description: {
      en: 'The viso-code-editor extra on a .vs file: multiple cursors, folding, search and replace, and smooth scrolling through very large files. With viso-lsp it shows diagnostics and goes to definitions.',
      zh: 'viso-code-editor 扩展打开 .vs 文件：多光标、折叠、查找替换，超大文件依然流畅滚动。配合 viso-lsp 可显示诊断并跳转到定义。',
    },
    tags: ['editor', 'lsp', 'extras'],
  },
]
