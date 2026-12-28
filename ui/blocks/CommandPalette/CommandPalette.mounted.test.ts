// CommandPalette mounted (D69): picks under a refusing storage, recents per identity, the active
// option after a paste, the order of results and actions, the no-results hint and the marked words.
import { afterEach, describe, expect, jest, test } from 'bun:test'
import type { PaletteGroup, RecentPick } from './palette'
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

const groups: PaletteGroup[] = [{ key: 'tasks', label: 'Tasks', search: async (_, text) => [{ id: 't1', label: `Task ${text}` }] }]
const picks: RecentPick[] = []
let ran = 0

// The page binds a mutating action whose description matches the search text.
const Page = defineComponent({
  setup() {
    useAgentAction({ name: 'createTask', description: 'Adds a card to the backlog.', page: 'test', mutating: true }, () => void ran++)
    return () => h(CommandPalette, { groups, inline: true, hotkey: '', onSelect: (pick: RecentPick) => picks.push(pick) })
  },
})

/** Microtasks and renders only: the timers are fake here. */
async function flush(): Promise<void> {
  for (let round = 0; round < 5; round++) await nextTick()
}

async function type(root: HTMLElement, text: string, wait = 200): Promise<HTMLInputElement> {
  const input = root.querySelector('input[name="palette"]') as HTMLInputElement
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  jest.advanceTimersByTime(wait)
  await flush()
  return input
}

const listed = (root: HTMLElement): string[] => [...root.querySelectorAll('[role="option"]')].map((option) => option.textContent ?? '')
const enter = (input: HTMLInputElement): boolean => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))

describe('CommandPalette', () => {
  test('a pasted text makes the top result active, above the quick actions', async () => {
    jest.useFakeTimers()
    palette = mount(Page)
    const input = await type(palette.root, 'back')
    const options = [...palette.root.querySelectorAll('[role="option"]')].map((option) => option.textContent ?? '')
    expect(options[0]).toContain('Task back')
    expect(options[1]).toContain('Create task')
    expect(input.getAttribute('aria-activedescendant')).toBe(palette.root.querySelector('[role="option"]')?.id ?? 'none')
  })

  test('a storage that refuses the pick still opens it', async () => {
    jest.useFakeTimers()
    picks.length = 0
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
    try {
      palette = mount(Page)
      await type(palette.root, 'fix')
      ;(palette.root.querySelector('[role="option"]') as HTMLElement).click()
      expect(picks.map((pick) => pick.id)).toEqual(['t1'])
    } finally {
      Storage.prototype.setItem = setItem
    }
  })

  test('recent picks belong to the identity that made them', async () => {
    jest.useFakeTimers()
    palette = mount(Page)
    await type(palette.root, 'secret')
    ;(palette.root.querySelector('[role="option"]') as HTMLElement).click()
    await type(palette.root, '')
    expect(palette.root.textContent).toContain('Task secret')
    palette.pair.value.end()
    palette.pair.value = palette.pairFor('test:bob')
    await flush()
    expect(palette.root.textContent).not.toContain('Task secret')
  })

  test('Enter before the answers arrive runs no action, and opens the top result after', async () => {
    jest.useFakeTimers()
    picks.length = 0
    ran = 0
    palette = mount(Page)
    const input = await type(palette.root, 'back', 30)
    enter(input)
    expect(ran).toBe(0)
    jest.advanceTimersByTime(200)
    await flush()
    enter(input)
    expect(ran).toBe(0)
    expect(picks.map((pick) => pick.id)).toEqual(['t1'])
  })

  test('a mutating action is never the default: Enter runs it only after an arrow chose it', async () => {
    jest.useFakeTimers()
    ran = 0
    const none: PaletteGroup[] = [{ key: 'tasks', label: 'Tasks', search: async () => [] }]
    const Bare = defineComponent({
      setup() {
        useAgentAction({ name: 'createTask', description: 'Adds a card to the backlog.', page: 'test', mutating: true }, () => void ran++)
        return () => h(CommandPalette, { groups: none, inline: true, hotkey: '' })
      },
    })
    palette = mount(Bare)
    const input = await type(palette.root, 'backlog')
    expect(listed(palette.root).join()).toContain('Create task')
    enter(input)
    await flush()
    expect(ran).toBe(0)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flush()
    enter(input)
    await flush()
    expect(ran).toBe(1)
  })

  test('an ended connection shows no recent pick and removes them, before any new pair', async () => {
    jest.useFakeTimers()
    palette = mount(Page)
    await type(palette.root, 'secret')
    ;(palette.root.querySelector('[role="option"]') as HTMLElement).click()
    await type(palette.root, 'sec', 0)
    palette.pair.value.end()
    await flush()
    expect(palette.root.textContent).not.toContain('Task secret')
    expect((palette.root.querySelector('input[name="palette"]') as HTMLInputElement).value).toBe('')
    expect(localStorage.length).toBe(0)
  })

  test('a pair without an identity keeps no recent picks', async () => {
    jest.useFakeTimers()
    palette = mount(Page)
    palette.pair.value.end()
    palette.pair.value = palette.pairFor('')
    await flush()
    await type(palette.root, 'secret')
    ;(palette.root.querySelector('[role="option"]') as HTMLElement).click()
    expect(localStorage.length).toBe(0)
    await type(palette.root, '')
    expect(listed(palette.root).join()).not.toContain('Task secret')
    palette.pair.value.end()
    palette.pair.value = palette.pairFor('')
    await flush()
    expect(listed(palette.root).join()).not.toContain('Task secret')
  })

  test("storageKey '' lists no pick, neither for the identity nor for the next", async () => {
    jest.useFakeTimers()
    palette = mount(CommandPalette, () => ({ groups, inline: true, hotkey: '', storageKey: '' }))
    await type(palette.root, 'secret-of-ada')
    ;(palette.root.querySelector('[role="option"]') as HTMLElement).click()
    await type(palette.root, '')
    expect(listed(palette.root).join()).not.toContain('Task secret-of-ada')
    palette.pair.value.end()
    palette.pair.value = palette.pairFor('test:bob')
    await flush()
    expect(listed(palette.root).join()).not.toContain('Task secret-of-ada')
  })

  test('a text nothing matches stays in the input and the list says what to try', async () => {
    jest.useFakeTimers()
    const none: PaletteGroup[] = [{ key: 'tasks', label: 'Tasks', search: async () => [] }]
    palette = mount(CommandPalette, () => ({ groups: none, inline: true, hotkey: '' }))
    const input = await type(palette.root, 'zebra')
    expect(input.value).toBe('zebra')
    const status = palette.root.querySelector('[role="status"]')?.textContent ?? ''
    expect(status).toContain('No results')
    expect(status).toContain('Check the spelling or try fewer words')
  })

  test('the listbox owns options only and exists only with one; the state is said outside it', async () => {
    jest.useFakeTimers()
    let answer: () => Promise<{ id: string; label: string }[]> = async () => []
    const one: PaletteGroup[] = [{ key: 'tasks', label: 'Tasks', search: () => answer() }]
    palette = mount(CommandPalette, () => ({ groups: one, inline: true, hotkey: '' }))
    const { root } = palette
    // The debounce starts in a watcher, so it is running only once the typed text was flushed.
    const search = async (text: string): Promise<HTMLInputElement> => {
      const input = await type(root, text, 0)
      jest.advanceTimersByTime(200)
      await flush()
      return input
    }
    const status = root.querySelector('[role="status"]') as HTMLElement
    const collapsed = (input: HTMLInputElement): void => {
      expect(root.querySelector('[role="listbox"]')).toBeNull()
      expect([input.getAttribute('aria-expanded'), input.hasAttribute('aria-controls')]).toEqual(['false', false])
    }
    collapsed(root.querySelector('input[name="palette"]') as HTMLInputElement)
    expect(status.textContent).toBe('')

    collapsed(await search('zebra'))
    expect(status.textContent).toContain('No results')

    answer = () => Promise.reject(new Error('offline'))
    collapsed(await search('zebras'))
    expect(status.textContent).toBe('Tasks: Search failed')
    expect(root.textContent).not.toContain('No results')
    expect(root.querySelector('.ui-command-palette__failed')).not.toBeNull()

    answer = async () => [{ id: 't1', label: 'Zebra crossing' }]
    const input = await search('zebra')
    const list = root.querySelector('[role="listbox"]') as HTMLElement
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(list.id)
    expect(list.getAttribute('aria-label')).toBe('Results')
    // The very element that was there from the start, or its text would go unheard.
    expect(root.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(root.querySelector('[role="status"]')).toBe(status)
    expect(list.contains(status)).toBe(false)
    // Nameless and scrolling: without this a browser stops at it on Tab.
    expect(list.parentElement?.getAttribute('tabindex')).toBe('-1')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    list.querySelector('[role="presentation"]')!.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true) // the focus stays in the input
    expect(status.textContent).toBe('')
  })

  test('typed words are marked in the labels, and a label stays text', async () => {
    jest.useFakeTimers()
    const html: PaletteGroup[] = [{ key: 'tasks', label: 'Tasks', search: async () => [{ id: 't1', label: 'Fix the login <b>now</b>' }] }]
    palette = mount(CommandPalette, () => ({ groups: html, inline: true, hotkey: '' }))
    await type(palette.root, 'login fix')
    const option = palette.root.querySelector('[role="option"]') as HTMLElement
    expect([...option.querySelectorAll('mark.ui-command-palette__match')].map((mark) => mark.textContent)).toEqual(['Fix', 'login'])
    expect(option.querySelector('b')).toBeNull()
    expect(option.textContent).toContain('Fix the login <b>now</b>')
  })

  test('a slow group below does not keep the top result from becoming active', async () => {
    jest.useFakeTimers()
    picks.length = 0
    const slow: PaletteGroup[] = [
      ...groups,
      { key: 'files', label: 'Files', search: (_, text) => new Promise((resolve) => setTimeout(() => resolve([{ id: 'f1', label: `File ${text}` }]), 3000)) },
    ]
    palette = mount(CommandPalette, () => ({ groups: slow, inline: true, hotkey: '', onSelect: (pick: RecentPick) => picks.push(pick) }))
    const input = await type(palette.root, 'fix', 400)
    enter(input)
    expect(picks.map((pick) => pick.id)).toEqual(['t1'])
  })

  test('a slow group above keeps the faster results below it inactive', async () => {
    jest.useFakeTimers()
    picks.length = 0
    const slow: PaletteGroup[] = [
      { key: 'files', label: 'Files', search: (_, text) => new Promise((resolve) => setTimeout(() => resolve([{ id: 'f1', label: `File ${text}` }]), 3000)) },
      ...groups,
    ]
    palette = mount(CommandPalette, () => ({ groups: slow, inline: true, hotkey: '', onSelect: (pick: RecentPick) => picks.push(pick) }))
    const input = await type(palette.root, 'fix', 400)
    enter(input)
    expect(picks).toEqual([])
    jest.advanceTimersByTime(3000)
    await flush()
    enter(input)
    expect(picks.map((pick) => pick.id)).toEqual(['f1'])
  })

  test('the preview gets the marked result, and nothing for an action', async () => {
    jest.useFakeTimers()
    const WithPreview = defineComponent({
      setup() {
        useAgentAction({ name: 'createTask', description: 'Adds a card to the backlog.', page: 'test', mutating: true }, () => undefined)
        return () => h(CommandPalette, { groups, inline: true, hotkey: '' }, { preview: ({ pick }: { pick: RecentPick | undefined }) => h('b', pick ? `${pick.group} ${pick.id} ${pick.label}` : 'nothing') })
      },
    })
    palette = mount(WithPreview)
    const seen = (): string => palette!.root.querySelector('b')?.textContent ?? ''
    expect(seen()).toBe('nothing')
    const input = await type(palette.root, 'back')
    expect(seen()).toBe('tasks t1 Task back')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flush()
    expect(seen()).toBe('nothing')
  })

  test('it opens with the text the page began with', async () => {
    jest.useFakeTimers()
    const open = ref(false)
    palette = mount(CommandPalette, () => ({ groups, hotkey: '', open: open.value, initialText: 'side panel' }))
    open.value = true
    await flush()
    jest.advanceTimersByTime(200)
    await flush()
    expect(listed(palette.root).join()).toContain('Task side panel')
  })

  test('a group is listed when it has something, fails, or keeps somebody waiting', async () => {
    jest.useFakeTimers()
    const three: PaletteGroup[] = [
      { key: 'none', label: 'Nothing here', search: async () => [] },
      { key: 'late', label: 'Late', search: () => new Promise(() => undefined) },
      { key: 'broken', label: 'Broken', search: async () => { throw new Error('refused') } },
      ...groups,
    ]
    palette = mount(CommandPalette, () => ({ groups: three, inline: true, hotkey: '' }))
    const headings = (): string => [...palette!.root.querySelectorAll('.ui-command-palette__heading')].map((heading) => heading.textContent?.trim()).join(' | ')
    await type(palette.root, 'fix')
    expect(headings()).toBe('Broken Search failed | Tasks')
    jest.advanceTimersByTime(300)
    await flush()
    expect(headings()).toBe('Late | Broken Search failed | Tasks')
  })
})
