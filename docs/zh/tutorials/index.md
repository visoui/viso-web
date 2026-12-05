# 教程

每篇教程都从一个空项目开始，一步一步做出一个完整的小程序。每一步结束时都有一个可以直接粘贴运行的文件，随时停下来，手里都是能跑的东西。

<LinkCards :items="[
  { icon: '✅', title: '待办清单', details: 'state、列表、文本输入、组件间事件与持久化：日常应用的基本功。', link: '/zh/tutorials/todo' },
  { icon: '🎮', title: '2D 游戏', details: '横版平台跳跃：瓦片、精灵图、输入、碰撞、HUD、最高分与测试。', link: '/zh/tutorials/game-2d' },
  { icon: '🏝️', title: '3D 游戏', details: '小岛上的第三人称游戏：地形、跟随相机、灯光与阴影、入夜、刚体与测试。', link: '/zh/tutorials/game-3d' },
  { icon: '🌊', title: '自定义 Shader', details: '用自己的 fragment shader 绘制一个盒子：参数、时间、辅助函数与纹理。', link: '/zh/tutorials/custom-shader' },
  { icon: '📍', title: '平台插件', details: '用 viso-ext 的定位、系统分享和凭据存储，包成视图调用的 native library。', link: '/zh/tutorials/plugins' },
]" />

## 你会做出什么

| 教程 | 成品 | 学到的内容 |
|---|---|---|
| [待办清单](/zh/tutorials/todo) | 能添加、打勾、清除，并且会记住内容的待办应用 | `record`、`List`、`state` 与 `computed`、`action`、`for … key`、`TextInput`、`CheckBox`、组件的 `input` 与 `event`、`tr`、`@persist`、UI tape |
| [2D 游戏](/zh/tutorials/game-2d) | *Star Hop*：45 秒内尽可能多地接住薄荷糖 | `system`、`Startup` / `FixedUpdate` / `CollisionListener`、场景与瓦片地图、精灵、正交相机、`@query`、`GameViewport`、游戏中的 `@persist`、`InputMap`、游戏与 UI tape |
| [3D 游戏](/zh/tutorials/game-3d) | *Ember Isle*：在夜幕降临前集齐岛上的八颗火种，躲开苔背兽 | 地形与散布、水面、天空与雾、prefab、`InputMap`、跟随相机、sensor 与标签、点光源和投影的聚光灯、`chase`、阶段与卡片、调色、刚体、音效与震动、游戏 tape 与 UI tape |
| [自定义 Shader](/zh/tutorials/custom-shader) | 由滑块驱动的动态涟漪，以及透镜下的图片 | `shader`、`instance` 参数、`uv` 与 `time` 等内置量、shader 函数、`texture` 与 `sampler`、`ShaderView` |
| [平台插件](/zh/tutorials/plugins) | *Trip notes*：获取当前位置、通过系统分享，再让系统保管一条笔记 | 把插件作为 Cargo 依赖、`[package.permissions]`、`native!` 的 task 与 action、`NativeData`、`natives.json`、`start … as`、`resource` |

几篇教程彼此独立，顺序随意。如果你从没写过 `.vs`，建议从待办清单开始。

## 开始之前

- 安装 **Rust**（stable）和 **Viso CLI**：

  ```bash
  cargo install viso-cli
  ```

  各平台的要求见[安装](/zh/guide/installation)。

- 每篇教程都用 `viso new` 创建项目，依赖 crates.io 上发布的 `viso` crate。想基于本地框架源码开发，就加上 `--framework path/to/viso`。

- 支持 `.vs` 的编辑器会很有帮助：边写边出诊断。见[编辑器配置](/zh/guide/editor-setup)。

::: tip 提示：边写边检查
`viso check` 不需要构建，就能在一瞬间检查所有 `.vs` 文件、资源和翻译。每一步之后运行一次；或者让 `viso run` 一直开着：保存即热重载，错误直接显示在窗口上。
:::

## 学完之后

- [指南](/zh/guide/what-is-viso)深入讲解每个概念。
- [示例](/zh/demos/)是用同样方式构建的更大的应用和游戏，源码在仓库的 `examples/` 目录中。
- [DSL 参考](/zh/reference/index)和[组件参考](/zh/reference/widgets)列出了所有关键字、属性和事件。
