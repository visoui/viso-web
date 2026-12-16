<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useLang } from '../composables'
import { RELEASE } from '../../release'

const { t, link } = useLang()

const greeting = "Hi, I'm"
const name = 'VISO'

const copy = {
  pill: { en: `Preview ${RELEASE} is here`, zh: `${RELEASE} 预览版来了` },
  pillMore: { en: 'Read the announcement', zh: '查看发布说明' },
  tagline: {
    en: 'A Rust-native, GPU-first framework for building beautiful, fast apps — on desktop, mobile and the web — from one small declarative language.',
    zh: 'Rust 原生、GPU 优先的应用框架。用一门小而清晰的声明式语言，写出又快又好看的应用——桌面、移动端、Web 全都能跑。',
  },
  start: { en: 'Get Started', zh: '快速开始' },
  demos: { en: 'See the Demos', zh: '看看演示' },
  copied: { en: 'Copied', zh: '已复制' },
  stats: [
    { n: '6', en: 'platforms, one codebase', zh: '个平台，一份代码' },
    { n: '0', en: 'restarts to see a .vs edit', zh: '次重启即可看到改动' },
    { n: '25+', en: 'platform plugins', zh: '个平台插件' },
  ],
  reloaded: { en: 'Hot reloaded · state kept', zh: '已热重载 · 状态保留' },
  preview: { en: 'Live preview', zh: '实时预览' },
}

const install = 'cargo install viso-cli'
const copied = ref(false)
async function copyInstall() {
  try {
    await navigator.clipboard.writeText(install)
    copied.value = true
    setTimeout(() => (copied.value = false), 1600)
  } catch {}
}

/* ---- the editor ↔ preview loop ---- */

const labels = ['Click me', 'Tap me ✨', 'Press me 🚀']
const label = ref(labels[0]) // what the code shows (typed)
const applied = ref(labels[0]) // what the preview shows (after "save")
const clicks = ref(0)
const typing = ref(false)
const flash = ref(false)
const toast = ref(false)
const pressed = ref(false)
let userTouched = false
let timers: number[] = []
let step = 0

const later = (ms: number) =>
  new Promise<void>((resolve) => {
    timers.push(window.setTimeout(resolve, ms))
  })

let alive = true
async function loop() {
  await later(1600)
  while (alive) {
    if (!userTouched) {
      for (let i = 0; i < 2 && alive; i++) {
        await later(650)
        press(false)
      }
    }
    await later(1100)
    if (document.hidden) continue
    const next = labels[++step % labels.length]
    typing.value = true
    while (label.value.length > 0 && alive) {
      label.value = Array.from(label.value).slice(0, -1).join('')
      await later(38)
    }
    for (const ch of Array.from(next)) {
      if (!alive) return
      label.value += ch
      await later(72)
    }
    typing.value = false
    await later(380)
    flash.value = true
    applied.value = next
    toast.value = true
    await later(420)
    flash.value = false
    await later(1600)
    toast.value = false
    await later(1800)
  }
}

function press(byUser = true) {
  if (byUser) userTouched = true
  clicks.value++
  pressed.value = true
  timers.push(window.setTimeout(() => (pressed.value = false), 160))
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  loop()
})
onBeforeUnmount(() => {
  alive = false
  timers.forEach(clearTimeout)
  timers = []
})

type Tok = [cls: string, text: string]
const lines = computed<Tok[][]>(() => [
  [
    ['kw', 'export'],
    ['', ' '],
    ['kw', 'component'],
    ['', ' '],
    ['ty', 'App'],
    ['pn', ' {'],
  ],
  [
    ['', '    '],
    ['kw', 'state'],
    ['', ' '],
    ['id', 'clicks'],
    ['op', ' = '],
    ['nu', '0'],
  ],
  [],
  [
    ['', '    '],
    ['kw', 'view'],
    ['pn', ' {'],
  ],
  [
    ['', '        '],
    ['ty', 'Column'],
    ['pn', ' {'],
  ],
  [
    ['', '            '],
    ['pr', 'gap'],
    ['pn', ': '],
    ['nu', '16dp'],
  ],
  [
    ['', '            '],
    ['ty', 'Text'],
    ['pn', '('],
    ['st', '"Clicks: '],
    ['in', '{clicks}'],
    ['st', '"'],
    ['pn', ')'],
  ],
  [
    ['', '            '],
    ['ty', 'Button'],
    ['pn', '('],
    ['st', '"'],
    ['st edit', label.value],
    ['caret', ''],
    ['st', '"'],
    ['pn', ') {'],
  ],
  [
    ['', '                '],
    ['kw', 'on'],
    ['', ' '],
    ['ev', 'click'],
    ['pn', ' { '],
    ['id', 'clicks'],
    ['op', ' += '],
    ['nu', '1'],
    ['pn', ' }'],
  ],
  [
    ['', '            '],
    ['pn', '}'],
  ],
  [
    ['', '        '],
    ['pn', '}'],
  ],
  [
    ['', '    '],
    ['pn', '}'],
  ],
  [['pn', '}']],
])
</script>

<template>
  <section class="hero">
    <div class="backdrop" aria-hidden="true">
      <div class="orb a" />
      <div class="orb b" />
      <div class="orb c" />
      <div class="grid" />
      <div class="beam" />
    </div>

    <div class="viso-container inner">
      <div class="copy">
        <a class="pill" :href="link('/blog/hello-viso')">
          <span class="spark">✦</span>
          <span>{{ t(copy.pill) }}</span>
          <span class="sep" />
          <span class="more">{{ t(copy.pillMore) }} →</span>
        </a>

        <h1 class="title">
          <span class="hi">
            <span v-for="(c, i) in greeting" :key="i" class="ch" :style="{ '--i': i }">{{ c === ' ' ? ' ' : c }}</span>
          </span>
          <span class="name">
            <span v-for="(c, i) in name" :key="i" class="ch big" :style="{ '--i': greeting.length + 2 + i }">{{ c }}</span
            ><span class="cursor" />
          </span>
        </h1>

        <p class="tagline">{{ t(copy.tagline) }}</p>

        <div class="actions">
          <a class="viso-btn primary" :href="link('/guide/what-is-viso')">
            {{ t(copy.start) }}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </a>
          <a class="viso-btn ghost" :href="link('/demos/')">{{ t(copy.demos) }}</a>
        </div>

        <button class="install" type="button" @click="copyInstall" :aria-label="install">
          <span class="dollar">$</span>
          <code>{{ install }}</code>
          <span class="copy-state" :class="{ ok: copied }">
            <svg v-if="!copied" width="15" height="15" viewBox="0 0 24 24" fill="none">
              <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="1.8" />
              <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" stroke="currentColor" stroke-width="1.8" />
            </svg>
            <span v-else>{{ t(copy.copied) }}</span>
          </span>
        </button>

        <dl class="stats">
          <div v-for="s in copy.stats" :key="s.n + s.en">
            <dt class="viso-gradient-text">{{ s.n }}</dt>
            <dd>{{ t(s) }}</dd>
          </div>
        </dl>
      </div>

      <div class="stage" aria-hidden="true">
        <div class="window">
          <div class="bar">
            <span class="dot r" /><span class="dot y" /><span class="dot g" />
            <div class="tab active">
              <img src="/logo.avif" alt="" width="12" height="12" />
              app.vs
            </div>
            <div class="tab">app.rs</div>
          </div>
          <pre
            class="code"
            :class="{ flash }"
          ><code><span v-for="(line, li) in lines" :key="li" class="line" :class="{ hot: li === 7 && (typing || flash) }"><span class="ln">{{ li + 1 }}</span><template v-for="(tok, ti) in line" :key="ti"><span v-if="tok[0] === 'caret'" class="tcaret" :class="{ on: typing }" /><span v-else :class="tok[0]">{{ tok[1] }}</span></template>
</span></code></pre>
          <div class="status">
            <span class="live"><i />viso run</span>
            <span>Metal · 120 Hz</span>
          </div>
        </div>

        <div class="phone">
          <div class="notch" />
          <div class="screen">
            <div class="ptitle">{{ t(copy.preview) }}</div>
            <div class="app">
              <div class="count">
                Clicks: <b :key="clicks" class="num">{{ clicks }}</b>
              </div>
              <div class="button" :class="{ pressed, swap: flash }" @click="press()">
                {{ applied }}
              </div>
            </div>
            <transition name="toast">
              <div v-if="toast" class="toast">⚡ {{ t(copy.reloaded) }}</div>
            </transition>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  margin-top: calc(var(--vp-nav-height) * -1);
  padding: calc(var(--vp-nav-height) + 56px) 0 72px;
  overflow: hidden;
  isolation: isolate;
}

@media (min-width: 1024px) {
  .hero {
    min-height: min(100vh, 920px);
    display: flex;
    align-items: center;
    padding-bottom: 96px;
  }
}

/* ---------- backdrop ---------- */
.backdrop {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}

.orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.55;
  will-change: transform;
}

.dark .orb {
  opacity: 0.45;
}

.orb.a {
  width: 520px;
  height: 520px;
  left: -120px;
  top: -80px;
  background: #7c5cff;
  animation: drift-a 18s ease-in-out infinite alternate;
}

.orb.b {
  width: 460px;
  height: 460px;
  right: -60px;
  top: 60px;
  background: #22d3ee;
  opacity: 0.35;
  animation: drift-b 22s ease-in-out infinite alternate;
}

.orb.c {
  width: 380px;
  height: 380px;
  left: 40%;
  bottom: -200px;
  background: #f472b6;
  opacity: 0.3;
  animation: drift-c 20s ease-in-out infinite alternate;
}

@keyframes drift-a {
  to {
    transform: translate(140px, 90px) scale(1.15);
  }
}
@keyframes drift-b {
  to {
    transform: translate(-120px, 140px) scale(0.9);
  }
}
@keyframes drift-c {
  to {
    transform: translate(-160px, -90px) scale(1.2);
  }
}

.grid {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--vp-c-text-1) 22%, transparent) 1px, transparent 0);
  background-size: 28px 28px;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 30%, transparent 75%);
  -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 30%, transparent 75%);
  opacity: 0.35;
}

.beam {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(124, 92, 255, 0.6), rgba(34, 211, 238, 0.6), transparent);
}

/* ---------- layout ---------- */
.inner {
  position: relative;
  display: grid;
  gap: 56px;
  align-items: center;
  width: 100%;
}

@media (min-width: 1024px) {
  .inner {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr);
    gap: 40px;
  }
}

/* ---------- copy ---------- */
.pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px 6px 10px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-1);
  border: 1px solid var(--viso-card-border);
  background: var(--viso-card-bg);
  backdrop-filter: blur(10px);
  transition: border-color 0.25s;
  animation: rise 0.8s 0.05s both;
}

.pill:hover {
  border-color: var(--vp-c-brand-2);
}

.spark {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  font-size: 11px;
  color: #fff;
  background: var(--viso-gradient);
}

.sep {
  width: 1px;
  height: 14px;
  background: var(--vp-c-divider);
}

.more {
  color: var(--vp-c-brand-1);
}

.title {
  margin: 26px 0 0;
  font-weight: 800;
  letter-spacing: -0.045em;
  line-height: 0.95;
  color: var(--vp-c-text-1);
}

.hi {
  display: block;
  font-size: clamp(40px, 6.4vw, 72px);
  letter-spacing: -0.035em;
}

.name {
  display: block;
  margin-top: 6px;
  font-size: clamp(84px, 15vw, 168px);
  white-space: nowrap;
}

.ch {
  display: inline-block;
  animation: type-in 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  animation-delay: calc(var(--i) * 55ms + 120ms);
}

.ch.big {
  background: var(--viso-gradient);
  background-size: 400% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: type-in 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  animation-delay: calc(var(--i) * 70ms + 160ms);
  padding-right: 0.02em;
}

.ch.big:nth-child(1) {
  background-position: 0% 0;
}
.ch.big:nth-child(2) {
  background-position: 33% 0;
}
.ch.big:nth-child(3) {
  background-position: 66% 0;
}
.ch.big:nth-child(4) {
  background-position: 100% 0;
}

@keyframes type-in {
  from {
    opacity: 0;
    transform: translateY(0.25em);
    filter: blur(8px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: none;
  }
}

.cursor {
  display: inline-block;
  width: 0.09em;
  height: 0.8em;
  margin-left: 0.06em;
  border-radius: 0.04em;
  vertical-align: -0.04em;
  background: var(--viso-pink);
  box-shadow: 0 0 24px var(--viso-pink);
  animation: blink 1.05s steps(1) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.tagline {
  margin: 28px 0 0;
  max-width: 560px;
  font-size: clamp(17px, 1.6vw, 19px);
  line-height: 1.7;
  color: var(--vp-c-text-2);
  animation: rise 0.9s 0.55s both;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 34px;
  animation: rise 0.9s 0.7s both;
}

.install {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  max-width: 100%;
  margin-top: 22px;
  padding: 10px 12px 10px 16px;
  border-radius: 12px;
  font-family: var(--vp-font-family-mono);
  font-size: 13.5px;
  color: var(--vp-c-text-2);
  border: 1px dashed var(--vp-c-divider);
  background: color-mix(in srgb, var(--vp-c-bg-soft) 60%, transparent);
  cursor: pointer;
  transition:
    border-color 0.2s,
    color 0.2s;
  animation: rise 0.9s 0.82s both;
}

.install:hover {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-text-1);
}

.install code {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dollar {
  color: var(--vp-c-brand-1);
  user-select: none;
}

.copy-state {
  display: grid;
  place-items: center;
  min-width: 28px;
  height: 26px;
  padding: 0 6px;
  border-radius: 7px;
  font-family: var(--vp-font-family-base);
  font-size: 12px;
  color: var(--vp-c-text-3);
  background: var(--vp-c-bg-soft);
}

.copy-state.ok {
  color: #10b981;
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 18px 36px;
  margin: 42px 0 0;
  animation: rise 0.9s 0.95s both;
}

.stats dt {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
}

.stats dd {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--vp-c-text-3);
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ---------- stage ---------- */
.stage {
  position: relative;
  padding-bottom: 40px;
  animation: stage-in 1.1s 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

@keyframes stage-in {
  from {
    opacity: 0;
    transform: perspective(1400px) rotateY(-10deg) rotateX(6deg) translateY(30px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.window {
  position: relative;
  border-radius: 18px;
  overflow: hidden;
  background: #0f0f18;
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow:
    0 0 0 1px rgba(124, 92, 255, 0.08),
    0 40px 90px -30px rgba(40, 20, 120, 0.55),
    0 20px 40px -20px rgba(0, 0, 0, 0.5);
}

.window::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(140deg, rgba(124, 92, 255, 0.7), transparent 35%, transparent 65%, rgba(34, 211, 238, 0.5));
  mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  mask-composite: exclude;
  -webkit-mask-composite: xor;
  pointer-events: none;
}

.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  padding: 0 14px;
  background: #151521;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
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
  margin-right: 10px;
}

.tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border-radius: 8px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  color: #7d7d96;
}

.tab.active {
  color: #e6e6f2;
  background: rgba(255, 255, 255, 0.06);
}

.code {
  margin: 0;
  padding: 18px 0 18px;
  font-family: var(--vp-font-family-mono);
  font-size: 13.5px;
  line-height: 1.72;
  color: #c9d1e8;
  overflow: hidden;
  transition: background-color 0.4s;
}

.code.flash {
  background-color: rgba(124, 92, 255, 0.05);
}

.line {
  display: block;
  padding: 0 18px 0 0;
  white-space: pre;
  transition: background-color 0.3s;
}

.line.hot {
  background: linear-gradient(90deg, rgba(124, 92, 255, 0.18), rgba(124, 92, 255, 0.02));
  box-shadow: inset 2px 0 0 #8f78ff;
}

.ln {
  display: inline-block;
  width: 44px;
  padding-right: 16px;
  text-align: right;
  color: #44445a;
  user-select: none;
}

.kw {
  color: #bb9af7;
}
.ty {
  color: #7dcfff;
}
.st {
  color: #9ece6a;
}
.in {
  color: #ff9e64;
}
.nu {
  color: #ff9e64;
}
.pr {
  color: #73daca;
}
.ev {
  color: #f7768e;
}
.id {
  color: #c0caf5;
}
.op {
  color: #89ddff;
}
.pn {
  color: #9aa5ce;
}

.tcaret {
  display: inline-block;
  width: 2px;
  height: 1.15em;
  margin: 0 -1px;
  vertical-align: -0.2em;
  background: transparent;
}

.tcaret.on {
  background: #f472b6;
  box-shadow: 0 0 10px #f472b6;
}

.status {
  display: flex;
  justify-content: space-between;
  padding: 8px 16px;
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  color: #6b6b85;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  background: #12121c;
}

.live {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.live i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #28c840;
  box-shadow: 0 0 0 0 rgba(40, 200, 64, 0.6);
  animation: ping 2s infinite;
}

@keyframes ping {
  70% {
    box-shadow: 0 0 0 7px rgba(40, 200, 64, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(40, 200, 64, 0);
  }
}

/* ---------- phone ---------- */
.phone {
  position: absolute;
  right: -10px;
  bottom: -6px;
  width: 200px;
  height: 330px;
  padding: 9px;
  border-radius: 38px;
  background: linear-gradient(160deg, #2a2a3a, #0c0c14);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.08),
    0 30px 60px -18px rgba(0, 0, 0, 0.6),
    0 0 70px -10px rgba(124, 92, 255, 0.45);
  transform: rotate(4deg);
  animation: float 7s ease-in-out infinite;
}

@media (min-width: 1280px) {
  .phone {
    right: -44px;
    bottom: -34px;
  }
}

@keyframes float {
  50% {
    transform: rotate(3deg) translateY(-10px);
  }
}

.notch {
  position: absolute;
  top: 15px;
  left: 50%;
  width: 64px;
  height: 18px;
  margin-left: -32px;
  border-radius: 12px;
  background: #050508;
  z-index: 2;
}

.screen {
  position: relative;
  height: 100%;
  border-radius: 30px;
  overflow: hidden;
  background:
    radial-gradient(120% 80% at 50% 0%, rgba(124, 92, 255, 0.35), transparent 60%),
    radial-gradient(90% 60% at 100% 100%, rgba(34, 211, 238, 0.22), transparent 60%), #0d0d16;
}

.ptitle {
  position: absolute;
  top: 44px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.4);
}

.app {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.count {
  font-size: 17px;
  font-weight: 600;
  color: #eef0f8;
}

.num {
  display: inline-block;
  min-width: 1ch;
  animation: bump 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
}

@keyframes bump {
  from {
    transform: scale(1.5);
    color: #f472b6;
  }
}

.button {
  min-width: 120px;
  padding: 11px 18px;
  border-radius: 12px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(120deg, #7c5cff, #4f8bff);
  box-shadow: 0 10px 24px -8px rgba(124, 92, 255, 0.8);
  cursor: pointer;
  user-select: none;
  transition:
    transform 0.15s,
    box-shadow 0.3s;
}

.button.pressed {
  transform: scale(0.94);
}

.button.swap {
  animation: swap 0.5s ease;
}

@keyframes swap {
  0% {
    box-shadow: 0 0 0 0 rgba(244, 114, 182, 0.9);
  }
  100% {
    box-shadow: 0 0 0 18px rgba(244, 114, 182, 0);
  }
}

.toast {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 18px;
  padding: 8px 10px;
  border-radius: 12px;
  text-align: center;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: rgba(30, 30, 48, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px);
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

@media (max-width: 640px) {
  .code {
    font-size: 12px;
  }
  .ln {
    width: 34px;
    padding-right: 10px;
  }
  .phone {
    width: 160px;
    height: 270px;
    right: -6px;
    bottom: -24px;
    border-radius: 32px;
  }
  .screen {
    border-radius: 25px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .orb,
  .phone,
  .ch,
  .ch.big,
  .cursor {
    animation: none !important;
  }
}
</style>
