<script setup lang="ts">
// A delivery that is not here yet: when it is due, what is on it, and the button for the moment the
// truck stands at the dock, however early or late that is.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import { useCommands } from '../commands'
import { docks } from '../data/places'
import RecordLink from '../RecordLink.vue'
import { useWords } from '../words'
import type { Delivery } from '../world/incoming'

const props = defineProps<{ delivery: Delivery; /** Docks with a truck. */ taken: readonly number[] }>()
const { t } = useI18n()
const words = useWords()
const send = useCommands()

const facts = computed((): Description[] => [
  { key: 'due', label: t('erp.receive.due'), value: props.delivery.announced ? t('erp.receive.window', { from: props.delivery.announced[0], to: props.delivery.announced[1] }) : words.value.weekday(props.delivery.due ?? '') },
  { key: 'contact', label: t('erp.receive.contact'), value: `${props.delivery.contact}, ${props.delivery.city}` },
])
const chosen = ref<number>()
const dock = computed({ get: () => (chosen.value !== undefined && !props.taken.includes(chosen.value) ? chosen.value : docks.find((each) => !props.taken.includes(each)) ?? null), set: (to) => { chosen.value = to ?? undefined } })
const busy = ref(false)
async function arrive(): Promise<void> {
  if (dock.value === null || busy.value) return
  busy.value = true
  await send('registerArrival', { id: props.delivery.id, body: { dock: dock.value } })
  busy.value = false
}
</script>

<template>
  <p v-if="delivery.overdue > 0" class="late">{{ t('erp.receive.overdue', { n: delivery.overdue, day: words.day(delivery.due ?? '') }, delivery.overdue) }}</p>
  <DescriptionList :items="facts" :columns="1" />
  <h3>{{ t('erp.receive.contents') }}</h3>
  <ul class="contents">
    <li v-for="line in delivery.lines.filter((each) => each.open > 0)" :key="line.item"><strong>{{ words.quantity(line.open, line.unit) }}</strong> <span>{{ line.name }}</span> <RecordLink :id="line.item" /></li>
  </ul>
  <slot />

  <PaneFoot>
    <SegmentedControl v-if="dock !== null" v-model="dock" class="docks" name="dock" :label="t('erp.receive.dock')" :options="docks.map((value) => ({ value, label: t('erp.receive.dockNo', { n: value }), disabled: taken.includes(value) }))" />
    <Button class="go" size="lg" variant="primary" data-action="registerArrival" :loading="busy" :disabled="dock === null" :reason="dock === null ? t('erp.receive.docksFull') : undefined" @click="arrive">{{ t('erp.receive.arrived') }}</Button>
  </PaneFoot>
</template>

<style scoped>
.late { margin: 0 0 var(--ui-space-3); color: var(--ui-warning-ink); font-weight: var(--ui-weight-medium); }
h3 { margin-block: var(--ui-space-6) var(--ui-space-2); font-size: var(--ui-text-md); }
.contents { display: grid; margin: 0; padding: 0; list-style: none; }
.contents li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); padding-block: var(--ui-space-2); }
.contents li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.contents strong { min-width: 5rem; font-variant-numeric: tabular-nums lining-nums; }
.contents :deep(.record) { margin-inline-start: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.go { flex: 1 0 auto; }
@container ui-pane (min-width: 40rem) { .go { flex: none; margin-inline-start: auto; min-width: 16rem; } }
</style>
