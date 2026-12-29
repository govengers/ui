<script setup lang="ts">
// When a task runs by itself, as a sentence that reads as it will run, with its next dates.
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Switch from '../../../../../ui/Switch/Switch.vue'
import RecurrenceField from '../../../../../ui/blocks/RecurrenceField/RecurrenceField.vue'
import type { Recurrence } from '../../../../../ui/blocks/RecurrenceField/recurrence'
import { useAct } from '../act'
import type { Schedule } from '../model'
import { useWords } from '../parts/words'
import { comes, endOfPlanned } from '../rules/fleet'
import { nextOf, overlapOf } from '../rules/schedule'
import { get } from '../rules/tables'
import { useStore } from '../store'

const props = defineProps<{ schedule: Schedule | undefined }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const { now, time } = useWords()

/** Shallow: whether it was changed is told by its being the same object. */
const rule = shallowRef<Recurrence>()
const event = ref('')
const on = ref(true)
const error = ref<string>()
// Also when the page begins with it: a link names the rule.
watch(() => [open.value, props.schedule?.id] as const, ([now]) => {
  if (!now || props.schedule === undefined) return
  const { schedule } = props
  rule.value = 'event' in schedule.rule ? undefined : schedule.rule
  event.value = 'event' in schedule.rule ? schedule.rule.event : ''
  on.value = schedule.on
  error.value = undefined
}, { immediate: true })
const agent = computed(() => (props.schedule ? get(state.value, 'agents', props.schedule.agent).name : ''))
const touched = computed(() => props.schedule !== undefined && props.schedule.moved.length + props.schedule.skipped.length > 0 && rule.value !== undefined && rule.value !== props.schedule.rule)
/** Who else reads the booking system at one of the dates that stand here: said before the rule is saved, as beside a single run. */
const clash = computed(() => {
  const { schedule } = props
  if (schedule === undefined || rule.value === undefined || !on.value) return undefined
  const other = nextOf({ rule: rule.value }, now.value.getTime()).map((at) => overlapOf(state.value, schedule, at)).find((each) => each !== undefined && comes(state.value, each))
  return other && t('agents.fleet.planned.clash', { other: get(state.value, 'agents', other.agent).name, until: time(endOfPlanned(other)) })
})
const dirty = computed(() => props.schedule !== undefined && ((rule.value !== undefined && rule.value !== props.schedule.rule) || on.value !== props.schedule.on))

async function save(): Promise<void> {
  const { schedule } = props
  if (schedule === undefined) return
  const changes = { ...(rule.value !== undefined && rule.value !== schedule.rule ? { rule: rule.value } : {}), ...(on.value !== schedule.on ? { on: on.value } : {}) }
  const refused = Object.keys(changes).length === 0 ? null : await act('updateSchedule', { schedule: schedule.id, ...changes })
  error.value = refused?.text
  if (refused === null) open.value = false
}
</script>

<template>
  <Sheet v-model="open" :title="t('agents.fleet.rules.edit', { agent })" :description="schedule?.title" :busy="busy" :error="error" :dirty="dirty">
    <form id="rule" class="rule" @submit.prevent="save">
      <Switch v-model="on" name="on" :label="t('agents.fleet.rules.byItself')" label-side="start" />
      <RecurrenceField v-if="rule" v-model="rule" :units="['day', 'week', 'month']" :off="!on" :next="3" />
      <p v-else>{{ t('agents.fleet.rules.byEvent') }} <strong>{{ event }}</strong></p>
      <Banner v-if="clash" variant="warning" live="polite">{{ clash }}</Banner>
      <p v-if="touched" class="effect">{{ t('agents.fleet.rules.effect') }}</p>
    </form>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.fleet.rules.cancel') }}</Button>
      <Button type="submit" form="rule" variant="primary" data-action="updateSchedule" :loading="busy">{{ t('agents.fleet.rules.save') }}</Button>
    </template>
  </Sheet>
</template>

<style scoped>
.rule { display: grid; gap: var(--ui-space-5); }
p { margin: 0; }
strong { display: block; margin-block-start: var(--ui-space-1); font-weight: var(--ui-weight-medium); }
.effect { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
