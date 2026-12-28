<script setup lang="ts">
// Another slot for what is booked with somebody outside. It costs money and moves what comes after, so
// both are said before anybody presses.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import { formatCurrency } from '../../../../../ui/format'
import { useSubmit } from '../../../../../ui/submit'
import { useCommands } from '../commands'
import { countWorkdays, endAfter } from '../days'
import type { Phase } from '../model'
import { useWords } from '../words'
import { usePlan } from './plan'

const isOpen = defineModel<boolean>({ default: false })
const props = defineProps<{ phase: Phase | undefined }>()
const { t, locale } = useI18n()
const words = useWords()
const { long, nameOf, steps, follow } = usePlan()
const { movePhase } = useCommands()

const change = computed(() => {
  const { id, start, end, fixed } = props.phase ?? {}
  return id === undefined || fixed?.next === undefined ? undefined : { id, start: fixed.next, end: endAfter(fixed.next, countWorkdays(start!, end!)) }
})
const asked = computed(() => {
  const { name, fixed } = props.phase ?? {}
  return fixed?.next === undefined ? undefined : { title: t('projects.phase.rebookTitle', { phase: name, day: long(fixed.next) }), text: t('projects.phase.rebookText', { why: fixed.why, cost: formatCurrency(fixed.cost, locale.value, fixed.currency), day: long(fixed.next) }) }
})
const rows = computed(() => (change.value ? follow(change.value).dates.map(({ id, start, end }) => ({ id, name: nameOf(id), was: steps.value.find((step) => step.id === id)!, start, end })).sort((left, right) => left.start.localeCompare(right.start)) : []))
const { submit, busy, error } = useSubmit(async () => {
  if (props.phase && change.value) await movePhase(props.phase, { start: change.value.start, end: change.value.end, rebook: true }, { onFailure: 'throw' })
  isOpen.value = false
})
const said = (start: string, end: string): string => (start === end ? words.day(end) : words.span(start, end))
</script>

<template>
  <Dialog v-model="isOpen" :title="asked?.title ?? ''" :busy="busy" :error="error">
    <div class="rebook">
      <p>{{ asked?.text }}</p>
      <table>
        <caption>{{ t('projects.phase.follows') }}</caption>
        <tbody><tr v-for="row in rows" :key="row.id"><th scope="row">{{ row.name }}</th><td>{{ said(row.start, row.end) }}</td><td class="was">{{ t('projects.phase.was', { day: said(row.was.start, row.was.end) }) }}</td></tr></tbody>
      </table>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ phase ? t('projects.phase.keep', { day: long(phase.start) }) : '' }}</Button>
      <Button variant="primary" data-action="movePhase" :loading="busy" @click="submit">{{ phase?.fixed?.next ? t('projects.phase.rebook', { phase: phase.name, day: long(phase.fixed.next) }) : '' }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.rebook { display: grid; gap: var(--ui-space-4); line-height: var(--ui-leading); }
table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
caption { padding-block-end: var(--ui-space-2); font-weight: var(--ui-weight-semibold); text-align: start; }
th, td { padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) 0; border-block-start: var(--ui-border-width) solid var(--ui-divider); font-weight: var(--ui-weight-normal); text-align: start; vertical-align: baseline; }
td { white-space: nowrap; }
.was { padding-inline-end: 0; color: var(--ui-muted); text-align: end; }
</style>
