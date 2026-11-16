<script setup lang="ts">
import { ref } from 'vue'
import { useLang, useReveal } from '../composables'

const { t } = useLang()
const root = ref<HTMLElement | null>(null)
useReveal(root)

const head = {
  eyebrow: { en: 'Why Viso', zh: '为什么是 Viso' },
  title: { en: 'Fast to write. Fast to run.', zh: '写得快，跑得更快。' },
  lead: {
    en: 'Viso keeps the surface tiny and the engine serious: a declarative language on the outside, flat data and a retained GPU renderer on the inside.',
    zh: '对外是一门小巧的声明式语言，对内是扁平数据和常驻的 GPU 渲染器——用起来简单，跑起来认真。',
  },
}

const cards = [
  {
    key: 'gpu',
    wide: true,
    icon: 'M4 7l8-4 8 4-8 4-8-4zm0 5l8 4 8-4M4 17l8 4 8-4',
    title: { en: 'GPU-first rendering', zh: 'GPU 优先的渲染' },
    body: {
      en: 'Every frame goes through a retained GPU pipeline — Metal, Direct3D 12, Vulkan and WebGPU. Text, vectors, shadows, blur and your own shaders, smooth at any refresh rate.',
      zh: '每一帧都走常驻的 GPU 管线——Metal、Direct3D 12、Vulkan、WebGPU。文本、矢量、阴影、模糊，还有你自己的着色器，在高刷屏上一样丝滑。',
    },
  },
  {
    key: 'lang',
    icon: 'M8 6l-5 6 5 6m8-12l5 6-5 6M14 4l-4 16',
    title: { en: 'One small language', zh: '一门小语言' },
    body: {
      en: 'Components, state, views and styles in one clear syntax — in `.vs` files, or inline in Rust with `ui!` and `component!`.',
      zh: '组件、状态、视图、样式，一套清晰的语法搞定。写在 `.vs` 文件里，或者用 `ui!` / `component!` 直接内联进 Rust。',
    },
  },
  {
    key: 'reload',
    icon: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
    title: { en: 'Transactional hot reload', zh: '事务式热重载' },
    body: {
      en: 'Save a `.vs` file and the running app patches in place, state intact. A broken edit is rejected whole — your app never ends up half-updated.',
      zh: '保存 `.vs`，正在运行的应用原地更新，状态不丢。改坏了？整次修改直接被拒绝，应用永远不会停在半新半旧的状态。',
    },
  },
  {
    key: 'aot',
    icon: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
    title: { en: 'Dynamic in dev, AOT in release', zh: '开发时动态，发布时 AOT' },
    body: {
      en: 'Iterate instantly while you build; ship views lowered to Rust ahead of time. No interpreter in your release binary.',
      zh: '开发时即改即见；发布时视图提前编译成 Rust，最终产物里没有解释器。',
    },
  },
  {
    key: 'fine',
    icon: 'M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8',
    title: { en: 'Fine-grained updates', zh: '细粒度更新' },
    body: {
      en: 'A state change touches exactly the nodes bound to it. No virtual DOM, no tree diffing, no wasted frames.',
      zh: '状态一变，只更新绑定了它的那几个节点。没有虚拟 DOM，没有整树 diff，不浪费一帧。',
    },
  },
  {
    key: 'tools',
    wide: true,
    icon: 'M9 12l2 2 4-4M4 6h16M4 18h16M4 6v12M20 6v12',
    title: { en: 'Quality built into the toolchain', zh: '质量内建在工具链里' },
    body: {
      en: 'One `viso` command checks types, accessibility and translations, formats code, runs tape-driven UI tests and headless snapshots, and inspects or profiles a running app.',
      zh: '一个 `viso` 命令：类型、无障碍、翻译检查，代码格式化，脚本驱动的 UI 测试和无头截图对比，还能检查、分析正在运行的应用。',
    },
  },
  {
    key: 'world',
    icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-9-9h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z',
    title: { en: 'Accessible & global', zh: '无障碍，面向全球' },
    body: {
      en: 'Semantic roles for screen readers, ICU plurals for every language, and real text shaping for Thai, Arabic, Devanagari, CJK and emoji.',
      zh: '读屏可用的语义角色，覆盖各种语言的 ICU 复数规则，泰文、阿拉伯文、天城文、中日韩文字和 emoji 都真正正确地排版。',
    },
  },
]

const checks = [
  ['viso check --a11y strict --i18n strict', 'ok'],
  ['viso test ui', '3 passed'],
  ['viso snapshot', 'matches golden'],
]
const hello = ['Hello', '世界', 'สวัสดี', 'नमस्ते', 'مرحبا', '안녕하세요', 'こんにちは', '🥟🎉']

function code(s: string) {
  return s.replace(/`([^`]+)`/g, '<code>$1</code>')
}

function spot(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${e.clientX - r.left}px`)
  el.style.setProperty('--my', `${e.clientY - r.top}px`)
}
</script>

<template>
  <section ref="root" class="viso-section features">
    <div class="viso-container">
      <div class="head reveal">
        <span class="viso-eyebrow">{{ t(head.eyebrow) }}</span>
        <h2 class="viso-h2">{{ t(head.title) }}</h2>
        <p class="viso-lead">{{ t(head.lead) }}</p>
      </div>

      <div class="bento">
        <article
          v-for="(c, i) in cards"
          :key="c.key"
          class="card viso-card reveal"
          :class="[c.key, { wide: c.wide }]"
          :style="{ transitionDelay: `${(i % 3) * 80}ms` }"
          @mousemove="spot"
        >
          <div class="icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path :d="c.icon" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </div>
          <h3>{{ t(c.title) }}</h3>
          <p v-html="code(t(c.body))" />

          <div v-if="c.key === 'gpu'" class="art gpu-art" aria-hidden="true">
            <div class="rings"><i /><i /><i /></div>
            <div class="apis">
              <span>Metal</span><span>Direct3D 12</span><span>Vulkan</span><span>WebGPU</span>
            </div>
          </div>

          <div v-else-if="c.key === 'tools'" class="art term" aria-hidden="true">
            <div v-for="[cmd, res] in checks" :key="cmd" class="tline">
              <span class="pr">$</span> {{ cmd }}
              <span class="ok">✓ {{ res }}</span>
            </div>
          </div>

          <div v-else-if="c.key === 'world'" class="art world" aria-hidden="true">
            <span v-for="(w, wi) in hello" :key="w" :style="{ animationDelay: `${wi * 0.35}s` }">{{ w }}</span>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.head {
  max-width: 720px;
}

.bento {
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
  margin-top: 52px;
}

@media (min-width: 720px) {
  .bento {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .bento {
    grid-template-columns: repeat(3, 1fr);
  }
  .card.wide {
    grid-column: span 2;
  }
}

.card {
  padding: 28px;
  overflow: hidden;
  transition:
    opacity 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    border-color 0.3s;
}

.card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(420px circle at var(--mx, 50%) var(--my, 0%), rgba(124, 92, 255, 0.14), transparent 45%);
  opacity: 0;
  transition: opacity 0.4s;
  pointer-events: none;
}

.card:hover {
  border-color: color-mix(in srgb, var(--vp-c-brand-2) 45%, transparent);
}

.card:hover::before {
  opacity: 1;
}

.icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  color: var(--vp-c-brand-1);
  background: var(--viso-gradient-soft);
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-2) 25%, transparent);
}

h3 {
  margin: 20px 0 0;
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--vp-c-text-1);
}

p {
  margin: 10px 0 0;
  max-width: 520px;
  font-size: 15px;
  line-height: 1.65;
  color: var(--vp-c-text-2);
}

p :deep(code) {
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 0.88em;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.art {
  position: relative;
  margin-top: 24px;
}

/* gpu */
.gpu-art {
  display: flex;
  align-items: center;
  gap: 28px;
  min-height: 110px;
}

.rings {
  position: relative;
  flex: none;
  width: 110px;
  height: 110px;
}

.rings i {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid transparent;
  background: var(--viso-gradient) border-box;
  mask: linear-gradient(#000 0 0) padding-box exclude, linear-gradient(#000 0 0);
  -webkit-mask: linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  animation: spin 9s linear infinite;
}

.rings i:nth-child(2) {
  inset: 16px;
  animation-duration: 6s;
  animation-direction: reverse;
  opacity: 0.75;
}

.rings i:nth-child(3) {
  inset: 34px;
  animation-duration: 4s;
  opacity: 0.55;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.apis {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.apis span {
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

/* tools */
.term {
  padding: 14px 16px;
  border-radius: 14px;
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  color: #c9d1e8;
  background: #0f0f18;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.tline {
  display: flex;
  gap: 8px;
  padding: 3px 0;
  white-space: nowrap;
  overflow: hidden;
}

.tline .pr {
  color: #8f78ff;
}

.tline .ok {
  margin-left: auto;
  padding-left: 12px;
  color: #34d399;
}

/* world */
.world {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.world span {
  padding: 5px 11px;
  border-radius: 10px;
  font-size: 15px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  animation: glow 2.8s ease-in-out infinite;
}

@keyframes glow {
  0%,
  100% {
    border-color: var(--vp-c-divider);
  }
  50% {
    border-color: color-mix(in srgb, var(--vp-c-brand-2) 60%, transparent);
  }
}
</style>
