// A new issue as the place asks for where it is written: what the tab and the filter narrow by, it gets,
// for otherwise it would be gone from sight at once.
import { useCommands, type NewIssue } from '../commands'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import { useIssuesView } from './view'

export function useNewHere() {
  const view = useIssuesView()
  const { person, me } = useDirectory()
  const { createIssue } = useCommands()

  /** The one value the filter allows for a field; undefined when it allows several or all. */
  const only = (key: string): string | undefined => view.clauses.find((clause) => clause.key === key && clause.values.length === 1 && !clause.negate)?.values[0]

  /** `given` is what its column or its group says. */
  return (title: string, given: Partial<NewIssue> = {}): Promise<unknown> => {
    const assignee = given.assignee === undefined ? only('assignee') : given.assignee
    const label = only('labels')
    return createIssue({
      title, team: person(assignee)?.team ?? only('team') as Issue['team'] | undefined ?? me.value?.team ?? 'FW',
      ...(assignee == null ? {} : { assignee }), ...(only('project') === undefined ? {} : { project: only('project')! }),
      ...(only('priority') === undefined ? {} : { priority: only('priority') as Issue['priority'] }), ...(label === undefined ? {} : { labels: [label] }),
      ...(view.tab === 'triage' ? { status: 'triage' } : {}), ...(view.cycle === null ? {} : { cycle: view.cycle }), ...given,
    }, { onFailure: 'throw' })
  }
}
