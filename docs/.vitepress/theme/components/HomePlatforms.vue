<script setup lang="ts">
import { ref } from 'vue'
import { useLang, useReveal } from '../composables'

const { t, link } = useLang()
const root = ref<HTMLElement | null>(null)
useReveal(root)

const head = {
  eyebrow: { en: 'Every screen', zh: '每一块屏幕' },
  title: { en: 'One app. Six platforms.', zh: '一个应用，六个平台。' },
  lead: {
    en: 'Desktop, mobile and the browser share one UI, one renderer and one set of tests. The same `viso run` drives them all.',
    zh: '桌面、移动端和浏览器共用一套 UI、一个渲染器、一组测试。同一个 `viso run` 驱动所有平台。',
  },
  matrix: { en: 'See platform support', zh: '查看平台支持详情' },
}

const desktop = 'M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 15.5v-10zM9 20h6m-3-3v3'
const phone = 'M7 3.5A1.5 1.5 0 0 1 8.5 2h7A1.5 1.5 0 0 1 17 3.5v17a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20.5v-17zM11 18.5h2'
const globe = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-9-9h18M12 3c2.5 2.7 3.8 5.7 3.8 9S14.5 18.3 12 21c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z'

const platforms = [
  { name: 'macOS', gpu: 'Metal', icon: desktop, cmd: 'viso run' },
  { name: 'Windows', gpu: 'Direct3D 12', icon: desktop, cmd: 'viso run' },
  { name: 'Linux', gpu: 'Vulkan', icon: desktop, cmd: 'viso run' },
  { name: 'iOS', gpu: 'Metal', icon: phone, cmd: 'viso run ios' },
  { name: 'Android', gpu: 'Vulkan', icon: phone, cmd: 'viso run android' },
  { name: 'Web', gpu: 'WebGPU', icon: globe, cmd: 'viso run web-gpu' },
]

function code(s: string) {
  return s.replace(/`([^`]+)`/g, '<code>$1</code>')
}
</script>

<template>
  <section ref="root" class="viso-section">
    <div class="viso-container">
      <div class="viso-center reveal">
        <span class="viso-eyebrow">{{ t(head.eyebrow) }}</span>
        <h2 class="viso-h2">{{ t(head.title) }}</h2>
        <p class="viso-lead" v-html="code(t(head.lead))" />
      </div>

      <div class="grid">
        <div v-for="(p, i) in platforms" :key="p.name" class="tile viso-card reveal" :style="{ transitionDelay: `${i * 60}ms` }">
          <svg class="glyph" width="30" height="30" viewBox="0 0 24 24" fill="none">
            <path :d="p.icon" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <div class="name">{{ p.name }}</div>
          <div class="gpu">{{ p.gpu }}</div>
          <code class="cmd">{{ p.cmd }}</code>
        </div>
      </div>

      <div class="viso-center reveal foot">
        <a :href="link('/reference/platform-support')">{{ t(head.matrix) }} →</a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-top: 52px;
}

@media (min-width: 768px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (min-width: 1100px) {
  .grid {
    grid-template-columns: repeat(6, 1fr);
  }
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 26px 14px 20px;
  text-align: center;
  transition:
    opacity 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    border-color 0.3s,
    box-shadow 0.3s;
}

.tile:hover {
  border-color: color-mix(in srgb, var(--vp-c-brand-2) 50%, transparent);
  box-shadow: 0 20px 40px -24px var(--viso-glow);
}

.glyph {
  color: var(--vp-c-brand-1);
}

.name {
  margin-top: 14px;
  font-size: 17px;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.gpu {
  margin-top: 2px;
  font-size: 13px;
  color: var(--vp-c-text-3);
}

.cmd {
  margin-top: 16px;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
}

.foot {
  margin-top: 30px;
  font-weight: 600;
}

.foot a {
  color: var(--vp-c-brand-1);
}

:deep(.viso-lead code) {
  font-family: var(--vp-font-family-mono);
  font-size: 0.9em;
  color: var(--vp-c-brand-1);
}
</style>
