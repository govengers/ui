// Tree mounted: what assistive technology is told, the keys, names typed in place, what comes late, what
// may go where, and who has the mark and the focus after something is gone. Dragging itself is drag.test.ts.
import { expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component } from 'vue'
import { key, mount, pressAway, settle } from '../../scripts/test/mount'
import Tree, { type TreeNode } from './Tree.vue'

interface Folder extends TreeNode { children?: Folder[] | undefined }
const start = (): Folder[] => [
  { id: 'books', label: 'Books', children: [{ id: 'lights', label: 'Lights', count: 4 }, { id: 'moss', label: 'Moss', children: [{ id: 'proofs', label: 'Proofs' }] }, { id: 'maps', label: 'Maps' }] },
  { id: 'contracts', label: 'Contracts', children: [], locked: 'Only Ruth may change this.' },
  { id: 'old', label: 'Before 2024', late: true },
]
interface Exposed { rename: (id: string) => void; add: (parent: string | null) => void; at: (x: number, y: number, ok: (to: string | null) => boolean) => string | null | undefined; move: (id: string, to: string | null) => void }
async function tree(props: Record<string, unknown> = {}, state: { nodes?: Folder[]; current?: string | null; open?: string[] } = {}) {
  const now = reactive({ nodes: state.nodes ?? start(), current: state.current ?? null as string | null, open: state.open ?? ['books'], opened: [] as string[] })
  let exposed: Exposed | undefined
  const { root } = mount(defineComponent(() => () => h(Tree as unknown as Component, {
    'label': 'Folders', 'nodes': now.nodes, 'ref': (each: unknown) => { exposed = each as Exposed },
    'modelValue': now.current, 'onUpdate:modelValue': (id: string | null) => { now.current = id },
    'expanded': now.open, 'onUpdate:expanded': (ids: string[]) => { now.open = ids },
    'onOpen': ({ id }: TreeNode) => { now.opened.push(id) }, ...props,
  })))
  await settle()
  const row = (id: string) => root.querySelector<HTMLElement>(`[data-row="${id}"]`)!
  const keys = () => [...root.querySelectorAll<HTMLElement>('[data-row]')].map((each) => each.dataset['row'])
  const at = () => document.activeElement?.closest<HTMLElement>('[data-row]')?.dataset['row']
  const press = async (name: string, init: KeyboardEventInit = {}) => { key(document.activeElement!, name, init); await settle() }
  const field = () => root.querySelector<HTMLInputElement>('.ui-tree-name input')
  const type = async (text: string) => { field()!.value = text; field()!.dispatchEvent(new Event('input', { bubbles: true })); await settle() }
  return { root, now, row, keys, at, press, field, type, tree: () => exposed! }
}

test('it is a tree: levels, places, what is open and what is chosen, and one stop of Tab', async () => {
  const { root, row } = await tree({}, { current: 'moss' })
  expect(root.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe('Folders')
  const said = (id: string) => ['role', 'aria-level', 'aria-posinset', 'aria-setsize', 'aria-expanded', 'aria-selected', 'tabindex'].map((name) => row(id).getAttribute(name))
  expect(said('books')).toEqual(['treeitem', '1', '1', '3', 'true', 'false', '-1'])
  expect(said('moss')).toEqual(['treeitem', '2', '2', '3', 'false', 'true', '0'])
  expect(said('maps')).toEqual(['treeitem', '2', '3', '3', null, 'false', '-1'])
  expect([row('lights').getAttribute('aria-label'), row('contracts').getAttribute('aria-description')]).toEqual(['Lights, 4', 'Only Ruth may change this.'])
})

test('one that leads to a page has a link for a new tab: with a key held down the tree stays as it is', async () => {
  const { now, row } = await tree({}, { nodes: [{ id: 'books', label: 'Books', to: '/books' }, { id: 'old', label: 'Old' }] })
  const link = row('books').querySelector('a')!
  expect([link.getAttribute('href'), link.tabIndex, row('old').querySelector('a')]).toEqual(['/books', -1, null])
  // What the browser would do, noted and not done: here it has no other tab.
  let follows: boolean | undefined
  link.addEventListener('click', (event) => { follows = !event.defaultPrevented; event.preventDefault() })
  const click = (init: MouseEventInit = {}): boolean => { link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init })); return follows! }
  expect(click({ metaKey: true })).toBe(true)
  await settle()
  expect([now.current, now.opened]).toEqual([null, []])
  expect(click()).toBe(false)
  await settle()
  expect([now.current, now.opened]).toEqual(['books', ['books']])
})

test('up and down go over what is seen, right goes in, left goes out, and typed letters find a name', async () => {
  const { now, row, at, press, keys } = await tree()
  row('books').focus()
  await press('ArrowDown'); await press('ArrowDown')
  expect([at(), now.current]).toEqual(['moss', 'moss'])
  await press('ArrowRight')
  expect([at(), keys().includes('proofs')]).toEqual(['moss', true])
  await press('ArrowRight')
  expect(at()).toBe('proofs')
  await press('ArrowLeft')
  expect(at()).toBe('moss')
  await press('ArrowLeft'); await press('ArrowLeft')
  expect([at(), keys().includes('proofs')]).toEqual(['books', false])
  await press('m'); await press('a')
  expect(at()).toBe('maps')
  await press('End')
  expect(at()).toBe('old')
  await press('Home')
  expect([at(), now.opened]).toEqual(['books', []])
  await press('Enter')
  expect(now.opened).toEqual(['books'])
})

test('the star opens all that stand beside each other', async () => {
  const { now, row, press } = await tree({}, { nodes: [{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] }, { id: 'b', label: 'B', children: [{ id: 'b1', label: 'B1' }] }, { id: 'c', label: 'C' }], open: [] })
  row('a').focus()
  await press('*')
  expect(now.open).toEqual(['a', 'b'])
})

test('where only what is in a folder can be chosen, a press opens it; the arrow keys alone when it does not follow', async () => {
  const { now, row, at, press } = await tree({ press: 'toggle', follow: false })
  row('moss').click(); await settle()
  expect([now.open, now.current]).toEqual([['books', 'moss'], null])
  row('moss').focus()
  await press('ArrowDown')
  expect([at(), now.current]).toEqual(['proofs', null])
  await press(' ')
  expect(now.current).toBe('proofs')
})

test('the sign opens and closes without choosing, and the closed one says that the chosen one is in it', async () => {
  const { now, row } = await tree({}, { current: 'lights' })
  row('books').querySelector<HTMLElement>('.ui-tree-row__fold')!.click(); await settle()
  expect([now.open, now.current, 'holds' in row('books').dataset, row('books').tabIndex]).toEqual([[], 'lights', true, 0])
})

test('one that is chosen from outside is opened up to', async () => {
  const { now, keys } = await tree({}, { open: [] })
  now.current = 'proofs'
  await settle()
  expect([now.open, keys().includes('proofs')]).toEqual([['books', 'moss'], true])
})

test('whoever comes by a link has the way to it open, also when the tree comes later, and may close it again', async () => {
  const { now, keys } = await tree({}, { nodes: [], current: 'proofs', open: [] })
  expect(keys()).toEqual([])
  now.nodes = start()
  await settle()
  expect([now.open, keys().includes('proofs')]).toEqual([['books', 'moss'], true])
  now.open = []
  now.nodes = start()
  await settle()
  expect(now.open).toEqual([])
})

test('a name is typed in place: refused with its reason, saved, and the focus is back on the row', async () => {
  const names: string[] = []
  const { now, row, at, press, field, type } = await tree({
    check: (name: string) => (name === 'Maps' ? 'There is one of that name.' : undefined),
    rename: async (id: string, name: string) => { if (name === 'x') throw Object.assign(new Error(''), { status: 409, message: 'Ruth has just renamed it.' }); names.push(name); now.nodes[0]!.children!.find((each) => each.id === id)!.label = name },
  }, { current: 'lights' })
  row('lights').focus()
  await press('F2')
  expect([document.activeElement === field(), field()!.getAttribute('aria-label'), field()!.value]).toEqual([true, 'New name of Lights', 'Lights'])
  await type('Maps'); await press('Enter')
  expect(document.getElementById(field()!.getAttribute('aria-describedby')!)!.textContent).toBe('There is one of that name.')
  await type('x'); await press('Enter')
  expect(row('lights').querySelector('[role="alert"]')!.textContent).toBe('Ruth has just renamed it.')
  await type('Harbour lights'); await press('Enter')
  expect([names, field(), at(), row('lights').getAttribute('aria-label')]).toEqual([['Harbour lights'], null, 'lights', 'Harbour lights, 4'])
  await press('F2'); await type('Other'); await press('Escape')
  expect([names.length, field(), at()]).toEqual([1, null, 'lights'])
})

test('a locked one keeps its name and says why', async () => {
  const { root, row, press, field } = await tree({ rename: () => undefined })
  row('contracts').focus()
  await press('F2')
  expect(field()).toBeNull()
  expect(root.querySelector('p[aria-live="polite"]')!.textContent).toBe('Only Ruth may change this.')
})

test('a new one is typed in its folder and chosen when it is there; left empty it was never one', async () => {
  const { now, keys, at, press, type, tree: exposed } = await tree({ create: async (parent: string | null, name: string) => {
    now.nodes.find(({ id }) => id === parent)!.children!.unshift({ id: 'fresh', label: name })
    return 'fresh'
  } }, { open: [] })
  exposed().add('books'); await settle()
  expect(keys().slice(0, 3)).toEqual(['books', 'new', 'lights'])
  await type('Prizes'); await press('Enter')
  expect([keys()[1], now.current, at()]).toEqual(['fresh', 'fresh', 'fresh'])
  exposed().add('contracts'); await settle()
  await press('Enter')
  expect(keys()).not.toContain('new')
  // Left by a press, its row goes when that has landed: the ones below move up.
  exposed().add('contracts'); await settle()
  await pressAway(document.body, () => expect(keys()).toContain('new'))
  expect(keys()).not.toContain('new')
})

test('the press that leaves a name and asks for one again finds an empty field with the focus, in its folder', async () => {
  const { root, row, field, keys, at, type, tree: exposed } = await tree({ create: () => 'fresh', rename: () => undefined }, { open: [] })
  const asks = root.appendChild(document.createElement('button'))
  for (const [ask, stands] of [[() => exposed().add('books'), ['books', 'new']], [() => exposed().add('books'), ['books', 'new']], [() => exposed().add(null), ['new', 'books']]] as const) {
    asks.onclick = ask
    await pressAway(asks, () => undefined)
    expect([keys().slice(0, 2), at(), field()!.value]).toEqual([[...stands], 'new', ''])
  }
  for (const id of ['books', 'books', 'old']) {
    asks.onclick = () => exposed().rename(id)
    await pressAway(asks, () => undefined)
    expect([row(id).contains(field()), at()]).toEqual([true, id])
  }
  // It is the name of the last one that is typed, and not of one before.
  await type('Before 2025')
  expect(field()!.value).toBe('Before 2025')
})

test('one asked for while the last is on its way to the server can be named like it', async () => {
  const [made, answers] = [[] as string[], [] as (() => void)[]]
  const { press, type, at, field, tree: exposed } = await tree({ create: (_: string | null, name: string) => new Promise<void>((resolve) => { made.push(name); answers.push(resolve) }) }, { open: [] })
  exposed().add('books'); await settle()
  await type('Prizes'); await press('Enter')
  exposed().add('books')
  answers[0]!(); await settle()
  expect([at(), field()!.value]).toEqual(['new', ''])
  await type('Stamps'); await press('Enter')
  expect(made).toEqual(['Prizes', 'Stamps'])
})

test('a new one that the list brings only later has the focus when it comes', async () => {
  const { now, at, press, type, tree: exposed } = await tree({ create: async () => 'fresh' }, { open: [] })
  exposed().add('books'); await settle()
  await type('Prizes'); await press('Enter')
  expect([now.current, at()]).not.toEqual(['fresh', 'fresh'])
  now.nodes[0]!.children!.unshift({ id: 'fresh', label: 'Prizes' })
  await settle()
  expect([now.current, at()]).toEqual(['fresh', 'fresh'])
})

test('what is late is read when it is opened; a failure stands there and is tried again', async () => {
  let tries = 0
  const { now, row, keys, press, at } = await tree({ load: async (id: string) => {
    tries += 1
    if (tries === 1) throw new Error('no')
    now.nodes.find((each) => each.id === id)!.children = [{ id: 'y2023', label: '2023' }]
  } })
  row('old').focus()
  await press('ArrowRight')
  expect(keys().at(-1)).toBe('failed:old')
  expect(row('failed:old').textContent).toContain('Before 2024 could not be read.')
  // A stop of the arrow keys like every row, named by what stands in it; found among the buttons, too.
  expect([row('failed:old').getAttribute('role'), row('failed:old').querySelector('button')!.textContent, row('failed:old').querySelector('button')!.tabIndex]).toEqual(['treeitem', 'Retry', -1])
  await press('ArrowDown')
  expect(at()).toBe('failed:old')
  await press('Enter')
  expect([tries, keys().at(-1), at()]).toEqual([2, 'y2023', 'old'])
})

test('lifted with Space it goes only where it may, and is put there', async () => {
  const moves: [string, string | null][] = []
  const { row, press, root } = await tree({ move: (id: string, to: string | null) => { moves.push([id, to]) } }, { open: ['books', 'moss'] })
  row('proofs').focus()
  await press(' ')
  await press('ArrowUp')
  // Not into Lights, which holds nothing.
  expect('target' in row('books').dataset).toBe(true)
  await press('ArrowUp')
  expect('target' in root.querySelector<HTMLElement>('[role="tree"]')!.dataset).toBe(true)
  await press('End'); await press(' ')
  expect(moves).toEqual([['proofs', 'old']])
  row('moss').focus()
  await press(' '); await press('ArrowDown'); await press(' ')
  // Never into itself, nor into a locked one.
  expect(moves.at(-1)).toEqual(['moss', 'old'])
  row('contracts').focus()
  await press(' ')
  expect(row('contracts').dataset['lifted']).toBeUndefined()
})

test('aimed at a folder that was locked or taken away meanwhile, it stays where it is', async () => {
  const moves: unknown[] = []
  const { now, row, press } = await tree({ move: (...move: unknown[]) => { moves.push(move) } })
  const aim = async () => { row('maps').focus(); await press(' '); await press('End') }
  await aim()
  expect('target' in row('old').dataset).toBe(true)
  now.nodes = now.nodes.map((node) => (node.id === 'old' ? { ...node, locked: 'Closed' } : node))
  await settle(); await press(' ')
  now.nodes = now.nodes.map((node) => (node.id === 'old' ? { ...node, locked: undefined } : node))
  await settle(); await aim()
  now.nodes = now.nodes.filter((node) => node.id !== 'old')
  await settle(); await press(' ')
  expect(moves).toEqual([])
})

test('read from right to left, a lifted one opens a folder to the left', async () => {
  const own = globalThis.getComputedStyle
  globalThis.getComputedStyle = ((element: Element) => new Proxy(own(element), { get: (style, name) => (name === 'direction' ? 'rtl' : Reflect.get(style, name)) })) as typeof globalThis.getComputedStyle
  try {
    const { now, row, at, press } = await tree({ move: () => undefined }, { open: ['books', 'moss'] })
    row('lights').focus()
    await press(' '); await press('ArrowDown'); await press('ArrowRight')
    expect(now.open).toEqual(['books'])
    await press('ArrowLeft')
    expect(now.open).toEqual(['books', 'moss'])
    // The folder it lies in stays open: closed it would take the lifted one, and the focus, out of sight.
    await press('ArrowUp'); await press('ArrowRight')
    expect([now.open, at()]).toEqual([['books', 'moss'], 'lights'])
  } finally {
    globalThis.getComputedStyle = own
  }
})

test('one that is gone hands on the mark and the focus: to the next beside it, the one before, the one it was in', async () => {
  const { now, row, at } = await tree({}, { current: 'moss' })
  const drop = async (id: string) => { const list = now.nodes[0]!.children!; list.splice(list.findIndex((each) => each.id === id), 1); await settle() }
  row('moss').focus()
  await drop('moss')
  expect([now.current, at()]).toEqual(['maps', 'maps'])
  await drop('maps')
  expect(now.current).toBe('lights')
  await drop('lights')
  expect([now.current, at()]).toEqual(['books', 'books'])
})

test('closed over the focus, the folder has it', async () => {
  const { now, row, at } = await tree({}, { current: 'lights' })
  row('lights').focus()
  now.open = []
  await settle()
  expect([at(), now.current]).toEqual(['books', 'lights'])
})

test('with columns it is a table whose rows fold', async () => {
  const { root, row } = await tree({ nodes: [{ id: 'bank', label: 'Bank', cells: { number: '1800', sum: '31,870.15' } }], columns: [{ key: 'number', label: 'Number' }, { key: 'sum', label: 'Balance', align: 'end' }] })
  expect(root.querySelector('[role="treegrid"]')).not.toBeNull()
  expect([...root.querySelectorAll('[role="columnheader"]')].map((each) => each.textContent)).toEqual(['Folders', 'Number', 'Balance'])
  expect([...row('bank').querySelectorAll('[role="gridcell"]')].map((each) => each.textContent!.trim())).toEqual(['Bank', '1800', '31,870.15'])
})

test('nothing, not yet, and why not', async () => {
  let asked = 0
  expect((await tree({ nodes: [], loading: true })).root.querySelector('.ui-skeleton')).not.toBeNull()
  expect((await tree({ nodes: [] })).root.textContent).toContain('Empty')
  const { root } = await tree({ nodes: [], error: 'The folders could not be read.', onRetry: () => { asked += 1 } })
  root.querySelector<HTMLElement>('[role="alert"] button')!.click()
  expect([root.querySelector('[role="alert"]')!.textContent!.includes('The folders could not be read.'), asked]).toEqual([true, 1])
})

test('with columns the ones that hold others are sums, and the ones at the top lead', async () => {
  const { row } = await tree({ columns: [{ key: 'sum', label: 'Sum', align: 'end' }] })
  expect(['books', 'moss', 'lights'].map((id) => row(id).dataset['sum'])).toEqual(['top', '', undefined])
  const { row: plain } = await tree()
  expect(plain('books').dataset['sum']).toBeUndefined()
})

test('in a very long tree the controls of a row come when it is seen, or when Tab goes there', async () => {
  const all = globalThis as Record<string, unknown>
  const [seen, before] = [new Map<Element, () => void>(), all['IntersectionObserver']]
  all['IntersectionObserver'] = class {
    private report: (entries: { target: Element; isIntersecting: boolean }[]) => void
    constructor(report: (entries: { target: Element; isIntersecting: boolean }[]) => void) {
      this.report = report
    }
    observe(target: Element): void { seen.set(target, () => { this.report([{ target, isIntersecting: true }]) }) }
    unobserve(target: Element): void { seen.delete(target) }
  }
  try {
    const nodes = Array.from({ length: 201 }, (_, n) => ({ id: `n${n}`, label: `Node ${n}` }))
    const now = reactive({ nodes })
    const { root } = mount(defineComponent(() => () => h(Tree as unknown as Component, { label: 'Long', nodes: now.nodes }, { end: ({ node }: { node: TreeNode }) => h('button', `Actions for ${node.label}`) })))
    await settle()
    const buttons = () => [...root.querySelectorAll('button')].map((each) => each.textContent)
    expect([buttons(), seen.size]).toEqual([['Actions for Node 0'], 201])
    seen.get(root.querySelector('[data-row="n7"]')!)!(); await settle()
    expect(buttons()).toEqual(['Actions for Node 0', 'Actions for Node 7'])
    expect([...root.querySelectorAll('button')].map((each) => each.tabIndex)).toEqual([0, -1])
    now.nodes = nodes.slice(0, 3); await settle()
    expect(seen.size).toBeLessThan(4)
  } finally { all['IntersectionObserver'] = before }
})

test('gone on with a name that does not do, the field stays with its reason; Escape gives it up', async () => {
  const { row, field, type, press } = await tree({ rename: () => undefined, check: (name: string) => (name === 'Maps' ? 'There is one of that name.' : undefined) }, { current: 'lights' })
  row('lights').focus()
  await press('F2'); await type('Maps')
  row('moss').focus(); await settle()
  expect([field()!.value, row('lights').querySelector('[role="alert"]')!.textContent]).toEqual(['Maps', 'There is one of that name.'])
  field()!.focus()
  await press('Escape')
  expect([field(), row('lights').querySelector('[role="alert"]')]).toEqual([null, null])
})

test('while a name is on its way another one waits for its turn; refused, it keeps its field and its reason', async () => {
  let answer: { resolve: (value?: unknown) => void; reject: (reason: unknown) => void } | undefined
  const { row, field, type, press, tree: exposed } = await tree({ rename: () => new Promise((resolve, reject) => { answer = { resolve, reject } }) }, { current: 'lights' })
  row('lights').focus()
  await press('F2'); await type('Harbour lights'); await press('Enter')
  exposed().rename('moss'); await settle()
  expect(field()!.closest('[data-row]')).toBe(row('lights'))
  answer!.resolve(); await settle()
  expect([field()!.closest('[data-row]') === row('moss'), document.activeElement === field()]).toEqual([true, true])
  await type('Heather')
  row('maps').focus(); await settle()
  exposed().rename('maps'); await settle()
  answer!.reject(Object.assign(new Error('Ruth has just renamed it.'), { status: 409 })); await settle(3)
  expect([field()!.closest('[data-row]') === row('moss'), field()!.value, row('moss').querySelector('[role="alert"]')!.textContent]).toEqual([true, 'Heather', 'Ruth has just renamed it.'])
})

test('tried again, the rows that come have the focus the button had', async () => {
  const now = reactive({ nodes: [] as Folder[], error: 'No answer.' as string | undefined })
  const { root } = mount(defineComponent(() => () => h(Tree as unknown as Component, { label: 'Folders', nodes: now.nodes, error: now.error, onRetry: () => { now.error = undefined; now.nodes = start() } })))
  await settle()
  const button = root.querySelector<HTMLElement>('.ui-tree__none button')!
  button.focus(); button.click(); await settle(2)
  expect(document.activeElement!.getAttribute('data-row')).toBe('books')
})

test('a name that was refused is there again when its folder is opened again', async () => {
  const { row, now, field, type, press } = await tree({ rename: () => undefined, check: (name: string) => (name === 'Maps' ? 'There is one of that name.' : undefined) }, { current: 'lights' })
  row('lights').focus()
  await press('F2'); await type('Maps'); await press('Enter')
  now.open = []; await settle()
  row('books').focus()
  now.open = ['books']; await settle()
  expect([field()!.value, row('lights').querySelector('[role="alert"]')!.textContent, document.activeElement === row('books')]).toEqual(['Maps', 'There is one of that name.', true])
})

test('a name that was refused comes before the next one: another edit goes to it and loses nothing', async () => {
  const { row, field, type, press, tree: exposed } = await tree({ rename: () => undefined, create: () => 'new', check: (name: string) => (name === 'Maps' ? 'There is one of that name.' : undefined) }, { current: 'lights' })
  row('lights').focus()
  await press('F2'); await type('Maps')
  row('moss').focus(); await settle()
  await press('F2')
  expect([field()!.closest('[data-row]') === row('lights'), field()!.value, document.activeElement === field()]).toEqual([true, 'Maps', true])
  exposed().add(null); await settle()
  expect([field()!.closest('[data-row]') === row('lights'), field()!.value]).toEqual([true, 'Maps'])
  await press('Escape')
  exposed().add(null); await settle()
  expect([field()!.value, row('new') !== null]).toEqual(['', true])
})

test('what is read and could not be is heard, too; a finger on the lock reads why and opens nothing', async () => {
  let fail = (): void => {}
  const { root, row, now, press } = await tree({ load: () => new Promise<void>((_, reject) => { fail = () => reject(new Error('')) }) }, { current: 'lights' })
  row('old').focus()
  await press('ArrowRight')
  expect(row('old').getAttribute('aria-busy')).toBe('true')
  fail(); await settle(2)
  expect([row('old').getAttribute('aria-busy'), root.querySelector('[aria-live]')!.textContent]).toEqual([null, 'Before 2024 could not be read. Retry'])
  const lock = row('contracts').querySelector('.ui-tree-row__lock')!
  const tap = async (pointerType: string) => { lock.dispatchEvent(Object.assign(new Event('pointerup', { bubbles: true }), { pointerType })); lock.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); await settle() }
  await tap('touch')
  expect(now.opened).toEqual([])
  await tap('mouse')
  expect(now.opened).toEqual(['contracts'])
})

test('a slow answer does not take the focus from whoever has gone on, and a folder closed meanwhile keeps no field', async () => {
  let answer = (): void => {}
  const { row, now, field, type, press, at } = await tree({ rename: () => new Promise<void>((resolve) => { answer = resolve }) }, { current: 'lights' })
  row('lights').focus()
  await press('F2'); await type('Lamps'); await press('Enter')
  row('contracts').focus(); await settle()
  answer(); await settle(2)
  expect([field(), at()]).toEqual([null, 'contracts'])
  row('lights').focus()
  await press('F2'); await type('Lanterns'); await press('Enter')
  now.open = []; await settle()
  answer(); await settle(2)
  now.open = ['books']; await settle()
  expect(field()).toBeNull()
})

test('over a folder that does not take it there is no place, not even the one around it', async () => {
  const { row, tree: exposed } = await tree({ move: () => undefined }, { open: ['books', 'moss'] })
  const from = Object.getOwnPropertyDescriptor(document, 'elementFromPoint')
  const over = (id: string, ok: (to: string | null) => boolean) => {
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => row(id) })
    return exposed().at(1, 1, ok)
  }
  expect(over('contracts', (to) => to !== 'contracts')).toBeUndefined()
  // One that is no folder means the one that it is in.
  expect(over('lights', (to) => to === 'books')).toBe('books')
  if (from) Object.defineProperty(document, 'elementFromPoint', from)
  else Reflect.deleteProperty(document, 'elementFromPoint')
})

test('opened with its sign, the keys go on from that row; an account is found by its number', async () => {
  const { root, now, row, at, press } = await tree({ columns: [{ key: 'number', label: 'Number' }, { key: 'sum', label: 'Sum', align: 'end' }] }, { nodes: [{ id: 'assets', label: 'Assets', cells: { sum: '1,800.00' }, children: [{ id: 'cash', label: 'Cash', cells: { number: '1600', sum: '1.00' } }, { id: 'bank', label: 'Bank', cells: { number: '1800', sum: '2.00' } }] }], open: [] })
  root.querySelector<HTMLElement>('.ui-tree-row__fold')!.click(); await settle()
  expect([now.open, at()]).toEqual([['assets'], 'assets'])
  for (const digit of '18') await press(digit)
  expect(at()).toBe('bank')
  expect(row('bank')).toBe(document.activeElement as HTMLElement)
})
