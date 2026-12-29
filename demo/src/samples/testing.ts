// Opens a sample application in a test, as start.ts does on the page: its clock, its world without
// latency, its router on a memory history. The harness of scripts/test/ unmounts it after the test.
import { computed, effectScope, ref } from 'vue'
import { createMemoryHistory, type Router } from 'vue-router'
import { onUnmountAll, settle } from '../../../scripts/test/mount'
import { unread } from '../../../ui/steady'
import { createClock, installClock } from '../fake/clock'
import type { FakeEngine } from '../fake/engine'
import { looks } from '../looks'
import { sampleOf } from '.'
import { createSampleApp } from './app'
import { momentOf, provideSample, type Sample, type SampleContext, type Showing } from './sample'
import type { StoryRun } from './story'
import { followTitle } from './title'

let ahead = 0
const now = performance.now.bind(performance)
performance.now = () => now() + ahead
/** What stands there has been read: a press right after a change does nothing (ui/steady.ts). */
export const havingRead = (): void => { ahead += unread }

export interface OpenSample<Tables, Shown> {
  root: HTMLElement
  sample: Sample
  router: Router
  engine: FakeEngine<Tables, Shown>
  context: SampleContext<Tables, Shown>
  story: StoryRun | undefined
  /** Goes to an address inside the application and waits for its data. */
  go(path: string): Promise<void>
}

export async function openSample<Tables = any, Shown = any>(id: string, path = '/', { look, show = 'normal', locale = 'en' }: { look?: string; show?: Showing; locale?: 'en' | 'de' } = {}): Promise<OpenSample<Tables, Shown>> {
  const entry = sampleOf(id)
  if (entry === undefined) throw new Error(`no sample ${id}`)
  const clock = createClock(() => momentOf(entry.now))
  const restore = installClock(clock)
  const worn = ref(look ?? entry.look)
  const theme = ref('light')
  const context = {
    entry, clock, theme, dark: computed(() => theme.value === 'dark'), density: ref(entry.density ?? 'comfortable'), show: ref(show),
    looks, look: computed(() => looks.find(({ preset }) => preset === worn.value)!), wear: (name: string) => { worn.value = name }, missed: ref(), shortcutsOpen: ref(false), showAround: () => undefined, startOver: () => undefined,
  } as unknown as SampleContext<Tables, Shown>
  provideSample(context)
  const { default: sample } = await entry.load().catch((failure: unknown) => {
    // Or the next test runs on the clock of a sample that was never there.
    provideSample(undefined)
    restore()
    throw failure
  })
  const history = createMemoryHistory()
  history.replace(path)
  window.scrollTo = () => undefined // jsdom has none and says so on every page change
  const { app, router, i18n, story } = createSampleApp({ sample, context, history, locale, latency: 0 })
  const root = document.createElement('div')
  document.body.append(root)
  const title = effectScope()
  onUnmountAll(() => {
    title.stop()
    app.unmount()
    context.pair?.value.end()
    root.remove()
    clock.reset()
    provideSample(undefined)
    restore()
  })
  await router.isReady()
  title.run(() => followTitle(router, sample, i18n.global.t))
  app.mount(root)
  await settle(8)
  // As on the page (start.ts): the views load first, then the line is cut.
  if (show === 'offline') {
    context.engine?.show('offline')
    await settle(2)
  }
  return {
    root, sample, router, context, engine: context.engine, story,
    async go(to) {
      await router.push(to)
      await settle(8)
    },
  }
}
