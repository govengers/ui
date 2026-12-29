<script setup lang="ts">
// A balance the way an account carries it: without a sign, and beside it the side it stands on.
import { useI18n } from 'vue-i18n'
import { useWords } from './words'

defineProps<{ /** In cents, debit positive. */ amount: number }>()
const { t } = useI18n()
const { money } = useWords()
</script>

<template>
  <span class="balance">{{ money(Math.abs(amount)) }}<abbr v-if="amount !== 0" :title="t(amount > 0 ? 'accounting.reports.column.debit' : 'accounting.reports.column.credit')">{{ t(amount > 0 ? 'accounting.reports.side.debit' : 'accounting.reports.side.credit') }}</abbr><span v-else class="none" /></span>
</template>

<style scoped>
.balance { white-space: nowrap; }
/* The sides stand under each other, whatever the amount. */
abbr, .none { display: inline-block; width: 1.75em; padding-inline-start: 0.4em; color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-xs); text-align: start; text-decoration: none; cursor: inherit; }
</style>
