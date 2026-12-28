<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../Field/Field.vue'
import { formatCurrency, formatPercent } from '../format'
import Slider from './Slider.vue'

const { locale } = useI18n()
const percent = (value: number) => formatPercent(value / 100, locale.value)
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')
const round = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

const list = 4280
const cost = 2935.5
const discount = ref(12)
const taken = computed(() => Math.round(list * discount.value) / 100)
const offer = computed(() => list - taken.value)
const margin = computed(() => formatPercent((offer.value - cost) / offer.value, locale.value, 1))

const nights = [68, 74, 79, 84, 89, 95, 98, 112, 119, 134, 158, 210]
const price = ref<[number, number]>([75, 120])
const found = computed(() => nights.filter(each => each >= price.value[0] && each <= price.value[1]).length)

const offset = ref(-1.5)
const degrees = (value: number) => `${value > 0 ? '+' : ''}${new Intl.NumberFormat(locale.value, { minimumFractionDigits: 1 }).format(value)} °C`

const detail = ref(2)
const lengths = [{ value: 1, label: 'One line' }, { value: 2, label: 'A paragraph' }, { value: 3, label: 'Everything' }]
</script>

<template>
  <section>
    <h2>Discount on an offer</h2>
    <div class="offer">
      <Field label="Discount" hint="From 20% on, the head of sales has to agree.">
        <Slider v-model="discount" name="discount" :max="30" :ticks="[0, 10, 20, 30]" :format="percent" />
      </Field>
      <dl class="sum">
        <div><dt>List price</dt><dd>{{ euro(list) }}</dd></div>
        <div><dt>Discount</dt><dd>{{ euro(-taken) }}</dd></div>
        <div class="total"><dt>Offer</dt><dd>{{ euro(offer) }}</dd></div>
        <div><dt>Margin</dt><dd>{{ margin }}</dd></div>
      </dl>
    </div>
  </section>
  <section>
    <h2>Between two prices</h2>
    <div class="offer">
      <Field label="Price per night" group><Slider v-model="price" name="price" :min="50" :max="250" :step="5" :format="round" /></Field>
      <p class="hits" role="status">{{ found }} of {{ nights.length }} rooms</p>
    </div>
  </section>
  <section>
    <h2>Below and above zero</h2>
    <Field label="Correction of the sensor in cold store 2" class="offer">
      <Slider v-model="offset" name="offset" :min="-5" :max="5" :step="0.5" :ticks="[0]" :format="degrees" />
    </Field>
  </section>
  <section>
    <h2>Few steps, each with a word</h2>
    <Field label="Length of the summary" class="offer">
      <Slider v-model="detail" name="detail" :min="1" :max="3" :ticks="lengths" :format="value => lengths[value - 1]!.label" hide-value />
    </Field>
  </section>
  <section>
    <h2>Wrong, and not to be changed</h2>
    <div class="pair">
      <Field label="Discount" error="More than 20% needs an approval."><Slider :model-value="24" :max="30" :format="percent" /></Field>
      <Field label="Volume of the gong" hint="Set by the head of the shift."><Slider :model-value="60" :format="percent" disabled /></Field>
    </div>
  </section>
</template>

<style scoped>
.offer { max-width: 28rem; }
.pair { display: grid; gap: var(--ui-space-4); max-width: 28rem; }
.hits { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sum { margin: var(--ui-space-4) 0 0; font-size: var(--ui-text-sm); }
.sum div { display: flex; justify-content: space-between; padding-block: var(--ui-space-1); color: var(--ui-muted); }
.sum dd { margin: 0; }
.sum .total { margin-block: var(--ui-space-1); padding-block: var(--ui-space-2); border-block: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink); font-weight: var(--ui-weight-semibold); font-size: var(--ui-text-md); }
</style>
