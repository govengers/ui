<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import Button from '../Button/Button.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuEntry } from '../Menu/Menu.vue'
import PaneHead from '../Panes/PaneHead.vue'
import Panes, { type PaneName } from '../Panes/Panes.vue'
import Toast from '../Toast/Toast.vue'
import ValuePicker from '../ValuePicker/ValuePicker.vue'
import { useDrag } from '../drag'
import type { ListOption } from '../listbox'
import { provideUndo } from '../undo'
import Tree, { type TreeNode } from './Tree.vue'

const { change } = provideUndo()

// The folders of a small publisher, and the papers in them.
interface Folder extends TreeNode { children?: Folder[] | undefined }
const folder = (id: string, label: string, children: Folder[] = []): Folder => ({ id, label, icon: 'folder', children })
const folders = ref<Folder[]>([
  { ...folder('inbox', 'Not filed yet'), icon: 'inbox', locked: 'New papers arrive here, so it stays.' },
  folder('books', 'Books', [
    folder('lights', 'Harbour lights', [folder('text', 'Manuscript'), folder('cover', 'Cover')]),
    folder('moss', 'Moss and stone', [folder('pictures', 'Pictures'), folder('proof', 'Proofs')]),
    folder('recipes', 'Forty soups for a long winter, with a word about bread'),
  ]),
  { ...folder('contracts', 'Contracts'), locked: 'Only Ruth Aumann may change this folder.' },
  { id: 'archive', label: 'Before 2024', icon: 'archive', late: true },
])
/** What the server has in the archive: the page has it, too, once somebody opened it. */
const archived = reactive<Folder[]>([2023, 2022, 2021].map((year) => folder(`y${year}`, String(year))))
const papers = ref(([
  ['inbox', 'Cover sketch, blue.pdf', 'Studio Weller'], ['inbox', 'Quote for 1,500 copies.pdf', 'Druckhaus Möwe'], ['inbox', 'Letter of 3 December.pdf', 'Ines Sollberg'], ['inbox', 'Photos of the island.zip', 'Matteo Brisk'], ['inbox', 'Reading in March.pdf', 'Library at the canal'],
  ['text', 'Chapters 1 to 6.docx', 'Ines Sollberg'], ['text', 'Chapters 7 to 12.docx', 'Ines Sollberg'], ['text', 'Afterword.docx', 'Ines Sollberg'],
  ['cover', 'Cover sketch, grey.pdf', 'Studio Weller'], ['cover', 'Back, with the text.pdf', 'Studio Weller'],
  ...Array.from({ length: 12 }, (_, nth) => ['pictures', `Island ${String(nth + 1).padStart(2, '0')}.jpg`, 'Matteo Brisk'] as const),
  ['proof', 'First proof.pdf', 'Druckhaus Möwe'], ['proof', 'Second proof.pdf', 'Druckhaus Möwe'],
  ['recipes', 'List of the soups.xlsx', 'Ruth Aumann'],
  ['contracts', 'Harbour lights, contract.pdf', 'Ines Sollberg'], ['contracts', 'Moss and stone, contract.pdf', 'Matteo Brisk'], ['contracts', 'Rent of the shop.pdf', 'Packhof Verwaltungs GmbH'],
  ...[2023, 2022, 2021].map((year) => [`y${year}`, `Royalties ${year}.pdf`, 'Ruth Aumann'] as const),
] as const).map(([where, title, from], nth) => ({ id: `d${nth}`, where: where as string, title: title as string, from: from as string })))
const chosen = ref<string | null>('inbox')
const opened = ref<string[]>(['books', 'lights'])
const pane = ref<PaneName>('list')
const tree = useTemplateRef<{ rename: (id: string) => void; add: (parent: string | null) => void; at: (x: number, y: number, ok: (to: string | null) => boolean) => string | null | undefined }>('tree')

const inOf = (id: string): number => papers.value.filter(({ where }) => where === id).length
const counted = (list: readonly Folder[]): Folder[] => list.map((each) => ({ ...each, count: inOf(each.id) || undefined, children: each.children && counted(each.children) }))
const shown = computed(() => counted(folders.value))
/** Every folder there is, with the way to it; also those that the tree has not read yet, or nobody would find them in a list. */
const all = (list: readonly Folder[] = folders.value, way: string[] = []): { folder: Folder; way: string[] }[] => list.flatMap((each) => [{ folder: each, way }, ...all(each.children ?? (each.late ? archived : []), [...way, each.label])])
const folderOf = (id: string | null): Folder | undefined => all().find((each) => each.folder.id === id)?.folder
const nameOf = (id: string | null): string => (id === null ? 'the top' : folderOf(id)?.label ?? '')
const inside = (id: string | null): Folder[] => (id === null ? folders.value : folderOf(id)!.children ?? archived)
/** Where it stands: the list that holds it, and its place there. */
function placeOf(id: string): { list: Folder[]; at: number } {
  const list = [folders.value, archived, ...all().flatMap(({ folder: { children } }) => (children ? [children] : []))].find((each) => each.some((one) => one.id === id))!
  return { list, at: list.findIndex((one) => one.id === id) }
}
function take(id: string): Folder {
  const { list, at } = placeOf(id)
  return list.splice(at, 1)[0]!
}
const answer = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 500))
let made = 0
async function create(parent: string | null, label: string): Promise<string> {
  await answer()
  made += 1
  inside(parent).unshift(folder(`new-${made}`, label))
  return `new-${made}`
}
async function rename(id: string, label: string): Promise<void> {
  await answer()
  folderOf(id)!.label = label
}
function move(id: string, to: string | null): Promise<boolean> {
  const { list, at } = placeOf(id)
  return change({ text: `${nameOf(id)} moved to ${nameOf(to)}`, do: () => { inside(to).push(take(id)) }, undo: () => { list.splice(at, 0, take(id)) } })
}
function remove(id: string): void {
  const { list, at } = placeOf(id)
  const gone = list[at]!
  void change({ text: `${gone.label} deleted, with what is in it`, do: () => { take(id) }, undo: () => { list.splice(at, 0, gone) } })
}
const check = (name: string, id: string | undefined, parent: string | null): string | undefined => (inside(parent).some((each) => each.label === name && each.id !== id) ? `There is a folder "${name}" here already.` : undefined)
// The archive answers the second time.
let asked = 0
async function load(id: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 900))
  asked += 1
  if (asked === 1) throw new Error('unreachable')
  folderOf(id)!.children = archived
}
/** Not into itself, not where it is, not into a locked one. The page moves it, not the tree: the years of the archive are places before the tree has read them. */
const goals = (id: string): MenuEntry[] => {
  const holder = all().find(({ folder: { children } }) => children?.some((child) => child.id === id))?.folder.id ?? null
  const within = new Set([id, ...all(folderOf(id)?.children ?? []).map((each) => each.folder.id)])
  return [...(holder === null ? [] : [{ label: 'To the top', run: () => void move(id, null) }]), ...all().filter((each) => !each.folder.locked && each.folder.id !== holder && !within.has(each.folder.id)).map(({ folder: { id: to, label }, way }) => ({ label, hint: way.join(' / ') || undefined, run: () => void move(id, to) }))]
}
const menu = ({ id, label }: TreeNode): MenuEntry[] => [
  { label: 'New folder in it', icon: 'plus', run: () => tree.value?.add(id) },
  { label: 'Rename', icon: 'pencil', run: () => tree.value?.rename(id) },
  { label: 'Move to', icon: 'folder', items: goals(id) },
  { label: `Delete ${label}`, icon: 'trash', danger: true, run: () => remove(id) },
]

// Papers go into a folder: dragged onto it, or with the list behind "Move", which needs no pointer.
const holds = (id: string | null): boolean => id !== null && id !== 'contracts' && folderOf(id) !== undefined
const places = computed((): ListOption[] => all().map(({ folder: { id, label, icon, locked }, way }) => ({ value: id, label, icon, note: id === 'contracts' ? locked : way.join(' / ') || undefined, disabled: !holds(id) })))
const here = computed(() => papers.value.filter(({ where }) => where === chosen.value))
type Paper = (typeof papers.value)[number]
function file(paper: Paper, to: string): Promise<boolean> {
  const from = paper.where
  const put = (where: string) => (): void => { papers.value = papers.value.map((each) => (each.id === paper.id ? { ...each, where } : each)) }
  return change({ text: `${paper.title} is in ${nameOf(to)} now`, do: put(to), undo: put(from) })
}
const papersDrag = useDrag<string | null>({
  // Out of a folder that nobody here may change nothing goes either.
  from: (id) => { const where = papers.value.find((paper) => paper.id === id)?.where; return where !== undefined && holds(where) ? where : undefined },
  at: (x, y) => tree.value?.at(x, y, holds),
  step: () => undefined,
  drop: ({ ids: [id], spot }) => {
    const paper = papers.value.find((each) => each.id === id)
    return paper && spot !== null && spot !== paper.where ? file(paper, spot) : false
  },
  name: ([id]) => papers.value.find((paper) => paper.id === id)?.title ?? '',
  where: nameOf,
  ghost: 'label',
})
const target = computed(() => (papersDrag.lift.value?.moved ? papersDrag.lift.value.spot : undefined))

// A chart of accounts: only the accounts themselves can be chosen.
const accounts: TreeNode[] = [
  { id: 'assets', label: 'Assets', cells: { balance: '74,610.40' }, children: [
    { id: 'fixed', label: 'Fixed assets', cells: { balance: '26,400.00' }, children: [
      { id: '0320', label: 'Vehicles', cells: { number: '0320', balance: '18,900.00' } },
      { id: '0440', label: 'Machines', cells: { number: '0440', balance: '7,500.00' } },
    ] },
    { id: 'now', label: 'Current assets', cells: { balance: '48,210.40' }, children: [
      { id: '1200', label: 'Receivables from customers', cells: { number: '1200', balance: '15,927.95' } },
      { id: '1600', label: 'Cash', cells: { number: '1600', balance: '412.30' } },
      { id: '1800', label: 'Bank', cells: { number: '1800', balance: '31,870.15' } },
    ] },
  ] },
  { id: 'equity', label: 'Equity', cells: { balance: '39,187.55' }, children: [
    { id: '2000', label: 'Capital', cells: { number: '2000', balance: '25,000.00' } },
    { id: '2900', label: 'Profit of the year', cells: { number: '2900', balance: '14,187.55' } },
  ] },
  { id: 'debts', label: 'Liabilities', cells: { balance: '35,422.85' }, children: [
    { id: '3150', label: 'Bank loan', cells: { number: '3150', balance: '20,000.00' } },
    { id: '3300', label: 'Payables to suppliers', cells: { number: '3300', balance: '12,304.20' } },
    { id: '3800', label: 'VAT', cells: { number: '3800', balance: '3,118.65' } },
  ] },
]
const account = ref<string | null>('1800')
const unfolded = ref(['assets', 'now', 'equity'])

const failed = ref(true)
const again = ref(false)
function retry(): void {
  again.value = true
  setTimeout(() => { again.value = false; failed.value = false }, 700)
}
const rooms: TreeNode[] = [{ id: 'ground', label: 'Ground floor', children: [{ id: 'hall', label: 'Hall' }, { id: 'shop', label: 'Shop' }] }, { id: 'first', label: 'First floor', children: [{ id: 'office', label: 'Office' }] }]
const floors = ref<TreeNode[]>([])
const plan = useTemplateRef<{ add: (parent: string | null) => void }>('plan')
function addFloor(_: string | null, label: string): string {
  const id = `floor-${floors.value.length + 1}`
  floors.value = [...floors.value, { id, label }]
  return id
}
</script>

<template>
  <section>
    <h2>Folders, with papers to put into them</h2>
    <div class="desk">
      <Panes v-model="pane" :list="{ label: 'Folders', size: 21, min: 16 }" :main="{ label: 'Papers', min: 24, of: chosen ?? '' }">
        <template #list>
          <PaneHead title="Folders"><template #actions><Button variant="ghost" label="New folder" @click="tree?.add(null)"><template #icon><Icon name="plus" /></template></Button></template></PaneHead>
          <Tree ref="tree" v-model="chosen" v-model:expanded="opened" label="Folders" :nodes="shown" :target="target" :load="load" :rename="rename" :create="create" :check="check" :move="move" @open="pane = 'main'">
            <template #end="{ node }"><Menu v-if="!node.locked" :items="menu(node)" :label="`Actions for ${node.label}`" /></template>
          </Tree>
        </template>
        <template #main>
          <PaneHead :title="nameOf(chosen)" :count="here.length || undefined" />
          <EmptyState v-if="here.length === 0" :kind="chosen === 'inbox' ? 'all-clear' : undefined" :title="chosen === 'inbox' ? 'Everything is filed' : 'No papers in it'" />
          <ul v-else class="papers">
            <li v-for="paper in here" :key="paper.id" v-bind="papersDrag.item(paper.id)">
              <Icon name="file-text" /><span class="paper">{{ paper.title }}<small>{{ paper.from }}</small></span>
              <ValuePicker v-if="holds(paper.where)" :model-value="paper.where" :label="`Folder of ${paper.title}`" :options="places" align="end" data-action="filePaper" @update:model-value="file(paper, String($event))"><template #value>Move</template></ValuePicker>
            </li>
          </ul>
        </template>
      </Panes>
      <papersDrag.Words />
    </div>
  </section>

  <section>
    <h2>A chart of accounts, with its columns</h2>
    <div class="box"><Tree v-model="account" v-model:expanded="unfolded" label="Accounts" press="toggle" :nodes="accounts" :columns="[{ key: 'number', label: 'Number' }, { key: 'balance', label: '31 December', align: 'end' }]" /></div>
  </section>

  <section>
    <h2>In a narrow place the columns go under the name</h2>
    <div class="box narrow"><Tree v-model="account" v-model:expanded="unfolded" label="Accounts" press="toggle" :nodes="accounts" :columns="[{ key: 'number', label: 'Number' }, { key: 'balance', label: '31 December', align: 'end' }]" /></div>
  </section>

  <section>
    <h2>On its way, not to be had, and with nothing in it</h2>
    <div class="three">
      <div class="box"><Tree label="Rooms" :nodes="[]" loading /></div>
      <div class="box"><Tree label="Rooms" :nodes="failed ? [] : rooms" :error="failed ? 'The rooms could not be read. The server does not answer.' : undefined" :loading="again" @retry="retry" /></div>
      <div class="box"><Tree ref="plan" label="Rooms" :nodes="floors" :create="addFloor"><template #empty><p>No rooms yet.</p><Button size="sm" @click="plan?.add(null)">Add a floor</Button></template></Tree></div>
    </div>
  </section>

  <Toast />
</template>

<style scoped>
.desk { height: 30rem; max-width: 60rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.papers { list-style: none; margin: calc(-1 * var(--ui-space-2)) 0 0; padding: 0; font-size: var(--ui-text-sm); }
.papers li { display: flex; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-touch-min); padding-block: var(--ui-space-2); cursor: grab; user-select: none; -webkit-user-select: none; }
.papers li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.papers li > .ui-icon { flex: none; color: var(--ui-muted); }
.paper { flex: 1; min-width: 0; display: grid; overflow-wrap: anywhere; }
.paper small { color: var(--ui-muted); font-size: inherit; }
.box { --ui-page-p: var(--ui-space-4); max-width: 44rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.narrow { max-width: 22rem; }
.three { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-space-6); align-items: start; }
</style>
