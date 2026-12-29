// card: whose card is open and in what way: at rest at the pointer or the focus, pressed with what can be
// done, or with the reason why it did not go. In the hand the cells say all of it themselves.
import { computed, ref, watch } from 'vue'
import { claim, focusVisible, givenBack, release, restsOver, tooltipDelay } from '../../Tooltip/tooltip'
import type { Moving } from './moving'

export function useCard({ draft, refused, refusal }: Pick<Moving, 'draft' | 'refused' | 'refusal'>) {
  const noted = ref<string>()
  const pressed = ref<string>()
  let delay: ReturnType<typeof setTimeout> | undefined
  /** Put down: what now lies under the pointer was not asked for, and its card would cover what the move did. Until the pointer goes on. */
  let rests: { x?: number; y?: number } | undefined
  function show(id: string): void {
    noted.value = id
    claim(hide)
  }
  function hide(): void {
    clearTimeout(delay)
    delay = undefined
    noted.value = undefined
    release(hide)
  }
  function onOver(event: PointerEvent): void {
    if (event.pointerType === 'touch' || draft.value || pressed.value !== undefined || restsOver(event)) return
    if (rests) {
      const { x = event.clientX, y = event.clientY } = rests
      rests = Math.hypot(event.clientX - x, event.clientY - y) < 8 ? { x, y } : undefined
      if (rests) return
    }
    const id = (event.target as Element).closest<HTMLElement>('button[data-load-item]')?.dataset['loadItem']
    if (id === noted.value && id !== undefined) return
    const shown = noted.value !== undefined
    hide()
    if (id !== undefined) delay = setTimeout(() => show(id), shown ? 0 : tooltipDelay)
  }
  /** A card or a dialog that closed gave the focus back: nobody asks what the thing is that they have just used. */
  function onFocus(id: string, element: HTMLElement): void {
    if (pressed.value === undefined && !givenBack && focusVisible(element)) show(id)
  }

  const card = computed(() => {
    if (draft.value) return refused.value === undefined ? undefined : { mode: 'hand' as const, id: draft.value.id }
    if (refusal.value) return { mode: 'refused' as const, id: refusal.value.id }
    if (pressed.value !== undefined) return { mode: 'pressed' as const, id: pressed.value }
    return noted.value === undefined ? undefined : { mode: 'rest' as const, id: noted.value }
  })
  watch(draft, (now, last) => {
    rests = now ? undefined : {}
    if (!now || last) return
    hide()
    pressed.value = undefined
    refusal.value = undefined
  })
  /** The reason stays until the person does something else. */
  const clear = (): void => { refusal.value = undefined }
  watch(refusal, (now, _, cleanup) => {
    if (!now) return
    const listen = setTimeout(() => window.addEventListener('pointerdown', clear, { capture: true, once: true }), 0)
    window.addEventListener('keydown', clear, { capture: true, once: true })
    cleanup(() => { clearTimeout(listen); window.removeEventListener('pointerdown', clear, true); window.removeEventListener('keydown', clear, true) })
  })

  return { card, pressed, hide, onOver, onFocus }
}
