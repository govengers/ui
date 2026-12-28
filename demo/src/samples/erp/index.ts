// Stillage: the bench line of Tarnholt Workbenches, from the order to the truck. One plan behind
// every view (rules/plan.ts); each view shows it from the seat of another person.
import type { RouteRecordRaw } from 'vue-router'
import type { IconName } from '../../../../ui/Icon/icons'
import type { Sample } from '../sample'
import { messages } from './messages'
import ErpShell from './shell/ErpShell.vue'
import { story } from './story'
import { erp } from './world'

/** A record is the child of its list, so its area stays marked. The names are the ones records.ts links to. */
const routes: RouteRecordRaw[] = [
  { path: '/', name: 'shortages', component: () => import('./shortages/ShortagesPage.vue'), meta: { title: 'erp.nav.shortages' } },
  {
    path: '/sales',
    children: [
      { path: '', name: 'sales.list', component: () => import('./sales/OrdersPage.vue'), meta: { title: 'erp.order.title' } },
      // `new` is one that has no number yet: the same page, so that it stays when it gets one.
      { path: ':id', name: 'sales.detail', component: () => import('./sales/OrderPage.vue'), props: true },
    ],
  },
  // One page: what is open is in its address, so that a scanned number and a link lead to it.
  { path: '/receiving/:id?', name: 'receiving.list', component: () => import('./receiving/ReceivingPage.vue'), meta: { title: 'erp.receive.title' } },
  {
    path: '/production',
    children: [
      { path: '', name: 'production.board', component: () => import('./production/PlanPage.vue'), meta: { title: 'erp.production.title' } },
      { path: ':id', name: 'production.detail', component: () => import('./production/OrderPage.vue'), props: true },
    ],
  },
  {
    path: '/purchasing',
    children: [
      { path: '', name: 'purchasing', component: () => import('./purchasing/PurchasingPage.vue'), meta: { title: 'erp.nav.purchasing' } },
      { path: ':id', name: 'purchasing.detail', component: () => import('./purchasing/PurchasePage.vue'), props: true },
    ],
  },
  { path: '/stock', name: 'stock', component: () => import('./stock/StockPage.vue'), meta: { title: 'erp.nav.stock' } },
]
const names = new Set(routes.flatMap((route) => [route, ...(route.children ?? [])]).map((route) => route.name))

/** The areas in their order; phones show the first four as tabs. An area comes with its route. */
const areas: { name: string; label: string; icon: IconName }[] = [
  { name: 'shortages', label: 'erp.nav.shortages', icon: 'clipboard-list' },
  { name: 'sales.list', label: 'erp.nav.sales', icon: 'receipt-text' },
  { name: 'production.board', label: 'erp.nav.production', icon: 'factory' },
  { name: 'receiving.list', label: 'erp.nav.receiving', icon: 'truck' },
  { name: 'purchasing', label: 'erp.nav.purchasing', icon: 'shopping-cart' },
  { name: 'stock', label: 'erp.nav.stock', icon: 'warehouse' },
]

const sample: Sample = {
  company: 'Stillage',
  navigation: (t) => areas.filter((area) => names.has(area.name)).map((area) => ({ ...area, label: t(area.label) })),
  routes, messages, world: erp, shell: ErpShell, story,
}
export default sample
