import { afterEach, expect, spyOn, test } from 'bun:test'
import { mount } from '../../scripts/test/mount'
import Icon from './Icon.vue'
import { icons } from './icons'

const env = process.env as Record<string, string | undefined>
const before = env['DEV']
afterEach(() => { if (before === undefined) delete env['DEV']; else env['DEV'] = before })

const icon = (props: Record<string, unknown>): SVGElement => mount(Icon, () => props).root.querySelector('svg')!

test('beside text it is hidden from assistive technology; with a label it is a named image', () => {
  expect(icon({ name: 'trash' }).getAttribute('aria-hidden')).toBe('true')
  const named = icon({ name: 'lock', label: 'November is closed' })
  expect([named.getAttribute('role'), named.getAttribute('aria-label'), named.getAttribute('aria-hidden')]).toEqual(['img', 'November is closed', null])
})

test('it turns only while it is busy', () => {
  expect(icon({ name: 'loader-circle' }).hasAttribute('data-busy')).toBe(false)
  expect(icon({ name: 'loader-circle', busy: true }).hasAttribute('data-busy')).toBe(true)
})

test('what points along the line of reading is marked, so that it turns from right to left; up, down and both ways are not', () => {
  const turns = (name: string) => icon({ name }).hasAttribute('data-way')
  expect(['arrow-left', 'arrow-right', 'chevron-left', 'chevron-right', 'chevrons-left', 'chevrons-right', 'panel-left', 'panel-right', 'log-out'].filter((name) => !turns(name))).toEqual([])
  expect(['arrow-up', 'chevron-down', 'arrow-left-right', 'arrow-up-down', 'corner-down-left', 'check'].filter(turns)).toEqual([])
})

test('a name without a drawing is loud in development and an empty box in production', () => {
  const said = spyOn(console, 'error').mockImplementation(() => {})
  env['DEV'] = '1'
  const loud = icon({ name: 'file-invoice' })
  expect(loud.hasAttribute('data-missing')).toBe(true)
  expect(loud.childElementCount).toBe(3)
  expect(said.mock.calls[0]![0]).toStartWith('Icon: no icon "file-invoice". Close to it: file, file-archive, file-check')
  said.mockClear()
  delete env['DEV']
  const quiet = icon({ name: 'file-invoice' })
  expect([quiet.hasAttribute('data-missing'), quiet.childElementCount, said.mock.calls.length]).toEqual([false, 0, 0])
  said.mockRestore()
})

test('a former name still draws', () => {
  expect(icon({ name: 'home' }).childElementCount).toBe(icon({ name: 'house' }).childElementCount)
  expect(icons.house.length).toBeGreaterThan(0)
})
