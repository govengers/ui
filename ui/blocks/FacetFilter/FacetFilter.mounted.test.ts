// FacetFilter mounted: the menu, the chips, the address both ways, counts only while somebody looks,
// a read that fails, the sheet of a narrow place.
import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { live } from '@/fake/api'
import { createFakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import { setClock } from '../../now'
import FacetFilter from './FacetFilter.vue'
import FacetPanel from './FacetPanel.vue'
import { toQuery, type FacetClause, type FacetDefinition } from './facets'

usePopovers()
let width = 0
const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
beforeEach(() => {
  width = 0
  setClock(() => new Date(2026, 11, 31, 23, 59).getTime())
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => {
  setClock()
  Object.defineProperty(Element.prototype, 'clientWidth', own)
})

const facets: FacetDefinition[] = [
  { key: 'status', label: 'Status', values: [{ value: 'active', label: 'Active' }, { value: 'onHold', label: 'On hold' }, { value: 'churned', label: 'Left' }] },
  { key: 'country', label: 'Country' },
  { key: 'revenue', label: 'Revenue', type: 'number', ranges: [{ from: 1000 }] },
  { key: 'createdAt', label: 'Since', type: 'date' },
]

interface Open extends Mounted { clauses: { value: FacetClause[] }; router: Router }
async function open(start: FacetClause[] = [], address = '/', props: Record<string, unknown> = {}): Promise<Open> {
  const clauses = ref<FacetClause[]>(start)
  const ready = ref(false)
  let router!: Router
  const view = mount(defineComponent({
    setup() {
      router = useRouter()
      return () => (ready.value ? h(FacetFilter, { facets, distinct: live['customers.distinct'], ...props, 'modelValue': clauses.value, 'onUpdate:modelValue': (next: FacetClause[]) => { clauses.value = next } }) : null)
    },
  }))
  await router.push(address)
  ready.value = true
  await settle()
  Bun.sleepSync(2)
  return { ...view, clauses, router }
}
const press = async (view: Mounted, selector: string): Promise<void> => {
  view.root.querySelector<HTMLElement>(selector)!.click()
  await settle()
  Bun.sleepSync(2)
}
const chips = (view: Mounted): string[] => [...view.root.querySelectorAll('.ui-filter-chip')].map((chip) => chip.textContent!.trim())
/** How many reads run at the moment. */
function counted(view: Mounted): () => number {
  const { connection } = view.pair.value
  const real = connection.subscribe.bind(connection) as (...given: unknown[]) => { unsubscribe(): void }
  let running = 0
  Object.assign(connection, { subscribe: (...given: unknown[]) => {
    const subscription = real(...given)
    running++
    return { ...subscription, unsubscribe: () => { running--; subscription.unsubscribe() } }
  } })
  return () => running
}

test('a value is ticked in the menu, excluded there, and the chip says it', async () => {
  const view = await open()
  await press(view, '[data-action="filter"]')
  await press(view, '[data-value="onHold"]')
  expect(view.clauses.value).toEqual([{ key: 'status', values: ['onHold'] }])
  expect(chips(view)).toEqual(['Status is On hold'])
  await press(view, '.ui-facet-pane__foot input')
  expect(chips(view)).toEqual(['Status is not On hold'])
  await press(view, '.ui-filter-chip__remove')
  expect(view.clauses.value).toEqual([])
  expect(document.activeElement).toBe(view.root.querySelector('[data-action="filter"]'))
})

test('the arrow keys go through the facets and into the values', async () => {
  const view = await open()
  await press(view, '[data-action="filter"]')
  const tab = view.root.querySelector<HTMLElement>('[role="tab"]')!
  tab.focus()
  key(tab, 'ArrowDown')
  await settle()
  expect(document.activeElement?.textContent).toContain('Country')
  key(document.activeElement!, 'ArrowRight')
  await settle()
  expect(document.activeElement?.closest('.ui-option-list')).not.toBeNull()
})

test('counts are read while the menu is open, for the facet that is looked at', async () => {
  const view = await open()
  const running = counted(view)
  await press(view, '[data-action="filter"]')
  expect(running()).toBe(1)
  expect(Number(view.root.querySelector('[data-value="active"] .ui-facet-ticks__count')?.textContent)).toBeGreaterThan(10)
  await press(view, '[data-action="filter"]')
  expect(running()).toBe(0)
})

test('the menu is as high as its highest facet, one nobody knows yet counts as a long one', async () => {
  const rows = async (some: FacetDefinition[]): Promise<number> => {
    const view = await open([], '/', { facets: some })
    await press(view, '[data-action="filter"]')
    return Number(view.root.querySelector<HTMLElement>('.ui-facet-menu')!.style.getPropertyValue('--_rows'))
  }
  const [status, country, revenue] = facets as [FacetDefinition, FacetDefinition, FacetDefinition]
  expect(await rows([status])).toBe(3)
  expect(await rows([status, revenue])).toBe(4)
  expect(await rows([status, country])).toBeGreaterThan(8)
})

test('values that are read only then fade in, those that are known are simply there', async () => {
  const view = await open()
  const late = (): boolean => view.root.querySelector('.ui-facet-ticks__list')!.hasAttribute('data-late')
  await press(view, '[data-action="filter"]')
  expect(late()).toBe(false)
  await press(view, '[role="tab"][data-facet="country"]')
  expect(late()).toBe(true)
  await press(view, '[role="tab"][data-facet="status"]')
  await press(view, '[role="tab"][data-facet="country"]')
  expect(late()).toBe(false)
})

test('numbers that do not come leave the values to tick, and are asked for again', async () => {
  const view = await open()
  view.engine.show('error')
  await press(view, '[data-action="filter"]')
  expect(view.root.querySelector('[role="alert"]')?.textContent).toContain('The numbers could not be loaded.')
  await press(view, '[data-value="active"]')
  expect(chips(view)).toEqual(['Status is Active'])
  view.engine.show('normal')
  await press(view, '.ui-facet-ticks__failed button')
  expect(view.root.querySelector('[role="alert"]')).toBeNull()
})

test('the address brings the filters, a link without them takes them away, and the way back brings them again', async () => {
  const view = await open([], '/customers?status.not=churned&revenue=1000..&createdAt=thisMonth&page=2', { syncQuery: true })
  expect(chips(view)).toEqual(['Status is not Left', 'Revenue at least 1,000', 'Since this month'])
  await view.router.push('/customers')
  await settle()
  expect(chips(view)).toEqual([])
  view.router.back()
  await settle(8)
  expect(chips(view)).toHaveLength(3)
  await press(view, '.ui-filter-bar__clear')
  expect(view.clauses.value).toEqual([])
  expect(view.router.currentRoute.value.query).toEqual({ page: '2' })
})

test('a facet under a key the address has for the open record is said while one develops', async () => {
  const env = import.meta.env as Record<string, string | undefined>
  const before = env['DEV']
  const said = spyOn(console, 'error').mockImplementation(() => {})
  env['DEV'] = '1'
  try {
    await open([], '/', { syncQuery: true })
    expect(said).not.toHaveBeenCalled()
    await open([], '/', { syncQuery: true, facets: [{ key: 'item', label: 'Product' }] })
    expect(said.mock.calls.flat().join(' ')).toContain('FacetFilter: item stands in the address')
  } finally {
    said.mockRestore()
    if (before === undefined) delete env['DEV']
    else env['DEV'] = before
  }
})

test('"this month" goes along with the calendar', async () => {
  const view = await open([], '/?createdAt=thisMonth', { syncQuery: true })
  expect(view.clauses.value[0]?.days?.to).toBe('2026-12-31')
  setClock(() => new Date(2027, 0, 1, 0, 1).getTime())
  await settle()
  expect(view.clauses.value[0]?.days).toEqual({ from: '2027-01-01', to: '2027-01-31', calendar: 'thisMonth' })
})

/** Types into one end of a span and goes on to `next`, or away from both. */
async function type(view: Mounted, name: 'from' | 'to', text: string, next?: 'from' | 'to'): Promise<void> {
  const field = view.root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  field.focus()
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  if (next) view.root.querySelector<HTMLInputElement>(`[name="${next}"]`)!.focus()
  else field.blur()
  await settle(1)
}

test('an amount typed the wrong way round is put in order, once somebody has left both ends', async () => {
  const view = await open([{ key: 'revenue', values: [], numbers: { from: 1000, to: 5000 } }])
  await press(view, '[data-action="filter"]')
  await press(view, '[data-facet="revenue"]')
  await type(view, 'from', '6000', 'to')
  expect(toQuery(view.clauses.value)).toEqual({ revenue: '1000..5000' })
  await type(view, 'to', '8000')
  expect(toQuery(view.clauses.value)).toEqual({ revenue: '6000..8000' })
  await type(view, 'to', '200')
  expect(toQuery(view.clauses.value)).toEqual({ revenue: '200..6000' })
})

test('what is no amount and no day leaves the list as it was; an emptied field takes its end away', async () => {
  const view = await open([{ key: 'revenue', values: [], numbers: { from: 1000, to: 5000 } }, { key: 'createdAt', values: [], days: { from: '2026-03-01', to: '2026-03-31' } }])
  await press(view, '[data-action="filter"]')
  await press(view, '[data-facet="revenue"]')
  const set = toQuery(view.clauses.value)
  await type(view, 'from', 'abc')
  expect([toQuery(view.clauses.value), view.root.querySelector<HTMLInputElement>('input[name="from"]')!.value]).toEqual([set, 'abc'])
  await type(view, 'from', '')
  expect(toQuery(view.clauses.value)['revenue']).toBe('..5000')
  await press(view, '[data-facet="createdAt"]')
  await type(view, 'to', '99.99.')
  expect(toQuery(view.clauses.value)['createdAt']).toBe(set['createdAt'])
})

test('"Exclude these" stays while the last value is changed for another', async () => {
  const view = await open([{ key: 'status', values: ['active'], negate: true }])
  await press(view, '[data-action="filter"]')
  await press(view, '[data-value="active"]')
  expect(view.clauses.value).toEqual([])
  await press(view, '[data-facet="country"]')
  await press(view, '[data-facet="status"]')
  await press(view, '[data-value="onHold"]')
  expect(chips(view)).toEqual(['Status is not On hold'])
})

test('in the sheet it stays, too, over the page of another facet, until the sheet closes', async () => {
  width = 358
  const view = await open([{ key: 'status', values: ['active'], negate: true }])
  await press(view, '[data-action="filter"]')
  await press(view, 'dialog [data-facet="status"]')
  await press(view, 'dialog [data-value="active"]')
  await press(view, '.ui-filter-bar__back')
  await press(view, 'dialog [data-facet="country"]')
  await press(view, '.ui-filter-bar__back')
  await press(view, 'dialog [data-facet="status"]')
  await press(view, 'dialog [data-value="onHold"]')
  expect(chips(view)).toEqual(['Status is not On hold'])
  await press(view, 'dialog [data-value="onHold"]')
  await press(view, '.ui-filter-bar__show')
  await press(view, '[data-action="filter"]')
  await press(view, 'dialog [data-facet="status"]')
  await press(view, 'dialog [data-value="onHold"]')
  expect(chips(view)).toEqual(['Status is On hold'])
})

test('without an answer there are no numbers, rather than those of the question before', async () => {
  const view = await open()
  await press(view, '[data-action="filter"]')
  const count = (): string | null | undefined => view.root.querySelector('[data-value="active"] .ui-facet-ticks__count')?.textContent
  expect(count()).toMatch(/^\d+$/)
  await press(view, '[data-action="filter"]')
  view.engine.show('error')
  await press(view, '[data-action="filter"]')
  expect([count(), view.root.querySelector('[role="alert"]')?.textContent?.includes('The numbers could not be loaded.')]).toEqual([undefined, true])
})

test('how many rows are left is said in the menu, which lies on them', async () => {
  const view = await open([], '/', { total: 1, noun: 'customer' })
  await press(view, '[data-action="filter"]')
  expect(view.root.querySelector('.ui-facet-menu__found')?.textContent).toBe('1 customer')
})

test('the panel beside a list says that it waits, that nothing came, and that there is nothing', async () => {
  const country = facets.filter(({ key }) => key === 'country').map((facet) => ({ ...facet, short: true }))
  const show = (mode: 'normal' | 'slow' | 'error', baseFilter?: object): Mounted => {
    const engine = createFakeEngine(starter, { latency: 0 })
    engine.show(mode)
    return mount(FacetPanel, () => ({ facets: country, modelValue: [], distinct: live['customers.distinct'], baseFilter }), {}, engine)
  }
  const slow = show('slow')
  await settle()
  expect(slow.root.querySelector('.ui-facet-panel__waiting')?.getAttribute('aria-label')).toBe('Loading')
  slow.unmount()
  const failed = show('error')
  await settle()
  expect(failed.root.querySelector('[role="alert"]')?.textContent).toContain('The values could not be loaded.')
  failed.unmount()
  const none = show('normal', { where: { field: 'name', op: 'eq', value: 'nobody has this name' } })
  await settle()
  expect(none.root.querySelector('.ui-facet-panel__nothing')).not.toBeNull()
  none.unmount()
  const all = ref<FacetDefinition[]>([])
  const later = mount(FacetPanel, () => ({ facets: all.value, modelValue: [], distinct: live['customers.distinct'] }))
  await settle()
  all.value = country
  await settle(8)
  expect(later.root.querySelectorAll('.ui-facet-panel__box').length).toBeGreaterThan(0)
})

test('in a narrow place every facet is a row of the sheet with its own page, and the chips stay outside', async () => {
  width = 358
  const view = await open([{ key: 'status', values: ['active'] }])
  const sheet = view.root.querySelector('dialog')!
  expect(chips(view)).toEqual(['Status is Active'])
  expect(sheet.querySelector('.ui-filter-chip')).toBeNull()
  await press(view, '[data-action="filter"]')
  expect([...sheet.querySelectorAll('.ui-filter-row')].map((row) => row.textContent)).toEqual(['StatusActive', 'Country', 'Revenue', 'Since'])
  await press(view, '.ui-filter-row')
  expect(sheet.querySelector('h2')?.textContent).toBe('Status')
  await press(view, 'dialog [data-value="onHold"]')
  expect(chips(view)).toEqual(['Status is Active or On hold'])
  await press(view, '.ui-filter-bar__back')
  expect(document.activeElement?.textContent).toContain('Status')
  expect(sheet.querySelectorAll('.ui-filter-row')).toHaveLength(4)
})

test('one question only: in a narrow place the button has its name and opens it, not a list of one', async () => {
  width = 358
  const view = await open([], '/', { facets: facets.slice(0, 1) })
  const button = view.root.querySelector<HTMLElement>('[data-action="filter"]')!
  expect(button.textContent!.trim()).toBe('Status')
  await press(view, '[data-action="filter"]')
  const sheet = view.root.querySelector('dialog')!
  expect([sheet.querySelector('h2')?.textContent, sheet.querySelector('.ui-filter-row, .ui-filter-bar__back')]).toEqual(['Status', null])
  await press(view, 'dialog [data-value="onHold"]')
  expect(chips(view)).toEqual(['Status is On hold'])
})

test('opened, the keyboard is in it at once: at the facet, from a chip in the values, also when they are still read', async () => {
  const view = await open([{ key: 'country', values: ['AT'] }])
  await press(view, '[data-action="filter"]')
  expect(document.activeElement?.getAttribute('role')).toBe('tab')
  await press(view, '[data-action="filter"]')
  view.engine.show('slow')
  view.root.querySelector<HTMLElement>('.ui-filter-chip__open')!.click()
  await settle(2)
  expect(view.root.querySelector('.ui-facet-ticks__waiting')).not.toBeNull()
  view.engine.show('normal')
  await Bun.sleep(2600)
  await settle()
  expect(document.activeElement?.closest('.ui-option-list')).not.toBeNull()
}, 10_000)

test('nothing set, nothing to exclude or to clear: both come with the first tick, and Clear hands the focus back to the values', async () => {
  const view = await open()
  await press(view, '[data-action="filter"]')
  const foot = (): HTMLElement => view.root.querySelector<HTMLElement>('.ui-facet-pane__foot')!
  expect(foot().dataset['rest']).toBeDefined()
  await press(view, '[data-value="onHold"]')
  expect(foot().dataset['rest']).toBeUndefined()
  // Escape in the values is the menu's: the list must not take it.
  expect(key(view.root.querySelector('.ui-facet-ticks [role="listbox"]')!, 'Escape').defaultPrevented).toBe(false)
  view.root.querySelector<HTMLElement>('.ui-facet-pane__clear')!.focus()
  await press(view, '.ui-facet-pane__clear')
  expect([view.clauses.value.length, foot().dataset['rest'] !== undefined, document.activeElement?.closest('.ui-facet-ticks') !== null]).toEqual([0, true, true])
})

test('values that did not come leave nothing to exclude or to clear', async () => {
  const view = await open()
  view.engine.show('error')
  await press(view, '[data-action="filter"]')
  await press(view, '[data-facet="country"]')
  expect(view.root.querySelector('[role="alert"]')?.textContent).toContain('The values could not be loaded.')
  expect(view.root.querySelector<HTMLElement>('.ui-facet-pane__foot')!.dataset['rest']).toBeDefined()
})
