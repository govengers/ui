<script setup lang="ts">
// The work of the day one job at a time, for people who stand at a bench: who gets the parcel and where, what goes into
// it, and one large Button. It is read from a step away and pressed with a glove on. Once shipped, the next one stands there;
// one of the others is taken first with a press on its name.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import Button from '../../ui/Button/Button.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { controlsIn, rememberFocus } from '../../ui/focus'
import { formatNumber } from '../../ui/format'
import Says from './Says.vue'
import { useSecondClick, useToShip, type Shipment, type ToShipProps } from './shipments'

const props = defineProps<ToShipProps>()
const { t, locale } = useI18n()
const { to, total, items, sentence, shipping, ship } = useToShip(props)

/** The one somebody took first; without one, or when it has gone, the one that has waited longest. */
const taken = ref<string>()
const job = computed<Shipment | undefined>(() => items.value.find(({ id }) => id === taken.value) ?? items.value[0])
const others = computed(() => items.value.filter((item) => item !== job.value))
const more = computed(() => (total.value ?? 0) - items.value.length)
const act = useTemplateRef<HTMLElement>('act')
const root = useTemplateRef<HTMLElement>('root')
/** Its name in the row goes with the press, and the focus is where one goes on: at the large Button. */
async function take(id: string): Promise<void> {
  taken.value = id
  await nextTick()
  controlsIn(act.value!)[0]?.focus({ preventScroll: true })
}
// With the last one all of this goes.
watch(job, (now) => { if (!now && root.value?.contains(document.activeElement)) void nextTick(rememberFocus()) })
/** From the second one on it comes from its side; the first is simply there. */
const turned = ref(false)
watch(() => job.value?.id, (_, before) => { turned.value = before !== undefined })
const onSecond = useSecondClick(() => job.value?.id)

/** Since when it waits stands at the job. */
const says = computed(() => (job.value ? { ...sentence.value, rest: undefined } : sentence.value))
/** What went away without a press here: whoever packs it must not find the next order under the same Button. */
const gone = ref<Shipment>()
const mine = new Set<string>()
watch(job, (now, before) => {
  if (before && now && now.id !== before.id && !mine.has(before.id) && !items.value.some(({ id }) => id === before.id)) gone.value = before
})
async function done(order: Shipment): Promise<void> {
  mine.add(order.id)
  if (!await ship(order)) mine.delete(order.id)
}
// Taken back it stands here again: gone after that, it went without a press here.
watch(() => items.value.map(({ id }) => id), (now, before) => { for (const id of now) if (!before.includes(id)) mine.delete(id) })
async function goOn(): Promise<void> {
  gone.value = undefined
  await nextTick()
  controlsIn(act.value!)[0]?.focus({ preventScroll: true })
}

// The list leaves the lines of an order out: they come with the order itself.
const order = useLive(live['orders.item'], () => ({ id: job.value?.id ?? '' }))
/** Six lines are what a bench can read; a longer order is packed from its page. */
const most = 6
const lines = computed(() => (order.data.value?.id === job.value?.id ? order.data.value?.lines : undefined))
const shown = computed(() => lines.value?.slice(0, lines.value.length > most ? most - 1 : most))
/** Only what one could read whole is marked from here. */
const whole = computed(() => shown.value !== undefined && shown.value.length === lines.value?.length)
</script>

<template>
  <section ref="root" class="next" :aria-label="t('home.mosaic.toShip.list')" @click.capture="onSecond">
    <BrandPanel plain>
      <div class="next__says"><Says leads :sentence="says" :loading="orders.loading.value" /></div>
      <p v-if="orders.error.value && !job" class="next__unread">{{ t('ui.emptyFailed') }}</p>
      <Skeleton v-else-if="!job" :lines="3" />
      <template v-else>
        <div class="next__job">
          <div :key="job.id" class="next__what" :class="{ 'ui-turn': turned }" :data-turn="turned ? 'next' : undefined">
            <h2 class="next__name ui-display" :data-long="job.title.length > 24 || undefined"><RouterLink :to="job.to">{{ job.title }}</RouterLink></h2>
            <p class="next__place"><template v-if="job.street">{{ job.street }}<br></template>{{ job.place }}</p>
            <p class="next__text">{{ job.text }}</p>
            <ul v-if="shown" class="next__lines" :aria-label="t('home.mosaic.toShip.contents')">
              <li v-for="line in shown" :key="line.article"><b>{{ formatNumber(line.quantity, locale) }}</b> <span>{{ line.name }} <small>{{ line.article }}</small></span></li>
              <li v-if="shown.length < lines!.length" class="next__rest">{{ t('home.mosaic.toShip.articles', { n: formatNumber(lines!.length - shown.length, locale) }, lines!.length - shown.length) }}</li>
            </ul>
            <p v-else-if="order.error.value" class="next__unread">{{ t('ui.emptyFailed') }}</p>
            <Skeleton v-else class="next__lines" :lines="2" />
          </div>
          <div ref="act" class="next__act">
            <template v-if="gone"><p role="status">{{ t('home.mosaic.toShip.gone', { number: gone.number }) }}</p><Button block size="lg" @click="goOn">{{ t('home.mosaic.toShip.goOn') }}</Button></template>
            <Button v-else-if="order.error.value && !lines" block size="lg" @click="order.retry()">{{ t('ui.retry') }}</Button>
            <Button v-else-if="lines && !whole" variant="primary" block size="lg" :to="job.to">{{ t('home.mosaic.toShip.whole') }}</Button>
            <template v-else-if="!job.street"><p>{{ t('home.mosaic.toShip.noStreet') }}</p><Button variant="primary" block size="lg" :to="{ path: `/customers/${job.customerId}`, query: { edit: '1' } }">{{ t('home.mosaic.toShip.address') }}</Button></template>
            <Button v-else variant="primary" block size="lg" data-action="shipOrders" :aria-label="t('home.mosaic.toShip.shipOne', { number: job.number })" :loading="!lines || shipping.includes(job.id)" @click="done(job)">{{ t('home.mosaic.toShip.ship') }}</Button>
          </div>
        </div>
        <div v-if="others.length > 0" class="next__then">
          <h3>{{ t('home.mosaic.toShip.then') }}</h3>
          <ul>
            <li v-for="item in others" :key="item.id"><Button :aria-label="t('home.mosaic.toShip.first', { name: item.title, number: item.number })" @click="take(item.id)">{{ item.title }}<span class="next__number">{{ item.number }}</span></Button></li>
            <li v-if="more > 0"><RouterLink class="next__more" :to="to">{{ t('home.mosaic.more', { n: formatNumber(more, locale) }) }}</RouterLink></li>
          </ul>
        </div>
      </template>
    </BrandPanel>
  </section>
</template>

<style scoped>
.next { display: grid; container: next / inline-size; min-width: 0; border-radius: var(--ui-radius-card); overflow: clip; & > :deep(.ui-brand-panel) { border-radius: inherit; } }
/* The sentence is the heading of the page; the job under it is what one has to read from a step away. */
.next__says :deep(.says[data-leads]) { font-size: var(--ui-text-xl); & > .says__rest { display: inline; } }
.next__unread { color: var(--ui-muted); }
.next__job { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: var(--ui-space-5) var(--ui-space-8); padding-block-start: var(--ui-space-5); }
.next__name { font-size: clamp(var(--ui-text-xl), 7.5cqi, var(--ui-text-3xl)); line-height: 1.1; text-wrap: balance; }
.next__name[data-long] { font-size: clamp(var(--ui-text-xl), 5cqi, var(--ui-text-2xl)); line-height: var(--ui-leading-tight); }
.next__name > a { text-decoration: none; }
@media (pointer: coarse) { .next__name > a { padding-block: max(0px, calc((var(--ui-touch-min) - 1em) / 2)); } }
.next__place { margin-block-start: var(--ui-space-1); font-size: var(--ui-text-lg); }
.next__text { color: var(--ui-muted); font-size: var(--ui-text-md); }
/* How many is what one picks by: in one column, units under units, before the name of the article. */
.next__lines { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-1) var(--ui-space-3); min-height: calc(2 * 1.2 * var(--ui-text-xl)); margin-block: var(--ui-space-4) 0; padding: 0; list-style: none; font-size: var(--ui-text-lg); line-height: 1.4; }
.next__lines > li { display: grid; grid-column: span 2; grid-template-columns: subgrid; align-items: baseline; min-width: 0; & > b { text-align: end; font-variant-numeric: tabular-nums; font-family: var(--ui-font-figures); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-semibold); line-height: 1.2; } }
/* What stands on the box, where two are of one name. */
.next__lines small { color: var(--ui-muted); font-family: var(--ui-font-figures); font-size: var(--ui-text-sm); white-space: nowrap; }
.next__lines > .next__rest { display: block; color: var(--ui-muted); font-size: var(--ui-text-md); }
/* A list one goes down with a finger; a long one in two columns, or the Button would leave the screen. */
@container next (min-width: 56rem) { .next__lines:has(> :nth-child(4)) { grid-template-columns: repeat(2, auto minmax(0, 1fr)); & > :nth-child(even) > b { padding-inline-start: var(--ui-space-5); } } }
/* More than a large Button: the one thing to hit. */
/* Two orders of one customer are told apart by it. */
.next__number { margin-inline-start: var(--ui-space-2); color: var(--ui-muted); font-family: var(--ui-font-figures); font-weight: var(--ui-weight-normal); }
.next__act { display: grid; gap: var(--ui-space-3); min-width: 15rem; max-width: 24rem; & > :deep(.ui-button.ui-button) { --_h: 5rem; font-size: var(--ui-text-xl); } }
.next__then { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-3) var(--ui-space-5); margin-block-start: var(--ui-space-6); padding-block-start: var(--ui-space-5); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.next__then > h3 { color: var(--ui-muted); font-size: var(--ui-text-md); font-weight: var(--ui-weight-normal); }
.next__then > ul { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-3); min-width: 0; margin: 0; padding: 0; list-style: none; & > li { min-width: 0; max-width: 100%; } }
.next__more { display: inline-flex; align-items: center; min-height: var(--ui-control-h); }
@media (hover: hover) { .next__name > a:hover { text-decoration: underline; text-decoration-thickness: 0.05em; text-underline-offset: 0.14em; } }

/* A phone: the Button has the width of the thumb's way, and the others stand one under the other. */
@container next (max-width: 40rem) {
  .next__job { grid-template-columns: minmax(0, 1fr); }
  .next__act { max-width: none; }
  .next__name { font-size: clamp(var(--ui-text-xl), 11cqi, var(--ui-text-2xl)); }
  .next__act > :deep(.ui-button.ui-button) { --_h: 4.5rem; }
}
@media print { .next__act { display: none; } }
</style>
