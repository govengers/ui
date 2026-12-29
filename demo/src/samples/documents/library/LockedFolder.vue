<script setup lang="ts">
// A folder that is there and closed: who can open it, and a way to ask them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type FolderRow } from '../world'

const props = defineProps<{ folder: FolderRow }>()
const { t } = useI18n()
const words = useWords()
const { run } = useCommand()
const person = computed(() => props.folder.keeper?.name ?? '')
const asked = computed(() => props.folder.keeper?.askedAt)
const ask = (): Promise<boolean> => run({ text: t('documents.library.asked', { person: person.value }), call: calls.askForAccess, params: { id: props.folder.id }, body: undefined })
</script>

<template>
  <EmptyState kind="no-access" :title="t('documents.library.locked')" :description="asked ? t('documents.library.askedAt', { person, at: words.since(asked) }) : t('documents.library.lockedHint', { person })">
    <template v-if="!asked" #action><Button data-action="askForAccess" @click="ask">{{ t('documents.library.ask', { person }) }}</Button></template>
  </EmptyState>
</template>
