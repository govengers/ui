// What a draft changes, in words: for the row that was changed, for the sheet with all of it, for the question
// before it goes live.
import { useI18n } from 'vue-i18n'
import type { DiffField } from '../../../../../ui/blocks/Diff/DiffFields.vue'
import type { Agent, ToolRule } from '../model'
import { useWords } from '../parts/words'
import type { SetupChange } from '../rules/changes'
import { minute } from '../rules/time'

export function useChangeWords() {
  const { t } = useI18n()
  const { euro, number, span } = useWords()

  function ruleWords(tool: ToolRule): string {
    if (tool.mode !== 'alone') return t(`agents.agent.rule.${tool.mode}`)
    if (!tool.money) return t('agents.agent.rule.alone')
    return tool.upTo === null ? t('agents.agent.rule.any') : t('agents.agent.rule.upTo', { amount: euro(tool.upTo) })
  }
  const limitWords = (field: 'perRun' | 'minutes' | 'sameStep', value: number | null): string =>
    value === null ? t('agents.agent.limit.none') : field === 'perRun' ? euro(value) : field === 'minutes' ? span(value * minute) : t('agents.agent.limit.timesValue', { n: number(value) }, value)
  function fieldOf(change: SetupChange): DiffField | null {
    if (change.kind === 'tool') return { key: change.tool.id, label: change.tool.name, before: change.before && ruleWords(change.before), after: ruleWords(change.tool) }
    if (change.kind === 'text') return null
    const { field, before, after } = change
    if (field === 'model') return { key: field, label: t('agents.agent.model.title'), before: t(`agents.agent.model.${String(before)}`), after: t(`agents.agent.model.${String(after)}`) }
    return { key: field, label: t(`agents.agent.limit.${field}`), before: limitWords(field, before as number | null), after: limitWords(field, after as number | null) }
  }
  /** The two sides of a draft. */
  const sidesOf = ({ live }: Pick<Agent, 'live'>): { before: string; after: string } => ({ before: live === 0 ? t('agents.agent.nothingBefore') : t('agents.agent.version', { n: live }), after: t('agents.agent.draft', { n: live + 1 }) })
  return { ruleWords, limitWords, sidesOf, fieldsOf: (changes: readonly SetupChange[]): DiffField[] => changes.flatMap((change) => fieldOf(change) ?? []) }
}
