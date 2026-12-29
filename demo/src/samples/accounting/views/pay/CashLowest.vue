<script setup lang="ts">
// The answer over the list: how low the account gets until wages are due, and on which condition. While
// that counts on customers who pay, what is certain without them stands right under it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Figure from '../../../../../../ui/Figure/Figure.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { useWords } from '../../parts/words'
import { linkTo } from '../../routes'
import { counted, overdueSum } from '../../state/cash'
import type { Payments } from './payments'

const props = defineProps<{ payments: Payments; loading: boolean }>()
const { t } = useI18n()
const { money, date } = useWords()
const { lowestSure, lowestHoped, why } = props.payments

const day = computed(() => (counted.value ? lowestHoped.value : lowestSure.value))
const low = computed(() => (counted.value ? day.value.withInvoices : day.value.committed))
/** What the figure does not say by itself: that it takes customers who pay to get there. */
const without = computed(() => (counted.value && low.value >= 0 && lowestSure.value.committed < 0 ? t('accounting.pay.cash.short', { amount: money(-lowestSure.value.committed), date: date(lowestSure.value.date) }) : undefined))
</script>

<template>
  <div class="lowest">
    <Figure size="lg" :label="t(`accounting.pay.cash.${counted ? 'lowest' : 'lowestSure'}`)" :value="low / 100" :format="(value) => money(Math.round(value * 100))" :note="loading ? undefined : why(day, counted)" :loading="loading" :data-short="low < 0 || undefined" />
    <p v-if="!loading && (without || (low < 0 && overdueSum > 0))" class="without">
      <Icon v-if="without" name="triangle-exclamation-point" size="sm" />
      <span>{{ without }}<template v-if="overdueSum > 0">{{ ' ' }}{{ t('accounting.pay.cash.overdue', { amount: money(overdueSum) }) }} <RouterLink :to="linkTo('invoices')">{{ t('accounting.pay.cash.remind') }}</RouterLink></template></span>
    </p>
  </div>
</template>

<style scoped>
.lowest { display: grid; align-content: start; gap: var(--ui-space-3); min-width: 0; }
.lowest [data-short] :deep(.ui-figure__value) { color: var(--ui-danger); }
.without { display: flex; gap: var(--ui-space-2); max-inline-size: var(--ui-content-max); margin: 0; text-wrap: pretty; }
.without > .ui-icon { flex: none; margin-block-start: calc((1lh - 1em) / 2); color: var(--ui-warning-ink); }
</style>
