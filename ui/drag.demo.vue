<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from './Badge/Badge.vue'
import Checkbox from './Checkbox/Checkbox.vue'
import Icon from './Icon/Icon.vue'
import { inOrder, useDrag, withGap } from './drag'

const { t } = useI18n()

// A list that is put in order.
const stops = ref([
  { id: 's1', name: 'Kelder Street 14', what: '2 windows, 1 door', minutes: 45 },
  { id: 's2', name: 'Harbour Museum, gate B', what: '6 showcases', minutes: 85 },
  { id: 's3', name: 'Nordkai 3, second floor', what: 'Glass partition, 74 kg', minutes: 80 },
  { id: 's4', name: 'Aldermann & Söhne', what: 'Mirror, cut to size', minutes: 30 },
  { id: 's5', name: 'School at the weir', what: '4 panes, wired glass', minutes: 60 },
  { id: 's6', name: 'Bakery Lindqvist', what: 'Counter front', minutes: 40 },
])
/** When the van gets there: it starts at half past seven, and every stop takes its time. */
const arrivals = computed(() => {
  let minutes = 450
  return new Map(stops.value.map((stop) => {
    const at = minutes
    minutes += stop.minutes + 15
    return [stop.id, `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`]
  }))
})
const chosen = ref<string[]>([])
const nameOf = (ids: readonly string[]) => (ids.length === 1 ? stops.value.find((stop) => stop.id === ids[0])!.name : `${ids.length} stops`)
const order = useDrag({
  ...inOrder(() => stops.value.map((stop) => stop.id)),
  along: (id) => (chosen.value.includes(id) ? chosen.value : []),
  drop: ({ ids, spot }) => {
    const moving = stops.value.filter((stop) => ids.includes(stop.id))
    const others = stops.value.filter((stop) => !ids.includes(stop.id))
    stops.value = [...others.slice(0, spot), ...moving, ...others.slice(spot)]
  },
  name: nameOf,
  where: (spot, ids) => t('ui.dragPosition', { n: spot + 1, total: stops.value.length - ids.length + 1 }),
})
const shown = computed(() => {
  const lift = order.lift.value
  return withGap(stops.value, lift, lift?.spot, stops.value.filter((stop) => lift?.ids.includes(stop.id)))
})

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
const open = computed(() => folders.value.filter((folder) => !folder.closed))
const filed = useDrag<string>({
  from: (id) => (papers.value.some((paper) => paper.id === id) ? 'desk' : undefined),
  at: (x, y) => open.value.find((folder) => folder.id === document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder]')?.dataset['folder'])?.id,
  step: (key, { spot }) => {
    const by = { ArrowUp: -1, ArrowDown: 1 }[key as string]
    const at = open.value.findIndex((folder) => folder.id === spot)
    return by === undefined ? undefined : open.value[Math.min(open.value.length - 1, Math.max(0, at + by))]!.id
  },
  drop: ({ ids, spot }) => {
    papers.value = papers.value.filter((paper) => !ids.includes(paper.id))
    folders.value.find((folder) => folder.id === spot)!.count += ids.length
  },
  name: ([id]) => papers.value.find((paper) => paper.id === id)!.name,
  where: (spot) => folders.value.find((folder) => folder.id === spot)?.name ?? 'on the desk',
  ghost: 'label',
})
</script>

<template>
  <section>
    <h2>The stops of van 2, in the order of the day</h2>
    <div class="tour">
      <TransitionGroup tag="ol" name="ui-list" class="rows" :data-moving="order.lift.value ? '' : undefined">
        <template v-for="entry in shown" :key="entry.kind === 'gap' ? 'gap' : entry.item.id">
          <li v-if="entry.kind === 'gap'" class="gap" :style="{ height: `${order.lift.value?.size.height}px` }" aria-hidden="true" />
          <li v-else class="row" v-bind="order.item(entry.item.id)">
            <Checkbox :model-value="chosen" :value="entry.item.id" :label="entry.item.name" hide-label @update:model-value="chosen = $event as string[]" />
            <span class="time">{{ arrivals.get(entry.item.id) }}</span>
            <span class="what">{{ entry.item.name }}<span class="muted">{{ entry.item.what }}</span></span>
            <button type="button" class="grip" v-bind="order.grip(entry.item.id)"><Icon name="grip-vertical" /></button>
          </li>
        </template>
      </TransitionGroup>
      <order.Words />
    </div>
  </section>
  <section>
    <h2>Papers on the desk, and the folders they go into</h2>
    <div class="desk">
      <ul class="rows">
        <li v-for="paper in papers" :key="paper.id" class="row paper" v-bind="filed.item(paper.id)">
          <Icon name="file-text" />
          <span class="what">{{ paper.name }}<span class="muted">{{ paper.from }}</span></span>
          <button type="button" class="grip" v-bind="filed.grip(paper.id)"><Icon name="grip-vertical" /></button>
        </li>
        <li v-if="papers.length === 0" class="muted">Nothing left on the desk.</li>
      </ul>
      <ul class="rows">
        <li v-for="folder in folders" :key="folder.id" class="row folder" :data-folder="folder.id" :data-target="filed.lift.value?.spot === folder.id || undefined" :data-closed="folder.closed || undefined">
          <Icon name="folder" /><span class="what">{{ folder.name }}</span><Badge size="sm">{{ folder.count }}</Badge>
        </li>
      </ul>
      <filed.Words />
    </div>
  </section>
</template>

<style scoped>
.tour { max-width: 40rem; }
.rows { position: relative; margin: 0; padding: 0; list-style: none; }
.tour .rows { border-block: var(--ui-border-width) solid var(--ui-divider); }
.row { display: flex; align-items: center; gap: var(--ui-space-3); width: 100%; min-height: 3.5rem; padding-block: var(--ui-space-1); user-select: none; }
.tour .row { cursor: grab; }
.tour [data-moving] .row { cursor: grabbing; }
.row[data-lifted="pointer"] { display: none; }
.desk .row[data-lifted="pointer"] { display: flex; opacity: var(--ui-disabled-opacity); }
.row[data-lifted="keyboard"] { border-radius: var(--ui-radius-sm); background: var(--ui-selected); color: var(--ui-on-selected); }
.row[data-lifted="keyboard"] .muted { color: inherit; }
.gap { border-radius: var(--ui-radius-sm); background: var(--ui-surface-2); }
.time { min-width: 3rem; color: var(--ui-muted); }
.what { display: grid; flex: 1; min-width: 0; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.grip { display: grid; place-items: center; width: var(--ui-control-h-sm); height: var(--ui-control-h-sm); padding: 0; border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-muted); cursor: inherit; }
@media (hover: hover) { .grip:hover { background: var(--ui-surface-2); color: var(--ui-ink); } }
@media (pointer: coarse) { .grip { width: var(--ui-touch-min); height: var(--ui-touch-min); } }
.desk { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--ui-space-8); max-width: 56rem; }
.paper { cursor: grab; }
.folder { padding-inline: var(--ui-space-3); border-radius: var(--ui-radius-control); }
.folder[data-target] { background: var(--ui-selected); color: var(--ui-on-selected); }
.folder[data-closed] { color: var(--ui-muted); }
@media (max-width: 48rem) { .desk { grid-template-columns: minmax(0, 1fr); } }
</style>
