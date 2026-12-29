// By key from one part of the screen to the next and round again: the conversations, the messages, what
// stands beside them, a huddle that runs. A part is a pane, or what says `data-region`.
import { useI18n } from 'vue-i18n'
import { controlsIn } from '../../../../ui/focus'
import { useShortcuts } from '../../../../ui/shortcuts'

const parts = '[data-region], [data-pane]:not([inert])'
/** Where the focus goes in a part: the message the keys were on, the row that is open, else its first stop. */
const first = (part: HTMLElement): HTMLElement | undefined => controlsIn(part).find(({ tabIndex }) => tabIndex >= 0)
const stops = ['[data-message][tabindex="0"]', '[aria-current="page"]']

export function walkRegions(by: 1 | -1): void {
  const all = [...document.querySelectorAll<HTMLElement>(parts)].filter((part) => first(part) !== undefined)
  // The bar of a huddle stands in its pane: where one is, is the innermost of them, which comes last.
  const at = all.map((part) => part.contains(document.activeElement)).lastIndexOf(true)
  const next = all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]
  if (next === undefined) return
  (stops.map((stop) => next.querySelector<HTMLElement>(stop)).find((stop) => stop !== null) ?? first(next))?.focus()
}

/** F6 alone belongs to the browser. */
export function useRegions(): void {
  const { t } = useI18n()
  useShortcuts(() => t('chat.keys.regions'), () => [
    { keys: 'ctrl+f6', label: t('chat.keys.nextRegion'), run: () => walkRegions(1), inFields: true },
    { keys: 'ctrl+shift+f6', label: t('chat.keys.previousRegion'), run: () => walkRegions(-1), inFields: true },
  ])
}
