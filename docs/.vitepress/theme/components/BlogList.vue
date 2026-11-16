<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { data as posts } from '../../../blog/posts.data'
import { useLang } from '../composables'

const { lang } = useLang()
const list = computed(() => posts.filter((p) => p.lang === lang.value))

function day(d: string) {
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return d
  return date.toLocaleDateString(lang.value === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<template>
  <div class="bl">
    <a v-for="p in list" :key="p.url" class="post" :href="withBase(p.url)">
      <div class="top">
        <time :datetime="p.date">{{ day(p.date) }}</time>
        <span v-if="p.tag" class="tag">{{ p.tag }}</span>
      </div>
      <h2>{{ p.title }}</h2>
      <p>{{ p.description }}</p>
      <span class="by">{{ p.author }}</span>
    </a>
  </div>
</template>

<style scoped>
.bl {
  display: grid;
  gap: 18px;
  margin-top: 28px;
}

.post {
  display: block;
  padding: 26px 28px;
  border-radius: 18px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  text-decoration: none !important;
  transition: border-color 0.25s, transform 0.25s, box-shadow 0.25s;
}

.post:hover {
  transform: translateY(-2px);
  border-color: var(--vp-c-brand-2);
  box-shadow: 0 24px 48px -30px var(--viso-glow);
}

.top {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--vp-c-text-3);
}

.tag {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

h2 {
  margin: 10px 0 0 !important;
  padding: 0 !important;
  border: 0 !important;
  font-size: 22px !important;
  color: var(--vp-c-text-1);
}

h2::before {
  display: none !important;
}

p {
  margin: 8px 0 0 !important;
  color: var(--vp-c-text-2);
  line-height: 1.65;
}

.by {
  display: inline-block;
  margin-top: 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-2);
}
</style>
