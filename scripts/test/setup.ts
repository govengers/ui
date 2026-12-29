// bun test preload (bunfig.toml, D69): a jsdom document as the global DOM and a loader that
// compiles .vue files, so a test can mount a piece and drive it like a user (scripts/test/mount.ts).
// Styles are not compiled: layout, scrolling and CSS states stay with the browser probes.
import { plugin } from 'bun'
import { afterEach, jest } from 'bun:test'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { compileScript, parse } from 'vue/compiler-sfc'
import { pristine } from './pristine'
import { TestResizeObserver } from './resize'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true })
const view = dom.window as unknown as Record<string, unknown>
const globals = globalThis as Record<string, unknown>
// The DOM names the pieces and tests use; bun's own Event classes cannot be dispatched on jsdom nodes.
for (const name of [
  'window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame',
  'Node', 'Document', 'Element', 'HTMLElement', 'SVGElement', 'MathMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLDialogElement', 'Text', 'Comment', 'DocumentFragment', 'ShadowRoot', 'MutationObserver', 'Storage', 'DOMException',
  'HTMLAnchorElement', 'HTMLButtonElement', 'HTMLFormElement', 'HTMLSelectElement',
  'Range', 'NodeFilter',
  'Event', 'CustomEvent', 'UIEvent', 'KeyboardEvent', 'MouseEvent', 'WheelEvent', 'PointerEvent', 'FocusEvent', 'InputEvent', 'ClipboardEvent',
]) {
  if (view[name] !== undefined) globals[name] = view[name]
}
// Vue leaves out a listener that was attached in the millisecond of the event, or later: a click must not reach what it
// has only just made appear. A test clicks right after the render, often within that millisecond, and then its press got
// lost now and then on a loaded machine. No update can run between two listeners of an event a script dispatches, so
// here an event counts as one millisecond younger than Vue noted.
{
  const noted = new WeakMap<object, number>()
  Object.defineProperty(dom.window.Event.prototype, '_vts', {
    configurable: true,
    get(this: Event) { const at = noted.get(this); return at === undefined ? undefined : at + 1 },
    set(this: Event, at: number) { noted.set(this, at) },
  })
}
// How a failed `expect(element)` names what it got. Without this the runner prints the element with
// everything Vue and jsdom hang on it: one failure ran for minutes and took more than 100 GB.
Object.defineProperty(dom.window.Node.prototype, Symbol.for('nodejs.util.inspect.custom'), {
  configurable: true,
  value(this: Node): string {
    if (!(this instanceof dom.window.Element)) return `${this.nodeName} "${(this.textContent ?? '').trim().slice(0, 60)}"`
    const marks = [...this.attributes].slice(0, 6).map((a) => ` ${a.name}="${a.value.slice(0, 40)}"`).join('')
    return `<${this.localName}${marks}> "${(this.textContent ?? '').trim().slice(0, 60)}"`
  },
})
// What jsdom lacks and the pieces call: CSS.escape, the popover API, element scrolling, hit testing, the boxes of a Range,
// media queries (matchMedia answers "no match" to every query).
globals['CSS'] = { escape: (value: string) => value.replace(/["\\]/g, '\\$&'), supports: () => false }
const proto = dom.window.HTMLElement.prototype as unknown as Record<string, unknown>
for (const name of ['showPopover', 'hidePopover', 'togglePopover', 'scrollIntoView']) proto[name] ??= () => undefined
const elementProto = dom.window.Element.prototype as unknown as Record<string, unknown>
elementProto['scrollTo'] ??= () => undefined
const rangeProto = dom.window.Range.prototype as unknown as Record<string, unknown>
rangeProto['getClientRects'] ??= () => []
view['matchMedia'] ??= (media: string) => ({ media, matches: false, onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined })
globals['matchMedia'] = view['matchMedia']
dom.window.document.execCommand = () => false
dom.window.document.elementFromPoint = () => null
// No modal dialog either: showModal() and close() work by the attribute and close fires at once (no
// top layer, no inert page, no focus given back). No ResizeObserver: the stand-in of resize.ts.
const dialogProto = dom.window.HTMLDialogElement.prototype as unknown as Record<string, unknown>
dialogProto['showModal'] ??= function (this: HTMLDialogElement) { this.setAttribute('open', '') }
dialogProto['close'] ??= function (this: HTMLDialogElement) {
  if (!this.hasAttribute('open')) return
  this.removeAttribute('open')
  // A browser leaves the focus in nothing that is not shown: a letter pressed next would be typed into the closed dialog.
  const held = dom.window.document.activeElement as HTMLElement | null
  if (this.contains(held as unknown as Node)) held!.blur()
  this.dispatchEvent(new dom.window.Event('close'))
}
globals['ResizeObserver'] = TestResizeObserver
// Animation frames are one timeout each, on whatever clock the test runs. jsdom runs its frames on
// one Node interval that it starts on demand and keeps while work is pending: started under a
// test's fake timers, it dies with them, and no frame runs again for the rest of the run.
const frames = new Map<unknown, () => void>()
view['requestAnimationFrame'] = globals['requestAnimationFrame'] = (callback: FrameRequestCallback) => {
  const run = (): void => { frames.delete(handle); callback(performance.now()) }
  const handle = setTimeout(run, 16)
  frames.set(handle, run)
  return handle
}
view['cancelAnimationFrame'] = globals['cancelAnimationFrame'] = (handle: ReturnType<typeof setTimeout>) => { frames.delete(handle); clearTimeout(handle) }
/**
 * What was asked for the next frame has its turn now, in the test that asked, not in the next one, and so has what
 * follows from it. Not dropped: a module may wait for it before it asks again. One that asks with every frame goes on.
 */
function lastFrames(): unknown[] {
  const failures: unknown[] = []
  for (let round = 0; round < 5 && frames.size > 0; round++) {
    for (const [handle, run] of [...frames]) {
      // Called off by the one before it.
      if (!frames.has(handle)) continue
      clearTimeout(handle as number)
      try { run() } catch (failure) { failures.push(failure) }
    }
  }
  return failures
}

// Every test ends in the same state, whatever it or its file left behind (runs after the file's own
// afterEach): timers are real, nothing holds focus, views it did not unmount are unmounted (their
// timers and document listeners end with them), and the body, the storage and the toast queue
// (module-wide) are empty. Timers and focus first: removing a focused node makes jsdom start its
// focus fixup on whatever clock runs, and a fake one would leave it dead. Imported here, not at
// the top: a static import would load Vue before the globals above exist.
afterEach(async () => {
  jest.useRealTimers()
  const active = dom.window.document.activeElement
  if (active instanceof dom.window.HTMLElement && active !== dom.window.document.body) active.blur()
  const [{ unmountAll }, { toasts }, { disown }, { forget }] = await Promise.all([import('./mount'), import('../../ui/Toast/toast'), import('../../ui/changed'), import('../../ui/Tooltip/tooltip')])
  const failed = [...unmountAll(), ...lastFrames()]
  dom.window.document.body.replaceChildren()
  TestResizeObserver.tidy()
  // A press the test never let go of: ui/Field/validity.ts waits for its end, and is one for the whole run.
  dom.window.dispatchEvent(new dom.window.Event('blur'))
  toasts.splice(0)
  // A call counts as the person's act for half a second after its answer (ui/changed.ts).
  disown()
  // The last key was Escape or Enter: the focus after it counts as given back, and shows no tooltip and no card (tooltip.ts).
  forget()
  dom.window.localStorage.clear()
  dom.window.sessionStorage.clear()
  // Last: the test whose view failed on its way out fails, the next one starts clean all the same.
  if (failed.length > 0) throw failed[0]
})

// The site's list of pieces, which Vite makes from the cards (demo/plugins/catalog.ts).
plugin({
  name: 'catalog',
  setup(build) {
    build.module('virtual:catalog', async () => {
      const { catalogSource } = await import('../../demo/plugins/catalog')
      return { contents: catalogSource(join(import.meta.dir, '..', '..')), loader: 'js' }
    })
  },
})

let next = 0
plugin({
  name: 'vue-sfc',
  setup(build) {
    // `import('./Page.vue?fresh')` is a copy of its own, for a piece that keeps something for the whole document.
    build.onLoad({ filter: /\.vue(\?\w+)?$/ }, async ({ path: asked }) => {
      const path = asked.replace(/\?\w+$/, '')
      const { descriptor, errors } = parse(await Bun.file(path).text(), { filename: path })
      if (errors.length > 0) throw errors[0]
      const script = compileScript(descriptor, { id: `t${next++}`, inlineTemplate: true })
      // For Bun up to 1.4 the two are one; later ones fix DEV to true, and no test could see what a finished build does.
      return { contents: script.content.replaceAll('import.meta.env', 'process.env'), loader: descriptor.scriptSetup?.lang === 'ts' || descriptor.script?.lang === 'ts' ? 'ts' : 'js' }
    })
  },
})

// The same for `toEqual` on something that holds an element: that prints every property of the node, hidden ones too.
// What Vue and jsdom hang on a node is kept beside it instead, where the printer does not look. The names of Vue's
// listeners and of jsdom's caches are symbols nobody exports, so they are read from a node that has them.
{
  const kept = new WeakMap<object, Map<PropertyKey, unknown>>()
  const keep = (node: object, key: PropertyKey, value: unknown): void => { (kept.get(node) ?? kept.set(node, new Map()).get(node)!).set(key, value) }
  const define = Object.defineProperty
  const beside = (key: PropertyKey): void => {
    define(dom.window.Node.prototype, key, { configurable: true, get(this: Node) { return kept.get(this)?.get(key) }, set(this: Node, value: unknown) { keep(this, key, value) } })
  }
  const named: PropertyKey[] = ['__vnode', '__vueParentComponent', '_vnode', '__vue_app__']
  named.forEach(beside)
  Object.defineProperty = function <T>(target: T, key: PropertyKey, property: PropertyDescriptor & ThisType<unknown>): T {
    if (!named.includes(key) || !(target instanceof dom.window.Node)) return define(target, key, property)
    keep(target, key, property.value)
    return target
  }
  const { h, render } = await import('vue')
  const host = document.createElement('div')
  render(h('button', { onClick: () => undefined }), host)
  const button = host.firstElementChild as HTMLElement
  void [button.style, button.dataset]
  Object.getOwnPropertySymbols(button).filter((key) => Object.getOwnPropertyDescriptor(button, key)!.enumerable).forEach(beside)
}

// Between two files: the runner reads a file when the one before it is through.
const putBack = pristine(dom.window as unknown as Window & typeof globalThis)
plugin({
  name: 'file by file',
  setup(build) {
    build.onLoad({ filter: /\.test\.ts$/ }, async ({ path }) => {
      putBack()
      return { contents: await Bun.file(path).text(), loader: 'ts' }
    })
  },
})
