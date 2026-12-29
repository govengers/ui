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
  expect(await find('money')).toContain('receipt-text')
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
  expect(await key('ArrowDown')).toBe('file')
  input.focus()
  for (const [words, name] of [['email', 'mail'], ['sort', 'arrow-up-down']] as const) {
    await find(words)
    expect(root.querySelector('.finder__enter')!.closest<HTMLElement>('[data-icon]')!.dataset['icon']).toBe(name)
  }
})

test('a refused clipboard says so and keeps the name in sight to copy by hand', async () => {
  const { root, key } = open(async () => { throw new Error('denied') })
  root.querySelector<HTMLElement>('[data-icon="truck"]')!.click()
  await settle(1)
  expect(root.querySelector('[role=status]')!.textContent).toBe('Could not copy truck')
  // It has the focus and is selected: a person without a mouse cannot select words on a page.
  const hand = root.querySelector<HTMLInputElement>('.finder__line input')!
  expect([hand.value, hand.readOnly, document.activeElement === hand, hand.selectionEnd]).toEqual(['truck', true, true, 5])
  // The pointer crosses other icons on its way there.
  root.querySelector('[data-icon="bell"]')!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
  await settle(1)
  expect(root.querySelector('.finder__line input') === hand).toBe(true)
  await key('Escape')
  expect(root.querySelector('.finder__line input')).toBeNull()
  expect((document.activeElement as HTMLElement).dataset['icon']).toBe('truck')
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

test('without a hit the arrows stay in the search, and what was found is said', async () => {
  const { root, input, find, key } = open()
  const said = () => root.querySelector('[role=status]')!.textContent
  input.focus()
  await find('dragon')
  expect(await key('ArrowDown')).toBe('icon')
  expect(said()).toBe('0 icons.')
  await find('bin')
  expect(said()).toBe('1 icon. Enter copies trash.')
  await find('')
  expect(said()).toBe('')
})

test('of two quick presses the last one speaks, whatever ends first', async () => {
  const ends: (() => void)[] = []
  const { root } = open(() => new Promise((resolve) => ends.push(resolve)))
  for (const name of ['truck', 'bell']) root.querySelector<HTMLElement>(`[data-icon="${name}"]`)!.click()
  ends[1]!()
  await settle(1)
  ends[0]!()
  await settle(1)
  expect(root.querySelector('[role=status]')!.textContent).toBe('Copied bell')
})

test('a copy that ends after the next search says nothing', async () => {
  const ends: (() => void)[] = []
  const { root, find } = open(() => new Promise((resolve) => ends.push(resolve)))
  root.querySelector<HTMLElement>('[data-icon="truck"]')!.click()
  await find('bin')
  ends[0]!()
  await settle(1)
  expect(root.querySelector('[role=status]')!.textContent).toBe('1 icon. Enter copies trash.')
})

test('with Names pressed every icon says its name, also where nobody can point at it', async () => {
  const { root, find } = open()
  const names = [...root.querySelectorAll('button')].find((button) => button.textContent!.trim() === 'Names')!
  await new Promise((resolve) => setTimeout(resolve, 2))
  names.click()
  await settle(1)
  expect(names.getAttribute('aria-pressed')).toBe('true')
  const cells = [...root.querySelectorAll<HTMLElement>('[data-icon]')]
  expect(cells.every((cell) => cell.textContent!.trim() === cell.dataset['icon'])).toBe(true)
  expect(cells).toHaveLength(Object.keys(icons).length)
  names.click()
  // Few hits have their names by themselves; taken away, they stay so until the next search.
  await find('bin')
  expect(names.getAttribute('aria-pressed')).toBe('true')
  names.click()
  await settle(1)
  expect(root.querySelector<HTMLElement>('[data-icon="trash"]')!.textContent!.trim()).toBe('')
  await find('bank')
  expect(names.getAttribute('aria-pressed')).toBe('true')
})

test('right to left the arrow keys go where they point', async () => {
  const { root, input, key } = open()
  root.style.direction = 'rtl'
  input.focus()
  await key('ArrowDown')
  expect([await key('ArrowLeft'), await key('ArrowRight')]).toEqual(['menu', 'house'])
})

test('letters that make a word in an input method copy nothing', async () => {
  const write = spyOn({ write: async () => {} }, 'write')
  const { input, find } = open(write)
  await find('bank')
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }))
  await settle(1)
  expect(write).not.toHaveBeenCalled()
})

test('a name that is too long for one column takes two, so that it stays in one line', async () => {
  const { root, find } = open()
  await find('warning')
  expect(root.querySelector<HTMLElement>('[data-icon="triangle-exclamation-point"]')!.dataset['long']).toBe('true')
  await find('truck')
  expect(root.querySelector<HTMLElement>('[data-icon="truck"]')!.dataset['long']).toBeUndefined()
})
