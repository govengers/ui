<script setup lang="ts">
import { computed, ref } from 'vue'
import BarList from '../BarList/BarList.vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import SegmentedControl from './SegmentedControl.vue'

const periods = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] as const
const period = ref<(typeof periods)[number]['value']>('month')
const shipped = {
  week: { Rotterdam: 41, Gothenburg: 26, Harwich: 9, Basel: 17 },
  month: { Rotterdam: 172, Gothenburg: 118, Harwich: 87, Basel: 54 },
  year: { Rotterdam: 1986, Gothenburg: 1204, Harwich: 911, Basel: 738 },
}
const ports = computed(() => Object.entries(shipped[period.value]).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value))
const pallets = computed(() => ports.value.reduce((sum, port) => sum + port.value, 0))

const views = [{ value: 'list', label: 'List', icon: 'list' }, { value: 'tiles', label: 'Tiles', icon: 'layout-grid' }, { value: 'plan', label: 'Timeline', icon: 'chart-no-axes-gantt' }, { value: 'calendar', label: 'Calendar', icon: 'calendar' }] as const
const view = ref<(typeof views)[number]['value']>('list')
const wording = ref('')

const inbox = [{ value: 'all', label: 'All', count: 14 }, { value: 'unread', label: 'Unread', count: 3 }, { value: 'mine', label: 'For me', count: 0 }] as const
const shown = ref<(typeof inbox)[number]['value']>('unread')

const urgency = ref<'low' | 'normal' | 'high'>()
</script>

<template>
  <section>
    <h2>Pallets shipped, by period</h2>
    <div class="figure">
      <div class="head">
        <p><span class="total ui-display">{{ pallets.toLocaleString('en') }}</span> pallets</p>
        <SegmentedControl v-model="period" label="Period" name="period" :options="periods" />
      </div>
      <BarList :items="ports" label="Pallets by port" />
    </div>
  </section>
  <section>
    <h2>The view of a list, in a toolbar</h2>
    <div class="toolbar">
      <Input v-model="wording" type="search" name="search" placeholder="Order, customer, place" aria-label="Search orders" class="search" />
      <SegmentedControl v-model="view" label="View" name="view" :options="views" icon-only />
      <Button variant="primary" data-action="createOrder">New order</Button>
    </div>
  </section>
  <section>
    <h2>The same with words</h2>
    <SegmentedControl v-model="view" label="View" :options="views" />
  </section>
  <section>
    <h2>Messages with their counts</h2>
    <SegmentedControl v-model="shown" label="Messages" size="sm" :options="inbox" />
  </section>
  <section>
    <h2>How urgent it is, in a form</h2>
    <Field label="Urgency" group required class="form" :error="urgency ? undefined : 'Choose how urgent it is.'">
      <SegmentedControl v-model="urgency" name="urgency" block :options="[{ value: 'low', label: 'Can wait' }, { value: 'normal', label: 'This week' }, { value: 'high', label: 'Today' }]" />
    </Field>
  </section>
  <section>
    <h2>In a narrow column</h2>
    <div class="narrow"><SegmentedControl v-model="view" label="View" :options="views" /></div>
  </section>
  <section>
    <h2>One period without data, and all locked</h2>
    <div class="toolbar">
      <SegmentedControl model-value="week" label="Period" :options="[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year', disabled: true }]" />
      <SegmentedControl model-value="week" label="Period" disabled :options="periods" />
    </div>
  </section>
</template>

<style scoped>
.figure { max-width: 34rem; }
.head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--ui-space-3); margin-bottom: var(--ui-space-4); color: var(--ui-muted); }
.total { font-size: var(--ui-text-2xl); color: var(--ui-ink); line-height: var(--ui-leading-tight); }
.toolbar { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.search { flex: 1 1 14rem; max-width: 22rem; }
.form { max-width: 26rem; }
.narrow { max-width: 17rem; }
</style>
