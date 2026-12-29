<script setup lang="ts">
// Why an order ships on its day, as a picture somebody can read to the customer on the phone: the steps
// in the hall, the parts they wait for and the truck, on one axis of working days.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Lanes from '../../../../../ui/blocks/Lanes/Lanes.vue'
import type { LaneItem, LaneRow } from '../../../../../ui/blocks/Lanes/lanes'
import { dayOf, daysBetween, plus, today } from '../../../../../ui/dates'
import RecordLink from '../RecordLink.vue'
import { useMedia } from '../../../../../ui/media'
import { useWords } from '../words'
import type { ShownChainLine } from '../world/orderReads'
import type { SalesRow } from '../world/rows'
import { chainRows, closedAtFirst } from './chain'
import ChainList from './ChainList.vue'

const props = defineProps<{ order: SalesRow; lines: readonly ShownChainLine[] | undefined; error: boolean }>()
defineEmits<{ retry: [] }>()
const { t } = useI18n()
const words = useWords()
const rows = computed(() => chainRows(props.lines ?? [], props.order, { t, words: words.value }))
const folded = ref<string[]>([])
watch(() => (props.lines ?? []).map((line) => line.made).join(), () => { folded.value = closedAtFirst(props.lines ?? [], props.order.because) }, { immediate: true })
/** A time axis needs room; without it the same is a list. */
const narrow = useMedia('(max-width: 44rem)')
/** From today, or from the first step if that was before. */
const start = computed(() => rows.value.flatMap((row) => row.bars).map((bar) => String('start' in bar ? bar.start : bar.at)).reduce((first, day) => (day < first ? day : first), today()))
/** Room behind the last truck for how late it is, and behind the part that decides for its words: the longer the way, the narrower its days and the more of them. */
const end = computed(() => {
  const last = props.order.trucks.map(({ ships }) => ships).sort().at(-1) ?? props.order.ships
  if (last === null) return undefined
  const day = dayOf(new Date(last))
  return plus(day, { days: Math.max(9, Math.round(daysBetween(start.value, day) * 0.4)) })
})
/** All of it is in sight at once, as long as a day has room for the line around it (12 px); who wants it wider can have it. */
const zoom = ref(0.26)
/** Beside the facts of a delivery it has less room than a page, and is still the picture; as a table on request. */
const view = ref<'lanes' | 'table' | undefined>('lanes')
/** What a row is about, if it has a page: the production order of a bench, a part. The name of a row that folds is the button that folds it, and holds no link: its order stands under the items, too. */
const recordOf = ({ id, note }: LaneRow): string | undefined => rows.value.some(({ parent }) => parent === id) ? undefined : (/^line-\d+$/.test(id) ? /^MO-\d+$/.exec(note ?? '')?.[0] : /^line-\d+ (\S+)$/.exec(id)?.[1])
/** The purchase order that a mark is a delivery of. */
const deliveryIn = ({ label }: LaneItem): string | undefined => /^PO-\d+/.exec(label)?.[0]
</script>

<template>
  <ChainList v-if="narrow" v-model:folded="folded" :order="order" :lines="lines" :error="error" @retry="$emit('retry')" />
  <Lanes v-else v-model:zoom="zoom" v-model:view="view" v-model:folded="folded" class="why" :label="t('erp.why.label', { id: order.id })" :heading="t('erp.why.work')" :rows="rows" :working="{ days: [1, 2, 3, 4, 5] }" worked-only links="all" :from="start" :to="end" :loading="lines === undefined && !error"
    :error="error ? t('erp.why.chainFailed') : undefined" @retry="$emit('retry')">
    <template #label="{ row }">
      <span class="name" :title="row.label"><RecordLink v-if="recordOf(row)" :id="recordOf(row)!" :missing="row.parent !== undefined">{{ row.label }}</RecordLink><template v-else>{{ row.label }}</template></span>
    </template>
    <template #note="{ item }"><RecordLink v-if="deliveryIn(item)" :id="deliveryIn(item)!">{{ t('erp.receive.openOrder', { order: deliveryIn(item) }) }}</RecordLink></template>
  </Lanes>
</template>

<style scoped>
/* The names of the parts are what one reads here: whole ones before wider days. */
.why { --ui-lanes-name: 16rem; }
.name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
