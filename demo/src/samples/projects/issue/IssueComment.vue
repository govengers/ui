<script setup lang="ts">
// Where the next word on an issue is written: `@` names a colleague, who finds the question on Today.
// An answer that needs a word (talk.ts) says so here. What was begun stays with its issue.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import { useAsked } from '../parts/asked'
import { isFor, openQuestion } from '../rules/today'
import type { IssueRecord } from '../server/reads'
import { draftOf, sends, takenBack, useTalk } from './talk'

const props = defineProps<{ record: IssueRecord; /** In one long column the end is far away: it can be written from anywhere in it. */ stays?: boolean | undefined }>()
const { t } = useI18n()
const talk = useTalk()
const { addComment } = useCommands()
const { people, me, firstNameOf } = useDirectory()

const issue = computed(() => props.record.issue)
const question = computed(() => (me.value ? openQuestion(props.record.entries, me.value) : undefined))
/** The issue, or its open question (talk.ts). Whoever writes already goes on with what they write, whatever a colleague asks meanwhile. */
const about = ref(issue.value.id)
watch([() => issue.value.id, () => question.value?.id, () => talk.of(issue.value.id).pending], ([id, asked, pending], [before]) => {
  const now = asked === undefined || pending ? id : `question:${id}`
  if (id !== before || pending || now === id || talk.of(about.value).word.trim() === '') about.value = now
}, { immediate: true, flush: 'sync' })
const begun = computed(() => talk.of(about.value))
const answers = computed(() => (about.value === issue.value.id ? undefined : question.value))
/** The answer that was chosen and waits for its word. That a question on Today was sent without one says nothing about this field. */
const chosen = computed(() => (begun.value.pending?.action === 'addComment' ? undefined : begun.value.pending))
/** What it says of itself is what is sent from it. */
const label = computed(() => (chosen.value ? t(chosen.value.action === 'declineIssue' ? 'projects.request.decline' : 'projects.request.changes') : answers.value ? t('projects.request.answer', { name: firstNameOf(answers.value.by) }) : t('projects.issue.comment')))
/** What is written is a comment, unless it was asked for as an answer: then it goes with that. */
async function send(text: string): Promise<void> {
  const mine = begun.value
  const pending = chosen.value
  const at = asked.value?.at
  const answered = answers.value !== undefined && isFor(firstNameOf(answers.value.by), text) ? answers.value.id : undefined
  await sends(mine, pending?.action ?? 'addComment', () => (pending === undefined ? addComment(issue.value, text, { answers: answered, onFailure: 'throw' }) : pending.send(text)))
  mine.pending = undefined
  // Taken back it is asked again, and a comment beside it is not what was asked for.
  mine.sent = { word: text, pending, at: pending || answered ? at : undefined }
  // Answered, the field is the issue's again before the answer is back: then it was not emptied here.
  if (mine.word.trim() === text.trim()) mine.word = ''
}
const triggers = computed((): ComposerTrigger[] => [{ sign: '@', label: t('projects.frame.people'), icon: 'at-sign', options: people.value.filter(({ id }) => id !== me.value?.id).map(({ id, name, role }) => ({ value: id, label: name, hint: role, insert: `@${firstNameOf(id)}` })) }])

const asked = useAsked(() => props.record)
watch([() => asked.value?.at, begun], ([at]) => takenBack(begun.value, at), { immediate: true, flush: 'post' })

const field = useTemplateRef<InstanceType<typeof Composer>>('field')
watch([() => issue.value.id, field], ([id, element], _, onCleanup) => { if (element) onCleanup(talk.field(id, element)) }, { immediate: true, flush: 'post' })
// A colleague was faster: the answer that waited is not asked for any more. Any other change of the issue leaves it.
watch([() => issue.value.id, () => issue.value.status, () => issue.value.reviewer], ([id], [before]) => { if (id === before) talk.of(id).pending = undefined })
useShortcuts(() => t('projects.nav.issue'), () => [{ keys: 'r', label: label.value, run: () => talk.ask(issue.value.id) }])
</script>

<template>
  <Composer ref="field" :class="{ stays }" v-model="begun.word" name="text" :label="label" :action="chosen?.action ?? 'addComment'" :draft-key="draftOf(about)" :triggers="triggers" :send="({ text }) => send(text)">
    <template v-if="chosen" #above>
      <p class="pending"><span role="alert">{{ chosen.asks() }}</span><Button size="sm" variant="ghost" :label="t('projects.issue.onlyComment')" @click="talk.ask(issue.id)"><template #icon><Icon name="x" /></template></Button></p>
    </template>
  </Composer>
</template>

<style scoped>
.stays { position: sticky; inset-block-end: var(--ui-sticky-bottom); z-index: 1; margin-block: calc(-1 * var(--ui-space-2)); padding-block: var(--ui-space-2); background: color-mix(in srgb, var(--ui-card-ground) calc(var(--ui-card-box) * 100%), var(--ui-bg)); }
.pending { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
</style>
