<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { demos, type Demo, type DemoCategory } from '../data/demos'
import { liveDemos, useLang, useWebGpu } from '../composables'

const { t, link } = useLang()
const REPO = 'https://github.com/visoui/viso/tree/main/'

const categories: { id: DemoCategory | 'all'; en: string; zh: string }[] = [
  { id: 'all', en: 'All', zh: '全部' },
  { id: 'ui', en: 'Apps & UI', zh: '应用与 UI' },
  { id: 'game', en: 'Games', zh: '游戏' },
  { id: 'map', en: 'Maps', zh: '地图' },
  { id: 'media', en: 'Media', zh: '多媒体' },
  { id: 'graphics', en: 'Graphics', zh: '图形' },
  { id: 'tools', en: 'Tools', zh: '工具' },
]

const copy = {
  source: { en: 'Source', zh: '源码' },
  run: { en: 'Run it locally', zh: '在本地运行' },
  runHint: {
    en: 'From a checkout of the Viso repository:',
    zh: '在 Viso 仓库的源码目录中执行：',
  },
  live: { en: 'Run live in browser', zh: '在浏览器中运行' },
  noGpu: {
    en: 'Your browser has no WebGPU, so this shows a screenshot. Try a recent Chrome, Edge or Safari.',
    zh: '你的浏览器不支持 WebGPU，这里展示的是截图。可以换用较新的 Chrome、Edge 或 Safari 试试。',
  },
  close: { en: 'Close', zh: '关闭' },
  copy: { en: 'Copy', zh: '复制' },
  copied: { en: 'Copied', zh: '已复制' },
  featured: { en: 'Featured', zh: '精选' },
  liveBadge: { en: 'Live', zh: '可在线运行' },
  library: { en: 'This one is a library you add to your own app — see how to use it:', zh: '这是一个可以加进你自己应用的库——看看怎么用：' },
  docs: { en: 'Read the guide', zh: '查看文档' },
}

const filter = ref<DemoCategory | 'all'>('all')
const counts = computed(() => {
  const m: Record<string, number> = { all: demos.length }
  for (const d of demos) m[d.category] = (m[d.category] ?? 0) + 1
  return m
})
const shown = computed(() => {
  const list = filter.value === 'all' ? demos : demos.filter((d) => d.category === filter.value)
  return [...list].sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
})

const live = ref<string[]>([])
const gpu = useWebGpu()
const open = ref<Demo | null>(null)
const playing = ref(false)
const copied = ref(false)

const hues: Record<DemoCategory, [string, string]> = {
  ui: ['#7c5cff', '#22d3ee'],
  game: ['#f472b6', '#7c5cff'],
  map: ['#10b981', '#22d3ee'],
  media: ['#f59e0b', '#f472b6'],
  graphics: ['#22d3ee', '#a855f7'],
  tools: ['#64748b', '#7c5cff'],
}

function cover(d: Demo) {
  const [a, b] = hues[d.category]
  return { background: `radial-gradient(120% 90% at 0% 0%, ${a}cc, transparent 60%), radial-gradient(100% 80% at 100% 100%, ${b}aa, transparent 60%), #11111a` }
}

function show(d: Demo, push = true) {
  open.value = d
  playing.value = false
  copied.value = false
  if (push && typeof history !== 'undefined') history.replaceState(null, '', `#${d.id}`)
}

function close() {
  open.value = null
  playing.value = false
  if (typeof history !== 'undefined') history.replaceState(null, '', location.pathname)
}

function runCmd(d: Demo) {
  return `cargo run --release -p ${d.package}`
}

async function copyCmd(d: Demo) {
  try {
    await navigator.clipboard.writeText(runCmd(d))
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {}
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) close()
}

function fromHash() {
  const id = decodeURIComponent(location.hash.slice(1))
  const d = demos.find((x) => x.id === id)
  if (d) show(d, false)
}

onMounted(async () => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('hashchange', fromHash)
  fromHash()
  live.value = await liveDemos()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('hashchange', fromHash)
  document.documentElement.style.overflow = ''
})

watch(open, async (v) => {
  document.documentElement.style.overflow = v ? 'hidden' : ''
  if (v) {
    await nextTick()
    document.querySelector<HTMLElement>('.dg-modal .x')?.focus()
  }
})

const canLive = (d: Demo) => live.value.includes(d.id) && gpu.value === true
</script>

<template>
  <div class="dg">
    <div class="filters" role="tablist">
      <button
        v-for="c in categories"
        v-show="counts[c.id]"
        :key="c.id"
        role="tab"
        :aria-selected="filter === c.id"
        :class="{ on: filter === c.id }"
        @click="filter = c.id"
      >
        {{ t(c) }}
        <span class="n">{{ counts[c.id] }}</span>
      </button>
    </div>

    <TransitionGroup tag="div" name="dg" class="grid">
      <article
        v-for="d in shown"
        :id="d.id"
        :key="d.id"
        class="card"
        :class="{ featured: d.featured }"
        tabindex="0"
        @click="show(d)"
        @keydown.enter="show(d)"
      >
        <div class="media" :style="d.poster ? undefined : cover(d)">
          <img v-if="d.poster" :src="d.poster" :alt="t(d.title)" loading="lazy" />
          <span v-else class="mono">{{ t(d.title).slice(0, 1) }}</span>
          <div class="badges">
            <span v-if="d.featured" class="b f">★ {{ t(copy.featured) }}</span>
            <span v-if="live.includes(d.id)" class="b l"><i />{{ t(copy.liveBadge) }}</span>
          </div>
        </div>
        <div class="meta">
          <h3>{{ t(d.title) }}</h3>
          <p>{{ t(d.description) }}</p>
          <div class="tags">
            <span v-for="tag in d.tags" :key="tag">{{ tag }}</span>
          </div>
        </div>
      </article>
    </TransitionGroup>

    <Teleport to="body">
      <Transition name="dg-fade">
        <div v-if="open" class="dg-modal" role="dialog" aria-modal="true" :aria-label="t(open.title)" @click.self="close">
          <div class="sheet">
            <button class="x" :aria-label="t(copy.close)" @click="close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
            </button>
            <div class="stage" :style="open.poster ? undefined : cover(open)">
              <iframe v-if="playing" :src="`/demos/${open.id}/`" :title="t(open.title)" allow="fullscreen; clipboard-write; autoplay" />
              <template v-else>
                <img v-if="open.poster" :src="open.poster" :alt="t(open.title)" />
                <span v-else class="mono big">{{ t(open.title).slice(0, 1) }}</span>
                <button v-if="canLive(open)" class="play" @click="playing = true">
                  <svg width="22" height="22" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
                  {{ t(copy.live) }}
                </button>
              </template>
            </div>
            <div class="info">
              <div class="row">
                <div>
                  <h2>{{ t(open.title) }}</h2>
                  <p>{{ t(open.description) }}</p>
                </div>
                <a class="viso-btn ghost src" :href="REPO + open.source" target="_blank" rel="noopener">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" /></svg>
                  {{ t(copy.source) }}
                </a>
              </div>
              <div class="tags">
                <span v-for="tag in open.tags" :key="tag">{{ tag }}</span>
              </div>
              <p v-if="live.includes(open.id) && gpu === false" class="warn">{{ t(copy.noGpu) }}</p>
              <div v-if="open.docs" class="runbox">
                <div class="lbl">{{ t(copy.library) }}</div>
                <a class="viso-btn primary doc" :href="link(open.docs)">{{ t(copy.docs) }} →</a>
              </div>
              <div v-else class="runbox">
                <div class="lbl">{{ t(copy.run) }} <span>· {{ t(copy.runHint) }}</span></div>
                <div class="cmd">
                  <code><span class="p">$</span> {{ runCmd(open) }}</code>
                  <button @click="copyCmd(open)">{{ copied ? t(copy.copied) : t(copy.copy) }}</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0 30px;
}

.filters button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 500;
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider);
  transition: all 0.2s;
}

.filters button:hover {
  color: var(--vp-c-text-1);
  border-color: var(--vp-c-brand-2);
}

.filters button.on {
  color: #fff;
  border-color: transparent;
  background: var(--viso-gradient);
  box-shadow: 0 8px 24px -10px var(--viso-glow);
}

.n {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 11.5px;
  line-height: 18px;
  text-align: center;
  background: color-mix(in srgb, currentColor 14%, transparent);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 22px;
}

.card {
  position: relative;
  border-radius: 20px;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--viso-card-border);
  background: var(--viso-card-bg);
  transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.35s, border-color 0.35s;
  outline: none;
}

.card:hover,
.card:focus-visible {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--vp-c-brand-2) 50%, transparent);
  box-shadow: 0 30px 60px -34px var(--viso-glow);
}

.media {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--vp-c-bg-soft);
}

.media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.card:hover .media img {
  transform: scale(1.045);
}

.mono {
  font-size: 64px;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.9);
  text-shadow: 0 10px 40px rgba(0, 0, 0, 0.4);
}

.mono.big {
  font-size: 120px;
}

.badges {
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
  gap: 6px;
}

.b {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  color: #fff;
  background: rgba(10, 10, 20, 0.6);
  backdrop-filter: blur(8px);
}

.b.l i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 8px #34d399;
}

.meta {
  padding: 18px 20px 20px;
}

.meta h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.meta p {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}

.tags span {
  padding: 2px 9px;
  border-radius: 7px;
  font-size: 12px;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
}

.dg-move,
.dg-enter-active,
.dg-leave-active {
  transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.dg-enter-from,
.dg-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

.dg-leave-active {
  position: absolute;
  visibility: hidden;
}

/* ---------- modal ---------- */
.dg-modal {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(6, 6, 12, 0.62);
  backdrop-filter: blur(10px);
}

.sheet {
  position: relative;
  width: min(1040px, 100%);
  max-height: calc(100vh - 48px);
  overflow: auto;
  border-radius: 24px;
  background: var(--vp-c-bg);
  border: 1px solid var(--viso-card-border);
  box-shadow: 0 50px 120px -40px rgba(0, 0, 0, 0.7);
}

.x {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 3;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: #fff;
  background: rgba(10, 10, 20, 0.55);
  backdrop-filter: blur(8px);
}

.stage {
  position: relative;
  aspect-ratio: 16 / 9;
  display: grid;
  place-items: center;
  background: #0b0b12;
}

.stage img,
.stage iframe {
  width: 100%;
  height: 100%;
  border: 0;
  object-fit: contain;
}

.play {
  position: absolute;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 14px 24px;
  border-radius: 999px;
  font-weight: 700;
  color: #fff;
  background: var(--viso-gradient);
  box-shadow: 0 16px 40px -10px var(--viso-glow);
  transition: transform 0.2s;
}

.play:hover {
  transform: scale(1.04);
}

.info {
  padding: 26px 30px 30px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  align-items: flex-start;
  justify-content: space-between;
}

.info h2 {
  margin: 0;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--vp-c-text-1);
}

.info p {
  margin: 8px 0 0;
  max-width: 640px;
  font-size: 15.5px;
  line-height: 1.65;
  color: var(--vp-c-text-2);
}

.src {
  height: 40px;
}

.warn {
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 14px !important;
  background: var(--vp-c-warning-soft);
}

.runbox {
  margin-top: 22px;
}

.lbl {
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.lbl span {
  font-weight: 400;
  color: var(--vp-c-text-3);
}

.doc {
  margin-top: 12px;
  height: 40px;
}

.cmd {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
  padding: 12px 12px 12px 16px;
  border-radius: 12px;
  background: var(--vp-code-block-bg);
  border: 1px solid var(--vp-c-divider);
}

.cmd code {
  flex: 1;
  overflow-x: auto;
  white-space: nowrap;
  font-size: 13.5px;
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-1);
}

.cmd .p {
  color: var(--vp-c-brand-1);
}

.cmd button {
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
}

.dg-fade-enter-active,
.dg-fade-leave-active {
  transition: opacity 0.3s;
}

.dg-fade-enter-active .sheet,
.dg-fade-leave-active .sheet {
  transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.dg-fade-enter-from,
.dg-fade-leave-to {
  opacity: 0;
}

.dg-fade-enter-from .sheet,
.dg-fade-leave-to .sheet {
  transform: translateY(20px) scale(0.98);
}
</style>
