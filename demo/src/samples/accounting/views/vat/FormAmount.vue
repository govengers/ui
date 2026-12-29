<script setup lang="ts">
// An amount in a column of the form: its printed field number at the start, the amount at the end, and
// what has changed since the visitor was last here.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useChanged } from '../../../../../../ui/changed'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import { useWords } from '../../parts/words'

const props = defineProps<{
  field?: string | undefined
  /** Undefined: this column has nothing in this line. */
  amount?: number | undefined
  /** The base stands in whole euros. */
  whole?: boolean | undefined
  since?: number | undefined
  loading?: boolean
  signed?: boolean
}>()
const { t } = useI18n()
const { money, euros } = useWords()
const { changed } = useChanged(() => props.amount ?? 0)
const more = computed(() => (props.since === undefined || props.amount === undefined ? 0 : props.amount - props.since))
const written = computed(() => (props.amount === undefined ? '' : props.whole ? euros(props.amount) : money(props.amount, { signed: props.signed ?? false })))
const moved = computed(() => `${more.value > 0 ? '+' : ''}${props.whole ? euros(more.value) : money(more.value)}`)
</script>

<template>
  <span class="amount">
    <span v-if="field" class="field" :title="t('accounting.vat.field', { field })"><span class="ui-visually-hidden">{{ t('accounting.vat.field', { field }) }}: </span><span aria-hidden="true">{{ field }}</span></span>
    <Skeleton v-if="loading" width="4rem" />
    <template v-else>
      <span v-if="more !== 0" class="since" :title="t('accounting.vat.since', { amount: moved })">{{ moved }}</span>
      <span :class="{ 'ui-changed': changed }">{{ written }}</span>
    </template>
  </span>
</template>

<style scoped>
.amount { display: flex; align-items: baseline; justify-content: flex-end; gap: var(--ui-space-3); }
/* Where the form prints it: before the figure, small, and never in the way of the sum. */
.field { margin-inline-end: auto; color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; }
.since { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
