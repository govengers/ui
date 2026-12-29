// Mounts a piece in the jsdom of setup.ts with what the demo gives it: vue-i18n with the ui.*
// messages, a memory router that renders nothing (for links) and a livewire pair on a fresh fake
// engine without latency (D69): the starter world, or an engine of another world given in `engine`.
import { jest } from 'bun:test'
import { createApp, h, nextTick, shallowRef, type Component, type ShallowRef } from 'vue'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { createLivePair, type LivePair } from '../../demo/src/api/runtime'
import { livePlugin } from '../../demo/src/api/vue'
import { createFakeEngine, type FakeEngine } from '../../demo/src/fake/engine'
import type { Shown, Tables } from '../../demo/src/fake/data'
import { starter } from '../../demo/src/fake/starter'
import { messages } from '../../ui/messages'

export type StarterEngine = FakeEngine<Tables, Shown>

export interface Mounted {
  root: HTMLElement
  engine: StarterEngine
  /** The provided pair; put a new one in to switch identity. */
  pair: ShallowRef<LivePair>
  pairFor(identity: string): LivePair
  /** To change the address under the piece. */
  router: Router
  unmount(): void
}

/** The unmount of every view still mounted; setup.ts unmounts what a test left after it. */
const live = new Set<() => void>()

/** The last one first: each puts back the Date (a sample's clock) that it found, not the one before it. One that fails stops none of the others; what it threw is given back. */
export function unmountAll(): unknown[] {
  return [...live].reverse().flatMap((unmount) => {
    try { unmount(); return [] } catch (failure) { return [failure] }
  })
}

/** For a view mounted another way (demo/src/samples/testing.ts): it ends after the test like the others. */
export function onUnmountAll(end: () => void): void {
  const once = (): void => {
    if (live.delete(once)) end()
  }
  live.add(once)
}

/** Mounts `component` with `props` (a function re-renders with its current answer). */
export function mount(component: Component, props: () => Record<string, unknown> = () => ({}), slots: Record<string, (scope: never) => unknown> = {}, engine: StarterEngine = createFakeEngine(starter, { latency: 0 })): Mounted {
  const pairFor = (identity: string): LivePair => createLivePair({
    identity: () => identity,
    client: { baseURL: '/api/v1', fetch: engine.fetch },
    // A dropped socket (engine.store.dropSockets) reconnects at once, so tests never wait on backoff.
    connection: { url: 'ws://fake/api/v1/socket', WebSocket: engine.WebSocket, reconnectDelay: 0 },
  })
  const pair = shallowRef(pairFor('test:ada'))
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => h(component, props(), slots) })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] })
  let mounted = false
  // Vue unmounts no application that never came: what was set up before one of them threw (a listener on the document) is ended here.
  const begun: { bum?: (() => void)[] | null; scope: { stop(): void } }[] = []
  app.mixin({ created(this: { $: (typeof begun)[number] }) { if (!mounted) begun.push(this.$) } })
  // Once only: the test, its file's afterEach and the harness may each ask. Known before the piece is drawn: one that throws on its way leaves nothing behind either.
  const unmount = (): void => {
    if (!live.delete(unmount)) return
    try {
      if (mounted) app.unmount()
      else for (const { bum, scope } of begun.reverse()) { bum?.forEach((end) => end()); scope.stop() }
    } finally {
      pair.value.end()
      root.remove()
    }
  }
  live.add(unmount)
  app.use(createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en', messages })).use(router).use(livePlugin(pair)).mount(root)
  mounted = true
  begun.length = 0
  // Vue drops an event of the millisecond in which its listener came, meant for one that is on its way
  // through the page: a test that presses right after mounting would press nothing, now and then.
  Bun.sleepSync(1)
  return { root, engine, pair, pairFor, router, unmount }
}

/** Lets the fake engine answer (its timers run at 0 ms) and Vue render. */
export async function settle(rounds = 4): Promise<void> {
  for (let round = 0; round < rounds; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

export function key(target: Element, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

/**
 * A press on something else while a field has the focus: the pointer goes down and takes the focus, `during` looks at the page
 * while it is down, then it comes up and clicks. What moves in between has the click land elsewhere.
 */
export async function pressAway(target: Element, during: () => void): Promise<void> {
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }))
  ;(document.activeElement as HTMLElement | null)?.blur()
  await settle()
  during()
  target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }))
  target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await settle()
}

/**
 * Lets time pass in small steps: after a stall of a loaded machine everything that came due meanwhile, and
 * what follows from it, has its turn before the test looks. One long timer would look first.
 */
export async function wait(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 20) await new Promise((resolve) => setTimeout(resolve, Math.min(20, left)))
}

/** The same on a clock that a test moves by hand (`jest.useFakeTimers()`): what a timer sets off has its turn before the next one is due. */
export async function pass(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 16) {
    jest.advanceTimersByTime(Math.min(16, left))
    await nextTick()
  }
}

/** Waits until it is so, five seconds at most, and fails when it never is: for what comes in its own time, soon here and late on a small runner. */
export async function until(so: () => boolean, most = 5000): Promise<void> {
  for (let left = most; !so(); left -= 20) {
    if (left <= 0) throw new Error(`it was never so within ${most} ms: ${String(so)}`)
    await wait(20)
  }
}

/** A button whose server answers when the test says so: busy from the press on, then it went through, or was refused in these words. */
export function answers(button: HTMLElement): (refusal?: string) => void {
  button.addEventListener('click', () => button.setAttribute('aria-busy', 'true'))
  return (refusal = '') => {
    button.removeAttribute('aria-busy')
    button.parentElement!.querySelector(':scope > [role="alert"]')?.remove()
    if (refusal) button.parentElement!.insertAdjacentHTML('beforeend', `<p role="alert">${refusal}</p>`)
  }
}
