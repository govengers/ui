<script setup lang="ts">
// A cycle that has not begun has no course yet. What counts then is who has room in it: what each one
// has planned against the days they have, and what is left when the ticked issues go.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { to } from '../areas'
import { useCommands } from '../commands'
import { teams, type Issue, type Team } from '../model'
import Who from '../parts/Who.vue'
import type { CycleReport } from '../rules/cycle'
import { daysOf } from '../rules/issues'
import { roomIn } from '../rules/load'
import { useWords } from '../words'
import { live } from '../world'

const props = defineProps<{ /** Without what is ticked. */ report: CycleReport; ticked: readonly Issue[] }>()
const { t } = useI18n()
const words = useWords()
const { explain } = useCommands()
const load = useLive(live.workload, () => ({ team: props.report.team ?? undefined }))

const rows = computed(() => (load.data.value ? roomIn(load.data.value, props.report.number) : []))
const shown = computed(() => teams.map((team: Team) => ({ team, rows: rows.value.filter(({ person }) => person.team === team) })).filter(({ rows }) => rows.length > 0))
/** One length for all bars, so that the limits can be compared. */
const reach = computed(() => Math.max(1.1, ...rows.value.filter(({ free }) => free > 0).map(({ days, free }) => days / free)))
const free = computed(() => props.report.capacity - props.report.scope)
const text = computed(() => (free.value === 0 ? t('projects.cycle.roomNone') : t(free.value > 0 ? 'projects.cycle.roomText' : 'projects.cycle.roomOver', { days: words.days(Math.abs(free.value)) }, free.value === 1 ? 1 : 2)))
const without = (person: string, days: number): number => days - daysOf(props.ticked.filter((issue) => issue.assignee === person))
</script>

<template>
  <Card :title="t('projects.cycle.room')" :description="text">
    <template v-if="to('workload')" #actions><Button size="sm" variant="ghost" :to="to('workload')!">{{ t('projects.cycle.toWorkload') }}</Button></template>
    <Banner v-if="load.error.value && rows.length === 0" variant="danger">{{ explain(load.error.value) }}<template #action><Button size="sm" data-action="retry" @click="load.retry()">{{ t('ui.retry') }}</Button></template></Banner>
    <Skeleton v-else-if="rows.length === 0" shape="row" :lines="1" :count="6" aria-busy="true" />
    <section v-for="group in shown" :key="group.team" class="team">
      <h3 v-if="shown.length > 1">{{ t(`projects.teams.${group.team}`) }}</h3>
      <ul>
        <li v-for="{ person, days, free: has } in group.rows" :key="person.id">
          <Who :id="person.id" named />
          <Meter show="numbers" :label="t('projects.cycle.roomMeter', { name: person.name, number: report.number })" :value="days" :limit="has" :preview="without(person.id, days)" :reach="reach" :unit="words.unit" />
        </li>
      </ul>
    </section>
  </Card>
</template>

<style scoped>
.team:not(:first-child) { margin-block-start: var(--ui-space-5); }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
ul { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: minmax(9rem, 14rem) minmax(0, 1fr); align-items: center; gap: var(--ui-space-1) var(--ui-space-4); min-height: var(--ui-control-h-sm); }
/* A long name takes a second line. */
li > :first-child { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
</style>
