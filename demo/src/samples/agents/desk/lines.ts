// What a row of the Desk says: a sentence for what is needed or happening, who, and until when.
import { useI18n } from 'vue-i18n'
import type { ListItem } from '../../../../../ui/ItemList/items'
import { useWords } from '../parts/words'
import type { Desk, DeskRow } from '../rules/desk'

export function useDeskLines(): (row: DeskRow, group: keyof Desk) => ListItem {
  const { t } = useI18n()
  const { euro, due, isUrgent, time, when } = useWords()
  return ({ key: id, title, agent, amount, request, run }, group) => {
    if (group === 'yours') {
      return {
        id, title, text: run.state === 'stuck' ? t('agents.desk.stuck', { agent: agent.name }) : agent.name, ...(amount === null ? {} : { end: euro(amount) }),
        ...(request?.due ? { note: due(request.due), ...(isUrgent(request.due) ? { tone: 'warning' as const } : {}) } : {}),
      }
    }
    if (group === 'working') return { id, title, text: run.line, note: run.progress ? t('agents.desk.of', run.progress) : time(run.startedAt) }
    // That it went well is the rule; what else became of it is said.
    return { id, title, end: when(run.since), unread: false, ...(run.state === 'done' ? {} : { text: run.line }) }
  }
}
