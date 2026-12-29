// The keys and the row under the hand in a conversation. The whole list is one stop of the Tab key:
// the arrows walk the messages, Tab goes through what is inside one and then on past the list. The
// row that the pointer or the keys are on shows its actions; a finger has a Button for them.
import { nextTick, onBeforeUnmount, onMounted, reactive, type Ref } from 'vue'
import { controlsIn } from '../../focus'
import { moveActive } from '../../listbox'

export interface WalkOptions {
  /** The box that scrolls. */
  box: Ref<HTMLElement | null>
  /** Empty elements before and after the list that take the focus for a moment, so that Tab goes on from there. */
  edges: { before: Ref<HTMLElement | null>; after: Ref<HTMLElement | null> }
  /** The message the keys are on. */
  current: Ref<string | undefined>
  /** Escape on a message: back to where the person writes. */
  leave: () => void
}

/** Keys that belong to what has the focus and not to the list. */
const typing = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="listbox"], [popover]'

/** What the Tab key stops at: of a group with one stop, a row of tools, only that one. */
const stopsIn = (element: Element): HTMLElement[] => controlsIn(element).filter((control) => control.tabIndex >= 0)

const rowOf = (target: EventTarget | null): HTMLElement | null => (target instanceof Element ? target.closest<HTMLElement>('[data-message]') : null)

export function useWalk({ box, edges, current, leave }: WalkOptions) {
  /** The rows that show their actions, each by its message's id. */
  const active = reactive<{ pointer: string | undefined; keys: string | undefined; tap: string | undefined }>({ pointer: undefined, keys: undefined, tap: undefined })
  const isActive = (id: string): boolean => active.pointer === id || active.keys === id || active.tap === id

  const rows = (): HTMLElement[] => [...(box.value?.querySelectorAll<HTMLElement>('[data-message]') ?? [])]
  const row = (id: string): HTMLElement | null => box.value?.querySelector<HTMLElement>(`[data-message="${CSS.escape(id)}"]`) ?? null

  /** Buttons that stand between the messages: Mark read, Retry of the earlier ones. */
  const between = (): HTMLElement[] => [...(box.value?.querySelectorAll('[data-messages-line]') ?? [])].flatMap(stopsIn)
  /** Those after the last message: answers to choose from. */
  const behind = (): HTMLElement[] => [...(box.value?.querySelectorAll('[data-messages-end]') ?? [])].flatMap(stopsIn)
  /** The message the Tab key comes to. */
  const home = (): HTMLElement | null => box.value?.querySelector<HTMLElement>('[data-message][tabindex="0"]') ?? null

  function onKeydown(event: KeyboardEvent): void {
    const from = rowOf(event.target)
    if (event.defaultPrevented || event.isComposing) return
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) return onTab(event, from)
    if (!from) return
    if (event.target instanceof Element && event.target.closest(typing)) return
    // It has the focus since a press of the pointer; now the keys are on it.
    show('keys', from.dataset['message'])
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (event.target === from) leave()
      else from.focus()
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || cutOff(from, event.key)) return
    const all = rows()
    const at = all.indexOf(from)
    // Not round and round: the last message is the end of the conversation.
    if ((event.key === 'ArrowDown' && at === all.length - 1) || (event.key === 'ArrowUp' && at === 0)) return event.preventDefault()
    const next = moveActive(at, all.length, event.key)
    if (next === undefined || next < 0) return
    event.preventDefault()
    all[next]!.focus()
  }

  /** A message longer than the list: the arrows scroll through it before they go on. */
  function cutOff(element: HTMLElement, key: string): boolean {
    if (!box.value || (key !== 'ArrowDown' && key !== 'ArrowUp')) return false
    const [inner, outer] = [element.getBoundingClientRect(), box.value.getBoundingClientRect()]
    return key === 'ArrowDown' ? inner.bottom > outer.bottom + 1 : inner.top < outer.top - 1
  }

  /** In the order: the buttons between the messages, the one message, what is inside it, what stands behind the last. */
  function onTab(event: KeyboardEvent, from: HTMLElement | null): void {
    // Without a message, and in a panel that is open, the browser's own order is the right one.
    if (!home() || (event.target instanceof Element && event.target.closest('[popover]'))) return
    const inside = from ? [from, ...stopsIn(from).filter((control) => control !== from)] : [home()].filter((element) => element !== null)
    const order = [...between(), ...inside, ...behind()]
    const next = order[order.indexOf(event.target as HTMLElement) + (event.shiftKey ? -1 : 1)]
    if (next) {
      event.preventDefault()
      next.focus()
      return
    }
    // From here the browser's own Tab goes on, before or after the whole list.
    (event.shiftKey ? edges.before : edges.after).value?.focus({ preventScroll: true })
  }

  /** The way the Tab key goes right now, if it was the last thing pressed. */
  let tabbing: 'on' | 'back' | undefined
  function onAnyKey(event: KeyboardEvent): void {
    tabbing = event.key !== 'Tab' ? undefined : event.shiftKey ? 'back' : 'on'
  }
  /** Tab from outside would come to the first link of the oldest message. */
  function enter(event: FocusEvent): boolean {
    if (!tabbing || box.value?.contains(event.relatedTarget as Node | null)) return false
    const target = (tabbing === 'on' ? between()[0] : behind().at(-1)) ?? home()
    if (!target || target === event.target) return false
    target.focus()
    return true
  }

  /** A menu that hangs on the row's actions keeps them there, wherever the pointer goes. */
  const busy = (element: HTMLElement | null): boolean => element?.querySelector('[data-message-actions] :is([aria-expanded="true"], :popover-open)') != null

  function show(kind: keyof typeof active, id: string | undefined): void {
    const before = active[kind]
    if (before === id) return
    // The control that goes takes the focus with it: the message itself keeps it.
    const element = before === undefined ? null : row(before)
    active[kind] = id
    if (element && !isActive(before!) && element.querySelector('[data-message-actions]')?.contains(document.activeElement)) element.focus({ preventScroll: true })
  }

  let under: string | undefined
  /** Where the pointer was last, and whether the list went away under it since: what lies there now is not what somebody points at. */
  let at = ''
  let left = false
  function slip(): void {
    left = true
    show('pointer', undefined)
  }
  function onPointer(event: PointerEvent): void {
    if (event.pointerType === 'touch') return
    const before = at
    at = `${event.screenX} ${event.screenY}`
    const moved = at !== before
    if (event.type === 'pointermove' && !(left && moved)) return
    under = event.type === 'pointerleave' ? undefined : rowOf(event.target)?.dataset['message']
    if (left && !moved) return
    left = false
    if (active.pointer !== undefined && under !== active.pointer && busy(row(active.pointer))) return
    show('pointer', under)
  }
  /** Somebody scrolls: the rows they take past the pointer are pointed at again. */
  const onWheel = (): void => void (left = false)
  /** The menu closed: the actions go to where the pointer is by now. */
  function onToggle(event: Event): void {
    if ((event as ToggleEvent).newState !== 'closed') return
    void nextTick(() => {
      if (active.pointer !== undefined && !busy(row(active.pointer))) show('pointer', under)
    })
  }

  function onFocusin(event: FocusEvent): void {
    if (enter(event)) return
    const target = rowOf(event.target)
    const id = target?.dataset['message']
    if (id === undefined) return
    current.value = id
    let visible = true
    try {
      visible = (event.target as Element).matches(':focus-visible')
    } catch { /* an engine without the selector: show them */ }
    show('keys', visible || busy(target) ? id : undefined)
  }

  function onFocusout(event: FocusEvent): void {
    if (rowOf(event.relatedTarget)?.dataset['message'] !== active.keys) show('keys', undefined)
  }

  /** The Button of a message shows its actions, a second press puts them away. */
  const toggle = (id: string): void => show('tap', active.tap === id ? undefined : id)

  function onOutside(event: PointerEvent): void {
    tabbing = undefined
    if (active.tap !== undefined && rowOf(event.target)?.dataset['message'] !== active.tap) show('tap', undefined)
  }
  onMounted(() => {
    document.addEventListener('pointerdown', onOutside)
    document.addEventListener('keydown', onAnyKey, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onOutside)
    document.removeEventListener('keydown', onAnyKey, true)
  })

  return { isActive, isOpen: (id: string): boolean => active.tap === id, toggle, row, slip, on: { keydown: onKeydown, pointerover: onPointer, pointermove: onPointer, pointerleave: onPointer, wheelPassive: onWheel, focusin: onFocusin, focusout: onFocusout, toggleCapture: onToggle } }
}
