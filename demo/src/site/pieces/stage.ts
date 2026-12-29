// The document at /ui/Button?bare=1: a demo without the site around it, whole or one example of it.
import { createApp, h } from 'vue'
import { createI18n } from 'vue-i18n'
import { createWebHistory } from 'vue-router'
import { messages } from '../../../../ui/messages'
import { installFeedbackBuffer } from '../../../../ui/blocks/FeedbackCapture/feedback'
import { plugin as live } from '../../fake/live'
import { preset, ready, stored } from '../../presets'
import { demoRouter, stayAt } from './own-router'
import { stateOf } from './stage-frame'
import StageDocument from './StageDocument.vue'
import WholeDemo from './WholeDemo.vue'

export async function start(): Promise<void> {
  installFeedbackBuffer()
  const base = import.meta.env.BASE_URL
  const piece = location.pathname.slice(base.length).replace(/\/$/, '')
  const one = new URLSearchParams(location.search).has('example')
  // The address of an example is that of the example; a whole demo may show what it does to its own.
  const router = one ? demoRouter() : demoRouter(createWebHistory(base))
  if (one) void router.replace(`/${piece}`)
  const locale = stored('locale') === 'de' && !one ? 'de' : 'en'
  document.documentElement.lang = locale
  document.title = `${piece.split('/').at(-1)} - govengers/ui`
  const i18n = createI18n({ legacy: false, locale, fallbackLocale: 'en', messages })
  await ready
  const led = one ? undefined : stayAt(router, `/${piece}`)
  const app = one ? createApp(StageDocument, { start: stateOf(piece, location.search, preset.value) }) : createApp(() => h(WholeDemo, { piece, led: led?.value }))
  app.use(router).use(i18n).use(live).mount('#app')
}
