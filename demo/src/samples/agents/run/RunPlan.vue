<script setup lang="ts">
// The plan of a run. What has not begun can be moved, taken out and put back, and a step can be added.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Checklist from '../../../../../ui/blocks/Checklist/Checklist.vue'
import type { Check } from '../../../../../ui/blocks/Checklist/checklist'
import { useAct, type Refused } from '../act'
import type { PlanEdit } from '../commands/run'
import { runMarks } from '../marks'
import type { PlanStep, Run } from '../model'
import { isWorking } from '../rules/runs'
import { useStore } from '../store'

const props = defineProps<{ run: Run; loading: boolean }>()
const { t } = useI18n()
const { act } = useAct()
const { lostSince } = useStore()
const works = computed(() => isWorking(props.run))
/** No turning mark without news. */
const turns = computed(() => works.value && lostSince.value === null)
const refused = ref<Refused | null>(null)
const edit = async (what: PlanEdit): Promise<boolean> => (refused.value = await act('editPlan', what)) === null

/** Where a run stands that does not work: its state in a word, no turning mark. */
const checks = computed(() => props.run.plan.map(({ id, text, state }): Check => ({
  key: id, label: text, state: state === 'doing' ? (turns.value ? 'running' : props.run.state === 'failed' ? 'failed' : 'open') : state === 'dropped' ? 'skipped' : state,
  ...(state === 'doing' && !turns.value ? { text: t(runMarks[props.run.state].word) } : state === 'dropped' ? { text: t('agents.run.plan.dropped') } : {}),
})))

/** What it cannot do without stays in its place, and nothing goes past it. */
const isFree = (step: PlanStep | undefined): boolean => works.value && step !== undefined && step.needed === undefined && (step.state === 'open' || step.state === 'dropped')
function itemsFor(key: string): MenuItem[] {
  const { id, plan } = props.run
  const place = plan.findIndex((step) => step.id === key)
  if (!isFree(plan[place])) return []
  if (plan[place]!.state === 'dropped') return [{ label: t('agents.run.plan.back'), icon: 'undo-2', action: 'editPlan', run: () => void edit({ run: id, take: key }) }]
  return [
    ...(isFree(plan[place - 1]) ? [{ label: t('agents.run.plan.up'), icon: 'arrow-up' as const, action: 'editPlan', run: () => void edit({ run: id, move: key, by: -1 }) }] : []),
    ...(isFree(plan[place + 1]) ? [{ label: t('agents.run.plan.down'), icon: 'arrow-down' as const, action: 'editPlan', run: () => void edit({ run: id, move: key, by: 1 }) }] : []),
    { label: t('agents.run.plan.out'), icon: 'minus', action: 'editPlan', run: () => void edit({ run: id, drop: key }) },
  ]
}

const adding = ref(false)
const text = ref('')
const field = useTemplateRef<InstanceType<typeof Input>>('field')
const opener = useTemplateRef<InstanceType<typeof Button>>('opener')
async function open(): Promise<void> {
  adding.value = true
  await nextTick()
  field.value?.focus()
}
async function close(): Promise<void> {
  adding.value = false
  text.value = ''
  await nextTick()
  ;(opener.value?.$el as HTMLElement | undefined)?.focus()
}
async function add(): Promise<void> {
  if (await edit({ run: props.run.id, add: text.value })) await close()
}
</script>

<template>
  <section class="plan">
    <Checklist plan :title="t('agents.desk.run.plan')" :checks="checks" :loading="loading">
      <template v-if="works" #end="{ check }"><Menu v-if="itemsFor(check.key).length > 0" :items="itemsFor(check.key)" :label="t('agents.run.plan.change', { step: check.label })" /></template>
    </Checklist>
    <template v-if="works && !loading">
      <form v-if="adding" novalidate @submit.prevent="add" @keydown.esc.stop="close">
        <Input ref="field" v-model="text" name="step" size="sm" autocomplete="off" :aria-label="t('agents.run.plan.new')" :placeholder="t('agents.run.plan.new')" />
        <Button type="submit" size="sm" data-action="editPlan">{{ t('agents.run.plan.add') }}</Button>
      </form>
      <Button v-else ref="opener" variant="ghost" size="sm" class="more" @click="open"><template #icon><Icon name="plus" /></template>{{ t('agents.run.plan.addStep') }}</Button>
      <p v-if="refused" role="alert">{{ refused.text }}</p>
    </template>
  </section>
</template>

<style scoped>
.plan { display: grid; justify-items: start; gap: var(--ui-space-3); }
.plan > :not(.more) { justify-self: stretch; }
/* Its sign on the line of the others. */
.more { margin-inline-start: calc(-1 * var(--ui-control-px)); }
form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2); }
p { margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
