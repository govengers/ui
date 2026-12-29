<script setup lang="ts">
// When an order ships, said the same way in every list and on every record: the day, and how late that is.
import { useI18n } from 'vue-i18n'
import { useWords } from './words'

defineProps<{
  date: string | null
  /** Days after the promise. */
  late: number
  /** Another day than before, by something that is tried out or has just been done: that it holds is news then. */
  changed?: boolean | undefined
  /** Nobody was promised it: what is made for stock. */
  free?: boolean | undefined
  /** Everything is packed and could leave today. */
  ready?: boolean | undefined
}>()
const { t } = useI18n()
const words = useWords()
</script>

<template>
  <span class="ships">
    <span v-if="ready" class="kept">{{ t('erp.sales.ready') }}</span>
    <template v-else-if="date">
      <span :key="date" :class="{ moved: changed }">{{ words.day(date) }}</span>
      <span v-if="late > 0" class="late">{{ t('erp.daysLate', { n: late }, late) }}</span>
      <span v-else-if="!free" :class="changed ? 'kept' : 'quiet'">{{ t('erp.asPromised') }}</span>
    </template>
  </span>
</template>

<style scoped>
.ships { display: inline-flex; flex-wrap: wrap; column-gap: var(--ui-space-2); }
.quiet { color: var(--ui-muted); }
.late { color: var(--ui-danger); }
.kept { color: var(--ui-success-ink); }
.moved { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) backwards; }
</style>
