// The letters of an issue, the same on a card and on a row: S, A, P, E and Y change the one that has
// the focus, or all that are ticked; J and K go on to the next one while none is open.
import { inject, nextTick, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { controlsIn } from '../../../../../ui/focus'
import { useShortcuts, type Shortcut } from '../../../../../ui/shortcuts'
import { toast } from '../../../../../ui/Toast/toast'
import type { Issue } from '../model'
import { letters, type LetterField, type PlanField } from '../parts/choices'
import { lockedBy } from '../rules/issues'
import { quickPick } from './QuickPick.vue'
import { useIssuesView } from './view'

/** The words of each field, by the key of their message. */
export const fieldWords: Record<PlanField, string> = { status: 'status', assignee: 'person', reviewer: 'reviewer', priority: 'priority', estimate: 'days', due: 'due', cycle: 'cycle', project: 'project', labels: 'labels' }

export interface IssueKeys {
  find: (id: string) => Issue | undefined
  /** The ticked ones: a letter means all of them. */
  ticked?: (() => readonly string[]) | undefined
  /** Keys only one of the two has; `focused` is the issue they are about. */
  more?: ((focused: () => string | undefined) => Shortcut[]) | undefined
}

export function useIssueKeys(root: Readonly<Ref<HTMLElement | null>>, { find, ticked, more }: IssueKeys) {
  const { t } = useI18n()
  const view = useIssuesView()
  const pick = inject(quickPick, undefined)

  const elementOf = (id: string): HTMLElement | null => root.value?.querySelector<HTMLElement>(`[data-board-card="${CSS.escape(id)}"], [data-key="${CSS.escape(id)}"]`) ?? null
  /** The issue whose card or row has the focus; else the one that is open. */
  function focused(): string | undefined {
    const at = document.activeElement?.closest<HTMLElement>('[data-board-card], [data-key]')
    return (at && root.value?.contains(at) ? at.dataset['boardCard'] ?? at.dataset['key'] : undefined) ?? view.open ?? undefined
  }
  /** `asked`: this one, whatever is ticked. A letter means what the bar above the rows says is ticked, wherever the focus is. */
  function ask(field: PlanField, asked?: string): void {
    const many = asked === undefined ? ticked?.() ?? [] : []
    const id = asked ?? focused()
    const meant = (many.length > 0 ? many : id === undefined ? [] : [id]).flatMap((each) => find(each) ?? [])
    // Those it can be set for, as the bar over the ticked ones and the cells have it.
    const issues = meant.filter((issue) => lockedBy(field, issue) === undefined)
    if (issues.length === 0 && meant[0] !== undefined) return void toast({ message: t(`projects.refused.${lockedBy(field, meant[0])}`, { issue: meant[0].id }), variant: 'warning' })
    const element = (id === undefined ? null : elementOf(id)) ?? root.value
    if (issues.length > 0 && element) pick?.(field, issues, element)
  }
  /** Only to what is drawn: a folded column and one that shows its first cards keep the rest to themselves. */
  function step(by: 1 | -1): void {
    const id = focused()
    const ids = view.ids.filter((each) => elementOf(each) !== null)
    const at = id === undefined ? -1 : ids.indexOf(id)
    const next = ids[at < 0 ? 0 : Math.max(0, Math.min(at + by, ids.length - 1))]
    if (next !== undefined) goTo(next)
  }
  function goTo(id: string): void {
    const element = elementOf(id)
    const target = element?.querySelector<HTMLElement>('[data-board-open], [data-stop]') ?? (element && controlsIn(element)[0])
    // One that is gone, as the last report that was answered, leaves the list itself.
    ;(target ?? root.value)?.focus()
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  // Whoever went on with J in the open issue goes on from there when it closes, not from the one they came from.
  watch(() => view.open, async (now, before) => {
    if (now !== null || before === null) return
    await nextTick()
    const at = document.activeElement
    if (at === document.body || root.value?.contains(at)) goTo(before)
  }, { flush: 'post' })

  const byLetter = (): Shortcut[] => (Object.keys(letters) as LetterField[]).map((field) => ({ keys: letters[field], label: t(`projects.fields.${fieldWords[field]}`), run: () => ask(field) }))
  // The issue that stands open beside them answers to the same letters: on a card or a row they mean that one.
  useShortcuts(() => t('projects.nav.issues'), byLetter, { scope: root, listed: false })
  useShortcuts(() => t('projects.nav.issues'), () => [
    ...byLetter(),
    { keys: 'j', label: t('projects.board.next'), run: () => step(1), when: view.open === null, repeat: true },
    { keys: 'k', label: t('projects.board.previous'), run: () => step(-1), when: view.open === null, repeat: true },
    ...(more?.(focused) ?? []),
  ])
  return { ask }
}
