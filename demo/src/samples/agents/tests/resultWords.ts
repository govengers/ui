// What an agent answers to a case, in the words of its set: an amount that was paid or released, or the
// section of a manual the answer stands on.
import { useI18n } from 'vue-i18n'
import { isTerms, numberOf, sections } from '../data/questionCases'
import type { TestSet } from '../model'
import { useWords } from '../parts/words'
import type { Result } from '../rules/tests'

type Measure = TestSet['measure']

export function useResultWords() {
  const { t } = useI18n()
  const { euro } = useWords()
  const section = (value: number): string => t(isTerms(value) ? 'agents.test.section.terms' : 'agents.test.section.manual', { n: numberOf(value) })
  return {
    /** What it comes to: the amount, the section, or that a person has to say. */
    amount(measure: Measure, value: number): string {
      if (measure === 'section') return value === 0 ? t('agents.test.nobody.section') : section(value)
      return measure === 'released' && value === 0 ? t('agents.test.nobody.released') : euro(value)
    },
    /** How it came about, where the amount does not say it. */
    how: (measure: Measure, result: Result): string => (measure === 'section' || (measure === 'released' && result.asked) ? '' : t(result.asked ? 'agents.test.asked' : 'agents.test.alone')),
    sections: () => [{ value: 0, label: t('agents.test.nobody.section') }, ...Object.entries(sections).map(([value, name]) => ({ value: Number(value), label: `${section(Number(value))}, ${name}` }))],
  }
}
