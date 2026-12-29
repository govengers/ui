import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { linesOf, type LineSource } from './lines'
import { nextSort, phoneRoles, type TableColumn } from './table'

interface Part { id: string; group?: string; parts?: Part[] }
const parts: Part[] = [{ id: 'frame', group: 'a', parts: [{ id: 'tube', parts: [{ id: 'weld' }] }, { id: 'beam' }] }, { id: 'top', group: 'b' }, { id: 'feet', group: 'a' }]
const ids = (more: Partial<LineSource<Part>> = {}): string[] => linesOf<Part>({ rows: parts, keyOf: (row) => row.id, folded: new Set(), opened: new Set(), ...more })
  .map((line) => (line.kind === 'row' ? `${'>'.repeat(line.level)}${line.id}${line.opens ? (line.open ? '-' : '+') : ''}` : line.id))

test('without groups the rows stand as they come', () => {
  expect(ids()).toEqual(['row:frame', 'row:top', 'row:feet'])
})

test('a row that is open is followed by what it shows and by the rows inside it, level by level', () => {
  const childrenOf = (row: Part): Part[] | undefined => row.parts
  expect(ids({ childrenOf })).toEqual(['row:frame+', 'row:top', 'row:feet'])
  expect(ids({ childrenOf, opened: new Set(['frame']) })).toEqual(['row:frame-', '>row:tube+', '>row:beam', 'row:top', 'row:feet'])
  expect(ids({ childrenOf, opened: new Set(['frame', 'tube', 'top']) })).toEqual(['row:frame-', '>row:tube-', '>>row:weld', '>row:beam', 'row:top', 'row:feet'])
  expect(ids({ hasDetail: (row) => row.id === 'top', opened: new Set(['top', 'feet']) })).toEqual(['row:frame', 'row:top-', 'detail:top', 'row:feet'])
})

test('rows inside a row that are still on their way hold a line', () => {
  expect(ids({ childrenOf: (row) => (row.id === 'top' ? [] : undefined), opened: new Set(['top']) })).toEqual(['row:frame', 'row:top-', 'pending:top', 'row:feet'])
})

test('groups come in the order of the rows, or as they are given: with names, counts of the server, and empty ones', () => {
  const groupOf = (row: Part): string => row.group!
  expect(ids({ groupOf })).toEqual(['group:a', 'row:frame', 'row:feet', 'group:b', 'row:top'])
  expect(ids({ groupOf, folded: new Set(['a']) })).toEqual(['group:a', 'group:b', 'row:top'])
  const lines = linesOf<Part>({ rows: parts, keyOf: (row) => row.id, folded: new Set(), opened: new Set(), groupOf, groups: [{ key: 'b', label: 'Bench', count: 40 }, { key: 'c', label: 'Crane' }] })
  expect(lines.filter((line) => line.kind === 'group').map(({ group, count, rows }) => [group.label, count, rows.length])).toEqual([['Bench', 40, 1], ['Crane', 0, 0], ['a', 2, 2]])
})

test('rows without a group stand in one that has no name', () => {
  expect(ids({ groupOf: (row) => (row.id === 'top' ? undefined as unknown as string : 'a') })).toEqual(['group:a', 'row:frame', 'row:feet', 'group:', 'row:top'])
})

test('a narrow row: the first column leads, the last figure stands across from it, the rest under them', () => {
  const columns: TableColumn[] = [{ key: 'date', label: '' }, { key: 'text', label: '' }, { key: 'in', label: '', align: 'end' }, { key: 'balance', label: '', align: 'end' }]
  expect(phoneRoles(columns)).toEqual({ date: 'title', text: 'detail', in: 'detail', balance: 'figure' })
  expect(phoneRoles(columns.map((column) => ({ ...column, ...(column.key === 'text' ? { phone: 'title' as const } : {}), ...(column.key === 'balance' ? { hideOnPhone: true } : {}) }))))
    .toEqual({ date: 'detail', text: 'title', in: 'figure', balance: 'none' })
  expect(phoneRoles([{ key: 'name', label: '', align: 'end' }])).toEqual({ name: 'title' })
  // Each has a role and none is the title: a row without one would have no name and no link.
  expect(phoneRoles([{ key: 'number', label: '', phone: 'detail' }, { key: 'total', label: '', phone: 'figure' }])).toEqual({ number: 'title', total: 'figure' })
})

test('a narrow row shows what the rows are in the order of, also when it is left out there', () => {
  const columns: TableColumn[] = [{ key: 'name', label: '' }, { key: 'since', label: '', hideOnPhone: true }, { key: 'mail', label: '', hideOnPhone: true }]
  expect(phoneRoles(columns, 'since')).toEqual({ name: 'title', since: 'detail', mail: 'none' })
  expect(phoneRoles(columns, 'name')).toEqual({ name: 'title', since: 'none', mail: 'none' })
})

test('a head turns its own order round, another one starts the way its column says', () => {
  expect(nextSort({ key: 'name', label: '', sortable: true }, null)).toEqual({ key: 'name', direction: 'asc' })
  expect(nextSort({ key: 'total', label: '', sortable: 'desc' }, { key: 'name', direction: 'asc' })).toEqual({ key: 'total', direction: 'desc' })
  expect(nextSort({ key: 'total', label: '', sortable: 'desc' }, { key: 'total', direction: 'desc' })).toEqual({ key: 'total', direction: 'asc' })
})

test('a Button with a line or a ground in a row ends where the text of the table ends', async () => {
  for (const file of ['rows.css', 'rows.phone.css']) {
    const css = await Bun.file(new URL(file, import.meta.url)).text()
    expect(css).toMatch(/\.ui-table__actions:has\(> :is\(\[data-variant="primary"\], \[data-variant="secondary"\]\)\) \{ padding-inline-end: var\(--ui-table-inset\); \}/)
  }
})

test('a column with fields that a narrow row leaves out stays out: what gives a field its place asks for its role', async () => {
  const css = await Bun.file(new URL('rows.phone.css', import.meta.url)).text()
  const rules = css.split('\n').filter((line) => line.includes('.ui-table__cell') && line.includes('[data-edit]') && !line.includes(':not([data-edit])') && line.includes('{'))
  expect(rules.length).toBeGreaterThan(4)
  expect(rules.filter((line) => !line.includes('[data-phone="detail"]'))).toEqual([])
})

test('only its own box makes the names stay: a page around it may be marked wide for a reason of its own', async () => {
  const css = await Bun.file(new URL('rows.css', import.meta.url)).text()
  expect(css.split('[data-wide]').slice(0, -1).filter((before) => !before.endsWith(':where(.ui-table__box)'))).toEqual([])
})

test('the columns are nothing to hold on to: Chromium and Firefox would keep them in place and not the row that is being read', () => {
  expect(readFileSync(new URL('Table.css', import.meta.url), 'utf8')).toContain('.ui-table__table > colgroup { overflow-anchor: none; }')
})

test('a row settles the colour of its own line, so a look whose lines end at the text draws all of it in one', () => {
  const css = readFileSync(new URL('rows.css', import.meta.url), 'utf8')
  const [own, group] = [css.indexOf(':where(.ui-table__row, .ui-table__inside) { --_rule: var(--ui-table-rule); }'), css.indexOf('.ui-table__row:has(+ .ui-table__group), ')]
  expect(own).toBeGreaterThan(0)
  expect(group).toBeGreaterThan(own)
})

test('in a Dialog and a Sheet the rows lie on its ground, and only a look with a second ground for rows has one there', async () => {
  for (const [file, name] of [['../Dialog/Dialog.vue', 'ui-dialog'], ['../Sheet/Sheet.vue', 'ui-sheet']] as const) {
    const css = await Bun.file(new URL(file, import.meta.url)).text()
    expect(css).toContain('--ui-table-ground: var(--ui-raised);')
    expect(css).toContain(`@container style(--ui-table-stripe: var(--ui-table-ground)) { .${name} { --ui-table-stripe: var(--ui-table-ground); } }`)
  }
})
