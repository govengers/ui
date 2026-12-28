// FacetFilter mounted: the menu, the chips, the address both ways, counts only while somebody looks,
// a read that fails, the sheet of a narrow place.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { live } from '@/fake/api'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import { setClock } from '../../now'
import FacetFilter from './FacetFilter.vue'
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

test('"this month" goes along with the calendar', async () => {
  const view = await open([], '/?createdAt=thisMonth', { syncQuery: true })
  expect(view.clauses.value[0]?.days?.to).toBe('2026-12-31')
  setClock(() => new Date(2027, 0, 1, 0, 1).getTime())
  await settle()
  expect(view.clauses.value[0]?.days).toEqual({ from: '2027-01-01', to: '2027-01-31', calendar: 'thisMonth' })
})

test('an amount typed the wrong way round is put in order', async () => {
  const view = await open()
  await press(view, '[data-action="filter"]')
  await press(view, '[data-facet="revenue"]')
  for (const [name, text] of [['from', '5000'], ['to', '200']] as const) {
    const field = view.root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
    field.focus()
    field.value = text
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    field.blur()
    await settle(1)
  }
  expect(toQuery(view.clauses.value)).toEqual({ revenue: '200..5000' })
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
