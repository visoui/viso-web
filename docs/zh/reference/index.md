# 参考

这里是 Viso DSL、内建 widget 和工具的精确说明，便于快速查阅。想系统学习某个主题请看[指南](/zh/guide/what-is-viso)；需要确认某条规则、某个属性或参数时来这里查。

## 语言

<LinkCards :items="[
  { icon: '🔤', title: '词法结构', details: '注释、标识符、关键字、换行，以及字符串、颜色和单位字面量。', link: '/zh/reference/dsl/lexical' },
  { icon: '📦', title: '声明', details: 'import、attribute、record、enum、函数、action、task、effect、resource、component 和 system。', link: '/zh/reference/dsl/declarations' },
  { icon: '🧱', title: 'View', details: '节点、属性绑定与双向绑定、事件处理器、slot、if、keyed for、match、style 和 theme。', link: '/zh/reference/dsl/views' },
  { icon: '🧮', title: '语句与表达式', details: '块、运算符优先级、调用、if 与 match、闭包、pattern 和错误传播。', link: '/zh/reference/dsl/expressions' },
  { icon: '🏷️', title: '类型', details: '内建类型、类型推断、数值字面量、类型转换、泛型、Option 与 Result。', link: '/zh/reference/dsl/types' }
]" />

## 框架与工具

<LinkCards :items="[
  { icon: '🧩', title: 'Widget', details: '所有内建 widget 的属性、默认值、事件和 slot。', link: '/zh/reference/widgets' },
  { icon: '📚', title: '标准库', details: '文本、数学、颜色、时间、剪贴板、外观、输入、事件与导航。', link: '/zh/reference/stdlib' },
  { icon: '🎮', title: '游戏 API', details: '游戏可用的每个 hook，以及 world、query、物理、场景与 kit 的全部调用。', link: '/zh/reference/game' },
  { icon: '⌨️', title: 'CLI', details: '每个 viso 命令和参数：new、run、check、test、build、package 等。', link: '/zh/reference/cli' },
  { icon: '⚙️', title: 'Viso.toml', details: '项目清单：package 与 capability、构建 profile、Web 与移动端 target、i18n、图片和导出。', link: '/zh/reference/viso-toml' },
  { icon: '🩺', title: '诊断', details: '诊断信息怎么读、viso explain，以及全部诊断代码。', link: '/zh/reference/diagnostics' },
  { icon: '🖥️', title: '平台支持', details: '桌面、移动端、Web 和 headless target，各自的 GPU backend 与状态。', link: '/zh/reference/platform-support' }
]" />

## 记法

这些页面中的文法片段使用 EBNF，写在 `text` 代码块里：

| 记法 | 含义 |
| --- | --- |
| `"if"` | 字面 Token |
| `a, b` | `a` 后接 `b` |
| `a \| b` | `a` 或 `b` |
| `[ a ]` | 可选 |
| `{ a }` | 零个或多个 |
| `NEWLINE` | 结束条目的换行，见[换行与分号](/zh/reference/dsl/lexical#换行与分号) |

`vs` 代码块中的示例是 Viso DSL。`E2103` 这类诊断代码把规则与编译器的报告对应起来；`viso explain E2103` 会打印完整说明。
