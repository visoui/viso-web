import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import './styles/vars.css'
import './styles/custom.css'

import HomeHero from './components/HomeHero.vue'
import HomeFeatures from './components/HomeFeatures.vue'
import HomeCode from './components/HomeCode.vue'
import HomePlatforms from './components/HomePlatforms.vue'
import HomeShowcase from './components/HomeShowcase.vue'
import HomeEcosystem from './components/HomeEcosystem.vue'
import HomeCta from './components/HomeCta.vue'
import DemoGallery from './components/DemoGallery.vue'
import VisoDemo from './components/VisoDemo.vue'
import BlogList from './components/BlogList.vue'
import LinkCards from './components/LinkCards.vue'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('HomeHero', HomeHero)
    app.component('HomeFeatures', HomeFeatures)
    app.component('HomeCode', HomeCode)
    app.component('HomePlatforms', HomePlatforms)
    app.component('HomeShowcase', HomeShowcase)
    app.component('HomeEcosystem', HomeEcosystem)
    app.component('HomeCta', HomeCta)
    app.component('DemoGallery', DemoGallery)
    app.component('VisoDemo', VisoDemo)
    app.component('BlogList', BlogList)
    app.component('LinkCards', LinkCards)
  },
} satisfies Theme
