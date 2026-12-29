<script setup lang="ts">
// The headline of Issues: what each tab is opened to find out. In the running cycle that is the one
// issue the others wait for, a press away; in the next one, how much still fits.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { Effort } from '../rules/issues'
import type { IssueLead } from '../server/reads'
import { useWords } from '../words'
import { useIssuesView } from './view'

const props = defineProps<{ lead: IssueLead; /** The number of the next cycle. */ next: number | null }>()
const { t } = useI18n()
const words = useWords()
const view = useIssuesView()

const reported = computed(() => { const reports = view.counts?.triage ?? 0; return reports === 0 ? t('projects.board.reportedNone') : t('projects.board.reported', { number: inWords(reports) }, reports) })
const says = computed(() => {
  const { room, backlog, open } = props.lead
  const none = open.days + open.blank === 0
  const opened = none && (view.counts?.triage ?? 0) > 0 ? reported.value : summed(open, 'open')
  switch (view.tab) {
    case 'current': return view.counts?.current === 0 ? t('projects.nav.issues') : t('projects.board.clear')
    case 'next': return room === null ? t('projects.nav.issues') : room === 0 ? t('projects.board.roomNone', { number: props.next }) : t(room > 0 ? 'projects.board.room' : 'projects.board.roomOver', { days: words.days(Math.abs(room)), number: props.next })
    // Where no work is open at all, none is in a cycle either.
    case 'backlog': return none ? opened : summed(backlog, 'backlog')
    case 'triage': return reported.value
    case 'open': return opened
  }
  return ''
})
/** "16 days of work are in no cycle, 2 issues have no estimate": what nobody has estimated is work, too. */
function summed({ days, blank }: Effort, tab: 'backlog' | 'open'): string {
  if (blank === 0) return days === 0 ? t(`projects.board.${tab}None`) : t(`projects.board.${tab}`, { days: words.days(days) })
  return days === 0 ? t(`projects.board.${tab}Blank`, { n: blank }, blank) : `${t(`projects.board.${tab}`, { days: words.days(days) })}, ${t('projects.board.blank', { n: blank }, blank)}`
}
/** "Three" at the start of a sentence, a figure from ten on. */
const inWords = (count: number): string => (count < 10 ? t(`projects.numbers.${count}`) : String(count))
const holds = computed(() => (view.tab === 'current' ? props.lead.stuck : null))
</script>

<template>
  <i18n-t v-if="holds" keypath="projects.board.stuck" :plural="holds.holds" scope="global">
    <template #number>{{ inWords(holds.holds) }}</template>
    <template #id><RouterLink class="id" :to="view.to(holds.id)">{{ holds.id }}</RouterLink></template>
  </i18n-t>
  <template v-else>{{ says }}</template>
</template>

<style scoped>
.id { color: inherit; white-space: nowrap; }
</style>
