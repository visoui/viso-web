<script setup lang="ts">
import { withBase } from 'vitepress'

/** A grid of linked cards, for landing pages inside the docs. */
defineProps<{
  items: { title: string; details?: string; link: string; icon?: string }[]
}>()
</script>

<template>
  <div class="lc">
    <a v-for="it in items" :key="it.link" class="c" :href="it.link.startsWith('http') ? it.link : withBase(it.link)">
      <span v-if="it.icon" class="i">{{ it.icon }}</span>
      <strong>{{ it.title }}</strong>
      <span v-if="it.details" class="d">{{ it.details }}</span>
      <span class="go">→</span>
    </a>
  </div>
</template>

<style scoped>
.lc {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
  margin: 24px 0;
}

.c {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px 20px 20px;
  border-radius: 14px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  text-decoration: none !important;
  transition: border-color 0.25s, transform 0.25s, box-shadow 0.25s;
}

.c:hover {
  transform: translateY(-2px);
  border-color: var(--vp-c-brand-2);
  box-shadow: 0 18px 36px -24px var(--viso-glow);
}

.i {
  font-size: 22px;
  line-height: 1;
  margin-bottom: 6px;
}

strong {
  font-size: 15.5px;
  color: var(--vp-c-text-1);
}

.d {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--vp-c-text-2);
}

.go {
  position: absolute;
  top: 16px;
  right: 18px;
  color: var(--vp-c-text-3);
  transition: transform 0.25s, color 0.25s;
}

.c:hover .go {
  transform: translateX(3px);
  color: var(--vp-c-brand-1);
}
</style>
