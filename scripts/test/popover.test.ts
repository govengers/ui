// The stand-in for the popover attribute: what is taken off the page is closed, as in a browser.
import { expect, test } from 'bun:test'
import { isShown, usePopovers } from './popover'

usePopovers()
const panel = (kind = 'auto'): HTMLElement => {
  const element = document.createElement('div')
  element.setAttribute('popover', kind)
  document.body.append(element)
  return element
}

test('one that was taken off the page is closed when it comes back, and can be opened again', () => {
  const [one, other] = [panel(), panel()]
  one.showPopover()
  one.remove()
  other.showPopover()
  document.body.append(one)
  expect([isShown(one), one.matches(':popover-open'), isShown(other)]).toEqual([false, false, true])
  one.showPopover()
  expect([isShown(one), isShown(other)]).toEqual([true, false])
})
