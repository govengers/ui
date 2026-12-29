import { afterEach, expect, test } from 'bun:test'
import { msOf, tempoOf } from './tempo'

const root = document.documentElement
const tokens = (values: Record<string, string>): void => { for (const [name, value] of Object.entries(values)) root.style.setProperty(name, value) }
afterEach(() => {
  root.removeAttribute('style')
  document.body.replaceChildren()
})
function box(animate: unknown = () => undefined): HTMLElement {
  const element = document.body.appendChild(document.createElement('div'))
  Object.assign(element, { animate })
  return element
}

test('a time is the same time however a minifier writes it', () => {
  expect(['200ms', ' 200ms ', '.2s', '0.2s', '0s', '0ms', '', 'max(0.01ms, 200ms)'].map(msOf)).toEqual([200, 200, 200, 200, 0, 0, 0, 0])
})

test('the time and the curve are those of the look, or the ones that were asked for', () => {
  tokens({ '--ui-motion': '1', '--ui-duration': '.2s', '--ui-duration-slow': '320ms', '--ui-ease': 'linear', '--ui-ease-out': 'ease-out' })
  expect([tempoOf(box()), tempoOf(box(), '--ui-duration-slow', '--ui-ease-out')]).toEqual([{ duration: 200, easing: 'linear' }, { duration: 320, easing: 'ease-out' }])
})

test('nothing travels where motion is reduced, or where an engine cannot', () => {
  tokens({ '--ui-motion': '0', '--ui-duration': '200ms' })
  expect(tempoOf(box())).toBeUndefined()
  tokens({ '--ui-motion': '1' })
  expect(tempoOf(box(null))).toBeUndefined()
})
