import { afterEach, expect, spyOn, test } from 'bun:test'
import { nextTick } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import IconFinder from './IconFinder.vue'
import { icons } from './icons'

const clipboard = navigator.clipboard
afterEach(() => Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true }))

function open(write: (text: string) => Promise<void> = async () => {}) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
  const { root } = mount(IconFinder)
  const input = root.querySelector('input')!
  return {
    root, input,
    async find(words: string) {
      input.value = words
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
      return [...root.querySelectorAll<HTMLElement>('[data-icon]')].map((cell) => cell.dataset['icon'])
    },
    async key(key: string) {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle(1)
      return (document.activeElement as HTMLElement).dataset['icon'] ?? (document.activeElement as HTMLInputElement).name
    },
  }
}

test('it finds an icon by what people call it, by a former name and by two words', async () => {
  const { find } = open()
  expect(await find('bin')).toEqual(['trash'])
  expect(await find('alert-triangle')).toEqual(['triangle-exclamation-point'])
  expect(await find('low prio')).toEqual(['signal-low'])
  expect(await find('kitten')).toEqual([])
  expect(await find('')).toHaveLength(Object.keys(icons).length)
})

test('a press copies the name and says so; Enter in the search copies the best hit', async () => {
  const written: string[] = []
  const { root, input, find, key } = open(async (text) => { written.push(text) })
  root.querySelector<HTMLElement>('[data-icon="truck"]')!.click()
  await settle(1)
  expect(root.querySelector('[role=status]')!.textContent).toBe('Copied truck')
  input.focus()
  await find('bank')
  await key('Enter')
  await find('file') // upload comes first in the wall, the name of file is the word itself
  await key('Enter')
  expect(written).toEqual(['truck', 'landmark', 'file'])
})

test('a refused clipboard says so and keeps the name in sight to copy by hand', async () => {
  const { root } = open(async () => { throw new Error('denied') })
  root.querySelector<HTMLElement>('[data-icon="truck"]')!.click()
  await settle(1)
  expect(root.querySelector('[role=status]')!.textContent).toBe('Could not copy truck')
  expect(root.querySelector('.finder__line')!.textContent).toContain('Copy by hand: truck')
})

test('the wall is one Tab stop; the arrow keys move in it and the search opens it', async () => {
  const { root, input, key } = open()
  const stops = () => [...root.querySelectorAll<HTMLElement>('[data-icon][tabindex="0"]')].map((cell) => cell.dataset['icon'])
  expect(stops()).toEqual(['house'])
  input.focus()
  expect(await key('ArrowDown')).toBe('house')
  expect(await key('ArrowRight')).toBe('menu')
  expect(await key('End')).toBe('corner-down-right')
  expect(stops()).toEqual(['corner-down-right'])
  expect(await key('Home')).toBe('house')
})

test('letters that make a word in an input method copy nothing', async () => {
  const write = spyOn({ write: async () => {} }, 'write')
  const { input, find } = open(write)
  await find('bank')
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))
  await settle(1)
  expect(write).not.toHaveBeenCalled()
})
