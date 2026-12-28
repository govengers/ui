<script setup lang="ts">
// The plan of a run as a checklist. What has not begun can be moved, taken out and put back, and a step
// can be added. On a phone it is one line that opens.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import type { PlanEdit } from '../commands/run'
import type { PlanStep, Run } from '../model'

const props = defineProps<{ run: Run; works: boolean; onEdit: (edit: PlanEdit) => Promise<boolean> }>()
const { t } = useI18n()
const counted = computed(() => props.run.plan.filter((step) => step.state !== 'dropped'))
const done = computed(() => counted.value.filter((step) => step.state === 'done').length)
const current = computed(() => props.run.plan.find((step) => step.state === 'doing'))
const icons = { done: 'check', doing: 'circle-dot', open: 'circle-dashed', dropped: 'minus' } as const

const isFree = (step: PlanStep | undefined): boolean => step !== undefined && (step.state === 'open' || step.state === 'dropped')
function itemsFor(step: PlanStep, place: number): MenuItem[] {
  const { id, plan } = props.run
  if (step.state === 'dropped') return [{ label: t('agents.run.plan.back'), icon: 'undo-2', action: 'editPlan', run: () => void props.onEdit({ run: id, take: step.id }) }]
  return [
    ...(isFree(plan[place - 1]) ? [{ label: t('agents.run.plan.up'), icon: 'arrow-up' as const, action: 'editPlan', run: () => void props.onEdit({ run: id, move: step.id, by: -1 }) }] : []),
    ...(isFree(plan[place + 1]) ? [{ label: t('agents.run.plan.down'), icon: 'arrow-down' as const, action: 'editPlan', run: () => void props.onEdit({ run: id, move: step.id, by: 1 }) }] : []),
    { label: t('agents.run.plan.out'), icon: 'minus', action: 'editPlan', run: () => void props.onEdit({ run: id, drop: step.id }) },
  ]
}

const adding = ref(false)
const text = ref('')
const form = useTemplateRef<HTMLFormElement>('form')
async function open(): Promise<void> {
  adding.value = true
  await nextTick()
  form.value?.querySelector('input')?.focus()
}
async function add(): Promise<void> {
  if (text.value.trim() !== '' && !(await props.onEdit({ run: props.run.id, add: text.value }))) return
  text.value = ''
  adding.value = false
}
const wide = matchMedia('(min-width: 64rem)').matches
</script>

<template>
  <details class="plan" :open="wide">
    <summary><h2>{{ t('agents.desk.run.plan') }}</h2><span class="count">{{ t('agents.desk.of', { done, of: counted.length }) }}</span><span v-if="current" class="current">{{ current.text }}</span><Icon name="chevron-down" size="sm" /></summary>
    <TransitionGroup tag="ol" name="ui-list">
      <li v-for="(step, place) in run.plan" :key="step.id" :data-state="step.state">
        <Icon :name="icons[step.state]" size="sm" :label="t(`agents.run.plan.${step.state}`)" />
        <span>{{ step.text }}</span>
        <Menu v-if="works && isFree(step)" :items="itemsFor(step, place)" :label="t('agents.run.plan.change', { step: step.text })" />
      </li>
    </TransitionGroup>
    <template v-if="works">
      <form v-if="adding" ref="form" novalidate @submit.prevent="add" @keydown.esc.stop="adding = false">
        <Input v-model="text" name="step" size="sm" autocomplete="off" :aria-label="t('agents.run.plan.new')" :placeholder="t('agents.run.plan.new')" />
        <Button type="submit" size="sm" data-action="editPlan">{{ t('agents.run.plan.add') }}</Button>
      </form>
      <Button v-else variant="ghost" size="sm" @click="open"><template #icon><Icon name="plus" /></template>{{ t('agents.run.plan.addStep') }}</Button>
    </template>
  </details>
</template>

<style scoped>
summary { display: flex; align-items: center; gap: var(--ui-space-3); list-style: none; cursor: pointer; font-size: var(--ui-text-sm); }
summary > .ui-icon { margin-inline-start: auto; }
details[open] > summary > .ui-icon { rotate: 180deg; }
details[open] .current { display: none; }
h2 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.count { color: var(--ui-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.current { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
ol { position: relative; margin: var(--ui-space-2) 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-2); min-block-size: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
li[data-state="done"], li[data-state="dropped"] { color: var(--ui-muted); }
li[data-state="dropped"] > span { text-decoration: line-through; }
li[data-state="doing"] { font-weight: var(--ui-weight-medium); }
li[data-state="doing"] > .ui-icon { color: var(--ui-info); }
form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2); }
/* Beside the activity it always stands open: the head is a heading then, not a switch. */
@media (min-width: 64rem) { summary { pointer-events: none; } summary > .ui-icon { display: none; } }
</style>
