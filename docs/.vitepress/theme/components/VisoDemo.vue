<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { demos } from '../data/demos'
import { liveDemos, useLang, useWebGpu } from '../composables'

const props = defineProps<{ id: string }>()
const { t, link } = useLang()
const demo = computed(() => demos.find((d) => d.id === props.id))
const live = ref(false)
const playing = ref(false)
const gpu = useWebGpu()

onMounted(async () => {
  live.value = (await liveDemos()).includes(props.id)
})

const copy = {
  play: { en: 'Run live', zh: '在线运行' },
  source: { en: 'Source', zh: '源码' },
  gallery: { en: 'All demos', zh: '全部演示' },
}
</script>

<template>
  <figure v-if="demo" class="vd">
    <div class="frame">
      <iframe v-if="playing" :src="`/demos/${demo.id}/`" :title="t(demo.title)" allow="fullscreen; clipboard-write" />
      <template v-else>
        <img v-if="demo.poster" :src="demo.poster" :alt="t(demo.title)" loading="lazy" />
        <div v-else class="ph">{{ t(demo.title) }}</div>
        <button v-if="live && gpu" class="play" @click="playing = true">▶ {{ t(copy.play) }}</button>
      </template>
    </div>
    <figcaption>
      <div>
        <strong>{{ t(demo.title) }}</strong>
        <span>{{ t(demo.description) }}</span>
      </div>
      <nav>
        <a :href="`https://github.com/visoui/viso/tree/main/${demo.source}`" target="_blank" rel="noopener">{{ t(copy.source) }} ↗</a>
        <a :href="link(`/demos/#${demo.id}`)">{{ t(copy.gallery) }} →</a>
      </nav>
    </figcaption>
  </figure>
</template>

<style scoped>
.vd {
  margin: 24px 0;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.frame {
  position: relative;
  aspect-ratio: 16 / 10;
  display: grid;
  place-items: center;
  background: #0b0b12;
}

.frame img,
.frame iframe {
  width: 100%;
  height: 100%;
  border: 0;
  object-fit: cover;
  object-position: top center;
}

.ph {
  font-size: 22px;
  font-weight: 700;
  color: #fff;
}

.play {
  position: absolute;
  padding: 12px 22px;
  border-radius: 999px;
  font-weight: 700;
  color: #fff;
  background: var(--viso-gradient);
  box-shadow: 0 12px 30px -10px var(--viso-glow);
}

figcaption {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  font-size: 14px;
}

figcaption strong {
  display: block;
  color: var(--vp-c-text-1);
}

figcaption span {
  color: var(--vp-c-text-2);
}

nav {
  display: flex;
  gap: 16px;
  white-space: nowrap;
}

nav a {
  font-weight: 600;
  text-decoration: none !important;
}
</style>
