<script setup lang="ts">
// Everything that is different between two setups, before and after: the switches and limits as fields, the text by its words.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import DiffFields from '../../../../../ui/blocks/Diff/DiffFields.vue'
import type { SetupChange } from '../rules/changes'
import { useChangeWords } from './changeWords'

const props = defineProps<{ changes: readonly SetupChange[]; /** The names of both sides: "Version 14", "Draft 15". */ before: string; after: string }>()
const { t } = useI18n()
const { fieldsOf } = useChangeWords()
const fields = computed(() => fieldsOf(props.changes))
const text = computed(() => props.changes.find((change) => change.kind === 'text'))
</script>

<template>
  <div class="changes">
    <DiffFields v-if="fields.length > 0" :fields="fields" :before-label="before" :after-label="after" :label="t('agents.agent.draftBar.see')" />
    <Diff v-if="text" :tools="false" kind="lines" layout="unified" :context="1" :title="t('agents.agent.tab.text')" :before="text.before" :after="text.after" :before-label="before" :after-label="after" />
  </div>
</template>

<style scoped>
.changes { display: grid; gap: var(--ui-space-6); min-inline-size: 0; }
</style>
