<script setup lang="ts">
// Below the course of the cycle: what came in and went out since its first day. With a day chosen in
// the chart it is that day: what was finished on it, or what is due on it when it is still ahead.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import Table, { type TableColumn } from '../../../../../ui/Table/Table.vue'
import { formatNumber } from '../../../../../ui/format'
import type { Day } from '../days'
import { useDirectory } from '../directory'
import { useOpening } from '../issue/opening'
import type { Issue } from '../model'
import { daysOf } from '../rules/issues'
import type { CyclePage } from '../server/reads'
import { useWords } from '../words'

const props = defineProps<{ page: CyclePage }>()
const day = defineModel<Day | null>('day', { required: true })
const { t, locale } = useI18n()
const words = useWords()
const { firstNameOf } = useDirectory()
const { to, shows } = useOpening()

/** `key`: one that came and went again stands there twice. */
interface Row { key: string; id: string; title: string; person: string; at: string; days: string }
const signed = (days: number): string => new Intl.NumberFormat(locale.value, { signDisplay: 'exceptZero' }).format(days)
const rowOf = ({ id, title, assignee, estimate }: Issue): Row => ({ key: id, id, title: `${id} ${title}`, person: firstNameOf(assignee), at: '', days: formatNumber(estimate ?? 0, locale.value) })

const view = computed((): { title: string; text?: string | undefined; rows: Row[]; none?: string } => {
  const { report, open, finished } = props.page
  if (day.value !== null) {
    const ahead = day.value > words.today.value
    const own = ahead ? open.filter(({ due }) => due === day.value) : finished.filter((issue) => issue.finished === day.value)
    return {
      title: t(ahead ? 'projects.cycle.dueOn' : 'projects.cycle.doneOn', { when: words.on(day.value) }),
      text: own.length === 0 ? undefined : `${t('projects.issues', { n: own.length }, own.length)}, ${words.days(daysOf(own))}`,
      rows: own.map(rowOf), none: t(ahead ? 'projects.cycle.nothingDue' : 'projects.cycle.nothingDone'),
    }
  }
  const more = report.scope - report.planned
  return {
    title: t(more > 0 ? 'projects.cycle.more' : more < 0 ? 'projects.cycle.less' : 'projects.cycle.same', { days: words.days(more === 0 ? report.planned : Math.abs(more)), start: formatNumber(report.planned, locale.value) }),
    rows: report.changes.map(({ issue, title, at, days }) => ({ key: `${issue} ${at}`, id: issue, title: `${issue} ${title}`, person: '', at: words.day(at), days: signed(days) })),
  }
})
shows({ ids: () => [...new Set(view.value.rows.map(({ id }) => id))], beside: 'changes' })
const columns = computed((): TableColumn[] => [
  { key: 'title', label: t('projects.fields.issue'), wrap: true },
  ...(day.value === null ? [{ key: 'at', label: t('projects.cycle.when'), width: '7rem' }] : [{ key: 'person', label: t('projects.fields.person'), width: '7rem' }]),
  { key: 'days', label: t('projects.fields.days'), align: 'end', width: '5rem' },
])
</script>

<template>
  <Card class="day" flush :title="view.title" :description="view.text">
    <template v-if="day !== null" #actions><Button size="sm" variant="ghost" @click="day = null">{{ t('projects.cycle.back') }}</Button></template>
    <Table v-if="view.rows.length > 0" :columns="columns" :rows="view.rows" row-key="key" :caption="view.title" :row-to="({ id }) => to(id, 'changes')" />
    <p v-else-if="view.none" class="none">{{ view.none }}</p>
  </Card>
</template>

<style scoped>
.none { padding: 0 calc(var(--ui-card-p) * var(--ui-card-box)) var(--ui-card-p); color: var(--ui-muted); }
</style>
