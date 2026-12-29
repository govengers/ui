import { expect, test } from 'bun:test'
import { isForm } from './room'

function box(html: string): HTMLElement {
  const element = document.createElement('div')
  element.innerHTML = html
  document.body.append(element)
  return element
}

test('a form that says how wide it may be gets that, whatever stands in its fields', () => {
  expect(isForm(box('<form style="max-width: 416px"><select></select></form>'))).toBe(true)
  expect(isForm(box('<div style="max-width: 416px"><p><input type="text"></p></div>'))).toBe(true)
  // Without a limit it would run across the whole stage; a list of boxes to tick is as wide as its words.
  expect(isForm(box('<form><select></select></form>'))).toBe(false)
  expect(isForm(box('<form style="max-width: 416px"><input type="checkbox"></form>'))).toBe(false)
  expect(isForm(box('<ul style="max-width: 416px"><li>Late</li></ul>'))).toBe(false)
  // Two beside each other are no form: the box around both stays as wide as they are, and in the middle.
  expect(isForm(box('<div style="max-width: 416px"><input></div><p>Sent</p>'))).toBe(false)
  expect(isForm(box(''))).toBe(false)
})
