<script setup lang="ts">
// Closing a cycle writes its figures down and sends what is open on: ticked to the next cycle, the
// rest to the backlog. All of them are ticked, and the bar says whether the next cycle can take them.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import { formatNumber } from '../../../../../ui/format'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import type { Issue } from '../model'
import { daysOf } from '../rules/issues'
import type { CyclePage } from '../server/reads'
import { useWords } from '../words'
import { useIssueItems } from './rows'

const props = defineProps<{ page: CyclePage }>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ closed: [next: number] }>()
const { t, locale } = useI18n()
const words = useWords()
const { closeCycle } = useCommands()
const itemOf = useIssueItems()

const goes = ref<string[]>([])
watch(open, (now) => { if (now) goes.value = props.page.open.map(({ id }) => id) }, { immediate: true })
const report = computed(() => props.page.report)
const next = computed(() => props.page.next ?? { number: report.value.number + 1, scope: 0, capacity: report.value.capacity })
const days = computed(() => daysOf(props.page.open.filter(({ id }) => goes.value.includes(id))))
const spare = computed(() => next.value.capacity - next.value.scope - days.value)
const note = computed(() => (spare.value < 0 ? undefined : spare.value === 0 ? t('projects.cycle.exact') : t('projects.cycle.spare', { days: words.days(spare.value) })))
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
/** In a dialog a row is only its box: nothing leads away from it. */
const items = computed(() => props.page.open.map((issue: Issue) => ({ ...itemOf(issue), to: undefined })))

const { submit, busy, error } = useSubmit(async () => {
  const answer = await closeCycle({ id: String(report.value.number), number: report.value.number }, props.page.open.map(({ id }) => id).filter((id) => !goes.value.includes(id)), { onFailure: 'throw' })
  open.value = false
  if (answer !== undefined) emit('closed', (answer as unknown as { cycle: number }).cycle)
})
</script>

<template>
  <Dialog v-model="open" :title="title" :description="text" :busy="busy" :error="error">
    <ItemList v-if="items.length > 0" v-model:selected="goes" class="leftover" :label="t('projects.cycle.closeTable', { number: report.number })" :items="items" selectable :follow="false" />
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
