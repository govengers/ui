// A decision about a report goes out at once and can be taken back: the toast and Ctrl or Cmd with Z do it.
// Back is the opposite call with what stood there before, and only while nobody else has decided since.
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
// In a project: import { calls, live, type Feedback, type FeedbackStatus, type UpdateFeedback } from '@/api/api'
import { calls, live, type Feedback, type FeedbackStatus, type UpdateFeedback } from '@/fake/api'
import { useUndo } from '../../ui/undo'
import { shortOf } from './reports'

export interface Decisions {
  /** Answers true when it went through; a refusal is said in a toast. `undone` runs once it was taken back. */
  decide(report: Feedback, status: FeedbackStatus, doneIn: string, undone: () => void): Promise<boolean>
  update(id: string, body: UpdateFeedback): Promise<Feedback>
}

export function useDecisions(): Decisions {
  const { t } = useI18n({ useScope: 'global' })
  const connection = useLiveConnection()
  const { change } = useUndo()
  const update = (id: string, body: UpdateFeedback): Promise<Feedback> => connection.value.call(calls.updateFeedback, { id }, body)
  return {
    update,
    decide({ id, text, status: was, doneIn: wasIn }, status, doneIn, undone) {
      const what = shortOf(text)
      return change({
        text: t(`feedback.became.${status}`, { what }),
        undone: t('feedback.undone', { what }),
        failed: t('feedback.notChanged', { what }),
        do: () => update(id, { status, doneIn }),
        async undo() {
          const { items: [now] } = await connection.value.query(live.feedback, { filter: { where: { field: 'id', op: 'eq', value: id } }, limit: 1 })
          if (now !== undefined && now.status !== status) throw Object.assign(new Error(t('feedback.movedOn', { status: t(`feedback.status.${now.status}`) })), { status: 409 })
          await update(id, { status: was, doneIn: wasIn })
          undone()
        },
      })
    },
  }
}
