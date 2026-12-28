<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { useLiveConnection } from '@/api/vue'
import { calls, live } from '@/fake/api'
import Stepper from './Stepper.vue'
import type { StepItem } from './stepper'
import JobProgress from '../JobProgress/JobProgress.vue'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import RadioGroup from '../../RadioGroup/RadioGroup.vue'
import Select from '../../Select/Select.vue'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// ---- a supplier: three parts, one of them optional, and a look at all of it before it is sent ----
const countries = [{ value: 'SE', label: 'Sweden' }, { value: 'DK', label: 'Denmark' }, { value: 'DE', label: 'Germany' }]
const terms = [{ value: '14', label: '14 days', description: '2 % off when it is paid at once' }, { value: '30', label: '30 days' }]
const supplier = reactive({ name: 'Nordhavn Rope', country: 'DK', vat: 'DK28894411', days: '30', iban: '', holder: '' })
const at = ref('company')
const created = ref(false)
const steps = computed((): StepItem[] => [
  {
    key: 'company', title: 'Company',
    check: () => (supplier.name.trim().toLowerCase() === 'halvorsen energy' ? { name: 'Halvorsen Energy is a supplier already.' } : undefined),
    summary: [{ label: 'Name', value: supplier.name }, { label: 'Country', value: countries.find(({ value }) => value === supplier.country)?.label }],
  },
  {
    key: 'tax', title: 'Tax and payment',
    summary: [{ label: 'VAT number', value: supplier.vat }, { label: 'We pay within', value: `${supplier.days} days` }],
  },
  {
    key: 'bank', title: 'Bank account', optional: true, text: 'Without it the supplier can be used, and nothing can be paid.',
    summary: [{ label: 'IBAN', value: supplier.iban }, { label: 'Holder', value: supplier.holder }],
  },
  {
    key: 'check', title: 'Check', review: true, continueLabel: 'Create supplier', action: 'createSupplier',
    // The server knows the number: it belongs to somebody else.
    run: async () => {
      await wait(700)
      if (supplier.vat === 'DK28894411') throw Object.assign(new Error('Some fields need another look.'), { status: 422, fields: { vat: 'This number belongs to Halvorsen Energy.' } })
    },
  },
])
const done = ref<HTMLElement | null>(null)
async function finish(): Promise<void> {
  created.value = true
  await nextTick()
  done.value?.focus()
}
function again(): void {
  Object.assign(supplier, { name: '', country: '', vat: '', days: '30', iban: '', holder: '' })
  at.value = 'company'
  created.value = false
}

// ---- an export: once it runs, there is no way back ----
const connection = useLiveConnection()
const what = ref('Orders of 2026')
const paid = ref(true)
const jobId = ref<string>()
const part = ref('what')
const over = ref(false)
const parts = computed((): StepItem[] => [
  { key: 'what', title: 'What', locked: jobId.value !== undefined },
  {
    key: 'rows', title: 'Rows', locked: jobId.value !== undefined, continueLabel: 'Start export', action: 'startJob',
    run: async () => { jobId.value ??= (await connection.value.call(calls.startJob, {}, { kind: what.value })).id },
  },
  { key: 'file', title: 'File' },
])

// ---- the first set-up of an application: seven steps, half of it done yesterday ----
interface Ask { name: string; label: string; hint?: string }
const asks: { title: string; text?: string; fields: Ask[] }[] = [
  { title: 'Company', fields: [{ name: 'company', label: 'Name' }, { name: 'city', label: 'City' }] },
  { title: 'Bank account', fields: [{ name: 'account', label: 'IBAN' }] },
  { title: 'Tax settings', text: 'They stand on every invoice.', fields: [{ name: 'number', label: 'VAT number', hint: 'Two letters, then the number' }, { name: 'office', label: 'Tax office' }] },
  { title: 'People and rights', text: 'They get a mail with a link.', fields: [{ name: 'first', label: 'Who else works with it' }] },
  { title: 'Bills and reminders', fields: [{ name: 'days', label: 'Payable within', hint: 'In days' }, { name: 'reminder', label: 'First reminder after' }] },
  { title: 'Import', fields: [{ name: 'from', label: 'Take over from' }] },
  { title: 'Check', fields: [] },
]
const typed = (): Record<string, string> => ({ company: 'Lindqvist Boats', city: 'Karlskrona', account: 'SE45 5000 0000 0583 9825 7466', number: '', office: '', first: '', days: '30', reminder: '14', from: '' })
const page = reactive(typed())
const drawer = reactive(typed())
const seven = (values: Record<string, string>): StepItem[] => asks.map(({ title, text, fields }) => ({
  key: title, title, text, review: title === 'Check', ...(fields.length > 0 ? { summary: fields.map(({ name, label }) => ({ label, value: values[name] })) } : {}),
}))
const wide = ref('Tax settings')
const narrow = ref('Tax settings')
const fieldsOf = (key: string): Ask[] => asks.find(({ title }) => title === key)?.fields ?? []
</script>

<template>
  <section>
    <h2>A new supplier</h2>
    <p v-if="created" ref="done" class="done" tabindex="-1">{{ supplier.name }} is a supplier now. <Button size="sm" @click="again">Another one</Button></p>
    <Stepper v-else v-model="at" label="New supplier" :steps="steps" @finish="finish" @skip="Object.assign(supplier, { iban: '', holder: '' })">
      <template #default="{ step, errors }">
        <template v-if="step.key === 'company'">
          <Field label="Name" required :error="errors['name']"><Input v-model="supplier.name" name="name" autocomplete="off" /></Field>
          <Field label="Country" required :error="errors['country']"><Select v-model="supplier.country" name="country" :options="countries" placeholder="Choose a country" /></Field>
        </template>
        <template v-else-if="step.key === 'tax'">
          <Field label="VAT number" hint="Two letters, then the number" required :error="errors['vat']"><Input v-model="supplier.vat" name="vat" autocomplete="off" pattern="[A-Z]{2}[0-9A-Z]{6,12}" title="Two letters, then 6 to 12 numbers: DK28894411" /></Field>
          <Field label="We pay within" group><RadioGroup v-model="supplier.days" name="days" :options="terms" /></Field>
        </template>
        <template v-else-if="step.key === 'bank'">
          <Field label="IBAN" required :error="errors['iban']"><Input v-model="supplier.iban" name="iban" autocomplete="off" /></Field>
          <Field label="Holder" hint="When it is not the company" :error="errors['holder']"><Input v-model="supplier.holder" name="holder" autocomplete="off" /></Field>
        </template>
      </template>
    </Stepper>
  </section>

  <section>
    <h2>An export that cannot be changed once it runs</h2>
    <p v-if="over" class="done">The file is in your downloads.</p>
    <Stepper v-else v-model="part" label="Export" :steps="parts" drafts @finish="over = true">
      <template #default="{ step, errors }">
        <Field v-if="step.key === 'what'" label="Name of the file" required :error="errors['file']"><Input v-model="what" name="file" autocomplete="off" /></Field>
        <Checkbox v-else-if="step.key === 'rows'" v-model="paid" name="paid" label="Also the paid ones" description="1,204 rows instead of 38" />
        <JobProgress v-else-if="jobId" :id="jobId" :target="live['jobs.item']" :title="what" />
      </template>
    </Stepper>
  </section>

  <section>
    <h2>Seven steps, on a page and in a drawer</h2>
    <div class="both">
      <Stepper v-model="wide" label="First set-up" :steps="seven(page)" drafts>
        <template #default="{ step }"><Field v-for="{ name, label, hint } in fieldsOf(step.key)" :key="name" :label="label" :hint="hint"><Input v-model="page[name]" :name="name" autocomplete="off" /></Field></template>
      </Stepper>
      <div class="drawer">
        <Stepper v-model="narrow" label="First set-up" :steps="seven(drawer)" drafts>
          <template #default="{ step }"><Field v-for="{ name, label, hint } in fieldsOf(step.key)" :key="name" :label="label" :hint="hint"><Input v-model="drawer[name]" :name="name" autocomplete="off" /></Field></template>
        </Stepper>
      </div>
    </div>
  </section>
</template>

<style scoped>
.done:focus { outline: none; }
.done { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.both { display: grid; gap: var(--ui-space-10); }
.drawer { max-width: 26rem; }
</style>
