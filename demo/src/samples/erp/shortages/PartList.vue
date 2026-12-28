<script setup lang="ts">
// The parts that run out, grouped by what hangs on them: a customer, the hall, or only an order that
// has to go out in time.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useWords } from '../words'
import type { ShortageRow } from '../world/reads'

const props = defineProps<{ rows: readonly ShortageRow[]; current: string | undefined }>()
const { t } = useI18n()
const words = useWords()
const groups = computed(() => (['late', 'waits', 'soon'] as const).map((group) => ({ group, rows: props.rows.filter((row) => row.group === group) })).filter((each) => each.rows.length > 0))

const missing = (row: ShortageRow): string => t(row.lasts ? 'erp.shortages.from' : 'erp.shortages.on', { quantity: words.value.quantity(row.short, row.unit), day: words.value.day(row.day) })
/** What to know beside it: who waits, or until when to act. */
function weight({ orders, act }: ShortageRow): string {
  if (orders > 0) return t('erp.shortages.orders', { n: orders }, orders)
  return act === null ? '' : t(act.what === 'approve' ? 'erp.shortages.approveBy' : 'erp.shortages.orderBy', { day: words.value.day(act.by) })
}
</script>

<template>
  <nav class="parts" :aria-label="t('erp.shortages.list')">
    <section v-for="{ group, rows: parts } in groups" :key="group">
      <h2>{{ t(`erp.shortages.group.${group}`) }}<span>{{ parts.length }}</span></h2>
      <RouterLink v-for="row in parts" :key="row.item" class="part" :to="{ query: { part: row.item } }" :data-part="row.item" :aria-current="row.item === current || undefined">
        <strong>{{ row.name }}</strong>
        <span class="missing">{{ missing(row) }}</span>
        <span v-if="weight(row)" class="weight" :data-late="row.orders > 0 || undefined">{{ weight(row) }}</span>
      </RouterLink>
    </section>
  </nav>
</template>

<style scoped>
h2 { display: flex; justify-content: space-between; padding: var(--ui-space-4) var(--ui-space-4) var(--ui-space-2); font-size: var(--ui-text-sm); }
.part { display: grid; padding: var(--ui-space-3) var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink); text-decoration: none; }
.part[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
.missing, .weight { font-size: var(--ui-text-sm); }
.weight[data-late] { color: var(--ui-danger); }
</style>
