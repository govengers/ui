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
import { nextStep } from '../parts/step'
import type { Talk } from './talk'

export interface IssueActions {
  /** With `primary` the next step, where it is this person's; an own review and a report have a second answer beside it. */
  actions: ComputedRef<PageAction[]>
  /** For the box they stand in: a press meant for one never runs the next. */
  steady: Steady
}

export function useIssueActions(issue: () => Issue | undefined, talk: Talk, done: { deleted: () => void; /** A report was accepted or declined. */ answered?: () => void }): IssueActions {
  const { t, locale } = useI18n()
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
    if (now === undefined || step.value === undefined) return
    // It may be begun all the same: a part of it often can. But not by mistake.
    if (step.value.word === 'start' && now.waitsFor.length > 0) {
      toast({ message: t('projects.issue.stillWaits', { id: now.id, others: listed(now.waitsFor) }), variant: 'warning', action: { label: t('projects.issue.startAnyway'), run: () => void updateIssue(now, { status: 'doing' }) } })
      return
    }
    if (step.value.action === 'approveReview') await answer(() => approveReview(now, talk.word.trim()))
    else if (step.value.action === 'acceptIssue') { if (talk.given) await answer(() => acceptIssue(now, { ...talk.given!, text: talk.word.trim() }), done.answered) }
    else await updateIssue(now, { status: step.value.to })
  }
  /** An answer takes the word along; a refused one leaves it where it is. */
  async function answer(send: () => Promise<unknown>, then?: () => void): Promise<void> {
    if (await send() === undefined) return
    talk.word = ''
    then?.()
  }
  const withWord = (action: string, asks: string, send: (word: string, options?: { onFailure: 'throw' }) => Promise<unknown>, then?: () => void) => (): void => {
    const word = talk.word.trim()
    if (word !== '') return void answer(() => send(word), then)
    talk.ask({ action, asks, send: async (said) => { await send(said, { onFailure: 'throw' }); then?.() } })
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
    steady: useSteady(() => { const now = issue(); return now && `${now.id} ${step.value?.word}` }),
    actions: computed(() => {
      const now = issue()
      if (now === undefined || talk.editing !== null) return []
      return [
        ...(step.value?.action === 'approveReview' ? [{ label: t('projects.request.changes'), action: 'requestChanges', run: withWord('requestChanges', t('projects.request.changesMissing', { name: firstNameOf(now.assignee) }), (word, options) => requestChanges(now, word, options)) }] : []),
        ...(now.status === 'triage' ? [{ label: t('projects.request.decline'), action: 'declineIssue', run: withWord('declineIssue', t('projects.request.declineMissing'), (word, options) => declineIssue(now, word, options), done.answered) }] : []),
        { label: t('projects.issue.edit'), icon: 'pencil', run: () => { talk.editing = 'text' } },
        { label: t('projects.issue.copyLink'), icon: 'link', folded: true, run: () => void copyLink(now.id) },
        { label: t('projects.issue.delete'), icon: 'trash', danger: true, action: 'deleteIssue', run: () => void remove(now) },
        ...(step.value ? [{ label: t(`projects.issue.${step.value.word}`), primary: isMine.value, action: step.value.action, run: () => void go() }] : []),
      ]
    }),
  }
}
