<script setup lang="ts">
import { computed, ref } from 'vue'
import { demos } from '../data/demos'
import { useLang, useReveal } from '../composables'

const { t, link } = useLang()
const root = ref<HTMLElement | null>(null)
useReveal(root)

const head = {
  eyebrow: { en: 'Made with Viso', zh: '用 Viso 做的' },
  title: { en: 'Built to be shown off.', zh: '做出来，就是要拿出来秀。' },
  lead: {
    en: 'Real apps from the repository — chat, recipes, games, shaders, maps — every one of them a few files of `.vs` and Rust.',
    zh: '仓库里真实可运行的应用——聊天、菜谱、游戏、着色器、地图——每一个都只是几份 `.vs` 加 Rust。',
  },
  all: { en: 'Explore all demos', zh: '浏览全部演示' },
}

const shots = computed(() => {
  // The richest screenshots; the counter and chart goldens are too plain for a showcase.
  const withPoster = demos.filter((d) => d.poster && !['counter', 'charts'].includes(d.id))
  return [...withPoster, ...withPoster]
})

function code(s: string) {
  return s.replace(/`([^`]+)`/g, '<code>$1</code>')
}
</script>

<template>
  <section ref="root" class="viso-section showcase">
    <div class="viso-container viso-center reveal">
      <span class="viso-eyebrow">{{ t(head.eyebrow) }}</span>
      <h2 class="viso-h2">{{ t(head.title) }}</h2>
      <p class="viso-lead" v-html="code(t(head.lead))" />
    </div>

    <div class="marquee reveal" v-if="shots.length">
      <div class="track">
        <a v-for="(d, i) in shots" :key="d.id + i" class="shot" :href="link(`/demos/#${d.id}`)" :aria-hidden="i >= shots.length / 2">
          <img :src="d.poster" :alt="t(d.title)" loading="lazy" />
          <span class="cap">
            <strong>{{ t(d.title) }}</strong>
            <em>{{ d.tags.slice(0, 3).join(' · ') }}</em>
          </span>
        </a>
      </div>
    </div>

    <div class="viso-center reveal">
      <a class="viso-btn ghost all" :href="link('/demos/')">{{ t(head.all) }} →</a>
    </div>
  </section>
</template>

<style scoped>
.showcase {
  overflow: hidden;
}

.marquee {
  position: relative;
  margin-top: 56px;
  mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
}

.track {
  display: flex;
  gap: 22px;
  width: max-content;
  padding: 10px 0 24px;
  animation: scroll 60s linear infinite;
}

.marquee:hover .track {
  animation-play-state: paused;
}

@keyframes scroll {
  to {
    transform: translateX(calc(-50% - 11px));
  }
}

.shot {
  position: relative;
  flex: none;
  width: 400px;
  aspect-ratio: 16 / 10;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid var(--viso-card-border);
  background: var(--vp-c-bg-soft);
  box-shadow: 0 30px 60px -36px rgba(20, 10, 60, 0.6);
  transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.shot:hover {
  transform: translateY(-6px) scale(1.02);
}

.shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}

.cap {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 36px 18px 14px;
  text-align: left;
  color: #fff;
  background: linear-gradient(transparent, rgba(8, 8, 16, 0.85));
  opacity: 0;
  transform: translateY(8px);
  transition: all 0.35s;
}

.shot:hover .cap {
  opacity: 1;
  transform: none;
}

.cap strong {
  font-size: 15px;
}

.cap em {
  font-style: normal;
  font-size: 12px;
  opacity: 0.75;
}

.all {
  margin-top: 28px;
}

:deep(.viso-lead code) {
  font-family: var(--vp-font-family-mono);
  font-size: 0.9em;
  color: var(--vp-c-brand-1);
}

@media (max-width: 640px) {
  .shot {
    width: 290px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .track {
    animation: none;
    overflow-x: auto;
  }
}
</style>
