<script setup lang="ts">
// A run that has not begun: when, by which rule, with whom it would meet, and what one can do about it once.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import TimeField from '../../../../../ui/TimeField/TimeField.vue'
import { dayOf, type Day } from '../../../../../ui/dates'
import { useAct, type Refused } from '../act'
import AgentMark from '../parts/AgentMark.vue'
import { useWords } from '../parts/words'
import { comes, endOfPlanned, plannedId } from '../rules/fleet'
import { overlapOf, type Planned } from '../rules/schedule'
import { get } from '../rules/tables'
import { minute, startOfDay } from '../rules/time'
import { clock, goingOn } from '../rules/words'
import { useStore } from '../store'
import type { Fleet } from './useFleet'
import { ruleAfter, usePlanned } from './usePlanned'

const props = defineProps<{ planned: Planned; fleet: Fleet }>()
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const { when, lasted, time: clockTime } = useWords()

/** Said where the press was: under the first buttons, or in the form. */
const refused = ref<(Refused & { in: 'acts' | 'move' }) | null>(null)
const say = (where: 'acts' | 'move') => (answer: Refused | null): void => { refused.value = answer && { ...answer, in: where } }
const { ruleText, busy, start, skip } = usePlanned(say('acts'))
const { always, goBack } = usePlanned(say('move'))
const agent = computed(() => get(state.value, 'agents', props.planned.agent))
const moved = computed(() => props.planned.at !== props.planned.from)
const every = computed(() => ruleAfter(props.planned))
const clash = computed(() => {
  const other = props.planned.skipped ? undefined : overlapOf(state.value, props.planned.schedule, props.planned.at)
  if (other === undefined || !comes(state.value, other)) return undefined
  const free = Math.ceil(endOfPlanned(other) / (15 * minute)) * 15 * minute
  return {
    name: get(state.value, 'agents', other.agent).name, until: endOfPlanned(other), id: plannedId(other),
    // A watch that begins later leaves the night open until then: there it is the other one that can go.
    ...(props.planned.schedule.watch ? {} : { free, time: startOfDay(free) === startOfDay(props.planned.at) ? clockTime(free) : when(free) }),
  }
})
const facts = computed(() => [
  { key: 'agent', label: t('agents.fleet.agent'), value: agent.value.name },
  { key: 'when', label: t('agents.fleet.planned.when'), value: when(props.planned.at) },
  { key: 'takes', label: t('agents.fleet.planned.takes'), value: lasted(props.planned.schedule.minutes * minute) },
  { key: 'rule', label: t('agents.fleet.planned.rule'), value: ruleText(props.planned.schedule.rule) },
  ...(props.planned.schedule.bookings ? [{ key: 'uses', label: t('agents.fleet.planned.uses'), value: t('agents.fleet.planned.bookings') }] : []),
])

const date = ref<Day | null>(null)
const time = ref<string | null>(null)
watch(() => props.planned.at, (at) => { date.value = dayOf(new Date(at)); time.value = clock(at) }, { immediate: true })
const target = computed(() => new Date(`${date.value}T${time.value}`).getTime())
async function moveTo(to: number): Promise<void> {
  say('move')(Number.isNaN(to) ? { text: t('agents.fleet.planned.chooseTime') } : await act('moveRun', { schedule: props.planned.schedule.id, from: props.planned.from, to }))
}
/** The button works at any time; where nothing was chosen it says what is missing. */
const move = (): void => { if (target.value === props.planned.at) say('move')({ text: t('agents.fleet.planned.same') }); else void moveTo(target.value) }
</script>

<template>
  <PaneHead :title="planned.schedule.title"><template #lead><AgentMark :agent="agent" framed /></template></PaneHead>
  <div class="glance" :data-planned="planned.schedule.id">
    <DescriptionList :items="facts" beside />
    <Banner v-if="clash" variant="warning" live="polite">
      {{ t('agents.fleet.planned.clash', { other: clash.name, until: clockTime(clash.until) }) }}
      <template #action>
        <Button v-if="clash.free === undefined" size="sm" @click="fleet.item.value = clash.id">{{ t('agents.fleet.planned.other', { other: clash.name }) }}</Button>
        <Button v-else size="sm" data-action="moveRun" @click="moveTo(clash.free)">{{ t('agents.fleet.planned.free', { time: clash.time }) }}</Button>
      </template>
    </Banner>
    <p v-if="planned.skipped" class="so">{{ t('agents.fleet.planned.skipped') }}</p>
    <div class="acts">
      <Button data-action="runNow" :loading="busy" @click="start(planned)"><template #icon><Icon name="play" /></template>{{ t('agents.fleet.planned.now') }}</Button>
      <Button data-action="skipOnce" @click="skip(planned)">{{ t(planned.skipped ? 'agents.fleet.planned.unskip' : 'agents.fleet.planned.skip') }}</Button>
      <p v-if="refused?.in === 'acts'" class="refused" role="alert">{{ refused.text }}</p>
    </div>
    <form v-if="!planned.skipped" class="move" @submit.prevent="move">
      <h3>{{ t('agents.fleet.planned.move') }}</h3>
      <div class="fields">
        <Field :label="t('agents.fleet.planned.date')"><DateField v-model="date" name="date" :min="fleet.today.value" /></Field>
        <Field :label="t('agents.fleet.planned.time')"><TimeField v-model="time" name="time" /></Field>
      </div>
      <p v-if="refused?.in === 'move'" class="refused" role="alert">{{ refused.text }}</p>
      <Button type="submit" data-action="moveRun">{{ t('agents.fleet.planned.save') }}</Button>
      <template v-if="moved">
        <p class="so">{{ t('agents.fleet.planned.moved', { time: when(planned.from) }) }}</p>
        <div class="acts">
          <Button v-if="every" size="sm" data-action="moveRun" @click="always(planned)">{{ t('agents.fleet.planned.always', { rule: goingOn(ruleText(every)) }) }}</Button>
          <Button size="sm" variant="ghost" data-action="moveRun" @click="goBack(planned)">{{ t('agents.fleet.planned.back', { time: when(planned.from) }) }}</Button>
        </div>
      </template>
    </form>
    <Button variant="ghost" size="sm" class="rule" @click="fleet.rule.value = planned.schedule.id">{{ t('agents.fleet.planned.change') }}</Button>
  </div>
</template>

<style scoped>
.glance { display: grid; gap: var(--ui-space-5); justify-items: start; }
.glance > :not(.rule) { justify-self: stretch; }
.rule { margin-inline-start: calc(-1 * var(--ui-control-px)); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.move { display: grid; gap: var(--ui-space-3); justify-items: start; }
.fields { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--ui-space-3); justify-self: stretch; }
h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.so { margin: 0; color: var(--ui-ink-2); }
.refused { flex-basis: 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
