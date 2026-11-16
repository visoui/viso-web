<script setup lang="ts">
import { ref } from 'vue'
import { useLang, useReveal } from '../composables'

const { t, link } = useLang()
const root = ref<HTMLElement | null>(null)
useReveal(root)

const head = {
  eyebrow: { en: 'Batteries included', zh: '开箱即用' },
  title: { en: 'Everything a real app reaches for.', zh: '真实应用需要的，都在这里。' },
  lead: {
    en: 'The core stays focused on UI. Everything else ships as opt-in packages that hide each platform’s quirks behind one Rust API.',
    zh: '核心只专注 UI，其余能力都是可选的扩展包——各平台的差异藏在同一套 Rust API 后面。',
  },
  more: { en: 'Browse the ecosystem', zh: '浏览生态' },
}

const extras = [
  { name: 'Charts', icon: 'M4 20V10m6 10V4m6 16v-7m4 7H2', desc: { en: 'GPU charts and plots', zh: 'GPU 绘制的图表' }, href: '/ecosystem/charts' },
  { name: 'Code Editor', icon: 'M8 6l-5 6 5 6m8-12 5 6-5 6', desc: { en: 'A full code-editing widget', zh: '完整的代码编辑组件' }, href: '/ecosystem/code-editor' },
  { name: 'Maps', icon: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14', desc: { en: 'Vector maps & navigation', zh: '矢量地图与导航' }, href: '/ecosystem/map' },
  { name: 'Game', icon: 'M6 12h4m-2-2v4m7-1h.01M18 11h.01M7 6h10a5 5 0 0 1 5 5v1a5 5 0 0 1-9 3h-2a5 5 0 0 1-9-3v-1a5 5 0 0 1 5-5z', desc: { en: '2D/3D, physics, simulation', zh: '2D/3D、物理与仿真' }, href: '/ecosystem/game' },
]

const plugins = [
  'net', 'camera', 'geolocator', 'ble', 'push', 'local-notification', 'secure-storage', 'auth',
  'webview', 'share', 'file-picker', 'audio', 'sensors', 'battery', 'brightness', 'connectivity',
  'device', 'dir', 'open', 'pdf', 'print', 'background', 'network', 'tiles', 'map-nav',
]
const rows = [plugins.slice(0, 13), plugins.slice(13)]
</script>

<template>
  <section ref="root" class="viso-section eco">
    <div class="viso-container">
      <div class="top">
        <div class="reveal">
          <span class="viso-eyebrow">{{ t(head.eyebrow) }}</span>
          <h2 class="viso-h2">{{ t(head.title) }}</h2>
          <p class="viso-lead">{{ t(head.lead) }}</p>
        </div>
        <a class="viso-btn ghost reveal" :href="link('/ecosystem/')">{{ t(head.more) }} →</a>
      </div>

      <div class="extras">
        <a v-for="(e, i) in extras" :key="e.name" class="extra viso-card reveal" :href="link(e.href)" :style="{ transitionDelay: `${i * 70}ms` }">
          <span class="ico">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path :d="e.icon" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </span>
          <strong>{{ e.name }}</strong>
          <span class="d">{{ t(e.desc) }}</span>
        </a>
      </div>
    </div>

    <div class="belts reveal" aria-label="viso-ext">
      <div v-for="(row, ri) in rows" :key="ri" class="belt" :class="{ rev: ri === 1 }">
        <div class="run">
          <a v-for="(p, i) in [...row, ...row]" :key="p + i" class="chip" :href="link('/ecosystem/extensions')" :aria-hidden="i >= row.length">
            <i />viso-{{ p }}
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.extras {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin-top: 48px;
}

@media (min-width: 960px) {
  .extras {
    grid-template-columns: repeat(4, 1fr);
  }
}

.extra {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 24px;
  transition:
    opacity 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    border-color 0.3s,
    box-shadow 0.3s;
}

.extra:hover {
  border-color: color-mix(in srgb, var(--vp-c-brand-2) 50%, transparent);
  box-shadow: 0 20px 44px -26px var(--viso-glow);
}

.ico {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  margin-bottom: 10px;
  border-radius: 12px;
  color: #fff;
  background: var(--viso-gradient);
}

.extra strong {
  font-size: 17px;
  color: var(--vp-c-text-1);
}

.extra .d {
  font-size: 14px;
  color: var(--vp-c-text-2);
}

.belts {
  display: grid;
  gap: 14px;
  margin-top: 44px;
  mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent);
}

.belt {
  overflow: hidden;
}

.run {
  display: flex;
  gap: 12px;
  width: max-content;
  animation: belt 50s linear infinite;
}

.belt.rev .run {
  animation-direction: reverse;
  animation-duration: 58s;
}

.belts:hover .run {
  animation-play-state: paused;
}

@keyframes belt {
  to {
    transform: translateX(calc(-50% - 6px));
  }
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 999px;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--vp-c-text-1);
  border: 1px solid var(--viso-card-border);
  background: var(--viso-card-bg);
  transition: border-color 0.25s, color 0.25s;
}

.chip:hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-2);
}

.chip i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--viso-gradient);
}

@media (prefers-reduced-motion: reduce) {
  .run {
    animation: none;
  }
}
</style>
