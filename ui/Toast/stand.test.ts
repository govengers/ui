// Where toasts stand while a dialog is open: never on its title and its buttons, when there is room.
import { expect, test } from 'bun:test'
import { spotOf } from './stand'

const desk = { width: 1280, height: 800 }
const phone = { width: 390, height: 844 }
const strip = { width: 384, height: 50 }

test('beside a small dialog they keep their corner', () => {
  expect(spotOf({ left: 384, top: 250, width: 512, height: 300 }, strip, desk)).toBe('end')
})
test('a panel at their side sends them to the other one, in both directions of writing', () => {
  expect(spotOf({ left: 832, top: 0, width: 448, height: 800 }, strip, desk)).toBe('start')
  expect(spotOf({ left: 0, top: 0, width: 448, height: 800 }, strip, desk)).toBe('end')
  expect(spotOf({ left: 0, top: 0, width: 448, height: 800 }, strip, desk, 16, true)).toBe('start')
})
test('a panel from the bottom of a phone leaves them the top', () => {
  expect(spotOf({ left: 0, top: 520, width: 390, height: 324 }, { width: 358, height: 132 }, phone)).toBe('top')
})
test('a panel that fills the screen has them on it', () => {
  expect(spotOf({ left: 0, top: 60, width: 390, height: 784 }, { width: 358, height: 132 }, phone)).toBe('over')
})
