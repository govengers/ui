<script setup lang="ts">
// What to have at hand for a step: the parts with their places, who comes to this work centre after it,
// and at the saw the lengths that are still to cut.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../ui/Card/Card.vue'
import { formatNumber } from '../../../../../ui/format'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import RecordLink from '../RecordLink.vue'
import RecordText from '../RecordText.vue'
import { round, sum } from '../rules/plan'
import { useWords } from '../words'
import type { Making, MakingStep } from '../world/hall'

const props = defineProps<{ making: Making; step: MakingStep }>()
const { t, locale } = useI18n()
const words = useWords()
const n = (value: number): string => formatNumber(value, locale.value)

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('erp.production.at.part'), wrap: true },
  { key: 'quantity', label: t('erp.production.at.needed'), align: 'end', phone: 'figure' },
  { key: 'place', label: t('erp.production.at.place'), wrap: true },
])
const cutColumns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('erp.production.at.cutPart') },
  { key: 'pieces', label: t('erp.production.at.cutPieces'), align: 'end' },
  { key: 'length', label: t('erp.production.at.cutLength'), align: 'end', phone: 'figure' },
])
/** The pieces that are still to make; of a step that is done, all that took their parts, what was scrapped as well. */
const frames = computed(() => (props.step.state === 'done' ? props.step.made + props.step.scrapped : props.making.row.quantity - props.step.made))
const cuts = computed(() => props.making.frame.cuts.map((cut) => ({ ...cut, pieces: cut.pieces * frames.value })))
const cutsFor = computed(() => {
  const { state, made, scrapped } = props.step
  if (state !== 'done') return t('erp.production.at.cutsLeft', { n: n(frames.value) }, frames.value)
  return scrapped > 0 ? t('erp.production.at.cutsScrap', { n: n(made), scrapped: n(scrapped) }, scrapped) : t('erp.production.at.cutsDone', { n: n(made) }, made)
})
const metres = computed(() => sum(cuts.value, (cut) => cut.pieces * cut.length) / 1000)
/** Nothing is fetched for what has its parts already. */
const title = computed(() => t(props.step.needs.some((need) => need.at !== 'racks') ? 'erp.production.at.needsHere' : 'erp.production.at.needs'))
const before = computed(() => props.making.steps[props.making.steps.findIndex((step) => step.op === props.step.op) - 1])
</script>

<template>
  <div class="hand">
    <Card :title="title" flush>
      <Table v-if="step.needs.length > 0" :columns="columns" :rows="step.needs" row-key="item" :caption="title">
        <template #cell-name="{ row }"><RecordLink :id="row.item">{{ row.name }}</RecordLink></template>
        <template #cell-quantity="{ row }">{{ words.quantity(row.at === 'used' ? row.quantity : round(row.per * frames), row.unit) }}</template>
        <template #cell-place="{ row }">
          <template v-if="row.at !== 'racks'">{{ t(`erp.production.at.needsAt.${row.at}`) }}</template>
          <span v-else class="places">
            <RecordLink v-if="row.places.length === 1 && row.missing === 0" :id="row.places[0]!.id" />
            <span v-for="place in row.places.length === 1 && row.missing === 0 ? [] : row.places" :key="place.id"><RecordText :text="t('erp.production.at.placesMore', { quantity: words.quantity(place.quantity, row.unit), place: place.id })" /></span>
            <span v-if="row.missing > 0" :class="{ missing: row.late || !row.ordered }">{{ words.say(!row.ordered ? 'erp.production.at.missingOpen' : row.late ? 'erp.production.at.missingUntil' : 'erp.production.at.comesInTime', { quantity: row.missing, unit: row.unit, day: row.until! }) }}</span>
          </span>
        </template>
      </Table>
      <p v-else class="none">{{ before ? words.say('erp.production.at.needsNone', { op: before.op }) : '' }}</p>
      <template v-if="step.state !== 'done'" #footer>
        <p>{{ words.say('erp.production.at.then', { op: step.op }) }}<template v-if="step.then">: <RecordLink :id="step.then.id" />, {{ t('erp.production.makes', { quantity: n(step.then.quantity), name: step.then.name }) }}, {{ words.day(step.then.day) }}</template><template v-else>: {{ t('erp.production.at.thenNone') }}</template></p>
      </template>
    </Card>
    <Card v-if="step.op === 'saw'" :title="t('erp.production.at.cuts')" :description="cutsFor" flush>
      <Table :columns="cutColumns" :rows="cuts" row-key="name" :caption="t('erp.production.at.cuts')">
        <template #cell-name="{ row }">{{ t(`erp.production.at.cut.${row.name}`) }}</template>
        <template #cell-length="{ row }">{{ t('erp.production.at.mm', { n: n(row.length) }) }}</template>
        <template #total-name>{{ t('erp.production.at.cutTotal') }}</template>
        <template #total-length>{{ words.quantity(metres, 'm') }}</template>
      </Table>
    </Card>
  </div>
</template>

<style scoped>
.hand { display: grid; gap: var(--ui-space-6); min-width: 0; }
.places { display: grid; }
.missing { color: var(--ui-warning-ink); }
.none { margin: 0; padding: 0 var(--ui-list-p) var(--ui-space-4); color: var(--ui-ink-2); }
</style>
