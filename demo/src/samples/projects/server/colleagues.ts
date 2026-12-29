// What colleagues do while somebody looks: not at random, but the one thing the day waits for.
import type { FakeEngine } from '../../../fake/engine'
import type { IssueRow, Shown, Tables } from '../model'
import { tasksIn, ticked } from '../rules/issues'
import { changeIssue, note } from './change'

const awaited = new WeakSet<IssueRow>()

/** Matteo is about to finish the antenna: then nothing holds the radio up any more. Once per start; `soon` is long enough to read the board, short enough to see it happen. */
export function finishAntenna({ context, step }: Pick<FakeEngine<Tables, Shown>, 'context' | 'step'>, soon = 20_000): void {
  const open = (): IssueRow | undefined => context.tables.issues.find(({ id, status }) => id === 'HW-88' && status === 'doing')
  const issue = open()
  if (issue === undefined || awaited.has(issue)) return
  awaited.add(issue)
  context.after(soon, () => void step(() => {
    const now = open()
    if (now === undefined) return
    // First the rest of what was to be done for it.
    let { text } = now
    for (const [at, task] of tasksIn(text).entries()) {
      if (task.done) continue
      text = ticked(text!, at, { ...task, done: true })!
      note(context, now.id, { change: { what: 'task', text: task.text, done: true } }, 'matteo')
    }
    context.update('issues', now.id, { text })
    changeIssue(context, now.id, { status: 'done' }, { by: 'matteo' })
    context.insert('notifications', { id: context.id(), kind: 'done', about: now.id, by: 'matteo', createdAt: context.now(), readAt: null })
  }))
}
