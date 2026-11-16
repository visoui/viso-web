<script setup lang="ts">
import { ref } from 'vue'
import { useLang, useReveal } from '../composables'

const { t, link } = useLang()
const root = ref<HTMLElement | null>(null)
useReveal(root)

const tabs = [
  {
    slot: 'vs',
    file: 'src/app.vs',
    label: { en: '.vs file', zh: '.vs 文件' },
    title: { en: 'A file of its own', zh: '独立的 .vs 文件' },
    body: {
      en: 'Views live in `.vs` files that the editor, formatter, language server and hot reload all understand. Mount one with `view!("app.vs")`.',
      zh: '视图写在 `.vs` 文件里，编辑器、格式化、语言服务器和热重载都认识它。用 `view!("app.vs")` 挂载即可。',
    },
  },
  {
    slot: 'macro',
    file: 'src/main.rs',
    label: { en: 'Inline in Rust', zh: '内联在 Rust 里' },
    title: { en: 'Right next to your Rust', zh: '紧挨着你的 Rust 代码' },
    body: {
      en: 'The very same language inside `component!` and `ui!`. Same checks, same IR, same runtime — pick whatever keeps the code closest to where it belongs.',
      zh: '同一门语言，也可以写在 `component!` 和 `ui!` 里。检查、IR、运行时全都一样——哪种写法离业务最近，就用哪种。',
    },
  },
  {
    slot: 'builder',
    file: 'src/main.rs',
    label: { en: 'Builder API', zh: 'Builder API' },
    title: { en: 'All the way down', zh: '一路通到底层' },
    body: {
      en: 'Need full control? Build the tree straight from Rust with the typed builder the DSL itself lowers to — state cells, bindings and all.',
      zh: '需要完全掌控？直接用 Rust 的类型化 builder 搭建节点树——DSL 本身就编译到它，状态单元、绑定一应俱全。',
    },
  },
]

const active = ref(0)
const head = {
  eyebrow: { en: 'Write it your way', zh: '随你怎么写' },
  title: { en: 'Declarative outside. Retained inside.', zh: '外部声明式，内部常驻式。' },
  more: { en: 'Learn the language', zh: '学习这门语言' },
}

function code(s: string) {
  return s.replace(/`([^`]+)`/g, '<code>$1</code>')
}
</script>

<template>
  <section ref="root" class="viso-section code-sec">
    <div class="viso-container grid">
      <div class="left reveal">
        <span class="viso-eyebrow">{{ t(head.eyebrow) }}</span>
        <h2 class="viso-h2">{{ t(head.title) }}</h2>

        <div class="choices" role="tablist">
          <button
            v-for="(tab, i) in tabs"
            :key="tab.slot"
            class="choice"
            :class="{ on: active === i }"
            role="tab"
            :aria-selected="active === i"
            @click="active = i"
          >
            <span class="bullet">{{ i + 1 }}</span>
            <span>
              <strong>{{ t(tab.title) }}</strong>
              <span class="desc" v-html="code(t(tab.body))" />
            </span>
          </button>
        </div>

        <a class="more" :href="link('/guide/components')">{{ t(head.more) }} →</a>
      </div>

      <div class="right reveal">
        <div class="win">
          <div class="bar">
            <span class="dot r" /><span class="dot y" /><span class="dot g" />
            <div class="tabs">
              <button v-for="(tab, i) in tabs" :key="tab.slot" :class="{ on: active === i }" @click="active = i">
                {{ t(tab.label) }}
              </button>
            </div>
          </div>
          <div class="file">{{ tabs[active].file }}</div>
          <div class="body vp-doc">
            <div v-show="active === 0"><slot name="vs" /></div>
            <div v-show="active === 1"><slot name="macro" /></div>
            <div v-show="active === 2"><slot name="builder" /></div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.code-sec {
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--vp-c-bg-alt) 70%, transparent) 30%, transparent);
}

.grid {
  display: grid;
  gap: 48px;
  align-items: center;
}

@media (min-width: 1024px) {
  .grid {
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 64px;
  }
}

.choices {
  display: grid;
  gap: 10px;
  margin-top: 34px;
}

.choice {
  display: flex;
  gap: 16px;
  padding: 16px 18px;
  border-radius: 16px;
  text-align: left;
  border: 1px solid transparent;
  transition: background-color 0.25s, border-color 0.25s;
}

.choice:hover {
  background: color-mix(in srgb, var(--vp-c-bg-soft) 70%, transparent);
}

.choice.on {
  border-color: var(--viso-card-border);
  background: var(--viso-card-bg);
  box-shadow: 0 16px 40px -24px var(--viso-glow);
}

.bullet {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  transition: all 0.25s;
}

.choice.on .bullet {
  color: #fff;
  background: var(--viso-gradient);
}

strong {
  display: block;
  font-size: 16px;
  color: var(--vp-c-text-1);
}

.desc {
  display: block;
  margin-top: 4px;
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.desc :deep(code) {
  font-family: var(--vp-font-family-mono);
  font-size: 0.88em;
  color: var(--vp-c-brand-1);
}

.more {
  display: inline-block;
  margin-top: 26px;
  font-weight: 600;
  color: var(--vp-c-brand-1);
}

.win {
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-code-block-bg);
  box-shadow: 0 40px 80px -40px rgba(40, 20, 120, 0.45);
}

.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: color-mix(in srgb, var(--vp-c-bg-soft) 80%, transparent);
}

.dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}
.dot.r {
  background: #ff5f57;
}
.dot.y {
  background: #febc2e;
}
.dot.g {
  background: #28c840;
}

.tabs {
  display: flex;
  gap: 4px;
  margin-left: 12px;
  overflow-x: auto;
}

.tabs button {
  padding: 5px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--vp-c-text-2);
  transition: all 0.2s;
}

.tabs button.on {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  box-shadow: 0 1px 0 var(--vp-c-divider);
}

.file {
  padding: 10px 20px 0;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: var(--vp-c-text-3);
}

.body {
  min-height: 420px;
}

.body :deep(div[class*='language-']) {
  margin: 0 !important;
  border: none !important;
  border-radius: 0 !important;
  background: transparent !important;
}

.body :deep(pre) {
  padding: 14px 0 22px !important;
}

.body :deep(code) {
  font-size: 13.5px !important;
}

@media (max-width: 640px) {
  .body :deep(code) {
    font-size: 12px !important;
  }
}
</style>
