<script setup lang="ts">
// One item of a delivery: how many came, into which places they go, and whether some are damaged. It
// begins with what was ordered. Looked at, it folds to a line with a check; a press opens it again.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import NumberField from '../../../../../ui/NumberField/NumberField.vue'
import type { ListOption } from '../../../../../ui/listbox'
import FileUpload from '../../../../../ui/blocks/FileUpload/FileUpload.vue'
import { placesFor, type Put } from '../rules/incoming'
import type { Held } from '../rules/stock'
import { useWords } from '../words'
import { calls, live, uploads } from '../world'
import type { OpenLine } from './useBooking'

const props = defineProps<{
  line: OpenLine
  /** The purchase order it belongs to: photos of damage go to it. */
  order: string
  bins: readonly Held[]
  /** Every place this delivery uses already. */
  taken: readonly string[]
  open: boolean
  /** It is the only one: there is nothing to fold. */
  alone: boolean
}>()
const emit = defineEmits<{ open: [] }>()
const { t } = useI18n()
const words = useWords()
const amount = (quantity: number): string => words.value.quantity(quantity, props.line.unit)

const puts = computed(() => props.line.laid.good)
const summary = computed(() => `${amount(props.line.count.quantity ?? 0)}${props.line.count.checked && puts.value.length > 0 ? `, ${words.value.list(puts.value.map((put) => put.bin))}` : ''}`)
/** The places for one part of it: the one it has, then the others that have room. */
function choices(put: Put, state: 'free' | 'inspection' = 'free'): ListOption[] {
  return placesFor(props.bins, props.line.item, props.taken.filter((bin) => bin !== put.bin), state).map(({ id, room, empty }) => ({ value: id, label: id, hint: t(empty ? 'erp.receive.roomEmpty' : 'erp.receive.room', { quantity: amount(room) }) }))
}
const roomIn = (put: Put, state: 'free' | 'inspection' = 'free'): string => choices(put, state).find((option) => option.value === put.bin)?.hint ?? ''
function choose(index: number, bin: string | number | null): void {
  if (bin === null) return
  props.line.count.chosen = [...puts.value.slice(0, index).map((put) => put.bin), String(bin)]
}
const bad = computed({
  get: () => props.line.count.damaged,
  set: (some) => { Object.assign(props.line.count, { damaged: some, bad: some ? props.line.count.bad ?? 1 : props.line.count.bad }) },
})
</script>

<template>
  <li class="line" :data-open="open || undefined" :data-line="line.item">
    <component :is="alone ? 'div' : 'button'" class="head" v-bind="alone ? {} : { type: 'button', 'aria-expanded': open }" @click="alone || emit('open')">
      <Icon v-if="!alone" :name="line.count.checked && !open ? 'circle-check' : 'circle'" class="sign" :data-checked="(line.count.checked && !open) || undefined" />
      <strong>{{ line.name }}</strong><code>{{ line.item }}</code>
      <span v-if="!open" class="summary">{{ summary }}</span>
    </component>

    <div v-if="open" class="body">
      <Field class="count" :label="t('erp.receive.counted')">
        <template #aside><span class="aside">{{ line.received > 0 ? t('erp.receive.stillToCome', { quantity: amount(line.open), of: amount(line.ordered) }) : t('erp.receive.ordered', { quantity: amount(line.open) }) }}</span></template>
        <NumberField v-model="line.count.quantity" size="xl" block :name="`count-${line.item}`" :unit="words.unit(line.unit)" :min="0" :max-digits="line.unit === 'pcs' ? 0 : 1" />
      </Field>

      <div class="places">
        <Field v-for="(put, index) in puts" :key="index" :label="puts.length === 1 ? t('erp.receive.putInto') : t('erp.receive.putSome', { quantity: amount(put.quantity) })">
          <template #aside><span class="aside">{{ roomIn(put) }}</span></template>
          <Combobox :model-value="put.bin" size="lg" :name="`place-${line.item}${index > 0 ? `-${index + 1}` : ''}`" :options="choices(put)" required @update:model-value="choose(index, $event)" />
        </Field>
      </div>

      <div class="damage">
        <Checkbox v-model="bad" :name="`damaged-${line.item}`" :label="t('erp.receive.damaged')" />
        <template v-if="line.count.damaged">
          <Field :label="t('erp.receive.howMany')"><NumberField v-model="line.count.bad" size="lg" block :name="`bad-${line.item}`" :unit="words.unit(line.unit)" :min="1" :max="line.count.quantity ?? undefined" /></Field>
          <Field v-for="put in line.laid.bad" :key="put.bin" :label="t('erp.receive.apart')" :hint="t('erp.receive.apartHint')">
            <Combobox :model-value="put.bin" size="lg" :name="`apart-${line.item}`" :options="choices(put, 'inspection')" required @update:model-value="line.count.blocked = $event === null ? undefined : String($event)" />
          </Field>
          <Field class="photos" :label="t('erp.receive.photos')" optional>
            <FileUpload name="photos" shape="line" :upload="uploads.damage" :params="{ order }" :files="live.photos" :filter="{ where: { and: [{ field: 'order', op: 'eq', value: order }] } }" :remove="calls.deletePhoto" :max-files="6" />
          </Field>
        </template>
      </div>
    </div>
  </li>
</template>

<style scoped>
.line { border-block-start: var(--ui-border-width) solid var(--ui-divider); container: count-line / inline-size; }
.head { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); width: 100%; margin: 0; padding: var(--ui-space-3) 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; }
button.head { min-height: var(--ui-control-h-lg); cursor: pointer; }
strong { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); }
.line:not([data-open]) strong { font-size: var(--ui-text-md); }
code { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sign { align-self: center; color: var(--ui-muted); }
.sign[data-checked] { color: var(--ui-success); }
.summary { margin-inline-start: auto; font-variant-numeric: tabular-nums lining-nums; }
@media (hover: hover) { button.head:hover strong { text-decoration: underline; text-underline-offset: 0.2em; } }

.body { display: grid; gap: var(--ui-space-4) var(--ui-space-6); padding-block-end: var(--ui-space-5); }
.line[data-open] .body { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) backwards; }
.aside { color: var(--ui-ink-2); font-variant-numeric: tabular-nums lining-nums; }
.places, .damage { display: grid; align-content: start; gap: var(--ui-space-3) var(--ui-space-6); }
/* With room the number stands beside its places, as they are read together. */
@container count-line (min-width: 38rem) {
  .body, .damage { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .damage, .damage > :is(:first-child, .photos) { grid-column: 1 / -1; }
}
</style>
