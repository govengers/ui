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
import { formOf, useWords } from '../words'
import type { Delivery } from '../world/incoming'
import CountLine from './CountLine.vue'
import ScanField from './ScanField.vue'
import { useBooking, type OpenLine } from './useBooking'

const props = defineProps<{
  delivery: Delivery
  bins: readonly Held[]
  /** Goes to another delivery by its number; answers whether there is one. */
  find: (number: string) => boolean
  /** It is not on the screen: nobody books in what is not to be seen. */
  covered: boolean
}>()
const { t } = useI18n()
const words = useWords()
const { lines, current, next, missing, busy, error, go, goTo, turn, waiting, takeBack, again } = useBooking(() => props.delivery, () => props.bins)

const taken = computed(() => lines.value.flatMap(({ laid }) => [...laid.good, ...laid.bad].map((put) => put.bin)))
/** Feet and fixing kits add up to nothing: of several items it says how many there are. */
const label = computed(() => {
  if (next.value !== undefined) return t('erp.receive.next', { name: next.value.name })
  const [line, ...more] = lines.value
  return line === undefined || more.length > 0 ? t('erp.receive.bookItems', { n: lines.value.length }, lines.value.length) : t('erp.act.bookIn', { quantity: words.value.quantity(line.count.quantity ?? 0, line.unit) })
})
const short = computed(() => missing.value.length > 0 && next.value === undefined)
/** Two items can be short for two reasons: each is asked for by itself. */
function lost({ name, unit, open, count: { quantity } }: OpenLine): string {
  const left = round(open - (quantity ?? 0))
  const said = words.value.quantity(left, unit)
  return t('erp.receive.missing', { quantity: lines.value.length === 1 ? said : `${said} ${name}` }, formOf(left))
}
/** What closing it means for the order: it stays open for a part of another day, and for what else is missing and comes. */
function closing({ item }: OpenLine): string {
  const key = lines.value.some((line) => line.later) ? 'closePart' : missing.value.some((line) => line.item !== item && line.count.rest === 'later') ? 'closeOne' : 'closeText'
  return t(`erp.receive.${key}`, { supplier: props.delivery.supplierName })
}

/** What a scanner or a hand put in: a line, a place for it, how many, or another delivery. */
function take(text: string): string | undefined {
  const code = text.toUpperCase()
  const open = current.value
  const known = lines.value.find((each) => each.item === code)
  // A number is a number first: "12" is how many came, though a castor of 125 mm has it in its name.
  if (known === undefined && open !== undefined && (open.unit === 'pcs' ? /^\d+$/ : /^\d+([.,]\d)?$/).test(code)) return void (open.count.quantity = Number(code.replace(',', '.')))
  const line = known ?? one(lines.value.filter((each) => each.name.toUpperCase().includes(code)))
  if (line !== undefined) return void goTo(line.item)
  if (places.some((place) => place.id === code)) {
    if (open === undefined) return undefined
    const other = lines.value.find((each) => each.item !== open.item && [...each.laid.good, ...each.laid.bad].some((put) => put.bin === code))
    if (other !== undefined) return t('erp.receive.forOther', { bin: code, name: other.name })
    // The place is for the good ones; with none of them it is for those that go apart, or nothing would come of the scan.
    if (open.laid.bad.some((put) => put.bin === code)) return undefined
    const apart = open.laid.good.length === 0 && open.laid.bad.length > 0
    if (placesFor(props.bins, open.item, [], apart ? 'inspection' : 'free').some(({ id }) => id === code)) return void (open.count[apart ? 'apart' : 'chosen'] = [code])
    const there = props.bins.find((bin) => bin.id === code)
    return there === undefined ? t('erp.receive.notThere', { bin: code, name: open.name }) : words.value.say('erp.refused.otherItem', { bin: code, itemName: itemOf(there.item).name })
  }
  if (code.startsWith('PO-')) return props.find(code) ? undefined : t('erp.receive.noDelivery', { order: code })
  return t('erp.receive.notIn', { text })
}
/** What was sent, or is to be: not what the racks would suggest by now. */
const held = computed(() => (waiting.value?.body.counted ?? []).map(({ item, bin, quantity, damaged }) => ({ item, bin, damaged, name: itemOf(item).name, quantity: words.value.quantity(quantity, itemOf(item).unit) })))
const one = <Row,>(rows: readonly Row[]): Row | undefined => (rows.length === 1 ? rows[0] : undefined)

const scan = useTemplateRef('scan')
/** What still stands in the field for the scanner comes first: a number nobody has seen in the count is not booked, nor passed over. */
function press(): void {
  if (scan.value?.enterRest()) return turn()
  void go()
}
useShortcuts(() => t('erp.receive.title'), () => [{ keys: 'mod+enter', label: label.value, inFields: true, when: waiting.value === undefined && !props.covered, run: press }])
defineExpose({ focus: () => scan.value?.focus() })
</script>

<template>
  <template v-if="waiting">
    <Banner :variant="waiting.refused ? 'danger' : 'warning'" :icon="waiting.refused ? undefined : 'wifi-off'" :title="t(waiting.refused ? 'erp.receive.refused' : 'erp.receive.notSent')">
      {{ waiting.refused ?? t(waiting.out ? 'erp.receive.noAnswer' : 'erp.receive.notSentText') }}
      <!-- What may have arrived is not counted a second time. -->
      <template #action><Button v-if="waiting.out" size="sm" @click="again">{{ t('erp.receive.sendNow') }}</Button><Button v-else size="sm" @click="takeBack">{{ t('erp.receive.recount') }}</Button></template>
    </Banner>
    <ul class="held"><li v-for="put in held" :key="put.bin"><strong>{{ put.quantity }}</strong> {{ put.name }}<span :data-damaged="put.damaged || undefined">{{ put.damaged ? t('erp.receive.damagedIn', { bin: put.bin }) : put.bin }}</span></li></ul>
  </template>

  <template v-else>
    <!-- While it is booked nothing of it changes: what one types then would be in no delivery. -->
    <div :inert="busy || undefined">
      <ScanField ref="scan" class="scan" ready :label="t('erp.receive.scan')" :take="take" />
      <ol class="lines">
        <CountLine v-for="line in lines" :key="line.item" :line="line" :order="delivery.id" :bins="bins" :taken="taken" :open="line.item === current?.item" :alone="lines.length === 1" @open="goTo(line.item)" />
      </ol>
      <div v-if="short" class="rest"><Field v-for="line in missing" :key="line.item" group :label="lost(line)">
        <RadioGroup v-model="line.count.rest" :name="`rest-${line.item}`" :options="[{ value: 'later', label: t('erp.receive.later'), description: t('erp.receive.laterText') }, { value: 'close', label: t('erp.receive.close'), description: closing(line) }]" />
      </Field></div>
    </div>
  </template>
  <slot />

  <PaneFoot v-if="!waiting">
    <p v-if="error" class="wrong" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p>
    <Button class="go" size="lg" variant="primary" :data-action="next ? undefined : 'bookReceipt'" :loading="busy" keys="mod+enter" @click="press">{{ label }}</Button>
  </PaneFoot>
</template>

<style scoped>
.lines, .held { display: grid; margin: 0; padding: 0; list-style: none; }
.lines { margin-block-start: var(--ui-space-3); }
.lines > :first-child { border-block-start: 0; }
.rest { display: grid; gap: var(--ui-space-5); margin-block: var(--ui-space-2) var(--ui-space-5); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.held { margin-block-start: var(--ui-space-4); }
.held li { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-2); padding-block: var(--ui-space-2); }
.held span { margin-inline-start: auto; color: var(--ui-muted); }
.held span[data-damaged] { color: var(--ui-warning-ink); }
.wrong { flex: 1 0 100%; display: flex; align-items: baseline; gap: var(--ui-space-2); margin: 0; color: var(--ui-danger); }
.go { flex: 1; }
@container ui-pane (min-width: 40rem) { .scan { width: calc(50% - var(--ui-space-3)); } .go { flex: none; margin-inline-start: auto; min-width: 16rem; } }
</style>
