// OptionList mounted (D69): what useOptions keeps true while a list is open, and what the rows say to
// somebody who does not see them. Combobox, TokenField and ValuePicker test their own fields.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'
import { key, mount, unmountAll } from '../../scripts/test/mount'
import type { ListOption } from '../listbox'
import { fewOptions, rowLimit, useOptions, type OptionListState, type OptionResult, type OptionSource, type OptionValue } from './options'
import { searchDelay } from './search'
import { useOtherValue } from './left'
import OptionList from './OptionList.vue'
import { useSheet } from './phone'

afterEach(unmountAll)

const store: ListOption[] = [
  { value: 'spot', label: 'Follow spot', group: 'Light' }, { value: 'mic', label: 'Microphone', group: 'Sound' }, { value: 'haze', label: 'Haze machine', group: 'Light', disabled: true, note: 'In repair' },
  { value: 'drape', label: 'Drape' }, { value: 'desk', label: 'Desk', group: 'Sound' },
]

async function flush(): Promise<void> {
  for (let round = 0; round < 6; round++) await nextTick()
}

function setup(source: OptionSource, { chosen = [], several = false, standing = false, ...props }: { chosen?: OptionValue[]; several?: boolean; standing?: boolean } & Record<string, unknown> = {}) {
  const values = ref<OptionValue[]>(chosen)
  const taken: OptionValue[] = []
  let list!: OptionListState
  const { root } = mount(defineComponent(() => {
    list = useOptions(source, {
      values: () => values.value,
      several,
      standing,
      take: ({ value }) => {
        taken.push(value)
        values.value = several ? (values.value.includes(value) ? values.value.filter((one) => one !== value) : [...values.value, value]) : [value]
      },
    })
    return () => h(OptionList, { list, label: 'From the store', several, ...props })
  }))
  return {
    root, list, values, taken, flush,
    labels: () => list.rows.value.map(({ label }) => label),
    active: () => list.rows.value[list.active.value]?.value,
    rows: () => [...root.querySelectorAll<HTMLElement>('[role="option"]')],
    box: () => root.querySelector<HTMLElement>('[role="listbox"]')!,
  }
}

describe('on a phone', () => {
  test('a long list is a sheet, and stays one when the phone is turned while it is open', async () => {
    const before = globalThis.matchMedia
    let told = (): void => undefined
    const query = { matches: true, addEventListener: (_: string, listener: () => void) => { told = listener }, removeEventListener: () => undefined }
    globalThis.matchMedia = (() => query) as never
    const turn = (phone: boolean) => { query.matches = phone; told() }
    try {
      const open = ref(false)
      const long = ref(true)
      let sheet!: Readonly<Ref<boolean>>
      mount(defineComponent(() => { sheet = useSheet(open, () => long.value); return () => null }))
      expect(sheet.value).toBe(true)
      open.value = true
      turn(false)
      expect(sheet.value).toBe(true)
      open.value = false
      expect(sheet.value).toBe(false)
      turn(true)
      long.value = false
      expect(sheet.value).toBe(false)
    } finally {
      globalThis.matchMedia = before
    }
  })
})

describe('the rows', () => {
  test('stand by group, those without one first, and count in the order they are drawn', async () => {
    const { list, labels, rows } = setup({ options: store })
    list.show()
    await flush()
    expect(labels()).toEqual(['Drape', 'Follow spot', 'Haze machine', 'Microphone', 'Desk'])
    expect(rows().map((row) => row.dataset['value'])).toEqual(['drape', 'spot', 'haze', 'mic', 'desk'])
    const group = rows()[1]!.closest('[role="group"]')!
    expect(document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent).toBe('Light')
  })

  test('start at the chosen one, and at the first match once something is typed', async () => {
    const { list, active } = setup({ options: store }, { chosen: ['mic'] })
    list.show()
    expect(active()).toBe('mic')
    list.type('d')
    expect(active()).toBe('drape')
  })

  test('a chosen value they do not hold stands on top, by the label the page knows, else as itself', () => {
    const known = setup({ options: store, selected: { value: 'organ', label: 'Organ, 1912' } }, { chosen: ['organ'] })
    known.list.show()
    expect(known.labels()[0]).toBe('Organ, 1912')
    const unknown = setup({ options: store }, { chosen: ['organ'] })
    unknown.list.show()
    expect(unknown.labels()[0]).toBe('organ')
  })

  test('one that is chosen far down a long list stands on top, else nothing would say which it is', () => {
    const zones = Array.from({ length: rowLimit + 20 }, (_, nth) => ({ value: nth, label: `Zone ${nth}` }))
    const far = setup({ options: zones }, { chosen: [rowLimit + 7] })
    far.list.show()
    expect([far.labels()[0], far.labels()[1], far.active()]).toEqual([`Zone ${rowLimit + 7}`, 'Zone 0', rowLimit + 7])
    const near = setup({ options: zones }, { chosen: [3] })
    near.list.show()
    expect([near.labels()[0], near.active()]).toEqual(['Zone 0', 3])
  })

  test('of a long list the chosen ones come first when it opens, and none jumps while it is open', () => {
    const many = Array.from({ length: fewOptions + 3 }, (_, nth) => ({ value: nth, label: `Lamp ${nth}` }))
    const { list, labels, values } = setup({ options: many }, { chosen: [6], several: true })
    list.show()
    expect(labels().slice(0, 2)).toEqual(['Lamp 6', 'Lamp 0'])
    list.take(list.rows.value.findIndex(({ value }) => value === 4))
    expect(values.value).toEqual([6, 4])
    expect(labels().slice(0, 2)).toEqual(['Lamp 6', 'Lamp 0'])
    list.close()
    list.gone()
    list.show()
    expect(labels().slice(0, 3)).toEqual(['Lamp 6', 'Lamp 4', 'Lamp 0'])
  })

  test('are drawn up to a limit, and the list says how many there are', async () => {
    const { list, rows, root } = setup({ options: Array.from({ length: 120 }, (_, nth) => ({ value: nth, label: `Lamp ${nth}` })) })
    list.show()
    await flush()
    expect(rows()).toHaveLength(rowLimit)
    expect(root.textContent).toContain('The first 50 of 120.')
  })

  test('the row that takes the value away is first, and is found by its words', () => {
    const { list, labels, taken } = setup({ options: store, none: 'Nothing from the store' }, { chosen: ['mic'] })
    list.show()
    expect(labels()[0]).toBe('Nothing from the store')
    list.take(0)
    expect(taken).toEqual([''])
    list.type('nothing')
    expect(labels()).toEqual(['Nothing from the store'])
  })
})

describe('taking one', () => {
  test('a disabled row is passed by the arrows and refused', () => {
    const { list, taken, active } = setup({ options: store }, { chosen: ['spot'] })
    list.show()
    list.keydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    expect(active()).toBe('mic')
    list.take(2)
    expect(taken).toEqual([])
  })

  test('what is not there is offered once, made, and taken', async () => {
    const { list, taken, rows } = setup({ options: store, create: async (text) => ({ value: text.toLowerCase(), label: text }) })
    list.show()
    expect(list.offered.value).toBeNull()
    list.type(' Desk ')
    expect(list.offered.value).toBeNull()
    list.type('Stool')
    expect(list.offered.value).toBe('Stool')
    await flush()
    expect(rows().at(-1)!.hasAttribute('data-create')).toBe(true)
    list.keydown(new KeyboardEvent('keydown', { key: 'Enter' }))
    list.keydown(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flush()
    expect(taken).toEqual(['stool'])
    expect(list.find('stool').label).toBe('Stool')
  })

  test('why it could not be made stands there, and the text stays', async () => {
    const { list, root, taken } = setup({ options: store, create: async () => { throw { fields: {}, message: 'Only the store keeper adds things.' } } })
    list.type('Stool')
    list.take(list.active.value)
    await flush()
    expect(taken).toEqual([])
    expect(list.text.value).toBe('Stool')
    expect(root.querySelector('.ui-option-list__failed')?.textContent).not.toBe('')
  })
})

describe('a search', () => {
  function server() {
    const asked: { text: string; signal: AbortSignal; answer: (result: OptionResult) => void; fail: () => void }[] = []
    return { asked, search: (text: string, signal: AbortSignal) => new Promise<OptionResult>((resolve, reject) => asked.push({ text, signal, answer: resolve, fail: () => reject(new TypeError('Failed to fetch')) })) }
  }
  const pause = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, searchDelay + 20))

  test('only the newest answer counts, whatever comes last', async () => {
    const { asked, search } = server()
    const { list, labels } = setup({ search })
    list.show()
    list.type('mic')
    await pause()
    expect(asked.map(({ text }) => text)).toEqual(['', 'mic'])
    expect(asked[0]!.signal.aborted).toBe(true)
    asked[1]!.answer({ options: [store[1]!] })
    await flush()
    asked[0]!.answer({ options: store })
    await flush()
    expect(labels()).toEqual(['Microphone'])
  })

  test('that fails says so and is asked again', async () => {
    const { asked, search } = server()
    const { list, root, labels } = setup({ search })
    list.show()
    asked[0]!.fail()
    await flush()
    expect(list.state.value).toBe('failed')
    // Vue drops an event that bubbles into a listener attached in the same millisecond.
    await new Promise((resolve) => setTimeout(resolve, 2))
    root.querySelector<HTMLButtonElement>('.ui-option-list__failed button')!.click()
    asked[1]!.answer({ options: [store[1]!] })
    await flush()
    expect(labels()).toEqual(['Microphone'])
  })

  test('that fails and is asked again with the keyboard leaves the focus in the list', async () => {
    const { asked, search } = server()
    const { list, root, box } = setup({ search }, { keys: 'list' })
    list.show()
    asked[0]!.fail()
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 2))
    const retry = root.querySelector<HTMLButtonElement>('.ui-option-list__failed button')!
    retry.focus()
    retry.click()
    await flush()
    asked[1]!.answer({ options: store })
    await flush()
    expect(document.activeElement === box()).toBe(true)
  })

  test('has a place for its rows until they come, and none is offered to be made before', async () => {
    const { asked, search } = server()
    const { list, root } = setup({ search, create: (text) => ({ value: text, label: text }) })
    list.type('stool')
    await flush()
    expect(root.querySelectorAll('.ui-skeleton').length).toBeGreaterThan(0)
    expect(list.offered.value).toBeNull()
    await pause()
    asked[0]!.answer({ options: [] })
    await flush()
    expect(list.offered.value).toBe('stool')
  })
})

describe('without a field the rows have the keys', () => {
  test('letters jump, Space takes, Home and End go to the ends', async () => {
    const { list, box, active, taken } = setup({ options: store }, { keys: 'list' })
    list.show()
    await flush()
    box().focus()
    key(box(), 'm')
    expect(active()).toBe('mic')
    key(box(), ' ')
    expect(taken).toEqual(['mic'])
    key(box(), 'Home')
    expect(active()).toBe('drape')
    key(box(), 'End')
    expect(active()).toBe('desk')
  })
})

describe('one that stands open in something else', () => {
  test('Escape empties its search, and without one it is not the list\'s; the rows go on working', async () => {
    const { list, root, rows, taken } = setup({ options: store }, { keys: 'search', standing: true })
    list.show()
    await flush()
    const field = root.querySelector('input')!
    list.type('desk')
    await flush()
    expect(rows()).toHaveLength(1)
    expect([key(field, 'Escape').defaultPrevented, list.text.value]).toEqual([true, ''])
    await flush()
    expect([rows().length, key(field, 'Escape').defaultPrevented, list.open.value]).toEqual([store.length, false, true])
    key(field, 'ArrowDown')
    key(field, 'Enter')
    expect(taken).toHaveLength(1)
  })

  test('Enter where there is nothing to take leaves it open', async () => {
    const { list, root } = setup({ options: [] }, { keys: 'search', standing: true, several: true })
    list.show()
    await flush()
    key(root.querySelector('input')!, 'Enter')
    expect(list.open.value).toBe(true)
  })
})

describe('said aloud', () => {
  test('several: ticked, partly and not', async () => {
    const { list, rows, box } = setup({ options: store }, { chosen: ['mic'], several: true, partly: ['spot'] })
    list.show()
    await flush()
    const state = Object.fromEntries(rows().map((row) => [row.dataset['value'], [row.getAttribute('aria-selected'), row.getAttribute('aria-checked')]]))
    expect(box().getAttribute('aria-multiselectable')).toBe('true')
    expect(state['mic']).toEqual([null, 'true'])
    expect(state['spot']).toEqual([null, 'mixed'])
    expect(state['desk']).toEqual([null, 'false'])
  })

  test('a number and the same digits as a text are two rows', async () => {
    const { list, rows } = setup({ options: [{ value: 1, label: 'Lift 1' }, { value: '1', label: 'Hall 1' }] })
    list.show()
    await flush()
    expect(new Set(rows().map(({ id }) => id)).size).toBe(2)
  })

  test('nothing found stands outside the listbox', async () => {
    const { list, root, box } = setup({ options: store }, { keys: 'search' })
    list.type('organ')
    await flush()
    expect(box()).toBeNull()
    expect(root.querySelector('[role="status"]')!.textContent).toContain('organ')
  })
})

describe('what is current', () => {
  test('the answer of the server counts before what the page knew earlier', async () => {
    const { list, flush, rows, values } = setup({ search: async () => ({ options: [{ value: 'gone', label: 'Follow spot', disabled: true }] }), selected: [{ value: 'gone', label: 'Follow spot' }] }, { chosen: ['gone'], several: true })
    list.show()
    await flush()
    expect(rows()[0]!.getAttribute('aria-disabled')).toBe('true')
    rows()[0]!.click()
    expect(values.value).toEqual(['gone'])
  })

  test('nor what the page holds beside the search', async () => {
    const { list, flush } = setup({ options: [{ value: 'mic', label: 'Microphone' }], search: async () => ({ options: [{ value: 'mic', label: 'Microphone', hint: '0 of 8', disabled: true }] }) })
    list.show()
    await flush()
    expect(list.find('mic').disabled).toBe(true)
  })

  test('a place that is no row takes nothing and makes nothing', async () => {
    const made: string[] = []
    const { list, flush } = setup({ options: store, create: (text) => { made.push(text); return { value: text, label: text } } })
    list.show()
    list.type('Piano')
    await flush()
    for (const index of [-1, 5, 0.5]) list.take(index)
    await flush()
    expect(made).toEqual([])
    list.take(0)
    expect(made).toEqual(['Piano'])
  })
})

test('a value of the page or of the field: what it told and gets back late, in another order, is its own', async () => {
  const values = ref<OptionValue[]>([])
  let others = 0
  let mine!: (list: OptionValue[]) => void
  mount(defineComponent(() => {
    ;({ mine } = useOtherValue(() => values.value, () => others++))
    return () => null
  }))
  mine([2, 1])
  mine([1, 2, 3])
  for (const now of [[1, 2], [3, 2, 1]]) {
    values.value = now
    await flush()
  }
  expect(others).toBe(0)
  values.value = [9]
  await flush()
  expect(others).toBe(1)
})
