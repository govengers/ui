<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatAmount } from '../amount'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import NumberField from './NumberField.vue'

const items = reactive([
  { no: 'CB-2', name: 'Control box, 2 channels', price: 6490, pack: 1, quantity: 24 as number | null },
  { no: 'HS-4', name: 'Handset, 4 memories', price: 2130, pack: 12, quantity: 24 as number | null },
  { no: 'LL-12', name: 'LED light bar 1200', price: 5140, pack: 10, quantity: 10 as number | null },
])
const total = computed(() => items.reduce((sum, { price, quantity }) => sum + price * (quantity ?? 0), 0))
const count = computed(() => items.reduce((sum, { quantity }) => sum + (quantity ?? 0), 0))
const many = (quantity: number, one: string): string => `${quantity} ${one}${quantity === 1 ? '' : 's'}`
const placed = ref('')
watch(items, () => (placed.value = ''))
const { locale } = useI18n()
const money = (cents: number): string => formatAmount(cents, locale.value)

const ordered = 8
const before = ref(5)
const good = ref<number | null>(3)
const scrap = ref<number | null>(0)
const open = computed(() => ordered - before.value)
const now = computed(() => (good.value ?? 0) > open.value ? '' : [good.value && `${good.value} good`, scrap.value && `${scrap.value} scrap`].filter(Boolean).join(', '))
const reported = ref('')
function report(): void {
  reported.value = `Reported: ${now.value}.`
  before.value += good.value ?? 0
  good.value = scrap.value = 0
}
const sizes = reactive({ sm: 1500 as number | null, md: 1500 as number | null, lg: 1500 as number | null, xl: 1500 as number | null })
const castors = ref<number | null>(null)
const supplier = ref('Brandis Antriebe')
const days = ref<number | null>(30)
const hours = ref<number | null>(2.75)
const discount = ref<number | null>(2.5)
const steel = ref<number | null>(49.6)
const room = 90
const bin = ref<number | null>(120)
</script>

<template>
  <section>
    <h2>Quantities of an order</h2>
    <form class="order" @submit.prevent="placed = count ? `Ordered ${many(count, 'piece')} for EUR ${money(total)}.` : 'Nothing is in the order yet.'">
      <div v-for="item in items" :key="item.no" class="line">
        <div class="item"><strong>{{ item.name }}</strong><span>{{ item.no }}, {{ money(item.price) }} each{{ item.pack > 1 ? `, packs of ${item.pack}` : '' }}</span></div>
        <Field :label="`Quantity of ${item.name}`" hide-label><NumberField v-model="item.quantity" :name="`quantity-${item.no}`" :min="0" :max="500" :pack="item.pack > 1 ? item.pack : undefined" /></Field>
        <span class="sum">{{ money(item.price * (item.quantity ?? 0)) }}</span>
      </div>
      <div class="foot">
        <Button type="submit" variant="primary" data-action="placePurchase">Order {{ many(count, 'piece') }}</Button>
        <strong class="sum" aria-live="polite">EUR {{ money(total) }}</strong>
      </div>
      <p class="placed" role="status">{{ placed }}</p>
    </form>
  </section>

  <section>
    <h2>Reporting pieces with gloves on</h2>
    <form class="shop" @submit.prevent="report">
      <p class="state" role="status"><strong class="ui-display">{{ before }}</strong> of {{ ordered }} good pieces done<span v-if="reported">{{ reported }}</span></p>
      <Field label="Good pieces" :hint="open > 0 ? `${many(open, 'piece')} to go.` : 'The order is complete.'"><NumberField v-model="good" name="good" size="xl" :min="0" :max="open" block /></Field>
      <Field label="Scrap"><NumberField v-model="scrap" name="scrap" size="xl" :min="0" :max="50" block /></Field>
      <Button type="submit" size="lg" variant="primary" block :disabled="!good && !scrap" reason="Count at least one piece." data-action="reportPieces">Report {{ now || 'pieces' }}</Button>
    </form>
  </section>

  <section>
    <h2>Filling a bin with castors</h2>
    <Field label="Castors, 125 mm" hint="Packs of 12. The bin holds seven of them."><NumberField v-model="castors" name="castors" :min="0" :max="90" :pack="12" unit="pcs" placeholder="0" /></Field>
  </section>

  <section>
    <h2>Hours, a discount, metres of steel</h2>
    <div class="grid">
      <Field label="Hours on Tuesday" hint="2.75 are 2 hours 45 minutes."><NumberField v-model="hours" name="hours" unit="h" :min="0" :max="24" :step="0.25" :buttons="false" /></Field>
      <Field label="Discount for paying early"><NumberField v-model="discount" name="discount" unit="%" :min="0" :max="100" :digits="1" :buttons="false" /></Field>
      <Field label="Steel tube 60 x 60 x 3"><NumberField v-model="steel" name="steel" unit="m" :min="0" :step="6.2" /></Field>
    </div>
  </section>

  <section>
    <h2>Terms of a supplier</h2>
    <div class="grid">
      <Field label="Supplier"><Input v-model="supplier" name="supplier" /></Field>
      <Field label="Days to pay"><NumberField v-model="days" name="days" unit="days" :min="0" :max="120" :buttons="false" align="start" /></Field>
    </div>
  </section>

  <section>
    <h2>Booking goods into a bin</h2>
    <div class="grid">
      <Field label="Put into A-05-1" :error="(bin ?? 0) > room ? `The bin has room for ${room}.` : undefined"><NumberField v-model="bin" name="bin" unit="pcs" :min="0" :max="room" /></Field>
      <Field label="Booked in" hint="By Karim, today at 07:35."><NumberField :model-value="60" name="booked" unit="pcs" readonly /></Field>
      <Field label="Second delivery" hint="When the first one is complete."><NumberField :model-value="24" name="second" unit="pcs" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Four sizes</h2>
    <div class="row"><NumberField v-for="size in (['sm', 'md', 'lg', 'xl'] as const)" :key="size" v-model="sizes[size]" :size="size" unit="pcs" :name="`size-${size}`" :aria-label="`Quantity, ${size}`" /></div>
  </section>
</template>

<style scoped>
.order { display: grid; grid-template-columns: minmax(0, 1fr); max-width: 42rem; }
/* As wide as its box, whatever the Field says under it. */
.line > .ui-field { width: 10rem; }
.line { display: grid; grid-template-columns: minmax(0, 1fr) auto 6rem; gap: var(--ui-space-2) var(--ui-space-4); align-items: center; padding-block: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.item { display: grid; }
.item strong { font-weight: var(--ui-weight-medium); }
.item span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sum { text-align: end; }
.foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); padding-block-start: var(--ui-space-4); }
.shop { display: grid; gap: var(--ui-space-4); max-width: 22rem; }
.state { color: var(--ui-ink-2); }
.state strong { color: var(--ui-ink); font-size: var(--ui-text-2xl); }
.state span { display: block; font-size: var(--ui-text-sm); }
.placed { padding-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 48rem; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
@media (max-width: 40rem) {
  .line { display: flex; flex-wrap: wrap; justify-content: space-between; }
  .item { width: 100%; }
}
</style>
