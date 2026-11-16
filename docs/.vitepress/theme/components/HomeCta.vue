<script setup lang="ts">
import { ref } from 'vue'
import { useLang, useReveal } from '../composables'

const { t, link } = useLang()
const root = ref<HTMLElement | null>(null)
useReveal(root)

const copy = {
  title1: { en: "Hi, I'm VISO.", zh: '你好，我是 VISO。' },
  title2: { en: "Let's build something beautiful.", zh: '一起做点好看的东西吧。' },
  lead: {
    en: 'Three commands from an empty folder to a window on your screen.',
    zh: '从空文件夹到屏幕上的窗口，只要三条命令。',
  },
  start: { en: 'Start the tutorial', zh: '开始教程' },
  guide: { en: 'Read the guide', zh: '阅读指南' },
}

const steps = [
  { c: { en: '# in a checkout of viso: install the CLI', zh: '# 在 viso 源码旁：安装 CLI' }, cmd: 'cargo install --path viso/tools/cli' },
  { c: { en: '# create an app', zh: '# 创建应用' }, cmd: 'viso new hello --framework viso' },
  { c: { en: '# run it, then edit src/app.vs live', zh: '# 运行，然后实时修改 src/app.vs' }, cmd: 'cd hello && viso run' },
]
</script>

<template>
  <section ref="root" class="viso-section cta">
    <div class="viso-container">
      <div class="panel reveal">
        <div class="glow" aria-hidden="true" />
        <div class="text">
          <h2>
            <span>{{ t(copy.title1) }}</span>
            <span class="viso-gradient-text">{{ t(copy.title2) }}</span>
          </h2>
          <p>{{ t(copy.lead) }}</p>
          <div class="actions">
            <a class="viso-btn primary" :href="link('/guide/first-app')">{{ t(copy.start) }} →</a>
            <a class="viso-btn ghost" :href="link('/guide/what-is-viso')">{{ t(copy.guide) }}</a>
          </div>
        </div>
        <div class="term">
          <div class="bar"><span /><span /><span /></div>
          <div class="lines">
            <template v-for="(s, i) in steps" :key="i">
              <div class="c">{{ t(s.c) }}</div>
              <div class="l"><span class="p">❯</span> {{ s.cmd }}</div>
            </template>
            <div class="l ok">✓ Running hello <span class="blink">▍</span></div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.cta {
  padding-bottom: 120px;
}

.panel {
  position: relative;
  display: grid;
  gap: 40px;
  align-items: center;
  padding: 48px 32px;
  border-radius: 28px;
  overflow: hidden;
  border: 1px solid var(--viso-card-border);
  background:
    radial-gradient(80% 120% at 0% 0%, rgba(124, 92, 255, 0.22), transparent 60%),
    radial-gradient(60% 100% at 100% 100%, rgba(34, 211, 238, 0.16), transparent 60%),
    var(--vp-c-bg-alt);
}

@media (min-width: 960px) {
  .panel {
    grid-template-columns: 1.05fr 1fr;
    padding: 64px;
  }
}

.glow {
  position: absolute;
  top: -120px;
  right: 20%;
  width: 360px;
  height: 360px;
  border-radius: 50%;
  background: #f472b6;
  filter: blur(120px);
  opacity: 0.18;
  pointer-events: none;
}

h2 {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  font-size: clamp(30px, 4.2vw, 46px);
  line-height: 1.12;
  letter-spacing: -0.03em;
  font-weight: 800;
  color: var(--vp-c-text-1);
}

p {
  margin: 18px 0 0;
  font-size: 18px;
  color: var(--vp-c-text-2);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 30px;
}

.term {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  background: #0d0d16;
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 30px 60px -30px rgba(0, 0, 0, 0.6);
}

.bar {
  display: flex;
  gap: 7px;
  padding: 13px 16px;
  background: #14141f;
}

.bar span {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #33334a;
}

.lines {
  padding: 18px 20px 22px;
  font-family: var(--vp-font-family-mono);
  font-size: 13.5px;
  line-height: 1.85;
  color: #e3e6f3;
  overflow-x: auto;
}

.c {
  color: #5f6382;
}

.l {
  white-space: nowrap;
}

.p {
  color: #8f78ff;
}

.ok {
  margin-top: 6px;
  color: #34d399;
}

.blink {
  animation: b 1s steps(1) infinite;
}

@keyframes b {
  50% {
    opacity: 0;
  }
}
</style>
