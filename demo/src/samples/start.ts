// Starts one sample application in this document: its clock, its world, its router, its messages.
// The bar around it is another document (frame.ts); both speak over bridge.ts.
import { computed, defineAsyncComponent, nextTick, ref, watch, watchEffect, type Component } from 'vue'
import type { Router } from 'vue-router'
import { loadAnew } from '../../../ui/outdated'
import { createClock, installClock } from '../fake/clock'
import { keepPlaceOnReload } from '../landing'
import { looks } from '../looks'
import { brandLooks, dark, density, known, missed, motion, preset, ready, store, stored, theme, wanted } from '../presets'
import { clean, differing, dressed, sampleHistory, showings, type Place, type Settings } from './address'
import { createSampleApp } from './app'
import { hear, say, type Asked, type Told } from './bridge'
import { momentOf, provideSample, type SampleContext, type SampleEntry, type Showing } from './sample'
import { followTitle } from './title'
import { forgetAll, noteWrites } from './written'

// The story runs on the collection's Tour block as soon as there is one (StoryRunner.vue).
const [loadTour] = Object.values(import.meta.glob<{ default: Component }>('../../../ui/blocks/Tour/Tour.vue'))
const tour = loadTour === undefined ? undefined : defineAsyncComponent(loadTour)

/** What a running document cannot be turned into: every view has to start in this state. */
const needsStart = (show: Showing): boolean => show === 'loading' || show === 'empty' || show === 'error'

export async function start(entry: SampleEntry, place: Place): Promise<void> {
  const base = import.meta.env.BASE_URL
  const home = `${base}app/${entry.id}/`
  const framed = window.parent !== window
  const still = place.settings.still === '1'

  noteWrites(entry.id)
  const clock = createClock(() => momentOf(entry.now))
  installClock(clock)
  if (still) clock.hold()
  // Nobody watches: nothing may happen meanwhile.
  document.addEventListener('visibilitychange', () => (document.hidden ? clock.pause() : clock.resume()))

  // The story is told where there is something to press: of nothing, or of what cannot be read, it has nothing to tell.
  const show = ref<Showing>(place.settings.story === '1' ? 'normal' : showings.find((state) => state === place.settings.show) ?? 'normal')
  const settings = (): Settings => ({
    ...differing(entry, { look: preset.value, theme: theme.value, density: density.value }, stored('theme')),
    ...(show.value === 'normal' ? {} : { show: show.value }),
    ...(still ? { still: '1' } : {}),
    bare: '1',
  })
  /** A link that is copied or opened in a new tab brings the bar along when there is one. */
  const share = (): Settings => {
    const { show: _show, bare, ...rest } = settings()
    return framed ? rest : { ...rest, bare: bare! }
  }

  let leaving = false
  // First of all listeners: whoever starts over has decided about unsaved input.
  window.addEventListener('beforeunload', (event) => { if (leaving) event.stopImmediatePropagation() })
  keepPlaceOnReload()
  let tell = (): void => undefined
  /** The application from its first moment, in a new document: nothing of the old one can be left over. `decided`: they have been asked about what they have typed; else the browser asks, as on every way out. */
  function restart(path: string, change: Settings, forget: boolean, decided = forget): void {
    leaving = decided
    // Whoever stays then keeps all of it.
    if (forget && !decided) window.addEventListener('pagehide', forgetAll)
    else if (forget) forgetAll()
    const { show: _show, ...rest } = settings()
    location.replace(dressed(`${home}${path.replace(/^\//, '')}`, { ...rest, ...change }))
    // Somebody stayed: the bar hears that nothing has changed.
    setTimeout(() => { window.removeEventListener('pagehide', forgetAll); tell() }, 1000)
  }

  const all = [...brandLooks, ...looks]
  const context = {
    entry, theme, dark, density, show, clock,
    looks: all,
    look: computed(() => all.find((look) => look.preset === preset.value) ?? looks[0]!),
    wear: (name: string) => { preset.value = name },
    missed,
    shortcutsOpen: ref(false),
    showAround: () => restart('/', { story: '1' }, true),
    startOver: () => restart('/', {}, true),
  } as unknown as SampleContext
  // Before the sample is loaded: its modules may ask for the clock as they are read.
  provideSample(context)
  const { default: sample } = await entry.load()

  const { app, router, i18n, story } = createSampleApp({
    sample, context, tour, history: sampleHistory(home, settings, share), locale: stored('locale') === 'de' ? 'de' : 'en',
  })
  loadAnew(router, (to) => restart(to.fullPath, {}, false))
  watchEffect(() => {
    document.documentElement.lang = i18n.global.locale.value
    store('locale', i18n.global.locale.value)
  })
  // Look, theme and density stand in the address of the application, how much moves is the person's own everywhere.
  watch(motion, (value) => store('motion', value))

  stayInside(router, home, base)

  function setShow(state: Showing): void {
    if (needsStart(state) || needsStart(show.value)) return restart(clean(router.currentRoute.value.fullPath), state === 'normal' ? {} : { show: state }, false)
    show.value = state
    keepAddress(router)
  }

  await Promise.all([ready, router.isReady()])
  const title = followTitle(router, sample, i18n.global.t)
  app.mount('#app')
  await nextTick()
  if (show.value === 'offline') setTimeout(() => { if (show.value === 'offline') context.engine?.show('offline') }, 1200) // the views load first, then the line is cut

  // The reserved keys follow the state, so a reload of this document shows the same.
  watchEffect(() => { void settings(); void keepAddress(router) }, { flush: 'post' })
  if (place.settings.story === '1') void story?.start()
  if (!framed) return
  const tokens = document.createElement('style')
  hear<Asked>('asked', () => window.parent, (asked) => {
    if (known(asked.look)) preset.value = asked.look
    if (asked.theme) theme.value = asked.theme
    if (asked.density) density.value = asked.density
    // First the view, then the state: a state that needs a fresh document starts it where the application stands.
    const there = asked.path === undefined ? undefined : router.replace(asked.path)
    const { show: state } = asked
    if (state) void Promise.resolve(there).finally(() => setShow(state))
    if (asked.story === 'start') restart('/', { story: '1' }, true, false)
    if (asked.story === 'stop') story?.stop()
    if (asked.startOver) context.startOver()
    if (asked.tokens !== undefined) {
      tokens.textContent = asked.tokens
      document.head.append(tokens)
    }
  })
  // The look that was asked for, at once: where its files do not come, the one that is worn stands there again, and the bar with it.
  const told = computed((): Told => ({
    kind: 'told', path: router.currentRoute.value.fullPath, title: title.value, look: wanted.value, missed: missed.value, theme: theme.value, density: density.value,
    show: show.value, story: story === undefined ? 'none' : story.running.value ? 'running' : 'ready',
  }))
  tell = () => say(window.parent, told.value)
  watchEffect(tell)
}

function keepAddress(router: Router): void {
  const { fullPath } = router.currentRoute.value
  const { history } = router.options
  if (fullPath === history.location) history.replace(fullPath, window.history.state as never)
}

/** A plain link of a page recipe ("/auth/forgot") names a page of the project it is copied into: here it is a view of the application, never a page of the site. */
function stayInside(router: Router, home: string, base: string): void {
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
    if (link === null || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (link.origin !== location.origin || link.target === '_blank' || link.hasAttribute('download') || link.pathname.startsWith(home)) return
    event.preventDefault()
    void router.push(`/${link.pathname.slice(base.length)}${link.search}${link.hash}`)
  })
}
