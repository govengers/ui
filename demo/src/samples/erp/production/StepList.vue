<script setup lang="ts">
// The five operations of an order, one under the other: what is done, what runs, and what waits for a
// part. Choosing one shows beside it what it needs, so that parts can be fetched a day ahead.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../ui/Card/Card.vue'
import { formatNumber } from '../../../../../ui/format'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ListItem } from '../../../../../ui/ItemList/items'
import { useWords } from '../words'
import type { Making } from '../world/hall'
import type { Step } from '../world/rows'
import { useHallWords } from './useHallWords'

const props = defineProps<{ making: Making | undefined }>()
const shown = defineModel<string | null>({ required: true })
defineEmits<{ open: [] }>()
const { t, locale } = useI18n()
const words = useWords()
const { waits } = useHallWords()

const signs = { done: 'circle-check', running: 'circle-dot', paused: 'pause', next: 'circle', open: 'circle' } as const
const items = computed(() => {
  if (props.making === undefined) return []
  const { row, steps } = props.making
  return steps.map((step): ListItem & { state: Step['state'] } => {
    const wait = step.state === 'done' ? undefined : waits.value(step, true)
    const of = t('erp.production.at.of', { made: step.made, quantity: row.quantity })
    return {
      id: step.op, title: t(`erp.op.${step.op}`), state: step.state,
      end: step.state === 'done' ? t('erp.production.day.done') : step.made > 0 || step.state === 'running' || step.state === 'paused' ? of : words.value.day(step.planned),
      text: wait ?? (step.state === 'paused' ? t('erp.making.paused') : t('erp.production.hours', { n: formatNumber(step.hours, locale.value) })),
    }
  })
})
const isWaiting = (id: string): boolean => (props.making?.steps.find((step) => step.op === id)?.waitsFor.length ?? 0) > 0
</script>

<template>
  <Card :title="t('erp.production.at.steps')" flush>
    <ItemList v-model="shown" :label="t('erp.production.at.steps')" :items="items" :of="making?.row.id" :loading="making === undefined" :loading-rows="5" @open="$emit('open')">
      <template #lead="{ item }"><Icon class="sign" :data-state="item.state" :name="signs[item.state]" /></template>
      <template #text="{ item }"><span :data-wait="isWaiting(item.id) || undefined">{{ item.text }}</span></template>
    </ItemList>
  </Card>
</template>

<style scoped>
.sign { color: var(--ui-muted); }
.sign[data-state="running"] { color: var(--ui-info); }
[data-wait] { color: var(--ui-warning-ink); }
</style>
