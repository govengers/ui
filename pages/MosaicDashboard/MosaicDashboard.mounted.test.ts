// MosaicDashboard mounted: the sentence says what the marked bar shows, the ring what its amounts
// say, and a failure is told once in the Banner and in words in every tile, never as a zero.
import { expect, test } from 'bun:test'
import { type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import MosaicDashboard from './MosaicDashboard.vue'

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()

test('the leading sentence has the number of the last bar, and the ring the share of its amounts', async () => {
  const { root } = mount(MosaicDashboard as Component)
  await settle(8)
  const bars = [...root.querySelectorAll('.ui-chart-marks__value')].map(value => text(value))
  expect(bars).toHaveLength(6)
  expect(text(root.querySelector('.mosaic__sentence'))).toStartWith(`${bars.at(-1)} orders`)
  const [active, all] = text(root.querySelector('.ui-ring__detail'))!.match(/\d+/g)!.map(Number) as [number, number]
  expect(text(root.querySelector('.ui-ring__percent'))).toBe(`${Math.round((active / all) * 100)}%`)
})

test('one Banner with one Retry, and words where the numbers would stand', async () => {
  const { root, engine } = mount(MosaicDashboard as Component)
  engine.show('error')
  await settle(8)
  expect(root.querySelectorAll('.ui-banner')).toHaveLength(1)
  expect([...root.querySelectorAll('button')].filter(button => text(button) === 'Retry')).toHaveLength(1)
  expect(text(root.querySelector('.ui-ring__detail'))).toBe('This could not be loaded')
  expect(text(root.querySelector('.ui-status-tile .ui-figure__missing'))).toBe('This could not be loaded')
  expect(text(root.querySelector('.ui-bar-list'))).toBe('This could not be loaded')
  expect(text(root.querySelector('.mosaic__lead'))).toBe('This could not be loaded')
  expect(text([...root.querySelectorAll('.mosaic__wide .ui-card__body')].at(-1))).toBe('This could not be loaded')
  expect(root.querySelector('.ui-empty-state')).toBeNull()
  engine.show('normal')
  await settle(2)
  root.querySelector<HTMLButtonElement>('.ui-banner button')!.click()
  await settle(8)
  expect(root.querySelector('.ui-banner')).toBeNull()
  expect(root.querySelector('.mosaic__lead [role="slider"]')).not.toBeNull()
})
