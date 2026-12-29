// drag: picks things up and puts them somewhere else, with the mouse, a pen, a finger or the keyboard,
// one or a whole selection. The module does the lifting: when a press becomes a drag, what hangs at the
// pointer, scrolling at the edges, the arrow keys, Escape, the focus, and what a screen reader hears. The
// piece says what a place is: an index, a column and an index, a folder, a day.
import { computed, h, nextTick, onScopeDispose, onUpdated, ref, shallowReactive, shallowReadonly, shallowRef, useId, watch, type FunctionalComponent, type ShallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from './changed'
import { useShortcuts, type Shortcut } from './shortcuts'

export type StepKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End' | 'PageUp' | 'PageDown'

export interface Lift<Spot> {
  /** What is in the hand; the one that was pressed comes first. */
  ids: readonly [string, ...string[]]
  by: 'pointer' | 'keyboard'
  /** Where it would land now; undefined over nothing, where a drop puts it back. */
  spot: Spot | undefined
  /** It has left the place it came from. Until then a push may still move it. */
  moved: boolean
  /** Ctrl or Cmd is held: another kind of move, where the piece has one. */
  mod: boolean
  /** The size of the pressed one, for a gap of the same size. */
  size: { width: number; height: number }
}

export interface DragOptions<Spot> {
  /**
   * The place something has now, counted without everything in `ids` (all that is lifted with it). Undefined when it is
   * gone or must stay: it cannot be lifted, or falls out of the hand.
   */
  from: (id: string, ids: readonly string[]) => Spot | undefined
  /** The place under the pointer, in px of the window; undefined: none. `elementOf` finds the element of a thing. */
  at: (x: number, y: number, lift: Lift<Spot>, elementOf: (id: string) => HTMLElement | null) => Spot | undefined
  /** The place a key leads to from `lift.spot`; undefined: the key is not for this. */
  step: (key: StepKey, lift: Lift<Spot>, shift: boolean) => Spot | undefined
  /**
   * Puts it there, on the page at once and on the server behind it. A promise is waited for: a rejection,
   * or `false`, is said as "could not be moved". `false` at once: it stands there already.
   */
  drop: (lift: { ids: Lift<Spot>['ids']; spot: Spot; mod: boolean }) => unknown
  /** What it is called: "Wall paint"; of several the pressed one first, "Wall paint and 2 more": so each grip has a name of its own. */
  name: (ids: readonly string[]) => string
  /** A place in words: "Doing, position 2 of 4". `mod`: Ctrl or Cmd is held, where that makes it another move. */
  where: (spot: Spot, ids: readonly string[], mod: boolean) => string
  /** The whole selection when a selected one is lifted. */
  along?: (id: string) => readonly string[]
  /**
   * The element of a place, where things go into something else: the keys scroll to it. Without it they scroll to
   * the thing, which moves along itself.
   */
  target?: (spot: Spot) => HTMLElement | null | undefined
  /**
   * What hangs at the pointer: a copy (default), only the name, or nothing where the thing itself moves. Several have
   * their name in any case: a copy of one of them would cover the places of the others.
   */
  ghost?: 'copy' | 'label' | 'none'
}

const threshold = 4
/** A finger that rests this long lifts; one that moves before scrolls. In ms. */
const longPress = 400
const edge = 48
const stepKeys: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'] satisfies StepKey[]
const controls = 'button, input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"]), [role="menu"]'

interface Press { id: string; pointer: number; touch: boolean; startX: number; startY: number; x: number; y: number; /** How far it went to each side: left, top, right, bottom. */ far: [number, number, number, number]; box: DOMRect; /** It had the focus when it was lifted. */ held?: boolean; timer?: ReturnType<typeof setTimeout> }

/**
 * Bind `item(id)` to every thing that can be moved and `grip(id)` to its handle, render `<Words />` once
 * beside them, and draw the place from `lift`. While a pointer drags, leave the lifted element where it is
 * in the page (`withGap` does): a finger's events end with the element they began on.
 */
export function useDrag<Spot>(options: DragOptions<Spot>) {
  const { t } = useI18n()
  const uid = useId()
  const help = `${uid}-help`
  const lift: ShallowRef<Lift<Spot> | null> = shallowRef(null)
  /** What is in the hand, by name: when somebody else takes it away there is nobody left to ask. */
  let named = ''
  const said = ref('')
  const ghost = createGhost()
  let press: Press | undefined
  /** The last move of each thing: an answer to one before it, or from before `stop`, says nothing any more. */
  const latest = new Map<string, object>()

  const same = (a: Spot | undefined, b: Spot | undefined): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)
  const itemOf = (id: string): HTMLElement | null => document.querySelector(`[data-drag="${uid}"][data-drag-item="${CSS.escape(id)}"]`)
  const gripOf = (id: string): HTMLElement | null => itemOf(id)?.querySelector<HTMLElement>('[data-drag-grip]') ?? itemOf(id)
  const home = (ids: Lift<Spot>['ids']): Spot | undefined => options.from(ids[0], ids)

  // ---- Up, along, down ----

  /** May it be moved, and is it still there? */
  const movable = (id: string): boolean => options.from(id, [id]) !== undefined
  /** It and the selection it is part of, without what is held back in that. */
  const together = (id: string): Lift<Spot>['ids'] => [id, ...(options.along?.(id) ?? []).filter((other) => other !== id && movable(other))]

  function pickUp(id: string, by: Lift<Spot>['by']): boolean {
    const ids = together(id)
    const spot = options.from(id, ids)
    if (spot === undefined) return false
    // What is lifted now has the focus, whatever is still on its way.
    kept = undefined
    const { width = 0, height = 0 } = press?.box ?? {}
    lift.value = { ids, by, spot, moved: false, mod: false, size: { width, height } }
    if (!document.getElementById(help)) console.warn('useDrag: <Words /> is not on the page, so a screen reader hears nothing of this')
    named = options.name(ids)
    said.value = t('ui.cardLifted', { card: named, where: options.where(spot, ids, false) })
    return true
  }

  function aim(spot: Spot | undefined): void {
    const current = lift.value
    if (!current) return
    const moved = current.moved || !same(spot, home(current.ids))
    if (moved !== current.moved || !same(spot, current.spot)) lift.value = { ...current, spot, moved }
  }

  /** `there`: where it was aimed; else back where it came from. The focus goes along when it was on the thing. */
  function putDown(there: boolean, refocus = true): void {
    const current = lift.value
    if (!current) return
    const { by, spot, moved, mod } = current
    // Somebody else may have taken one of a selection away meanwhile, or closed it.
    const ids: Lift<Spot>['ids'] = [current.ids[0], ...current.ids.slice(1).filter(movable)]
    const back = !there || spot === undefined || !moved || (ids.length === 1 && same(spot, home(ids)))
    // A thing that is a button has the focus since it was pressed, also with the mouse; made anew elsewhere it would lose it.
    // A piece that hides it while it is in the hand has let the focus fall to the page.
    const had = by === 'keyboard' || (press?.held === true && document.activeElement === document.body) || itemOf(ids[0])?.contains(document.activeElement) === true
    lift.value = null
    if (back) stay(ids, refocus && had)
    else deliver(ids, spot, mod, refocus && had)
  }

  function stay(ids: Lift<Spot>['ids'], refocus: boolean): void {
    said.value = t('ui.moveCancelled', { card: options.name(ids) })
    if (refocus) keepFocus(ids[0])
  }

  /** Answers whether it went, when that is known. */
  function deliver(ids: Lift<Spot>['ids'], spot: Spot, mod: boolean, refocus: boolean): Promise<boolean> {
    // In words before it is done: after it, the places have moved on.
    const where = options.where(spot, ids, mod)
    const card = options.name(ids)
    const next = refocus ? besides(ids) : undefined
    let answer: unknown
    try {
      answer = own(() => options.drop({ ids, spot, mod }))
    } catch (failure) {
      // A mistake in the piece: it is reported as one, and the hand is empty all the same.
      reportError(failure)
      answer = Promise.resolve(false)
    }
    if (answer === false) {
      stay(ids, refocus)
      return Promise.resolve(false)
    }
    said.value = t('ui.cardMoved', { card, where })
    const mine = {}
    for (const id of ids) latest.set(id, mine)
    const settled = Promise.resolve(answer).then((went) => went !== false, () => false).then((went) => {
      // What was moved again meanwhile is not back in its place; the others that went along are.
      const [first, ...others] = ids.filter((id) => latest.get(id) === mine)
      if (!went && first !== undefined) said.value = t('ui.moveFailed', { card: others.length === ids.length - 1 ? card : options.name([first, ...others]) })
      for (const id of ids) if (latest.get(id) === mine) latest.delete(id)
      return went
    })
    if (refocus) keepFocus(ids[0], settled, next)
    return settled
  }

  /**
   * The same without a drag, for a menu (WCAG 2.5.7): a selection comes along, and the focus goes to the grip. What
   * `from` holds back stays here too. True when it went, or was there already: a dialog waits for that.
   */
  function move(id: string, spot: Spot): Promise<boolean> {
    const ids = together(id)
    const now = home(ids)
    if (now === undefined) return Promise.resolve(false)
    if (ids.length > 1 || !same(spot, now)) return deliver(ids, spot, false, true)
    stay(ids, true)
    return Promise.resolve(true)
  }

  /** Forgets everything without a word: another account, another list. */
  function stop(): void {
    latest.clear()
    fallOut()
  }
  /** What is in the hand is not there any more. What is on its way to the server is still heard of. */
  function fallOut(): void {
    lift.value = null
    said.value = ''
    kept = undefined
    letGo()
    ghost.remove()
  }

  // What was taken away by somebody else falls out of the hand, and the next one has the focus.
  watch(() => lift.value !== null && home(lift.value.ids) === undefined, (gone) => {
    if (!gone || !lift.value) return
    const { ids: [id], ids, by } = lift.value
    const next = besides(ids)
    fallOut()
    said.value = t('ui.dragGone', { card: named })
    if (by === 'keyboard') keepFocus(id, nextTick(), next)
  })
  // One of a selection: the others stay in the hand, and what is said of them is true at once, not only when they are let go.
  watch(() => lift.value?.ids.slice(1).filter((id) => !movable(id)).length, (out) => {
    if (!out || !lift.value) return
    const [first, ...others] = lift.value.ids
    const ids: Lift<Spot>['ids'] = [first, ...others.filter(movable)]
    lift.value = { ...lift.value, ids }
    named = options.name(ids)
    ghost.rename(named)
    if (lift.value.spot !== undefined) said.value = t('ui.cardLifted', { card: named, where: options.where(lift.value.spot, ids, lift.value.mod) })
  })

  // ---- The focus ----

  // A move takes the grip out of the page and puts it back elsewhere, and the focus is lost with it. It
  // returns after each render until the move was answered, never later: a push after that must not pull it
  // or scroll. A press anywhere, or a focus the person puts elsewhere, ends that at once.
  let kept: { id: string; /** Who has it while the thing is not on the page. */ instead?: HTMLElement | undefined } | undefined
  function restoreFocus(): void {
    const id = kept?.id ?? (lift.value?.by === 'keyboard' ? lift.value.ids[0] : undefined)
    const grip = id === undefined ? null : gripOf(id)
    const focused = document.activeElement
    if (!grip || focused === grip) return
    // The closed menu the move was chosen from gives the focus to its trigger; that is still the move's.
    const trigger = kept !== undefined && focused?.matches('[aria-haspopup]') && focused.closest('[data-drag-item]') === itemOf(kept.id)
    if (focused === null || focused === document.body || focused === kept?.instead || trigger) grip.focus()
    else kept = undefined
  }
  function keepFocus(id: string, until: Promise<unknown> = Promise.resolve(), next: readonly string[] = []): void {
    const mine: NonNullable<typeof kept> = { id }
    kept = mine
    const settle = (): void => {
      restoreFocus()
      // It went into something and is not here any more: the one after it takes the focus, else the one before. At once,
      // the answer may take its time; refused, it comes back and has the focus again.
      if (kept !== mine || itemOf(id) !== null || (document.activeElement ?? document.body) !== document.body) return
      mine.instead = next.map(gripOf).find((grip) => grip !== null) ?? undefined
      mine.instead?.focus()
    }
    void nextTick(settle)
    void until.then(() => nextTick(() => {
      settle()
      if (kept === mine) kept = undefined
    }))
  }
  /** The things after the one that goes, then the ones before it, the nearest first. */
  function besides(ids: Lift<Spot>['ids']): string[] {
    const all = [...document.querySelectorAll<HTMLElement>(`[data-drag="${uid}"]`)].map((item) => item.dataset['dragItem']!)
    const at = all.indexOf(ids[0])
    return [...all.slice(at + 1), ...all.slice(0, Math.max(0, at)).reverse()].filter((id) => !ids.includes(id))
  }
  onUpdated(() => {
    restoreFocus()
    // Somebody else may have changed what stands in it.
    if (dragging()) ghost.renew(itemOf(lift.value!.ids[0]))
  })
  const letFocusGo = (): void => {
    kept = undefined
  }

  // ---- By keyboard ----

  function toggle(id: string): void {
    if (lift.value === null) pickUp(id, 'keyboard')
    else if (lift.value.ids[0] === id) putDown(true)
  }

  /** A control in a thing that takes the keys itself, a checkbox or a button at its end, keeps its Space. */
  const inControl = (event: KeyboardEvent): boolean => (event.target as Element).closest(`${controls}, [data-drag-item]`) !== event.currentTarget

  /** `opens`: Enter has something to open, the thing itself or the menu of its grip. */
  function onKeydown(event: KeyboardEvent, id: string, opens: boolean): void {
    const current = lift.value
    if (event.isComposing || event.defaultPrevented || inControl(event) || (current && (current.ids[0] !== id || current.by === 'pointer'))) return
    setMod(event)
    // One that is lifted it puts down.
    if (event.key === ' ' || (event.key === 'Enter' && (!opens || current))) {
      event.preventDefault()
      if (!event.repeat) toggle(id)
      return
    }
    if (!current) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      return putDown(false)
    }
    if (!stepKeys.includes(event.key)) return
    // Not moved yet it is where it is now: somebody else may have moved it since it was lifted.
    const spot = options.step(event.key as StepKey, current.moved ? current : { ...current, spot: home(current.ids) }, event.shiftKey)
    if (spot === undefined) return
    event.preventDefault()
    // A piece that listens for the arrows itself (a list, a grid) does not move on as well.
    event.stopPropagation()
    aim(spot)
    said.value = options.where(spot, current.ids, current.mod)
    keepFocus(id)
    void nextTick(() => (options.target?.(spot) ?? itemOf(id))?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
  }
  // Firefox presses a button when Space comes up, whatever happened when it went down.
  function onKeyup(event: KeyboardEvent): void {
    if (event.key === ' ' && !inControl(event)) event.preventDefault()
  }
  // A screen reader activates with a click; Safari does not focus what was clicked.
  function onClick(event: MouseEvent, id: string): void {
    toggle(id)
    if (lift.value) (event.currentTarget as HTMLElement).focus()
  }
  /** A lift by keyboard lives while its grip has the focus, or gets it back with the next render. */
  function onFocusout(id: string): void {
    const current = lift.value
    if (current?.by !== 'keyboard' || current.ids[0] !== id) return
    void nextTick(() => {
      if (lift.value?.by === 'keyboard' && lift.value.ids[0] === id && document.activeElement !== gripOf(id)) putDown(false, false)
    })
  }

  // ---- By pointer ----

  function onPointerdown(event: PointerEvent, id: string): void {
    const target = event.target as Element
    if (press || event.button !== 0 || !event.isPrimary || target.closest('[data-drag-item]') !== event.currentTarget) return
    const onGrip = target.closest('[data-drag-grip]') !== null
    // A control in the thing keeps its press; the thing itself may be a button, or a handle in one.
    const control = target.closest(controls)
    if (!onGrip && control && control !== event.currentTarget && (event.currentTarget as Element).contains(control)) return
    const { pointerId, clientX: x, clientY: y } = event
    press = { id, pointer: pointerId, touch: event.pointerType === 'touch', startX: x, startY: y, x, y, far: [x, y, x, y], box: (event.currentTarget as HTMLElement).getBoundingClientRect() }
    // On a finger's way over the list; the grip has `touch-action: none` and needs no wait.
    if (press.touch && !onGrip) press.timer = setTimeout(startDrag, longPress)
    listen(true)
  }

  function startDrag(): void {
    if (!press) return
    if (press.timer !== undefined) navigator.vibrate?.(10)
    clearTimeout(press.timer)
    delete press.timer
    // A tap on a grip lifted something by keyboard: the drag takes over.
    putDown(false, false)
    press.held = itemOf(press.id)?.contains(document.activeElement) === true
    if (!pickUp(press.id, 'pointer')) return letGo()
    const { ids } = lift.value!
    const item = itemOf(press.id)
    if (item && options.ghost !== 'none') ghost.show(item, press, options.ghost === 'label' || ids.length > 1 || item.matches('tr') ? options.name(ids) : undefined)
    frame = requestAnimationFrame(follow)
  }

  const dragging = (): boolean => lift.value?.by === 'pointer'
  watch(() => lift.value?.spot, () => {
    if (dragging()) ghost.renew(itemOf(lift.value!.ids[0]))
  }, { flush: 'post' })

  function onMove(event: PointerEvent): void {
    if (!press || event.pointerId !== press.pointer) return
    press.x = event.clientX
    press.y = event.clientY
    press.far = [Math.min(press.far[0], press.x), Math.min(press.far[1], press.y), Math.max(press.far[2], press.x), Math.max(press.far[3], press.y)]
    const far = Math.hypot(press.x - press.startX, press.y - press.startY)
    if (press.timer !== undefined) {
      if (far > 2 * threshold) letGo()
      return
    }
    if (!dragging()) {
      if (far < threshold) return
      startDrag()
      if (!dragging()) return
    }
    // The button came up where nobody told us: over another window, in a dialog of the browser.
    if (event.isTrusted && event.pointerType === 'mouse' && event.buttons === 0) return onCancel()
    event.preventDefault()
    ghost.move(press.x, press.y)
    look()
    setMod(event)
  }

  function look(): void {
    if (!press || !lift.value) return
    aim(options.at(press.x, press.y, lift.value, itemOf))
    ghost.nowhere(lift.value.spot === undefined)
  }

  function setMod(event: PointerEvent | KeyboardEvent): void {
    const mod = event.ctrlKey || event.metaKey
    if (lift.value && lift.value.mod !== mod) lift.value = { ...lift.value, mod }
  }

  function onUp(event: PointerEvent): void {
    if (!press || event.pointerId !== press.pointer) return
    if (dragging()) {
      // The last px count. Held still, it lands where it was shown: a push that moved the page since is no new aim.
      if (press.x !== event.clientX || press.y !== event.clientY) {
        press.x = event.clientX
        press.y = event.clientY
        look()
      }
      swallowClick()
      endDrag(true)
    }
    letGo()
  }
  function onCancel(): void {
    if (dragging()) endDrag(false)
    letGo()
  }
  /** A second finger that is taken away ends nothing. */
  function onPointercancel(event: PointerEvent): void {
    if (event.pointerId === press?.pointer) onCancel()
  }
  /** The wheel, or somebody else, scrolls: under the resting pointer lies something else. */
  function onScroll(): void {
    if (dragging()) look()
  }
  function endDrag(there: boolean): void {
    const id = lift.value!.ids[0]
    putDown(there)
    void nextTick(() => ghost.land(itemOf(id)))
  }

  function onKey(event: KeyboardEvent): void {
    const escape = event.key === 'Escape' && event.type === 'keydown'
    if (!dragging()) {
      // A finger that still rests, a button that is down: it lifts nothing any more.
      if (escape) letGo()
      return
    }
    if (escape) {
      event.preventDefault()
      event.stopPropagation()
      onCancel()
      // The button is still down: letting go of it opens nothing either. A new press is one again.
      const ends = ['pointerup', 'pointerdown']
      const once = (after: Event): void => {
        for (const type of ends) window.removeEventListener(type, once, true)
        if (after.type === 'pointerup') swallowClick()
      }
      for (const type of ends) window.addEventListener(type, once, true)
    } else if (event.key === ' ' || event.key === 'Enter') {
      // The thing in the hand may have the focus: the pointer has it, and no key drops it or opens its menu.
      event.preventDefault()
      event.stopPropagation()
    } else setMod(event)
  }
  /** While something is pressed the browser neither selects text, nor drags a link, nor opens its menu for a finger that rests, nor scrolls under a drag. */
  function onNative(event: Event): void {
    if (event.type === 'touchmove' ? dragging() : event.type !== 'contextmenu' || press?.touch) event.preventDefault()
  }

  const events = { pointermove: onMove, pointerup: onUp, pointercancel: onPointercancel, scroll: onScroll, keydown: onKey, keyup: onKey, touchmove: onNative, selectstart: onNative, dragstart: onNative, contextmenu: onNative } as Record<string, (event: never) => void>
  function listen(on: boolean): void {
    for (const [type, handler] of Object.entries(events)) {
      if (on) window.addEventListener(type, handler as EventListener, { capture: true, passive: false })
      else window.removeEventListener(type, handler as EventListener, true)
    }
  }
  function letGo(): void {
    snapAgain()
    clearTimeout(press?.timer)
    press = undefined
    cancelAnimationFrame(frame)
    listen(false)
  }

  // ---- At the edges ----

  let frame = 0
  let last = 0
  /** Holding still near an edge scrolls on, and what lies under the pointer changes. */
  function follow(time: number): void {
    if (!press || !dragging()) return
    // Only the way the pointer went, from the furthest it was: what was picked up at the edge does not run off at once.
    if (scrollNear(press, Math.min(3, (time - last) / 16.7), itemOf(press.id))) look()
    last = time
    frame = requestAnimationFrame(follow)
  }

  window.addEventListener('pointerdown', letFocusGo, true)
  // iOS only lets a later listener stop the scrolling when there was one before the finger came down.
  const noop = (): void => undefined
  window.addEventListener('touchmove', noop, { passive: false })
  onScopeDispose(() => {
    stop()
    window.removeEventListener('pointerdown', letFocusGo, true)
    window.removeEventListener('touchmove', noop)
  })

  // ---- What the piece binds ----

  // A set that is asked for one id: of hundreds of things only the ones in the hand are drawn anew at every step.
  const held = shallowReactive(new Set<string>())
  watch(lift, (now) => {
    for (const id of [...held]) if (!now?.ids.includes(id)) held.delete(id)
    for (const id of now?.ids ?? []) held.add(id)
  }, { flush: 'sync' })
  const keys = (id: string, opens: boolean) => ({
    'aria-describedby': help,
    onKeydown: (event: KeyboardEvent) => onKeydown(event, id, opens),
    onKeyup,
    onFocusout: () => onFocusout(id),
  })
  return {
    /** What is in the hand, or null. */
    lift: shallowReadonly(lift),
    /** For the element of a thing. `keys`: it takes the focus itself and is lifted with Space; without a grip button. */
    item: (id: string, { keys: withKeys = false } = {}) => ({
      'data-drag': uid,
      'data-drag-item': id,
      'data-lifted': held.has(id) ? lift.value?.by : undefined,
      style: { WebkitTouchCallout: 'none' } as const,
      onPointerdown: (event: PointerEvent) => onPointerdown(event, id),
      ...(withKeys ? keys(id, true) : {}),
    }),
    /**
     * For its handle, a `<button type="button">` with an icon in it. It brings its name along. `press`: what a tap or a
     * click does, and Enter, opening the menu with the ways that need no drag; Space lifts all the same.
     */
    grip: (id: string, { press }: { press?: (event: MouseEvent) => void } = {}) => ({
      'data-drag-grip': '',
      'aria-label': t('ui.moveCard', { card: options.name(together(id)) }),
      ...(press ? {} : { 'aria-pressed': held.has(id) && lift.value?.ids[0] === id }),
      style: { touchAction: 'none' } as const,
      onClick: (event: MouseEvent) => (press ? press(event) : onClick(event, id)),
      ...keys(id, press !== undefined),
    }),
    /** What a screen reader hears, and how the keys work: once, beside the things. */
    Words: (() => h('div', { class: 'ui-visually-hidden' }, [h('p', { id: help }, t('ui.dragHelp')), h('p', { 'aria-live': 'assertive' }, said.value)])) as FunctionalComponent,
    move,
    stop,
  }
}

export type Drag<Spot> = ReturnType<typeof useDrag<Spot>>

/**
 * Lists how things are moved by keyboard in the overview behind "?", under the name of the piece, and with it the letters
 * the piece has besides. Only said: the thing in the focus hears them itself.
 */
export function useDragKeys(group: () => string, moves: () => boolean, more: () => readonly Shortcut[] = () => []): void {
  const { t } = useI18n()
  useShortcuts(group, () => [
    ...(moves() ? [{ keys: 'space', label: t('ui.dragLift') }, { keys: ['arrowleft', 'arrowup', 'arrowdown', 'arrowright'], label: t('ui.dragAlong') }, { keys: 'escape', label: t('ui.dragBack') }] satisfies Shortcut[] : []),
    ...more(),
  ])
}

/** The release that ends a drag is not a click on what lies under it. */
function swallowClick(): void {
  const swallow = (click: Event): void => {
    click.stopPropagation()
    click.preventDefault()
  }
  window.addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', swallow, true))
}

// ---- On its way to the server ----

/** So long, in ms, what was moved waits for the data after the answer: a push may come later than the word that it went well. */
const latePush = 2000

/**
 * Where things stand that were moved, until the data itself says so. Lay `places` over it before drawing. They hold
 * until the answer; then a refused one falls back to where it was sent before, or to the data, and one that went well stays until `there` finds it in `data`. Without
 * that it would jump back for a moment, or be another button and lose the focus.
 */
export function useSent<Place>(data: () => unknown, there: (id: string, place: Place) => boolean) {
  interface Sent { place: Place; by: object }
  /** Of each thing where it was sent, one after the other: the last one shows, and when that is refused the one before. */
  const sent = shallowRef<ReadonlyMap<string, readonly Sent[]>>(new Map())
  const done = new Set<() => void>()
  watch(data, () => { for (const look of [...done]) look() }, { flush: 'sync' })
  const last = (id: string): Sent | undefined => sent.value.get(id)?.at(-1)
  return {
    places: computed((): ReadonlyMap<string, Place> => new Map([...sent.value].map(([id, ways]) => [id, ways.at(-1)!.place]))),
    /** `refused` hears of a failure and of what fell back with it: nothing of what was moved again since. */
    send(places: ReadonlyMap<string, Place>, answer: Promise<unknown>, refused: (failure: unknown, ids: readonly [string, ...string[]]) => void): void {
      const by = {}
      sent.value = new Map([...sent.value, ...[...places].map(([id, place]) => [id, [...(sent.value.get(id) ?? []), { place, by }]] as const)])
      /** This way is over, for the things it is over for: one that went is newer than all before it, a refused one leaves them. */
      const release = (which: (id: string, place: Place) => boolean, went = true): void => {
        let gone = false
        const rest = [...sent.value].flatMap(([id, ways]) => {
          const at = ways.findIndex((way) => way.by === by)
          if (at < 0 || !which(id, ways[at]!.place)) return [[id, ways] as const]
          gone = true
          const left = [...(went ? [] : ways.slice(0, at)), ...ways.slice(at + 1)]
          return left.length > 0 ? [[id, left] as const] : []
        })
        if (gone) sent.value = new Map(rest)
      }
      const end = (went = true): void => {
        done.delete(look)
        clearTimeout(timer)
        release(() => true, went)
      }
      /** Each by itself: a push may bring one thing now and what gave way to it later. */
      const look = (): void => {
        release(there)
        if (![...sent.value.values()].some((ways) => ways.some((way) => way.by === by))) end()
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      void answer.then((went) => {
        if (went === false) return end(false)
        done.add(look)
        timer = setTimeout(end, latePush)
        look()
      }, (failure: unknown) => {
        const [first, ...others] = [...places.keys()].filter((id) => last(id)?.by === by)
        end(false)
        if (first !== undefined) refused(failure, [first, ...others])
      })
    },
  }
}

// ---- What hangs at the pointer ----

/** In the top layer, so that no scroller cuts it and no dialog covers it; inside the list, so that it keeps its look. */
function createGhost() {
  let box: HTMLElement | undefined
  /** Where it hangs, for a pointer at x and y. */
  let hang = (x: number, y: number): [number, number] => [x, y]
  let hidden: Animation | undefined

  function remove(): void {
    hidden?.cancel()
    hidden = undefined
    box?.remove()
    box = undefined
  }

  function show(item: HTMLElement, press: Press, label: string | undefined): void {
    remove()
    box = document.createElement('div')
    box.dataset['dragGhost'] = label === undefined ? 'copy' : 'label'
    box.setAttribute('aria-hidden', 'true')
    // The controls in a copy are none.
    box.inert = true
    box.popover = 'manual'
    Object.assign(box.style, { position: 'fixed', inset: '0 auto auto 0', zIndex: 'var(--ui-z-overlay)', margin: '0', padding: '0', border: '0', overflow: 'visible', background: 'none', color: 'inherit', pointerEvents: 'none' })
    if (label === undefined) {
      const [byX, byY] = [press.box.left - press.startX, press.box.top - press.startY]
      // A row as wide as a phone stays in sight: pressed at its end it would take its beginning out of the window.
      const [rim, spare] = [8, window.innerWidth - press.box.width]
      const across = (left: number): number => (press.box.width < window.innerWidth / 2 ? left : Math.min(Math.max(left, Math.min(rim, spare - rim)), Math.max(rim, spare - rim)))
      hang = (x, y) => [across(x + byX), y + byY]
      Object.assign(box.style, { width: `${press.box.width}px`, height: `${press.box.height}px` })
      box.append(copyOf(item))
    } else {
      const name = document.createElement('div')
      name.textContent = label
      Object.assign(name.style, { ...raised, width: 'max-content', maxWidth: 'min(20rem, calc(100vw - 2 * var(--ui-space-4)))', padding: 'var(--ui-space-2) var(--ui-space-3)', fontSize: 'var(--ui-text-sm)', fontWeight: 'var(--ui-weight-medium)', overflowWrap: 'anywhere' })
      box.append(name)
    }
    // A table takes no other element into its rows.
    (item.closest('table')?.parentElement ?? item.parentElement ?? document.body).append(box)
    if (label === undefined) giveGround(box.firstElementChild as HTMLElement)
    box.showPopover?.()
    if (label !== undefined) hang = besidePointer(box.offsetWidth, box.offsetHeight, press.touch, getComputedStyle(item).direction === 'rtl')
    move(press.x, press.y)
  }

  function move(x: number, y: number): void {
    if (!box) return
    const [left, top] = hang(x, y)
    box.style.transform = `translate(${left}px, ${top}px)`
  }

  /** What stands in the thing may change with the place it is held over, a time or a number: so does the copy. */
  function renew(item: HTMLElement | null): void {
    if (item && box?.dataset['dragGhost'] === 'copy') box.firstElementChild!.replaceChildren(...cloneOf(item).childNodes)
  }

  function rename(label: string): void {
    if (box?.dataset['dragGhost'] === 'label') box.firstElementChild!.textContent = label
  }

  /** It flies into its place, new or old, and the thing itself appears when it is there. */
  async function land(item: HTMLElement | null): Promise<void> {
    const flying = box
    if (!flying) return
    const copy = flying.dataset['dragGhost'] === 'copy'
    if (copy && item && item.getClientRects().length > 0) {
      // The list may slide the thing to the same place; it is not seen meanwhile and must not be measured on its way.
      for (const animation of item.getAnimations?.() ?? []) animation.finish()
      const { left, top, width } = item.getBoundingClientRect()
      hidden = item.animate?.({ opacity: [0, 0] }, 60_000)
      Object.assign(flying.style, { transition: 'transform calc(var(--ui-moves) * var(--ui-duration-spring)) var(--ui-ease-spring), width calc(var(--ui-moves) * var(--ui-duration-spring)) var(--ui-ease)', transform: `translate(${left}px, ${top}px)`, width: `${width}px` })
    } else Object.assign(flying.style, { transition: 'opacity var(--ui-duration-fast) var(--ui-ease-out)', opacity: '0' })
    await Promise.allSettled((flying.getAnimations?.() ?? []).map((animation) => animation.finished))
    if (box === flying) remove()
  }

  return { show, move, renew, rename, land, remove, nowhere: (yes: boolean): void => void (box && (box.style.opacity = yes ? '0.8' : '')) }
}

/** A name hangs at the end of the pointer, below it, or above a finger, which would cover it; where the window ends, on the other side. */
function besidePointer(width: number, height: number, touch: boolean, rtl: boolean): (x: number, y: number) => [number, number] {
  const [gap, rim] = [touch ? 24 : 12, 8]
  const place = (at: number, size: number, room: number, before: boolean): number => {
    const [first, second] = before ? [at - gap - size, at + gap] : [at + gap, at - gap - size]
    const fits = (from: number): boolean => from >= rim && from + size <= room - rim
    return fits(first) || !fits(second) ? Math.max(rim, Math.min(first, room - rim - size)) : second
  }
  return (x, y) => [place(x, width, window.innerWidth, rtl), place(y, height, window.innerHeight, touch)]
}

const raised = { border: 'var(--ui-border-width) solid var(--ui-raised-line)', borderRadius: 'var(--ui-radius-control)', background: 'var(--ui-raised)', color: 'var(--ui-ink)', boxShadow: 'var(--ui-shadow-lg)' }

function cloneOf(item: HTMLElement): HTMLElement {
  const copy = item.cloneNode(true) as HTMLElement
  // Not twice in the page: ids, and names, which would untick the original of a radio.
  for (const element of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'name', 'data-drag-item', 'data-drag']) element.removeAttribute(name)
  return copy
}

function copyOf(item: HTMLElement): HTMLElement {
  const copy = cloneOf(item)
  Object.assign(copy.style, { width: '100%', height: '100%', margin: '0', boxSizing: 'border-box', listStyle: 'none', boxShadow: 'var(--ui-shadow-lg)' })
  // Shadows are not drawn in forced colours, an outline is.
  copy.style.outline = 'var(--ui-border-width) solid transparent'
  return copy
}

/**
 * Nothing shines through the copy. A row without a ground of its own gets one, a little larger than itself: not by more
 * than the rows beside it leave free. Read on the copy where it hangs: the thing itself has the pointer on it, and the
 * ground it shows for that is not one the copy has.
 */
function giveGround(copy: HTMLElement): void {
  const { backgroundColor: own } = getComputedStyle(copy)
  if (/^(transparent|rgba\(.*, 0\))?$/.test(own)) {
    Object.assign(copy.style, { borderColor: 'transparent', borderRadius: 'var(--ui-radius-sm)', background: 'var(--ui-raised)', boxShadow: '0 0 0 var(--ui-space-1) var(--ui-raised), 0 0 0 calc(var(--ui-space-1) + var(--ui-border-width)) var(--ui-raised-line), var(--ui-shadow-lg)' })
  } else if (/^rgba|\/ /.test(own)) copy.style.background = `linear-gradient(${own}, ${own}), var(--ui-raised)`
}

// ---- Scrolling ----

/**
 * Scrolls what lies under the pointer near its edge, the innermost first, faster towards the edge. True when
 * something moved. The scrollers of the lifted thing also go on while the pointer is a little past their edge:
 * on a phone that is where a finger rests, in the margin beside the list.
 */
function scrollNear({ x, y, far: [minX, minY, maxX, maxY] }: Press, frames: number, item: HTMLElement | null): boolean {
  const page = document.scrollingElement ?? document.documentElement
  const { innerWidth, innerHeight } = window
  const [atX, atY] = [Math.min(innerWidth - 1, Math.max(0, x)), Math.min(innerHeight - 1, Math.max(0, y))]
  let across = false
  let down = false
  for (const from of [document.elementFromPoint(atX, atY), item]) for (let box = from; box && !(across && down); box = box.parentElement) {
    const whole = box === page
    if (box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight) continue
    const style = getComputedStyle(box)
    const scrolls = (overflow: string): boolean => whole || /auto|scroll/.test(overflow)
    const { left, right, top, bottom } = whole ? { left: 0, right: innerWidth, top: 0, bottom: innerHeight } : box.getBoundingClientRect()
    const beside = atY >= top && atY <= bottom && atX >= left - edge && atX <= right + edge
    const under = atX >= left && atX <= right && atY >= top - edge && atY <= bottom + edge
    // What sticks to an edge covers it: the zone begins beside it (`scroll-padding` says how much, for the page base.css does).
    const covered = (padding: string): number => parseFloat(padding) || 0
    if (!across && beside && scrolls(style.overflowX)) across = scroll(box, 'scrollLeft', speed(x, Math.max(0, left + covered(style.scrollPaddingLeft)), Math.min(innerWidth, right - covered(style.scrollPaddingRight)), minX, maxX) * frames)
    if (!down && under && scrolls(style.overflowY)) down = scroll(box, 'scrollTop', speed(y, Math.max(0, top + covered(style.scrollPaddingTop)), Math.min(innerHeight, bottom - covered(style.scrollPaddingBottom)), minY, maxY) * frames)
  }
  return across || down
}

/** Px per frame: 4 at the inner end of the zone, 16 at the edge and beyond it. `least` and `most`: between them the pointer was. */
function speed(at: number, start: number, end: number, least: number, most: number): number {
  const zone = Math.min(edge, (end - start) / 4)
  const depth = at < start + zone ? at - start - zone : at > end - zone ? at - end + zone : 0
  if (depth === 0 || (depth < 0 ? most - at : at - least) < 2 * threshold) return 0
  return Math.sign(depth) * (4 + 12 * Math.min(1, Math.abs(depth) / zone))
}

const unsnapped = new Map<HTMLElement, string>()
function snapAgain(): void {
  for (const [box, type] of unsnapped) box.style.scrollSnapType = type
  unsnapped.clear()
}

function scroll(box: Element, side: 'scrollLeft' | 'scrollTop', by: number): boolean {
  if (by === 0) return false
  const before = box[side]
  const room = side === 'scrollLeft' ? box.scrollWidth - box.clientWidth : box.scrollHeight - box.clientHeight
  const least = side === 'scrollLeft' && getComputedStyle(box).direction === 'rtl' ? -room : 0
  // At its end it is left alone: a call that moves nothing would still stop one that is gliding the other way.
  if (Math.abs(Math.max(least, Math.min(least + room, before + by)) - before) < 1) return false
  // Snapping would pull every small step back.
  if (box instanceof HTMLElement && !unsnapped.has(box) && getComputedStyle(box).scrollSnapType !== 'none') {
    unsnapped.set(box, box.style.scrollSnapType)
    box.style.scrollSnapType = 'none'
  }
  box.scrollTo({ [side === 'scrollLeft' ? 'left' : 'top']: before + by, behavior: 'instant' })
  return box[side] !== before
}

// ---- Places in a list ----

/** How many of these have their middle before the point: the index something dropped there gets. Where they rest, not where they are sliding. */
export function indexAmong(elements: Iterable<Element>, at: number, axis: 'x' | 'y' = 'y'): number {
  let index = 0
  let side = 0
  for (const element of elements) {
    // Beside each other from right to left, the first one stands furthest right.
    side ||= axis === 'x' && getComputedStyle(element.parentElement ?? element).direction === 'rtl' ? -1 : 1
    const box = element.getBoundingClientRect()
    // matrix(a, b, c, d, x, y) while it slides, or none.
    const [, , , , x = 0, y = 0] = (getComputedStyle(element).transform.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number)
    const middle = axis === 'y' ? box.top + box.height / 2 - y : box.left + box.width / 2 - x
    if (middle * side >= at * side) break
    index += 1
  }
  return index
}

/** One thing to draw in a list something is moved in. */
export type Placed<Item> = { kind: 'item'; item: Item; /** It is in the hand: keep it, unseen. */ hidden: boolean } | { kind: 'gap' }

/**
 * A list as it is to be drawn while something is lifted, `index` being the place among the others or
 * undefined when it is not in this list. By pointer: a gap there, and the lifted ones unseen where they
 * were. By keyboard: the lifted ones themselves, there.
 */
export function withGap<Item extends { id: string }>(items: readonly Item[], lift: { ids: readonly string[]; by: 'pointer' | 'keyboard' } | null, index: number | undefined, lifted: readonly Item[]): Placed<Item>[] {
  const pointer = lift?.by === 'pointer'
  const drawn = items.filter((item) => pointer || !lift?.ids.includes(item.id)).map((item): Placed<Item> => ({ kind: 'item', item, hidden: lift?.ids.includes(item.id) ?? false }))
  if (!lift || index === undefined) return drawn
  const others = drawn.flatMap((entry, at) => (entry.kind === 'item' && !entry.hidden ? [at] : []))
  drawn.splice(others[index] ?? drawn.length, 0, ...(pointer ? [{ kind: 'gap' } as const] : lifted.map((item): Placed<Item> => ({ kind: 'item', item, hidden: false }))))
  return drawn
}

/** So far beside a list, in px, it is still meant: a hand does not go straight, and a finger rests in the margin. */
const near = 48

/**
 * The places of a plain list, for `useDrag`: a place is an index, the arrows go up and down (`axis: 'x'`: left and
 * right, as the page reads). Further than 48 px beside the list there is none: letting go there puts it back.
 */
export function inOrder(ids: () => readonly string[], axis: 'x' | 'y' = 'y'): Pick<DragOptions<number>, 'from' | 'at' | 'step'> {
  const others = (lifted: readonly string[]): string[] => ids().filter((id) => !lifted.includes(id))
  const [back, on] = axis === 'y' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
  return {
    from: (id, lifted) => {
      const all = ids()
      return all.includes(id) ? others(lifted).filter((other) => all.indexOf(other) < all.indexOf(id)).length : undefined
    },
    at: (x, y, lift, elementOf) => {
      // Of a list that is `display: contents` there is no box to be beside.
      const { left, right, top, bottom, width, height } = elementOf(lift.ids[0])?.parentElement?.getBoundingClientRect() ?? new DOMRect()
      if ((width > 0 || height > 0) && (x < left - near || x > right + near || y < top - near || y > bottom + near)) return undefined
      return indexAmong(others(lift.ids).flatMap((id) => elementOf(id) ?? []), axis === 'y' ? y : x, axis)
    },
    step: (key, { spot = 0, ids: lifted }) => {
      const last = others(lifted).length
      // The grip has the focus while the arrows move it: its direction is that of the list.
      const by = axis === 'x' && getComputedStyle(document.activeElement ?? document.body).direction === 'rtl' ? -1 : 1
      const to = { [back!]: spot - by, [on!]: spot + by, Home: 0, End: last }[key]
      return to === undefined ? undefined : Math.min(last, Math.max(0, to))
    },
  }
}
