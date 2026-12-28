<script setup lang="ts">
// When an order ships, said the same way in every list and on every record: the day, how late that is,
// and, while something is tried out or has just changed, the day it was before.
import { useI18n } from 'vue-i18n'
import { useWords } from './words'

defineProps<{
  date: string | null
  /** Working days after the promise. */
  late: number
  /** The day before a change; shown struck through while it differs. */
  before?: string | null | undefined
  /** Everything is packed and could leave today. */
  ready?: boolean | undefined
}>()
const { t } = useI18n()
const words = useWords()
</script>

<template>
  <span class="ships">
    <s v-if="before && before !== date">{{ words.day(before) }}</s>
    <span v-if="ready" class="kept">{{ t('erp.sales.ready') }}</span>
    <template v-else-if="date">
      <span :key="date" :class="{ moved: before && before !== date }">{{ words.day(date) }}</span>
      <span v-if="late > 0" class="late">{{ t('erp.daysLate', { n: late }, late) }}</span>
      <span v-else :class="before && before !== date ? 'kept' : 'quiet'">{{ t('erp.asPromised') }}</span>
    </template>
  </span>
</template>

<style scoped>
.ships { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
s, .quiet { color: var(--ui-muted); }
.late { color: var(--ui-danger); }
.kept { color: var(--ui-success-ink); }
.moved { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) backwards; }
</style>
