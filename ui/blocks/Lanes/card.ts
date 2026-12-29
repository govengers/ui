// card: which bar is at the pointer or has the focus, when its card shows and where, and how long a reason
// for a refusal stays.
import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import type { Box } from '../../place'
import { claim, focusVisible, givenBack, release, restsOver, tooltipDelay } from '../../Tooltip/tooltip'
import type { Measure } from './measure'

export interface CardOptions {
  box: Readonly<Ref<HTMLElement | null>>
  measure: Measure
  /** What is in the hand, which has its card all the time. */
  held: () => string | undefined
  /** What did not go, and why. */
  refusal: Ref<{ id: string; text: string } | undefined>
  /** The row a bar stands in. */
  rowOf: (id: string) => string | undefined
  /** A bar as it is drawn now: where it would stand, else where it stands. */
  elementOf: (id: string) => HTMLElement | null
  rtl: () => boolean
}

export function useCard({ box, measure, held, refusal, rowOf, elementOf, rtl }: CardOptions) {
  const pointed = ref<string>()
  const focused = ref<string>()
  const noted = shallowRef<{ id: string; x?: number | undefined }>()
  /** The bar whose menu, links and room are drawn: the one in the hand, at the pointer, or with the focus. */
  const near = computed(() => held() ?? pointed.value ?? focused.value)
  let delay: ReturnType<typeof setTimeout> | undefined

  function show(id: string, x?: number): void {
    noted.value = { id, x }
    claim(hide)
  }
  function hide(): void {
    clearTimeout(delay)
    delay = undefined
    noted.value = undefined
    release(hide)
  }
  const menuOpen = (): boolean => !!box.value?.querySelector('.ui-lanes__menu [aria-expanded="true"]')

  function onOver(event: PointerEvent): void {
    if (event.pointerType === 'touch' || held() !== undefined || menuOpen() || restsOver(event)) return
    const element = event.target as Element
    if (element.closest('.ui-lanes__menu')) return hide()
    const bar = element.closest<HTMLElement>('[data-lane-item]')
    const id = bar?.dataset['laneItem']
    // Between a bar and its menu there is a gap; the row keeps the bar.
    if (id === undefined && element.closest<HTMLElement>('[data-lane-row]')?.dataset['laneRow'] === rowOf(pointed.value ?? '')) return hide()
    if (id === pointed.value && noted.value) return
    pointed.value = id
    const shown = noted.value !== undefined
    hide()
    if (id !== undefined) delay = setTimeout(() => show(id, event.clientX), shown ? 0 : tooltipDelay)
  }
  function onLeave(): void {
    if (menuOpen()) return
    pointed.value = undefined
    hide()
  }
  /** `id` undefined: the name of a row. */
  function onFocus(id: string | undefined, element: HTMLElement): void {
    focused.value = id
    // A menu or a dialog that closed gave the focus back: nobody asks what the bar is that they have just used.
    if (id !== undefined && !givenBack && focusVisible(element)) show(id)
  }
  function onFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as HTMLElement | null
    if (next?.closest('.ui-lanes__menu') && box.value?.contains(next)) return
    focused.value = undefined
    hide()
  }

  /** Whose card it is, and in what way. */
  const card = computed(() => {
    const id = held()
    if (id !== undefined) return { id, as: 'hand' as const }
    if (refusal.value) return { id: refusal.value.id, as: 'refused' as const }
    return noted.value && !menuOpen() ? { id: noted.value.id, as: 'rest' as const } : undefined
  })
  /** Over the bar, where the pointer is; a bar longer than the screen would put it out of sight. */
  function anchor(): Box | null {
    const bar = card.value ? elementOf(card.value.id) : null
    const frame = box.value?.getBoundingClientRect()
    if (!bar || !frame) return null
    const rect = bar.getBoundingClientRect()
    const { name, ends } = measure.size.value
    const [left, right] = rtl() ? [frame.left + ends, frame.right - name] : [frame.left + name, frame.right - ends]
    const from = Math.min(Math.max(rect.left, left), Math.max(left, right - 24))
    return { left: (card.value?.as === 'rest' ? noted.value?.x : undefined) ?? from, top: rect.top, width: Math.max(1, Math.min(rect.right, right) - from), height: rect.height }
  }

  /** The reason stays until the person does something else. */
  const clear = (): void => { refusal.value = undefined }
  watch(refusal, (now, _, cleanup) => {
    if (!now) return
    const listen = setTimeout(() => window.addEventListener('pointerdown', clear, { capture: true, once: true }), 0)
    window.addEventListener('keydown', clear, { capture: true, once: true })
    cleanup(() => { clearTimeout(listen); window.removeEventListener('pointerdown', clear, true); window.removeEventListener('keydown', clear, true) })
  })
  onBeforeUnmount(hide)

  return { near, card, anchor, show, hide, onOver, onLeave, onFocus, onFocusout }
}
