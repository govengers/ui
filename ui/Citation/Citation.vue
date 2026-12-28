<script setup lang="ts">
// Citation: a small number behind a sentence that opens the passage it rests on. For a text that a
// template writes; numbers inside a text somebody else wrote (an agent's markdown) are CitationText's.
import { useI18n } from 'vue-i18n'
import Popover from '../Popover/Popover.vue'
import CitationCard from './CitationCard.vue'
import type { CitationSource } from './citations'

defineProps<{ n: number; source: CitationSource }>()
const emit = defineEmits<{ open: [source: CitationSource] }>()
const { t } = useI18n()
</script>

<template>
  <Popover :label="source.title">
    <template #trigger="{ toggle, expanded }">
      <button type="button" class="ui-citation-mark" :aria-label="t('ui.source', { n, title: source.title })" v-bind="expanded" @click="toggle">{{ n }}</button>
    </template>
    <CitationCard :source="source" can-open @open="emit('open', source)" />
  </Popover>
</template>

<style src="./mark.css"></style>
<style scoped>
/* A template writes a space in front of it. */
.ui-citation-mark { margin-inline-start: 0; }
</style>
