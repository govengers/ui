<script setup lang="ts">
// What goes on an invoice: for whom, when, what. It checks nothing before somebody wants to issue; then
// what is missing stands at its field and the first of them has the focus.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Combobox from '../../../../../../ui/Combobox/Combobox.vue'
import DateField from '../../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import LineItems, { type Line } from '../../../../../../ui/blocks/LineItems/LineItems.vue'
import type { MarkLink } from '../../../../../../ui/blocks/PageViewer/pages'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import { useSubmit } from '../../../../../../ui/submit'
import Textarea from '../../../../../../ui/Textarea/Textarea.vue'
import { draftProblems, type DraftChange } from '../../commands/invoices'
import { useWords } from '../../parts/words'
import { addDays, monthOf, sum } from '../../rules/money'
import { discountUntil } from '../../rules/posting'
import type { Customer, Invoice } from '../../rules/types'
import { books, isFiled, Refused } from '../../state/books'
import { customerOf, openInvoicesOf } from '../../state/derived'
import CustomerDialog from './CustomerDialog.vue'
import { useLineChoices } from './lines'

const props = defineProps<{ invoice: Invoice; /** Another number with each draft. */ paper: number; link: MarkLink; loading: boolean }>()
const emit = defineEmits<{ change: [what: DraftChange] }>()
const lines = defineModel<Line[]>('lines', { required: true })
const { t } = useI18n()
const { money, refusal } = useWords()
const { units, taxes, items, defaults } = useLineChoices(() => props.invoice)

// ---- For whom ----
const customer = computed(() => customerOf(props.invoice.customer))
const customers = computed(() => Object.values(books.customers).sort((a, b) => a.name.localeCompare(b.name, 'de')).map(({ id, name, city }) => ({ value: id, label: name, hint: city })))
const asking = useTemplateRef<InstanceType<typeof CustomerDialog>>('asking')
/** Somebody new: the invoice waits until the address is written down. */
async function create(name: string): Promise<{ value: string; label: string }> {
  const made = await asking.value!.ask({ name })
  return made ? { value: made.id, label: made.name } : Promise.reject(undefined)
}
/** Other terms, another due date. */
async function edit(known: Customer): Promise<void> {
  if (await asking.value!.ask(known)) emit('change', { customer: known.id })
}
const terms = computed(() => {
  if (!customer.value) return undefined
  const { days, discount, vatId } = customer.value
  return [t('accounting.invoice.terms', { n: days }, days), discount && t('accounting.invoice.termsDiscount', { ...discount }), vatId && t('accounting.invoice.termsAbroad')].filter(Boolean).join(', ')
})
/** Worth knowing before more is printed for somebody who does not pay. */
const owes = computed(() => {
  const late = openInvoicesOf(props.invoice.customer).filter(({ state }) => state === 'overdue')
  return late[0] && t('accounting.invoice.owes', { amount: money(sum(late.map(({ open }) => open))), n: late[0].late }, late[0].late)
})

// ---- When ----
const blocked = (day: string): string | undefined => (isFiled(monthOf(day)) ? refusal(new Refused('filedDate', { month: monthOf(day) })) : undefined)
const choices = computed(() => [...new Set([customer.value?.days ?? 14, 14, 30])].sort((a, b) => a - b).map((n) => ({ label: t('accounting.invoice.inDays', { n }), day: addDays(props.invoice.date, n) })))
/** What was agreed, and that nobody is offered a discount after the day on which all of it is due. */
const dueHint = computed(() => {
  const { discount, days = 14 } = customer.value ?? {}
  const ends = discount && discountUntil(props.invoice, discount) < addDays(props.invoice.date, discount.days)
  return [props.invoice.dueByHand && t('accounting.invoice.dueByHand', { n: days }), ends && t('accounting.invoice.discountEnds', { percent: discount.percent })].filter(Boolean).join('. ') || undefined
})

// ---- Before it is issued ----
const reasons = (): Record<string, string> => Object.fromEntries(draftProblems(props.invoice).map(({ field, reason, named }) => [field, refusal(new Refused(reason, named))]))
const { form, submit, errors } = useSubmit(async () => {
  const fields = reasons()
  if (Object.keys(fields).length > 0) throw Object.assign(new Error(Object.values(fields)[0]), { status: 422, fields })
})
/** Somebody wanted to issue this one. */
const asked = ref(false)
watch(() => props.paper, () => { asked.value = false })
/** Both that a blank one lacks are said at once and in our words, and each goes with what is written: the browser stops at the empty field, and knows of no lines. */
const wrong = computed((): Record<string, string | undefined> => {
  const { customer, lines } = asked.value ? reasons() : {}
  return { ...errors, customer: customer ?? errors['customer'], lines }
})
const root = useTemplateRef<HTMLFormElement>('root')
let checked: Promise<boolean> | undefined
/** Sends the form to nobody: answers whether it could be issued as it is. A row begun and left empty is no line; one with a quantity in it is, and says what it still lacks. */
async function check(): Promise<boolean> {
  const written = lines.value.filter(({ text, quantity, price }) => text.trim() !== '' || price != null || (quantity ?? 1) !== 1)
  if (written.length < lines.value.length) {
    lines.value = written
    await nextTick()
  }
  root.value?.requestSubmit()
  return checked ?? submit()
}
function onSubmit(event: Event): void {
  asked.value = true
  form.onSubmit(event)
  checked = submit().finally(() => { checked = undefined; if (wrong.value['lines'] && !wrong.value['customer']) focus('blank') })
}

// ---- The place on the paper ----
const lineAt = (event: Event): string | undefined => {
  const row = (event.target as Element).closest<HTMLElement>('[data-line]')
  if (!row || row.dataset['blank'] !== undefined) return undefined
  return `line-${[...root.value!.querySelectorAll('[data-line]')].indexOf(row)}`
}
function lit(event: Event, held: boolean): void {
  const mark = lineAt(event)
  if (held && mark) props.link.show(mark)
  else if (mark !== props.link.lit.value) props.link.lit.value = mark ?? focused()
}
/** The empty row becomes a line with its first letter. */
const onType = (event: Event): void => void nextTick(() => lit(event, true))
/** The line the focus is in keeps the light when a pointer passes. */
const focused = (): string | undefined => (document.activeElement?.closest('[data-line]') ? lineAt({ target: document.activeElement } as unknown as Event) : undefined)
function focus(mark: string): void {
  const name = mark === 'blank' ? undefined : mark.startsWith('line-') ? `lines.${mark.slice(5)}.text` : mark
  const field = name === undefined ? root.value?.querySelector<HTMLElement>('[data-blank] textarea') : root.value?.querySelector<HTMLElement>(`[name="${name}"]`)
  const card = mark.startsWith('line-') ? root.value?.querySelectorAll<HTMLElement>('[data-line]')[Number(mark.slice(5))]?.querySelector<HTMLElement>('[data-main]:not([hidden])') : undefined
  if (card) card.click()
  else field?.focus()
}
defineExpose({ check, focus })
/** Enter goes on to the next field, as in every program for books: past the calendars, down to the lines. */
const order = ['customer', 'date', 'delivered', 'due', 'blank']
function onEnter(event: KeyboardEvent): void {
  const { name, form: inForm } = event.target as HTMLInputElement
  const at = order.indexOf(name)
  if (event.defaultPrevented || !inForm || at < 0 || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  focus(at === order.length - 2 && props.invoice.lines.length > 0 ? 'line-0' : order[at + 1]!)
}
// A blank one begins with the name; a finger would bring up its keyboard over half of the page.
onMounted(() => { if (props.invoice.id === 'new' && !props.loading && matchMedia('(pointer: fine)').matches) focus('customer') })
</script>

<template>
  <form ref="root" class="draft" v-bind="{ ...form, onSubmit }" :aria-label="t('accounting.invoice.title')">
    <div class="top" @keydown.enter="onEnter">
      <Field class="customer" :label="t('accounting.invoice.field.customer')" :hint="loading ? undefined : terms" :warning="loading ? undefined : owes" :error="wrong['customer']" required v-bind="link.of('customer')">
        <template v-if="customer && !loading" #aside><button type="button" class="edit" @click="edit(customer)">{{ t('accounting.customer.change') }}</button></template>
        <Skeleton v-if="loading" shape="rect" height="var(--ui-control-h)" />
        <Combobox v-else name="customer" :create="create" :model-value="invoice.customer || null" :options="customers" :placeholder="t('accounting.invoice.chooseCustomer')" @update:model-value="emit('change', { customer: String($event ?? '') })" />
      </Field>
      <Field :label="t('accounting.invoice.field.date')" :error="wrong['date']" required v-bind="link.of('date')">
        <Skeleton v-if="loading" shape="rect" height="var(--ui-control-h)" />
        <DateField v-else name="date" region="de" :model-value="invoice.date" :blocked="blocked" @update:model-value="$event && emit('change', { date: $event })" />
      </Field>
      <Field :label="t('accounting.invoice.field.delivered')" v-bind="link.of('delivered')">
        <Skeleton v-if="loading" shape="rect" height="var(--ui-control-h)" />
        <DateField v-else name="delivered" region="de" :model-value="invoice.delivered ?? invoice.date" @update:model-value="emit('change', { delivered: $event ?? undefined })" />
      </Field>
      <Field :label="t('accounting.invoice.field.due')" :hint="loading ? undefined : dueHint" :error="wrong['due']" required v-bind="link.of('due')">
        <Skeleton v-if="loading" shape="rect" height="var(--ui-control-h)" />
        <DateField v-else name="due" region="de" :model-value="invoice.due" :min="invoice.date" :choices="choices" @update:model-value="$event && emit('change', { due: $event })" />
      </Field>
    </div>

    <div class="lines" @focusin="lit($event, true)" @input="onType" @focusout="link.lit.value = undefined" @pointerover="lit($event, false)" @pointerleave="link.lit.value = focused()">
      <LineItems v-model="lines" :of="paper" :units="units" :taxes="taxes" :items="items" :defaults="defaults" :errors="errors" :label="t('accounting.invoice.lines')" :loading="loading" />
      <p v-if="wrong['lines']" class="error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ wrong['lines'] }}</p>
    </div>

    <Field :label="t('accounting.invoice.field.note')" optional v-bind="link.of('note')" :hint="t('accounting.invoice.noteHint')">
      <Textarea name="note" :rows="2" :disabled="loading" :model-value="invoice.note ?? ''" @update:model-value="emit('change', { note: String($event) })" />
    </Field>
  </form>
  <CustomerDialog ref="asking" />
</template>

<style scoped>
.draft { display: grid; gap: var(--ui-space-6); container-type: inline-size; }
.top { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); align-items: start; }
.lines { display: grid; gap: var(--ui-space-2); }
.edit { all: unset; position: relative; cursor: pointer; white-space: nowrap; color: var(--ui-link); text-decoration: underline; }
.edit:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .edit::after { content: ''; position: absolute; inset: calc((var(--ui-touch-min) - 1lh) / -2) calc(var(--ui-space-3) * -1); } }
.error { display: flex; align-items: center; gap: var(--ui-space-1); margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
@container (min-width: 20rem) {
  .top { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .customer { grid-column: 1 / -1; }
}
@container (min-width: 32rem) { .top { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (min-width: 52rem) {
  .top { grid-template-columns: minmax(0, 1fr) repeat(3, 9.5rem); }
  .customer { grid-column: auto; }
}
</style>
