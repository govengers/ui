// CommandPalette mounted (D69): a list that changes once per text, Enter at every moment, what a stray
// Enter must not do, one level down and back, recents per identity, what is said and to whom.
import { afterEach, describe, expect, jest, test } from 'bun:test'
import type { PaletteCommand, PaletteGroup, PaletteResult, RecentPick } from './palette'
import { mount, type Mounted } from '../../../scripts/test/mount'
import { useAgentAction } from '../../agent/registry'
import CommandPalette from './CommandPalette.vue'
import { defineComponent, h, nextTick, ref } from 'vue'

let palette: Mounted | undefined
afterEach(() => {
  palette?.unmount()
  palette = undefined
  jest.useRealTimers()
  localStorage.clear()
})

/** A group as a server's: asked 150 ms after the last key. */
const remote = (key: string, label: string, search: (text: string) => Promise<PaletteResult[]>): PaletteGroup => ({ key, label, wait: 150, search: (_, text) => search(text) })
const later = (ms: number, results: PaletteResult[]): Promise<PaletteResult[]> => new Promise((resolve) => setTimeout(() => resolve(results), ms))
const tasks = remote('tasks', 'Tasks', async (text) => [{ id: 't1', label: `Task ${text}` }])
const picks: RecentPick[] = []
let ran = 0

// The page binds a mutating action whose description matches the search text.
const Page = defineComponent({
  setup() {
    useAgentAction({ name: 'createTask', description: 'Adds a card to the backlog.', page: 'test', mutating: true }, () => void ran++)
    return () => h(CommandPalette, { groups: [tasks], inline: true, hotkey: '', onSelect: (pick: RecentPick) => picks.push(pick) })
  },
})
const show = (props: Record<string, unknown>): Mounted => {
  picks.length = ran = 0
  return palette = mount(CommandPalette, () => ({ inline: true, hotkey: '', onSelect: (pick: RecentPick) => picks.push(pick), ...props }))
}

/** Microtasks and renders only: the timers are fake here. */
async function flush(): Promise<void> {
  for (let round = 0; round < 5; round++) await nextTick()
}
async function pass(ms: number): Promise<void> {
  jest.advanceTimersByTime(ms)
  await flush()
}
const field = (root: HTMLElement): HTMLInputElement => root.querySelector<HTMLInputElement>('input[name="palette"]')!
async function type(root: HTMLElement, text: string, wait = 200): Promise<void> {
  field(root).value = text
  field(root).dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
  await pass(wait)
}
async function press(root: HTMLElement, key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  field(root).dispatchEvent(event)
  await flush()
  return event
}
const options = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('[role="option"]')]
const listed = (root: HTMLElement): string[] => options(root).map((option) => option.querySelector('.ui-palette-option__label')!.textContent!.trim())
const headings = (root: HTMLElement): string[] => [...root.querySelectorAll('.ui-command-palette__heading')].map((heading) => heading.textContent!.trim())
const marked = (root: HTMLElement): string | undefined => {
  const option = root.querySelector('[role="option"][aria-selected="true"]')
  expect(field(root).getAttribute('aria-activedescendant')).toBe(option?.id ?? null)
  return option?.querySelector('.ui-palette-option__label')?.textContent?.trim()
}
const said = (root: HTMLElement): string => root.querySelector('[role="status"]')!.textContent!.trim()

describe('a list that changes once per text', () => {
  test('its marked row comes into sight for the one who types, and never moves the page around it by itself', async () => {
    jest.useFakeTimers()
    const { scrollIntoView } = HTMLElement.prototype
    let times = 0
    HTMLElement.prototype.scrollIntoView = () => void times++
    try {
      const { root } = show({ groups: [tasks], initialText: 'plan' })
      await pass(200)
      expect([listed(root), times]).toEqual([['Task plan'], 0])
      field(root).focus()
      await type(root, 'plant')
      expect([listed(root), times]).toEqual([['Task plant'], 1])
    } finally {
      HTMLElement.prototype.scrollIntoView = scrollIntoView
    }
  })

  test('it stays as it was until everybody answered, then all of it is new', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [tasks, remote('people', 'People', (text) => later(60, [{ id: 'p1', label: `Person ${text}` }]))] })
    await type(root, 'a', 400)
    expect(listed(root)).toEqual(['Task a', 'Person a'])
    await type(root, 'ab', 160)
    expect(listed(root)).toEqual(['Task a', 'Person a'])
    await pass(60)
    expect(listed(root)).toEqual(['Task ab', 'Person ab'])
    expect(marked(root)).toBe('Task ab')
  })

  test('a slow group, wherever it stands, comes in below, and nothing above it moves or loses its mark', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('files', 'Files', (text) => later(3000, [{ id: 'f1', label: `File ${text}` }])), tasks], commands: [{ id: 'fix', label: 'Repair', words: ['fix'] }] })
    await type(root, 'fix', 390)
    expect([listed(root), headings(root)]).toEqual([['Repair'], ['Commands']])
    await pass(20)
    expect(listed(root)).toEqual(['Task fix', 'Repair'])
    expect(marked(root)).toBe('Task fix')
    expect(root.textContent).toContain('Still searching: Files')
    await pass(3000)
    expect(listed(root)).toEqual(['Task fix', 'Repair', 'File fix'])
    expect(marked(root)).toBe('Task fix')
    expect(root.textContent).not.toContain('Still searching')
  })

  test('what is in memory is there in the same frame', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [{ key: 'looks', label: 'Looks', search: (_: unknown, text: string) => [{ id: '1', label: `Look ${text}` }] }] })
    await type(root, 'ink', 0)
    expect(listed(root)).toEqual(['Look ink'])
  })

  test('the way to all of a group is offered like a result and not counted as one', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [{ key: 'tasks', label: 'Tasks', all: () => '/tasks', search: async () => ({ results: [{ id: '1', label: 'One' }, { id: '2', label: 'Two' }], total: 15 }) }] })
    await type(root, 'o')
    expect([listed(root), said(root)]).toEqual([['One', 'Two', 'Show all 15'], '2 results'])
  })

  test('a group with nothing is not listed; one that fails says so below and is asked again', async () => {
    jest.useFakeTimers()
    let broken = true
    const asked: string[] = []
    const { root } = show({ groups: [remote('none', 'Nothing here', async () => { asked.push('none'); return [] }), remote('letters', 'Letters', async () => { asked.push('letters'); if (broken) throw new Error('refused'); return [{ id: 'l', label: 'Letter' }] }), tasks] })
    await type(root, 'fix')
    expect(headings(root)).toEqual(['Tasks'])
    expect(root.querySelector('[data-failed]')?.textContent).toContain('Could not search: Letters')
    expect(said(root)).toBe('1 result. Could not search: Letters')
    broken = false
    asked.length = 0
    root.querySelector<HTMLButtonElement>('[data-failed] button')!.click()
    await pass(200)
    // Only that one is asked again, and it comes in below what stands there.
    expect(asked).toEqual(['letters'])
    expect(headings(root)).toEqual(['Tasks', 'Letters'])
    expect(root.querySelector('[data-failed]')).toBeNull()
  })

  test('asked again while the next text is on its way, nobody is asked twice', async () => {
    jest.useFakeTimers()
    const asked: string[] = []
    const { root } = show({ groups: [remote('letters', 'Letters', async (text) => { asked.push(text); throw new Error('refused') }), tasks] })
    await type(root, 'fix')
    await type(root, 'fixe', 50)
    root.querySelector<HTMLButtonElement>('[data-failed] button')!.click()
    await pass(200)
    expect(asked).toEqual(['fix', 'fixe'])
  })

  test('nobody answers: that is said after a moment, and after ten seconds that it could not be searched', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('people', 'People', () => new Promise(() => undefined))] })
    await type(root, 'fix', 420)
    expect(said(root)).toBe('Still searching: People')
    await pass(10_000)
    expect(said(root)).toBe('Could not search: People')
    expect(root.querySelector('[data-failed] button')).not.toBeNull()
  })
})

describe('Enter', () => {
  test('before the answer is there it is kept, and opens what the answer brings', async () => {
    jest.useFakeTimers()
    palette = mount(Page)
    picks.length = ran = 0
    await type(palette.root, 'back', 30)
    await press(palette.root, 'Enter')
    expect(picks).toEqual([])
    await pass(200)
    expect(picks.map((pick) => pick.id)).toEqual(['t1'])
    expect(ran).toBe(0)
  })

  test('it waits for the slow ones when the quick ones have nothing', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('people', 'People', async () => []), remote('files', 'Files', () => later(2000, [{ id: 'f1', label: 'File' }]))] })
    await type(root, 'fi', 30)
    await press(root, 'Enter')
    await pass(600)
    expect(picks).toEqual([])
    await pass(2000)
    expect(picks.map((pick) => pick.id)).toEqual(['f1'])
  })

  test('pressed when the quick ones had nothing it waits for the slow ones as well', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('people', 'People', async () => []), remote('files', 'Files', () => later(2000, [{ id: 'f1', label: 'File' }]))] })
    await type(root, 'fi', 600)
    await press(root, 'Enter')
    expect(picks).toEqual([])
    await pass(2000)
    expect(picks.map((pick) => pick.id)).toEqual(['f1'])
  })

  test('a row of the text before is not opened by an arrow and Enter that came before the answer', async () => {
    jest.useFakeTimers()
    const people = remote('people', 'People', async (text) => (text === 'a' ? ['1', '2'] : ['2', '3']).map((id) => ({ id, label: `Person ${id}` })))
    const { root } = show({ groups: [people] })
    await type(root, 'a')
    await type(root, 'ab', 30)
    await press(root, 'ArrowDown')
    await press(root, 'Enter')
    await pass(200)
    // It is there still: that one was chosen.
    expect(picks.map(({ id }) => id)).toEqual(['2'])
    await type(root, 'a')
    await type(root, 'ab', 30)
    await press(root, 'Enter')
    await press(root, 'ArrowUp')
    await press(root, 'ArrowUp')
    expect(marked(root)).toBe('Person 1')
    await press(root, 'Enter')
    await pass(200)
    // Gone: then nothing is opened, not another one in its place.
    expect(picks).toHaveLength(1)
    // Nor by an Enter that comes a moment after the answer: nothing is marked until somebody marks it.
    expect(marked(root)).toBeUndefined()
    await press(root, 'Enter')
    expect(picks).toHaveLength(1)
    await press(root, 'ArrowDown')
    expect(marked(root)).toBe('Person 2')
  })

  test('the whole name of a record is marked before a customer that only happens to match', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('people', 'People', async () => [{ id: 'p', label: 'Order SO-1 and sons' }]), remote('orders', 'Orders', async () => [{ id: 'o1', label: 'SO-10' }, { id: 'o2', label: 'SO-1' }])] })
    await type(root, 'so-1')
    expect([listed(root)[0], marked(root)]).toEqual(['Order SO-1 and sons', 'SO-1'])
  })

  test('closed before the answer, it opens nothing any more', async () => {
    jest.useFakeTimers()
    const open = ref(true)
    picks.length = 0
    palette = mount(CommandPalette, () => ({ groups: [tasks], hotkey: '', open: open.value, 'onUpdate:open': (now: boolean) => { open.value = now }, onSelect: (pick: RecentPick) => picks.push(pick) }))
    await flush()
    await type(palette.root, 'back', 30)
    await press(palette.root, 'Enter')
    open.value = false
    await pass(400)
    expect(picks).toEqual([])
  })

  test('another letter after it takes it back', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [tasks] })
    await type(root, 'ba', 30)
    await press(root, 'Enter')
    await type(root, 'bac')
    expect(picks).toEqual([])
  })

  test('something that changes data asks for a second Enter while its name is typed in part only; chosen by an arrow or by a press it runs', async () => {
    jest.useFakeTimers()
    const Bare = defineComponent({
      setup() {
        useAgentAction({ name: 'createTask', description: 'Adds a card to the backlog.', page: 'test', mutating: true }, () => void ran++)
        return () => h(CommandPalette, { inline: true, hotkey: '' })
      },
    })
    ran = 0
    palette = mount(Bare)
    const { root } = palette
    await type(root, 'backlog')
    expect([listed(root), marked(root)]).toEqual([['Create task'], 'Create task'])
    // Whoever looks for somebody by that beginning means no task: a quick second one is still the first.
    await press(root, 'Enter')
    await press(root, 'Enter')
    expect([ran, said(root), options(root)[0]!.textContent]).toEqual([0, 'Create task. Press Enter again to run it', expect.stringContaining('Press Enter again to run it')])
    await pass(600)
    await press(root, 'Enter')
    expect([ran, said(root)]).toEqual([1, '1 result'])
    // Another letter is another question.
    await press(root, 'Enter')
    await type(root, 'create ta')
    await pass(600)
    await press(root, 'Enter')
    expect(ran).toBe(1)
    await press(root, 'ArrowDown')
    await press(root, 'Enter')
    expect(ran).toBe(2)
    await type(root, 'create task')
    await press(root, 'Enter')
    expect(ran).toBe(3)
    await type(root, 'create')
    options(root)[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await flush()
    expect(ran).toBe(4)
  })

  test('pressed before the answer it asks as well, when the answer brings nothing but that', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('people', 'People', async () => [])], commands: [{ id: 'send', label: 'Send reminders', mutating: true, run: () => ran++ }] })
    await type(root, 'sen', 30)
    await press(root, 'Enter')
    await pass(400)
    expect([ran, said(root)]).toEqual([0, 'Send reminders. Press Enter again to run it'])
  })

  test('an arrow on Clear leads back into the field: Enter then means the row, not the Button', async () => {
    jest.useFakeTimers()
    const { root } = show({ commands: ['invoice', 'reminder'].map((what) => ({ id: what, label: `Send ${what}`, run: () => ran++ })) })
    await type(root, 'send', 0)
    const clear = root.querySelector<HTMLElement>('.ui-command-palette__clear')!
    clear.focus()
    clear.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flush()
    expect(document.activeElement).toBe(field(root))
    expect(marked(root)).toBe('Send reminder')
  })

  test('two that change data begin alike: Enter asks about the first, and an arrow leads to the other', async () => {
    jest.useFakeTimers()
    const { root } = show({ commands: ['invoice', 'reminder'].map((what) => ({ id: what, label: `Send ${what}`, mutating: true, run: () => ran++ })) })
    await type(root, 'send', 0)
    await press(root, 'Enter')
    expect([ran, said(root)]).toEqual([0, 'Send invoice. Press Enter again to run it'])
    await press(root, 'ArrowDown')
    expect([marked(root), said(root)]).toEqual(['Send reminder', '2 results'])
  })

  test('what cannot be undone asks in its row; a double click and a held key are no answer', async () => {
    jest.useFakeTimers()
    const { root } = show({ commands: [{ id: 'delete', label: 'Delete draft', danger: true, run: () => ran++ }, { id: 'other', label: 'Rename draft', run: () => undefined }] satisfies PaletteCommand[] })
    await press(root, 'ArrowDown')
    await press(root, 'Enter')
    expect([ran, options(root)[0]!.textContent]).toEqual([0, expect.stringContaining('Cannot be undone')])
    await press(root, 'Enter', { repeat: true })
    expect(ran).toBe(0)
    await press(root, 'ArrowDown')
    expect(options(root)[0]!.textContent).not.toContain('Cannot be undone')
    options(root)[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    options(root)[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
    // A phone may tell of the second tap as if it were a first one.
    options(root)[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await flush()
    expect(ran).toBe(0)
    expect(said(root)).toBe('Delete draft. Cannot be undone. Press again')
    // Escape takes back the question, not the list.
    expect((await press(root, 'Escape')).defaultPrevented).toBe(true)
    expect([marked(root), said(root)]).toEqual(['Delete draft', ''])
    // A question nobody answered is asked again.
    await press(root, 'Enter')
    await pass(10_100)
    await press(root, 'Enter')
    expect(ran).toBe(0)
    await pass(600)
    await press(root, 'Enter')
    // Done, it asks no more where the list stays open.
    expect([ran, options(root)[0]!.textContent]).toEqual([1, expect.not.stringContaining('Cannot be undone')])
  })

  test('a yes to one draft is none to the next one that takes its place', async () => {
    jest.useFakeTimers()
    const draft = ref('SO-1')
    ran = 0
    palette = mount(CommandPalette, () => ({ inline: true, hotkey: '', commands: [{ id: 'delete', label: `Delete ${draft.value}`, danger: true, run: () => ran++ }] }))
    const { root } = palette
    await press(root, 'ArrowDown')
    await press(root, 'Enter')
    await pass(600)
    draft.value = 'SO-2'
    await flush()
    await press(root, 'Enter')
    expect([ran, said(root)]).toEqual([0, 'Delete SO-2. Cannot be undone. Press again'])
    await pass(600)
    await press(root, 'Enter')
    expect(ran).toBe(1)
  })

  test('a finger that scrolls marks nothing, a mouse marks what it is over', async () => {
    jest.useFakeTimers()
    const { root } = show({ commands: ['one', 'two', 'three'].map((id) => ({ id, label: id, run: () => undefined })) })
    await flush()
    const move = async (at: number, pointerType: string): Promise<string | undefined> => {
      options(root)[at]!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType }))
      await flush()
      return marked(root)
    }
    expect([await move(1, 'touch'), await move(2, 'mouse')]).toEqual([undefined, 'three'])
  })

  test('a pasted text marks the top result, above the actions of the page', async () => {
    jest.useFakeTimers()
    palette = mount(Page)
    await type(palette.root, 'back')
    expect(listed(palette.root)).toEqual(['Task back', 'Create task'])
    expect(marked(palette.root)).toBe('Task back')
  })
})

describe('one level down', () => {
  const chosen = ref('light')
  const commands = (): PaletteCommand[] => [{ id: 'new', label: 'New order' }, { id: 'theme', label: 'Theme', detail: chosen.value, items: ['light', 'dark'].map((id) => ({ id, label: id, checked: id === chosen.value, run: () => (chosen.value = id) })) }]
  test('Enter goes in, on what is set; Escape and Backspace come back to where it was', async () => {
    jest.useFakeTimers()
    palette = mount(CommandPalette, () => ({ inline: true, hotkey: '', commands: commands() }))
    const { root } = palette
    chosen.value = 'dark'
    await type(root, 'them')
    await press(root, 'Enter')
    expect([field(root).value, listed(root), marked(root)]).toEqual(['', ['light', 'dark'], 'dark'])
    expect((await press(root, 'Escape')).defaultPrevented).toBe(true)
    // What was typed there is there again.
    expect([field(root).value, listed(root), marked(root)]).toEqual(['them', ['Theme'], 'Theme'])
    await press(root, 'Enter')
    // Held down to empty the field it does not go on into the one above.
    await press(root, 'Backspace', { repeat: true })
    expect(listed(root)).toEqual(['light', 'dark'])
    await press(root, 'Backspace')
    expect(marked(root)).toBe('Theme')
    await press(root, 'Enter')
    await press(root, 'ArrowUp')
    await press(root, 'Enter')
    expect(chosen.value).toBe('light')
  })
})

describe('nothing found', () => {
  const none = [remote('tasks', 'Tasks', async () => [])]
  test('the text stays, is named, and can be cleared', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: none })
    await type(root, 'zebra')
    expect(field(root).value).toBe('zebra')
    expect(said(root)).toBe('Nothing matches “zebra”')
    ;[...root.querySelectorAll('button')].find((button) => button.textContent!.includes('Clear search'))!.click()
    await flush()
    expect([field(root).value, document.activeElement === field(root)]).toEqual(['', true])
  })

  test('the page offers what to do with it, one Enter away', async () => {
    jest.useFakeTimers()
    const made: string[] = []
    const { root } = show({ groups: none, otherwise: (text: string) => [{ id: 'create', label: `Create “${text}”`, run: () => made.push(text) }] })
    await type(root, 'zebra')
    expect(marked(root)).toBe('Create “zebra”')
    await press(root, 'Enter')
    expect(made).toEqual(['zebra'])
  })
})

describe('recent picks', () => {
  const secret = async (root: HTMLElement, text = 'secret'): Promise<void> => {
    await type(root, text)
    options(root)[0]!.click()
    await flush()
  }

  test('a storage that refuses the pick still opens it', async () => {
    jest.useFakeTimers()
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
    try {
      const { root } = show({ groups: [tasks] })
      await secret(root, 'fix')
      expect(picks.map((pick) => pick.id)).toEqual(['t1'])
    } finally {
      Storage.prototype.setItem = setItem
    }
  })

  test('they belong to the identity that made them', async () => {
    jest.useFakeTimers()
    const { root, pair, pairFor } = show({ groups: [tasks] })
    await secret(root)
    await type(root, '')
    expect(root.textContent).toContain('Task secret')
    pair.value.end()
    pair.value = pairFor('test:bob')
    await flush()
    expect(root.textContent).not.toContain('Task secret')
  })

  test('an ended connection shows none and removes them, before any new pair, and clears what was typed', async () => {
    jest.useFakeTimers()
    const { root, pair } = show({ groups: [tasks] })
    await secret(root)
    await type(root, 'sec', 0)
    pair.value.end()
    await flush()
    expect(root.textContent).not.toContain('Task secret')
    expect(field(root).value).toBe('')
    expect(localStorage.length).toBe(0)
  })

  test("a pair without an identity, and storageKey '', keep none", async () => {
    jest.useFakeTimers()
    const { root, pair, pairFor, unmount } = show({ groups: [tasks] })
    pair.value.end()
    pair.value = pairFor('')
    await flush()
    await secret(root)
    expect(localStorage.length).toBe(0)
    await type(root, '')
    expect(listed(root)).toEqual([])
    unmount()
    const other = show({ groups: [tasks], storageKey: '' })
    await secret(other.root)
    await type(other.root, '')
    expect(listed(other.root)).toEqual([])
  })
})

test('a result says which record it is', async () => {
  jest.useFakeTimers()
  const { root } = show({ groups: [tasks] })
  await type(root, 'plan')
  expect(options(root)[0]!.dataset['record']).toBe('tasks:t1')
})

test('the listbox owns options only and exists only with one; the state is said outside it', async () => {
  jest.useFakeTimers()
  let answer: () => Promise<PaletteResult[]> = async () => []
  const { root } = show({ groups: [remote('tasks', 'Tasks', () => answer())] })
  const status = root.querySelector('[role="status"]')!
  const collapsed = (): void => {
    expect(root.querySelector('[role="listbox"]')).toBeNull()
    expect([field(root).getAttribute('aria-expanded'), field(root).hasAttribute('aria-controls')]).toEqual(['false', false])
  }
  collapsed()
  expect(status.textContent).toBe('')
  await type(root, 'zebra')
  collapsed()
  answer = () => Promise.reject(new Error('offline'))
  await type(root, 'zebras')
  collapsed()
  expect(root.textContent).not.toContain('Nothing matches')
  answer = async () => [{ id: 't1', label: 'Zebra crossing' }]
  await type(root, 'zebra')
  const list = root.querySelector('[role="listbox"]')!
  expect([field(root).getAttribute('aria-expanded'), field(root).getAttribute('aria-controls'), list.getAttribute('aria-label')]).toEqual(['true', list.id, 'Results'])
  // The very element that was there from the start, or its text would go unheard.
  expect(root.querySelectorAll('[role="status"]')).toHaveLength(1)
  expect(root.querySelector('[role="status"]')).toBe(status)
  expect(list.contains(status)).toBe(false)
  expect(status.textContent).toBe('1 result')
  // Nameless and scrolling: without this a browser stops at it on Tab.
  expect(list.parentElement?.getAttribute('tabindex')).toBe('-1')
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  list.querySelector('[role="presentation"]')!.dispatchEvent(down)
  expect(down.defaultPrevented).toBe(true) // the focus stays in the input
})

test('typed words are marked, and a label stays text', async () => {
  jest.useFakeTimers()
  const { root } = show({ groups: [remote('tasks', 'Tasks', async () => [{ id: 't1', label: 'Fix the login <b>now</b>', hint: 'login page' }])] })
  await type(root, 'login fix')
  const [option] = options(root)
  expect([...option!.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['Fix', 'login', 'login'])
  expect(option!.querySelector('b')).toBeNull()
  expect(option!.textContent).toContain('Fix the login <b>now</b>')
})

test('the preview gets the marked record, or the command', async () => {
  jest.useFakeTimers()
  const slots = { preview: ({ pick, command }: { pick?: RecentPick; command?: PaletteCommand }) => h('i', pick ? `${pick.group} ${pick.id}` : command?.id ?? 'nothing') }
  palette = mount(CommandPalette, () => ({ groups: [tasks], commands: [{ id: 'reverse', label: 'Reverse', words: ['back'] }], inline: true, hotkey: '' }), slots)
  const { root } = palette
  const seen = (): string => root.querySelector('i')?.textContent ?? ''
  expect(seen()).toBe('nothing')
  await type(root, 'back')
  expect(seen()).toBe('tasks t1')
  await press(root, 'ArrowDown')
  expect(seen()).toBe('reverse')
})

describe('the dialog', () => {
  test('its key opens and closes it, it begins with the text of the page, and Cancel leads out', async () => {
    jest.useFakeTimers()
    const open = ref(false)
    palette = mount(CommandPalette, () => ({ groups: [tasks], open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), initialText: 'side panel' }))
    const { root } = palette
    const hotkey = async (): Promise<void> => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }))
      await flush()
    }
    await hotkey()
    expect(open.value).toBe(true)
    await pass(200)
    expect(listed(root)).toEqual(['Task side panel'])
    await hotkey()
    expect(open.value).toBe(false)
    await hotkey()
    root.querySelector<HTMLButtonElement>('.ui-command-palette__cancel')!.click()
    await flush()
    expect([open.value, root.querySelector('dialog')!.open]).toEqual([false, false])
  })

  test('the field keeps the focus: Tab goes round, and a press beside the controls takes nothing away', async () => {
    jest.useFakeTimers()
    const open = ref(true)
    palette = mount(CommandPalette, () => ({ groups: [tasks], open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now) }))
    const { root } = palette
    await flush()
    const cancel = root.querySelector<HTMLButtonElement>('.ui-command-palette__cancel')!
    field(root).focus()
    const tab = async (from: Element, shiftKey = false): Promise<void> => {
      const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
      from.dispatchEvent(event)
      await flush()
      expect(event.defaultPrevented).toBe(true)
    }
    await tab(field(root))
    expect(document.activeElement).toBe(cancel)
    await tab(cancel)
    expect(document.activeElement).toBe(field(root))
    await tab(field(root), true)
    expect(document.activeElement).toBe(cancel)
    for (const [selector, prevented] of [['.ui-command-palette__keys', true], ['.ui-command-palette__icon', true], ['input', false], ['button', false]] as const) {
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      root.querySelector(selector)!.dispatchEvent(down)
      expect([selector, down.defaultPrevented]).toEqual([selector, prevented])
    }
  })

  test('a row that leads somewhere is a link, one that does something a Button: with Ctrl it is the browser that opens a link, Tab passes both by, and a press leaves the focus in the field', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [remote('tasks', 'Tasks', async () => [{ id: 't1', label: 'Task plan', to: '/tasks/t1' }, { id: 't2', label: 'Task plain' }])] })
    await type(root, 'pla')
    expect(options(root).map((option) => [option.tagName, option.getAttribute('href'), option.tabIndex, option.hasAttribute('data-all')])).toEqual([['A', '/tasks/t1', -1, false], ['BUTTON', null, -1, false]])
    for (const option of options(root)) {
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      option.dispatchEvent(down)
      expect(down.defaultPrevented).toBe(true)
    }
    const click = async (init: MouseEventInit): Promise<boolean> => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
      // What the browser would do with it: there is no other tab here.
      let prevented = false
      root.addEventListener('click', (each) => { prevented = each.defaultPrevented; each.preventDefault() }, { once: true })
      options(root)[0]!.dispatchEvent(event)
      await flush()
      return prevented
    }
    expect([await click({ ctrlKey: true }), picks.length]).toEqual([false, 0])
    expect([await click({}), picks]).toEqual([true, [{ group: 'tasks', id: 't1', label: 'Task plan', to: '/tasks/t1' }]])
  })

  test('with nothing to offer it is its field alone, until the first letter; what the application can do keeps it open', async () => {
    jest.useFakeTimers()
    const { root } = show({ groups: [tasks] })
    const bare = (): boolean => root.querySelector('dialog')!.hasAttribute('data-bare')
    expect(bare()).toBe(true)
    await type(root, 'f', 0)
    expect(bare()).toBe(false)
    await type(root, '')
    expect(bare()).toBe(false)
    palette!.unmount()
    const other = show({ groups: [tasks], nav: [{ label: 'Orders', to: '/orders' }] })
    expect(other.root.querySelector('dialog')!.hasAttribute('data-bare')).toBe(false)
    expect([headings(other.root), listed(other.root)]).toEqual([['Go to'], ['Orders']])
  })
})
