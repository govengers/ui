// The document at /ui/Button?bare=1: a demo without the site around it, whole or one example of it.
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter, createWebHistory } from 'vue-router'
import { messages } from '../../../../ui/messages'
import { installFeedbackBuffer } from '../../../../ui/blocks/FeedbackCapture/feedback'
import { plugin as live } from '../../fake/live'
import { preset, ready } from '../../presets'
import { stateOf } from './stage-frame'
import StageDocument from './StageDocument.vue'
import WholeDemo from './WholeDemo.vue'

export async function start(): Promise<void> {
  installFeedbackBuffer()
  const base = import.meta.env.BASE_URL
  const piece = location.pathname.slice(base.length).replace(/\/$/, '')
  const one = new URLSearchParams(location.search).has('example')
  // Links of an example lead nowhere: its address is that of the example, not of an application.
  const router = createRouter({ history: one ? createMemoryHistory() : createWebHistory(base), routes: [{ path: '/:rest(.*)*', component: { render: () => null } }] })
  if (one) void router.replace(`/${piece}`)
  const locale = localStorage.getItem('demo.locale') === 'de' && !one ? 'de' : 'en'
  document.documentElement.lang = locale
  document.title = `${piece.split('/').at(-1)} - govengers/ui`
  const i18n = createI18n({ legacy: false, locale, fallbackLocale: 'en', messages })
  await ready
  const app = one ? createApp(StageDocument, { start: stateOf(piece, location.search, preset.value) }) : createApp(WholeDemo, { piece })
  app.use(router).use(i18n).use(live).mount('#app')
}
