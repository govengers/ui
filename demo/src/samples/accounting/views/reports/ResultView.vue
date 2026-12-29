<script setup lang="ts">
// Did we earn anything, and if not, what was it? What a month left, what moved it most, how the months
// went, and below it the accounts beside each other, every figure with the way to its entries.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import { useMedia } from '../../../../../../ui/media'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import { useAddress } from '../../parts/address'
import Button from '../../../../../../ui/Button/Button.vue'
import { csvOf, downloadText } from '../../parts/csv'
import { firstMonth, runningMonth } from '../../parts/period'
import { useWords } from '../../parts/words'
import { addMonths } from '../../rules/money'
import { resultChange, resultOf } from '../../rules/result'
import { linkTo } from '../../routes'
import { result } from '../../state/derived'
import { reading } from '../../state/start'
import { useMissing } from './missing'
import Months from './Months.vue'
import ResultTable from './ResultTable.vue'
import { useResultRows } from './result'

const props = defineProps<{ month: string }>()
const emit = defineEmits<{ month: [to: string] }>()
const { t } = useI18n()
const { money, account, month: nameOf } = useWords()

const loading = computed(() => reading.value === 'loading')
const running = computed(() => props.month === runningMonth())
const { rows, sums, choice } = useResultRows(() => props.month)

// ---- What moved it ----
const before = computed(() => addMonths(props.month, -1))
/** The account that changed most in the direction of the result, and what stood against it in a loss; a month that is still running is held against nothing. */
const drivers = computed(() => (loading.value || running.value || before.value < firstMonth() ? [] : resultChange(result.value, props.month).drivers).map(({ no, change }) => {
  const income = no.startsWith('8')
  return { no, text: t(`accounting.reports.driver.${change > 0 === income ? 'more' : 'less'}${income ? 'From' : 'For'}`, { amount: money(Math.abs(change)) }) }
}))
const driver = computed(() => drivers.value[0]?.no)
/** Until somebody opens or closes a group the one that explains the month stands open. */
const itself = 'itself'
const at = useAddress('reports', { open: itself })
const opened = computed({
  get: () => (at.open === itself ? [rows.value.find(({ children }) => children?.some(({ no }) => no === driver.value))?.key ?? 'Revenue'] : at.open === '' ? [] : at.open.split('.')),
  set: (keys) => { at.open = keys.join('.') },
})

// ---- What is not in it yet ----
const missing = useMissing(() => props.month)
/** The year so far holds the months before this one, and what those still miss. */
const yearly = computed(() => (missing.value && missing.value.months > 0 ? t(`accounting.reports.missing.${missing.value.text ? 'earlierToo' : 'earlier'}`, { months: missing.value.earlier, total: choice.all.value.find(({ key }) => key === 'total')?.label ?? '' }, missing.value.months) : ''))

const phone = useMedia('(max-width: 39.99rem)')
const nothing = computed(() => !loading.value && rows.value.length === 0)
const absent = ref<string[]>([])

defineExpose({
  /** Which columns stand there, and which have no room: the button for it is in the head of the page. */
  choice, absent, nothing,
  save: () => {
    const columns = choice.shown.value
    const line = (no: string, name: string, figures: Record<string, number | undefined>) => [no, name, ...columns.filter(({ key }) => key !== 'name').map(({ key }) => (key === 'share' ? Math.round((figures[key] ?? 0) * 10_000) || 0 : figures[key]))]
    downloadText(t('accounting.reports.file.result', { month: props.month }), csvOf([
      [t('accounting.reports.column.no'), t('accounting.reports.column.name'), ...columns.filter(({ key }) => key !== 'name').map(({ label }) => label)],
      ...rows.value.flatMap((group) => [line('', group.name, group.figures), ...(group.children ?? []).map((row) => line(row.no ?? '', row.name.replace(/^\d+ /, ''), row.figures))]),
      line('', t('accounting.reports.result'), sums.value.figures),
    ]))
  },
})
</script>

<template>
  <EmptyState v-if="nothing" kind="first-use" :title="t('accounting.reports.none.title', { month: nameOf(month) })" :description="t('accounting.reports.none.text')" />
  <template v-else>
    <Banner v-if="missing" variant="warning" live="off">
      {{ [missing.text, yearly].filter(Boolean).join(' ') }}
      <template #action><Button v-for="wait in missing.waits" :key="wait.action" size="sm" :to="wait.to">{{ wait.action }}</Button></template>
    </Banner>

    <Months
      :period="month" :label="t(running ? 'accounting.reports.leftSoFar' : 'accounting.reports.left', { month: nameOf(month) })" :value="sums.figures.month ?? 0" :of="(id) => resultOf(result, id)"
      :chart="t('accounting.reports.chart', { year: month.slice(0, 4) })" :loading="loading" @month="emit('month', $event)"
    >
      <p v-for="each in drivers" :key="each.no" class="driver"><RouterLink :to="linkTo('reports.account', { no: each.no }, { period: month })">{{ account(each.no) }}</RouterLink> {{ each.text }}</p>
    </Months>

    <p v-if="phone && sums.figures.change !== undefined && !loading" class="legend" aria-hidden="true">{{ t('accounting.reports.legend', { month: nameOf(month), before: nameOf(before) }) }}</p>
    <ResultTable v-model:opened="opened" :month="month" :columns="choice.shown.value" :rows="rows" :sums="sums" :driver="driver" :loading="loading" @absent="absent = $event" />
  </template>
</template>

<style scoped>
.legend { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.driver { margin: 0; color: var(--ui-ink-2); text-wrap: pretty; }
</style>
