<script setup lang="ts">
// A delivery at the gate is counted, put away and booked in. One item is open at a time, so the numbers
// can be large; the button at the foot goes on to the next one, and with the last one into the racks.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { itemOf } from '../data/catalogue'
import { places } from '../data/places'
import { placesFor } from '../rules/incoming'
import { round } from '../rules/plan'
import type { Held } from '../rules/stock'
import { useWords } from '../words'
import type { Delivery } from '../world/incoming'
import CountLine from './CountLine.vue'
import ScanField from './ScanField.vue'
import { useBooking } from './useBooking'

const props = defineProps<{
  delivery: Delivery
  bins: readonly Held[]
  /** Goes to another delivery by its number; answers whether there is one. */
  find: (number: string) => boolean
}>()
const { t } = useI18n()
const words = useWords()
const { count, lines, current, next, missing, busy, error, go, goTo, waiting, takeBack } = useBooking(() => props.delivery, () => props.bins)

const taken = computed(() => lines.value.flatMap(({ laid }) => [...laid.good, ...laid.bad].map((put) => put.bin)))
/** Feet and fixing kits add up to nothing: of several items it says how many there are. */
const label = computed(() => {
  if (next.value !== undefined) return t('erp.receive.next', { name: next.value.name })
  const [line, ...more] = lines.value
  return line === undefined || more.length > 0 ? t('erp.receive.bookItems', { n: lines.value.length }, lines.value.length) : t('erp.act.bookIn', { quantity: words.value.quantity(line.count.quantity ?? 0, line.unit) })
})
const short = computed(() => missing.value.length > 0 && next.value === undefined)
const lost = computed(() => {
  const [line, ...more] = missing.value
  return line === undefined || more.length > 0 ? t('erp.receive.some') : words.value.quantity(round(line.open - (line.count.quantity ?? 0)), line.unit)
})

/** What a scanner or a hand put in: a line, a place for it, how many, or another delivery. */
function take(text: string): string | undefined {
  const code = text.toUpperCase()
  const line = lines.value.find((each) => each.item === code) ?? one(lines.value.filter((each) => each.name.toUpperCase().includes(code)))
  if (line !== undefined) return void goTo(line.item)
  const open = current.value
  if (/^\d+([.,]\d)?$/.test(code)) return void (open && (open.count.quantity = Number(code.replace(',', '.'))))
  if (places.some((place) => place.id === code)) {
    if (open === undefined) return undefined
    if (placesFor(props.bins, open.item, [], 'free').some(({ id }) => id === code)) return void (open.count.chosen = [code])
    const there = props.bins.find((bin) => bin.id === code)
    return there === undefined ? t('erp.receive.notThere', { bin: code, name: open.name }) : words.value.say('erp.refused.otherItem', { bin: code, itemName: itemOf(there.item).name })
  }
  if (code.startsWith('PO-')) return props.find(code) ? undefined : t('erp.receive.noDelivery', { order: code })
  return t('erp.receive.notIn', { text })
}
const one = <Row,>(rows: readonly Row[]): Row | undefined => (rows.length === 1 ? rows[0] : undefined)

const scan = useTemplateRef('scan')
useShortcuts(() => t('erp.receive.title'), () => [{ keys: 'mod+enter', label: label.value, inFields: true, when: waiting.value === undefined, run: () => void go() }])
defineExpose({ focus: () => scan.value?.focus() })
</script>

<template>
  <template v-if="waiting">
    <Banner :variant="waiting.refused ? 'danger' : 'warning'" :icon="waiting.refused ? undefined : 'wifi-off'" :title="t(waiting.refused ? 'erp.receive.refused' : 'erp.receive.notSent')">
      {{ waiting.refused ?? t('erp.receive.notSentText') }}
      <template #action><Button size="sm" @click="takeBack">{{ t('erp.receive.recount') }}</Button></template>
    </Banner>
    <ul class="held"><li v-for="line in lines" :key="line.item"><strong>{{ words.quantity(line.count.quantity ?? 0, line.unit) }}</strong> {{ line.name }}<span>{{ words.list(line.laid.good.map((put) => put.bin)) }}</span></li></ul>
  </template>

  <template v-else>
    <ScanField ref="scan" class="scan" ready :label="t('erp.receive.scan')" :take="take" />
    <ol class="lines">
      <CountLine v-for="line in lines" :key="line.item" :line="line" :order="delivery.id" :bins="bins" :taken="taken" :open="line.item === current?.item" :alone="lines.length === 1" @open="goTo(line.item)" />
    </ol>
    <div v-if="short" class="rest"><Field group :label="t('erp.receive.missing', { quantity: lost })">
      <RadioGroup v-model="count.rest" name="rest" :options="[{ value: 'later', label: t('erp.receive.later'), description: t('erp.receive.laterText') }, { value: 'close', label: t('erp.receive.close'), description: t('erp.receive.closeText', { supplier: delivery.supplierName }) }]" />
    </Field></div>
  </template>
  <slot />

  <PaneFoot v-if="!waiting">
    <p v-if="error" class="wrong" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p>
    <Button class="go" size="lg" variant="primary" :data-action="next ? undefined : 'bookReceipt'" :loading="busy" keys="mod+enter" @click="go">{{ label }}</Button>
  </PaneFoot>
</template>

<style scoped>
.lines, .held { display: grid; margin: 0; padding: 0; list-style: none; }
.lines { margin-block-start: var(--ui-space-3); }
.lines > :first-child { border-block-start: 0; }
.rest { margin-block: var(--ui-space-2) var(--ui-space-5); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.held { margin-block-start: var(--ui-space-4); }
.held li { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-2); padding-block: var(--ui-space-2); }
.held span { margin-inline-start: auto; color: var(--ui-muted); }
.wrong { flex: 1 0 100%; display: flex; align-items: baseline; gap: var(--ui-space-2); margin: 0; color: var(--ui-danger); }
.go { flex: 1; }
@container ui-pane (min-width: 40rem) { .scan { width: calc(50% - var(--ui-space-3)); } .go { flex: none; margin-inline-start: auto; min-width: 16rem; } }
</style>
