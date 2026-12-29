<script setup lang="ts">
// What has become of a request to send something: it waits on the Desk, was sent, or was declined and why.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { runMarks } from '../marks'
import type { Request } from '../model'
import StateMark from '../parts/StateMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { get } from '../rules/tables'
import { useStore } from '../store'

const props = defineProps<{ request: Request; /** It is about another notice to the same guests. */ beside?: boolean }>()
const { t } = useI18n()
const { state } = useStore()
const { name, when } = useWords()
const run = computed(() => get(state.value, 'runs', props.request.run))
const waits = computed(() => props.request.state === 'pending')
const n = computed(() => (props.request.body.kind === 'send' ? props.request.body.version : 1))
const line = computed(() => (props.beside ? t(`agents.chat.send.${waits.value ? 'besideWaits' : 'besideSent'}`, { when: when(props.request.decidedAt ?? 0) }) : waits.value ? t('agents.chat.send.waits', { n: n.value }) : t(`agents.chat.send.${props.request.state === 'approved' ? 'approved' : 'declined'}`, { n: n.value, name: name(props.request.decidedBy), when: when(props.request.decidedAt ?? 0), line: run.value.line })))
const to = computed(() => (waits.value ? linkTo('desk', {}, { item: props.request.id }) : linkTo('runs.detail', { id: run.value.id })))
const note = useTemplateRef<HTMLElement>('note')
defineExpose({ focus: () => note.value?.querySelector('a')?.focus() })
</script>

<template>
  <p ref="note" class="sent"><StateMark :mark="runMarks[run.state]" /><span>{{ line }}</span><Button v-if="to" size="sm" :to="to">{{ t(waits ? 'agents.chat.send.decide' : 'agents.chat.send.run') }}</Button></p>
</template>

<style scoped>
.sent { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); margin: 0; font-size: var(--ui-text-sm); }
.sent > :nth-child(2) { min-inline-size: 0; }
</style>
