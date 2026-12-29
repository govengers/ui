<script setup lang="ts">
// What one work centre has to do on one day, and when that is too much, the one move that helps.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatNumber } from '../../../../../ui/format'
import RecordText from '../RecordText.vue'
import { formOf, useWords } from '../words'
import type { Crowded, Overload, ShownRelief } from '../world/hall'

const props = defineProps<{ op: string; day: string; hours: number; capacity: number; items: readonly { id: string; label: string; hours: number }[]; overload: Overload | undefined; /** It will be too much once the parts are here. */ crowded: Crowded | undefined }>()
defineSlots<{ /** The button for the move. */ default?: (props: { relief: ShownRelief; label: string }) => unknown }>()
const { t, locale } = useI18n()
const words = useWords()
const n = (value: number): string => formatNumber(value, locale.value)
const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.production.${key}`, facts, count)

const lead = computed(() => {
  if (props.overload) return say('overLead', { op: props.op, over: props.overload.over, day: props.day }, formOf(props.overload.over))
  if (props.crowded) return say('crowded', { op: props.op, over: props.crowded.over, day: props.day }, formOf(props.crowded.over))
  const left = Math.round((props.capacity - props.hours) * 100) / 100
  return left > 0 ? t('erp.production.roomLeft', { n: n(left) }, formOf(left)) : t('erp.production.full')
})
const relief = computed(() => props.overload?.relief ?? undefined)
const advice = computed(() => {
  if (props.overload === undefined) return props.crowded === undefined ? '' : say('joins', { orders: words.value.list(props.crowded.orders), hours: n(props.crowded.hours), capacity: n(props.crowded.capacity) }, props.crowded.orders.length)
  if (relief.value === undefined) return t('erp.production.noRelief')
  const { order, day, hours, spare } = relief.value
  return say(spare === null ? 'reliefStock' : 'reliefSpare', { order, day, hours: n(hours), capacity: n(props.capacity) })
})
</script>

<template>
  <div class="day">
    <p><strong :data-over="overload !== undefined || undefined">{{ lead }}</strong> <RecordText :text="advice" /></p>
    <ul><li v-for="item in items" :key="item.id"><span>{{ item.label }}</span><span>{{ t('erp.production.hours', { n: n(item.hours) }) }}</span></li></ul>
    <slot v-if="relief" :relief="relief" :label="say('relief', { order: relief.order, day: relief.day })" />
  </div>
</template>

<style scoped>
.day { display: grid; gap: var(--ui-space-3); justify-items: start; }
p { margin: 0; }
strong { font-weight: var(--ui-weight-semibold); }
strong[data-over] { color: var(--ui-danger); }
ul { display: grid; gap: var(--ui-space-1); justify-self: stretch; margin: 0; padding: 0; list-style: none; }
li { display: flex; gap: var(--ui-space-4); justify-content: space-between; color: var(--ui-ink-2); }
li span:last-child { flex: none; font-variant-numeric: tabular-nums lining-nums; }
</style>
