<script setup lang="ts">
// What stands beside the form, in the order of the work: what to look at first, the one button, how far
// it is on its way, and the receipt. A month that is still running says from when on it can be filed,
// one that changed after it was filed offers the corrected return.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import Checklist from '../../../../../../ui/blocks/Checklist/Checklist.vue'
import { standing, type Check } from '../../../../../../ui/blocks/Checklist/checklist'
import DescriptionList, { type Description } from '../../../../../../ui/DescriptionList/DescriptionList.vue'
import { useConfirm } from '../../../../../../ui/Dialog/confirm'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import JobProgress from '../../../../../../ui/blocks/JobProgress/JobProgress.vue'
import { toast } from '../../../../../../ui/Toast/toast'
import { useVatActs } from '../../acts/vat'
import { changedSince } from '../../commands/vat'
import { runningMonth } from '../../parts/period'
import { useEntries } from '../../parts/entries'
import { useWords } from '../../parts/words'
import { addMonths, sum } from '../../rules/money'
import { billGross } from '../../rules/posting'
import { isOfTax } from '../../rules/ledger'
import { taxMonthOf, vatDueOf } from '../../rules/vat'
import type { SentReturn } from '../../rules/types'
import { linkTo } from '../../routes'
import { books, today } from '../../state/books'
import { entries, figuresOf } from '../../state/derived'
import { filing } from '../../state/filing'
import { askedIn, uncheckedIn } from './checks'
import { isImported, useProtocol } from './protocol'
import SentReturns from './SentReturns.vue'

const props = defineProps<{
  month: string
  checks: readonly Check[]
  loading: boolean
  /** The button stands in the bar of a phone. */
  bare: boolean
}>()
const emit = defineEmits<{ entry: [id: string] }>()
const { t } = useI18n()
const { money, date, time, month: nameOf, monthYear, weekday, person } = useWords()
const { fileReturn, correctReturn } = useVatActs()
const { title } = useEntries()
const protocol = useProtocol()
const confirm = useConfirm()

const period = computed(() => books.periods[props.month])
const figures = computed(() => figuresOf(props.month))
const told = computed(() => JSON.stringify(figures.value))
const due = computed(() => figures.value['83'] ?? 0)
const running = computed(() => props.month >= runningMonth())
const changed = computed(() => period.value?.state === 'filed' && changedSince(props.month).length > 0)
/** What was reversed since the last return went out, and by how much each of them changes what is to be paid. */
const reversed = computed(() => (!changed.value ? [] : entries.value.filter((entry) => entry.reverses !== undefined && taxMonthOf(entry) === props.month && !period.value?.late?.includes(entry.id)).flatMap((entry) => {
  const before = books.entries[entry.reverses!]
  const after = entries.value.filter(({ id, of, source }) => id === entry.id || (source === 'correction' && of === entry.of))
  return before === undefined ? [] : [{ id: before.id, title: title(before), change: 0 - sum(after.flatMap(({ postings }) => postings.filter(({ no }) => isOfTax(no)).map(({ amount }) => amount))) }]
})))
/** On its way, or it did not get through. That one goes out again as it was; with other figures by now it is a new one, to look at and say yes to. */
const mine = computed(() => {
  const own = filing.value?.month === props.month ? filing.value : undefined
  return own?.job.status === 'failed' && (told.value !== JSON.stringify(own.figures) || standing(props.checks).blocking.length > 0) ? undefined : own
})
/** Before the first return, and before a corrected one. */
const asks = computed(() => !running.value && !mine.value && (period.value?.state === 'open' || changed.value))

// What a person says and nobody can compute. It holds for the figures they saw: with others they say it again.
const sure = ref(false)
watch([() => props.month, told], () => { sure.value = false })
const all = computed((): Check[] => [...(changed.value ? props.checks.filter(({ key, state }) => key.startsWith('question') || state === 'failed') : props.checks), { key: 'mine', state: sure.value ? 'done' : 'open', label: t('accounting.vat.check.mine'), manual: true }])
/** The one button leads as soon as nothing is in the way; until then what is missing does. */
const ready = computed(() => standing(all.value).blocking.length === 0)
const list = useTemplateRef('list')
const receipt = useTemplateRef<HTMLElement>('receipt')
const way = useTemplateRef<HTMLElement>('way')

const imported = computed(() => isImported(period.value?.ticket ?? ''))
/** The day the money moves is behind us. */
const settled = computed(() => vatDueOf(props.month) < today())
const last = computed((): SentReturn | undefined => (period.value?.figures === undefined ? undefined : { filedAt: period.value.filedAt ?? '', ticket: period.value.ticket ?? '', figures: period.value.figures }))
const earlier = computed(() => period.value?.earlier ?? [])
const facts = computed((): Description[] => {
  const { filedAt = '', ticket } = period.value ?? {}
  return [
    { key: 'when', label: t('accounting.vat.receipt.when'), value: [date(filedAt), time(filedAt)].filter(Boolean).join(', ') },
    imported.value ? { key: 'ticket', label: t('accounting.vat.receipt.ticket'), value: t('accounting.vat.receipt.imported') } : { key: 'ticket', label: t('accounting.vat.receipt.ticket'), value: ticket ?? null, copy: true },
    ...(due.value === 0 ? [] : [{ key: 'money', label: t(`accounting.vat.receipt.${due.value > 0 ? 'debit' : 'credit'}${settled.value ? 'Done' : ''}`), value: `${money(Math.abs(due.value))}, ${date(vatDueOf(props.month))}` }]),
  ]
})

const question = computed(() => askedIn(props.month).find(({ waits }) => waits !== undefined)?.first.from)
async function send(): Promise<void> {
  if (await list.value?.toFirst()) return
  const { month } = props
  const named = { month: monthYear(month) }
  const without = uncheckedIn(month)
  const money_ = t(`accounting.vat.ask.${due.value > 0 ? 'pay' : due.value < 0 ? 'back' : 'nothing'}`, { amount: money(Math.abs(due.value)), date: date(vatDueOf(month)) })
  const corrects = changed.value
  const seen = `${told.value}${without.map(({ id }) => id).join()}`
  const yes = await confirm({
    title: corrects ? t('accounting.vat.ask.corrected', named) : without.length > 0 ? t('accounting.vat.ask.without', { month: nameOf(month), n: without.length, amount: money(sum(without.map(billGross))) }, without.length) : t('accounting.vat.ask.title', named),
    text: [
      ...(corrects ? [due.value === last.value?.figures['83'] ? t('accounting.vat.ask.same', { amount: money(due.value) }) : t('accounting.vat.ask.late', { now: money(due.value), sent: money(last.value?.figures['83'] ?? 0) })] : [money_, t('accounting.vat.ask.final', { month: nameOf(month) })]),
      ...(question.value && !corrects ? [t('accounting.vat.ask.question', { person: person(question.value) })] : []),
      t('accounting.vat.demo'),
    ].join(' '),
    action: t(corrects ? 'accounting.vat.correct' : 'accounting.vat.file'), call: corrects ? 'correctReturn' : 'fileReturn',
  })
  if (!yes) return
  // Undo in a toast works beside the question: with other figures it is another one, and the tick is gone with them.
  if (month === props.month && seen === `${told.value}${uncheckedIn(month).map(({ id }) => id).join()}`) return go(corrects)
  toast({ message: t('accounting.vat.ask.other', { amount: money(due.value) }), variant: 'warning' })
  await list.value?.toFirst()
}
async function go(corrected: boolean): Promise<void> {
  const { month } = props
  const sent = (corrected ? correctReturn : fileReturn)(month)
  // The button that had the focus is gone: it goes to what stands in its place, and then to the receipt.
  await nextTick()
  way.value?.focus()
  if (!(await sent)) return
  await nextTick()
  // Somebody has gone on, to another month or into the form: the receipt waits for them.
  const held = document.activeElement
  if (month !== props.month || (held && held !== document.body && !way.value?.contains(held))) return
  receipt.value?.focus()
}
defineExpose({ send, ready, /** The words of the one button, while there is something to send. */ offer: computed(() => (asks.value && !props.loading ? t(changed.value ? 'accounting.vat.correct' : 'accounting.vat.file') : undefined)) })
</script>

<template>
  <div class="filing">
    <div v-if="mine" ref="way" class="block" tabindex="-1" :data-failed="mine.job.status === 'failed' || undefined">
      <JobProgress :job="mine.job" :title="t('accounting.vat.job.title', { month: monthYear(month) })">
        <template #failure><Button size="sm" :data-action="mine.corrected ? 'correctReturn' : 'fileReturn'" @click="go(mine.corrected)">{{ t('accounting.vat.retry') }}</Button></template>
      </JobProgress>
    </div>

    <!-- Nothing is left to check of a month that is filed or still runs. -->
    <div v-else-if="loading && !asks" class="block" aria-busy="true"><h2><Skeleton width="10rem" /></h2><Skeleton :lines="4" /></div>

    <div v-else-if="running" class="block">
      <h2>{{ t('accounting.vat.running.title', { month: nameOf(month) }) }}</h2>
      <p>{{ t('accounting.vat.running.text', { from: date(`${addMonths(month, 1)}-01`), day: weekday(vatDueOf(month)), date: date(vatDueOf(month)) }) }}</p>
    </div>

    <template v-else>
      <div v-if="changed" class="block">
        <h2>{{ t('accounting.vat.changed.title', { month: nameOf(month) }) }}</h2>
        <p>{{ t(due === last?.figures['83'] ? 'accounting.vat.changed.same' : 'accounting.vat.changed.text', { amount: money(last?.figures['83'] ?? 0) }) }}</p>
        <section v-if="reversed.length > 0" class="since">
          <h3>{{ t('accounting.vat.changed.since') }}</h3>
          <ul>
            <li v-for="each in reversed" :key="each.id"><button type="button" class="link" @click="emit('entry', each.id)">{{ each.title }}</button><span class="figure">{{ money(each.change, { signed: true }) }}</span></li>
          </ul>
        </section>
      </div>

      <div v-if="asks" class="block">
        <Checklist ref="list" :title="t(changed ? 'accounting.vat.check.gone' : 'accounting.vat.check.title')" :checks="loading ? [] : all" :loading="loading" @tick="(_, done) => { sure = done }" @settle="emit('entry', $event.replace('question:', ''))" />
        <Button v-if="!loading && !bare" class="send" :variant="ready ? 'primary' : 'secondary'" :data-opens="changed ? 'correctReturn' : 'fileReturn'" @click="send()">{{ t(changed ? 'accounting.vat.correct' : 'accounting.vat.file') }}</Button>
      </div>

      <div v-else ref="receipt" class="block receipt" tabindex="-1">
        <h2><Icon name="lock" />{{ t('accounting.vat.receipt.title', { month: nameOf(month) }) }}</h2>
        <p>{{ t(imported ? 'accounting.vat.receipt.totals' : 'accounting.vat.receipt.closed', { month: nameOf(month) }) }}</p>
        <DescriptionList :items="facts" :columns="1" />
        <div v-if="last" class="after">
          <Button @click="protocol(month, last, earlier.length)"><template #icon><Icon name="download" /></template>{{ t('accounting.vat.receipt.protocol') }}</Button>
          <RouterLink v-if="due > 0 && vatDueOf(month) >= today()" :to="linkTo('bills.pay')">{{ t('accounting.vat.receipt.next') }}</RouterLink>
        </div>
      </div>
      <SentReturns v-if="!loading && (changed || earlier.length > 0)" :title="t(changed ? 'accounting.vat.sent.all' : 'accounting.vat.sent.before')" :month="month" :returns="changed && last ? [...earlier, last] : earlier" />
    </template>
  </div>
</template>

<style scoped>
.filing { display: grid; gap: var(--ui-space-6); align-content: start; }
.block { display: grid; gap: var(--ui-space-4); }
.block:focus { outline: none; }
.block > p { margin: 0; color: var(--ui-ink-2); text-wrap: pretty; }
h2 { display: flex; align-items: center; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-lg); text-wrap: balance; }
.since { display: grid; gap: var(--ui-space-2); }
h3 { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.since ul { margin: 0; padding: 0; list-style: none; }
.since li { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ui-space-4); }
.figure { font-family: var(--ui-font-figures); }
.link { all: unset; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .link { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); } }
/* Over the form it is as wide as its words; beside it, and on a phone, as wide as the panel. */
@container (min-width: 40rem) and (max-width: 59.99rem) { .send { justify-self: start; } }
.after { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3) var(--ui-space-5); }
</style>
