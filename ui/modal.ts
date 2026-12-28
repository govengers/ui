// modal: how every modal <dialog> opens, stays and leaves (Dialog, Sheet, and any other). The
// platform traps the focus and keeps the page inert (D9); this adds what it leaves open: a way out
// that is seen in every browser, a page that does not scroll underneath, one press that acts once,
// a running call that cannot be closed over, and focus that always finds a place.
import { computed, onBeforeUnmount, onMounted, shallowReactive, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { firstStop, rememberFocus } from './focus'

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

/** The modal this one lies over, or undefined: a question that was asked from a sheet. */
export const modalUnder = (dialog: HTMLElement): HTMLDialogElement | undefined => stack[stack.findIndex((entry) => entry.dialog === dialog) - 1]?.dialog

/** A tap on the ground this soon after opening is the second half of the one that opened it, in ms: not every phone counts taps in `detail`. */
const settling = 500

export function useModal(element: Readonly<Ref<HTMLDialogElement | null>>, open: Ref<boolean>, options: ModalOptions = {}): Modal {
  const inline = (): boolean => toValue(options.inline) === true
  const busy = (): boolean => toValue(options.busy) === true
  let entry: Entry | undefined
  let openedAt = 0
  let asking = false
  let pressedGround = false
  let offKeyboard = (): void => undefined

  function enter(): void {
    const dialog = element.value
    if (!dialog || inline()) return
    // Opened again on its way out: it turns round where it is.
    if (dialog.open) return void delete dialog.dataset['closing']
    // Safari gives a pressed button no focus: then it is the control pressed last.
    const from = (document.activeElement?.matches('body, dialog') && pressed?.isConnected && pressed) || document.activeElement
    entry = { dialog, close: () => (open.value = false), from, back: rememberFocus(from) }
    stack.push(entry)
    order()
    lock()
    // The dialog itself first, so the browser neither lands on the X nor scrolls to a control below. It
    // can hold the focus only with a tabindex, and has that no longer than the focus.
    const chosen = dialog.querySelector('[autofocus]')
    if (!chosen) {
      dialog.autofocus = true
      dialog.tabIndex = -1
      dialog.addEventListener('blur', () => dialog.removeAttribute('tabindex'), { once: true })
    }
    dialog.showModal()
    if (!chosen) {
      dialog.autofocus = false
      ;(firstStop(dialog) ?? dialog).focus({ preventScroll: true })
    }
    openedAt = performance.now()
    swallowRest()
    offKeyboard = onKeyboard((covered) => dialog.style.setProperty('--ui-keyboard', `${covered}px`))
  }

  async function leave(): Promise<void> {
    const dialog = element.value
    if (!dialog?.open || !entry || dialog.dataset['closing'] !== undefined) return
    // A modal inside this one would stay on top unseen and block the page.
    for (const inner of stack.filter((other) => other !== entry && dialog.contains(other.dialog))) inner.close()
    if (!CSS.supports('overlay', 'auto')) {
      // Without `overlay` a closed dialog drops out of the top layer at once: it leaves while still open.
      dialog.dataset['closing'] = ''
      const running = (dialog.getAnimations?.({ subtree: true }) ?? []).filter((motion) => motion instanceof CSSTransition && (motion.effect as KeyframeEffect).target === dialog)
      if (running.length > 0) await Promise.race([Promise.allSettled(running.map((motion) => motion.finished)), new Promise((resolve) => setTimeout(resolve, settling))])
      if (dialog.dataset['closing'] === undefined) return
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
    if (!element.value?.open) gone()
  }

  /** Closes the element and gives back what it took: the scrolling, the focus. */
  function release(): boolean {
    if (!entry) return false
    const { dialog, from, back } = entry
    const at = stack.indexOf(entry)
    stack.splice(at, 1)
    order()
    delete dialog.dataset['under']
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
    if (inline() || busy() || asking || !entry) return
    if (options.mayClose) {
      asking = true
      const answer = await Promise.resolve(options.mayClose()).finally(() => (asking = false))
      if (!answer || busy()) return
    }
    open.value = false
  }

  // Escape and the back gesture. An <input type="file"> sends a cancel that bubbles: not this one.
  function onCancel(event: Event): void {
    if (event.target !== element.value) return
    event.preventDefault()
    if (toValue(options.persistent) !== true) void close()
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
    if (pressedGround && onGround(event) && toValue(options.persistent) !== true) void close()
    pressedGround = false
  }

  const sync = (): void => void (open.value ? enter() : leave())
  // After the render, so that what it shows is there when the first focus is chosen.
  watch(open, sync, { flush: 'post' })
  onMounted(() => {
    if (users++ === 0) window.addEventListener('pointerdown', onPress, true)
    if (open.value) enter()
  })
  onBeforeUnmount(() => {
    if (--users === 0) window.removeEventListener('pointerdown', onPress, true)
    release()
  })

  const bind = computed(() => ({
    open: inline() || undefined,
    closedby: inline() || busy() || toValue(options.persistent) === true ? 'none' : 'closerequest',
    'aria-busy': busy() || undefined,
    onCancel,
    onClose,
    onPointerdown,
    onClick,
  }))
  return { bind, close: () => void close() }
}

// The control pressed last, listened for while a modal is mounted that may need it.
let users = 0
let pressed: Element | null = null
function onPress(event: PointerEvent): void {
  pressed = event.target instanceof Element ? event.target.closest('a[href], button, summary, [tabindex]') : null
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
  const guard = (event: Event): void => {
    if (event.type === 'keyup' && !['Enter', ' '].includes((event as KeyboardEvent).key)) return
    if (event instanceof KeyboardEvent ? event.repeat : (event as MouseEvent).detail > 1) {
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
