<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { useLiveConnection } from '@/api/vue'
import { calls, live } from '@/fake/api'
import Stepper from './Stepper.vue'
import type { StepItem } from './stepper'
import type { JobLike } from '../JobProgress/job'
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
const terms = [{ value: '14', label: '14 days', description: '2% discount if we pay at once' }, { value: '30', label: '30 days' }]
const supplier = reactive({ name: 'Nordhavn Rope', country: 'DK', vat: 'DK28894411', days: '30', iban: '', holder: '' })
const at = ref('company')
const created = ref(false)
const steps = computed((): StepItem[] => [
  {
    key: 'company', title: 'Company',
    check: () => (supplier.name.trim().toLowerCase() === 'halvorsen energy' ? { name: 'Halvorsen Energy is already a supplier.' } : undefined),
    summary: [{ label: 'Name', value: supplier.name }, { label: 'Country', value: countries.find(({ value }) => value === supplier.country)?.label }],
  },
  {
    key: 'tax', title: 'Tax and payment',
    summary: [{ label: 'VAT number', value: supplier.vat }, { label: 'Payment terms', value: `${supplier.days} days` }],
  },
  {
    key: 'bank', title: 'Bank account', optional: true, text: 'Without an IBAN this supplier cannot be paid. It can be added later.',
    summary: [{ label: 'IBAN', value: supplier.iban }, { label: 'Account holder', value: supplier.holder }],
  },
  {
    key: 'review', title: 'Review', review: true, continueLabel: 'Create supplier', action: 'createSupplier',
    // The server knows the number: it belongs to somebody else.
    run: async () => {
      await wait(700)
      if (supplier.vat === 'DK28894411') throw Object.assign(new Error('Some fields need another look.'), { status: 422, fields: { vat: 'Halvorsen Energy already has this VAT number. Check it on an invoice.' } })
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

// ---- an export: once it runs, there is no way back, and there is a file only when it is through ----
const connection = useLiveConnection()
const what = ref('Orders 2026')
const paid = ref(true)
const rows = computed(() => (paid.value ? 1240 : 38))
const jobId = ref<string>()
/** How the job ended; a new one starts at the Orders again. */
const ended = ref<JobLike['status']>()
let onward: (() => void) | undefined
function onEnd({ status }: JobLike): void {
  ended.value = status
  onward?.()
  if (status !== 'cancelled') return
  jobId.value = undefined
  part.value = 'rows'
}
function download(): void {
  const lines = Array.from({ length: rows.value }, (_, index) => `SO-${20418 - index}`)
  const url = URL.createObjectURL(new Blob([['Order', ...lines].join('\n')], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: `${what.value}.csv` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const part = ref('what')
const over = ref(false)
const parts = computed((): StepItem[] => [
  { key: 'what', title: 'Name', locked: jobId.value !== undefined },
  {
    key: 'rows', title: 'Orders', locked: jobId.value !== undefined, continueLabel: 'Start export', action: 'startJob',
    run: async () => {
      ended.value = undefined
      jobId.value ??= (await connection.value.call(calls.startJob, {}, { kind: what.value })).id
    },
  },
  {
    // Pressed early, it waits for the file, and says so.
    key: 'file', title: 'Download', continueLabel: ended.value ? 'Download file' : 'Download when ready', action: 'downloadExport',
    run: async () => {
      if (!ended.value) await new Promise<void>((resolve) => { onward = resolve })
      if (ended.value !== 'succeeded') throw Object.assign(new Error(ended.value === 'failed' ? 'The export failed. Run it again to get the file.' : 'The export was cancelled, there is no file.'), { status: 409 })
      download()
    },
  },
])

// ---- the first-time setup of an application: seven steps, half of it done yesterday ----
interface Ask { name: string; label: string; hint?: string }
const asks: { title: string; text?: string; fields: Ask[] }[] = [
  { title: 'Company', fields: [{ name: 'company', label: 'Name' }, { name: 'city', label: 'City' }] },
  { title: 'Bank account', fields: [{ name: 'account', label: 'IBAN' }] },
  { title: 'Tax settings', text: 'The VAT number and the tax office are printed on every invoice.', fields: [{ name: 'number', label: 'VAT number', hint: 'Two letters, then the number' }, { name: 'office', label: 'Tax office' }] },
  { title: 'People', text: 'They get an email with an invitation.', fields: [{ name: 'first', label: 'Email address of a colleague' }] },
  { title: 'Invoices and reminders', fields: [{ name: 'days', label: 'Payment due within', hint: 'In days' }, { name: 'reminder', label: 'First reminder after', hint: 'In days' }] },
  { title: 'Import', fields: [{ name: 'from', label: 'Import data from' }] },
  { title: 'Review', fields: [] },
]
const typed = (): Record<string, string> => ({ company: 'Lindqvist Boats', city: 'Karlskrona', account: 'SE45 5000 0000 0583 9825 7466', number: '', office: '', first: '', days: '30', reminder: '14', from: '' })
const page = reactive(typed())
const drawer = reactive(typed())
const seven = (values: Record<string, string>): StepItem[] => asks.map(({ title, text, fields }) => ({
  key: title, title, text, ...(title === 'Review' ? { review: true, continueLabel: 'Complete setup' } : {}), ...(fields.length > 0 ? { summary: fields.map(({ name, label }) => ({ label, value: values[name] })) } : {}),
}))
const wide = ref<string>()
const narrow = ref<string>()
const reopen = (): void => { wide.value ??= 'Tax settings'; narrow.value ??= 'Tax settings' }
reopen()
const fieldsOf = (key: string): Ask[] => asks.find(({ title }) => title === key)?.fields ?? []
</script>

<template>
  <section>
    <h2>A new supplier</h2>
    <p v-if="created" ref="done" class="done" tabindex="-1">{{ supplier.name }} is now a supplier. <Button size="sm" @click="again">Add another supplier</Button></p>
    <Stepper v-else v-model="at" label="New supplier" :steps="steps" @finish="finish" @skip="Object.assign(supplier, { iban: '', holder: '' })">
      <template #default="{ step, errors }">
        <template v-if="step.key === 'company'">
          <Field label="Name" required :error="errors['name']"><Input v-model="supplier.name" name="name" autocomplete="off" /></Field>
          <Field label="Country" required :error="errors['country']"><Select v-model="supplier.country" name="country" :options="countries" placeholder="Choose a country" /></Field>
        </template>
        <template v-else-if="step.key === 'tax'">
          <Field label="VAT number" hint="Two letters, then the number" required :error="errors['vat']"><Input v-model="supplier.vat" name="vat" autocomplete="off" pattern="[A-Z]{2}[0-9A-Z]{6,12}" title="Two letters, then 6 to 12 letters or digits: SE556041720301" /></Field>
          <Field label="Payment terms" group><RadioGroup v-model="supplier.days" name="days" :options="terms" /></Field>
        </template>
        <template v-else-if="step.key === 'bank'">
          <Field label="IBAN" required :error="errors['iban']"><Input v-model="supplier.iban" name="iban" autocomplete="off" /></Field>
          <Field label="Account holder" hint="If it is not the company" :error="errors['holder']"><Input v-model="supplier.holder" name="holder" autocomplete="off" /></Field>
        </template>
      </template>
    </Stepper>
  </section>

  <section>
    <h2>An export that cannot be changed once it runs</h2>
    <p v-if="over" class="done">{{ what }}.csv is in your downloads.</p>
    <Stepper v-else v-model="part" label="Export" :steps="parts" drafts @finish="over = true">
      <template #default="{ step, errors }">
        <Field v-if="step.key === 'what'" label="Name of the file" required :error="errors['file']"><Input v-model="what" name="file" autocomplete="off" /></Field>
        <Checkbox v-else-if="step.key === 'rows'" v-model="paid" name="paid" label="Include paid orders" description="1,240 orders instead of 38" />
        <JobProgress v-else-if="jobId" :id="jobId" :target="live['jobs.item']" :title="what" :outcome="() => `${rows.toLocaleString('en')} orders`" :cancel="calls.cancelJob" :retry="calls.retryJob" @done="onEnd" />
      </template>
    </Stepper>
  </section>

  <section>
    <h2>Seven steps, on a page and in a drawer</h2>
    <div class="both">
      <p v-if="wide === undefined" class="done">Setup is complete. <Button size="sm" @click="reopen">Open it again</Button></p>
      <Stepper v-else v-model="wide" label="First-time setup" :steps="seven(page)" drafts @finish="wide = undefined">
        <template #default="{ step }"><Field v-for="{ name, label, hint } in fieldsOf(step.key)" :key="name" :label="label" :hint="hint"><Input v-model="page[name]" :name="name" autocomplete="off" /></Field></template>
      </Stepper>
      <div class="drawer">
        <p v-if="narrow === undefined" class="done">Setup is complete. <Button size="sm" @click="reopen">Open it again</Button></p>
        <Stepper v-else v-model="narrow" label="First-time setup" :steps="seven(drawer)" drafts @finish="narrow = undefined">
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
