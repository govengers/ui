<script setup lang="ts">
// What got out of hand, and the limit that would have held it. Once there is one, it says that instead.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Agent, Run } from '../model'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { effectOf } from '../rules/limits'
import { get } from '../rules/tables'
import { useStore } from '../store'
import type { OpenCosts } from './useCosts'

const props = defineProps<{ shown: OpenCosts }>()
const { t } = useI18n()
const { state, now } = useStore()
const { euro, percent, longDay } = useWords()
const { out } = props.shown

/** The next whole euro over the dearest run that went as it should: the limit that would have stopped only this one. */
function limitFor(agent: Agent, run: Run): number {
  const others = state.value.runs.filter((each) => each.agent === agent.id && each.cost < run.cost).map((each) => each.cost)
  return Math.min(Math.ceil(Math.max(100, ...others) / 100) * 100, run.cost - 1)
}
const items = computed(() => [
  ...out.value.dear.map(({ run, share }) => {
    const agent = get(state.value, 'agents', run.agent)
    const { most } = effectOf(state.value, agent.id, 'sameStep', null, now())
    const held = agent.perRun !== null && agent.perRun < run.cost ? t('agents.costs.out.held', { limit: euro(agent.perRun) }) : agent.sameStep !== null && most?.run.id === run.id && agent.sameStep < most.value ? t('agents.costs.out.heldSteps', { n: agent.sameStep }, agent.sameStep) : null
    const times = most?.run.id === run.id && most.value > 12 ? ` ${t('agents.costs.out.times', { n: most.value })}` : ''
    return {
      id: run.id, held, title: run.title, to: linkTo('runs.trace', { id: run.id }) ?? linkTo('runs.detail', { id: run.id })!, text: t('agents.costs.out.run', { cost: euro(run.cost), share: percent(share, 0), agent: agent.name }) + times,
      limit: linkTo('agents.detail', { id: agent.id }, { tab: 'limits', perRun: String(limitFor(agent, run)) })!, says: t('agents.costs.out.limit', { limit: euro(limitFor(agent, run)) }),
    }
  }),
  ...out.value.tight.map(({ agent, pace, budget, reached }) => ({
    id: agent.id, held: null, title: agent.name, to: linkTo('costs', {}, { agent: agent.id })!,
    text: reached === null ? t('agents.costs.out.close', { pace: euro(pace), budget: euro(budget) }) : t('agents.costs.out.reached', { budget: euro(budget), day: longDay(reached) }), limit: null, says: '',
  })),
])
</script>

<template>
  <section class="out">
    <h2>{{ t(items.length === 0 ? 'agents.costs.out.none' : 'agents.costs.out.title') }}</h2>
    <ul v-if="items.length > 0">
      <li v-for="item in items" :key="item.id">
        <RouterLink class="name" :to="item.to">{{ item.title }}</RouterLink>
        <p>{{ item.text }}</p>
        <p v-if="item.held" class="held"><Icon name="check" size="sm" />{{ item.held }}</p>
        <RouterLink v-else-if="item.limit" class="limit" :to="item.limit">{{ item.says }}</RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.out { padding-block-start: var(--ui-space-2); }
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--ui-space-4); font-size: var(--ui-text-sm); }
p { margin: 0; color: var(--ui-ink-2); font-variant-numeric: tabular-nums; }
.name { color: var(--ui-ink); font-weight: var(--ui-weight-medium); text-underline-offset: 3px; }
.limit { color: var(--ui-accent); text-underline-offset: 3px; }
.held { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-success-ink); }
/* As high as a finger needs, without pushing the lines apart. */
@media (pointer: coarse) { .name, .limit { display: flex; align-items: center; inline-size: fit-content; min-block-size: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
</style>
