<script setup lang="ts">
// The one thing the plan asks for next, in a sentence with its button: a day that is too full first, then
// the orders that have to go out into the hall. With nothing to do there is no bar.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { formatNumber } from '../../../../../ui/format'
import RecordText from '../RecordText.vue'
import { formOf, useWords } from '../words'
import type { Board } from '../world/hall'
import type { Making } from './useMaking'

const props = defineProps<{ board: Board; making: Making; locked: boolean }>()
const { locale } = useI18n()
const words = useWords()
const n = (value: number): string => formatNumber(value, locale.value)
const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.production.${key}`, facts, count)

const full = computed(() => props.board.overloads.find((each) => each.relief !== null))
const step = computed(() => {
  if (full.value?.relief) {
    const { op, day, over, capacity, relief } = full.value
    return {
      strong: say('overLead', { op, over: n(over), day }, formOf(over)), text: say(relief.spare === null ? 'reliefStock' : 'reliefSpare', { order: relief.order, day: relief.day, hours: n(relief.hours), capacity: n(capacity) }),
      label: say('relief', { order: relief.order, day: relief.day }), action: 'moveOperation', run: () => props.making.move(relief.order, op, relief.day),
    }
  }
  const { release } = props.board
  if (release.length === 0) return undefined
  return { strong: '', text: say('releaseLead', { orders: words.value.list(release) }, release.length), label: say('releaseThem', { order: release[0] }, release.length), action: 'releaseProduction', run: () => props.making.release(release) }
})

const busy = ref(false)
async function run(): Promise<void> {
  if (busy.value || step.value === undefined) return
  busy.value = true
  await step.value.run()
  busy.value = false
}
</script>

<template>
  <ActionBar v-if="step" class="next">
    <template #lead><p><strong v-if="step.strong">{{ step.strong }}</strong>{{ step.strong && ' ' }}<RecordText :text="step.text" /></p></template>
    <Button variant="primary" :data-action="step.action" :disabled="locked" :loading="busy" @click="run">{{ step.label }}</Button>
  </ActionBar>
</template>

<style scoped>
p { margin: 0; color: var(--ui-ink-2); }
strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
