<script setup lang="ts">
// Where an agent has to stop. Unlike a way of working, a limit counts at once and needs no test; each one says
// what it would have done this month before it is set.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Meter from '../../../../../ui/Meter/Meter.vue'
import { useAct, type Refused } from '../act'
import type { Cents } from '../model'
import { useWords } from '../parts/words'
import { costsOf } from '../rules/costs'
import { limits, type Limit } from '../rules/limits'
import { addDays, startOfMonth } from '../rules/time'
import { useStore } from '../store'
import LimitRow from './LimitRow.vue'
import type { OpenAgent } from './useAgent'

/** `suggested`: a limit another view has sent somebody here with; it stands in its field and is not set yet. */
const props = defineProps<{ open: OpenAgent; suggested: Partial<Record<Limit, number>> }>()
const { t } = useI18n()
const { act } = useAct()
const { state, now } = useStore()
const { euro, longDay } = useWords()
const { agent } = props.open
const error = ref<{ limit: Limit | 'budget'; text: string } | null>(null)
const keep = (limit: Limit | 'budget', refused: Refused | null): boolean => { error.value = refused === null ? null : { limit, text: refused.text }; return refused === null }

const costs = computed(() => costsOf(state.value, now()).agents.find((each) => each.agent.id === agent.value!.id)!)
const lastDay = computed(() => longDay(addDays(startOfMonth(now()), costsOf(state.value, now()).of - 1)))
const outlook = computed(() => (costs.value.reached === null ? t('agents.agent.limit.pace', { cost: euro(costs.value.pace), day: lastDay.value }) : t('agents.agent.limit.reached', { day: longDay(costs.value.reached), cost: euro(costs.value.pace) })))
const setBudget = async (value: number | null): Promise<boolean> => keep('budget', await act('setBudget', { agent: agent.value!.id, budget: (value ?? 0) as Cents }))
const setLimit = async (limit: Limit, value: number | null): Promise<boolean> => keep(limit, await act('setLimit', { agent: agent.value!.id, [limit]: value }))
</script>

<template>
  <div class="limits">
    <p class="lead">{{ t('agents.agent.limit.lead') }}</p>
    <LimitRow v-for="limit in limits" :key="limit" :agent="agent!" :limit="limit" :value="agent![limit]" :suggested="suggested[limit]" :error="error?.limit === limit ? error.text : undefined" :set="(value) => setLimit(limit, value)" />
    <LimitRow :agent="agent!" limit="budget" :value="agent!.budget" :error="error?.limit === 'budget' ? error.text : undefined" :set="setBudget">
      <template #effect="{ value }"><Meter class="meter" :label="t('agents.agent.limit.spent')" :value="costs.spent" :limit="value ?? agent!.budget" :mark="{ value: costs.pace, label: outlook }" :warn-at="0.9" :format="euro" show="numbers" :reach="1.1" /><span>{{ outlook }}</span></template>
    </LimitRow>
  </div>
</template>

<style scoped>
.lead { margin: 0; padding-block-end: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); max-inline-size: var(--ui-measure); }
.meter { max-inline-size: 26rem; }
</style>
