<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuEntry } from '../Menu/Menu.vue'
import { useDrag } from '../drag'
import Tree, { type TreeNode } from './Tree.vue'

// The folders of a small publisher, and the papers in them.
interface Folder extends TreeNode { children?: Folder[] | undefined }
const folders = ref<Folder[]>([
  { id: 'books', label: 'Books', icon: 'folder', children: [
    { id: 'lights', label: 'Harbour lights', icon: 'folder', children: [
      { id: 'text', label: 'Manuscript', icon: 'folder', children: [], count: 4 },
      { id: 'cover', label: 'Cover', icon: 'folder', children: [], count: 7 },
    ] },
    { id: 'moss', label: 'Moss and stone', icon: 'folder', children: [
      { id: 'pictures', label: 'Pictures', icon: 'folder', children: [], count: 58 },
      { id: 'proof', label: 'Proofs', icon: 'folder', children: [], count: 3 },
    ] },
    { id: 'recipes', label: 'Forty soups for a long winter, with a word about bread', icon: 'folder', children: [], count: 2 },
  ] },
  { id: 'contracts', label: 'Contracts', icon: 'folder', count: 19, locked: 'Only Ruth Aumann may change this folder.', children: [] },
  { id: 'inbox', label: 'Not filed yet', icon: 'inbox', count: 5, children: [] },
  { id: 'archive', label: 'Before 2024', icon: 'archive', late: true },
])
const chosen = ref<string | null>('cover')
const opened = ref<string[]>(['books', 'lights'])
const tree = useTemplateRef<{ rename: (id: string) => void; add: (parent: string | null) => void; at: (x: number, y: number, ok: (to: string | null) => boolean) => string | null | undefined }>('tree')

const all = (list: Folder[] = folders.value): Folder[] => list.flatMap((folder) => [folder, ...all(folder.children ?? [])])
const folderOf = (id: string | null): Folder | undefined => all().find((folder) => folder.id === id)
const beside = (parent: string | null): Folder[] => (parent === null ? folders.value : folderOf(parent)?.children ?? [])
const holderOf = (id: string): string | null => all().find(({ children }) => children?.some((child) => child.id === id))?.id ?? null
function take(id: string): Folder {
  const from = beside(holderOf(id))
  return from.splice(from.findIndex((folder) => folder.id === id), 1)[0]!
}
const answer = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 500))
let made = 0
async function create(parent: string | null, label: string): Promise<string> {
  await answer()
  made += 1
  beside(parent).unshift({ id: `new-${made}`, label, icon: 'folder', children: [], count: 0 })
  return `new-${made}`
}
async function rename(id: string, label: string): Promise<void> {
  await answer()
  folderOf(id)!.label = label
}
function move(id: string, to: string | null): void { beside(to).push(take(id)) }
const check = (name: string, id: string | undefined, parent: string | null): string | undefined => (beside(parent).some((folder) => folder.label === name && folder.id !== id) ? `There is a folder "${name}" here already.` : undefined)
// The archive answers the second time.
let asked = 0
async function load(id: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 900))
  asked += 1
  if (asked === 1) throw new Error('unreachable')
  folderOf(id)!.children = [2023, 2022, 2021].map((year) => ({ id: `y${year}`, label: String(year), icon: 'folder', count: year - 1990, children: [] }))
}
const menu = ({ id, locked, label }: TreeNode): MenuEntry[] => [
  { label: 'New folder in it', icon: 'plus', run: () => tree.value?.add(id) },
  ...(locked ? [] : [{ label: 'Rename', icon: 'pencil', run: () => tree.value?.rename(id) }, { label: `Delete ${label}`, icon: 'trash', danger: true, run: () => { take(id) } }] satisfies MenuEntry[]),
]

const papers = ref([
  { id: 'd1', title: 'Cover sketch, blue.pdf', from: 'Studio Weller' },
  { id: 'd2', title: 'Quote for 1,500 copies.pdf', from: 'Druckhaus Möwe' },
  { id: 'd3', title: 'Letter of 3 December.pdf', from: 'Ines Sollberg' },
  { id: 'd4', title: 'Photos of the island.zip', from: 'Matteo Brisk' },
  { id: 'd5', title: 'Reading in March.pdf', from: 'Library at the canal' },
])
// Papers go into a folder; the page has the drag, the tree says what lies under it.
const papersDrag = useDrag<string | null>({
  from: (id) => (papers.value.some((paper) => paper.id === id) ? 'inbox' : undefined),
  at: (x, y) => tree.value?.at(x, y, (to) => to !== null && !folderOf(to)?.locked && folderOf(to)?.children !== undefined),
  step: () => undefined,
  drop: ({ ids: [id], spot }) => {
    if (spot === 'inbox') return false
    papers.value = papers.value.filter((paper) => paper.id !== id)
    const [from, to] = [folderOf('inbox')!, folderOf(spot)!]
    from.count! -= 1
    to.count = (to.count ?? 0) + 1
    return undefined
  },
  name: ([id]) => papers.value.find((paper) => paper.id === id)?.title ?? '',
  where: (to) => folderOf(to)?.label ?? '',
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
</script>

<template>
  <section>
    <h2>Folders, with papers to put into them</h2>
    <div class="desk">
      <div class="left">
        <header><h3>Folders</h3><Button size="sm" variant="ghost" label="New folder" @click="tree?.add(null)"><template #icon><Icon name="plus" /></template></Button></header>
        <Tree ref="tree" v-model="chosen" v-model:expanded="opened" label="Folders" :nodes="folders" :target="target" :load="load" :rename="rename" :create="create" :check="check" :move="move">
          <template #end="{ node }"><Menu :items="menu(node)" :label="`Actions for ${node.label}`" /></template>
        </Tree>
      </div>
      <div class="right">
        <h3>Not filed yet</h3>
        <ul><li v-for="paper in papers" :key="paper.id" v-bind="papersDrag.item(paper.id)"><Icon name="file-text" /><span>{{ paper.title }}</span><small>{{ paper.from }}</small></li></ul>
        <p v-if="papers.length === 0">Everything is filed.</p>
        <papersDrag.Words />
      </div>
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
      <div class="box"><Tree label="Rooms" :nodes="[]"><template #empty><p>No rooms yet.</p><Button size="sm">Add a floor</Button></template></Tree></div>
    </div>
  </section>
</template>

<style scoped>
.desk { --ui-page-p: var(--ui-space-4); display: grid; grid-template-columns: 20rem minmax(0, 1fr); height: 30rem; max-width: 60rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.left { overflow: auto; border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.left > header { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; justify-content: space-between; height: 3rem; padding-inline: var(--ui-page-p) var(--ui-space-2); background: var(--ui-surface); }
.desk h3 { font-size: var(--ui-text-md); }
.right { overflow: auto; padding: 0 var(--ui-page-p); }
.right > h3 { display: flex; align-items: center; height: 3rem; }
.right ul { list-style: none; margin: 0; padding: 0; font-size: var(--ui-text-sm); }
.right li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); min-height: var(--ui-touch-min); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); cursor: grab; user-select: none; -webkit-user-select: none; }
.right li > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.right li > .ui-icon, .right small { color: var(--ui-muted); }
.right small { font-size: inherit; }
.box { --ui-page-p: var(--ui-space-4); max-width: 44rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.narrow { max-width: 22rem; }
.three { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-space-6); align-items: start; }
@media (max-width: 48rem) { .desk { grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); height: 40rem; } .left { border-inline-end: 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); } .right { max-height: 16rem; } }
</style>
