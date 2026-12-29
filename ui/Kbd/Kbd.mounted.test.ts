// Kbd: the words of this keyboard, read out in a sentence, silent beside a control.
import { afterEach, expect, test } from 'bun:test'
import { nextTick } from 'vue'
import { mount } from '../../scripts/test/mount'
import { singleKeys } from '../shortcuts'
import Kbd from './Kbd.vue'

afterEach(() => { singleKeys.value = true })
const text = (root: HTMLElement): string => root.textContent!.replace(/\s+/g, ' ').trim()

test('one cap per key, with words between them for a screen reader', () => {
  const { root } = mount(Kbd, () => ({ keys: 'mod+shift+z' }))
  expect([...root.querySelectorAll('kbd')].map((cap) => cap.textContent)).toEqual(['Ctrl', 'Shift', 'Z'])
  expect(text(root)).toBe('Ctrl Shift Z')
})

test('two keys after each other say so; an arrow is drawn and named', () => {
  expect(text(mount(Kbd, () => ({ keys: 'g i' })).root)).toBe('G then I')
  const { root } = mount(Kbd, () => ({ keys: 'arrowup' }))
  expect([text(root), root.querySelectorAll('svg').length]).toEqual(['Arrow up', 1])
})

test('two keys after each other are read with the label they stand beside: no attribute can say them', () => {
  const caps = (keys: string) => mount(Kbd, () => ({ keys, hint: true })).root.firstElementChild!
  expect([caps('g i').getAttribute('aria-hidden'), caps('mod+k').getAttribute('aria-hidden')]).toEqual([null, 'true'])
  // Ctrl before its letter, whichever way the text runs; two presses follow the text.
  expect([caps('g i').getAttribute('dir'), caps('mod+k').getAttribute('dir')]).toEqual([null, 'ltr'])
})

test('a hint is not read out, and goes when such keys are turned off; in a sentence it stays', async () => {
  const hint = mount(Kbd, () => ({ keys: 'a', hint: true })).root
  const chord = mount(Kbd, () => ({ keys: 'mod+enter', hint: true })).root
  const said = mount(Kbd, () => ({ keys: 'a' })).root
  expect([hint.firstElementChild!.getAttribute('aria-hidden'), said.firstElementChild!.getAttribute('aria-hidden')]).toEqual(['true', null])
  singleKeys.value = false
  await nextTick()
  expect([text(hint), text(chord), text(said)]).toEqual(['', 'Ctrl Enter', 'A'])
})
