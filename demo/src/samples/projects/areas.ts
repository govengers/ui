// The views of Lathwork, in the order of the navigation. A view without `component` does not exist
// yet: it has no route, and `to()` answers undefined, so nothing links to it. To add one, name its
// component here; navigation, keys, palette and links follow.
import type { Component } from 'vue'
import type { LocationQueryRaw, RouteLocationNormalized, RouteLocationRaw, RouteParamsRaw, RouteRecordRaw } from 'vue-router'
import type { IconName } from '../../../../ui/Icon/icons'

type Load = () => Promise<{ default: Component }>
export interface Area {
  name: 'today' | 'issues' | 'cycle' | 'timeline' | 'workload' | 'flow'
  icon: IconName
  /** Goes there after G. */
  key: 't' | 'i' | 'c' | 'l' | 'w' | 'f'
  path: string
  component?: Load
  /** What the document is called, where the name of the area does not tell two of them apart. */
  title?: (route: RouteLocationNormalized) => string
  /** A record below its list, so that the area stays marked. */
  record?: { name: string; path: string; component?: Load }
}

export const areas: readonly Area[] = [
  { name: 'today', icon: 'inbox', key: 't', path: '/', component: () => import('./Today.vue') },
  // The board, and the list under ?layout=list.
  { name: 'issues', icon: 'list-checks', key: 'i', path: '/issues', component: () => import('./Issues.vue'), record: { name: 'issue', path: ':id', component: () => import('./Issue.vue') } },
  { name: 'cycle', icon: 'refresh-cw', key: 'c', path: '/cycles/:number(\\d+)?', title: ({ params }) => (params['number'] ? 'projects.board.cycle' : 'projects.nav.cycle'), component: () => import('./Cycle.vue') },
  { name: 'timeline', icon: 'chart-no-axes-gantt', key: 'l', path: '/timeline', component: () => import('./Timeline.vue') },
  { name: 'workload', icon: 'users', key: 'w', path: '/workload', component: () => import('./Workload.vue') },
  { name: 'flow', icon: 'chart-column', key: 'f', path: '/reports/flow', component: () => import('./Flow.vue') },
]

/** The areas that can be opened. */
export const open = areas.filter((area) => area.component !== undefined)

export const routes: RouteRecordRaw[] = areas.flatMap(({ name, path, component, record, title }): RouteRecordRaw[] => {
  const own = component && { name, component, meta: { title: title ?? `projects.nav.${name}` } }
  if (record?.component === undefined) return own ? [{ path, props: true, ...own }] : []
  return [{ path, children: [...(own ? [{ path: '', ...own }] : []), { path: record.path, name: record.name, component: record.component, props: true }] }]
})

const known = new Set(routes.flatMap((route) => [route, ...(route.children ?? [])]).map(({ name }) => name))
/** The address of a view, or undefined while there is none: a link takes it only when it is there. */
export function to(name: Area['name'] | 'issue', { params, query }: { params?: RouteParamsRaw; query?: LocationQueryRaw } = {}): RouteLocationRaw | undefined {
  return known.has(name) ? { name, ...(params ? { params } : {}), ...(query ? { query } : {}) } : undefined
}

/** Everything somebody still has to do, also what is in no cycle. */
export const issuesOf = (person: string): RouteLocationRaw | undefined => to('issues', { query: { tab: 'open', assignee: person } })

const paths = routes.flatMap(({ path, children }) => (children ?? [{ path: '' }]).map((child) => new RegExp(`^${[path, child.path].filter(Boolean).join('/').replace(/\/:\w+(\(.*?\))?\??/g, '/[^/]+')}$`)))
/** An address that comes with the data (a notification): null while its view does not exist. */
export const reachable = (address: string | null): string | null => (address !== null && paths.some((path) => path.test(address.split('?')[0]!)) ? address : null)
