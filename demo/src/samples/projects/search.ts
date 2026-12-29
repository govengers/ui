// What the search finds, and where a pick leads. Every kind of record is asked for at the server and stands
// under its own heading, issues last: there are many, and they are found by the names of the others, too.
// Views and commands come from the shell.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { searchGroup, type PaletteGroup } from '../../../../ui/blocks/CommandPalette/palette'
import { matchOptions } from '../../../../ui/listbox'
import { issuesOf, to } from './areas'
import type { Directory } from './directory'
import { marks } from './marks'
import { useWords } from './words'
import { live } from './world'

/** Where a pick of each group leads; the keys are those of the groups. */
const ways = {
  project: (id) => to('timeline', { query: { project: id } }),
  phase: (id) => to('timeline', { query: { phase: id } }),
  gate: (id) => to('timeline', { query: { gate: id } }),
  cycle: (number) => to('cycle', { params: { number } }),
  person: issuesOf,
  issue: (id) => to('issue', { params: { id } }),
} satisfies Record<string, (id: string) => RouteLocationRaw | undefined>

export function useSearch(directory: Directory): { groups: ComputedRef<PaletteGroup[]>; go: (pick: { group: string; id: string }) => void } {
  const { t } = useI18n()
  const router = useRouter()
  const words = useWords(directory)
  return {
    groups: computed(() => [
      searchGroup({ key: 'project', label: t('projects.frame.projects'), icon: 'folder', target: live.projects, result: ({ id, name, leadName }) => ({ id, label: name, hint: leadName }) }),
      searchGroup({ key: 'phase', label: t('projects.frame.phases'), icon: 'chart-no-axes-gantt', target: live.phases, result: ({ id, name, projectName, start, end }) => ({ id, label: name, hint: projectName, detail: words.span(start, end) }) }),
      searchGroup({ key: 'gate', label: t('projects.frame.gates'), icon: 'diamond', target: live.gates, result: ({ id, name, projectName, date }) => ({ id, label: name, hint: projectName, detail: words.day(date) }) }),
      {
        key: 'cycle', label: t('projects.frame.cycles'), icon: 'refresh-cw',
        // A number is no text to search in, and there are few. The one that runs stands among the views.
        search: async (connection, text, signal) => {
          const { items } = await connection.query(live.cycles, { filter: { where: { field: 'state', op: 'ne', value: 'current' } } }, { signal })
          return matchOptions(items.map(({ number, start, end }) => ({ id: String(number), label: `${t('projects.fields.cycle')} ${number}`, detail: words.span(start, end) })), text)
        },
      },
      searchGroup({ key: 'person', label: t('projects.frame.people'), icon: 'user', target: live.people, result: ({ id, name, role }) => ({ id, label: name, hint: role }) }),
      searchGroup({
        key: 'issue', label: t('projects.frame.issues'), target: live.issues, limit: 6,
        result: ({ id, title, status, assignee, projectName, assigneeName }) => ({ id, label: `${id} ${title}`, hint: assignee === null ? undefined : directory.firstNameOf(assignee), detail: t(marks.status[status].word), icon: marks.status[status].icon, also: [projectName, assigneeName] }),
      }),
    ]),
    go({ group, id }) {
      const address = ways[group as keyof typeof ways]?.(id)
      if (address) void router.push(address)
    },
  }
}
