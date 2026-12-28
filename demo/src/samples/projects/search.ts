// What the search finds, and where a pick leads. Every kind of record is asked for at the server and stands
// under its own heading; views and commands come from the shell.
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
  issue: (id) => to('issue', { params: { id } }),
  project: (id) => to('timeline', { query: { project: id } }),
  phase: (id) => to('timeline', { query: { phase: id } }),
  gate: (id) => to('timeline', { query: { gate: id } }),
  cycle: (number) => to('cycle', { params: { number } }),
  person: issuesOf,
} satisfies Record<string, (id: string) => RouteLocationRaw | undefined>

export function useSearch(directory: Directory): { groups: ComputedRef<PaletteGroup[]>; go: (pick: { group: string; id: string }) => void } {
  const { t } = useI18n()
  const router = useRouter()
  const words = useWords(directory)
  return {
    groups: computed(() => [
      searchGroup({ key: 'issue', label: t('projects.frame.issues'), target: live.issues, limit: 6, result: ({ id, title, status, projectName, assigneeName }) => ({ id, label: `${id} ${title}`, detail: t(marks.status[status].word), icon: marks.status[status].icon, also: [projectName, assigneeName] }) }),
      searchGroup({ key: 'project', label: t('projects.frame.projects'), target: live.projects, result: ({ id, name, leadName }) => ({ id, label: name, hint: leadName }) }),
      searchGroup({ key: 'phase', label: t('projects.frame.phases'), target: live.phases, result: ({ id, name, projectName, start, end }) => ({ id, label: name, hint: projectName, detail: words.span(start, end) }) }),
      searchGroup({ key: 'gate', label: t('projects.frame.gates'), target: live.gates, result: ({ id, name, projectName, date }) => ({ id, label: name, hint: projectName, detail: words.day(date), icon: 'diamond' }) }),
      {
        key: 'cycle', label: t('projects.frame.cycles'),
        // A number is no text to search in, and there are few. The one that runs stands among the views.
        search: async (connection, text, signal) => {
          const { items } = await connection.query(live.cycles, { filter: { where: { field: 'state', op: 'ne', value: 'current' } } }, { signal })
          return matchOptions(items.map(({ number, start, end }) => ({ id: String(number), label: `${t('projects.fields.cycle')} ${number}`, detail: words.span(start, end) })), text)
        },
      },
      searchGroup({ key: 'person', label: t('projects.frame.people'), target: live.people, result: ({ id, name, role }) => ({ id, label: name, hint: role }) }),
    ]),
    go({ group, id }) {
      const address = ways[group as keyof typeof ways]?.(id)
      if (address) void router.push(address)
    },
  }
}
