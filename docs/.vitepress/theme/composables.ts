import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { useData, withBase } from 'vitepress'

export type Lang = 'en' | 'zh'

/** The locales whose pages live under a prefix of their own. */
const PREFIXED = ['zh', 'de', 'es', 'fr', 'ja', 'ko', 'pt']

/** The page's language, and a picker for `{ en, zh }` strings (English
 * outside Chinese); `link` keeps a path in the page's locale. */
export function useLang() {
  const { lang } = useData()
  const code = computed(() => lang.value.slice(0, 2))
  const current = computed<Lang>(() => (code.value === 'zh' ? 'zh' : 'en'))
  const t = <T,>(v: { en: T; zh: T }) => v[current.value]
  const link = (path: string) =>
    withBase(PREFIXED.includes(code.value) ? `/${code.value}${path}` : path)
  return { lang: current, t, link }
}

/** Marks `el` (and its `.reveal` descendants) `.shown` once they scroll into view. */
export function useReveal(root: Ref<HTMLElement | null>) {
  let io: IntersectionObserver | undefined
  onMounted(() => {
    const el = root.value
    if (!el) return
    const targets = [el, ...Array.from(el.querySelectorAll<HTMLElement>('.reveal'))].filter((n) =>
      n.classList.contains('reveal'),
    )
    if (!('IntersectionObserver' in window)) {
      targets.forEach((n) => n.classList.add('shown'))
      return
    }
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('shown')
            io?.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    targets.forEach((n) => io!.observe(n))
  })
  onBeforeUnmount(() => io?.disconnect())
}

/** Whether this browser exposes WebGPU (resolved after mount; `null` while unknown). */
export function useWebGpu() {
  const supported = ref<boolean | null>(null)
  onMounted(async () => {
    const gpu = (navigator as any).gpu
    if (!gpu) {
      supported.value = false
      return
    }
    try {
      supported.value = !!(await gpu.requestAdapter())
    } catch {
      supported.value = false
    }
  })
  return supported
}

let manifest: Promise<string[]> | undefined

/** Ids of the demos whose live web bundle is deployed under `/demos/<id>/`. */
export function liveDemos(): Promise<string[]> {
  manifest ??= fetch(withBase('/demos/manifest.json'))
    .then((r) => (r.ok ? r.json() : []))
    .then((v) => (Array.isArray(v) ? v : []))
    .catch(() => [])
  return manifest
}
