<script setup lang="ts">
// Two lines of weeks under each other: the phase as it stands and as it is asked for, each with the
// room it leaves before the phase that waits for it. Drawn to scale, a column is a working day.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { addDays, dateOf, fridayOf, isWorkday, mondayOf, workdaysBetween, type Day } from '../days'
import type { ProposalRead } from '../server/dates'
import { useWords } from '../words'

const props = defineProps<{ proposal: ProposalRead }>()
const { t, locale } = useI18n()
const words = useWords()

/** From the week of the earlier start to the first two weeks of what comes next: enough to see the room. */
const days = computed(() => {
  const { before, after, slack } = props.proposal
  const first = mondayOf(before.start < after.start ? before.start : after.start)
  const last = slack ? addDays(slack.start, 11) : before.end > after.end ? before.end : after.end
  return workdaysBetween(first, fridayOf(mondayOf(last)))
})
const weeks = computed(() => days.value.filter((_, index) => index % 5 === 0))
/** Grid lines: the first column holds the names. */
const at = (start: Day, end: Day): { gridColumn: string } => {
  const line = (day: Day): number => { const index = days.value.findIndex((each) => each >= day); return index < 0 ? days.value.length : index }
  return { gridColumn: `${line(start) + 2} / ${line(addDays(end, 1)) + 2}` }
}
const next = (day: Day): Day => { let later = addDays(day, 1); while (!isWorkday(later)) later = addDays(later, 1); return later }
const lines = computed(() => [
  { key: 'now', label: t('projects.request.now'), dates: props.proposal.before, room: props.proposal.slack?.before ?? 0 },
  { key: 'asked', label: t('projects.request.asked'), dates: props.proposal.after, room: props.proposal.slack?.after ?? 0 },
])
/** The title names the phase already; its days may stand in two lines where a week is narrow. */
const datesOf = ({ start, end }: { start: Day; end: Day }): string => words.span(start, end).replace(/\u00a0/g, ' ').replace('\u2060', '')
const weekLabel = (day: Day): string => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }).format(dateOf(day))
</script>

<template>
  <div class="strip" :style="{ '--_days': days.length }" aria-hidden="true">
    <div class="weeks"><span v-for="(week, index) in weeks" :key="week" :style="{ gridColumn: `${index * 5 + 2} / span 5` }">{{ weekLabel(week) }}</span></div>
    <div v-for="line in lines" :key="line.key" class="line" :data-line="line.key">
      <span class="name">{{ line.label }}</span>
      <span class="bar phase" :style="at(line.dates.start, line.dates.end)"><span>{{ datesOf(line.dates) }}</span></span>
      <template v-if="proposal.slack">
        <span v-if="line.room > 0" class="room" :style="at(next(line.dates.end), addDays(proposal.slack.start, -1))">{{ t('projects.request.slackDays', { n: line.room }, line.room) }}</span>
        <span class="bar next" :style="at(proposal.slack.start, proposal.slack.end)"><Icon v-if="proposal.slack.fixed" name="lock" size="sm" /><span>{{ proposal.slack.phase }}</span></span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.strip { --_name: 5.5rem; container-type: inline-size; display: grid; font-size: var(--ui-text-sm); }
.weeks, .line { display: grid; grid-template-columns: var(--_name) repeat(var(--_days), minmax(0, 1fr)); align-items: center; }
/* One hairline per week, behind both lines. */
.weeks > *, .line { background-image: linear-gradient(var(--ui-divider), var(--ui-divider)); }
.weeks > * { padding: 0 0 var(--ui-space-2) var(--ui-space-2); background-position: 0 0; background-repeat: no-repeat; background-size: var(--ui-border-width) 100%; color: var(--ui-muted); font-size: var(--ui-text-xs); white-space: nowrap; }
.line {
  min-height: 3rem;
  background-image: repeating-linear-gradient(to right, var(--ui-divider) 0 var(--ui-border-width), transparent var(--ui-border-width) calc((100cqw - var(--_name)) / var(--_days) * 5));
  background-position: var(--_name) 0;
  background-repeat: no-repeat;
  background-size: calc(100% - var(--_name)) 100%;
}
.name { color: var(--ui-ink-2); }
.bar { display: flex; align-items: center; gap: var(--ui-space-1); min-height: 2rem; padding-inline: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-surface); line-height: var(--ui-leading-tight); }
.bar > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.next { background: var(--ui-surface-2); }
[data-line="asked"] > .phase { border-color: var(--ui-info); background: var(--ui-info-soft); color: var(--ui-on-info-soft); }
.room { position: relative; justify-self: center; color: var(--ui-ink-2); font-size: var(--ui-text-xs); text-align: center; }
@container ui-pane (max-width: 36rem) {
  .strip { --_name: 4.75rem; }
  .bar { padding-inline: var(--ui-space-1); font-size: var(--ui-text-xs); }
  .bar > span { white-space: normal; }
}
</style>
