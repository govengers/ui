<script setup lang="ts">
// The work of the day one job at a time, for people who stand at a bench: who gets the parcel and where, what goes into
// it, and one large Button. It is read from a step away and pressed with a glove on. Once shipped, the next one stands there;
// one of the others is taken first with a press on its name.
import { computed, nextTick, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import Button from '../../ui/Button/Button.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { textIn, useAddress } from '../../ui/address'
import { controlsIn, rememberFocus } from '../../ui/focus'
import { useFailure } from '../../ui/failure'
import { formatNumber } from '../../ui/format'
import { useSteady } from '../../ui/steady'
import Says from './Says.vue'
import { useToShip, type Shipment, type ToShipProps } from './shipments'

const props = defineProps<ToShipProps>()
const { t, locale } = useI18n()
/** One is in hand: the tile stays, also when the list has become empty meanwhile. */
const emit = defineEmits<{ holds: [holds: boolean] }>()
const { to, total, items, sentence, shipping, mine, returned, ship } = useToShip(props)

/** The one somebody took first stands in the address, so that it is still the one after a look at its page. */
const { query, write } = useAddress()
const taken = computed(() => textIn(query.value, 'job'))
const waits = (id: string | undefined): Shipment | undefined => items.value.find((item) => item.id === id)
/** The parcel in one's hands. It stays the one until it is shipped here or another one is asked for: neither one that comes back to the front
    of the list takes its place, nor the next one when a colleague has shipped it. */
const inHand = shallowRef<Shipment>()
function settle(): void {
  const held = inHand.value
  if (held && mine.has(held.id) && !waits(held.id)) {
    mine.delete(held.id)
    inHand.value = undefined
  }
  const back = waits(returned.value)
  if (back) returned.value = undefined
  inHand.value = back ?? (taken.value === held?.id ? undefined : waits(taken.value)) ?? inHand.value ?? items.value[0]
}
watch([items, taken, returned], settle, { flush: 'sync', immediate: true })
watch(() => inHand.value !== undefined, (holds) => emit('holds', holds), { flush: 'sync', immediate: true })
const job = computed<Shipment | undefined>(() => waits(inHand.value?.id) ?? inHand.value)

// The list leaves the lines of an order out: they come with the order itself. It says also whether one that is no longer among the first still waits.
const order = useLive(live['orders.item'], () => ({ id: job.value?.id ?? '' }))
const itself = computed(() => (order.data.value?.id === job.value?.id ? order.data.value : undefined))
const lines = computed(() => itself.value?.lines)
/** It did not come, also while it is asked for again. */
const { failure, trying } = useFailure(order)
const unread = computed(() => failure.value !== undefined && lines.value === undefined)
/** Somebody else has shipped or changed it, or the customer is on hold now. */
const lost = computed(() => {
  const held = job.value
  return held && !waits(held.id) && !mine.has(held.id) && (failure.value !== undefined || itself.value?.status !== 'paid' || itself.value.held) ? held : undefined
})

const others = computed(() => items.value.filter(({ id }) => id !== job.value?.id))
const act = useTemplateRef<HTMLElement>('act')
const root = useTemplateRef<HTMLElement>('root')
/** Its name in the row goes with the press, and the focus is where one goes on: at the large Button. */
async function take(item = items.value[0]): Promise<void> {
  inHand.value = item
  write({ job: item?.id === items.value[0]?.id ? undefined : item?.id })
  await nextTick()
  if (act.value) controlsIn(act.value)[0]?.focus({ preventScroll: true })
}
// Each job has a Button of its own: a press that began on one never ends as that of the next. The focus goes on to it, and
// with the last one to what stands there then.
watch([() => job.value?.id, () => lost.value?.id], ([now], [before]) => {
  if (before !== undefined && now !== before && before === taken.value) write({ job: undefined })
  if ((now ? act : root).value?.contains(document.activeElement)) void nextTick(rememberFocus())
})
// Nor does the second half of a double click, a held key, or one that was on its way when a colleague shipped the order.
const steady = useSteady(() => (lost.value ? `gone ${lost.value.id}` : job.value?.id))
/** From the second one on it comes from its side; the first is simply there. */
const turned = ref(false)
watch(() => job.value?.id, (_, before) => { turned.value = before !== undefined })
const what = useId()
/** As high as the one before, until it is known what goes into it: the Button under it, and the page, move once at most. */
const said = useTemplateRef<HTMLElement>('said')
const kept = ref<string>()
watch([() => job.value?.id, () => lost.value?.id], () => { kept.value = said.value ? `${said.value.getBoundingClientRect().height}px` : undefined })

/** Since when it waits stands at the job. */
const says = computed(() => (job.value ? { ...sentence.value, rest: undefined } : sentence.value))
</script>

<template>
  <section ref="root" class="next" :aria-label="t('home.mosaic.toShip.list')">
    <BrandPanel plain>
      <div class="next__says"><Says leads :sentence="says" :loading="orders.loading.value" /></div>
      <p v-if="orders.error.value && !job" class="next__unread">{{ t('ui.emptyFailed') }}</p>
      <Skeleton v-else-if="!job" :lines="3" />
      <template v-else>
        <div class="next__job">
          <div v-if="lost" key="gone" ref="said" class="next__what" role="status" :style="{ minHeight: kept }">
            <h2 class="next__name ui-display" :data-long="lost.title.length > 24 || undefined">{{ lost.title }}</h2>
            <p class="next__text">{{ t('home.mosaic.toShip.gone', { number: lost.number }) }}</p>
          </div>
          <div v-else :id="what" :key="job.id" ref="said" class="next__what" :class="{ 'ui-turn': turned }" :data-turn="turned ? 'next' : undefined" :style="{ minHeight: lines ? undefined : kept }">
            <h2 class="next__name ui-display" :data-long="job.title.length > 24 || undefined"><RouterLink :to="job.to">{{ job.title }}</RouterLink></h2>
            <p class="next__place"><template v-if="job.street">{{ job.street }}<br></template>{{ job.place }}</p>
            <p class="next__text">{{ job.text }}</p>
            <!-- All of it, however long: what one does not see is not packed. -->
            <ul v-if="lines" class="next__lines" :aria-label="t('home.mosaic.toShip.contents')">
              <li v-for="line in lines" :key="line.article"><b>{{ formatNumber(line.quantity, locale) }}</b> <span>{{ line.name }} <small>{{ line.article }}</small></span></li>
            </ul>
            <p v-else-if="unread" class="next__unread" data-lines role="status">{{ t('home.mosaic.toShip.unread') }}</p>
            <Skeleton v-else class="next__lines" :lines="3" />
          </div>
          <div ref="act" class="next__act" v-bind="steady">
            <Button v-if="lost" block size="lg" @click="take()">{{ t(items.length > 0 ? 'home.mosaic.toShip.next' : 'home.mosaic.toShip.aside') }}</Button>
            <!-- What one could not read is not packed: until the list is there nothing is marked shipped. -->
            <Button v-else-if="unread" block size="lg" data-action="retry" :loading="trying" @click="order.retry()">{{ t('ui.retry') }}</Button>
            <template v-else-if="!job.street"><p>{{ t('home.mosaic.toShip.noStreet') }}</p><Button variant="primary" block size="lg" :to="{ path: `/customers/${job.customerId}`, query: { edit: '1' } }">{{ t('home.mosaic.toShip.address') }}</Button></template>
            <Button v-else :key="job.id" variant="primary" block size="lg" data-action="shipOrders" :aria-label="t('home.mosaic.toShip.shipOne', { number: job.number })" :aria-describedby="what" :loading="!lines || shipping.includes(job.id)" @click="ship(job)">{{ t('home.mosaic.toShip.ship') }}</Button>
          </div>
        </div>
        <div v-if="others.length > 0" class="next__then">
          <h3>{{ t('home.mosaic.toShip.then') }}</h3>
          <ul>
            <li v-for="item in others" :key="item.id"><Button :aria-label="t('home.mosaic.toShip.first', { name: item.title, number: item.number })" @click="take(item)"><span class="next__other">{{ item.title }}</span><span class="next__number">{{ item.number }}</span></Button></li>
            <li v-if="total! > items.length"><RouterLink class="next__more" :to="to">{{ t('home.mosaic.all', { n: formatNumber(total!, locale) }) }}</RouterLink></li>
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
/* A long name in smaller letters stands on the same line as a short one. */
.next__name { --_name: clamp(var(--ui-text-xl), 7.5cqi, var(--ui-text-3xl)); align-content: end; min-height: calc(1.1 * var(--_name)); font-size: var(--_name); line-height: 1.1; text-wrap: balance; }
.next__name[data-long] { font-size: clamp(var(--ui-text-xl), 5cqi, var(--ui-text-2xl)); line-height: var(--ui-leading-tight); }
.next__name > a { text-decoration: none; }
@media (pointer: coarse) { .next__name > a { padding-block: max(0px, calc((var(--ui-touch-min) - 1em) / 2)); } }
.next__place { margin-block-start: var(--ui-space-1); font-size: var(--ui-text-lg); }
.next__text { color: var(--ui-muted); font-size: var(--ui-text-md); }
/* How many is what one picks by: in one column, units under units, before the name of the article. Three lines have their
   room, so that the Button stays from one parcel to the next. */
.next__lines, .next__unread[data-lines] { --_row: calc(1.3 * var(--ui-text-xl)); min-height: calc(3 * var(--_row) + 2 * var(--ui-space-1)); }
.next__lines { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-auto-rows: minmax(var(--_row), auto); align-content: start; gap: var(--ui-space-1) var(--ui-space-3); margin-block: var(--ui-space-4) 0; padding: 0; list-style: none; font-size: var(--ui-text-lg); line-height: 1.4; }
.next__lines > li { display: grid; grid-column: span 2; grid-template-columns: subgrid; align-items: baseline; min-width: 0; & > b { text-align: end; font-variant-numeric: tabular-nums; font-family: var(--ui-font-figures); font-size: var(--ui-text-xl); font-weight: var(--ui-weight-semibold); line-height: 1.2; } }
/* What stands on the box, where two are of one name. */
.next__lines small { color: var(--ui-muted); font-family: var(--ui-font-figures); font-size: var(--ui-text-sm); white-space: nowrap; }
.next__unread[data-lines] { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); margin-block-start: var(--ui-space-4); }
/* A list one goes down with a finger; a long one in two columns, or the Button would leave the screen. */
@container next (min-width: 56rem) { .next__lines:has(> :nth-child(4)) { grid-template-columns: repeat(2, auto minmax(0, 1fr)); & > :nth-child(even) > b { padding-inline-start: var(--ui-space-5); } } }
/* Two orders of one customer are told apart by the number: where both have no room in one line it stands under the name. */
.next__then :deep(.ui-button) { max-width: 100%; padding-block: calc(var(--_h) * 0.18); }
.next__then :deep(.ui-button__label) { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); white-space: normal; text-align: start; }
.next__other { min-width: 0; overflow-wrap: anywhere; }
.next__number { flex: none; color: var(--ui-muted); font-family: var(--ui-font-figures); font-weight: var(--ui-weight-normal); }
/* More than a large Button: the one thing to hit. */
.next__act { display: grid; gap: var(--ui-space-3); min-width: 15rem; max-width: 24rem; & > :deep(.ui-button.ui-button) { --_h: 5rem; font-size: var(--ui-text-xl); } }
.next__then { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-3) var(--ui-space-5); margin-block-start: var(--ui-space-6); padding-block-start: var(--ui-space-5); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.next__then > h3 { color: var(--ui-muted); font-size: var(--ui-text-md); font-weight: var(--ui-weight-normal); }
.next__then > ul { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-3); min-width: 0; margin: 0; padding: 0; list-style: none; & > li { min-width: 0; max-width: 100%; } }
.next__more { display: inline-flex; align-items: center; min-width: var(--ui-control-h); min-height: var(--ui-control-h); }
@media (hover: hover) { .next__name > a:hover { text-decoration: underline; text-decoration-thickness: 0.05em; text-underline-offset: 0.14em; } }

/* A phone: the Button has the width of the thumb's way, and the others stand one under the other. */
@container next (max-width: 40rem) {
  .next__job { grid-template-columns: minmax(0, 1fr); }
  .next__act { max-width: none; }
  .next__name { --_name: clamp(var(--ui-text-xl), 11cqi, var(--ui-text-2xl)); }
  .next__act > :deep(.ui-button.ui-button) { --_h: 4.5rem; }
}
@media print { .next__act { display: none; } }
</style>
