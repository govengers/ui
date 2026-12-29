// modal: how every modal <dialog> opens, stays and leaves (Dialog, Sheet, and any other). The
// platform traps the focus and keeps the page inert (D9); this adds what it leaves open: a way out
// that is seen in every browser, a page that does not scroll underneath, one press that acts once,
// a running call that cannot be closed over, and focus that always finds a place.
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, shallowReactive, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { controlsIn, firstStop, hold, rememberFocus } from './focus'

type Flag = MaybeRefOrGetter<boolean | undefined>

export interface ModalOptions {
  /** A call runs: Escape, the ground and `close()` do nothing until it answered. */
  busy?: Flag
  /** Escape and the ground do nothing; the buttons are the only way out. */
  persistent?: Flag
  /** Stands open in the page, no modal at all: a preview. */
  inline?: Flag
  /** Asked when the person closes it. `false` keeps it open: unsaved text. */
  mayClose?: (() => boolean | Promise<boolean>) | undefined
  /** It closed, however that happened. */
  closed?: (() => void) | undefined
}

export interface Modal {
  /** For the <dialog>: `v-bind="modal.bind.value"`. */
  bind: ComputedRef<Record<string, unknown>>
  /** The person closes it: the X, Cancel. The page closes it through the model. */
  close: () => void
}

interface Entry {
  dialog: HTMLDialogElement
  close: () => void
  /** What had the focus when it opened, and the way back there. */
  from: Element | null
  back: () => void
}

/** The open modals, the last on top. */
const stack = shallowReactive<Entry[]>([])

/** `data-under` on each that has another one over it, with the edge that one came from: ui/motion.css. */
function order(): void {
  stack.forEach(({ dialog }, at) => {
    const over = stack[at + 1]?.dialog
    if (over) dialog.dataset['under'] = over.dataset['side'] ?? ''
    else delete dialog.dataset['under']
  })
}

/** The modal on top, or null. What must stay usable over it (a toast) has to stand inside it: the rest of the page is inert. */
export const topModal = computed(() => stack.at(-1)?.dialog ?? null)

/** The opening of the modal on top, or null. The same <dialog> opened again, for another record, is another one. */
export const topOpening = computed<object | null>(() => stack.at(-1) ?? null)

/** The modal this one lies over, or undefined: a question that was asked from a sheet. */
export const modalUnder = (dialog: HTMLElement): HTMLDialogElement | undefined => stack[stack.findIndex((entry) => entry.dialog === dialog) - 1]?.dialog

/** A tap on the ground this soon after opening is the second half of the one that opened it, in ms: not every phone counts taps in `detail`. */
const settling = 500

/** A modal inside one that closes would stay on top unseen and block the page. */
function closeInside(outer: Entry): void {
  for (const inner of stack.filter((other) => other !== outer && outer.dialog.contains(other.dialog))) inner.close()
}

export function useModal(element: Readonly<Ref<HTMLDialogElement | null>>, open: Ref<boolean>, options: ModalOptions = {}): Modal {
  const inline = (): boolean => toValue(options.inline) === true
  const busy = (): boolean => toValue(options.busy) === true
  const persistent = (): boolean => toValue(options.persistent) === true
  let entry: Entry | undefined
  let openedAt = 0
  /** One more with every opening and closing: an exit that is still on its way belongs to one of them. */
  let turn = 0
  /** The question to the person that is out: an answer to any other is about something that is not open any more. */
  let asking: object | undefined
  let pressedGround = false
  /** The browser closes it although it asks first, and what had the focus then. */
  let forced: { focus: Element | null } | undefined
  let offKeyboard = (): void => undefined

  function enter(): void {
    const dialog = element.value
    // Kept by <KeepAlive> on no page: it opens when that comes back.
    if (!dialog?.isConnected || inline()) return
    if (dialog.open) {
      // Opened again on its way out: it turns round where it is, and is another opening, maybe for another record.
      delete dialog.dataset['closing']
      if (entry) stack.splice(stack.indexOf(entry), 1, (entry = { ...entry }))
      return
    }
    // Safari gives a pressed button no focus: then it is the control pressed last.
    const from = (document.activeElement?.matches('body, dialog') && pressed?.isConnected && pressed) || document.activeElement
    entry = { dialog, close: () => (open.value = false), from, back: rememberFocus(from) }
    stack.push(entry)
    order()
    lock()
    // The dialog itself first, so the browser neither lands on the X nor scrolls to a control below. It
    // can hold the focus only with a tabindex, and has that no longer than the focus.
    dialog.autofocus = true
    dialog.tabIndex = -1
    dialog.addEventListener('blur', () => dialog.removeAttribute('tabindex'), { once: true })
    dialog.showModal()
    dialog.autofocus = false
    // One that is named takes it, unless it cannot: disabled, or in a dialog inside this one that is shut.
    const named = [...dialog.querySelectorAll<HTMLElement>('[autofocus]')].some((one) => {
      if (one.closest('dialog') === dialog) hold(one)
      return document.activeElement === one
    })
    if (!named) {
      const first = longText(dialog) ?? firstStop(dialog)
      if (first) hold(first, true)
      else dialog.focus({ preventScroll: true })
    }
    openedAt = performance.now()
    swallowRest()
    offKeyboard = onKeyboard((covered) => dialog.style.setProperty('--ui-keyboard', `${covered}px`))
  }

  async function leave(): Promise<void> {
    if (!entry) return
    const { dialog } = entry
    const mine = turn
    if (!dialog.open) return gone()
    if (dialog.dataset['closing'] !== undefined) return
    closeInside(entry)
    if (!CSS.supports('overlay', 'auto')) {
      // Without `overlay` a closed dialog drops out of the top layer at once: it leaves while still open.
      dialog.dataset['closing'] = ''
      const running = (dialog.getAnimations?.({ subtree: true }) ?? []).filter((motion) => motion instanceof CSSTransition && (motion.effect as KeyframeEffect).target === dialog)
      if (running.length > 0) await Promise.race([Promise.allSettled(running.map((motion) => motion.finished)), new Promise((resolve) => setTimeout(resolve, settling))])
      // Meanwhile it was opened again, or another one stands in its place.
      if (turn !== mine) return
      delete dialog.dataset['closing']
    }
    gone()
  }

  function gone(): void {
    if (!release()) return
    open.value = false
    options.closed?.()
  }
  // The browser closed it by itself (a form with method="dialog", a second Escape). The event of our
  // own closing comes later: by then it is released, or stands open again.
  function onClose(): void {
    const dialog = element.value
    if (dialog?.open) return
    const { focus } = forced ?? {}
    if (!forced || !dialog || !entry) return gone()
    forced = undefined
    // Up again before a frame shows it closed. The dialog takes the focus first: no field may open its list.
    dialog.autofocus = true
    dialog.tabIndex = -1
    dialog.showModal()
    dialog.autofocus = false
    if (focus instanceof HTMLElement && dialog.contains(focus)) focus.focus({ preventScroll: true })
    dialog.removeAttribute('tabindex')
    if (!persistent()) void close()
  }

  /** Closes the element and gives back what it took: the scrolling, the focus. */
  function release(): boolean {
    if (!entry) return false
    // Also when the browser closed it, or a script that knows only the element.
    closeInside(entry)
    const { dialog, from, back } = entry
    const at = stack.indexOf(entry)
    stack.splice(at, 1)
    order()
    // The way out may be under way still: the next opening would begin unseen.
    for (const mark of ['under', 'closing']) delete dialog.dataset[mark]
    entry = undefined
    offKeyboard()
    if (dialog.open) dialog.close()
    if (stack.length === 0) unlock()
    const above = stack[at]
    if (!above) back()
    // One is still open over it, and the page inert: that one goes back where this one came from.
    else if (above.from && dialog.contains(above.from)) Object.assign(above, { from, back })
    swallowRest()
    return true
  }

  async function close(): Promise<void> {
    if (inline() || busy() || !entry || asking) return
    if (options.mayClose) {
      const mine = (asking = {})
      let answer = false
      try {
        answer = await options.mayClose()
      } catch (failure) {
        // It could not find out: nothing is lost, it stays open, and the next try asks again.
        reportError(failure)
      }
      if (asking !== mine) return
      asking = undefined
      if (!answer || busy()) return
    }
    open.value = false
  }

  /** Without `overlay` it is still open, with the focus in it, while it leaves: Enter on "Delete" after Escape deletes nothing. */
  function onLeaving(event: Event): void {
    if (element.value?.dataset['closing'] === undefined) return
    event.preventDefault()
    event.stopPropagation()
  }

  // Escape and the back gesture. An <input type="file"> sends a cancel that bubbles: not this one.
  function onCancel(event: Event): void {
    if (event.target !== element.value) return
    // Chrome lets a page refuse one Escape. A second one without a press in between closes it, whatever the page says.
    if (!event.cancelable && (options.mayClose || persistent() || busy())) return void (forced = { focus: document.activeElement })
    event.preventDefault()
    if (!persistent()) void close()
  }

  /** The ground is the dialog's own box outside its panel. */
  function onGround(event: MouseEvent): boolean {
    if (event.target !== element.value) return false
    const box = element.value!.getBoundingClientRect()
    return box.width === 0 || event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
  }
  // Pressed and let go on the ground: selecting text in a field and letting go outside is no wish to close.
  function onPointerdown(event: PointerEvent): void {
    pressedGround = onGround(event) && !(event.pointerType === 'touch' && performance.now() - openedAt < settling)
  }
  function onClick(event: MouseEvent): void {
    if (pressedGround && onGround(event) && !persistent()) void close()
    pressedGround = false
  }

  // A button of a <form method="dialog"> in it closes like the X: not while a call runs, and it asks.
  function onSubmit(event: SubmitEvent): void {
    const [form, button] = [event.target as HTMLFormElement, event.submitter as HTMLButtonElement | null]
    // That of a dialog inside this one is not for this one, though it comes by here.
    if (form.closest('dialog') !== element.value || event.defaultPrevented) return
    if ((button?.getAttribute('formmethod') ?? form.getAttribute('method'))?.toLowerCase() !== 'dialog') return
    event.preventDefault()
    void close()
  }

  // At once: closed and opened again in one go it may hold another record, and the render sees no change.
  watch([open, element], () => (asking = undefined), { flush: 'sync' })
  // After the render, so that what it shows is there when the first focus is chosen. Another <dialog> in
  // the place of the first is another opening; none at all (`v-if` on it) means that it is closed.
  watch([open, element], ([now, dialog]) => {
    turn += 1
    if (entry && !dialog) return gone()
    if (entry && dialog !== entry.dialog) release()
    if (now) enter()
    else void leave()
  }, { flush: 'post' })
  followPresses()
  onMounted(() => { if (open.value) enter() })
  onActivated(() => { if (open.value) enter() })
  /** Off the page: an answer that is still out is about nothing any more. */
  const off = (end: () => unknown) => (): void => {
    turn += 1
    asking = undefined
    end()
  }
  onBeforeUnmount(off(release))
  // Kept by <KeepAlive>: the page that comes now must not be locked. It counts as closed.
  onDeactivated(off(gone))

  const bind = computed(() => ({
    open: inline() || undefined,
    closedby: inline() || busy() || persistent() ? 'none' : 'closerequest',
    'aria-busy': busy() || undefined,
    onCancel,
    onClose,
    onPointerdown,
    onClick,
    onSubmit,
    onClickCapture: onLeaving,
    onSubmitCapture: onLeaving,
  }))
  return { bind, close: () => void close() }
}

// The last press, listened for while there is something that a press may open.
let users = 0
let pressed: Element | null = null
interface Point { x: number; y: number; at: number }
let point: Point | undefined
function onPress(event: PointerEvent): void {
  pressed = event.target instanceof Element ? event.target.closest('a[href], button, summary, [tabindex]') : null
  point = { x: event.clientX, y: event.clientY, at: performance.now() }
}
/** What a key opens was not opened by the press before it. */
const onKey = (): void => void (pressed = null)
/** In the setup of what makes its modal only when it is pressed: the press before it has to be known. */
export function followPresses(): void {
  onMounted(() => {
    if (users++ > 0) return
    window.addEventListener('pointerdown', onPress, true)
    window.addEventListener('keydown', onKey, true)
  })
  onBeforeUnmount(() => {
    if (--users > 0) return
    window.removeEventListener('pointerdown', onPress, true)
    window.removeEventListener('keydown', onKey, true)
    pressed = null
  })
}

/** The time and the way between two taps that are one double tap, in ms and px. */
const twice = { within: 350, near: 24 }
/** The same place again at once: some phones report a double tap as two single ones. A press by keyboard counts as none, and one that a script makes has no place. */
function repeats({ detail, clientX, clientY }: MouseEvent, first: Point | undefined): boolean {
  return first !== undefined && detail === 1 && (clientX !== 0 || clientY !== 0) && performance.now() - first.at < twice.within && Math.hypot(clientX - first.x, clientY - first.y) < twice.near
}

/** A text to read that is longer than its place (`data-modal-text` on the box that scrolls) takes the focus, so that the arrow keys and Space move it. */
function longText(dialog: HTMLElement): HTMLElement | undefined {
  const text = dialog.querySelector<HTMLElement>('[data-modal-text]')
  return text && text.scrollHeight > text.clientHeight + 1 && controlsIn(text).every((control) => control === text) ? text : undefined
}

/**
 * The keyboard of a phone lies over the page and leaves the page's size alone. Says how many pixels of
 * the bottom it covers, at once and whenever that changes, until the answer is called.
 */
export function onKeyboard(run: (covered: number) => void): () => void {
  const seen = window.visualViewport
  // A page zoomed in shows less of itself, too.
  const look = (): void => run(seen && seen.scale < 1.01 ? Math.max(0, Math.round(window.innerHeight - seen.height - seen.offsetTop)) : 0)
  const types = ['resize', 'scroll'] as const
  for (const type of types) seen?.addEventListener(type, look)
  look()
  return () => { for (const type of types) seen?.removeEventListener(type, look) }
}

// The page behind a modal does not scroll. Where scrollbars take room their place stays free, so
// nothing on the page moves sideways.
let before: { overflow: string; gutter: string } | undefined
function lock(): void {
  if (before) return
  const { style, clientWidth } = document.documentElement
  before = { overflow: style.overflow, gutter: style.getPropertyValue('scrollbar-gutter') }
  if (window.innerWidth > clientWidth) style.setProperty('scrollbar-gutter', 'stable')
  style.overflow = 'hidden'
}
function unlock(): void {
  if (!before) return
  const { style } = document.documentElement
  style.overflow = before.overflow
  style.setProperty('scrollbar-gutter', before.gutter)
  before = undefined
}

/**
 * What is left of the press that opened or closed a modal must not act on what is there now: the
 * second half of a double click, the repeats of a held key. The next fresh press ends it, and so
 * does Enter or Space coming up.
 */
let ended = (): void => undefined
export function swallowRest(): void {
  ended()
  const first = point
  const guard = (event: Event): void => {
    if (event.type === 'keyup' && !['Enter', ' '].includes((event as KeyboardEvent).key)) return
    if (event instanceof KeyboardEvent ? event.repeat : (event as MouseEvent).detail > 1 || repeats(event as MouseEvent, first)) {
      event.preventDefault()
      event.stopImmediatePropagation()
    } else ended()
  }
  const types = ['keydown', 'keyup', 'mousedown', 'click'] as const
  for (const type of types) window.addEventListener(type, guard, true)
  ended = () => {
    for (const type of types) window.removeEventListener(type, guard, true)
    ended = () => undefined
  }
}
