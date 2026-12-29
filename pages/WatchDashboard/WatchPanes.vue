<script setup lang="ts">
// What needs attention in two panes beside each other: what stands still or waits for us, and what is late. Rows of two lines,
// so that every reason is there to be read. Each pane scrolls for itself and none goes away: its last row leaves a word.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { Need, NeedGroup } from '@/api/api'
import type { Need, NeedGroup } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import ItemList, { type ItemGroup } from '../../ui/ItemList/ItemList.vue'
import { formatCurrency, formatDateTime } from '../../ui/format'
import { useNow } from '../../ui/now'
import NeedOwner from './NeedOwner.vue'
import NeedStep from './NeedStep.vue'
import { waited } from './needs'

const props = defineProps<{
  rows: readonly (Need & { note: string })[]
  /** How many there are of each, also of those that are not here. */
  counts: Readonly<Record<NeedGroup, number>>
  /** How many more of a group come with the next press, for the number of rows that are here. */
  further: (group: NeedGroup, here: number) => number
  /** Whose are shown: with another value they are other rows. */
  whose: string
  me: string | undefined
  running: ReadonlySet<string>
  loading?: boolean | undefined
  error?: string | undefined
}>()
const emit = defineEmits<{ take: [need: Need, name: string]; more: [group: NeedGroup]; retry: [] }>()
const { t, locale } = useI18n()
const now = useNow()

interface Item { need: Need; id: string; title: string; text: string; to: string | undefined; still: boolean }
const itemOf = (need: Need & { note: string }): Item => ({ need, id: need.id, title: need.name, text: need.note, to: need.route ?? undefined, still: need.route === null })
const groupOf = (key: NeedGroup): ItemGroup<Item> => ({
  id: key, label: t(`home.watch.${key}`), count: props.counts[key], items: props.rows.filter(({ group }) => group === key).map(itemOf),
  // That something stopped is the exception: when nothing has, nothing says so.
  empty: key === 'stopped' ? undefined : t(`home.watch.none.${key}`),
})
interface Pane { key: string; label: string; groups: ItemGroup<Item>[] }
/** The longest name of a step in these groups. Each group is a list of its own; with this much room for the step in all of them, the
    waits and the owners end on one edge. */
const longest = (groups: ItemGroup<Item>[]): string => JSON.stringify(groups.flatMap(({ items }) => items.map(({ need }) => t(`home.watch.${need.act}`))).reduce((a, b) => (b.length > a.length ? b : a), ''))
const panes = computed<Pane[]>(() => {
  const clear = Object.values(props.counts).every((count) => count === 0)
  // A failure without rows, or that there is nothing at all, is said once, over the whole width.
  if ((props.error && props.rows.length === 0) || (clear && !props.loading)) return [{ key: 'one', label: t('home.watch.title'), groups: [] }]
  // In the order of the list, also where the panes stand one under the other.
  return ([['stopped', 'waiting'], ['late']] as const).map((keys) => ({ key: keys[0], label: keys.map((key) => t(`home.watch.${key}`)).join(', '), groups: clear ? [] : keys.map(groupOf) }))
})
</script>

<template>
  <div class="panes" :style="{ '--_steps': longest(panes.flatMap(({ groups }) => groups)) }">
    <Card v-for="(pane, at) in panes" :key="pane.key" flush class="pane" :style="{ '--_step': longest(pane.groups) }">
      <ItemList :label="pane.label" :groups="pane.groups" :of="whose" :level="2" :follow="false" :loading="loading" :loading-rows="8" :error="at === 0 ? error : undefined" @retry="emit('retry')">
        <template #title="{ item: { need, title } }">{{ title }}{{ ' ' }}<span v-if="need.number" class="number">{{ need.number }}</span></template>
        <template #end="{ item: { need } }">
          <!-- The space is read out: without it the two are one number. -->
          <template v-if="need.amount !== null"><span class="amount">{{ formatCurrency(need.amount, locale, 'EUR') }}</span>{{ ' ' }}</template>
          <time class="since" :datetime="need.since" :title="formatDateTime(need.since, locale)" :data-late="need.group === 'late' || undefined">{{ waited(need.since, locale, now) }}</time>
        </template>
        <template #note="{ item: { need } }">
          <NeedOwner :owner="need.owner" :me="me" />
          <!-- On a phone the wait stands here, and the name has its room. -->
          <span class="wait">{{ t('home.watch.column.age') }}{{ ' ' }}<time :datetime="need.since" :data-late="need.group === 'late' || undefined">{{ waited(need.since, locale, now) }}</time></span>
        </template>
        <template #action="{ item: { need } }"><NeedStep :need="need" :busy="running.has(need.id)" @take="emit('take', need, need.name)" /></template>
        <template #groupEnd="{ group }"><Button v-if="further(group.id as NeedGroup, group.items.length) > 0" size="sm" variant="ghost" :loading="loading" @click="emit('more', group.id as NeedGroup)">{{ t('home.watch.more', { n: further(group.id as NeedGroup, group.items.length) }) }}</Button></template>
        <template #empty><slot name="empty" /></template>
      </ItemList>
    </Card>
  </div>
</template>

<style scoped>
.panes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); align-items: stretch; gap: var(--ui-grid-gap); }
/* The words of a row stand where the title of a card stands, and a head that stays has the ground of the card, or of the page where a
   card has none. */
.pane { min-width: 0; }
.amount, .number { color: var(--ui-muted); }
/* Which order it is, for whoever has the transfer before them. */
.number { display: inline-block; font-family: var(--ui-font-figures); font-weight: var(--ui-weight-normal); white-space: nowrap; }
/* The rows that will come have a head over them. */
.pane :deep(.ui-item-list__wait) { padding-block-start: 2.5rem; }
/* The longest step, unseen, under each: of its pane, and of both where there is room and they may stand one below the other. */
@container ui-item-list (min-width: 16.01rem) {
  .pane :deep(.ui-item__action) {
    display: grid;
    justify-items: end;
    & > *, &::before { grid-area: 1 / 1; }
    &::before { content: var(--_step); height: 0; overflow: hidden; visibility: hidden; padding-inline-start: calc(var(--ui-space-3) + 2 * var(--ui-border-width)); font: var(--ui-weight-control) var(--ui-text-control-sm) var(--ui-font-control); white-space: nowrap; }
  }
}
@container ui-item-list (min-width: 40rem) { .pane :deep(.ui-item__action)::before { content: var(--_steps); } }
/* The amounts stand under each other, however long the wait beside them is. */
.since { display: inline-block; min-width: 4.75rem; text-align: end; }
.wait { display: none; margin-inline-start: auto; }
/* As in the lines of the list: name and amount, the reason, and under it who has it and for how long. */
@container ui-item-list (max-width: 26rem) {
  .since { display: none; }
  .wait { display: inline; }
  .amount { color: var(--ui-ink); }
  .pane :deep(.ui-item__text), .pane :deep(.ui-item__note) { flex-basis: 100%; }
  .pane :deep(.ui-item__note) { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); }
  .pane :deep(.ui-item__note > .ui-badge[data-hang]) { margin-inline-start: 0; }
}
.amount, time { font-family: var(--ui-font-figures); font-size: var(--ui-table-figure-size); }
[data-late] { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
/* Why it stands here is what the page is read for: it is whole, on two lines if it has to be. */
.pane :deep(.ui-item__text) { white-space: normal; text-wrap: pretty; }
/* The owner goes under it before the amount and one word have no room: that word broke in the middle. */
@container ui-item-list (min-width: 26.01rem) { .pane :deep(.ui-item__text) { flex-basis: 7rem; } }
/* And so is what it is about: who asks for what is a sentence, and on a phone its last word was the one that is missing. */
.pane :deep(.ui-item__title) { -webkit-line-clamp: none; }

/* On a screen with the room for both, each scrolls for itself: the heads with their numbers stay in sight. */
@media screen and (min-width: 68rem) and (min-height: 36rem) {
  .panes { flex: 1; min-height: 0; grid-auto-rows: minmax(0, 1fr); }
  .pane { min-height: 0; }
  .pane :deep(.ui-card__body) { --ui-sticky-top: 0px; --ui-sticky-bottom: 0px; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
  /* Where a card is no box, the ground of the Button at the end of a row reaches past the words. It has its room in the pane, or the
     pane could be pushed sideways under the fingers. */
  .pane { --_past: calc(var(--ui-space-3) * (1 - var(--ui-card-box))); }
  .pane :deep(.ui-card__body) { margin-inline-end: calc(-1 * var(--_past)); }
  .pane :deep(.ui-card__body > *) { margin-inline-end: var(--_past); }
}
@media print { .panes { display: block; } .pane :deep(.ui-item__action) { display: none; } }
</style>
