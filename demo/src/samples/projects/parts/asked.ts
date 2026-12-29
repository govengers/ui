// What an issue asks of the person who looks at it, in words: the same on Today, on its page and beside the
// board. It stands on top there, so that nobody looks for the question at the end of a history.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDirectory } from '../directory'
import { asksOf, type Ask } from '../rules/today'
import type { IssueRecord } from '../server/reads'

/** Who asks for what, since when, and what they wrote about it. */
export interface Asked { by: string; at: string; says: string; text?: string | undefined }

/** `kind` for one of several; else the first thing it asks. `told` are the entries a history beside it leaves out. */
export function useAsked(record: () => IssueRecord | undefined, kind?: Ask['kind']): ComputedRef<(Asked & Pick<Ask, 'kind' | 'told'>) | undefined> {
  const { t } = useI18n()
  const { me, firstNameOf } = useDirectory()
  return computed(() => {
    const now = record()
    if (now === undefined || me.value === undefined) return undefined
    const ask = asksOf({ issue: now.issue, entries: now.entries, person: me.value }).find((each) => kind === undefined || each.kind === kind)
    return ask && { ...ask, says: t(`projects.today.${ask.kind}`, { name: firstNameOf(ask.by) }) }
  })
}
