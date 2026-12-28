<script setup lang="ts">
// What was read from the document. Each value leads to its place on the page.
import { useI18n } from 'vue-i18n'
import type { Field, Id } from '../model/types'
import { useFacts } from '../parts/facts'
import PlaceRow from '../parts/PlaceRow.vue'

const props = defineProps<{ fields: readonly Field[]; names: Record<Id, string> }>()
defineEmits<{ shown: [] }>()
const { t } = useI18n()
const facts = useFacts(() => props.fields, () => props.names)
</script>

<template>
  <ul class="facts" :aria-label="t('documents.desk.facts')">
    <li v-for="fact in facts" :key="fact.key">
      <PlaceRow :block="fact.anchor" :label="t('documents.parts.showOnPage', { field: fact.label })" @shown="$emit('shown')"><span class="fact"><span class="label">{{ fact.label }}</span> <span class="value">{{ fact.value }}</span></span></PlaceRow>
    </li>
  </ul>
</template>

<style scoped>
.facts { display: grid; font-size: var(--ui-text-sm); margin: 0; padding: 0; list-style: none; }
.fact { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: var(--ui-space-3); }
.label { color: var(--ui-muted); }
.value { font-variant-numeric: tabular-nums; overflow-wrap: break-word; text-wrap: balance; }
</style>
