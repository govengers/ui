// What colleagues do while somebody looks: not at random, but the one thing the day waits for.
import type { FakeEngine } from '../../../fake/engine'
import type { IssueRow, Shown, Tables } from '../model'
import { changeIssue } from './change'

const awaited = new WeakSet<IssueRow>()
/** Long enough to read the board, short enough to see it happen. */
const soon = 20_000

/** Matteo is about to finish the antenna: then nothing holds the radio up any more. Once per start. */
export function finishAntenna({ context, step }: Pick<FakeEngine<Tables, Shown>, 'context' | 'step'>): void {
  const open = (): IssueRow | undefined => context.tables.issues.find(({ id, status }) => id === 'HW-88' && status === 'doing')
  const issue = open()
  if (issue === undefined || awaited.has(issue)) return
  awaited.add(issue)
  context.after(soon, () => void step(() => {
    const now = open()
    if (now === undefined) return
    changeIssue(context, now.id, { status: 'done' }, { by: 'matteo' })
    context.insert('notifications', { id: context.id(), title: `${now.id} ${now.title} is done`, body: null, route: `/issues/${now.id}`, by: 'matteo', createdAt: context.now(), readAt: null })
  }))
}
