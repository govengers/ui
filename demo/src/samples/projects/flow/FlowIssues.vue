<script setup lang="ts">
// Below the bars: what is open for longer than 85 of 100 took, the oldest first, and what holds it up; all that
// is open while too few are finished to say what takes long.
// With a bar chosen it is the issues of that bar, with how much was planned for them.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import ItemList, { type ItemGroup, type ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { useDirectory } from '../directory'
import { useOpening } from '../issue/opening'
import type { Issue } from '../model'
import { isOpen } from '../rules/issues'
import { formatNumber } from '../../../../../ui/format'
import type { FlowReport } from '../rules/pace'
import { useWords } from '../words'

const props = defineProps<{ flow: FlowReport | undefined; team: string }>()
/** The key of the chosen bar. */
const days = defineModel<string | null>('days', { required: true })
const { t, locale } = useI18n()
const { firstNameOf } = useDirectory()
const words = useWords()
const { open, to, shows } = useOpening()

function rowOf(issue: Issue): ListItem {
  const { id, title, assignee, status, age, finished, estimate, waitsFor, reviewer } = issue
  const row = { id, title, text: [id, firstNameOf(assignee)].filter(Boolean).join(', '), to: to(id) }
  if (!isOpen(issue)) return { ...row, end: words.day(finished!), note: estimate === null ? undefined : t('projects.flow.planned', { days: words.days(estimate) }) }
  return {
    ...row, end: words.days(age ?? 0), tone: waitsFor.length > 0 ? 'warning' : undefined,
    note: waitsFor.length > 0 ? t('projects.cycle.waits', { others: waitsFor.join(', ') }) : status === 'review' && reviewer ? t('projects.flow.review', { name: firstNameOf(reviewer) }) : t('projects.flow.doing'),
  }
}
const bar = computed(() => props.flow?.spread.find((each) => String(each.days) === days.value))
const groups = computed((): ItemGroup[] => (bar.value === undefined ? [{ id: 'late', label: '', items: (props.flow?.late ?? []).map(rowOf) }] : [
  { id: 'open', label: t('projects.flow.open'), items: bar.value.running.map(rowOf) },
  { id: 'finished', label: t('projects.flow.counted'), items: bar.value.finished.map(rowOf) },
]))
const list = useTemplateRef<{ focus: (id: string) => void }>('list')
shows({ ids: () => groups.value.flatMap(({ items }) => items.map(({ id }) => id)), focus: (id) => list.value?.focus(id) })
const most = computed(() => props.flow?.most ?? null)
const title = computed(() => (props.flow === undefined ? t('projects.flow.back') : days.value !== null ? t('projects.flow.took', { days: words.ofDays(Number(days.value)) }) : most.value === null ? t('projects.flow.open') : t('projects.flow.late', { days: words.ofDays(most.value) })))
const about = computed(() => (props.flow === undefined || days.value !== null || most.value === null ? undefined : t('projects.flow.lateText', { done: formatNumber(props.flow.within, locale.value), of: formatNumber(props.flow.finished, locale.value) })))
</script>

<template>
  <Card v-if="flow === undefined || most !== null || days !== null || flow.late.length > 0" class="issues" flush :title="title" :description="about">
    <template v-if="days !== null" #actions><Button size="sm" variant="ghost" @click="days = null">{{ t(most === null ? 'projects.flow.open' : 'projects.flow.back') }}</Button></template>
    <ItemList ref="list" :label="title" :groups="groups" :of="`${team} ${days}`" :loading="flow === undefined" :loading-rows="3" :model-value="open" :follow="false">
      <template #empty>{{ days === null ? t('projects.flow.lateNone') : t('projects.flow.tookNone', { days: words.days(Number(days)) }) }}</template>
    </ItemList>
  </Card>
</template>
