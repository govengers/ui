<script setup lang="ts">
// Where the next word on an issue is written: `@` names a colleague, who finds the question on Today.
// An answer that needs a word (talk.ts) says so here. What was begun stays with its issue.
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import type { ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useLift } from '../parts/lift'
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
const triggers = computed((): ComposerTrigger[] => [{ sign: '@', label: t('projects.frame.people'), icon: 'at-sign', options: people.value.filter(({ id }) => id !== me.value?.id).map(({ id, name, role }) => ({ value: id, label: name, hint: role, insert: `@${firstNameOf(id)}` })) }])

const field = useTemplateRef<InstanceType<typeof Composer>>('field')
onMounted(() => { talk.field = field.value ?? undefined })
onBeforeUnmount(() => { talk.field = undefined })
useLift(computed(() => (props.stays ? (field.value as ComponentPublicInstance | null)?.$el as HTMLElement | undefined : undefined)))
watch(() => [talk.word, issue.value.id], () => { talk.missing = '' })
useShortcuts(() => t('projects.nav.issue'), () => [{ keys: 'r', label: label.value, run: () => talk.ask() }])
</script>

<template>
  <Composer ref="field" :class="{ stays }" v-model="talk.word" name="text" :label="label" action="addComment" :draft-key="`lathwork.${issue.id}`" :triggers="triggers" :send="({ text }) => addComment(issue, text, { onFailure: 'throw' })">
    <template v-if="talk.missing" #above><p class="missing" role="alert">{{ talk.missing }}</p></template>
  </Composer>
</template>

<style scoped>
.stays { position: sticky; inset-block-end: var(--ui-sticky-bottom); z-index: 1; margin-block: calc(-1 * var(--ui-space-2)); padding-block: var(--ui-space-2); background: var(--ui-card-ground); }
.missing { margin-block-end: var(--ui-space-2); color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
