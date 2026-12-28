// The groups of the list: which one an issue is in, what they are called and in which order they stand,
// and what an issue becomes that is put into one, by hand or as a new one.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TableGroup, TableKey } from '../../../../../ui/Table/Table.vue'
import type { IssuePatch } from '../commands'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import { flow, priorities, statuses, type Issue, type Priority, type Status } from '../model'
import { useIssuesView } from './view'

/** The key of the group without a value: nobody, no project, no cycle. */
const none = '-'

export interface Groups {
  groupOf: (issue: Issue) => TableKey
  /** undefined: the list has none. */
  groups: ComputedRef<TableGroup[] | undefined>
  patchOf: (key: TableKey) => IssuePatch
}

export function useGroups(issues: ComputedRef<readonly Issue[]>): Groups {
  const { t } = useI18n()
  const view = useIssuesView()
  const { people, projects } = useDirectory()
  const groupOf = (issue: Issue): TableKey => (view.by === 'none' ? none : issue[view.by] ?? none)

  /** All there could be, in their order; `always` for those that stand there without an issue, too. */
  const every = computed((): (TableGroup & { always?: boolean })[] => {
    switch (view.by) {
      case 'status': return statuses.map((key) => ({ key, label: t(marks.status[key].word), always: view.hasBoard && (flow as readonly Status[]).includes(key) }))
      // Whoever plans looks first at what nobody has.
      case 'assignee': return [{ key: none, label: t('projects.fields.nobody') }, ...people.value.map(({ id, name }) => ({ key: id, label: name }))]
      case 'project': return [...projects.value.map(({ id, name }) => ({ key: id, label: name })), { key: none, label: t('projects.fields.noProject') }]
      case 'priority': return priorities.map((key) => ({ key, label: t(marks.priority[key].word) }))
      case 'cycle': return [...Object.values(view.cycles).filter((number) => number !== null).map((number) => ({ key: number, label: t('projects.board.cycle', { number }), always: true })), { key: none, label: t('projects.fields.noCycle') }]
      default: return []
    }
  })
  return {
    groupOf,
    groups: computed(() => {
      if (view.by === 'none') return undefined
      const used = new Set(issues.value.map(groupOf))
      return used.size === 0 ? [] : every.value.filter(({ key, always }) => always === true || used.has(key)).map((group) => ({ ...group, count: issues.value.filter((issue) => groupOf(issue) === group.key).length }))
    }),
    patchOf(key) {
      switch (view.by) {
        case 'none': return {}
        case 'status': return { status: key as Status }
        case 'priority': return { priority: key as Priority }
        case 'cycle': return { cycle: key === none ? null : Number(key) }
        default: return { [view.by]: key === none ? null : String(key) }
      }
    },
  }
}
