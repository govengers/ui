// The activity of a run in the reader's language, for its own page and for the glance in the Fleet.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Run } from '../model'
import { useWords } from '../parts/words'
import { useStore } from '../store'
import { entriesOf, type RunEntry } from './entries'

export function useEntries(run: () => Run): ComputedRef<RunEntry[]> {
  const { t } = useI18n()
  const { state, lostSince } = useStore()
  const { time } = useWords()
  return computed(() => entriesOf(state.value, run(), {
    told: t('agents.run.told'), whole: t('agents.run.whole'), changed: t('agents.run.changedLines'),
    tests: (passed, failed) => (failed > 0 ? t('agents.run.failedOf', { failed, of: passed + failed }) : t('agents.run.passedAll', { n: passed })),
    lines: (added, removed) => `+${added} -${removed}`,
    line: ({ text, result }) => (result ? `${text}: ${t(`agents.run.${result}`)}` : text), of: (done, of) => t('agents.desk.of', { done, of }),
    lastSeen: lostSince.value === null ? undefined : t('agents.run.lastSeen', { time: time(lostSince.value) }),
  }))
}
