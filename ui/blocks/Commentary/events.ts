// What happens on the page while somebody speaks: where the pointer rests, what is pressed, typed into,
// opened and scrolled, also in an application that the page shows in a frame. It listens and changes
// nothing, with one exception: a click with Alt points at a thing and does not press it. What belongs to
// the commentary itself is left out.
import { controlOf, describe, editorOf } from './target'
import type { Happened, Recording, Target } from './types'

export interface LogOptions {
  /** Ms since the commentary began. */
  now: () => number
  /** What belongs to the commentary: neither pointed at nor pressed. */
  own?: string
  /** Something was pressed, pointed at or opened: the moment for a picture. */
  moment?: (why: 'press' | 'point' | 'page' | 'rest', at: number, spot?: { x: number; y: number }) => void
  /** Alt is held: this is what a click would point at. `done`: it was pointed at, or marked. */
  aim?: ((box: DOMRect | null, done?: boolean) => void) | undefined
}

export interface Log {
  events: Happened[]
  targets: Target[]
  pointer: Recording['pointer']
  /** Where the pointer is, and on what. */
  mark(): void
  add(event: Happened): void
  /** What came since the last time, for keeping it. */
  fresh(): { events: Happened[]; targets: Target[]; pointer: Recording['pointer'] }
  /** Ends what is still going on, a rest or a scroll. */
  settle(): void
  stop(): void
}

const rest = 150
const sampled = 50
/** Keys that write nothing. Each other key only with Ctrl or Cmd. */
const named = /^(Escape|Enter|Tab|Arrow\w+|Page\w+|Home|End|Delete|Backspace|F\d+)$/
/** What starts, ends and marks (Commentary.vue) is no part of what was done. */
const ownKeys = /^(Ctrl|Cmd)\+Shift\+[KM]$/
const looks = ['data-theme', 'data-density', 'data-motion', 'data-look', 'class', 'lang', 'dir']

type Frame = { x: number; y: number; scale: number; inside: boolean }

export function startLog(root: Window, options: LogOptions, before: Pick<Log, 'targets'> = { targets: [] }): Log {
  const { now, own = '[data-commentary]' } = options
  const events: Happened[] = []
  const pointer: Recording['pointer'] = []
  const targets = [...before.targets]
  const known = new Map(targets.map((target, at) => [keyOf(target), at]))
  const ends = new Set<() => void>()
  /** The applications in frames, by the element that shows them. */
  const frames = new Map<Element, { view: Window; at: () => Frame; end: () => void }>()
  let given = { events: 0, targets: targets.length, pointer: 0 }

  const add = (event: Happened): void => { events.push(event) }
  /** The same thing at the same place stands once in the list. */
  function numberOf(element: Element, frame: Frame): number {
    const target = describe(element, frame)
    const key = keyOf(target)
    const there = known.get(key)
    if (there !== undefined) return there
    known.set(key, targets.length)
    return targets.push(target) - 1
  }
  const boxOf = (element: Element, { x, y, scale }: Frame): DOMRect => {
    const box = (controlOf(element) ?? element).getBoundingClientRect()
    return new DOMRect(x + box.x * scale, y + box.y * scale, box.width * scale, box.height * scale)
  }
  const mine = (element: Element | null): boolean => element?.closest(own) != null

  // ---- Where the pointer is ----

  let spot = { x: 0, y: 0 }
  let on: { element: Element; frame: Frame; since: number; x: number; y: number; rested?: number } | undefined
  let resting: ReturnType<typeof setTimeout> | undefined
  let lastSample = -Infinity

  function leave(): void {
    clearTimeout(resting)
    if (on?.rested !== undefined) add({ kind: 'over', at: on.since, until: now(), on: on.rested, x: on.x, y: on.y })
    on = undefined
  }
  function reach(element: Element, frame: Frame): void {
    // From the word in a button to its icon is no way.
    const thing = controlOf(element) ?? element
    if (on?.element === thing) return
    leave()
    if (mine(element) || element.localName === 'html' || element.localName === 'body' || element.localName === 'iframe') return
    const here = (on = { element: thing, frame, since: now(), ...spot })
    resting = setTimeout(() => {
      if (on !== here || !thing.isConnected) return
      on.rested = numberOf(element, frame)
      Object.assign(on, spot)
      resting = setTimeout(() => { if (on === here) options.moment?.('rest', now(), spot) }, rest * 5)
    }, rest)
  }
  /** What lies under the pointer now: a press may have put another page there, and the pointer rests. */
  function under(): { element: Element; frame: Frame } | undefined {
    if (on?.element.isConnected) return on
    let frame: Frame = { x: 0, y: 0, scale: 1, inside: false }
    let element = root.document.elementFromPoint?.(spot.x, spot.y) ?? null
    for (let inner; element && (inner = frames.get(element)); ) {
      frame = inner.at()
      element = inner.view.document.elementFromPoint((spot.x - frame.x) / frame.scale, (spot.y - frame.y) / frame.scale)
    }
    return element && !mine(element) ? { element: controlOf(element) ?? element, frame } : undefined
  }
  const spotOf = (event: MouseEvent, frame: Frame): { x: number; y: number } => ({ x: Math.round(frame.x + event.clientX * frame.scale), y: Math.round(frame.y + event.clientY * frame.scale) })

  // ---- What goes on for a while: a scroll, a field ----

  interface Stretch { event: Extract<Happened, { until: number }>; key: unknown; timer: ReturnType<typeof setTimeout> | undefined }
  const going = new Map<string, Stretch>()
  function stretch(kind: 'scroll' | 'type', key: unknown, make: () => Stretch['event'], change: (event: Stretch['event']) => void, quiet: number): void {
    let current = going.get(kind)
    if (!current || current.key !== key) {
      close(kind)
      current = { event: make(), key, timer: undefined }
      going.set(kind, current)
    }
    current.event.until = now()
    change(current.event)
    clearTimeout(current.timer)
    current.timer = setTimeout(() => close(kind), quiet)
  }
  function close(kind: string): void {
    const ended = going.get(kind)
    if (!ended) return
    clearTimeout(ended.timer)
    going.delete(kind)
    add(ended.event)
  }

  // ---- One document, and those in its frames ----

  function listen(view: Window, frameOf: () => Frame): () => void {
    const { document: doc } = view
    const off: (() => void)[] = []
    const hear = <Name extends keyof DocumentEventMap>(name: Name, run: (event: DocumentEventMap[Name]) => void): void => {
      doc.addEventListener(name, run, { capture: true, passive: name === 'scroll' || name === 'pointermove' })
      off.push(() => doc.removeEventListener(name, run, true))
    }
    const elementOf = (event: Event): Element | null => {
      const [first] = event.composedPath()
      const node = (first ?? event.target) as Node | null
      return node?.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null)
    }
    let down: { element: Element; frame: Frame; at: number; x: number; y: number } | undefined
    let pressed = -Infinity
    let pointed = false

    const aim = (event: MouseEvent | KeyboardEvent, element: Element | null): void => {
      if (!event.altKey || !element || mine(element)) return options.aim?.(null)
      options.aim?.(boxOf(element, frameOf()))
    }

    hear('pointermove', (event) => {
      const element = elementOf(event)
      const frame = frameOf()
      spot = spotOf(event, frame)
      if (now() - lastSample >= sampled) pointer.push([(lastSample = now()), spot.x, spot.y])
      if (element) reach(element, frame)
      aim(event, element)
    })
    hear('pointerdown', (event) => {
      const element = elementOf(event)
      if (!element || mine(element)) return
      const frame = frameOf()
      spot = spotOf(event, frame)
      // Before anything answers: the page as it was when it was pressed.
      down = { element, frame, at: now(), ...spot }
      pointed = event.altKey && event.button === 0
      if (pointed) {
        event.preventDefault()
        event.stopImmediatePropagation()
        add({ kind: 'point', at: now(), on: numberOf(element, frame), ...spot })
        options.aim?.(boxOf(element, frame), true)
      }
      options.moment?.(pointed ? 'point' : 'press', now(), spot)
    })
    // What a click with Alt points at hears nothing of it, a link is not saved.
    for (const name of ['pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click'] as const) {
      hear(name, (event) => {
        if (!pointed || mine(elementOf(event))) return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (name === 'click' || name === 'pointercancel') pointed = false
      })
    }
    hear('pointerup', (event) => {
      const from = down
      const to = elementOf(event)
      down = undefined
      if (!from || pointed || !to || mine(to)) return
      const end = spotOf(event, frameOf())
      if (Math.hypot(end.x - from.x, end.y - from.y) < 12 || (from.element.closest('input, textarea') !== null)) return
      add({ kind: 'drag', at: from.at, until: now(), on: numberOf(from.element, from.frame), to: numberOf(to, frameOf()), ...end })
    })
    hear('click', (event) => {
      const element = elementOf(event)
      // A press on a label presses its field, too: that is one.
      if (!element || mine(element) || now() - pressed < 60) return
      pressed = now()
      const frame = frameOf()
      // Pressed by Enter it has no place.
      add({ kind: 'press', at: now(), on: numberOf(element, frame), ...(event.detail > 0 ? { by: 'pointer', ...spotOf(event, frame) } : { by: 'keys' }) })
    })
    hear('contextmenu', (event) => {
      const element = elementOf(event)
      if (element && !mine(element)) add({ kind: 'press', at: now(), on: numberOf(element, frameOf()), by: 'menu', ...spotOf(event, frameOf()) })
    })
    const typed = (event: Event): void => {
      const element = elementOf(event)
      if (element && !mine(element)) stretch('type', element, () => ({ kind: 'type', at: now(), until: now(), on: numberOf(element, frameOf()) }), () => undefined, 2000)
    }
    hear('input', typed)
    hear('change', typed)
    hear('keydown', (event) => {
      aim(event, on?.element ?? null)
      if (event.repeat || mine(elementOf(event)) || ['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return
      const chord = event.ctrlKey || event.metaKey
      if (!named.test(event.key) && !chord) return
      const held = [event.ctrlKey && 'Ctrl', event.metaKey && 'Cmd', event.altKey && 'Alt', event.shiftKey && 'Shift'].filter(Boolean)
      const keys = [...held, event.key.length === 1 ? event.key.toUpperCase() : event.key].join('+')
      if (!ownKeys.test(keys)) return add({ kind: 'key', at: now(), keys })
      // They work in an application in a frame, too: the window around it hears them.
      const { key, code, ctrlKey, metaKey, shiftKey } = event
      if (view !== root && !root.document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, ctrlKey, metaKey, shiftKey, bubbles: true, cancelable: true }))) event.preventDefault()
    })
    hear('keyup', (event) => { if (event.key === 'Alt') options.aim?.(null) })
    hear('scroll', (event) => {
      const node = event.target as Node
      const box = (node.nodeType === 9 ? doc.scrollingElement : node) as Element | null
      if (!box || mine(box)) return
      const room = box.scrollHeight - box.clientHeight
      stretch('scroll', box, () => ({ kind: 'scroll', at: now(), until: now(), to: 0, ...(node.nodeType === 9 ? {} : { on: numberOf(box, frameOf()) }) }), (event) => {
        if (event.kind === 'scroll') event.to = room > 0 ? Math.round((box.scrollTop / room) * 100) / 100 : 0
      }, 400)
    })

    let selecting: ReturnType<typeof setTimeout> | undefined
    let selected = ''
    hear('selectionchange', () => {
      clearTimeout(selecting)
      selecting = setTimeout(() => {
        const choice = doc.getSelection()
        const node = choice?.anchorNode
        const element = node?.nodeType === 1 ? (node as Element) : node?.parentElement
        // Some browsers call what is chosen in a field a selection, too.
        if (!choice || !element || mine(element) || editorOf(element) || doc.activeElement?.matches('input, textarea')) return
        const text = choice.toString().replace(/\s+/g, ' ').trim().slice(0, 300)
        if (text !== selected && text.length > 1) add({ kind: 'select', at: now(), text, on: numberOf(element, frameOf()) })
        selected = text
      }, 300)
    })

    // ---- The page: its address, and what the application calls it ----

    let last = ''
    const look = (): void => {
      // The frame it stood in is gone.
      if (view.closed) return end()
      const { href } = view.location
      const names = [...doc.querySelectorAll('[data-page]')].map((each) => each.getAttribute('data-page')).filter((name) => name && name !== 'true')
      const page = names.at(-1) ?? undefined
      const is = `${href} ${page ?? ''}`
      if (is === last || href === 'about:blank') return
      last = is
      const frame = frameOf()
      add({ kind: 'page', at: now(), address: href, ...(page ? { page } : {}), title: doc.title, ...(frame.inside ? { frame: true } : {}) })
      options.moment?.('page', now())
    }
    const change = new MutationObserver((changes) => {
      for (const { attributeName: name, oldValue } of changes) {
        const value = name === null ? null : doc.documentElement.getAttribute(name)
        // Written anew with the same value it is no change.
        if (name !== null && value !== oldValue) add({ kind: 'look', at: now(), name, value: value ?? '' })
      }
    })
    change.observe(doc.documentElement, { attributes: true, attributeOldValue: true, attributeFilter: looks })

    // ---- What it shows in frames, as far as the browser lets anybody look in ----

    const shown = new Set<Element>()
    const enter = (frame: HTMLIFrameElement): void => {
      frames.get(frame)?.end()
      frames.delete(frame)
      let inner: Window | null = null
      try { inner = frame.contentDocument ? frame.contentWindow : null } catch { /* From another address. */ }
      if (!inner) return
      const at = (): Frame => {
        const outer = frameOf()
        const box = frame.getBoundingClientRect()
        // A preview may be drawn smaller than it is.
        const drawn = frame.offsetWidth > 0 ? box.width / frame.offsetWidth : 1
        return { x: outer.x + (box.x + frame.clientLeft * drawn) * outer.scale, y: outer.y + (box.y + frame.clientTop * drawn) * outer.scale, scale: outer.scale * drawn, inside: true }
      }
      shown.add(frame)
      frames.set(frame, { view: inner, at, end: listen(inner, at) })
    }
    hear('load', (event) => { if ((event.target as Element | null)?.localName === 'iframe') enter(event.target as HTMLIFrameElement) })
    const looking = setInterval(look, 250)
    const end = (): void => {
      for (const each of off) each()
      clearInterval(looking)
      clearTimeout(selecting)
      change.disconnect()
      for (const frame of shown) { frames.get(frame)?.end(); frames.delete(frame) }
      ends.delete(end)
    }
    ends.add(end)
    look()
    for (const frame of doc.querySelectorAll('iframe')) enter(frame)
    return end
  }

  listen(root, () => ({ x: 0, y: 0, scale: 1, inside: false }))
  const size = (): void => add({ kind: 'size', at: now(), width: root.innerWidth, height: root.innerHeight })
  let sizing: ReturnType<typeof setTimeout> | undefined
  const resized = (): void => { clearTimeout(sizing); sizing = setTimeout(size, 300) }
  size()
  root.addEventListener('resize', resized)

  return {
    events, targets, pointer, add,
    mark: () => {
      const thing = under()
      add({ kind: 'mark', at: now(), ...(thing ? { on: numberOf(thing.element, thing.frame), ...spot } : {}) })
      if (thing) options.aim?.(boxOf(thing.element, thing.frame), true)
    },
    fresh: () => {
      const since = given
      given = { events: events.length, targets: targets.length, pointer: pointer.length }
      return { events: events.slice(since.events), targets: targets.slice(since.targets), pointer: pointer.slice(since.pointer) }
    },
    settle: () => {
      leave()
      for (const kind of [...going.keys()]) close(kind)
    },
    stop: () => {
      leave()
      for (const kind of [...going.keys()]) close(kind)
      clearTimeout(sizing)
      root.removeEventListener('resize', resized)
      for (const end of [...ends]) end()
      options.aim?.(null)
    },
  }
}

/** Without the size of its box: a list that grows moves what stands below it. */
function keyOf({ box: _, ...rest }: Target): string {
  return JSON.stringify(rest)
}
