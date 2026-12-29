<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { goOnAt } from '../focus'
import { formatCurrency, formatNumber } from '../format'
import ShareBar, { type SharePart } from './ShareBar.vue'

const { locale } = useI18n()
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')
const gigabytes = (value: number) => formatNumber(value, locale.value, { style: 'unit', unit: 'gigabyte', maximumFractionDigits: 1 })

const invoices = [
  { number: '2026-0202', customer: 'Brauerei Siebenfaden', age: 'open', due: 'Tomorrow', open: 3938.9 },
  { number: '2026-0199', customer: 'Seminarhaus Lindental', age: 'open', due: 'In 6 days', open: 8450.35 },
  { number: '2026-0197', customer: 'Kulturhaus Kranspeicher', age: 'open', due: 'In 10 days', open: 6800 },
  { number: '2026-0190', customer: 'Förderverein Molenfeuer', age: 'late', due: '1 day late', open: 834.6 },
  { number: '2026-0185', customer: 'Café Zwieback', age: 'late', due: '11 days late', open: 1190 },
  { number: '2026-0181', customer: 'Tischlerei Grothe', age: 'later', due: '15 days late', open: 490.28 },
  { number: '2026-0174', customer: 'Kammerorchester Holtenau', age: 'last', due: '43 days late', open: 684.8 },
  { number: '2026-0169', customer: 'Café Zwieback', age: 'last', due: '67 days late', open: 318.92 },
]
const paid = ref<string[]>([])
/** The one that was paid last, and what the list held then. */
const last = ref<{ number: string; age: string | null }>()
const left = computed(() => invoices.filter(({ number }) => !paid.value.includes(number)))
const ages = computed<SharePart[]>(() => [['open', 'Not due yet'], ['late', '1 to 14 days late'], ['later', '15 to 30 days late'], ['last', 'Over 30 days late']].map(([key, label]) => {
  const own = left.value.filter(({ age }) => age === key)
  return { key: key!, label: label!, value: own.reduce((sum, { open }) => sum + open, 0), detail: own.length === 1 ? '1 invoice' : `${own.length} invoices` }
}))
const age = ref<string | null>(null)
const late = computed(() => left.value.filter(invoice => invoice.age !== 'open'))
/** What the list below holds. */
const listed = computed(() => (age.value === null ? 'Every open invoice' : ages.value.find(({ key }) => key === age.value)!.label))
/** The last one of a part is paid: the list shows all again, not an empty part. */
function pay(number: string): void {
  last.value = { number, age: age.value }
  paid.value = [...paid.value, number]
  if (shown.value.length === 0) age.value = null
}
const list = useTemplateRef<HTMLElement>('list')
/** The button goes with what it undid: the keyboard goes on at the invoice that is back. */
function undo(): void {
  const { number } = last.value!
  paid.value = paid.value.filter(other => other !== number)
  age.value = last.value!.age
  last.value = undefined
  void nextTick(() => goOnAt([...list.value!.querySelectorAll('tbody tr')][shown.value.findIndex(invoice => invoice.number === number)]))
}
const shown = computed(() => left.value.filter(invoice => age.value === null || invoice.age === age.value))
const columns: TableColumn[] = [{ key: 'number', label: 'Invoice' }, { key: 'customer', label: 'Customer', wrap: true }, { key: 'due', label: 'Due' }, { key: 'open', label: 'Open', align: 'end' }]

const storage: SharePart[] = [
  { key: 'drawings', label: 'Drawings', value: 148.2 }, { key: 'photos', label: 'Photos', value: 61.4 },
  { key: 'contracts', label: 'Contracts', value: 12.9 }, { key: 'mail', label: 'Mail', value: 7.6 }, { key: 'scans', label: 'Scans', value: 0.8 },
]
const teams = [
  { name: 'Firmware', open: 14, review: 3, done: 16 }, { name: 'Hardware', open: 9, review: 1, done: 11 }, { name: 'App', open: 5, review: 0, done: 11 },
]
const states = (team: (typeof teams)[number]): SharePart[] => [{ key: 'done', label: 'Done', value: team.done, tone: 'success' }, { key: 'review', label: 'In review', value: team.review, tone: 'info' }, { key: 'open', label: 'Open', value: team.open, tone: 'neutral' }]
const faults: SharePart[] = [{ key: 'minor', label: 'Minor', value: 18 }, { key: 'major', label: 'Major', value: 5 }, { key: 'stop', label: 'Line stopped', value: 0 }]
/** Two reads that failed, one of them of numbers that were there before. Retry gets them after a moment. */
const reads = ref<Record<'first' | 'later', 'failed' | 'trying' | 'done'>>({ first: 'failed', later: 'failed' })
function again(read: 'first' | 'later'): void {
  reads.value[read] = 'trying'
  setTimeout(() => { reads.value[read] = 'done' }, 900)
}
const teamColumns: TableColumn[] = [{ key: 'name', label: 'Team' }, { key: 'work', label: 'Done, in review, open', width: '45%' }, { key: 'done', label: 'Done', align: 'end', phone: 'detail' }, { key: 'review', label: 'In review', align: 'end', phone: 'detail' }, { key: 'open', label: 'Open', align: 'end', phone: 'detail' }]
</script>

<template>
  <section>
    <h2>Who owes us, and since when</h2>
    <div ref="list" class="stack">
      <p>{{ late.length === 0 ? 'Nobody is late.' : `${late.length === 1 ? 'One invoice is' : `${late.length} invoices are`} late, ${euro(late.reduce((sum, { open }) => sum + open, 0))} in all.` }}</p>
      <ShareBar v-model="age" label="Open invoices" total :parts="ages" :format="euro" ordered />
      <div class="listed">
        <h3>{{ listed }}</h3>
        <p role="status"><template v-if="last">{{ last.number }} is paid. <Button size="sm" variant="ghost" data-action="undo" @click="undo">Undo</Button></template></p>
      </div>
      <Table :columns="columns" :rows="shown" row-key="number" :caption="listed">
        <template #cell-open="{ row }">{{ euro(row.open) }}</template>
        <template #actions="{ row }"><Button size="sm" variant="ghost" data-action="markPaid" :aria-label="`Mark as paid, ${row.number}`" @click="pay(row.number)">Mark as paid</Button></template>
        <template #empty>{{ left.length === 0 ? 'Every invoice is paid.' : 'Nothing is open here.' }} <Button v-if="left.length > 0" size="sm" @click="age = null">Show all</Button></template>
      </Table>
    </div>
  </section>
  <section>
    <h2>What fills the archive</h2>
    <ShareBar label="Files" total :parts="storage" :format="gigabytes" />
  </section>
  <section>
    <h2>How far each team is</h2>
    <Table :columns="teamColumns" :rows="teams" row-key="name" caption="Work by team">
      <template #cell-work="{ row }"><ShareBar show="bar" :label="row.name" :parts="states(row)" /></template>
    </Table>
  </section>
  <section>
    <h2>Zero, a credit, and one that is not known yet</h2>
    <div class="grid">
      <ShareBar label="Paid by" :parts="[{ key: 'transfer', label: 'Bank transfer', value: 412 }]" />
      <ShareBar label="Reported faults" :parts="faults" />
      <ShareBar label="Balance by customer" :format="euro" :parts="[{ key: 'a', label: 'Lindqvist Boats', value: 5120.4 }, { key: 'b', label: 'Bo Li Ceramics', value: 1890 }, { key: 'c', label: 'Hansen Roofing', value: -240.5 }]" />
      <ShareBar label="Energy by hall" :parts="[{ key: '1', label: 'Hall 1', value: 8210 }, { key: '2', label: 'Hall 2', value: 6034 }, { key: '3', label: 'Hall 3', value: null }]" />
    </div>
  </section>
  <section>
    <h2>Loading, nothing there, not answered</h2>
    <div class="grid">
      <ShareBar label="Open invoices" total :parts="[]" loading />
      <ShareBar label="Open invoices" :parts="[]"><template #empty>Nobody owes you anything.</template></ShareBar>
      <ShareBar label="Reported faults" :parts="reads.first === 'done' ? faults : []" :loading="reads.first === 'trying'" :error="reads.first === 'done' ? undefined : 'The faults could not be read.'" @retry="again('first')" />
      <ShareBar label="Reported faults" :parts="faults" :loading="reads.later === 'trying'" :error="reads.later === 'done' ? undefined : 'Not updated since 08:52.'" @retry="again('later')" />
    </div>
  </section>
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-5); }
.stack p, .stack h3 { margin: 0; }
.listed { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; column-gap: var(--ui-space-4); min-height: var(--ui-control-h-sm); margin-block-end: calc(-1 * var(--ui-space-3)); font-size: var(--ui-text-sm); }
.stack h3 { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 26rem), 1fr)); gap: var(--ui-space-8); }
</style>
