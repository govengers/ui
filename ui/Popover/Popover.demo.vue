<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import DateField from '../DateField/DateField.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import { formatDate } from '../format'
import { useSubmit } from '../submit'
import Popover from './Popover.vue'

const { locale } = useI18n()
const wait = (time: number) => new Promise((done) => setTimeout(done, time))

// A delivery that is moved from where its date stands. Open from the start, so the page shows it.
const moving = ref(true)
const delivery = ref({ date: '2027-01-14', window: 'morning' })
const wanted = ref({ ...delivery.value })
const windows = [{ value: 'morning', label: '08:00 to 12:00' }, { value: 'afternoon', label: '12:00 to 17:00' }]
const windowOf = (value: string) => windows.find((each) => each.value === value)!.label
const { form, busy, error, errors } = useSubmit(async () => {
  await wait(700)
  delivery.value = { ...wanted.value }
  moving.value = false
})

// A filter that works while it is open.
const carriers = [
  { name: 'Alpenfracht', open: 14 }, { name: 'Bosporus Lines', open: 3 }, { name: 'Dahl & Sønn', open: 9 },
  { name: 'Elbe Kurier', open: 21 }, { name: 'Ferrovia Merci', open: 6 }, { name: 'Havel Transport', open: 2 },
  { name: 'Iberia Carga', open: 11 }, { name: 'Kestrel Freight', open: 5 }, { name: 'Moldau Spedition', open: 8 },
  { name: 'Nordlicht Logistik', open: 17 }, { name: 'Oder Express', open: 1 }, { name: 'Rhône Transports', open: 4 },
]
const chosen = ref<string[]>(['Elbe Kurier'])
const shown = computed(() => carriers.filter(({ name }) => chosen.value.length === 0 || chosen.value.includes(name)).reduce((sum, { open }) => sum + open, 0))
</script>

<template>
  <section class="first">
    <h2>Moving a delivery from where its date stands</h2>
    <dl class="delivery">
      <div><dt>Order</dt><dd>2612-0148, Lindqvist Boats</dd></div>
      <div><dt>Carrier</dt><dd>Elbe Kurier</dd></div>
      <div>
        <dt>Delivery</dt>
        <dd>
          {{ formatDate(delivery.date, locale) }}, {{ windowOf(delivery.window) }}
          <Popover v-model="moving" title="Move the delivery">
            <template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" @click="toggle">Move</Button></template>
            <form id="move-delivery" v-bind="form" class="form">
              <p class="quiet">Elbe Kurier confirms the new day by email.</p>
              <Field label="Day" :error="errors.date" required><DateField v-model="wanted.date" name="date" min="2027-01-04" /></Field>
              <Field label="Between" group><RadioGroup v-model="wanted.window" name="window" :options="windows" /></Field>
              <p v-if="error" role="alert">{{ error }}</p>
            </form>
            <template #actions="{ close }">
              <Button variant="ghost" @click="close">Cancel</Button>
              <Button type="submit" form="move-delivery" variant="primary" data-action="moveDelivery" :loading="busy">Move delivery</Button>
            </template>
          </Popover>
        </dd>
      </div>
    </dl>
  </section>
  <section>
    <h2>A filter that works while it is open, longer than its panel</h2>
    <div class="row">
      <Popover label="Carrier" class="long">
        <template #trigger="{ toggle, expanded }">
          <Button v-bind="expanded" @click="toggle"><template #icon><Icon name="funnel" /></template>Carrier <Badge v-if="chosen.length > 0" size="sm">{{ chosen.length }}</Badge></Button>
        </template>
        <div class="choices">
          <Checkbox v-for="{ name, open } in carriers" :key="name" v-model="chosen" :value="name" :label="name" :description="open === 1 ? '1 open delivery' : `${open} open deliveries`" />
        </div>
      </Popover>
      <span class="quiet">{{ shown }} open deliveries</span>
    </div>
  </section>
  <section>
    <h2>Where a figure comes from</h2>
    <p class="row">
      <span>Margin <strong>23.4 %</strong></span>
      <Popover title="Margin of the order" align="center">
        <template #trigger="{ toggle, expanded }"><Button variant="ghost" size="sm" label="Where the margin comes from" v-bind="expanded" @click="toggle"><template #icon><Icon name="circle-question-mark" /></template></Button></template>
        <p class="quiet">18,430.00 net, less 12,877.40 for material, 940.00 for freight and 300.00 for packing. Working hours are not in it yet.</p>
      </Popover>
    </p>
  </section>
  <section>
    <h2>At the end of a row, and beside its trigger</h2>
    <div class="row apart">
      <Popover label="Note" placement="end">
        <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle"><template #icon><Icon name="message-square" /></template>Beside it</Button></template>
        <p class="note">Ring at gate 3, the bell at the front does not work.</p>
      </Popover>
      <Popover label="Note" align="end">
        <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle"><template #icon><Icon name="message-square" /></template>At its end</Button></template>
        <p class="note">Ring at gate 3, the bell at the front does not work.</p>
      </Popover>
    </div>
  </section>
</template>

<style scoped>
.first { min-height: 30rem; }
.delivery { display: grid; gap: var(--ui-space-3); max-width: 36rem; margin: 0; }
.delivery > div { display: grid; grid-template-columns: 6rem minmax(0, 1fr); align-items: center; }
.delivery dt { color: var(--ui-muted); }
.delivery dd { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-3); margin: 0; }
.form { display: grid; gap: var(--ui-space-4); }
/* Seven carriers are in sight, the eighth fades: there is more. */
.long { --ui-popover-h: 24rem; }
.choices { padding: var(--ui-space-2) var(--ui-space-4); }
.note { max-width: 16rem; padding: var(--ui-space-3) var(--ui-space-4); }
.quiet { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-3); align-items: center; }
.apart { justify-content: space-between; }
</style>
