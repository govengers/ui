<script setup lang="ts">
// The VAT return of one month: what there is to pay, the form with everything behind each figure, and
// beside it what to look at before it goes out. Whoever comes back from settling something sees what
// that changed.
import { computed, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Figure from '../../../../../ui/Figure/Figure.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import PeriodPicker from '../../../../../ui/blocks/PeriodPicker/PeriodPicker.vue'
import { isPeriod, kindOf } from '../../../../../ui/blocks/PeriodPicker/period'
import { useMedia } from '../../../../../ui/media'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Switch from '../../../../../ui/Switch/Switch.vue'
import { stopOf } from '../../../../../ui/Table/useRowFocus'
import { useAddress } from '../parts/address'
import EntryDrawer from '../parts/EntryDrawer.vue'
import { firstMonth, runningMonth, usePeriodMarks, workingMonth } from '../parts/period'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { addMonths } from '../rules/money'
import { entriesBehind, vatDueOf, wholeForm } from '../rules/vat'
import { books, today } from '../state/books'
import { entries, figuresOf } from '../state/derived'
import { looksAt } from '../state/filing'
import { useArrival } from '../state/seen'
import { reading } from '../state/start'
import { changedSince } from '../commands/vat'
import { offerVatActs } from '../acts/agent'
import { useChecks } from './vat/checks'
import FilingPanel from './vat/FilingPanel.vue'
import FormTable from './vat/FormTable.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { date, weekday, money, month: nameOf, monthYear } = useWords()
const checksOf = useChecks()
const marks = usePeriodMarks()

const loading = computed(() => reading.value === 'loading')
const asked = computed(() => String(route.params['month'] ?? ''))
const month = computed(() => (isPeriod(asked.value) && kindOf(asked.value) === 'month' ? asked.value : workingMonth()))
/** There are books for it: neither before they start nor a month that has not begun. */
const known = computed(() => loading.value || (month.value >= firstMonth() && month.value <= runningMonth()))
const at = useAddress('vat', { open: '', entry: '', blank: '' }, { key: 'entry' })
const opened = computed({ get: () => (at.open === '' ? [] : at.open.split('.')), set: (lines) => { at.open = lines.join('.') } })
const go = (to: string): void => void router.push({ name: 'vat', params: { month: to }, query: { ...route.query, entry: undefined } })

const { shown, since } = useArrival(() => month.value, () => ({ figures: figuresOf(month.value), checks: checksOf(month.value) }))
const figures = computed(() => shown.value.figures)
const due = computed(() => figures.value['83'] ?? 0)
const period = computed(() => books.periods[month.value])
const running = computed(() => month.value >= runningMonth())
const nothing = computed(() => !loading.value && ['37', '66', '61', '67', '41'].every((field) => !figures.value[field]))
const sent = computed(() => (period.value?.state === 'filed' && changedSince(month.value).length > 0 ? period.value.figures : undefined))

/** The return is out and the day the money moves is behind us. */
const settled = computed(() => period.value?.state === 'filed' && sent.value === undefined && vatDueOf(month.value) < today())
const lead = computed(() => t(`accounting.vat.lead.${due.value < 0 ? (running.value ? 'soFarBack' : settled.value ? 'cameBack' : 'back') : running.value ? 'soFar' : due.value === 0 ? 'nothing' : settled.value ? 'paid' : 'pay'}`))
/** What a month is compared with: the one before, as it was sent. */
const before = computed(() => books.periods[addMonths(month.value, -1)]?.figures?.['83'])
const compare = computed(() => (before.value === undefined || running.value ? undefined : { value: before.value, label: t('accounting.vat.lead.before', { month: nameOf(addMonths(month.value, -1)) }) }))

/** The entries behind the open lines, in the order they stand there: the steps of the drawer. */
const ids = computed(() => {
  const open = wholeForm.filter(({ line }) => opened.value.includes(line)).flatMap((line) => entriesBehind(entries.value, month.value, line).map(({ entry }) => entry.id))
  return open.includes(at.entry) || at.entry === '' ? [...new Set(open)] : [at.entry]
})

/** After J and K the focus goes to the entry that was open last, not to the one it began with. */
const room = useTemplateRef<HTMLElement>('room')
let last = ''
watch(() => at.entry, (id) => { if (id !== '') last = id })
function closed(): void {
  const from = document.activeElement?.closest<HTMLElement>('[data-kind="entry"]')
  if (!from || from.dataset['key']?.endsWith(`:${last}`)) return
  const line = room.value?.querySelector<HTMLElement>(`[data-kind="entry"][data-key$=":${CSS.escape(last)}"]`)
  if (line) stopOf(line)?.focus()
}

const narrow = useMedia('(max-width: 39.99rem)')
const picker = useTemplateRef('picker')
const panel = useTemplateRef('panel')
useShortcuts(() => t('accounting.vat.keys.group'), () => [
  { keys: 'shift+arrowleft', label: t('accounting.vat.keys.previous'), run: () => picker.value?.step(-1) },
  { keys: 'shift+arrowright', label: t('accounting.vat.keys.next'), run: () => picker.value?.step(1) },
  { keys: 'mod+enter', label: t('accounting.vat.keys.file'), run: () => void panel.value?.send(), when: known.value && panel.value?.offer !== undefined },
])
offerVatActs()
watch(month, (now) => { looksAt.value = now }, { immediate: true })
onBeforeUnmount(() => { looksAt.value = undefined })
</script>

<template>
  <Page data-page="vat.return" :data-month="month" :data-title="`${t('accounting.title.vat')}, ${monthYear(month)}`">
    <PageHeader :title="t('accounting.title.vat')" :loading="loading && 'subtitle'" :subtitle="known && !loading && period ? period.state === 'filed' ? t('accounting.vat.marks.filed', { date: date(period.filedAt ?? '') }) : t('accounting.vat.due', { day: weekday(vatDueOf(month)), date: date(vatDueOf(month)) }) : undefined">
      <template #actions><PeriodPicker ref="picker" :model-value="month" :kinds="['month']" :marks="marks" :min="firstMonth()" :max="runningMonth()" :label="t('accounting.vat.picker')" @update:model-value="go($event)" /></template>
    </PageHeader>
    <ReadFailed />

    <EmptyState v-if="!known" :title="t('accounting.vat.outside.title', { month: monthYear(month) })" :description="month < firstMonth() ? t('accounting.vat.outside.before', { month: monthYear(firstMonth()) }) : t('accounting.vat.outside.after', { month: monthYear(month) })">
      <template #action><Button @click="go(workingMonth())">{{ t('accounting.vat.outside.to', { month: monthYear(workingMonth()) }) }}</Button></template>
    </EmptyState>
    <div v-else ref="room" class="room"><div class="return">
      <Figure :key="month" class="lead" size="lg" :label="lead" :value="Math.abs(due)" :format="money" :compare="compare" :loading="loading" />
      <FilingPanel ref="panel" class="panel" :month="month" :checks="shown.checks" :loading="loading" :bare="narrow" @entry="at.entry = $event" />
      <EmptyState v-if="nothing" class="form" kind="first-use" :title="t(running ? 'accounting.vat.none.title' : 'accounting.vat.none.still', { month: nameOf(month) })" :description="t(running ? 'accounting.vat.none.text' : 'accounting.vat.none.due')" />
      <div v-else class="form">
        <FormTable v-model:opened="opened" :month="month" :figures="figures" :since="period?.state === 'open' ? since.figures : figures" :sent="sent" :blank="at.blank === '1'" :loading="loading" @entry="at.entry = $event" />
        <Switch :model-value="at.blank === '1'" name="blank" class="blank" size="sm" :label="t('accounting.vat.blank')" @update:model-value="at.blank = $event ? '1' : ''" />
      </div>
    </div></div>
    <ActionBar v-if="narrow && panel?.offer"><Button class="whole" :variant="panel.ready ? 'primary' : 'secondary'" data-opens="fileReturn" @click="panel?.send()">{{ panel?.offer }}</Button></ActionBar>
    <EntryDrawer v-model="at.entry" :ids="ids" @close="closed()" />
  </Page>
</template>

<style scoped>
.room { container-type: inline-size; }
.return { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); align-items: start; }
.whole { flex: 1; }
.form { display: grid; gap: var(--ui-space-3); min-width: 0; }
/* The form beside what there is to do; without room for both the work comes first and the form after it. */
@container (min-width: 60rem) {
  .return { grid-template-columns: minmax(0, 1fr) 23rem; column-gap: var(--ui-space-6); }
  .panel { grid-area: 1 / 2 / 3; padding-inline-start: var(--ui-space-6); border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
}
/* On paper stands the form; what there is to do stays on the screen. */
@media print { .return { grid-template-columns: minmax(0, 1fr); } .panel, .blank { display: none; } }
</style>
