<script lang="ts">
import { draftsOf } from '../parts/drafts'

/** The step somebody is writing: it stands there again after a look at the trace. */
const useStep = draftsOf(() => ({ open: false, text: '' }))
</script>

<script setup lang="ts">
// The plan of a run. What has not begun can be moved, taken out and put back, and a step can be added,
// as long as the run is not over: also while it waits for somebody or was stopped.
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
import { markOf } from '../marks'
import type { PlanStep, Run } from '../model'
import { hears, isPaused, isWorking } from '../rules/runs'
import { useStore } from '../store'

const props = defineProps<{ run: Run; loading: boolean }>()
const { t } = useI18n()
const { act, busy } = useAct()
const { state, lostSince } = useStore()
const works = computed(() => isWorking(props.run))
const changes = computed(() => hears(state.value, props.run))
/** No turning mark without news, nor while the fleet rests. */
const turns = computed(() => works.value && lostSince.value === null && !isPaused(state.value, props.run))
const refused = ref<Refused | null>(null)
const edit = async (what: PlanEdit): Promise<boolean> => (refused.value = await act('editPlan', what)) === null

/** Where a run stands that does not work: its state in a word, no turning mark. */
const checks = computed(() => props.run.plan.map(({ id, text, state: is }): Check => ({
  key: id, label: text, state: is === 'doing' ? (turns.value ? 'running' : props.run.state === 'failed' ? 'failed' : 'open') : is === 'dropped' ? 'skipped' : is,
  ...(is === 'doing' && !turns.value ? { text: t(markOf(state.value, props.run).word) } : is === 'dropped' ? { text: t('agents.run.plan.dropped') } : {}),
})))

/** What it cannot do without stays in its place, and nothing goes past it. */
const isFree = (step: PlanStep | undefined): boolean => changes.value && step !== undefined && step.needed === undefined && (step.state === 'open' || step.state === 'dropped')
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

const draft = useStep(() => props.run.id)
/** The run may be over while somebody writes: their words stay, and adding them says why it cannot. */
const takes = computed(() => changes.value || (draft.value.open && draft.value.text.trim() !== ''))
const field = useTemplateRef<InstanceType<typeof Input>>('field')
const opener = useTemplateRef<InstanceType<typeof Button>>('opener')
async function open(): Promise<void> {
  draft.value.open = true
  await nextTick()
  field.value?.focus()
}
async function close(): Promise<void> {
  Object.assign(draft.value, { open: false, text: '' })
  await nextTick()
  ;(opener.value?.$el as HTMLElement | undefined)?.focus()
}
async function add(): Promise<void> {
  const { value: own } = draft
  const sent = own.text
  // While a slow answer was on its way somebody may have begun the next one, or gone to another run.
  if (await edit({ run: props.run.id, add: sent }) && own.text === sent) await (own === draft.value ? close() : Object.assign(own, { open: false, text: '' }))
}
</script>

<template>
  <section class="plan">
    <Checklist plan :title="t('agents.desk.run.plan')" :checks="checks" :loading="loading">
      <template v-if="changes" #end="{ check }"><Menu v-if="itemsFor(check.key).length > 0" :items="itemsFor(check.key)" :label="t('agents.run.plan.change', { step: check.label })" /></template>
    </Checklist>
    <template v-if="takes && !loading">
      <form v-if="draft.open" novalidate @submit.prevent="add" @keydown.esc.stop="close">
        <Input ref="field" v-model="draft.text" name="step" size="sm" autocomplete="off" :aria-label="t('agents.run.plan.new')" :placeholder="t('agents.run.plan.new')" />
        <Button type="submit" size="sm" data-action="editPlan" :loading="busy">{{ t('agents.run.plan.add') }}</Button>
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
