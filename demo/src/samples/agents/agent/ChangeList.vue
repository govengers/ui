<script setup lang="ts">
// Everything a draft changes, before and after: the switches and limits as fields, the text by its words.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import DiffFields from '../../../../../ui/blocks/Diff/DiffFields.vue'
import type { Agent } from '../model'
import type { SetupChange } from '../rules/changes'
import { useChangeWords } from './changeWords'

const props = defineProps<{ agent: Agent; changes: readonly SetupChange[] }>()
const { t } = useI18n()
const { fieldsOf } = useChangeWords()
const fields = computed(() => fieldsOf(props.changes))
const text = computed(() => props.changes.find((change) => change.kind === 'text'))
const labels = computed(() => ({ before: props.agent.live === 0 ? t('agents.agent.nothingBefore') : t('agents.agent.version', { n: props.agent.live }), after: t('agents.agent.draft', { n: props.agent.live + 1 }) }))
</script>

<template>
  <div class="changes">
    <DiffFields v-if="fields.length > 0" :fields="fields" :before-label="labels.before" :after-label="labels.after" :label="t('agents.agent.draftBar.see')" />
    <Diff v-if="text" kind="lines" layout="unified" :context="1" :title="t('agents.agent.tab.text')" :before="text.before" :after="text.after" :before-label="labels.before" :after-label="labels.after" />
  </div>
</template>

<style scoped>
.changes { display: grid; gap: var(--ui-space-6); min-inline-size: 0; }
</style>
