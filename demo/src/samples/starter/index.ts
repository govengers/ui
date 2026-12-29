// The starter application: the page recipes of this collection (pages/) in one shell, on the world
// of a coffee roastery (demo/src/fake/starter.ts).
import type { RouteLocationNormalized, RouteLocationRaw, RouteRecordRaw } from 'vue-router'
import { starter } from '../../fake/starter'
import type { Sample } from '../sample'
import { messages } from './messages'
import { companyName, deletedOnly, signedInOnly } from './session'
import StarterShell from './StarterShell.vue'
import { story } from './story'

/** The start pages write a period as RangePicker does, `?t=thisMonth`; in the list it is the filter "Placed". No `replace`: it would take the place of the page one comes from. */
function periodToFilter({ path, query: { t, ...query } }: RouteLocationNormalized): RouteLocationRaw | undefined {
  return t === undefined ? undefined : { path, query: { ...query, createdAt: t } }
}

/** Customers in an order somebody asks for, "the largest": that is a table in every look, a directory of faces has only the alphabet. */
function orderedToTable({ path, query }: RouteLocationNormalized): RouteLocationRaw | undefined {
  return query['sort'] === undefined || query['recipe'] !== undefined ? undefined : { path, query: { ...query, recipe: 'ListPage' } }
}

// The names and paths the page recipes link to.
// The records are children of their list: the area stays marked in the navigation on them, and the sign-in says it leads there.
const views: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('./HomeView.vue'), meta: { title: 'starter.nav.home' } },
  {
    path: '/customers',
    meta: { area: 'starter.nav.customers' },
    children: [
      { path: '', name: 'customers.list', component: () => import('./CustomersView.vue'), beforeEnter: orderedToTable, meta: { title: 'starter.nav.customers' } },
      { path: ':id', name: 'customers.detail', component: () => import('./CustomerView.vue'), props: true },
    ],
  },
  {
    path: '/orders',
    meta: { area: 'starter.nav.orders' },
    children: [
      { path: '', name: 'orders.list', component: () => import('./OrdersPage.vue'), beforeEnter: periodToFilter, meta: { title: 'starter.nav.orders' } },
      { path: ':id', name: 'orders.detail', component: () => import('./OrderPage.vue'), props: true },
    ],
  },
  { path: '/changelog', name: 'help.changelog', component: () => import('./ChangelogView.vue'), meta: { title: 'starter.changelog' } },
  { path: '/settings', name: 'settings', component: () => import('./SettingsView.vue'), meta: { title: 'starter.nav.settings' } },
]

const sample: Sample = {
  company: () => companyName.value,
  navigation: (t) => [
    { name: 'home', label: t('starter.nav.home'), icon: 'house' },
    { name: 'customers.list', label: t('starter.nav.customers'), icon: 'users' },
    { name: 'orders.list', label: t('starter.nav.orders'), icon: 'package' },
    { name: 'settings', label: t('starter.nav.settings'), icon: 'settings' },
  ],
  routes: [
    ...views.map((view) => ({ ...view, beforeEnter: signedInOnly }) as RouteRecordRaw),
    { path: '/login', name: 'auth.login', component: () => import('./SignIn.vue'), meta: { bare: true, title: 'starter.signIn.title' } },
    { path: '/auth/forgot', name: 'auth.forgot', component: () => import('./SignIn.vue'), props: { state: 'forgotPassword' }, meta: { bare: true } },
    { path: '/deleted', name: 'deleted', component: () => import('./DeletedView.vue'), beforeEnter: deletedOnly, meta: { bare: true } },
    { path: '/imprint', name: 'imprint', component: () => import('./Imprint.vue'), meta: { bare: true } },
  ],
  messages,
  world: starter,
  shell: StarterShell,
  story,
}
export default sample
