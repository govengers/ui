<script setup lang="ts">
// Where the next word on an issue is written: `@` names a colleague, who finds the question on Today.
// An answer that needs a word (talk.ts) says so here. What was begun stays with its issue.
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import { openQuestion } from '../rules/today'
import type { IssueRecord } from '../server/reads'
import { useTalk } from './talk'

const props = defineProps<{ record: IssueRecord; /** In one long column the end is far away: it can be written from anywhere in it. */ stays?: boolean | undefined }>()
const { t } = useI18n()
const talk = useTalk()
const { addComment } = useCommands()
const { people, me, firstNameOf } = useDirectory()

const issue = computed(() => props.record.issue)
const question = computed(() => (me.value ? openQuestion(props.record.entries, me.value) : undefined))
const label = computed(() => (question.value ? t('projects.request.answer', { name: firstNameOf(question.value.by) }) : t('projects.issue.comment')))
/** What is written is a comment, unless it was asked for as an answer: then it goes with that. */
async function send(text: string): Promise<void> {
  if (talk.pending === undefined) return void await addComment(issue.value, text, { onFailure: 'throw' })
  await talk.pending.send(text)
  talk.pending = undefined
}
const triggers = computed((): ComposerTrigger[] => [{ sign: '@', label: t('projects.frame.people'), icon: 'at-sign', options: people.value.filter(({ id }) => id !== me.value?.id).map(({ id, name, role }) => ({ value: id, label: name, hint: role, insert: `@${firstNameOf(id)}` })) }])

const field = useTemplateRef<InstanceType<typeof Composer>>('field')
onMounted(() => { talk.field = field.value ?? undefined })
onBeforeUnmount(() => { talk.field = undefined })
// Another issue, or a colleague was faster: the answer that waited is not asked for any more.
watch(() => [issue.value.id, issue.value.status], () => { talk.pending = undefined })
useShortcuts(() => t('projects.nav.issue'), () => [{ keys: 'r', label: label.value, run: () => talk.ask() }])
</script>

<template>
  <Composer ref="field" :class="{ stays }" v-model="talk.word" name="text" :label="label" :action="talk.pending?.action ?? 'addComment'" :draft-key="`lathwork.${issue.id}`" :triggers="triggers" :send="({ text }) => send(text)">
    <template v-if="talk.pending" #above>
      <p class="pending"><span role="alert">{{ talk.pending.asks }}</span><Button size="sm" variant="ghost" :label="t('projects.issue.onlyComment')" @click="talk.ask()"><template #icon><Icon name="x" /></template></Button></p>
    </template>
  </Composer>
</template>

<style scoped>
.stays { position: sticky; inset-block-end: var(--ui-sticky-bottom); z-index: 1; margin-block: calc(-1 * var(--ui-space-2)); padding-block: var(--ui-space-2); background: var(--ui-card-ground); }
.pending { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
</style>
