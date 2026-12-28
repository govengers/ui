// What the page of issues shows, and all of it in the address: which issues, as a board or a list,
// searched and narrowed by what, in which groups and order, and the one that is open. Board and list
// read it from here, so that a change of layout keeps everything else.
import { computed, inject, provide, reactive, ref, watch, type InjectionKey } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import { useLive } from '@/api/vue'
import { textIn, useAddress } from '../../../../../ui/address'
import { chipText, fromQuery, toFilterDocument, type FacetClause, type FacetDefinition } from '../../../../../ui/blocks/FacetFilter/facets'
import { parseSort, sortTerms } from '../../../../../ui/blocks/SearchTable/searchTable'
import type { TableSort } from '../../../../../ui/Table/Table.vue'
import { useTab } from '../../../../../ui/Tabs/tabs'
import type { Condition } from '../../../fake/world'
import { to as page } from '../areas'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import { priorities, signs, teams, type Issue } from '../model'
import type { IssueTab } from '../server/reads'
import { live } from '../world'

export const tabs = ['current', 'next', 'backlog', 'triage', 'open'] as const satisfies readonly IssueTab[]
/** The first one a tab has is how it begins. */
export const groupings = ['status', 'none', 'assignee', 'project', 'priority', 'cycle'] as const
export type Grouping = (typeof groupings)[number]
export interface IssueFilter { where?: { and: Condition<keyof Issue & string>[] }; search?: string }

/** Which issues each tab is about. */
const about: Record<IssueTab, Condition<keyof Issue & string>> = {
  current: { field: 'cycleState', op: 'eq', value: 'current' },
  next: { field: 'cycleState', op: 'eq', value: 'next' },
  backlog: { field: 'status', op: 'eq', value: 'backlog' },
  triage: { field: 'status', op: 'eq', value: 'triage' },
  open: { field: 'status', op: 'notIn', value: ['done', 'cancelled'] },
}

function createView() {
  const { t, locale } = useI18n()
  const { nameOf, projectOf } = useDirectory()
  const { query, write } = useAddress()
  const text = (key: string): string | undefined => textIn(query.value, key)

  const tab = useTab('tab', tabs)
  /** Only what is planned has a way through columns. */
  const hasBoard = computed(() => tab.value === 'current' || tab.value === 'next')
  const counts = useLive(live.issueCounts)
  const cycles = computed(() => counts.data.value?.cycles ?? { current: null, next: null })
  const layout = computed({
    get: () => (hasBoard.value && text('layout') !== 'list' ? 'board' as const : 'list' as const),
    set: (value) => write({ layout: value === 'list' ? 'list' : undefined }),
  })
  /** What the tab says about each of its issues is no group, and a report has nothing yet to be grouped by. */
  const offered = computed(() => (tab.value === 'triage' ? ['none' as const] : groupings).filter((grouping) => (grouping === 'cycle' ? tab.value === 'open' : grouping !== 'status' || hasBoard.value || tab.value === 'open')))
  const by = computed({
    get: (): Grouping => offered.value.find((grouping) => grouping === text('by')) ?? offered.value[0]!,
    set: (value) => write({ by: value === offered.value[0] ? undefined : value }),
  })
  const sort = computed({ get: (): TableSort | null => parseSort(text('sort')), set: (value) => write({ sort: sortTerms(value)?.[0] }) })

  const facets = computed((): FacetDefinition[] => [
    { key: 'team', label: t('projects.fields.team'), values: teams.map((value) => ({ value, label: t(`projects.teams.${value}`) })) },
    { key: 'assignee', label: t('projects.fields.person'), labelOf: (id) => ({ label: nameOf(id), avatar: true }) },
    { key: 'signs', label: t('projects.board.attention'), array: true, values: signs.map((value) => ({ value, label: t(`projects.board.${value}`) })) },
    { key: 'project', label: t('projects.fields.project'), labelOf: projectOf },
    { key: 'priority', label: t('projects.fields.priority'), values: priorities.map((value) => ({ value, label: t(marks.priority[value].word), icon: marks.priority[value].icon })) },
    { key: 'labels', label: t('projects.fields.labels'), array: true },
  ])
  const clauses = ref<FacetClause[]>(fromQuery(query.value, facets.value))

  // The box takes every key, the list is asked when somebody pauses.
  const search = computed(() => text('search') ?? '')
  const typed = ref(search.value)
  let pause: ReturnType<typeof setTimeout> | undefined
  watch(typed, (now) => {
    clearTimeout(pause)
    pause = setTimeout(() => write({ search: now.trim() || undefined }), 200)
  })
  watch(search, (now) => { if (now !== typed.value.trim()) typed.value = now })

  /** The tab alone, for the counts beside the filters. */
  const base = computed((): IssueFilter => ({ where: { and: [about[tab.value]] } }))
  const filter = computed(() => toFilterDocument(clauses.value, { base: base.value, search: search.value, facets: facets.value }) as IssueFilter)

  const open = ref<string | null>(null)
  const asPage = ref(false)
  const to = (id: string): RouteLocationRaw => (asPage.value ? page('issue', { params: { id } })! : { query: { ...query.value, item: id }, replace: open.value !== null })

  return reactive({
    tab, counts: counts.data, cycles,
    /** The number of the cycle this tab is about. */
    cycle: computed(() => (tab.value === 'current' || tab.value === 'next' ? cycles.value[tab.value] : null)),
    hasBoard, layout, by, groupings: offered, sort, facets, clauses, search, typed, base, filter,
    /** The issue beside the board or the list. */
    open,
    /** On a phone an issue is a page of its own, not a pane. */
    asPage,
    /** The address with this issue open; going from one to the next is no step for Back. */
    to,
    /** The issues on the screen in their order: what J and K go through. */
    ids: [] as string[],
    narrowed: computed(() => clauses.value.length > 0 || search.value !== ''),
    /** By what, in words, where nothing is left. */
    narrowedBy: computed(() => clauses.value.flatMap((clause) => { const facet = facets.value.find(({ key }) => key === clause.key); return facet ? [chipText(facet, clause, t, locale.value)] : [] })),
    clear() {
      clauses.value = []
      typed.value = ''
      write({ search: undefined })
    },
  })
}
export type IssuesView = ReturnType<typeof createView>

const key: InjectionKey<IssuesView> = Symbol('issues')
export function provideIssuesView(): IssuesView {
  const view = createView()
  provide(key, view)
  return view
}
export function useIssuesView(): IssuesView {
  const view = inject(key, undefined)
  if (view === undefined) throw new Error('useIssuesView() found none: it is for the parts of Issues.vue')
  return view
}
