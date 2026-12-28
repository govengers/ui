<script setup lang="ts">
// A run at a glance: what it says, how far it is, what it cost. For all of it there is its own page.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import { useAct, type Refused } from '../act'
import { runMarks } from '../marks'
import type { Run } from '../model'
import AgentMark from '../parts/AgentMark.vue'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { isPending } from '../rules/desk'
import { isWorking, isYours } from '../rules/runs'
import { get } from '../rules/tables'
import { useEntries } from '../run/useEntries'
import { useStore } from '../store'

const props = defineProps<{ run: Run }>()
const { t } = useI18n()
const { state } = useStore()
const { act, busy } = useAct()
const words = useWords()

const agent = computed(() => get(state.value, 'agents', props.run.agent))
const request = computed(() => state.value.requests.find((each) => each.run === props.run.id && isPending(each)))
const decide = computed(() => (request.value && isYours(props.run) ? linkTo('desk', {}, { item: request.value.id }) : undefined))
const entries = useEntries(() => props.run)
/** The sentences alone; what is behind them stands on its page. */
const steps = computed(() => entries.value.map(({ text: _text, detail: _detail, ...entry }) => entry))
const open = computed(() => linkTo('runs.detail', { id: props.run.id }))
const facts = computed(() => {
  const { startedAt, since, results, cost, plan } = props.run
  const works = isWorking(props.run) || isYours(props.run)
  return [
    { key: 'agent', label: t('agents.fleet.agent'), value: agent.value.name },
    { key: 'started', label: t('agents.fleet.run.started'), value: words.when(startedAt) },
    { key: 'took', label: t(works ? 'agents.desk.run.runs' : 'agents.desk.run.took'), value: words.span(Math.max(60_000, (works ? words.now.value.getTime() : since) - startedAt)) },
    { key: 'cost', label: t('agents.fleet.run.cost'), value: words.euro(cost) },
    ...(results > 0 ? [{ key: 'result', label: t('agents.fleet.run.result'), value: `${words.number(results)} ${agent.value.makes[results === 1 ? 0 : 1]}` }] : []),
    ...(plan.length > 0 ? [{ key: 'plan', label: t('agents.fleet.run.plan'), value: t('agents.desk.of', { done: plan.filter((step) => step.state === 'done').length, of: plan.filter((step) => step.state !== 'dropped').length }) }] : []),
  ]
})
const refused = ref<Refused | null>(null)
</script>

<template>
  <PaneHead :title="run.title"><template #lead><AgentMark :agent="agent" framed /></template></PaneHead>
  <div class="glance" :data-run="run.id">
    <p class="line"><StateMark :mark="runMarks[run.state]" word /><span>{{ run.line }}<span v-if="run.progress" class="figures">{{ t('agents.desk.of', run.progress) }}</span></span></p>
    <DescriptionList :items="facts" stacked />
    <section v-if="steps.length > 0">
      <h3>{{ t('agents.fleet.run.last') }}</h3>
      <Activity :entries="steps" order="newest" :limit="4" :label="t('agents.fleet.run.last')" />
    </section>
  </div>
  <PaneFoot v-if="open || decide || isWorking(run)">
    <p v-if="refused" class="refused" role="alert">{{ refused.text }}</p>
    <Button v-if="decide" variant="primary" :to="decide">{{ t('agents.fleet.run.decide') }}</Button>
    <Button v-if="open" :to="open">{{ t('agents.fleet.run.open') }}</Button>
    <Button v-if="isWorking(run)" variant="ghost" data-action="stopRun" :loading="busy" @click="act('stopRun', { run: run.id }).then((answer) => { refused = answer })"><template #icon><Icon name="circle-stop" /></template>{{ t('agents.desk.act.stop') }}</Button>
  </PaneFoot>
</template>

<style scoped>
.glance { display: grid; gap: var(--ui-space-5); }
.line { margin: 0; display: grid; gap: var(--ui-space-1); overflow-wrap: anywhere; }

.figures { margin-inline-start: var(--ui-space-2); font-variant-numeric: tabular-nums; }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.refused { flex: 1 1 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
