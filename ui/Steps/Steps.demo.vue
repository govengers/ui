<script setup lang="ts">
import { computed, ref } from 'vue'
import Steps from './Steps.vue'
import type { Step } from './steps'
import Button from '../Button/Button.vue'

// A boat that comes for its yearly service.
const names = ['Brought in', 'Looked over', 'Estimate agreed', 'In repair', 'Test run', 'Paid']
const notes = ['Mon 14 Dec\nBo Li', 'Tue 15 Dec\nAylin Demir', 'Wed 16 Dec\nRuth Zellmer', 'since Thu 17 Dec', undefined, undefined]
const at = ref(3)
const boat = computed((): Step[] => names.map((label, index) => ({ key: label, label, state: index < at.value ? 'done' : index === at.value ? 'current' : 'upcoming', text: index <= at.value ? notes[index] ?? 'today' : undefined })))

const setup: Step[] = [
  { key: 'company', label: 'Company', state: 'done', open: true },
  { key: 'tax', label: 'Tax settings', state: 'failed', text: 'The number is not valid', open: true },
  { key: 'bank', label: 'Bank account', state: 'skipped', open: true },
  { key: 'people', label: 'People and rights', state: 'current' },
  { key: 'import', label: 'Import', state: 'upcoming' },
]
const pressed = ref('')
const ends = (label: string, tone: Step['tone'], done: string[]): Step[] => [...done.map((name): Step => ({ key: name, label: name, state: 'done' })), { key: label, label, state: 'current', tone }]
const orders = [
  { number: 'SO-10418', steps: ends('Shipped', 'success', ['Draft', 'Open', 'Paid']) },
  { number: 'SO-10421', steps: [...ends('Open', undefined, ['Draft']), { key: 'p', label: 'Paid', state: 'upcoming' }, { key: 's', label: 'Shipped', state: 'upcoming' }] as Step[] },
  { number: 'SO-10377', steps: ends('Cancelled', 'danger', ['Draft', 'Open']) },
]
</script>

<template>
  <section>
    <h2>The yearly service of the Marlene</h2>
    <Steps label="Service of the Marlene" :steps="boat" />
    <div class="row">
      <Button size="sm" :disabled="at === 0" @click="at -= 1">Back</Button>
      <Button size="sm" :disabled="at === names.length - 1" @click="at += 1">On</Button>
    </div>
  </section>
  <section>
    <h2>One that has to be looked at again, one passed over</h2>
    <Steps label="First set-up" :steps="setup" @go="(key) => (pressed = key)" />
    <p v-if="pressed" class="note" role="status">Opened: {{ setup.find(({ key }) => key === pressed)?.label }}</p>
  </section>
  <section>
    <h2>In a drawer, and in a table</h2>
    <div class="two">
      <Steps label="Service of the Marlene" :steps="boat" />
      <table>
        <tbody><tr v-for="order in orders" :key="order.number"><td>{{ order.number }}</td><td><Steps compact :label="order.number" :steps="order.steps" /></td></tr></tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.row { display: flex; gap: var(--ui-space-2); margin-block-start: var(--ui-space-5); }
.note { margin-block-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 22rem)); align-items: start; gap: var(--ui-space-8); }
table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
td { padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) 0; border-block-end: var(--ui-border-width) solid var(--ui-border); }
td + td { width: 60%; }
</style>
