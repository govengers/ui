<script setup lang="ts">
// Who needs what is in a purchase order: the production and customer orders that could not go on as
// planned without it, the first one first, each with the day and what it holds up.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../ui/Button/Button.vue'
import { formatNumber } from '../../../../ui/format'
import RecordLink from './RecordLink.vue'
import { useWords } from './words'
import type { ShownHang } from './world/incoming'

const props = withDefaults(defineProps<{ hangs: readonly ShownHang[]; /** The rest is a number that shows them. */ limit?: number; /** There is more than one item in it: each is said by name. */ named?: boolean; /** The customer orders that are late because of it. Those that wait for something else as well are not. */ delays?: readonly string[] | undefined }>(), { limit: 4 })
const { t, locale } = useI18n()
const words = useWords()
/** One more takes no more room than the line that says so. */
const all = ref(false)
const list = useTemplateRef('list')
async function showAll(): Promise<void> {
  const from = shown.value.length
  all.value = true
  await nextTick()
  // The button is gone: the first one it brought has the focus.
  list.value?.children[from]?.querySelector<HTMLElement>('a')?.focus()
}
const shown = computed(() => (all.value || props.hangs.length <= props.limit + 1 ? props.hangs : props.hangs.slice(0, props.limit)))
/** "16 pcs", and of those of whom it brings only a part, "10 of 16 pcs". */
function amount({ quantity, here, unit, name }: ShownHang['parts'][number]): string {
  const all = words.value.quantity(quantity, unit)
  const said = here === null || here >= quantity ? all : here === 0 ? t('erp.hangs.other', { quantity: all }) : t('erp.hangs.partOf', { part: formatNumber(here, locale.value), quantity: all })
  return props.named || props.hangs.some((hang) => hang.parts.length > 1) ? `${said} ${name}` : said
}
const needs = ({ parts, op, day }: ShownHang): string => t('erp.hangs.needs', { parts: words.value.list(parts.map(amount)), op: words.value.fact('op', op), day: words.value.day(day) })
/** Red is for a customer who waits because of this order. */
const isLate = ({ sale }: ShownHang): boolean => sale !== null && sale.daysLate > 0 && (props.delays === undefined || props.delays.includes(sale.id))
</script>

<template>
  <ul ref="list" class="hangs" :data-waits="shown.some((hang) => hang.until !== null) || undefined">
    <li v-for="hang in shown" :key="`${hang.order} ${hang.op}`">
      <span class="who"><RecordLink :id="hang.order" /><template v-if="hang.makes">, {{ hang.makes.quantity }} {{ hang.makes.name }}</template></span>
      <span class="needs">{{ needs(hang) }}</span>
      <span v-if="hang.until" class="until" :data-late="isLate(hang) || undefined">{{ t('erp.hangs.until', { day: words.day(hang.until) }) }}</span>
      <span v-if="hang.sale" class="sale"><RecordLink v-if="hang.sale.id !== hang.order" :id="hang.sale.id" /> {{ hang.sale.customer }}<template v-if="isLate(hang)">, <span class="late">{{ t('erp.daysLate', { n: hang.sale.daysLate }, hang.sale.daysLate) }}</span></template></span>
    </li>
    <li v-if="hangs.length > shown.length" class="rest"><Button size="sm" variant="ghost" @click="showAll">{{ t('erp.hangs.more', { n: hangs.length - shown.length }) }}</Button></li>
  </ul>
</template>

<style scoped>
.hangs { display: grid; margin: 0; padding: 0; list-style: none; container: hangs / inline-size; }
li { display: grid; grid-template: 'who who' 'needs until' 'sale sale' / minmax(0, 1fr) auto; column-gap: var(--ui-space-4); padding-block: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.who { grid-area: who; color: var(--ui-ink); text-wrap: balance; }
.needs { grid-area: needs; }
.until { grid-area: until; color: var(--ui-warning-ink); font-weight: var(--ui-weight-medium); }
.until[data-late], .late { color: var(--ui-danger); }
.sale { grid-area: sale; }
.rest { display: block; }
@container hangs (min-width: 44rem) {
  li { grid-template: 'who needs sale' / minmax(0, 6fr) minmax(0, 7fr) minmax(0, 5fr); }
  [data-waits] > li { grid-template: 'who needs until sale' / minmax(0, 6fr) minmax(0, 5fr) minmax(0, 3fr) minmax(0, 4fr); }
}
</style>
