<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from './Badge/Badge.vue'
import Checkbox from './Checkbox/Checkbox.vue'
import Icon from './Icon/Icon.vue'
import Menu, { type MenuGroup, type MenuItem } from './Menu/Menu.vue'
import Toast from './Toast/Toast.vue'
import { inOrder, useDrag, withGap } from './drag'
import { hold } from './focus'
import { provideUndo } from './undo'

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
const nameOf = (ids: readonly string[]) => (ids.length === 1 ? stops.value.find((stop) => stop.id === ids[0])!.name : `${ids.length} stops`)
const placed = (ids: readonly string[], spot: number) => {
  const others = stops.value.filter((stop) => !ids.includes(stop.id))
  return [...others.slice(0, spot), ...stops.value.filter((stop) => ids.includes(stop.id)), ...others.slice(spot)]
}
/** When the van gets there: it starts at half past seven and drives a quarter of an hour from stop to stop. */
function timesOf(ordered: typeof stops.value): Map<string, string> {
  let minutes = 450
  return new Map(ordered.map((stop) => {
    const at = minutes
    minutes += stop.minutes + 15
    return [stop.id, `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`]
  }))
}
const order = useDrag({
  ...inOrder(() => stops.value.map((stop) => stop.id)),
  along: (id) => (chosen.value.includes(id) ? chosen.value : []),
  drop: ({ ids, spot }) => {
    const before = stops.value
    const after = placed(ids, spot)
    if (after.every((stop, at) => stop === before[at])) return false
    return change({ text: `Moved ${nameOf(ids)}`, do: () => void (stops.value = after), undo: () => void (stops.value = before) })
  },
  name: nameOf,
  where: (aimed, ids) => {
    // Somebody else may have taken a stop off the tour since it was aimed there.
    const spot = Math.min(aimed, stops.value.length - ids.length)
    const after = placed(ids, spot)
    return `${t('ui.dragPosition', { n: ids.length === 1 ? spot + 1 : `${spot + 1} to ${spot + ids.length}`, total: after.length })}, ${timesOf(after).get(after[spot]!.id)}`
  },
})
const lifted = computed(() => stops.value.filter((stop) => order.lift.value?.ids.includes(stop.id)))
/** Until it goes somewhere, and where letting go puts it back, everything stands as it did: only then is there a gap. */
const going = computed(() => (order.lift.value?.moved && order.lift.value.spot !== undefined ? order.lift.value : null))
const shown = computed(() => withGap(stops.value, going.value, going.value?.spot, lifted.value))
/** In the order that is shown: so one sees what a place means before letting go. */
const arrivals = computed(() => timesOf(going.value ? placed(going.value.ids, going.value.spot!) : stops.value))
/** The ways without a drag: a tap or a click on the grip opens them. */
const waysOf = (id: string): MenuItem[] => {
  const ids = chosen.value.includes(id) ? chosen.value : [id]
  const all = stops.value.map((stop) => stop.id)
  const others = all.filter((each) => !ids.includes(each))
  // A selection goes up from its first and down from its last, whichever of its grips was pressed.
  const [above, below] = [all.findIndex((each) => ids.includes(each)), [...all].reverse().findIndex((each) => ids.includes(each))]
  // What would change nothing is off; stops chosen here and there still come together at the start.
  const to = (spot: number) => ({ disabled: placed(ids, spot).every((stop, at) => stop === stops.value[at]), run: () => order.move(id, spot) })
  return [
    { label: t('ui.moveUp'), icon: 'arrow-up', ...to(Math.max(0, above - 1)) },
    { label: t('ui.moveDown'), icon: 'arrow-down', ...to(Math.min(others.length, others.length - below + 1)) },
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
const filed = useDrag<string>({
  from: (id) => (papers.value.some((paper) => paper.id === id) ? 'desk' : undefined),
  at: (x, y) => {
    const under = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder]')
    return open.value.find((folder) => folder.id === under?.dataset['folder'] && desk.value?.contains(under))?.id
  },
  // The folders are a list beside the desk: sideways goes to them and back, up and down along them.
  step: (key, { spot }) => {
    const at = open.value.findIndex((folder) => folder.id === spot)
    const to = { ArrowUp: at < 0 ? -1 : Math.max(0, at - 1), ArrowDown: Math.min(open.value.length - 1, at + 1) }[key as string]
    if (to !== undefined) return open.value.at(to)?.id
    return key === 'ArrowLeft' || key === 'ArrowRight' ? (at < 0 ? open.value[0]?.id : 'desk') : undefined
  },
  drop: ({ ids: [id], spot }) => {
    const before = papers.value
    // Closed or gone since it was aimed there: the paper stays.
    const folder = open.value.find((each) => each.id === spot)
    if (!folder) return false
    return change({
      text: `Moved ${before.find((paper) => paper.id === id)!.name} to ${folder.name}`,
      do: () => {
        papers.value = before.filter((paper) => paper.id !== id)
        folder.count += 1
      },
      undo: () => {
        papers.value = before
        folder.count -= 1
      },
    })
  },
  name: ([id]) => papers.value.find((paper) => paper.id === id)!.name,
  where: (spot) => folders.value.find((folder) => folder.id === spot)?.name ?? 'on the desk',
  target: (spot) => desk.value?.querySelector<HTMLElement>(`[data-folder="${spot}"]`),
  ghost: 'label',
})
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
      <TransitionGroup tag="ol" :name="order.lift.value?.by === 'keyboard' ? 'none' : 'ui-list'" class="rows" :data-moving="order.lift.value ? '' : undefined">
        <template v-for="entry in shown" :key="entry.kind === 'gap' ? 'gap' : entry.item.id">
          <li v-if="entry.kind === 'gap'" class="gap" aria-hidden="true">
            <span v-for="stop in lifted" :key="stop.id" class="row"><span class="time">{{ arrivals.get(stop.id) }}</span><span class="what">{{ stop.name }}<span class="muted">{{ stop.what }}</span></span></span>
          </li>
          <li v-else class="row" :data-chosen="chosen.includes(entry.item.id) || undefined" :data-hidden="entry.hidden || undefined" v-bind="order.item(entry.item.id)">
            <Checkbox :model-value="chosen" :value="entry.item.id" :label="entry.item.name" hide-label @update:model-value="chosen = $event as string[]" />
            <span class="time">{{ arrivals.get(entry.item.id) }}</span>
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
      <ul class="rows" aria-label="On the desk">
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
      <ul class="rows" aria-label="Folders">
        <li v-for="folder in folders" :key="folder.id" class="row folder" :data-folder="folder.id" :data-target="filed.lift.value?.spot === folder.id || undefined" :data-closed="folder.closed || undefined">
          <Icon :name="folder.closed ? 'lock' : 'folder'" /><span class="what">{{ folder.name }}</span><Badge size="sm">{{ folder.count }}</Badge>
        </li>
      </ul>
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
.gap .row { padding-inline: calc(var(--ui-space-6) + var(--ui-space-5)) calc(var(--ui-control-h-sm) + var(--ui-space-5)); }
.gap .time { color: var(--ui-ink); }
.time { min-width: 3rem; color: var(--ui-muted); }
.what { display: grid; flex: 1; grid-template-columns: minmax(0, 1fr); min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.grip { display: grid; flex: none; place-items: center; width: var(--ui-control-h-sm); height: var(--ui-control-h-sm); padding: 0; border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-muted); cursor: inherit; }
@media (hover: hover) { .grip:hover { background: var(--ui-surface-3); color: var(--ui-ink); } }
.grip:active { background: var(--ui-surface-3); color: var(--ui-ink); }
@media (pointer: coarse) {
  .grip { width: var(--ui-touch-min); height: var(--ui-touch-min); }
  .gap .row { padding-inline: calc(var(--ui-touch-min) + var(--ui-space-2)) calc(var(--ui-touch-min) + var(--ui-space-5)); }
}
.desk { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--ui-space-8); max-width: 56rem; }
.paper { cursor: grab; }
.folder { padding-inline: var(--ui-space-3); border-radius: var(--ui-radius-control); }
.folder[data-target] { outline: 2px solid var(--ui-focus); outline-offset: -2px; background: var(--ui-selected); color: var(--ui-on-selected); }
.folder[data-closed] { color: var(--ui-muted); }
/* While a paper is in the hand only the folders that take it stand out. */
.desk[data-filing] .folder[data-closed] { opacity: var(--ui-disabled-opacity); }
.word { display: none; }
/* The folders stand below there, and on a long list out of reach of a finger: the way by a menu says its name. */
@media (max-width: 48rem) {
  .desk { grid-template-columns: minmax(0, 1fr); }
  .paper .grip { display: flex; align-items: center; justify-content: end; gap: var(--ui-space-1); width: auto; padding-inline: var(--ui-space-2) 0; color: var(--ui-ink); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
  .word { display: inline; }
}
</style>
