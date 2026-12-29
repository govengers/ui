<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialog from './Dialog.vue'
import { useConfirm } from './confirm'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import Select from '../Select/Select.vue'
import Stepper from '../blocks/Stepper/Stepper.vue'
import type { StepItem } from '../blocks/Stepper/stepper'
import { formatCurrency, formatDate } from '../format'
import { useSubmit } from '../submit'

const { locale } = useI18n()
const day = (date: string) => formatDate(date, locale.value)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
/** What a server answers that does not want to: a sentence for the person. */
const refusal = (message: string, status = 409) => Object.assign(new Error(message), { status })

// Bank details of two suppliers.
interface Supplier { name: string; holder: string; iban: string }
const supplier = reactive<Supplier>({ name: 'Holzhandel Brandhorst', holder: 'Brandhorst & Töchter KG', iban: 'DE12 5001 0517 0648 4898 90' })
const other = reactive<Supplier>({ name: 'Nordlicht Maschinenservice', holder: 'Nordlicht Service GmbH', iban: 'DE12 5001 0517 5407 3249 31' })
/** The form for one of them: what is typed, and the call that keeps it. */
function useAccount(supplier: Supplier, saved = (): void => undefined) {
  const draft = reactive({ holder: supplier.holder, iban: supplier.iban })
  /** The outcome in words: the tick in the button is gone in a moment, and nobody hears it. */
  const said = ref('')
  const job = useSubmit(async () => {
    said.value = ''
    await wait(900)
    if (!/^DE\d{20}$/.test(draft.iban.replaceAll(' ', ''))) throw Object.assign(new Error('the request is not valid'), { status: 400, fields: { iban: 'A German IBAN has DE and 20 digits' } })
    Object.assign(supplier, draft)
    said.value = `Saved. Payments go to ${supplier.iban} from ${day('2027-01-02')}.`
    saved()
  })
  function reset() {
    Object.assign(draft, { holder: supplier.holder, iban: supplier.iban })
    said.value = ''
    job.clear()
  }
  return { draft, job, said, reset }
}
const shown = useAccount(other)
const editing = ref(false)
const { draft, job: bank, reset } = useAccount(supplier, () => { editing.value = false })
function edit() {
  reset()
  editing.value = true
}

// Open invoices, two of them can be voided.
const invoices = ref([
  { number: '2026-0417', customer: 'Praxis Dr. Lindqvist', amount: 1284.6, paid: 0 },
  { number: '2026-0422', customer: 'Bo Li', amount: 96.5, paid: 0 },
  { number: '2026-0431', customer: 'Kita Regenbogenland e.V.', amount: 3910.15, paid: 1000 },
])
const paidAlready = (paid: number) => `They paid ${formatCurrency(paid, locale.value, 'EUR')} already. Refund it first.`
const confirm = useConfirm()
const voidInvoice = ({ number, customer, paid }: (typeof invoices.value)[number]) => confirm({
  title: `Void invoice ${number}?`,
  text: `${customer} gets a cancellation by mail. The number stays used.`,
  action: 'Void invoice',
  danger: true,
  call: 'voidInvoice',
  run: async () => {
    await wait(700)
    if (paid > 0) throw refusal(paidAlready(paid))
    invoices.value = invoices.value.filter((invoice) => invoice.number !== number)
  },
})

// The same question once more, refused before the page was opened. The money is still there, so another try is refused, too.
const refused = ref(true)
const { busy: voiding, error: reason, submit: voidAgain, clear: settle } = useSubmit(async () => {
  refused.value = false
  await wait(700)
  throw refusal(paidAlready(1000))
})
function leaveIt() {
  refused.value = false
  settle()
}

const years = ref(['2014', '2015'])
const destroyYear = (year: string) => confirm({
  title: `Destroy the books of ${year}?`,
  text: `1,904 receipts and 212 invoices go. They had to be kept until ${day(`${Number(year) + 10}-12-31`)}.`,
  action: `Destroy ${year}`,
  danger: true,
  call: 'destroyYear',
  type: `Books ${year}`,
  run: async () => {
    await wait(700)
    years.value = years.value.filter((other) => other !== year)
  },
})

const contract = ref(false)
const accepted = ref(false)
function accept() {
  accepted.value = true
  contract.value = false
}
const signedOut = ref(false)
const clauses = computed(() => [
  ['What is maintained', 'The three planers and the edge bander in hall 2, with their extraction. Tools and blades are not part of it.'],
  ['When somebody comes', 'Twice a year, in March and in September, on a day agreed two weeks before. A machine that stands still is looked at within one working day.'],
  ['What it costs', '€186.40 a month, net. Working hours of a planned visit are included, spare parts are billed at the list price of the day.'],
  ['What we need from you', 'Somebody who knows the machines, a power supply that can be switched off, and 2 m of free space on each side.'],
  ['How long it runs', `Twelve months from ${day('2027-02-01')}. It goes on for another twelve unless one of us says no by ${day('2027-11-30')}.`],
  ['When something breaks', 'We are liable for what our people damage, up to €2,000,000 for each case. Lost production is covered up to three days.'],
  ['Where disputes go', 'First to a talk between the two managers, then to the court in Kassel.'],
])

// Somebody new, in two steps.
const inviting = ref(false)
const invited = ref('')
/** Each time a Stepper of its own: what the last person was invited with is no step of this one. */
const round = ref(0)
const step = ref('who')
const stepper = useTemplateRef('stepper')
const guest = reactive({ mail: '', role: 'receipts' })
const roles = [
  { value: 'receipts', label: 'Receipts only', description: 'Files them and sees nothing else' },
  { value: 'books', label: 'All books', description: 'Books, closes months, sees salaries' },
]
const steps = computed((): StepItem[] => [
  { key: 'who', title: 'Person' },
  { key: 'may', title: 'Access', text: `What ${guest.mail} may do. You can change it later.`, continueLabel: 'Send invitation', action: 'inviteMember', run: () => wait(700) },
])
function invite() {
  Object.assign(guest, { mail: '', role: 'receipts' })
  step.value = 'who'
  round.value += 1
  invited.value = ''
  inviting.value = true
}
function sent() {
  inviting.value = false
  invited.value = `The invitation is on its way to ${guest.mail}.`
}
const sizes = { sm: 'a question', md: 'a short form', lg: 'a text to read', xl: 'something to choose from' } as const
const size = ref<keyof typeof sizes>()
</script>

<template>
  <section>
    <h2>Changing the bank details of a supplier</h2>
    <Dialog inline title="Bank details" :description="`Valid from ${day('2027-01-02')} for every payment to ${other.name}.`" :form="shown.job.form" :busy="shown.job.busy.value" :error="shown.job.error.value">
      <div class="fields">
        <Field label="Account holder" :error="shown.job.errors['holder']" required><Input v-model="shown.draft.holder" name="holder" autocomplete="off" /></Field>
        <Field label="IBAN" :error="shown.job.errors['iban']" required><Input v-model="shown.draft.iban" name="iban" autocomplete="off" spellcheck="false" /></Field>
      </div>
      <template #actions>
        <Button :disabled="shown.job.busy.value" @click="shown.reset">Cancel</Button>
        <Button type="submit" variant="primary" :loading="shown.job.busy.value" :done="shown.job.done.value">Save account</Button>
      </template>
    </Dialog>
    <p class="muted said" role="status">{{ shown.said.value }}</p>
  </section>

  <section>
    <h2>Opened from the page: Enter sends it, a press beside it loses nothing</h2>
    <div class="card">
      <dl>
        <dt>{{ supplier.name }}</dt>
        <dd>{{ supplier.holder }}</dd>
        <dd class="muted">{{ supplier.iban }}</dd>
      </dl>
      <Button @click="edit"><template #icon><Icon name="pencil" /></template>Change account</Button>
    </div>
    <Dialog v-model="editing" title="Bank details" :description="`Valid from ${day('2027-01-02')} for every payment to ${supplier.name}.`" :form="bank.form" :busy="bank.busy.value" :error="bank.error.value">
      <div class="fields">
        <Field label="Account holder" :error="bank.errors['holder']" required><Input v-model="draft.holder" name="holder" autocomplete="off" /></Field>
        <Field label="IBAN" :error="bank.errors['iban']" required><Input v-model="draft.iban" name="iban" autocomplete="off" spellcheck="false" /></Field>
      </div>
      <template #actions="{ close }">
        <Button :disabled="bank.busy.value" @click="close">Cancel</Button>
        <Button type="submit" variant="primary" data-action="updateBankDetails" :loading="bank.busy.value">Save account</Button>
      </template>
    </Dialog>
  </section>

  <section>
    <h2>Asking before something that cannot be taken back</h2>
    <ul class="rows">
      <li v-for="invoice in invoices" :key="invoice.number">
        <span class="what">{{ invoice.customer }}<span class="muted">{{ invoice.number }}{{ invoice.paid > 0 ? `, ${formatCurrency(invoice.paid, locale, 'EUR')} paid` : '' }}</span></span>
        <span class="amount">{{ formatCurrency(invoice.amount, locale, 'EUR') }}</span>
        <Button variant="ghost" :label="`Void invoice ${invoice.number}`" @click="voidInvoice(invoice)"><template #icon><Icon name="ban" /></template></Button>
      </li>
    </ul>
  </section>

  <section>
    <h2>The name typed first, where a mistake costs dearly</h2>
    <ul class="rows">
      <li v-for="year in years" :key="year">
        <span class="what">Books of {{ year }}<span class="muted">kept until {{ day(`${Number(year) + 10}-12-31`) }}</span></span>
        <Button @click="destroyYear(year)">Destroy</Button>
      </li>
    </ul>
    <p v-if="years.length === 0" class="muted">Nothing left to destroy this year.</p>
  </section>

  <section>
    <h2>A long text with its answer in view</h2>
    <Button @click="contract = true">{{ accepted ? 'Read the accepted contract' : 'Read the maintenance contract' }}</Button>
    <Dialog v-model="contract" size="lg" title="Maintenance of four machines" :description="`Offer 2027-018 of Nordlicht Maschinenservice, valid until ${day('2027-01-31')}`">
      <div class="clauses">
        <section v-for="([title, text], at) in clauses" :key="title">
          <h3>{{ at + 1 }}. {{ title }}</h3>
          <p>{{ text }}</p>
        </section>
      </div>
      <template #actions="{ close }">
        <template v-if="!accepted">
          <Button @click="close">Not now</Button>
          <Button variant="primary" data-action="acceptOffer" @click="accept">Accept offer</Button>
        </template>
        <Button v-else @click="close">Close</Button>
      </template>
    </Dialog>
  </section>

  <section>
    <h2>One step after the other</h2>
    <Button @click="invite"><template #icon><Icon name="plus" /></template>Invite somebody</Button>
    <Dialog v-model="inviting" title="Invite to the books" :dirty="guest.mail !== ''" :busy="stepper?.busy">
      <Stepper ref="stepper" :key="round" v-model="step" label="Invite to the books" :steps="steps" @finish="sent">
        <template #default="{ step: { key }, errors }">
          <Field v-if="key === 'who'" label="Mail address" hint="The invitation goes there and is good for a week" :error="errors['mail']" required><Input v-model="guest.mail" name="mail" type="email" autocomplete="off" /></Field>
          <Field v-else label="Access" group><RadioGroup v-model="guest.role" name="role" :options="roles" /></Field>
        </template>
      </Stepper>
    </Dialog>
    <p class="muted said" role="status">{{ invited }}</p>
  </section>

  <section>
    <h2>The answer is the only way out</h2>
    <Button @click="signedOut = true">Let the session end</Button>
    <Dialog v-model="signedOut" size="sm" persistent title="Your session has ended" description="Sign in again to go on. What you typed stays in this tab.">
      <template #actions><Button variant="primary" @click="signedOut = false">Sign in</Button></template>
    </Dialog>
  </section>

  <section>
    <h2>Refused, and waiting for an answer</h2>
    <div class="pair">
      <Dialog inline size="sm" variant="danger" title="Void invoice 2026-0431?" description="Kita Regenbogenland e.V. gets a cancellation by mail. The number stays used." :busy="voiding" :error="refused ? paidAlready(1000) : reason">
        <template #actions><Button :disabled="voiding" @click="leaveIt">Cancel</Button><Button variant="danger" :loading="voiding" @click="voidAgain">Void invoice</Button></template>
      </Dialog>
      <!-- The picture of a moment: nothing in it can be pressed. -->
      <Dialog inline size="sm" busy variant="danger" title="Void invoice 2026-0417?" description="Praxis Dr. Lindqvist gets a cancellation by mail. The number stays used." inert>
        <template #actions><Button disabled>Cancel</Button><Button variant="danger" loading>Void invoice</Button></template>
      </Dialog>
    </div>
  </section>

  <section>
    <h2>Four widths</h2>
    <div class="buttons"><Button v-for="(what, name) in sizes" :key="name" @click="size = name">{{ name }}, {{ what }}</Button></div>
    <Dialog :model-value="size !== undefined" :size="size" :title="`Size ${size}`" description="On a phone all four come from the bottom, as wide as the screen." @update:model-value="size = undefined">
      <Field label="Tax rate"><Select model-value="19" name="rate" :options="[{ value: '19', label: '19 percent' }, { value: '7', label: '7 percent' }, { value: '0', label: 'Exempt, § 19 UStG' }]" /></Field>
    </Dialog>
  </section>
</template>

<style scoped>
.fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.card { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-4); max-width: 36rem; }
.card dl { margin: 0; }
.card dt { font-weight: var(--ui-weight-semibold); }
.card dd { margin: 0; }
.rows { max-width: 36rem; margin: 0; padding: 0; list-style: none; }
.rows li { display: flex; flex-wrap: wrap; align-items: center; justify-content: end; gap: var(--ui-space-1) var(--ui-space-3); padding-block: var(--ui-space-2); }
.rows li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.what { flex: 1 1 8rem; display: grid; min-width: 0; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.said { margin: 0; }
.said:not(:empty) { margin-block-start: var(--ui-space-3); }
.clauses { display: grid; gap: var(--ui-space-5); max-width: var(--ui-measure); }
.clauses h3 { margin-block-end: var(--ui-space-1); font-size: var(--ui-text-md); }
.clauses p { color: var(--ui-ink-2); }
.pair { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-6); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); }
</style>
