<script setup lang="ts" generic="Query extends ListQuery, Item extends { id: string }">
// RecordNav: "3 of 90", the record before and the next one, on the page of a record. The order is that of
// the list it was opened from, as it was left (ui/way.ts): what is done to a record does not make it
// jump. Past the page of the list that was on screen it reads on, with the same filter and order.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import type { ListQuery, ListResponse, LiveTarget } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { formatNumber } from '../../format'
import { useShortcuts } from '../../shortcuts'
import { joined, keepWay, wayOf } from '../../way'

const props = defineProps<{
  /** The name the list goes by: the `way` of its SearchTable. */
  of: string
  id: string
  /** The page of a record. */
  to: (id: string) => RouteLocationRaw
  /** The read of the list, to go on past what was on screen. */
  target?: LiveTarget<Query, ListResponse<Item>> | undefined
}>()
const { t, locale } = useI18n()
const router = useRouter()
const number = (value: number): string => formatNumber(value, locale.value)

const way = computed(() => wayOf(props.of))
const at = computed(() => way.value?.ids.indexOf(props.id) ?? -1)
const previous = computed(() => way.value?.ids[at.value - 1])
const next = computed(() => (at.value < 0 ? undefined : way.value?.ids[at.value + 1]))
const place = computed(() => (way.value?.before ?? 0) + at.value + 1)
const total = computed(() => (way.value?.total == null ? undefined : Math.max(way.value.total, place.value)))

// ---- past the rows that were on screen ----
const connection = props.target ? useLiveConnection() : undefined
const reading = ref(false)
async function read(side: 'before' | 'after'): Promise<void> {
  const from = way.value
  if (!from || !props.target || !connection || reading.value) return
  reading.value = true
  const step = Math.min(50, Math.max(10, from.size))
  // A page of what is known comes with it: rows may have left the list since, and then the others moved up.
  const offset = Math.max(0, side === 'after' ? from.before + from.ids.length - step : from.before - step)
  try {
    const { items } = await connection.value.query(props.target, { ...from.query, offset, limit: side === 'after' ? 2 * step : from.before - offset + step } as unknown as Query)
    if (way.value === from) keepWay(props.of, joined(from, side, items.map((item) => item.id)))
  } catch { /* The way ends here; the list itself says what is wrong. */ }
  reading.value = false
}
watch([at, way], ([now, { ids, before, total: all } = { ids: [], before: 0, total: 0 }]) => {
  if (now < 0) return
  if (now === ids.length - 1 && all !== null && before + ids.length < all) void read('after')
  else if (now === 0 && before > 0) void read('before')
}, { immediate: true })

const go = (id: string | undefined): void => void (id !== undefined && router.push(props.to(id)))
useShortcuts(() => t('ui.shortcutsRecord'), () => (at.value < 0 ? [] : [
  { keys: 'j', label: t('ui.next'), when: next.value !== undefined, run: () => go(next.value) },
  { keys: 'k', label: t('ui.previous'), when: previous.value !== undefined, run: () => go(previous.value) },
]))
</script>

<template>
  <nav v-if="at >= 0 && (previous !== undefined || next !== undefined)" class="ui-record-nav" :aria-label="t('ui.recordNav')">
    <span class="ui-record-nav__place">{{ total === undefined ? number(place) : t('ui.positionOf', { n: number(place), total: number(total) }) }}</span>
    <Button variant="ghost" size="sm" :label="t('ui.previous')" keys="k" :to="to(previous ?? id)" :disabled="previous === undefined"><template #icon><Icon name="chevron-up" /></template></Button>
    <Button variant="ghost" size="sm" :label="t('ui.next')" keys="j" :to="to(next ?? id)" :disabled="next === undefined"><template #icon><Icon name="chevron-down" /></template></Button>
  </nav>
</template>

<style scoped>
.ui-record-nav { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
/* Its last figure stays where it is from record to record. */
.ui-record-nav__place { min-width: 4.5em; margin-inline-end: var(--ui-space-1); text-align: end; font-variant-numeric: tabular-nums; }
</style>
