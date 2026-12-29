<script setup lang="ts">
// What belongs to the course of a cycle: the day somebody asks about; else what each team did in a
// closed one, and what came in and went out while one runs.
import type { Day } from '../days'
import type { Team } from '../model'
import type { CyclePage } from '../server/reads'
import ByTeam from './ByTeam.vue'
import CycleDay from './CycleDay.vue'

defineProps<{ page: CyclePage }>()
const day = defineModel<Day | null>('day', { required: true })
const team = defineModel<'all' | Team>('team', { required: true })
</script>

<template>
  <ByTeam v-if="day === null && page.report.state === 'done'" v-model="team" :page="page" />
  <CycleDay v-else-if="day !== null || page.report.changes.length > 0" v-model:day="day" :page="page" />
</template>
