// The site of the collection: every piece on a page of its own.
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { createRouter, createWebHistory } from 'vue-router'
import { messages } from '../../ui/messages'
import { installFeedbackBuffer } from '../../ui/blocks/FeedbackCapture/feedback'
import App from './App.vue'
import DemoPage from './DemoPage.vue'
import { plugin as live } from './fake/live'
import Home from './Home.vue'
import Looks from './Looks.vue'
import { ready } from './presets'

export async function start(): Promise<void> {
  // First, so FeedbackCapture's report holds the console lines and failed requests of every demo.
  installFeedbackBuffer()
  const base = import.meta.env.BASE_URL
  const router = createRouter({
    history: createWebHistory(base),
    routes: [
      { path: '/', component: Home },
      { path: '/looks', component: Looks },
      // A sample application is a document of its own (main.ts).
      { path: '/app/:rest(.+)', component: Home, beforeEnter: (to) => { location.assign(`${base}${to.fullPath.slice(1)}`); return false } },
      { path: '/:group(.+)/:name', component: DemoPage, props: true },
    ],
  })
  const locale = localStorage.getItem('demo.locale') === 'de' ? 'de' : 'en'
  document.documentElement.lang = locale
  const i18n = createI18n({ legacy: false, locale, fallbackLocale: 'en', messages })
  const app = createApp(App).use(router).use(i18n).use(live)
  await ready
  app.mount('#app')
}
