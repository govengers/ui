import { afterEach, describe, expect, test } from 'bun:test'
import { effectScope, nextTick, ref } from 'vue'
import { arranged, isOn, moved, parse, shownOf, toggled, untouched, useColumns, type ColumnOption } from './columns'

const columns: ColumnOption[] = [{ key: 'name', label: 'Name', required: true }, { key: 'email', label: 'Email', hideOnPhone: true }, { key: 'status', label: 'Status', from: 40 }, { key: 'owner', label: 'Owner', optional: true }]
const keys = (all: readonly ColumnOption[]): string[] => all.map(({ key }) => key)

describe('which are shown', () => {
  test('as the page wants it: not the optional ones', () => {
    expect(keys(shownOf(columns, untouched))).toEqual(['name', 'email', 'status'])
    expect(columns.map((column) => isOn(column, untouched))).toEqual([true, true, true, false])
  })
  test('what a person asks for is there on a phone, too, and however narrow the table is', () => {
    const state = toggled(toggled(untouched, 'email', true), 'status', true)
    expect(shownOf(columns, state).map(({ hideOnPhone, from }) => [hideOnPhone, from])).toEqual([[undefined, undefined], [undefined, undefined], [undefined, undefined]])
  })
  test('a required one cannot go, nor does the width take it', () => {
    expect(keys(shownOf(columns, toggled(untouched, 'name', false)))).toEqual(['name', 'email', 'status'])
    const number: ColumnOption = { key: 'number', label: 'Number', required: true, from: 40, hideOnPhone: true }
    expect(shownOf([number], untouched).map(({ hideOnPhone, from }) => [hideOnPhone, from])).toEqual([[undefined, undefined]])
  })
})

describe('the order', () => {
  test('a moved column stays, also while it is off; the first ones that are required keep their place', () => {
    const state = moved(columns, untouched, 'status', 1)
    expect(keys(shownOf(columns, state))).toEqual(['name', 'status', 'email'])
    const off = toggled(state, 'status', false)
    expect(keys(arranged(columns, off))).toEqual(['name', 'status', 'email', 'owner'])
    expect(keys(arranged(columns, moved(columns, untouched, 'status', 0)))).toEqual(['name', 'status', 'email', 'owner'])
  })
  test('a column of a later version stands behind the one it follows, one that is gone drops out', () => {
    const state = { ...untouched, order: ['name', 'status', 'phone', 'email'] }
    expect(keys(arranged(columns, state))).toEqual(['name', 'status', 'owner', 'email'])
  })
})

describe('a column the page does not offer in one of its views', () => {
  afterEach(() => localStorage.clear())
  test('keeps its place and what was decided about it, whatever is done with the others', async () => {
    const offered = ref(columns)
    const choice = effectScope(true).run(() => useColumns(offered, { storageKey: 'cols' }))!
    choice.move('status', 1)
    choice.set('status', false)
    offered.value = columns.filter(({ key }) => key !== 'status')
    expect(keys(choice.all.value)).toEqual(['name', 'email', 'owner'])
    choice.move('owner', 1)
    choice.move('owner', 2)
    choice.set('owner', true)
    choice.set('owner', false)
    expect(choice.changed.value).toBe(false)
    await nextTick()
    offered.value = columns
    expect([keys(choice.all.value), choice.isOn('status')]).toEqual([['name', 'status', 'email', 'owner'], false])
    expect(JSON.parse(localStorage.getItem('cols')!).off).toContain('status')
  })
})

describe('useColumns', () => {
  afterEach(() => localStorage.clear())
  const open = (storageKey?: string) => effectScope(true).run(() => useColumns(ref(columns), storageKey === undefined ? {} : { storageKey }))!

  test('keeps only what was decided, and Reset forgets it', async () => {
    const choice = open('cols')
    choice.set('owner', true)
    choice.move('owner', 1)
    await nextTick()
    expect(JSON.parse(localStorage.getItem('cols')!)).toEqual({ on: ['owner'], off: [], order: ['name', 'owner', 'email', 'status'] })
    expect(keys(open('cols').shown.value)).toEqual(['name', 'owner', 'email', 'status'])
    choice.reset()
    await nextTick()
    expect([localStorage.getItem('cols'), choice.changed.value, keys(choice.shown.value)]).toEqual([null, false, ['name', 'email', 'status']])
  })
  test('back where it began by hand there is nothing to reset, except for what a phone shows now', () => {
    const choice = open()
    choice.set('owner', true)
    expect(choice.changed.value).toBe(true)
    choice.set('owner', false)
    expect(choice.changed.value).toBe(false)
    choice.set('email', false)
    choice.set('email', true)
    expect(choice.changed.value).toBe(true)
  })
  test('what was asked for by hand goes back to what it was before: out by hand, or as the page wants it', () => {
    const choice = open()
    choice.set('status', false)
    choice.set('status', true)
    expect([choice.release('status'), choice.isOn('status')]).toEqual([true, false])
    choice.set('email', true)
    expect([choice.release('email'), choice.isOn('email'), choice.release('email')]).toEqual([true, true, false])
  })
  test('Reset can be taken back until something else is changed', () => {
    const choice = open()
    choice.move('status', 1)
    choice.set('email', false)
    choice.reset()
    expect(keys(choice.shown.value)).toEqual(['name', 'email', 'status'])
    choice.undo.value!()
    expect([keys(choice.shown.value), choice.undo.value]).toEqual([['name', 'status'], undefined])
    choice.reset()
    choice.set('owner', true)
    expect(choice.undo.value).toBeUndefined()
  })
  test('what cannot be read is no choice', () => {
    for (const text of ['not json', '[1]', '"x"', 'null', undefined]) expect(parse(text)).toBeUndefined()
    expect(parse('{"on":[1,"owner"],"order":"x"}')).toEqual({ on: ['owner'], off: [], order: [] })
  })
})
