// FigureDashboard mounted: the year's total leads and names its months, each block tells its own
// failure and comes back with its own Retry, and the focus stays where Retry was.
import { expect, test } from 'bun:test'
import { nextTick, type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import { formatCurrency } from '../../ui/format'
import FigureDashboard from './FigureDashboard.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const money = (value: number) => formatCurrency(value, 'en', 'EUR', { maximumFractionDigits: 0 })

test('the total is that of the twelve months in the table, and the largest customers come sorted', async () => {
  const { root } = mount(FigureDashboard as Component)
  await settle(8)
  const cells = [...root.querySelectorAll('.ui-chart tbody td')].map(cell => Number(cell.textContent!.replace(/[^\d-]/g, '')))
  expect(cells).toHaveLength(12)
  const shown = Number(text(root.querySelector('.ui-chart__figure'))!.replace(/[^\d-]/g, ''))
  // Each cell is rounded to whole euros, the total once.
  expect(Math.abs(shown - cells.reduce((sum, value) => sum + value, 0))).toBeLessThanOrEqual(6)
  expect(text(root.querySelector('.ui-chart__lead'))).toContain(`was the strongest month with ${money(Math.max(...cells))}.`)
  const values = [...root.querySelectorAll('.ui-bar-list__value')].map(value => Number(value.textContent!.replace(/[^\d-]/g, '')))
  expect(values).toHaveLength(6)
  expect(values).toEqual([...values].sort((a, b) => b - a))
})

test('reads that fail say so in the place of each block, and one Retry brings its own block back', async () => {
  const { root, engine } = mount(FigureDashboard as Component)
  engine.show('error')
  await settle(8)
  const retries = () => [...root.querySelectorAll<HTMLButtonElement>('button')].filter(button => text(button) === 'Retry')
  expect(retries()).toHaveLength(3)
  expect(root.querySelector('[role="slider"]')).toBeNull()
  expect(root.querySelector('.ui-banner')).toBeNull()
  engine.show('normal')
  await settle(2)
  const retry = root.querySelector<HTMLButtonElement>('.ui-chart [data-action="retry"]')!
  retry.focus()
  retry.click()
  await settle(8)
  await nextTick()
  expect(root.querySelector('.ui-chart [role="slider"]')).not.toBeNull()
  expect(root.querySelector('.ui-chart')!.contains(document.activeElement)).toBe(true)
  expect(retries()).toHaveLength(2)
})
