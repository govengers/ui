// The live pieces on the second world (tiny.ts): what runs on the starter world runs on any world,
// without a word of the starter world in a piece.
import { expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { mount as mountStarter, key, settle, type Mounted, type StarterEngine } from '../../../scripts/test/mount'
import Board from '../../../ui/blocks/Board/Board.vue'
import type { Placement } from '../../../ui/blocks/Board/board'
import { useColumns, type ColumnChoice } from '../../../ui/blocks/ColumnsPicker/columns'
import ColumnsPicker from '../../../ui/blocks/ColumnsPicker/ColumnsPicker.vue'
import CommandPalette from '../../../ui/blocks/CommandPalette/CommandPalette.vue'
import { searchGroup } from '../../../ui/blocks/CommandPalette/palette'
import DetailDrawer from '../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import FacetFilter from '../../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FacetDefinition } from '../../../ui/blocks/FacetFilter/facets'
import FileUpload from '../../../ui/blocks/FileUpload/FileUpload.vue'
import JobProgress from '../../../ui/blocks/JobProgress/JobProgress.vue'
import { useLiveForm } from '../../../ui/blocks/LiveForm/liveForm'
import NotificationInbox from '../../../ui/blocks/NotificationInbox/NotificationInbox.vue'
import RangePicker from '../../../ui/blocks/RangePicker/RangePicker.vue'
import { anyTime, rangeToConditions, relativeRange, type TimeRange } from '../../../ui/blocks/RangePicker/range'
import SearchTable from '../../../ui/blocks/SearchTable/SearchTable.vue'
import WorkflowStatus from '../../../ui/blocks/WorkflowStatus/WorkflowStatus.vue'
import { unread } from '../../../ui/steady'
import { createFakeEngine } from './engine'
import { calls, library, live, uploads } from './tiny'

/** The harness on the library: only its engine differs, so the library's tables are cast back. */
function mount(component: unknown, props?: () => Record<string, unknown>, slots?: Record<string, (scope: never) => unknown>) {
  const engine = createFakeEngine(library, { latency: 0 })
  const view: Mounted = mountStarter(component as Component, props, slots, engine as unknown as StarterEngine)
  return { root: view.root, engine }
}
/** Vue drops an event of the millisecond its listener was attached in. */
const press = async (element: Element | null | undefined): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 2))
  expect(element ?? null).not.toBeNull()
  ;(element as HTMLElement).click()
  await settle()
}
const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map((element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim())

test('SearchTable, FacetFilter, RangePicker and ColumnsPicker list, narrow, date and choose', async () => {
  const facets: FacetDefinition[] = [{ key: 'shelf', label: 'Shelf' }, { key: 'genres', label: 'Genre', array: true }]
  const all = [{ key: 'title', label: 'Title', required: true }, { key: 'reader', label: 'Reader' }, { key: 'pages', label: 'Pages' }]
  const clauses = ref<FacetClause[]>([])
  const range = ref<TimeRange>(anyTime)
  let choice!: ColumnChoice
  const { root, engine } = mount(defineComponent({
    setup: () => {
      choice = useColumns(all)
      return () => h('div', [
      h(FacetFilter as Component, { facets, facetsRead: live['books.facets'], modelValue: clauses.value, 'onUpdate:modelValue': (next: FacetClause[]) => { clauses.value = next } }),
      h(RangePicker, { modelValue: range.value, 'onUpdate:modelValue': (next: TimeRange) => { range.value = next } }),
      h(ColumnsPicker, { choice }),
      h(SearchTable as Component, {
        target: live.books, rowKey: 'id', searchable: true, pageSize: 5, defaultSort: { key: 'title', direction: 'asc' },
        columns: choice.shown.value.map((column) => ({ ...column, sortable: true })),
        filter: toFilterDocument(clauses.value, { facets, base: { where: { and: rangeToConditions('boughtAt', range.value) } } }),
      }),
      ])
    },
  }))
  await settle(6)
  const rows = (): string[] => texts(root, 'tbody tr')
  expect(rows()).toHaveLength(5)
  expect(rows().some((row) => row.includes('Knots and Splices') && row.includes('Hedda Ekman'))).toBe(true)

  clauses.value = [{ key: 'shelf', values: ['South'] }]
  await settle(6)
  expect(rows()).toHaveLength(4)
  clauses.value = [{ key: 'genres', values: ['sea'] }, { key: 'shelf', values: ['South'] }]
  await settle(6)
  expect(rows()).toHaveLength(3)

  range.value = relativeRange('-160d')
  await settle(6)
  expect(rows()).toEqual([expect.stringContaining('Birds of the Estuary'), expect.stringContaining('Small Engines')])

  choice.set('reader', false)
  choice.set('pages', false)
  await settle()
  expect(texts(root, 'thead th')).toEqual(['Title'])

  engine.context.insert('books', { id: 'book-9', title: 'A New Arrival', shelf: 'South', genres: ['sea'], pages: 90, boughtAt: engine.context.now(), state: 'here' })
  await settle(6)
  expect(rows()).toHaveLength(3)
})

test('the pickers offer the values and the columns of the world', async () => {
  const { root } = mount(FacetFilter, () => ({ facets: [{ key: 'state', label: 'State' }], facetsRead: live['books.facets'], modelValue: [] }))
  await settle(6)
  await press(root.querySelector('button'))
  expect(document.body.textContent).toContain('lent')
})

test('DetailDrawer reads the record and steps to the next one', async () => {
  const open = ref<string | null>('book-2')
  const { root } = mount(DetailDrawer, () => ({ modelValue: open.value, 'onUpdate:modelValue': (id: string | null) => { open.value = id }, ids: ['book-1', 'book-2', 'book-3'], target: live['books.item'], title: 'Book', inline: true }), {
    default: ({ item }: { item?: { title: string; reader: string | null } }) => h('p', item && `${item.title}, ${item.reader ?? 'here'}`),
  })
  await settle()
  expect(root.textContent).toContain('Knots and Splices, Hedda Ekman')
  open.value = 'book-3'
  await settle()
  expect(root.textContent).toContain('A Field Guide to Moss, here')
})

test('WorkflowStatus runs a transition of the world and shows its refusal', async () => {
  const id = ref('book-1')
  const { root, engine } = mount(WorkflowStatus, () => ({
    states: [{ key: 'here', label: 'Here' }, { key: 'lent', label: 'Lent' }], current: 'here',
    transitions: [{ to: 'lent', label: 'Lend it', call: calls.lend, params: { id: id.value }, body: { reader: 'Bo Li' } }],
  }))
  await settle()
  await press(root.querySelector('[data-transition="lent"]'))
  expect(engine.store.tables.books[0]).toMatchObject({ state: 'lent' })
  id.value = 'book-2'
  // For a moment a press would still be meant for the first book.
  await new Promise((resolve) => setTimeout(resolve, unread + 100))
  await press(root.querySelector('[data-transition="lent"]'))
  expect(engine.store.tables.loans).toHaveLength(2)
  expect(root.querySelector('[role="alert"]')).not.toBeNull()
})

test('CommandPalette finds a book by its title', async () => {
  const { root } = mount(CommandPalette, () => ({ inline: true, hotkey: '', storageKey: '', groups: [searchGroup({ key: 'books', label: 'Books', target: live.books, result: (book) => ({ id: book.id, label: book.title }) })] }))
  const input = root.querySelector<HTMLInputElement>('input[name="palette"]')!
  input.value = 'rope'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((resolve) => setTimeout(resolve, 250))
  await settle()
  expect(texts(root, '[role="option"]')).toEqual(['Notes on Rope'])
})

test('NotificationInbox counts, takes what is pushed, and marks read', async () => {
  const { root, engine } = mount(NotificationInbox, () => ({ target: live.reminders, count: live.unread, markRead: calls.markRead, markAllRead: calls.markAllRead }))
  await settle()
  const bell = root.querySelector('button')!
  expect(bell.getAttribute('aria-label')).toContain('1')
  engine.store.tick()
  await settle()
  expect(bell.getAttribute('aria-label')).toContain('2')
  await press(bell)
  expect(root.textContent).toContain('A reader asks for "Winter Bread"')
  const there = engine.store.tables.reminders.map(({ id }) => id)
  await press(root.querySelector('[data-action="markAllRead"]') ?? [...root.querySelectorAll('button')].find((button) => /read/i.test(button.textContent ?? '')))
  expect(engine.store.tables.reminders.filter((reminder) => reminder.readAt !== null).map(({ id }) => id)).toEqual(there)
})

test('JobProgress follows a run and stops it', async () => {
  const { root, engine } = mount(JobProgress, () => ({ target: live['runs.item'], id: 'run-1', title: 'Counting the shelves', cancel: calls.stopRun }))
  await settle()
  expect(root.textContent).toContain('Shelf 2 of 8')
  engine.context.update('runs', 'run-1', { progress: 50, progressMessage: 'shelf 4 of 8' })
  await settle()
  expect(root.textContent).toContain('Shelf 4 of 8')
  await press(root.querySelector('[data-action="stopRun"]'))
  expect(engine.store.tables.runs[0]).toMatchObject({ status: 'cancelled' })
})

test('Board moves a chore over its own column and rank fields', async () => {
  const { root, engine } = mount(Board, () => ({
    target: live.chores, columns: [{ key: 'todo', label: 'To do' }, { key: 'done', label: 'Done' }], columnField: 'column', rankField: 'rank',
    itemLabel: (chore: { title: string }) => chore.title, move: calls.moveChore,
    moveArgs: (chore: { id: string }, placement: Placement) => ({ parameters: { id: chore.id }, body: { column: placement.column, rank: placement.rank } }),
  }))
  await settle()
  const grip = root.querySelector('[data-board-card="chore-1"] [data-board-grip]')!
  for (const name of [' ', 'ArrowRight', ' ']) {
    key(grip, name)
    await settle()
  }
  expect(engine.store.tables.chores.find((chore) => chore.id === 'chore-1')).toMatchObject({ column: 'done' })
  expect(root.querySelector('[data-board-column="done"] [data-board-card="chore-1"]')).not.toBeNull()
})

test('LiveForm loads, saves and shows the field the world refuses', async () => {
  let form!: { fields: { title: string }; errors: Record<string, string | undefined>; save(): Promise<unknown> }
  const { engine } = mount(defineComponent({
    setup() {
      form = useLiveForm({ target: live['books.item'], params: { id: 'book-1' }, call: calls.updateBook, pick: (book: { title: string; pages: number }) => ({ title: book.title, pages: book.pages }), leaveGuard: false }) as unknown as typeof form
      return () => h('p')
    },
  }))
  await settle()
  expect(form.fields.title).toBe('The Tide Tables')
  form.fields.title = ''
  await form.save()
  await settle()
  expect(form.errors['title']).toBeTruthy()
  form.fields.title = 'The Tide Tables, second printing'
  await form.save()
  await settle()
  expect(engine.store.tables.books[0]).toMatchObject({ title: 'The Tide Tables, second printing' })
})

test('FileUpload lists, uploads and refuses by the rules of the world', async () => {
  let uploader!: { add(files: Iterable<File>): void }
  const { root, engine } = mount(FileUpload, () => ({ upload: uploads.scan, files: live.scans, remove: calls.deleteScan, name: 'scans', ref: (value: unknown) => { uploader = value as typeof uploader } }))
  await settle()
  const names = (): string[] => texts(root, '.ui-file__name')
  expect(names()).toEqual(['cover-moss.png'])
  uploader.add([new File(['png'], 'cover-rope.png', { type: 'image/png' })])
  await settle(8)
  expect(names()).toContain('cover-rope.png')
  uploader.add([new File(['x'.repeat(2000)], 'cover-large.png', { type: 'image/png' })])
  await settle(8)
  expect(engine.store.tables.scans).toHaveLength(2)
})
