// The areas and views, and links to them. A view that is not built yet has no route: linkTo() answers
// undefined, and the button that would lead there is not on the page.
import type { RouteLocationRaw, RouteParamsRaw, RouteRecordRaw } from 'vue-router'
import type { SampleNavItem } from '../sample'

// A new view: its line here, its folder beside desk/, its texts in messages/. Records are children of their area.
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    children: [
      { path: '', name: 'desk', component: () => import('./desk/DeskView.vue'), meta: { title: 'agents.nav.desk' } },
      { path: 'fleet', name: 'fleet', component: () => import('./fleet/FleetView.vue'), meta: { title: 'agents.nav.fleet' } },
      // Two sides of one run in one frame, which stays while one turns from one to the other.
      {
        path: 'runs/:id', component: () => import('./run/RunFrame.vue'),
        children: [
          { path: '', name: 'runs.detail', component: () => import('./run/RunActivity.vue'), meta: { frame: 'runs' } },
          { path: 'trace', name: 'runs.trace', component: () => import('./trace/RunTrace.vue'), meta: { frame: 'runs' } },
        ],
      },
      // One view for both, so that it stays while one goes from conversation to conversation.
      { path: 'chat', name: 'chat', component: () => import('./chat/ChatView.vue'), meta: { title: 'agents.nav.chat', frame: 'chat' } },
      { path: 'chat/:id', name: 'chat.thread', component: () => import('./chat/ChatView.vue'), meta: { frame: 'chat' } },
      // The list and the agent that is open are one view; which one is open stands in the address.
      {
        path: 'agents',
        children: [
          { path: '', name: 'agents', component: () => import('./agent/AgentsView.vue'), meta: { title: 'agents.nav.agents', frame: 'agents' } },
          { path: ':id', name: 'agents.detail', component: () => import('./agent/AgentsView.vue'), meta: { frame: 'agents' } },
        ],
      },
      {
        path: 'tests',
        children: [
          { path: '', name: 'tests', component: () => import('./tests/TestsView.vue'), meta: { title: 'agents.nav.tests' } },
          { path: ':id', name: 'tests.detail', component: () => import('./tests/TestView.vue') },
        ],
      },
      { path: 'costs', name: 'costs', component: () => import('./costs/CostsView.vue'), meta: { title: 'agents.nav.costs' } },
    ],
  },
]

export const areas: { name: string; label: string; icon: SampleNavItem['icon'] }[] = [
  { name: 'desk', label: 'agents.nav.desk', icon: 'inbox' },
  { name: 'fleet', label: 'agents.nav.fleet', icon: 'chart-no-axes-gantt' },
  { name: 'chat', label: 'agents.nav.chat', icon: 'message-square' },
  { name: 'agents', label: 'agents.nav.agents', icon: 'bot' },
  { name: 'tests', label: 'agents.nav.tests', icon: 'list-checks' },
  { name: 'costs', label: 'agents.nav.costs', icon: 'wallet' },
]
const names = (all: readonly RouteRecordRaw[]): string[] => all.flatMap((route) => [...(typeof route.name === 'string' ? [route.name] : []), ...names(route.children ?? [])])
const there = new Set(names(routes))

export const navigation = (t: (key: string) => string): SampleNavItem[] => areas.filter(({ name }) => there.has(name)).map((area) => ({ ...area, label: t(area.label) }))
export function linkTo(name: string, params: RouteParamsRaw = {}, query: Record<string, string> = {}): RouteLocationRaw | undefined {
  return there.has(name) ? { name, params, query } : undefined
}
