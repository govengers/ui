import { expect, test } from 'bun:test'
import { sectionsOf, towards, typedEntry, type MenuEntry } from './menu'

const labels = (entries: MenuEntry[]) => sectionsOf(entries).map(({ heading, items }) => [...(heading ? [`${heading}:`] : []), ...items.map(({ label }) => label)].join(' '))

test('lines, headings and what destroys something part a menu; no line stands alone', () => {
  expect(labels([{ label: 'Open' }, { label: '-' }, { label: '-' }, { label: 'Edit' }, { label: '-' }])).toEqual(['Open', 'Edit'])
  expect(labels([{ label: 'Open' }, { heading: 'Sort by', items: [{ label: 'Name' }, { label: 'Date' }] }, { label: 'Print' }])).toEqual(['Open', 'Sort by: Name Date', 'Print'])
  expect(labels([{ label: 'Open' }, { label: 'Void', danger: true }, { label: 'Delete', danger: true }, { label: 'Print' }])).toEqual(['Open', 'Void Delete', 'Print'])
  expect(labels([{ label: 'Delete', danger: true }])).toEqual(['Delete'])
  // In a group, too, under one heading; but the values of one choice stay together.
  expect(labels([{ heading: 'File', items: [{ label: 'Download' }, { label: 'Delete', danger: true }] }, { label: 'Print' }])).toEqual(['File: Download', 'Delete', 'Print'])
  expect(labels([{ heading: 'State', single: true, items: [{ label: 'Open' }, { label: 'Lost', danger: true }] }])).toEqual(['State: Open Lost'])
  expect(labels([{ heading: 'Nothing', items: [] }])).toEqual([])
})

test('typed letters find an entry: a word from the current one on, one letter again goes to the next', () => {
  const all = ['Open', 'Edit', 'Duplicate', 'Delete', 'Übergabe']
  expect(typedEntry(all, 'd', 0)).toBe(2)
  expect(typedEntry(all, 'de', 2)).toBe(3)
  expect(typedEntry(all, 'dd', 2)).toBe(3)
  expect(typedEntry(all, 'ddd', 3)).toBe(2)
  expect(typedEntry(all, 'ub', 0)).toBe(4)
  expect(typedEntry(all, 'x', 0)).toBe(-1)
  expect(typedEntry(all, 'o', -1)).toBe(0)
  // A list in the place of another has its way back before the first entry.
  expect(typedEntry(all, 'o', -2)).toBe(0)
})

test('a word inside an entry is found where no entry begins with it', () => {
  const projects = ['2601 Office', '2604 Crane rails', '2610 Roof, Hall 3', 'Hall 2']
  expect(typedEntry(projects, 'cran', 0)).toBe(1)
  expect(typedEntry(projects, 'hall', 0)).toBe(3)
  expect(typedEntry(projects, 'rails', 0)).toBe(1)
  expect(typedEntry(projects, 'ail', 0)).toBe(-1)
})

test('a pointer on its way to the menu beside only crosses what lies between', () => {
  const box = { left: 300, right: 480, top: 100, bottom: 260 }
  expect(towards({ x: 200, y: 110 }, { x: 250, y: 160 }, box)).toBe(true)
  expect(towards({ x: 200, y: 110 }, { x: 205, y: 150 }, box)).toBe(false)
  expect(towards({ x: 200, y: 110 }, { x: 180, y: 112 }, box)).toBe(false)
  // To the left of the menu, in a right-to-left page or where the right had no room.
  expect(towards({ x: 600, y: 110 }, { x: 540, y: 150 }, box)).toBe(true)
  expect(towards({ x: 600, y: 110 }, { x: 640, y: 112 }, box)).toBe(false)
})
