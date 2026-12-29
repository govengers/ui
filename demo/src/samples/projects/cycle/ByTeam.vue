<script setup lang="ts">
// A closed cycle by team: what was planned, what of it was done and what was left. A row shows that
// team in everything above and beside it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../ui/Card/Card.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { formatNumber } from '../../../../../ui/format'
import type { Team } from '../model'
import type { CyclePage } from '../server/reads'

const props = defineProps<{ page: CyclePage }>()
const team = defineModel<'all' | Team>({ required: true })
const { t, locale } = useI18n()

const rows = computed(() => props.page.report.teams.flatMap(({ team, done, left }) => (team === null ? [] : [{ team, planned: done + left, done, left }])))
// On a phone all three keep their name: none of them says enough without it.
const columns = computed((): TableColumn[] => [
  { key: 'team', label: t('projects.fields.team') },
  ...(['planned', 'done', 'left'] as const).map((key) => ({ key, label: t(`projects.cycle.${key === 'left' ? 'openNow' : key}`), align: 'end' as const, width: '7rem', phone: 'detail' as const })),
])
const say = (days: unknown): string => formatNumber(days as number, locale.value)
</script>

<template>
  <Card flush :title="t('projects.cycle.byTeam')">
    <Table :columns="columns" :rows="rows" row-key="team" :current="team === 'all' ? null : team" :caption="t('projects.cycle.byTeam')" @update:current="(key) => (team = key as Team)">
      <template #cell-team="{ row }">{{ t(`projects.teams.${row.team}`) }}</template>
      <template v-for="key in ['planned', 'done', 'left']" :key="key" #[`cell-${key}`]="{ value }">{{ say(value) }}</template>
    </Table>
  </Card>
</template>
