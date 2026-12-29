<script setup lang="ts">
// A colleague wants other dates for a phase: why, and what it costs, before and after on one line of
// weeks. The answer moves the phase on the timeline, or tells them why not.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import type { Request } from '../rules/today'
import type { ProposalRead } from '../server/dates'
import { useWords } from '../words'
import Answer from './Answer.vue'
import DatesStrip from './DatesStrip.vue'
import Pane from './Pane.vue'

const props = defineProps<{ request: Request; proposal: ProposalRead }>()
const { t, locale } = useI18n()
const { firstNameOf } = useDirectory()
const { decideProposal } = useCommands()
const words = useWords()
const strict = { onFailure: 'throw' } as const

const room = (days: number): string => (days <= 0 ? t('projects.request.slackNone') : t('projects.request.slackDays', { n: days }, days))
/** The consequence as one sentence, for whoever does not read the drawing. */
const follows = computed(() => {
  const { slack, moved, conflicts } = props.proposal
  return [
    ...(slack ? [t(slack.fixed ? 'projects.request.slackBooked' : 'projects.request.slack', { phase: slack.phase, day: words.date(slack.start), before: room(slack.room.before), after: room(slack.room.after) }), ...(slack.room.last.length > 0 ? [t('projects.request.slackLast', { names: new Intl.ListFormat(locale.value).format(slack.room.last) }, slack.room.last.length)] : [])] : []),
    ...conflicts.map(({ name, days }) => t('projects.request.conflict', { phase: name, days: room(days) })),
    moved.length > 0 ? t('projects.request.moves', { names: moved.map(({ name }) => name).join(', ') }, moved.length) : t('projects.request.otherwise'),
  ].join(' ')
})
</script>

<template>
  <Pane :title="t('projects.request.datesTitle', { phase: proposal.phaseName, before: words.span(proposal.before.start, proposal.before.end), after: words.span(proposal.after.start, proposal.after.end) })"
    :asked="{ by: request.by, at: request.at, says: t('projects.today.dates', { name: firstNameOf(request.by), phase: proposal.phaseName }), text: proposal.reason }">
    <template #facts><p class="project">{{ proposal.projectName }}</p></template>
    <figure>
      <DatesStrip :proposal="proposal" />
      <figcaption>{{ follows }}</figcaption>
    </figure>
    <template #answer>
      <Answer :about="request.id" :at="request.at" :label="t('projects.request.wordTo', { name: firstNameOf(request.by) })"
        :first="{ key: 'datesMoved', action: 'decideProposal', label: t('projects.request.accept'), run: (text) => decideProposal(proposal, true, text, strict) }"
        :second="{ key: 'datesKept', action: 'decideProposal', label: t('projects.request.keep'), missing: t('projects.request.keepMissing', { name: firstNameOf(request.by) }), run: (text) => decideProposal(proposal, false, text, strict) }" />
    </template>
  </Pane>
</template>

<style scoped>
/* As the facts of an issue stand under its title. */
.project { min-height: 1.75rem; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
figure { display: grid; gap: var(--ui-space-4); margin: 0; }
figcaption { max-width: var(--ui-measure); line-height: var(--ui-leading); }
</style>
