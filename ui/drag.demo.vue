<script setup lang="ts">
import { computed, h, nextTick, ref, useTemplateRef, watch, type FunctionalComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from './Badge/Badge.vue'
import Checkbox from './Checkbox/Checkbox.vue'
import Icon from './Icon/Icon.vue'
import Menu, { type MenuGroup, type MenuItem } from './Menu/Menu.vue'
import Toast from './Toast/Toast.vue'
import { toast } from './Toast/toast'
import { inOrder, useDrag, withGap } from './drag'
import { hold } from './focus'
import { provideUndo } from './undo'

/** When the van gets there, and by how much that is another time than before. */
const Arrival: FunctionalComponent<{ at: string; by?: string | undefined }> = ({ at, by }) => h('span', { class: 'time', 'data-new': by === undefined ? undefined : '' }, by === undefined ? at : [at, h('span', { class: 'by' }, by)])
Arrival.props = ['at', 'by']

const { t } = useI18n()
const { change } = provideUndo()

// A list that is put in order.
const stops = ref([
  { id: 's1', name: 'Kelder Street 14', what: '2 windows, 1 door', minutes: 45 },
  { id: 's2', name: 'Harbour Museum, gate B', what: '6 showcases', minutes: 85 },
  { id: 's3', name: 'Nordkai 3, second floor', what: 'Glass partition, 74 kg', minutes: 80 },
  { id: 's4', name: 'Aldermann & Söhne', what: 'Mirror, cut to size', minutes: 30 },
  { id: 's5', name: 'School at the weir', what: '4 panes, wired glass', minutes: 60 },
  { id: 's6', name: 'Bakery Lindqvist', what: 'Counter front', minutes: 40 },
])
const chosen = ref<string[]>([])
const nameOf = ([first, ...others]: readonly string[]) => `${stops.value.find((stop) => stop.id === first)!.name}${others.length > 0 ? ` and ${others.length} more` : ''}`
const placed = (ids: readonly string[], spot: number) => {
  const others = stops.value.filter((stop) => !ids.includes(stop.id))
  return [...others.slice(0, spot), ...stops.value.filter((stop) => ids.includes(stop.id)), ...others.slice(spot)]
}
/** When the van gets there: it starts at half past seven and drives a quarter of an hour from stop to stop. */
function arrivalsOf(ordered: typeof stops.value): Map<string, number> {
  let minutes = 450
  return new Map(ordered.map((stop) => {
    const at = minutes
    minutes += stop.minutes + 15
    return [stop.id, at]
  }))
}
const clock = (at: number): string => `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`
const order = useDrag({
  ...inOrder(() => stops.value.map((stop) => stop.id)),
  along: (id) => (chosen.value.includes(id) ? chosen.value : []),
  drop: ({ ids, spot }) => {
    const before = stops.value
    const after = placed(ids, spot)
    if (after.every((stop, at) => stop === before[at])) return false
    return change({ text: `Moved ${nameOf(ids)} to ${whereOf(spot, ids)}`, do: () => void (stops.value = after), undo: () => void (stops.value = before) })
  },
  name: nameOf,
  where: (spot, ids) => whereOf(spot, ids),
})
/** "position 4 to 5 of 6, 12:00", when the van gets to the one that was pressed; before they are moved, chosen ones still stand apart: "position 1, 3 of 6, 07:30". */
function whereOf(aimed: number, ids: readonly string[]): string {
  // Somebody else may have taken a stop off the tour since it was aimed there.
  const spot = Math.min(aimed, stops.value.length - ids.length)
  const after = order.lift.value?.moved === false ? stops.value : placed(ids, spot)
  const at = after.flatMap((stop, index) => (ids.includes(stop.id) ? [index + 1] : []))
  const together = at.at(-1)! - at[0]! === at.length - 1
  return `${t('ui.dragPosition', { n: at.length > 1 && together ? `${at[0]} to ${at.at(-1)}` : at.join(', '), total: after.length })}, ${clock(arrivalsOf(after).get(ids[0]!)!)}`
}
const lifted = computed(() => stops.value.filter((stop) => order.lift.value?.ids.includes(stop.id)))
/** Until it goes somewhere, and where letting go puts it back, everything stands as it did: only then is there a gap. */
const going = computed(() => (order.lift.value?.moved && order.lift.value.spot !== undefined ? order.lift.value : null))
const shown = computed(() => withGap(stops.value, going.value, going.value?.spot, lifted.value))
/** In the order that is shown: so one sees what a place means before letting go. */
const arrivals = computed(() => arrivalsOf(going.value ? placed(going.value.ids, going.value.spot!) : stops.value))
const planned = computed(() => arrivalsOf(stops.value))
/** "+45 min": who waits longer for it, and who gets the van sooner. */
const laterBy = (id: string): string | undefined => {
  const by = arrivals.value.get(id)! - planned.value.get(id)!
  return by === 0 ? undefined : `${by > 0 ? '+' : '−'}${Math.abs(by)} min`
}
/** The ways without a drag: a tap or a click on the grip opens them. */
const waysOf = (id: string): MenuItem[] => {
  const ids = chosen.value.includes(id) ? chosen.value : [id]
  const all = stops.value.map((stop) => stop.id)
  const others = all.filter((each) => !ids.includes(each))
  // From the one that was pressed, as with the arrows: a selection comes together there.
  const at = all.slice(0, all.indexOf(id)).filter((each) => !ids.includes(each)).length
  // What would change nothing is off; stops chosen here and there still come together where they go.
  const to = (spot: number) => ({ disabled: placed(ids, spot).every((stop, at) => stop === stops.value[at]), run: () => order.move(id, spot) })
  return [
    { label: t('ui.moveUp'), icon: 'arrow-up', ...to(Math.max(0, at - 1)) },
    { label: t('ui.moveDown'), icon: 'arrow-down', ...to(Math.min(others.length, at + 1)) },
    { label: t('ui.moveFirst'), ...to(0) },
    { label: t('ui.moveLast'), ...to(others.length) },
  ]
}

// Things that are put into something else.
const folders = ref([
  { id: 'site', name: 'Construction site, Nordhafen', count: 41 },
  { id: 'insurance', name: 'Insurance', count: 12 },
  { id: '2025', name: '2025, closed', count: 318, closed: true },
])
const papers = ref([
  { id: 'p1', name: 'Delivery note 88417.pdf', from: 'Tomasz Wrona, today' },
  { id: 'p2', name: 'Policy, machine breakdown.pdf', from: 'Leyla Sandkamp, yesterday' },
  { id: 'p3', name: 'Photos of the east wall', from: 'Ines Halvorsen, yesterday' },
])
const desk = useTemplateRef<HTMLElement>('desk')
const open = computed(() => folders.value.filter((folder) => !folder.closed))
/** Held over it something finds no way in: it says so. */
const shut = ref<string>()
const filed = useDrag<string>({
  from: (id) => (papers.value.some((paper) => paper.id === id) ? 'desk' : undefined),
  at: (x, y) => {
    const under = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder]')
    const folder = folders.value.find((each) => each.id === under?.dataset['folder'] && desk.value?.contains(under))
    shut.value = folder?.closed ? folder.id : undefined
    return folder?.closed ? undefined : folder?.id
  },
  // The folders are a list beside the desk, on a phone below it: sideways goes to them and back, so do up and down, and along them.
  step: (key, { spot }) => {
    const at = open.value.findIndex((folder) => folder.id === spot)
    const to = { ArrowUp: at - 1, ArrowDown: Math.min(open.value.length - 1, at + 1) }[key as string]
    if (to !== undefined) return open.value[to]?.id ?? 'desk'
    const towards = getComputedStyle(desk.value!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    if (key === towards) return spot === 'desk' ? open.value[0]?.id : spot
    return key === 'ArrowLeft' || key === 'ArrowRight' ? 'desk' : undefined
  },
  drop: ({ ids: [id], spot }) => {
    const at = papers.value.findIndex((paper) => paper.id === id)
    const paper = papers.value[at]!
    const { name } = paper
    const folder = open.value.find((each) => each.id === spot)
    // Closed since it was aimed there: the paper stays, and it is said why.
    if (!folder) {
      toast({ variant: 'danger', message: `${folders.value.find((each) => each.id === spot)?.name ?? 'The folder'} is closed now. ${name} is still on the desk.` })
      return false
    }
    return change({
      text: `Moved ${name} to ${folder.name}`,
      do: () => {
        papers.value = papers.value.filter((other) => other.id !== id)
        folder.count += 1
      },
      // To its place on the desk, beside what has come there meanwhile.
      undo: () => {
        papers.value = [...papers.value.slice(0, at), paper, ...papers.value.slice(at)]
        folder.count -= 1
      },
    })
  },
  name: ([id]) => papers.value.find((paper) => paper.id === id)!.name,
  where: (spot) => folders.value.find((folder) => folder.id === spot)?.name ?? 'on the desk',
  target: (spot) => desk.value?.querySelector<HTMLElement>(`[data-folder="${spot}"]`),
  ghost: 'label',
})
watch(filed.lift, (lift) => { if (!lift) shut.value = undefined })
// With the last paper its handle is gone, too: the sentence in its place takes the focus.
const filedAll = useTemplateRef<HTMLElement>('filedAll')
watch(() => papers.value.length, async (left) => {
  await nextTick()
  if (left === 0 && filedAll.value && document.activeElement === document.body) hold(filedAll.value)
})
const foldersFor = (id: string): MenuGroup[] => [
  { heading: t('ui.moveTo'), items: open.value.map((folder) => ({ label: folder.name, icon: 'folder', run: () => filed.move(id, folder.id) })) },
]
</script>

<template>
  <section>
    <h2>Stops of van 2</h2>
    <div class="tour">
      <!-- By key the next press comes before a row has arrived: then they stand at once. -->
      <TransitionGroup tag="ol" :name="order.lift.value?.by === 'keyboard' ? 'none' : 'ui-list'" class="rows" :data-moving="order.lift.value ? '' : undefined" @before-leave="(row) => row.setAttribute('inert', '')">
        <template v-for="entry in shown" :key="entry.kind === 'gap' ? 'gap' : entry.item.id">
          <li v-if="entry.kind === 'gap'" class="gap" aria-hidden="true">
            <span v-for="stop in lifted" :key="stop.id" class="row"><Arrival :at="clock(arrivals.get(stop.id)!)" :by="laterBy(stop.id)" /><span class="what">{{ stop.name }}<span class="muted">{{ stop.what }}</span></span></span>
          </li>
          <li v-else class="row" :data-chosen="chosen.includes(entry.item.id) || undefined" :data-hidden="entry.hidden || undefined" v-bind="order.item(entry.item.id)">
            <Checkbox :model-value="chosen" :value="entry.item.id" :label="entry.item.name" hide-label @update:model-value="chosen = $event as string[]" />
            <Arrival :at="clock(arrivals.get(entry.item.id)!)" :by="laterBy(entry.item.id)" />
            <span class="what">{{ entry.item.name }}<span class="muted">{{ entry.item.what }}</span></span>
            <Menu :items="waysOf(entry.item.id)" :label="t('ui.moveCard', { card: nameOf(chosen.includes(entry.item.id) ? chosen : [entry.item.id]) })">
              <template #trigger="{ toggle, expanded }">
                <button type="button" class="grip" v-bind="{ ...order.grip(entry.item.id, { press: toggle }), ...expanded }"><Icon name="grip-vertical" /></button>
              </template>
            </Menu>
          </li>
        </template>
      </TransitionGroup>
      <order.Words />
    </div>
  </section>
  <section>
    <h2>File papers</h2>
    <div ref="desk" class="desk" :data-filing="filed.lift.value ? '' : undefined">
      <div>
        <h3 id="drag-desk">On the desk</h3>
        <ul class="rows" aria-labelledby="drag-desk">
          <li v-for="paper in papers" :key="paper.id" class="row paper" v-bind="filed.item(paper.id)">
            <Icon name="file-text" />
            <span class="what">{{ paper.name }}<span class="muted">{{ paper.from }}</span></span>
            <Menu :items="foldersFor(paper.id)" :label="t('ui.moveCard', { card: paper.name })">
              <template #trigger="{ toggle, expanded }">
                <button type="button" class="grip" v-bind="{ ...filed.grip(paper.id, { press: toggle }), ...expanded }"><span class="word">Move</span><Icon name="grip-vertical" /></button>
              </template>
            </Menu>
          </li>
          <li v-if="papers.length === 0" ref="filedAll" class="muted">All papers are in their folders.</li>
        </ul>
      </div>
      <div class="folders">
        <h3 id="drag-folders">Folders</h3>
        <ul class="rows" aria-labelledby="drag-folders">
          <li v-for="folder in folders" :key="folder.id" class="row folder" :data-folder="folder.id" :data-target="(filed.lift.value?.spot === folder.id && !folder.closed) || undefined" :data-closed="folder.closed || undefined" :data-shut="shut === folder.id || undefined">
            <Icon :name="folder.closed ? 'lock' : 'folder'" /><span class="what">{{ folder.name }}</span><Badge size="sm">{{ folder.count }}</Badge>
          </li>
        </ul>
      </div>
      <filed.Words />
    </div>
  </section>
  <Toast />
</template>

<style scoped>
.tour { max-width: 40rem; }
.rows { position: relative; margin: 0; padding: 0; list-style: none; }
.tour .rows { border-block: var(--ui-border-width) solid var(--ui-divider); }
.row { display: flex; align-items: center; gap: var(--ui-space-3); width: 100%; min-height: 3.5rem; padding-block: var(--ui-space-1); user-select: none; }
.tour .row { cursor: grab; }
.tour [data-moving] .row { cursor: grabbing; }
.tour .row { padding-inline: var(--ui-space-2); }
.row[data-chosen] { background: var(--ui-selected); color: var(--ui-on-selected); }
.row[data-chosen] :is(.muted, .time, .grip) { color: inherit; }
@media (hover: hover) { .tour .row:not([data-chosen]):hover { background: var(--ui-surface-2); } }
/* Where letting go leaves it, what is in the hand is faded; where it would go somewhere the gap stands for it. */
.row[data-lifted="pointer"] { opacity: var(--ui-disabled-opacity); }
.row[data-hidden] { display: none; }
.row[data-lifted="keyboard"] { border-radius: var(--ui-radius-sm); outline: 2px solid var(--ui-focus); outline-offset: -2px; background: var(--ui-selected); color: var(--ui-on-selected); }
.row[data-lifted="keyboard"] :is(.muted, .time) { color: inherit; }
/* All that is in the hand, with the times it would have here: beside the box of the rows. */
.gap { border-radius: var(--ui-radius-sm); background: var(--ui-surface-2); }
/* As much room for the text as in the row itself, or it would wrap in another way: the box before it, the grip behind it. */
.gap .row { padding-inline: calc(var(--ui-space-6) + var(--ui-space-5)) calc(var(--ui-control-h-sm) + var(--ui-space-5)); }
/* The copy in the hand says it: here it only takes its room. */
.gap .muted { visibility: hidden; }
/* An arrival that is another one than before. */
.time[data-new] { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.time { flex: none; width: 4.25rem; color: var(--ui-muted); }
/* Under the time, so that no name moves aside for it. */
.time :deep(.by) { display: block; font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); white-space: nowrap; }
.what { display: grid; flex: 1; grid-template-columns: minmax(0, 1fr); min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.grip { display: grid; flex: none; place-items: center; width: var(--ui-control-h-sm); height: var(--ui-control-h-sm); padding: 0; border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-muted); cursor: inherit; }
@media (hover: hover) { .grip:hover { background: var(--ui-surface-3); color: var(--ui-ink); } }
.grip:active { background: var(--ui-surface-3); color: var(--ui-ink); }
@media (pointer: coarse) {
  .grip { width: var(--ui-touch-min); height: var(--ui-touch-min); }
  .gap .row { padding-inline: calc(var(--ui-touch-min) + var(--ui-space-2)) calc(var(--ui-touch-min) + var(--ui-space-5)); }
}
.desk { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--ui-space-6) var(--ui-space-8); max-width: 56rem; }
.desk h3 { margin: 0 0 var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
.folders h3 { padding-inline: var(--ui-space-3); }
.paper { cursor: grab; }
.folder { padding-inline: var(--ui-space-3); border-radius: var(--ui-radius-control); }
.folder[data-target] { outline: 2px solid var(--ui-focus); outline-offset: -2px; background: var(--ui-selected); color: var(--ui-on-selected); }
.folder[data-closed] { color: var(--ui-muted); }
.folder[data-shut] { outline: 1px dashed var(--ui-danger); outline-offset: -2px; color: var(--ui-danger); cursor: not-allowed; }
/* While a paper is in the hand only the folders that take it stand out, and the one that says no to it. */
.desk[data-filing] .folder[data-closed]:not([data-shut]) { opacity: var(--ui-disabled-opacity); }
/* A press opens the menu with the folders, so it says its name; on a phone they are out of reach of a finger. */
.paper .grip { display: flex; align-items: center; justify-content: end; gap: var(--ui-space-1); width: auto; padding-inline: var(--ui-space-2); color: var(--ui-ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
@media (max-width: 48rem) {
  .desk { grid-template-columns: minmax(0, 1fr); }
  /* The frame of a folder stands out, its sign under those of the papers. */
  .folders { margin-inline: calc(-1 * var(--ui-space-3)); }
}
</style>
