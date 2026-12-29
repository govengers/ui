// What can be done with an issue as a whole, for the head of its page and the foot of the pane: the one
// next step, what the reviewer or whoever accepts reports may answer instead, and the rest in a menu.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import { useSteady, type Steady } from '../../../../../ui/steady'
import { toast } from '../../../../../ui/Toast/toast'
import { to } from '../areas'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import { useAsked } from '../parts/asked'
import { nextStep } from '../parts/step'
import type { IssueRecord } from '../server/reads'
import { sends, type Pending, type Talk } from './talk'

export interface IssueActions {
  /** With `primary` the next step, where it is this person's; an own review and a report have a second answer beside it. */
  actions: ComputedRef<PageAction[]>
  /** For the box they stand in: a press meant for one never runs the next. */
  steady: Steady
}

export function useIssueActions(record: () => IssueRecord | undefined, talk: Talk, done: { deleted: () => void; /** A report was accepted or declined. */ answered?: () => void }): IssueActions {
  const { t, locale } = useI18n()
  const issue = (): Issue | undefined => record()?.issue
  const asked = useAsked(record)
  const listed = (ids: readonly string[]): string => new Intl.ListFormat(locale.value).format(ids)
  const router = useRouter()
  const { me, firstNameOf } = useDirectory()
  const { updateIssue, acceptIssue, approveReview, requestChanges, declineIssue, deleteIssue } = useCommands()

  const step = computed(() => { const now = issue(); return now && nextStep(now, me.value?.id) })
  /** The step is this person's to take: what a colleague works on is handed over by the colleague. */
  const isMine = computed(() => {
    const assignee = issue()?.assignee ?? null
    return step.value !== undefined && step.value.word !== 'reopen' && (step.value.action !== 'updateIssue' || assignee === null || assignee === me.value?.id)
  })
  async function go(): Promise<void> {
    const now = issue()
    if (now === undefined || step.value === undefined || talk.of(now.id).sending !== undefined) return
    // It may be begun all the same: a part of it often can. But not by mistake.
    if (step.value.word === 'start' && now.waitsFor.length > 0) {
      toast({ message: t('projects.issue.stillWaits', { id: now.id, others: listed(now.waitsFor) }), variant: 'warning', action: { label: t('projects.issue.startAnyway'), run: () => void updateIssue(now, { status: 'doing' }) } })
      return
    }
    const { action, to: status } = step.value
    if (action === 'approveReview') await answer(now, action, (word) => approveReview(now, word))
    else if (action === 'acceptIssue') { if (talk.isPlanned(now.id)) await answer(now, action, (text) => acceptIssue(now, { ...talk.of(now.id).given!, text }), done.answered) }
    else await sends(talk.of(now.id), action, () => updateIssue(now, { status }))
  }
  /** An answer takes the word along at once: what is written meanwhile is the next one. A refused answer puts it back in front of that, and is still the one that was chosen. */
  async function answer(now: Issue, action: string, send: (word: string) => Promise<unknown>, then?: () => void, pending?: Pending): Promise<void> {
    const begun = talk.of(now.id)
    const { word } = begun
    const at = asked.value?.at
    begun.word = ''
    begun.pending = undefined
    if (await sends(begun, action, () => send(word.trim())) !== undefined) {
      begun.sent = { word, pending, at }
      return then?.()
    }
    begun.pending = pending
    begun.word = [word, begun.word].filter((part) => part.trim() !== '').join('\n\n')
  }
  /** An answer that needs a word. While it waits for that the field is the next step: the buttons keep their places, and none of them stands out. */
  const withWord = (now: Issue, action: string, asks: () => string, send: (word: string, options?: { onFailure: 'throw' }) => Promise<unknown>, then?: () => void) => (): void => {
    const begun = talk.of(now.id)
    if (begun.sending !== undefined) return
    const pending: Pending = { key: action, action, asks, send: async (said) => { await send(said, { onFailure: 'throw' }); then?.() } }
    if (begun.word.trim() !== '') return void answer(now, action, send, then, pending)
    talk.ask(now.id, pending)
  }
  async function copyLink(id: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(new URL(router.resolve(to('issue', { params: { id } })!).href, window.location.href).href)
      toast({ message: t('projects.issue.linkCopied', { id }) })
    } catch {
      toast({ message: t('projects.issue.linkFailed'), variant: 'danger' })
    }
  }
  async function remove(now: Issue): Promise<void> {
    if (await deleteIssue(now) !== undefined) done.deleted()
  }

  return {
    // The next step stands where the last one stood, and in a pane the next issue does.
    steady: useSteady(() => { const now = issue(); return now && `${now.id} ${step.value?.word} ${talk.of(now.id).pending?.key ?? ''}` }),
    actions: computed(() => {
      const now = issue()
      if (now === undefined) return []
      const begun = talk.of(now.id)
      if (begun.editing !== null) return []
      const runs = (action: string): { action: string; loading: boolean } => ({ action, loading: begun.sending === action })
      return [
        ...(step.value?.action === 'approveReview' ? [{ label: t('projects.request.changes'), also: true, ...runs('requestChanges'), run: withWord(now, 'requestChanges', () => t('projects.request.changesMissing', { name: firstNameOf(now.assignee) }), (word, options) => requestChanges(now, word, options)) }] : []),
        ...(now.status === 'triage' ? [{ label: t('projects.request.decline'), also: true, ...runs('declineIssue'), run: withWord(now, 'declineIssue', () => t('projects.request.declineMissing'), (word, options) => declineIssue(now, word, options), done.answered) }] : []),
        { label: t('projects.issue.edit'), icon: 'pencil', run: () => { begun.editing = 'text' } },
        { label: t('projects.issue.copyLink'), icon: 'link', folded: true, run: () => void copyLink(now.id) },
        { label: t('projects.issue.delete'), icon: 'trash', danger: true, action: 'deleteIssue', run: () => void remove(now) },
        ...(step.value ? [{ label: t(`projects.issue.${step.value.word}`), primary: isMine.value, quiet: begun.pending !== undefined, ...runs(step.value.action), run: () => void go() }] : []),
      ]
    }),
  }
}
