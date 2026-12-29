// The keyboard at the toasts. F6 goes to the newest one that offers something, and back, Escape goes back; what is closed hands
// the focus on, so that it never falls to the page.
import { nextTick, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { controlsIn, rememberFocus } from '../focus'
import { swallowRest } from '../modal'
import { useShortcuts } from '../shortcuts'
import type { ToastItem } from './toast'

export interface Reach {
  onFocusin: (event: FocusEvent) => void
  onEscape: (event: KeyboardEvent) => void
  /** Back to where the focus was before it came here, or beside it when that is gone. */
  goBack: (inView: boolean) => void
  /**
   * The person closes the one that holds the focus. With the keyboard the next toast itself takes it,
   * where a second press closes nothing, else what had it before. After a pointer, or when its action
   * was taken, it only goes back, so that the time of the others runs again.
   */
  handOn: (event: MouseEvent, acted: boolean) => void
}

/** `queue` are all of them, `shown` those on the screen, and `all` puts every one of them there. */
export function useReach(host: Readonly<Ref<HTMLElement | null>>, queue: Readonly<Ref<readonly ToastItem[]>>, shown: Readonly<Ref<readonly ToastItem[]>>, all: Ref<boolean>, speaks: Readonly<Ref<boolean>>): Reach {
  const { t } = useI18n()
  let back = (): void => undefined
  /** F6 showed those that waited; going back hides them again. */
  let unfolded = false

  function goBack(inView: boolean): void {
    ;(document.activeElement as HTMLElement | null)?.blur()
    back()
    if (unfolded) all.value = unfolded = false
    if (inView && document.activeElement !== document.body) document.activeElement?.scrollIntoView({ block: 'nearest' })
  }
  async function onF6(): Promise<void> {
    if (host.value?.contains(document.activeElement)) return goBack(true)
    // "Undo: F6" was said, and stays true when "Link copied" comes after it, also when there is no room for both.
    const offers = queue.value.filter(({ action }) => action)
    const newest = (offers.length > 0 ? offers : shown.value).reduce((one, other) => (one.turn > other.turn ? one : other))
    if (!shown.value.includes(newest)) {
      all.value = unfolded = true
      await nextTick()
    }
    const element = host.value?.querySelector(`[data-toast="${newest.id}"]`)
    if (element) controlsIn(element)[0]?.focus()
  }
  useShortcuts(() => t('ui.shortcutsEverywhere'), () => (speaks.value ? [{ keys: 'f6', label: t('ui.toastsGo'), run: () => void onF6(), inFields: true, when: shown.value.length > 0 }] : []), { overModals: true })

  function takeFocus(next: HTMLElement): void {
    // Focusable only for as long: a click on the words of a toast must not focus it and hold its time.
    // Another window in front blurs it but leaves it the active element.
    next.tabIndex = -1
    const unset = (): void => {
      if (document.activeElement === next) return
      next.removeAttribute('tabindex')
      next.removeEventListener('blur', unset)
    }
    next.addEventListener('blur', unset)
    next.focus()
  }

  // What the focused button does has changed under the hand: "Undo" is about the next receipt now. The toast
  // itself takes the focus, where Enter does nothing, and its new words are read; Tab goes on to the button.
  watch(shown, (now, before) => {
    const strip = document.activeElement?.closest<HTMLElement>('[data-toast]')
    if (!strip || !host.value?.contains(strip)) return
    const [is, was] = [now, before].map((list) => list.find(({ id }) => String(id) === strip.dataset['toast']))
    if (is && was && (is.message !== was.message || is.detail !== was.detail || is.action !== was.action)) void nextTick(() => takeFocus(strip))
  })

  return {
    goBack,
    onFocusin({ relatedTarget }) {
      if (!host.value?.contains(relatedTarget as Node | null)) back = rememberFocus(relatedTarget as Element | null)
    },
    onEscape(event) {
      // The dialog around it stays open.
      event.preventDefault()
      event.stopPropagation()
      goBack(true)
    },
    handOn(event, acted) {
      const closing = (event.currentTarget as HTMLElement).closest('[data-toast]')
      if (!closing?.contains(document.activeElement)) return
      // A click by keyboard counts no presses.
      const byKeyboard = event.detail === 0
      const others = [...host.value?.querySelectorAll<HTMLElement>('[data-toast]:not([inert])') ?? []].filter((other) => other !== closing)
      const next = others.find((other) => closing.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) ?? others.at(-1)
      if (byKeyboard && !acted && next) takeFocus(next)
      else goBack(byKeyboard)
      // Enter is still down: its repeats must not press what has the focus now.
      if (byKeyboard) swallowRest()
    },
  }
}
