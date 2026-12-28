<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import NumberField from '../NumberField/NumberField.vue'
import { formatCurrency, formatPercent } from '../format'
import Slider from './Slider.vue'

const { locale } = useI18n()
const percent = (value: number) => formatPercent(value / 100, locale.value)
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')
const round = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

const list = 4280
const limit = 'From 20% on, the head of sales has to agree.'
const cost = 2935.5
const discount = ref(12)
const taken = computed(() => Math.round(list * discount.value) / 100)
const offer = computed(() => list - taken.value)
const margin = computed(() => formatPercent((offer.value - cost) / offer.value, locale.value, 1))
/** Said once the thumb rests, not at every step. */
const said = ref('')

// Prices of 46 rooms, and how many lie in each 10 euros between 50 and 250: a server counts them. The thumbs
// go by the same 10, so a bar is in the choice or it is not.
const nights = [54, 62, 64, 68, 71, 74, 75, 78, 79, 81, 82, 84, 85, 86, 88, 89, 89, 92, 93, 94, 95, 95, 98, 99, 102, 104, 105, 108, 109, 112, 115, 118, 119, 124, 125, 129, 134, 138, 145, 149, 158, 165, 179, 189, 198, 235]
const spread = Array.from({ length: 20 }, (_, part) => nights.filter(each => each >= 50 + part * 10 && each < 60 + part * 10).length)
const price = ref<[number, number]>([70, 120])
const all: [number, number] = [50, 250]
const found = computed(() => { const count = nights.filter(each => each >= price.value[0] && each <= price.value[1]).length; return count > 0 ? `${count} of ${nights.length} rooms` : 'No room at this price' })
/** Said once it rests, as the offer. */
const heard = ref('')
const rooms = ref<HTMLElement>()
function anyPrice(): void {
  price.value = all
  heard.value = found.value
  // The button goes: the focus stays with the prices.
  rooms.value?.querySelector('input')?.focus()
}
const rebate = ref<number | null>(7.5)
const tenth = (value: number) => formatPercent(value / 100, locale.value, 1)

const pause = ref(25)
const minutes = (value: number) => `${value} min`

const offset = ref(-1.5)
const degrees = (value: number) => `${value > 0 ? '+' : ''}${new Intl.NumberFormat(locale.value, { minimumFractionDigits: 1 }).format(value)} °C`

const detail = ref(2)
const lengths = [{ value: 1, label: 'One line' }, { value: 2, label: 'A paragraph' }, { value: 3, label: 'Everything' }]
</script>

<template>
  <section>
    <h2>Discount on an offer</h2>
    <div class="offer">
      <Field label="Discount" :hint="discount < 20 ? limit : undefined" :warning="discount < 20 ? undefined : limit">
        <Slider v-model="discount" name="discount" :max="30" :ticks="[0, 10, 20, 30]" :format="percent" @change="said = `Offer ${euro(offer)}, margin ${margin}`" />
      </Field>
      <p class="ui-visually-hidden" role="status">{{ said }}</p>
      <dl class="sum">
        <div><dt>List price</dt><dd>{{ euro(list) }}</dd></div>
        <div><dt>Discount</dt><dd>{{ euro(-taken) }}</dd></div>
        <div class="total"><dt>Offer</dt><dd>{{ euro(offer) }}</dd></div>
        <div><dt>Margin</dt><dd>{{ margin }}</dd></div>
      </dl>
    </div>
  </section>
  <section>
    <h2>Rooms between two prices</h2>
    <div ref="rooms" class="offer">
      <Field label="Price per night" group><Slider v-model="price" name="price" :min="50" :max="250" :step="10" :bins="spread" :format="round" @change="heard = found" /></Field>
      <div class="hits">
        <p>{{ found }}</p>
        <p class="ui-visually-hidden" role="status">{{ heard }}</p>
        <Button v-if="price[0] > all[0] || price[1] < all[1]" variant="ghost" size="sm" @click="anyPrice">Show all rooms</Button>
      </div>
    </div>
  </section>
  <section>
    <h2>A rebate, by feel or to the decimal</h2>
    <Field label="Rebate for the year" group hint="Paid out in January." class="offer">
      <div class="both">
        <Slider :model-value="rebate ?? 0" aria-label="Rebate by feel" :max="15" :step="0.1" :format="tenth" hide-value @update:model-value="rebate = $event" />
        <!-- Left empty, it is no rebate: 0. -->
        <NumberField v-model="rebate" @change="rebate = $event ?? 0" name="rebate" aria-label="Rebate in percent" :min="0" :max="15" :digits="1" unit="%" :buttons="false" />
      </div>
    </Field>
  </section>
  <section>
    <h2>A correction below or above zero</h2>
    <Field label="Correction of the sensor in cold store 2" class="offer">
      <Slider v-model="offset" name="offset" :min="-5" :max="5" :step="0.5" :ticks="[-5, 0, 5]" :format="degrees" />
    </Field>
  </section>
  <section>
    <h2>How long a summary is, in three steps</h2>
    <Field label="Length of the summary" class="offer">
      <Slider v-model="detail" name="detail" :min="1" :max="3" :ticks="lengths" :format="value => lengths[value - 1]!.label" hide-value />
    </Field>
  </section>
  <section>
    <h2>Not allowed like this, and locked</h2>
    <div class="pair">
      <Field label="Break in a shift of eight hours" :error="pause < 30 ? 'It has to be 30 minutes at least.' : undefined"><Slider v-model="pause" name="break" :max="60" :step="5" :format="minutes" /></Field>
      <Field label="Volume of the gong" hint="Set by the head of the shift."><Slider :model-value="60" :format="percent" disabled /></Field>
    </div>
  </section>
</template>

<style scoped>
.offer { max-width: 28rem; }
/* With large text on a phone the field goes under the track. */
.both { display: flex; flex-wrap: wrap; gap: var(--ui-space-1) var(--ui-space-4); align-items: center; }
.both > :first-child { flex: 1 1 8rem; }
.both > :last-child { flex: 0 0 6.5rem; }
.pair { display: grid; gap: var(--ui-space-4); max-width: 28rem; }
.hits { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sum { margin: var(--ui-space-4) 0 0; font-size: var(--ui-text-sm); }
.sum div { display: flex; justify-content: space-between; padding-block: var(--ui-space-1); color: var(--ui-muted); }
.sum dd { margin: 0; }
.sum .total { margin-block: var(--ui-space-1); padding-block: var(--ui-space-2); border-block: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink); font-weight: var(--ui-weight-semibold); font-size: var(--ui-text-md); }
</style>
