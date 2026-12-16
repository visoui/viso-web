import { defineConfig, type DefaultTheme } from "vitepress";
import visoGrammar from "./viso.tmLanguage.json";
import { LABELS, THEME_LABELS } from "./labels";
import { RELEASE } from "./release";

const REPO = "https://github.com/visoui/viso";
const SITE = "https://viso.im";

type Lang = "en" | "zh" | "de" | "es" | "fr" | "ja" | "ko" | "pt";
type Item = [path: string, en: string, zh: string];

/** The languages beside English and Chinese, each under its own prefix. */
const MORE: { code: Lang; label: string; lang: string }[] = [
  { code: "de", label: "Deutsch", lang: "de-DE" },
  { code: "es", label: "Español", lang: "es-ES" },
  { code: "fr", label: "Français", lang: "fr-FR" },
  { code: "ja", label: "日本語", lang: "ja-JP" },
  { code: "ko", label: "한국어", lang: "ko-KR" },
  { code: "pt", label: "Português", lang: "pt-BR" },
];

/** Every locale's prefix and `hreflang`, English first. */
const ALL: { prefix: string; hreflang: string }[] = [
  { prefix: "", hreflang: "en" },
  { prefix: "zh/", hreflang: "zh-CN" },
  ...MORE.map((m) => ({ prefix: `${m.code}/`, hreflang: m.lang })),
];

/** The path prefix of `lang`'s pages: none for English. */
const prefixOf = (lang: Lang) => (lang === "en" ? "" : `/${lang}`);

/** A nav or sidebar label in `lang`, English where it has no translation. */
const label = (lang: Lang, en: string, zh: string) =>
  lang === "zh" ? zh : lang === "en" ? en : (LABELS[lang]?.[en] ?? en);

/** A sidebar group whose links carry the locale prefix. */
function group(
  lang: Lang,
  en: string,
  zh: string,
  items: Item[],
  collapsed?: boolean,
): DefaultTheme.SidebarItem {
  const prefix = prefixOf(lang);
  return {
    text: label(lang, en, zh),
    collapsed,
    items: items.map(([path, ten, tzh]) => ({
      text: label(lang, ten, tzh),
      link: `${prefix}/${path}`,
    })),
  };
}

function sidebar(lang: Lang): DefaultTheme.Sidebar {
  const p = prefixOf(lang);
  return {
    [`${p}/guide/`]: [
      group(lang, "Getting Started", "开始", [
        ["guide/what-is-viso", "What is Viso?", "Viso 是什么"],
        ["guide/comparison", "Comparison", "对比"],
        ["guide/installation", "Installation", "安装"],
        ["guide/first-app", "Your First App", "第一个应用"],
        ["guide/project-structure", "Project Structure", "项目结构"],
      ]),
      group(lang, "Essentials", "基础", [
        ["guide/components", "Components", "组件"],
        ["guide/state", "State & Reactivity", "状态与响应式"],
        ["guide/views", "Views", "视图"],
        ["guide/layout", "Layout", "布局"],
        ["guide/styling", "Styles & Themes", "样式与主题"],
        ["guide/text", "Text & Fonts", "文本与字体"],
        ["guide/assets", "Images & Assets", "图片与资源"],
        ["guide/accessibility", "Accessibility", "无障碍"],
      ]),
      group(lang, "Building Apps", "构建应用", [
        ["guide/i18n", "Internationalization", "国际化"],
        ["guide/persistence", "Persistence", "持久化"],
        ["guide/navigation", "Navigation", "导航"],
        [
          "guide/async",
          "Actions, Tasks & Effects",
          "异步：Action / Task / Effect",
        ],
        ["guide/rust-integration", "Rust Integration", "与 Rust 集成"],
        ["guide/native-widgets", "Native Widgets", "原生控件"],
        ["guide/calls", "Build a Call App", "做一个通话应用"],
        ["guide/shaders", "Custom Shaders", "自定义着色器"],
        ["guide/game", "Game Profile", "游戏开发"],
        ["guide/game-world", "Building Worlds", "搭建世界"],
        ["guide/game-characters", "Characters & Animation", "角色与动画"],
        ["guide/game-3d", "3D Effects", "3D 特效"],
        ["guide/game-audio", "Audio & Haptics", "音频与触感"],
      ]),
      group(lang, "Workflow", "开发流程", [
        ["guide/hot-reload", "Hot Reload", "热重载"],
        ["guide/checking", "Checking & Formatting", "检查与格式化"],
        ["guide/testing", "Testing", "测试"],
        ["guide/debugging", "Inspect & Profile", "调试与性能分析"],
        ["guide/editor-setup", "Editor Setup", "编辑器配置"],
      ]),
      group(lang, "Ship It", "发布", [
        ["guide/web", "Web", "Web"],
        ["guide/mobile", "iOS & Android", "iOS 与 Android"],
        ["guide/desktop", "Menus, Tray & Icons", "菜单、托盘与图标"],
        ["guide/packaging", "Building & Packaging", "构建与打包"],
        ["guide/export", "Exporting to Web Projects", "导出到 Web 项目"],
        ["guide/troubleshooting", "Troubleshooting", "疑难排查"],
      ]),
    ],
    [`${p}/tutorials/`]: [
      group(lang, "Tutorials", "实战教程", [
        ["tutorials/", "Overview", "概览"],
        ["tutorials/todo", "Build a Todo App", "做一个待办应用"],
        ["tutorials/game-2d", "Build a 2D Game", "做一个 2D 游戏"],
        ["tutorials/game-3d", "Build a 3D Game", "做一个 3D 游戏"],
        [
          "tutorials/custom-shader",
          "Write a Custom Shader",
          "编写自定义着色器",
        ],
        ["tutorials/plugins", "Use Platform Plugins", "使用平台插件"],
      ]),
    ],
    [`${p}/reference/`]: [
      group(lang, "Reference", "参考", [["reference/", "Overview", "概览"]]),
      group(lang, "Viso DSL", "Viso DSL", [
        ["reference/dsl/lexical", "Lexical Structure", "词法"],
        ["reference/dsl/declarations", "Declarations", "声明"],
        ["reference/dsl/views", "Views & Styles", "视图与样式"],
        [
          "reference/dsl/expressions",
          "Statements & Expressions",
          "语句与表达式",
        ],
        ["reference/dsl/types", "Types", "类型系统"],
      ]),
      group(lang, "UI", "UI", [
        ["reference/widgets", "Built-in Widgets", "内置组件"],
      ]),
      group(lang, "Libraries", "库", [
        ["reference/stdlib", "Standard Library", "标准库"],
        ["reference/game", "Game API", "游戏 API"],
      ]),
      group(lang, "Tooling", "工具", [
        ["reference/cli", "CLI", "命令行 CLI"],
        ["reference/viso-toml", "Viso.toml", "Viso.toml"],
        ["reference/diagnostics", "Diagnostics", "诊断码"],
        ["reference/platform-support", "Platform Support", "平台支持"],
      ]),
    ],
    [`${p}/ecosystem/`]: [
      group(lang, "Ecosystem", "生态", [
        ["ecosystem/", "Overview", "概览"],
        ["ecosystem/extensions", "Platform Plugins", "平台插件"],
      ]),
      group(lang, "Extras", "扩展库", [
        ["ecosystem/charts", "Charts", "图表"],
        ["ecosystem/code-editor", "Code Editor", "代码编辑器"],
        ["ecosystem/map", "Maps", "地图"],
        ["ecosystem/game", "Game Engine", "游戏引擎"],
      ]),
    ],
  };
}

function nav(lang: Lang): DefaultTheme.NavItem[] {
  const p = prefixOf(lang);
  const t = (en: string, zh: string) => label(lang, en, zh);
  return [
    {
      text: t("Guide", "指南"),
      link: `${p}/guide/what-is-viso`,
      activeMatch: `^${p}/guide/`,
    },
    {
      text: t("Tutorials", "教程"),
      link: `${p}/tutorials/`,
      activeMatch: `^${p}/tutorials/`,
    },
    {
      text: t("Reference", "参考"),
      link: `${p}/reference/`,
      activeMatch: `^${p}/reference/`,
    },
    {
      text: t("Demos", "演示"),
      link: `${p}/demos/`,
      activeMatch: `^${p}/demos/`,
    },
    {
      text: t("Ecosystem", "生态"),
      link: `${p}/ecosystem/`,
      activeMatch: `^${p}/ecosystem/`,
    },
    { text: t("Blog", "博客"), link: `${p}/blog/`, activeMatch: `^${p}/blog/` },
    {
      text: t(`${RELEASE} preview`, `${RELEASE} 预览版`),
      items: [
        { text: t("Release notes", "版本说明"), link: `${p}/blog/hello-viso` },
        { text: t("Source code", "源代码"), link: REPO },
        { text: t("Issues", "问题反馈"), link: `${REPO}/issues` },
      ],
    },
  ];
}

const zhSearch: DefaultTheme.LocalSearchOptions["translations"] = {
  button: { buttonText: "搜索文档", buttonAriaLabel: "搜索文档" },
  modal: {
    displayDetails: "显示详情",
    resetButtonTitle: "清除查询",
    backButtonTitle: "关闭搜索",
    noResultsText: "没有找到结果",
    footer: { selectText: "选择", navigateText: "切换", closeText: "关闭" },
  },
};

export default defineConfig({
  title: "Viso",
  cleanUrls: true,
  lastUpdated: true,
  sitemap: { hostname: SITE },

  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: "/logo.avif" }],
    ["meta", { name: "theme-color", content: "#7c5cff" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "Viso" }],
    ["meta", { property: "og:image", content: `${SITE}/og.png` }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ],

  // Each page names its other-language twins, so search engines serve the right one.
  transformHead({ pageData }) {
    const rel = pageData.relativePath
      .replace(/(^|\/)index\.md$/, "$1")
      .replace(/\.md$/, "");
    const own = ALL.find((l) => l.prefix && rel.startsWith(l.prefix));
    const base = own ? rel.slice(own.prefix.length) : rel;
    const en = `${SITE}/${base}`;
    return [
      ...ALL.map(
        (l): [string, Record<string, string>] => [
          "link",
          { rel: "alternate", hreflang: l.hreflang, href: `${SITE}/${l.prefix}${base}` },
        ],
      ),
      ["link", { rel: "alternate", hreflang: "x-default", href: en }],
      ["meta", { property: "og:url", content: `${SITE}/${rel}` }],
    ];
  },

  markdown: {
    theme: { light: "github-light", dark: "tokyo-night" },
    languages: [
      {
        ...(visoGrammar as any),
        name: "vs",
        displayName: "Viso",
        aliases: ["viso"],
      },
    ],
  },

  locales: {
    root: {
      label: "English",
      lang: "en-US",
      description:
        "Viso — a Rust-native, GPU-first framework for beautiful apps on every screen.",
      themeConfig: {
        nav: nav("en"),
        sidebar: sidebar("en"),
        footer: {
          message: "The rendering core is released under MPL-2.0; everything else under MIT or Apache-2.0.",
          copyright: "Copyright © 2026 The Viso Authors",
        },
      },
    },
    zh: {
      label: "简体中文",
      lang: "zh-CN",
      link: "/zh/",
      description:
        "Viso —— Rust 原生、GPU 优先的跨平台应用框架，让每块屏幕都好看。",
      themeConfig: {
        nav: nav("zh"),
        sidebar: sidebar("zh"),
        footer: {
          message: "渲染核心基于 MPL-2.0 发布，其余基于 MIT 或 Apache-2.0 发布",
          copyright: "版权所有 © 2026 Viso 作者",
        },
        outline: { label: "本页目录", level: [2, 3] },
        docFooter: { prev: "上一页", next: "下一页" },
        lastUpdated: { text: "最后更新于" },
        returnToTopLabel: "回到顶部",
        sidebarMenuLabel: "菜单",
        darkModeSwitchLabel: "主题",
        lightModeSwitchTitle: "切换到浅色模式",
        darkModeSwitchTitle: "切换到深色模式",
        langMenuLabel: "切换语言",
        notFound: {
          title: "页面未找到",
          quote: "这块屏幕上什么都没有——但 Viso 可以帮你把它画出来。",
          linkLabel: "回到首页",
          linkText: "带我回首页",
        },
      },
    },
    ...Object.fromEntries(
      MORE.map((m) => [
        m.code,
        {
          label: m.label,
          lang: m.lang,
          link: `/${m.code}/`,
          themeConfig: {
            nav: nav(m.code),
            sidebar: sidebar(m.code),
            outline: { label: THEME_LABELS[m.code].outline, level: [2, 3] },
            docFooter: {
              prev: THEME_LABELS[m.code].prev,
              next: THEME_LABELS[m.code].next,
            },
            lastUpdated: { text: THEME_LABELS[m.code].lastUpdated },
            returnToTopLabel: THEME_LABELS[m.code].returnToTop,
            sidebarMenuLabel: THEME_LABELS[m.code].sidebarMenu,
            darkModeSwitchLabel: THEME_LABELS[m.code].darkMode,
            langMenuLabel: THEME_LABELS[m.code].langMenu,
            footer: {
              message:
                "The rendering core is released under MPL-2.0; everything else under MIT or Apache-2.0.",
              copyright: "Copyright © 2026 The Viso Authors",
            },
          },
        },
      ]),
    ),
  },

  themeConfig: {
    logo: { src: "/logo.avif", alt: "Viso" },
    siteTitle: "Viso",
    socialLinks: [{ icon: "github", link: REPO }],
    outline: { level: [2, 3] },
    search: {
      provider: "local",
      options: { locales: { zh: { translations: zhSearch } } },
    },
    notFound: {
      quote: "Nothing on this screen yet — but Viso could draw it for you.",
      linkText: "Take me home",
    },
  },
});
