// What the application found out about a document, as one sentence each: for the pane beside the page
// and for the line over the buttons on a phone.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { IconName } from '../../../../../ui/Icon/icons'
import type { Id } from '../model/types'
import type { Check } from '../rules/checks'
import { useWords } from '../words'
import type { DeskItem } from '../world'

export function useCheckText(): (check: Check, names: Record<Id, string>) => string {
  const { t } = useI18n()
  const words = useWords()
  const text = (key: string, named: Record<string, unknown> = {}, n = 1): string => t(`documents.desk.checks.${key}`, named, n)
  return (check, names) => {
    switch (check.id) {
      case 'offer': return check.ok ? text('offerOk') : text('offer', { more: words.value.money(check.more ?? 0) })
      case 'account': return check.ok ? text('account', { n: check.count }, check.count) : text('accountOther')
      case 'order': return check.ok ? text('order', { document: names[check.document ?? ''] ?? check.document }) : text('orderUnknown')
      case 'usual': return text('usual')
      case 'once': return text('once')
    }
  }
}

/** What was billed beside what was offered, for one line of the invoice. */
export function useLineText(): (line: NonNullable<Check['lines']>[number]) => string {
  const { t } = useI18n()
  return ({ text, unit, billed, offered }) => t('documents.desk.checks.offerLine', { text, billed: `${billed} ${unit}`, offered: `${offered} ${unit}` })
}

/** `why`: the place that explains it, so that a phone says it without opening anything. */
export interface Finding { text: string; why?: string | undefined; icon: IconName; warns?: true }

/** The first thing to know before one decides; undefined for post that was read without a doubt. */
export function useFinding(item: () => DeskItem): ComputedRef<Finding | undefined> {
  const { t } = useI18n()
  const textOf = useCheckText()
  const lineOf = useLineText()
  return computed((): Finding | undefined => {
    const { checks, changes, document, names, task } = item()
    const failed = checks.find(({ ok }) => !ok)
    if (failed) return { text: textOf(failed, names), why: failed.lines?.[0] && lineOf(failed.lines[0]), icon: 'triangle-exclamation-point', warns: true }
    if (changes && changes.list.length > 0) return { text: t('documents.parts.changes.title', { n: changes.list.length, from: changes.from }, changes.list.length), icon: 'file-diff' }
    if (checks.length > 0) return { text: t('documents.desk.checks.allPassed', { n: checks.length }, checks.length), icon: 'check' }
    if (task !== 'file') return { text: t('documents.desk.details'), icon: 'info' }
    if (document.duplicateOf !== null) return { text: t('documents.desk.duplicate'), icon: 'triangle-exclamation-point', warns: true }
    const unsure = document.fields.filter((field) => field.unsure !== undefined)
    if (unsure.length === 0) return undefined
    return { text: unsure.length === 1 ? t('documents.desk.checkField', { field: t(`documents.words.field.${unsure[0]!.key}`) }) : t('documents.desk.row.unsure', { n: unsure.length }, unsure.length), icon: 'triangle-exclamation-point', warns: true }
  })
}
