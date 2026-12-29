<script setup lang="ts">
// What was pressed, beside the lanes: a run, or a planned one. An address may name one that is gone.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { plannedAt } from '../rules/fleet'
import { find } from '../rules/tables'
import { useStore } from '../store'
import PlannedGlance from './PlannedGlance.vue'
import RunGlance from './RunGlance.vue'
import type { Fleet } from './useFleet'

const props = defineProps<{ id: string; fleet: Fleet }>()
const { t } = useI18n()
const { state } = useStore()
const planned = computed(() => plannedAt(state.value, props.id))
/** What was planned when somebody opened it may have begun since: then it is that run. */
const begun = computed(() => {
  const each = planned.value
  return each && state.value.runs.find((one) => one.agent === each.agent && one.from === 'schedule' && one.startedAt === each.at)
})
const run = computed(() => find(state.value, 'runs', props.id) ?? begun.value)
</script>

<template>
  <RunGlance v-if="run" :key="run.id" :run="run" />
  <PlannedGlance v-else-if="planned" :key="id" :planned="planned" :fleet="fleet" />
  <template v-else>
    <PaneHead :title="t('agents.fleet.planned.side')" />
    <EmptyState kind="not-found" :title="t('agents.fleet.planned.gone')" :description="t('agents.fleet.planned.goneText')" />
  </template>
</template>
