<script lang="ts">
export type { TreeColumn, TreeNode } from './tree'
</script>

<script setup lang="ts" generic="Node extends TreeNode">
// Tree: things that hold other things, folders, a chart of accounts, the parts of a site. One stop of Tab, the
// keys every tree has; a node is chosen, opened, renamed where it stands and put into another one. What is
// in it may come only when it is opened. With columns it is a table whose rows fold.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { useDrag } from '../drag'
import { typeAhead } from '../listbox'
import { reveal, scrollerOf, useMark, useRows, viewOf } from '../rows'
import TreeName, { type Draft } from './TreeName.vue'
import TreeRow from './TreeRow.vue'
import { heirOf, rowsOf, wayTo, type NodeRow, type PlainRow, type Row, type TreeColumn, type TreeNode } from './tree'

const props = withDefaults(defineProps<{
  /** Its name, for assistive technology, and over the names where there are columns. */
  label: string
  nodes: readonly Node[]
  /** Beside the names, in the order they are read. */
  columns?: readonly TreeColumn[] | undefined
  /** What a press does on one that holds others: `toggle` where only what is in it can be chosen. */
  press?: 'choose' | 'toggle' | undefined
  /** `false`: the arrow keys move the focus alone and Enter chooses. */
  follow?: boolean | undefined
  /** Gets what is in a `late` one; it is there when the promise is answered. */
  load?: ((id: string) => Promise<unknown>) | undefined
  /** Gives it another name, on the server too. A refusal is a rejected promise: its reason stands under the field. */
  rename?: ((id: string, name: string) => unknown) | undefined
  /** Makes a new one. Answer with its id, and it is chosen. */
  create?: ((parent: string | null, name: string) => unknown) | undefined
  /** Why a name does not do, before it is sent: "There is one of that name." */
  check?: ((name: string, id: string | undefined, parent: string | null) => string | undefined) | undefined
  /** Puts it into another one; null is the top. With it nodes can be dragged. */
  move?: ((id: string, to: string | null) => unknown) | undefined
  /** Whether something may go in there. Without it every one that has `children` or is `late`, and the top. */
  accepts?: ((id: string, to: string | null) => boolean) | undefined
  /** Where something would land that is dragged on the page: what `at` answered. */
  target?: string | null | undefined
  loading?: boolean | undefined
  /** Why it could not be read, as a sentence. */
  error?: string | undefined
  /** Bound by `@retry`. */
  onRetry?: (() => void) | undefined
}>(), { columns: () => [], press: 'choose', follow: true })
const emit = defineEmits<{
  /** Pressed, or opened with Enter; not when an arrow key went over it. */
  open: [node: Node]
}>()

const current = defineModel<string | null>()
const expanded = defineModel<string[]>('expanded', { default: () => [] })
const slots = defineSlots<{
  lead?: (scope: { node: Node; open: boolean }) => unknown
  end?: (scope: { node: Node }) => unknown
  cell?: (scope: { node: Node; column: TreeColumn }) => unknown
  empty?: () => unknown
}>()
const { t, locale } = useI18n()
const slotted = computed(() => Object.keys(slots).join())
const root = useTemplateRef<HTMLElement>('root')
const none = useTemplateRef<HTMLElement>('none')

// ---- What stands there ----
const reading = reactive(new Map<string, 'wait' | 'failed'>())
const renaming = ref<string>()
/** For assistive technology: why a locked one stays as it is, what could not be read. */
const said = ref('')
const adding = ref<string | null>()
const rows = computed(() => rowsOf(props.nodes, { open: new Set(expanded.value), reading, adding: adding.value }))
const many = computed(() => rows.value.length > 200)
/** The ones the keys go to. */
const stops = computed(() => rows.value.filter((row): row is NodeRow<Node> | (PlainRow & { kind: 'failed' }) => row.kind === 'node' || row.kind === 'failed'))
const nodeRow = (id: string | null | undefined): NodeRow<Node> | undefined => rows.value.find((row): row is NodeRow<Node> => row.kind === 'node' && row.key === id)
useRows(root, { ids: () => rows.value.map(({ key }) => key), of: () => 'tree' })
const signed = computed(() => slots.lead !== undefined || rows.value.some((row) => row.kind === 'node' && row.node.icon !== undefined))
/** The closed one that the current one is in. */
const holder = computed(() => {
  const way = marked.value == null || nodeRow(marked.value) ? undefined : wayTo(props.nodes, marked.value)
  return way?.map(({ id }) => id).reverse().find((id) => nodeRow(id))
})

function setOpen(ids: readonly string[], open: boolean): void {
  const now = new Set(expanded.value)
  const change = ids.filter((id) => now.has(id) !== open)
  if (change.length > 0) expanded.value = open ? [...expanded.value, ...change] : expanded.value.filter((id) => !change.includes(id))
}
function toggle({ key, open }: NodeRow<Node>): void {
  setOpen([key], !open)
  if (!open) looksInto.value = key
}
/** What was just opened comes into sight, as much of it as fits under its own row; what is late does when it is there. */
const looksInto = ref<string>()
watch(() => [looksInto.value, rows.value] as const, async ([id]) => {
  if (id === undefined) return
  await nextTick()
  const first = rows.value.findIndex(({ key }) => key === id)
  const level = rows.value[first]?.level ?? 0
  const inside = rows.value.slice(first + 1)
  const after = inside.findIndex((row) => row.level <= level)
  const last = inside[(after < 0 ? inside.length : after) - 1]
  if (last?.kind !== 'wait') looksInto.value = undefined
  const [row, end] = [rowOf(id), last && rowOf(last.key)]
  if (!row || !end) return
  const { top, bottom } = viewOf(scrollerOf(row))
  // Its own row stays: only as far as that one goes to the top.
  reveal(end.getBoundingClientRect().bottom - row.getBoundingClientRect().top < bottom - top - 2 * row.offsetHeight ? end : row, true)
}, { flush: 'post' })

// ---- What comes only when it is asked for ----
async function read(id: string): Promise<void> {
  reading.set(id, 'wait')
  said.value = ''
  try {
    await props.load?.(id)
    await nextTick()
    reading.delete(id)
    if (wayTo(props.nodes, id)?.at(-1)?.children === undefined) fail(id)
  } catch {
    fail(id)
  }
}
/** Also heard, by whoever opened it and sees no row come. */
function fail(id: string): void {
  reading.set(id, 'failed')
  said.value = `${t('ui.treeFailed', { name: nameOf(id) })} ${t('ui.retry')}`
}
watch(rows, (now) => {
  for (const row of now) if (row.kind === 'node' && row.open && row.node.late && row.node.children === undefined && !reading.has(row.key)) void read(row.key)
  // Closed again, a failure is forgotten: opening it asks once more.
  for (const [id, state] of reading) if (state === 'failed' && !expanded.value.includes(id)) reading.delete(id)
}, { immediate: true, flush: 'post' })

// ---- The current one, and the one that Tab goes to ----
const { marked, mark } = useMark(current, (id) => { if (id != null) show(id) })
const visited = ref<string>()
const stop = computed(() => [visited.value, marked.value, holder.value].find((key) => key != null && stops.value.some((row) => row.key === key)) ?? stops.value[0]?.key)
const chooses = (row: NodeRow<Node>): boolean => props.press === 'choose' || !row.opens

const rowOf = (key: string): HTMLElement | null => root.value?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`) ?? null
function focusRow(key: string | undefined): void {
  const row = key === undefined ? null : rowOf(key)
  if (!row) return
  row.focus({ preventScroll: true })
  reveal(row)
  row.scrollIntoView?.({ block: 'nearest' })
}
/** Opens what it is in, and brings it into sight. */
function show(id: string): void {
  setOpen(wayTo(props.nodes, id)?.slice(0, -1).map((node) => node.id) ?? [], true)
  void nextTick(() => {
    const row = rowOf(id)
    if (row) reveal(row)
  })
}
// Whoever comes by a link sees the one it is about, also when what is in the tree comes later.
onMounted(() => {
  const arrive = watch(() => current.value != null && wayTo(props.nodes, current.value) !== undefined, (there) => {
    if (!there) return
    show(current.value!)
    void nextTick(() => arrive())
  }, { immediate: true })
})
onBeforeUnmount(() => { clearTimeout(opens); clearTimeout(forgets) })

// ---- What is gone hands on the mark and the focus ----
/** A copy: the page may take one out of its list instead of giving a new one. */
const shape = (nodes: readonly TreeNode[]): TreeNode[] => nodes.map(({ id, children }) => ({ id, label: '', children: children && shape(children) }))
let before = shape(props.nodes)
watch(rows, (now, was) => {
  const old = before
  before = shape(props.nodes)
  const held = document.activeElement?.closest<HTMLElement>('[data-row]')
  const key = held && root.value?.contains(held) ? held.dataset['row'] : undefined
  const here = (id: string): boolean => now.some((row) => row.key === id)
  if (awaited !== undefined && here(awaited)) {
    const made = awaited
    awaited = undefined
    if (key !== undefined || document.activeElement === document.body) void nextTick(() => focusRow(made))
  }
  const next = (id: string): string | undefined => {
    // Closed over, or moved into one that is closed: the one that it can be seen in has it now.
    const way = wayTo(props.nodes, id)
    if (way) return way.map((node) => node.id).reverse().find(here)
    const gone = wayTo(old, id)
    return gone && heirOf(gone, old, here)
  }
  if (marked.value != null && !wayTo(props.nodes, marked.value) && wayTo(old, marked.value)) {
    const heir = next(marked.value)
    mark(heir ?? null)
  }
  // Tried again, or the first one made: the button that did it is gone.
  if (now.length > 0 && none.value?.contains(document.activeElement)) void nextTick(() => { if (document.activeElement === document.body) focusRow(stop.value) })
  if (key === undefined || here(key)) return
  const row = was.find((each) => each.key === key)
  const to = row?.kind === 'node' ? next(key) : row?.parent ?? undefined
  void nextTick(() => { if (document.activeElement === document.body) focusRow(to) })
}, { flush: 'pre' })

// ---- Names ----
/** What is typed for a name. It is kept here: a folder that is closed takes its field along. */
const draft = ref<Draft>({ name: '' })
/** A name on its way to the server keeps its field until it is taken; the one that is asked for meanwhile comes after it. */
let sending = false
let after: (() => void) | undefined
async function send(act: () => unknown): Promise<unknown> {
  sending = true
  try {
    const answer = await act()
    // Its folder was closed meanwhile, and the field went with it.
    if (!root.value?.querySelector('.ui-tree-name')) over(undefined, false)
    return answer
  } catch (failure) {
    after = undefined
    throw failure
  } finally {
    sending = false
  }
}
/** A name that was refused comes before the next one, or it would be gone without a word. Escape gives it up. */
function unsettled(): boolean {
  const id = renaming.value ?? adding.value
  if (draft.value.why === undefined || id === undefined || (id !== null && !wayTo(props.nodes, id))) return false
  if (id !== null) show(id)
  if (adding.value != null) setOpen([adding.value], true)
  void nextTick(() => root.value?.querySelector<HTMLInputElement>('.ui-tree-name input')?.focus())
  return true
}
function rename(id: string): void {
  if (sending) return void (after = () => rename(id))
  if (unsettled()) return
  const row = nodeRow(id)
  if (!props.rename || !row) return
  if (row.node.locked) { said.value = row.node.locked; return }
  adding.value = undefined
  draft.value = { name: row.node.label }
  renaming.value = id
}
function add(parent: string | null = null): void {
  if (sending) return void (after = () => add(parent))
  if (!props.create || unsettled()) return
  renaming.value = undefined
  if (parent !== null) { show(parent); setOpen([parent], true) }
  draft.value = { name: '' }
  adding.value = parent
  // It stands above the others, and those that are read stay where they are: a list that is scrolled down has to go up to it.
  void nextTick(() => { const row = rowOf('new'); if (row) reveal(row, true) })
}
let awaited: string | undefined
async function make(name: string): Promise<void> {
  const id = await props.create!(adding.value ?? null, name)
  // Whoever has gone on to another one stays there.
  const held = document.activeElement
  if (typeof id !== 'string' || (held !== document.body && !held?.closest('.ui-tree-name'))) return
  visited.value = id
  mark(id)
}
function over(key: string | undefined, byKey: boolean): void {
  const back = key ?? visited.value ?? adding.value ?? undefined
  // Made, and not in the list yet: the focus goes to it when it comes.
  awaited = byKey && back !== undefined && !rowOf(back) ? back : undefined
  renaming.value = undefined
  adding.value = undefined
  const next = after
  after = undefined
  if (next) next()
  else if (byKey) void nextTick(() => focusRow(back !== undefined && rowOf(back) ? back : stop.value))
}

// ---- Putting one into another; null is the top ----
const isFolder = ({ children, late }: TreeNode): boolean => children !== undefined || late === true
const parentOf = (id: string): string | null | undefined => {
  const way = wayTo(props.nodes, id)
  return way && (way.at(-2)?.id ?? null)
}
function takes(id: string, to: string | null): boolean {
  if (to === parentOf(id)) return true
  const way = to === null ? [] : wayTo(props.nodes, to) ?? []
  // Not in the tree any more, itself or in itself, or locked.
  if ((to !== null && way.length === 0) || way.some((node) => node.id === id) || way.at(-1)?.locked) return false
  return props.accepts ? props.accepts(id, to) : to === null || isFolder(way.at(-1)!)
}
/** Which one lies under a point: the one that takes it, else the one it is in; null is the top. A folder that does not take it is no place, and never the one around it: nobody meant that one. */
function at(x: number, y: number, ok: (to: string | null) => boolean): string | null | undefined {
  const under = document.elementFromPoint(x, y)
  if (!root.value?.contains(under)) return undefined
  const key = under!.closest<HTMLElement>('[data-row]')?.dataset['row']
  const row = rows.value.find((each) => each.key === key)
  let to: string | null = row === undefined ? null : row.kind === 'node' ? row.key : row.parent
  if (row?.kind === 'node' && isFolder(row.node) && !ok(row.key)) return undefined
  while (to !== null && !ok(to)) to = parentOf(to) ?? null
  return to !== null || ok(null) ? to : undefined
}
const nameOf = (id: string | null): string => (id === null ? t('ui.treeTop') : wayTo(props.nodes, id)?.at(-1)?.label ?? '')
const drag = useDrag<string | null>({
  from: (id) => (props.move && !wayTo(props.nodes, id)?.at(-1)?.locked ? parentOf(id) : undefined),
  at: (x, y, { ids: [id] }) => at(x, y, (to) => takes(id, to)),
  step: (key, { ids: [id], spot }) => {
    const places: (string | null)[] = [null, ...rows.value.flatMap((row) => (row.kind === 'node' ? [row.key] : []))]
    const from = places.indexOf(spot ?? null)
    const inward = getComputedStyle(root.value!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    if ((key === 'ArrowRight' || key === 'ArrowLeft') && spot != null) {
      // Never the one it lies in: closed, that would take it and the focus out of sight.
      if (key === inward || !wayTo(props.nodes, id)?.some((node) => node.id === spot)) setOpen([spot], key === inward)
      return spot
    }
    const way = { ArrowDown: places.slice(from + 1), ArrowUp: places.slice(0, Math.max(0, from)).reverse(), Home: places, End: [...places].reverse() }[key as string]
    // Null is a place, too: the top.
    return way && [...way.filter((to) => takes(id, to)), spot][0]
  },
  // Asked once more: a push may have locked or taken away what it was aimed at.
  drop: ({ ids: [id], spot }) => (spot === parentOf(id) || !takes(id, spot) ? false : props.move!(id, spot)),
  name: ([id]) => nameOf(id!),
  where: (spot) => nameOf(spot),
  target: (spot) => (spot === null ? null : rowOf(spot)),
  ghost: 'label',
})
const lands = computed(() => (drag.lift.value ? (drag.lift.value.moved ? drag.lift.value.spot : undefined) : props.target))
// Held over a closed one, it opens.
let opens: ReturnType<typeof setTimeout> | undefined
watch(lands, (to) => {
  clearTimeout(opens)
  if (to == null) return
  if (drag.lift.value?.by === 'keyboard') return void nextTick(() => { const row = rowOf(to); if (row) reveal(row) })
  opens = setTimeout(() => { const row = nodeRow(to); if (row?.opens && !row.open) toggle(row) }, 600)
})

// ---- Presses and keys ----
function press(row: NodeRow<Node>, event?: MouseEvent): void {
  // The second half of a double press opens and closes.
  if (event && event.detail > 1) return
  visited.value = row.key
  if (!chooses(row)) return toggle(row)
  mark(row.key)
  emit('open', row.node)
}
function go(key: string | undefined, held: boolean): void {
  if (key === undefined) return
  visited.value = key
  const row = nodeRow(key)
  if (props.follow && row && chooses(row)) mark(key, held)
  void nextTick(() => focusRow(key))
}
let typed = ''
let forgets: ReturnType<typeof setTimeout> | undefined
function onKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
  const nth = stops.value.findIndex(({ key }) => key === target.dataset['row'])
  const row = stops.value[nth]
  if (!row) {
    // From one of its own controls back to the row.
    const inside = target.closest<HTMLElement>('[data-row]')?.dataset['row']
    if (event.key === 'Escape' && inside !== undefined) { event.preventDefault(); focusRow(inside) }
    return
  }
  const node = row.kind === 'node' ? row : undefined
  const rtl = getComputedStyle(root.value!).direction === 'rtl'
  const act: Record<string, () => void> = {
    ArrowDown: () => go(stops.value[nth + 1]?.key, event.repeat),
    ArrowUp: () => go(stops.value[nth - 1]?.key, event.repeat),
    Home: () => go(stops.value[0]?.key, false),
    End: () => go(stops.value.at(-1)?.key, false),
    [rtl ? 'ArrowLeft' : 'ArrowRight']: () => {
      if (!node?.opens) return
      if (!node.open) toggle(node)
      else if (stops.value[nth + 1]?.parent === node.key) go(stops.value[nth + 1]!.key, event.repeat)
    },
    [rtl ? 'ArrowRight' : 'ArrowLeft']: () => {
      if (node?.open && node.opens) toggle(node)
      else if (row.parent !== null) go(row.parent, event.repeat)
    },
    'Enter': () => { if (event.repeat) return; if (node) press(node); else void read(row.parent!) },
    ' ': () => { if (event.repeat) return; if (node) press(node); else void read(row.parent!) },
    'F2': () => { if (node) rename(node.key) },
    '*': () => setOpen(stops.value.flatMap((each) => (each.kind === 'node' && each.parent === row.parent && each.opens ? [each.key] : [])), true),
  }
  // A blank belongs to the name while one is being typed.
  const run = typed !== '' && event.key === ' ' ? undefined : act[event.key]
  if (run) run()
  else if (event.key.length === 1) {
    typed += event.key
    clearTimeout(forgets)
    forgets = setTimeout(() => { typed = '' }, 500)
    // By its name, else by what else it is known by: the number of an account.
    const known = props.columns.filter(({ align }) => align !== 'end').map(({ key }) => key)
    const found = [undefined, ...known].map((column) => typeAhead(stops.value.map((each) => (each.kind !== 'node' ? '' : column === undefined ? each.node.label : each.node.cells?.[column] ?? '')), typed, nth)).find((at) => at >= 0)
    if (found !== undefined) go(stops.value[found]!.key, false)
  } else return
  event.preventDefault()
  event.stopPropagation()
}
function onFocusin(event: FocusEvent): void {
  const key = (event.target as Element).closest<HTMLElement>('[data-row]')?.dataset['row']
  if (stops.value.some((row) => row.key === key)) visited.value = key
}

/** What a row asks of the tree: with the same answers it is not drawn again. What changes in its node it sees itself. */
function asked(row: Row<Node>): unknown[] {
  const { key, kind, level, parent } = row
  const same = [kind, level, parent, stop.value === key, signed.value, props.columns, slotted.value, props.press, locale.value]
  if (row.kind !== 'node') return [...same, nameOf(parent)]
  const { lift } = drag
  return [...same, row.node, row.place, row.of, row.opens, row.open, marked.value === key, holder.value === key, lands.value === key, renaming.value === key, lift.value?.ids.includes(key) ? lift.value.by : undefined, props.move !== undefined, row.node.locked === undefined, reading.get(key) === 'wait']
}
void asked // Only the v-memo below reads it, where the type check does not look.

defineExpose({ rename, add, show, at, move: drag.move, focus: (id = stop.value) => focusRow(id) })
</script>

<template>
  <div class="ui-tree" :data-columns="columns.length > 0 || undefined" :data-ends="$slots.end !== undefined || undefined">
    <div v-if="loading && nodes.length === 0 && !error" class="ui-tree__wait"><Skeleton v-for="n in 6" :key="n" :width="`${[9, 13, 11, 8, 12, 10][n - 1]}rem`" /></div>
    <div v-else-if="error || (nodes.length === 0 && adding === undefined)" ref="none" class="ui-tree__none" :role="error ? 'alert' : undefined">
      <template v-if="error"><p>{{ error }}</p><Button v-if="onRetry" size="sm" :loading="loading" @click="onRetry()">{{ t('ui.retry') }}</Button></template>
      <slot v-else name="empty"><p>{{ t('ui.treeEmpty') }}</p></slot>
    </div>
    <div v-if="rows.length > 0" ref="root" class="ui-tree__rows" :role="columns.length > 0 ? 'treegrid' : 'tree'" :aria-label="label" :aria-busy="loading || undefined" :data-lifting="drag.lift.value?.by" :data-target="lands === null || undefined" :style="{ '--_columns': columns.length }" @keydown="onKeydown" @focusin="onFocusin">
      <div v-if="columns.length > 0" class="ui-tree__head" role="row">
        <span role="columnheader">{{ label }}</span>
        <span v-if="columns.length > 1" class="ui-tree__heads" role="none"><span v-for="column in columns.slice(0, -1)" :key="column.key" role="columnheader" :data-align="column.align">{{ column.label }}</span></span>
        <span role="columnheader" data-last :data-align="columns.at(-1)!.align">{{ columns.at(-1)!.label }}</span>
      </div>
      <template v-for="row in rows" :key="row.key" v-memo="asked(row)">
        <TreeRow v-if="row.kind === 'node'" v-bind="move && !row.node.locked && renaming !== row.key ? drag.item(row.key, { keys: true }) : {}" :row="row" :columns="columns" :current="marked === row.key" :holds="holder === row.key" :stop="stop === row.key" :target="lands === row.key" :naming="renaming === row.key" :many="many" :aria-busy="reading.get(row.key) === 'wait' || undefined"
          @click="press(row, $event)" @dblclick="row.opens && chooses(row) && toggle(row)" @toggle="toggle(row); focusRow(row.key)">
          <template v-if="$slots.lead" #lead="scope"><slot name="lead" v-bind="scope" /></template>
          <template #name><TreeName :value="row.node.label" :draft="draft" :label="t('ui.treeRename', { name: row.node.label })" :check="check && ((name: string) => check!(name, row.key, row.parent))" :save="(name: string) => send(() => props.rename!(row.key, name))" @over="over(row.key, $event)" /></template>
          <template v-if="$slots.end" #end="scope"><slot name="end" v-bind="scope" /></template>
          <template v-if="$slots.cell" #cell="scope"><slot name="cell" v-bind="scope" /></template>
        </TreeRow>
        <div v-else class="ui-tree__plain" :role="columns.length > 0 ? 'row' : row.kind === 'new' ? 'none' : 'treeitem'" :data-row="row.key" :data-kind="row.kind" :style="{ '--_level': row.level - 1 }" :aria-level="row.level" :aria-hidden="row.kind === 'wait' || undefined" :tabindex="row.kind === 'failed' ? (stop === row.key ? 0 : -1) : undefined">
          <span class="ui-tree-row__guides" aria-hidden="true"><i v-for="n in row.level - 1" :key="n" :style="{ '--_n': n - 1 }" /></span>
          <span class="ui-tree__line" :role="columns.length > 0 ? 'gridcell' : undefined">
            <Skeleton v-if="row.kind === 'wait'" width="9rem" />
            <template v-else-if="row.kind === 'failed'"><Icon name="circle-exclamation-point" size="sm" /><span>{{ t('ui.treeFailed', { name: nameOf(row.parent) }) }}</span><button type="button" class="ui-tree__retry" tabindex="-1" @click="read(row.parent!)">{{ t('ui.retry') }}</button></template>
            <template v-else-if="row.kind === 'new'"><span v-if="signed" class="ui-tree-row__lead"><Icon name="folder" /></span><TreeName value="" :draft="draft" :label="t('ui.treeNew')" :check="check && ((name: string) => check!(name, undefined, row.parent))" :save="(name: string) => send(() => make(name))" @over="over(undefined, $event)" /></template>
            <template v-else>{{ t('ui.treeEmpty') }}</template>
          </span>
        </div>
      </template>
    </div>
    <drag.Words v-if="move" />
    <p class="ui-visually-hidden" aria-live="polite">{{ said }}</p>
  </div>
</template>

<style scoped src="./line.css"></style>
<style scoped src="./Tree.css"></style>
