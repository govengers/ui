// An issue as a row of the lists beside a cycle: what it is, how long it takes, whose it is, and what
// speaks for or against leaving it: what it waits for, and until when it is due.
import { useI18n } from 'vue-i18n'
import type { ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { useDirectory } from '../directory'
import { useOpening } from '../issue/opening'
import type { Issue, Priority } from '../model'
import { useWords } from '../words'

export interface IssueItem extends ListItem { priority: Priority }

export function useIssueItems(): (issue: Issue, note?: string) => IssueItem {
  const { t } = useI18n()
  const { firstNameOf } = useDirectory()
  const words = useWords()
  const { to } = useOpening()
  return (issue, note) => {
    const { id, title, estimate, assignee, waitsFor, due, finished, priority } = issue
    const isDue = due !== null && finished === null
    return {
      id, title, priority,
      to: to(id),
      end: estimate === null ? t('projects.noEstimate') : words.days(estimate),
      text: [id, firstNameOf(assignee)].filter(Boolean).join(', '),
      note: note ?? ([waitsFor.length > 0 ? t('projects.cycle.waits', { others: waitsFor.join(', ') }) : '', isDue ? t('projects.today.due', { day: words.day(due) }) : ''].filter(Boolean).join(', ') || undefined),
      tone: note === undefined && (waitsFor.length > 0 || (isDue && due <= words.today.value)) ? 'warning' : undefined,
    }
  }
}
