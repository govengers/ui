// The eight views of Strazze and their addresses. A view that is not built yet has no `view`: then it
// has no route, no area and no link anywhere, and with it all of them appear.
import type { RouteLocationRaw, RouteRecordRaw } from 'vue-router'
import type { SampleNavItem } from '../sample'
import { areaIcons } from './marks'

type View = () => Promise<unknown>
export type ViewName = 'bank' | 'invoices' | 'invoices.detail' | 'bills' | 'bills.pay' | 'bills.all' | 'vat' | 'reports' | 'reports.accounts' | 'reports.account'

export const views: Record<ViewName, { path: string; title?: string; view?: View }> = {
  bank: { path: '/', title: 'accounting.title.bank', view: () => import('./views/Bank.vue') },
  // ?tab=all&id=RE-2026-0169 opens the drawer
  invoices: { path: '/invoices', title: 'accounting.title.invoices', view: () => import('./views/Invoices.vue') },
  // A draft has the id `draft-1`, a blank one `new`, an issued invoice its number.
  'invoices.detail': { path: '/invoices/:id', view: () => import('./views/Invoice.vue') },
  // ?id=b11 opens a document; one that is checked already opens among all of them.
  bills: { path: '/bills', title: 'accounting.title.bills', view: () => import('./views/Bills.vue') },
  'bills.pay': { path: '/bills/pay', title: 'accounting.title.pay', view: () => import('./views/BillsPay.vue') },
  'bills.all': { path: '/bills/all', title: 'accounting.title.allBills', view: () => import('./views/BillsAll.vue') },
  // /vat/2026-11; without a month the one that is due.
  vat: { path: '/vat/:month?', title: 'accounting.title.vat', view: () => import('./views/Vat.vue') },
  // ?period=2026-11, 2026-Q4 or 2026 goes along from page to page. One component holds both tabs, so the mark under them slides.
  reports: { path: '/reports', title: 'accounting.title.reports', view: () => import('./views/Reports.vue') },
  'reports.accounts': { path: '/reports/accounts', title: 'accounting.title.accounts', view: () => import('./views/Reports.vue') },
  'reports.account': { path: '/reports/accounts/:no', view: () => import('./views/Account.vue') },
}

export const routes: RouteRecordRaw[] = Object.entries(views).flatMap(([name, { path, title, view }]) => (view ? [{ path, name, component: view, ...(title ? { meta: { title } } : {}) } as RouteRecordRaw] : []))

/** Where a view is, or undefined while it does not exist: then the text stands without a link. */
export function linkTo(name: ViewName, params?: Record<string, string>, query?: Record<string, string>): RouteLocationRaw | undefined {
  return views[name].view && { name, ...(params ? { params } : {}), ...(query ? { query } : {}) }
}

/** An invoice: its own page, and until there is one the list with its drawer open. */
export const invoiceLink = (id: string): RouteLocationRaw | undefined => linkTo('invoices.detail', { id }) ?? linkTo('invoices', undefined, { tab: 'all', id })

export const areas = ['bank', 'invoices', 'bills', 'vat', 'reports'] as const
export const navigation = (t: (key: string) => string): SampleNavItem[] => areas.filter((name) => views[name].view).map((name) => ({ name, label: t(`accounting.nav.${name}`), icon: areaIcons[name] }))
