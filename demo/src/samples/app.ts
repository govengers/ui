// The Vue application of a sample, on whatever history and clock it is given: start.ts puts it on
// the page, testing.ts into a test.
import { createApp, shallowRef, watch, type App, type Component, type Ref } from 'vue'
import { createI18n, type I18n } from 'vue-i18n'
import { createRouter, type Router, type RouterHistory } from 'vue-router'
import { messages as pieces } from '../../../ui/messages'
import { createLivePair } from '../api/runtime'
import { livePlugin } from '../api/vue'
import { createFakeEngine } from '../fake/engine'
import { messages as shared } from './messages'
import { locales, type Sample, type SampleContext, type Showing } from './sample'
import SampleRoot from './SampleRoot.vue'
import { createStory, type StoryRun } from './story'

export interface SampleApp {
  app: App
  router: Router
  i18n: I18n<{}, {}, {}, string, false>
  story: StoryRun | undefined
}

export interface SampleAppOptions {
  sample: Sample
  /** What useSample() answers; the engine and the connection of the sample's world are added to it. */
  context: SampleContext
  history: RouterHistory
  locale?: 'en' | 'de' | undefined
  /** How long a request takes; the engine's own default without it. */
  latency?: number | undefined
  /** The collection's Tour block, once there is one. */
  tour?: Component | undefined
}

/**
 * The way back leads to the place somebody left. The rows of a list come after the page: until it is as long
 * as it was it cannot be scrolled there, so this waits for them, a second at the most, and gives up when
 * somebody scrolls or goes on.
 */
function whenItIsThere<Place extends { top: number }>(place: Place, here: () => boolean): Promise<Place | false> {
  const from = window.scrollY
  const until = performance.now() + 1000
  return new Promise((resolve) => {
    const look = (): void => {
      if (!here() || window.scrollY !== from) resolve(false)
      else if (document.documentElement.scrollHeight >= place.top + window.innerHeight || performance.now() >= until) resolve(place)
      else setTimeout(look, 16)
    }
    look()
  })
}

export function createSampleApp({ sample, context, history, locale = 'en', latency, tour }: SampleAppOptions): SampleApp {
  const i18n = createI18n({
    legacy: false, locale: locales[locale] as string, fallbackLocale: 'en',
    messages: { en: { ...pieces.en, ...shared.en, ...sample.messages.en }, de: { ...pieces.de, ...shared.de, ...sample.messages.de } },
  }) as unknown as SampleApp['i18n']
  const router = createRouter({
    history,
    routes: [...sample.routes, { path: '/:rest(.*)*', component: () => import('./SampleMissing.vue') }],
    scrollBehavior: (to, from, saved) => (saved ? whenItIsThere(saved, () => router.currentRoute.value === to) : to.path === from.path ? false : { top: 0 }),
  })
  const app = createApp(SampleRoot, { sample, tour }).use(i18n)
  if (sample.world !== undefined) runWorld(sample, context, app, latency)
  const story = sample.story === undefined ? undefined : createStory(sample.story, { router, clock: context.clock, tour: tour !== undefined })
  app.provide('story', story)
  // Last: the first view is resolved with it, and its guards may ask for the engine.
  app.use(router)
  return { app, router, i18n, story }
}

/** The engine of the sample's world, and a connection to it that a new sign-in replaces. */
function runWorld(sample: Sample, context: SampleContext, app: App, latency: number | undefined): void {
  const show: Readonly<Ref<Showing>> = context.show
  const engine = createFakeEngine(sample.world!, { clock: context.clock, ...(latency === undefined ? {} : { latency }) })
  if (show.value !== 'normal' && show.value !== 'offline') engine.show(show.value)
  // Whoever asks for another state sets it there, and the answers follow.
  watch(show, (state) => engine.show(state), { flush: 'sync' })
  const connect = () => {
    // What is kept of a forced state never shows in the normal one. A state that is chosen later (slow, refused)
    // changes how this connection answers, not whose it is: with another identity it would end.
    const began = show.value
    return createLivePair({
      identity: () => [context.entry.id, engine.context.user, ...(began === 'normal' ? [] : [began])].join(':'),
      client: { baseURL: '/api/v1', fetch: engine.fetch },
      // Nothing answers while the loading state is on show: nobody may lose patience meanwhile.
      connection: { url: 'ws://fake/api/v1/socket', WebSocket: engine.WebSocket, ...(began === 'loading' ? { requestTimeout: 86_400_000 } : {}) },
    })
  }
  const pair = shallowRef(connect())
  Object.assign(context, {
    engine, pair,
    signIn(user: string) {
      engine.signIn(user)
      const before = pair.value
      pair.value = connect()
      before.end()
    },
  })
  app.use(livePlugin(pair))
}
