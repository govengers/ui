<script setup lang="ts">
// The work of the day as pictures of the places it goes to, for a product whose people know them by sight. The
// sentence stands on the page itself, under it the three that have waited longest, the first with the
// primary Button. What was shipped leaves, the others close up, and the next one comes in.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { initialsOf, toneOf } from '../../ui/Avatar/initials'
import Button from '../../ui/Button/Button.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { rememberFocus } from '../../ui/focus'
import { formatNumber } from '../../ui/format'
import { useRows } from '../../ui/rows'
import PlaceContents from './PlaceContents.vue'
import { useSteady } from '../../ui/steady'
import Says from './Says.vue'
import { useToShip, type ToShipProps } from './shipments'

const props = defineProps<ToShipProps>()
const { t, locale } = useI18n()
const { to, total, items, sentence, shipping, ship } = useToShip(props)

/** As many as stand side by side. */
const shown = computed(() => items.value.slice(0, 3))
/** Pictures that did not come: the initials stand there then. */
const broken = ref<string[]>([])

const list = useTemplateRef<HTMLElement>('list')
const ids = (): string[] => shown.value.map(({ id }) => id)
useRows(list, { ids, of: () => 'paid' })
// The next Ship comes to where the last one was, also when somebody else has shipped: a press is for the card one saw.
const steady = useSteady(() => ids().join() || undefined)
// The Button that was pressed goes with its card: the one of the next card takes the focus.
watch(() => ids().join(), () => { if (list.value?.contains(document.activeElement)) void nextTick(rememberFocus()) })
</script>

<template>
  <section class="places" :aria-label="t('home.mosaic.toShip.list')">
    <div class="places__says"><Says leads :sentence="sentence" :loading="orders.loading.value" /></div>
    <p v-if="orders.error.value && items.length === 0" class="places__unread">{{ t('ui.emptyFailed') }}</p>
    <Skeleton v-else :loading="orders.loading.value">
      <template #shape>
        <div class="places__row"><div v-for="n in 3" :key="n" class="place" data-blank><Skeleton shape="rect" class="place__picture" height="auto" /><div class="place__words"><Skeleton :lines="2" /></div></div></div>
      </template>
      <ul ref="list" class="places__row" :data-one="shown.length === 1 || undefined" v-bind="steady">
        <li v-for="(item, index) in shown" :key="item.id" class="place" :data-row="item.id">
          <div class="place__picture" :data-tone="toneOf(item.title)">
            <img v-if="item.picture && !broken.includes(item.picture)" :src="item.picture" alt="" decoding="async" @error="broken.push(item.picture)">
            <span v-else class="ui-display" aria-hidden="true">{{ initialsOf(item.title) }}</span>
          </div>
          <div class="place__words">
            <h2 class="place__name"><RouterLink :to="item.to" class="place__link">{{ item.title }}</RouterLink></h2>
            <p class="place__text">{{ item.text }}</p>
            <PlaceContents :id="item.id" />
          </div>
          <div class="place__foot">
            <p class="place__sum">{{ item.end }}</p>
            <Button class="place__act" :variant="index === 0 ? 'primary' : 'secondary'" data-action="shipOrders" :aria-label="t('home.mosaic.toShip.shipOne', { number: item.number })" :loading="shipping.includes(item.id)" @click="ship(item)">{{ t('home.mosaic.toShip.ship') }}</Button>
          </div>
        </li>
      </ul>
    </Skeleton>
    <RouterLink v-if="total! > shown.length && shown.length > 0" class="places__more" :to="to">{{ t('home.mosaic.all', { n: formatNumber(total!, locale) }) }}</RouterLink>
  </section>
</template>

<style scoped>
.places { display: flex; flex-direction: column; gap: var(--ui-space-5); min-width: 0; }
.places__says { container-type: inline-size; }
.places__unread { color: var(--ui-muted); }
/* A third each of what the tile has: the columns of the mosaic go on in it, and the next Ship comes to
   where the last one was. A place that was served stays free. */
.places__row { position: relative; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--ui-grid-gap); margin: 0; padding: 0; list-style: none; }
.places__more { align-self: start; color: var(--ui-ink); font-size: var(--ui-text-sm); }

.place {
  position: relative;
  display: grid;
  grid-template: "picture" auto "words" 1fr "foot" auto / minmax(0, 1fr);
  min-width: 0;
  overflow: clip;
  border: var(--ui-border-width) solid var(--ui-card-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-card-ground);
  box-shadow: var(--ui-card-shadow);
}
/* On its way out it fades where it stood. */
.place.ui-list-leave-active { position: absolute; }
.place[data-blank] > .place__words { min-height: 11rem; }
/* The same name has the same ground as on an Avatar. */
.place__picture { grid-area: picture; display: grid; place-items: center; aspect-ratio: 16 / 10; overflow: clip; border-radius: 0; background: color-mix(in srgb, var(--_tone, var(--ui-muted)) 24%, var(--ui-surface)); font-size: var(--ui-text-2xl); line-height: 1; }
.place__picture[data-tone="1"] { --_tone: var(--ui-chart-1); }
.place__picture[data-tone="2"] { --_tone: var(--ui-chart-2); }
.place__picture[data-tone="3"] { --_tone: var(--ui-chart-3); }
.place__picture[data-tone="4"] { --_tone: var(--ui-chart-4); }
.place__picture[data-tone="5"] { --_tone: var(--ui-chart-5); }
.place__picture[data-tone="6"] { --_tone: var(--ui-chart-6); }
.place__picture > img { width: 100%; height: 100%; object-fit: cover; }
.place__words { grid-area: words; align-self: start; min-width: 0; padding: var(--ui-space-3) var(--ui-space-4) 0; }
.place__name { font-size: var(--ui-text-md); overflow-wrap: break-word; }
.place__link { color: inherit; text-decoration: none; }
.place__link::after { content: ""; position: absolute; inset: 0; }
.place__text { margin-block-start: 0.125rem; color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* In a narrow card the Button stands under the sum. Every sum asks for the same room, so all three cards do it at once. */
.place__foot { grid-area: foot; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2); min-width: 0; padding: var(--ui-space-3) var(--ui-space-4) var(--ui-space-4); }
.place__sum { flex: 1 0 5em; white-space: nowrap; }
.place__act { position: relative; z-index: 1; }

.place:has(.place__link:active) { background: var(--ui-surface-2); }
.place__link:focus-visible { outline: none; }
.place:has(.place__link:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (hover: hover) {
  .place:has(.place__link:hover) { border-color: var(--ui-border-strong); }
  .place__link:hover { text-decoration: underline; text-decoration-color: var(--ui-border-strong); }
}

/* The last one has the whole width, its picture beside the words. */
@container mosaic (min-width: 40rem) {
  .places__row[data-one] > .place { grid-column: 1 / -1; grid-template: "picture words" minmax(0, 1fr) "picture foot" auto / minmax(0, 1fr) minmax(0, 1fr); }
  .places__row[data-one] > .place > .place__picture { aspect-ratio: auto; height: 19rem; }
  .places__row[data-one] > .place > .place__words { padding: var(--ui-space-5) var(--ui-space-6) 0; }
  .places__row[data-one] > .place .place__name { font-size: var(--ui-text-xl); }
  .places__row[data-one] > .place .place__text, .places__row[data-one] > .place .place__sum { font-size: var(--ui-text-md); }
  .places__row[data-one] > .place > .place__foot { padding-inline-start: var(--ui-space-6); }
}
/* A phone: rows, the picture small in front and the Button under the thumb. */
@container mosaic (max-width: 39.99rem) {
  .places__row { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
  .place { grid-template: "picture words" 1fr "picture foot" auto / 4.5rem minmax(0, 1fr); gap: var(--ui-space-1) var(--ui-space-3); overflow: visible; border: 0; border-radius: 0; background: none; box-shadow: none; }
  .place .place__picture { align-self: start; aspect-ratio: 1; border-radius: min(var(--ui-radius-control), 26%); font-size: var(--ui-text-lg); }
  .place__words, .place__foot { padding: 0; }
  .place__sum { font-size: var(--ui-text-sm); }
  .place :deep(.contents) { min-height: 1lh; }
}
@media (pointer: coarse) { .places__more { display: inline-flex; align-items: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); } }
@media print { .place__act { display: none; } }
@media (forced-colors: active) { .place__picture { border-block-end: var(--ui-border-width) solid CanvasText; } }
</style>
