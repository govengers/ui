<script setup lang="ts">
// Closing a cycle writes its figures down and sends what is open on: ticked to the next cycle, the
// rest to the backlog. All of them are ticked, and the bar says whether the next cycle can take them, and
// for whom of the team it cannot: a cycle with a day to spare can still have three people with too much.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import { formatNumber } from '../../../../../ui/format'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import { daysOf } from '../rules/issues'
import { roomIn, withChanges } from '../rules/load'
import type { CyclePage } from '../server/reads'
import { useWords } from '../words'
import { live } from '../world'
import { useIssueItems } from './rows'

const props = defineProps<{ page: CyclePage }>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ closed: [next: number] }>()
const { t, locale } = useI18n()
const words = useWords()
const { closeCycle } = useCommands()
const itemOf = useIssueItems()
const { firstNameOf } = useDirectory()
const load = useLive(live.workload)

/** The unticked ones: what somebody else puts into the cycle while one looks goes on like the others. */
const stays = ref<readonly string[]>([])
watch(open, (now) => { if (now) stays.value = [] })
const goes = computed({
  get: () => props.page.open.map(({ id }) => id).filter((id) => !stays.value.includes(id)),
  set: (ids) => { stays.value = props.page.open.map(({ id }) => id).filter((id) => !ids.includes(id)) },
})
const report = computed(() => props.page.report)
const next = computed(() => props.page.next ?? { number: report.value.number + 1, scope: 0, capacity: report.value.capacity, week: undefined, usual: null })
const days = computed(() => daysOf(props.page.open.filter(({ id }) => goes.value.includes(id))))
const spare = computed(() => next.value.capacity - next.value.scope - days.value)
/** Who has more than fits in the next cycle once these are in it. */
const crowded = computed(() => {
  const { week, number } = next.value
  if (load.data.value === undefined || week === undefined) return []
  return roomIn(withChanges(load.data.value, props.page.open.map(({ id, assignee }) => ({ issue: id, person: assignee, week: goes.value.includes(id) ? week : null }))), number).filter(({ days, free }) => days > free)
})
const note = computed(() => {
  const fits = spare.value < 0 ? [] : [spare.value === 0 ? t('projects.cycle.exact') : t('projects.cycle.spare', { days: words.days(spare.value) }, spare.value === 1 ? 1 : 2)]
  const { scope, usual } = next.value
  // The people have the days, and yet no cycle has got that much done.
  const more = usual !== null && spare.value >= 0 && scope + days.value > usual ? [t('projects.cycle.usual', { days: words.days(usual) })] : []
  const names = crowded.value.map(({ person, days, free }) => t('projects.cycle.of', { name: firstNameOf(person.id), days: formatNumber(days, locale.value), free: formatNumber(free, locale.value) }))
  const people = load.data.value === undefined && load.error.value ? [t('projects.cycle.crowdedUnread')] : names.length === 0 ? [] : [t('projects.cycle.tooMuch', { names: new Intl.ListFormat(locale.value).format(names) })]
  return [...fits, ...more, ...people].join(' ') || undefined
})
const title = computed(() => {
  const n = props.page.open.length
  return n === 0 ? t('projects.cycle.closeAskDone', { number: report.value.number }) : t('projects.cycle.closeAsk', { number: report.value.number, issues: t('projects.issues', { n }, n) }, n)
})
const text = computed(() => {
  const { done, scope } = report.value
  return props.page.open.length === 0
    ? t('projects.cycle.closeTextDone', { scope: words.days(scope), next: next.value.number })
    : t('projects.cycle.closeText', { done: formatNumber(done, locale.value), scope: words.ofDays(scope), next: next.value.number })
})
const items = computed(() => props.page.open.map((issue: Issue) => itemOf(issue)))

const { submit, busy, error } = useSubmit(async () => {
  const answer = await closeCycle({ id: String(report.value.number), number: report.value.number }, props.page.open.map(({ id }) => id).filter((id) => stays.value.includes(id)), { onFailure: 'throw' })
  open.value = false
  if (answer !== undefined) emit('closed', (answer as unknown as { cycle: number }).cycle)
})
</script>

<template>
  <Dialog v-model="open" :title="title" :description="text" :busy="busy" :error="error">
    <ItemList v-if="items.length > 0" v-model:selected="goes" class="leftover" :label="t('projects.cycle.closeTable', { number: report.number })" :items="items" selectable="only" :follow="false" />
    <template #actions="{ close }">
      <Meter v-if="items.length > 0" class="takes" :label="t('projects.cycle.other', { number: next.number })" :value="next.scope" :limit="next.capacity" :preview="next.scope + days" :unit="words.unit" :note="note" />
      <Button @click="close">{{ t('projects.cycle.closeCancel') }}</Button>
      <Button variant="primary" data-action="closeCycle" :loading="busy" @click="submit">{{ t('projects.cycle.close') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
/* The rows stand on the edge of the words above them, their ground a little past it. */
.leftover { --ui-list-p: 0px; --ui-list-out: calc(var(--ui-item-inset) + var(--ui-space-2)); --ui-list-ground: var(--ui-raised); }
.takes { flex: 1 0 100%; }
/* There the last action stands on top, and the bar over both. */
@media (max-width: 48rem) { .takes { order: 1; } }
</style>
