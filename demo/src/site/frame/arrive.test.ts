import { afterEach, expect, spyOn, test } from 'bun:test'
import { arriveAt } from './arrive'

afterEach(() => { document.body.innerHTML = '' })

test('whoever follows a link to a part of the page stands there with the keyboard, too', () => {
  const brought: string[] = []
  const scroll = spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement) { brought.push(this.id) })
  document.body.innerHTML = '<h2 id="props">Props</h2><section id="states"><h2>States</h2></section><details id="grounds"><summary>Grounds</summary></details>'
  arriveAt('#props')
  expect(document.activeElement?.textContent).toBe('Props')
  arriveAt('#states')
  expect(document.activeElement?.textContent).toBe('States')
  arriveAt('#grounds')
  expect(document.activeElement?.tagName).toBe('SUMMARY')
  // What takes the focus by itself stays in the order of the page.
  expect(document.activeElement?.hasAttribute('tabindex')).toBe(false)
  arriveAt('#nothing')
  expect([document.activeElement?.tagName, brought]).toEqual(['SUMMARY', ['props', 'states', 'grounds']])
  // What a link in an example shows stands beside it: the page moves only for whoever comes with its address.
  document.body.innerHTML = '<div class="thing"><p id="tidewater">Tidewater Tools</p></div>'
  arriveAt('#tidewater')
  expect(brought).toHaveLength(3)
  arriveAt('#tidewater', true)
  expect(brought.at(-1)).toBe('tidewater')
  scroll.mockRestore()
})
