<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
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
const { locale } = useI18n()
const money = (cents: number): string => formatAmount(cents, locale.value)

const ordered = 8
const before = ref(5)
const good = ref<number | null>(3)
const scrap = ref<number | null>(0)
const castors = ref<number | null>(null)
const supplier = ref('Brandis Antriebe')
const days = ref<number | null>(30)
const hours = ref<number | null>(2.75)
const discount = ref<number | null>(2.5)
const steel = ref<number | null>(49.6)
</script>

<template>
  <section>
    <h2>Quantities of an order</h2>
    <form class="order" @submit.prevent>
      <div v-for="item in items" :key="item.no" class="line">
        <div class="item"><strong>{{ item.name }}</strong><span>{{ item.no }}, {{ money(item.price) }} each{{ item.pack > 1 ? `, packs of ${item.pack}` : '' }}</span></div>
        <Field :label="`Quantity of ${item.name}`" hide-label><NumberField v-model="item.quantity" :name="`quantity-${item.no}`" :min="0" :max="500" :pack="item.pack > 1 ? item.pack : undefined" /></Field>
        <span class="sum">{{ money(item.price * (item.quantity ?? 0)) }}</span>
      </div>
      <div class="foot"><Button type="submit" variant="primary" data-action="placePurchase">Order 3 items</Button><strong class="sum">{{ money(total) }}</strong></div>
    </form>
  </section>

  <section>
    <h2>Reporting pieces with gloves on</h2>
    <div class="shop">
      <p class="state"><strong class="ui-display">{{ before }}</strong> of {{ ordered }} pieces done</p>
      <Field label="Good pieces"><NumberField v-model="good" name="good" size="xl" :min="0" :max="ordered - before" block /></Field>
      <Field label="Scrap"><NumberField v-model="scrap" name="scrap" size="xl" :min="0" :max="ordered" block /></Field>
      <Button size="lg" variant="primary" block data-action="reportPieces">Report {{ good ?? 0 }} {{ good === 1 ? 'piece' : 'pieces' }}</Button>
    </div>
  </section>

  <section>
    <h2>A typed quantity becomes whole packs</h2>
    <Field label="Castors, 125 mm" hint="Sold in packs of 12. The bin has room for 90."><NumberField v-model="castors" name="castors" :min="0" :max="90" :pack="12" unit="pcs" placeholder="0" /></Field>
  </section>

  <section>
    <h2>Hours, a percentage, metres</h2>
    <div class="grid">
      <Field label="Hours on Tuesday" hint="Up and Down go by a quarter."><NumberField v-model="hours" name="hours" unit="h" :min="0" :max="24" :step="0.25" :buttons="false" /></Field>
      <Field label="Discount for paying early"><NumberField v-model="discount" name="discount" unit="%" :min="0" :max="100" :digits="1" :buttons="false" /></Field>
      <Field label="Steel tube 60 x 60 x 3"><NumberField v-model="steel" name="steel" unit="m" :min="0" :step="6.2" /></Field>
    </div>
  </section>

  <section>
    <h2>Among fields of words</h2>
    <div class="grid">
      <Field label="Supplier"><Input v-model="supplier" name="supplier" /></Field>
      <Field label="Days to pay"><NumberField v-model="days" name="days" unit="days" :min="0" :max="120" :buttons="false" align="start" /></Field>
    </div>
  </section>

  <section>
    <h2>Refused, fixed and not available</h2>
    <div class="grid">
      <Field label="Put into A-05-1" error="The bin has room for 90."><NumberField :model-value="120" name="bin" unit="pcs" /></Field>
      <Field label="Booked in" hint="By Karim, today at 07:35."><NumberField :model-value="60" name="booked" unit="pcs" readonly /></Field>
      <Field label="Second delivery" hint="When the first one is complete."><NumberField :model-value="24" name="second" unit="pcs" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Four sizes</h2>
    <div class="row"><NumberField v-for="size in (['sm', 'md', 'lg', 'xl'] as const)" :key="size" :model-value="1500" :size="size" unit="pcs" :name="`size-${size}`" aria-label="Quantity" /></div>
  </section>
</template>

<style scoped>
.order { display: grid; max-width: 42rem; }
.line { display: grid; grid-template-columns: minmax(0, 1fr) auto 6rem; gap: var(--ui-space-2) var(--ui-space-4); align-items: center; padding-block: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.item { display: grid; }
.item strong { font-weight: var(--ui-weight-medium); }
.item span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sum { text-align: end; }
.foot { display: flex; align-items: center; justify-content: space-between; padding-block-start: var(--ui-space-4); }
.shop { display: grid; gap: var(--ui-space-4); max-width: 22rem; }
.state { color: var(--ui-ink-2); }
.state strong { color: var(--ui-ink); font-size: var(--ui-text-2xl); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 48rem; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
@media (max-width: 40rem) {
  .line { grid-template-columns: minmax(0, 1fr) auto; }
  .item { grid-column: 1 / -1; }
}
</style>
