<script setup lang="ts">
// An order that is being written: who, what, until when, and beside it the date the plan can hold,
// worked out with every change. Confirming saves what stands here in the same step.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import LineItems from '../../../../../ui/blocks/LineItems/LineItems.vue'
import { useLeaveGuard } from '../../../../../ui/blocks/LiveForm/leaveGuard'
import { today, weekdayOf, type Day } from '../../../../../ui/dates'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { backTo } from '../../../../../ui/way'
import { refusal, useCommands } from '../commands'
import { useWords } from '../words'
import { live } from '../world'
import type { ShownOffers } from '../world/reads'
import type { SalesRow } from '../world/rows'
import DatePanel, { type Choice } from './DatePanel.vue'
import { askOf, blank, bodyOf, contentOf, isOpen, isUnpriced, most, sameDraft, type DraftContent } from './draft'
import LeaveDraft from './LeaveDraft.vue'
import { useOrders } from './useOrders'
import { useSlow } from './useSlow'

const props = defineProps<{ order?: SalesRow | undefined; /** What the form begins with, where that is not the saved draft. */ start?: DraftContent | undefined }>()
/** It has a number now, and this stood in the form. */
const emit = defineEmits<{ kept: [id: string, content: DraftContent]; /** Somebody else has confirmed or discarded it in the middle of a change: this was written and is nowhere. */ lost: [content: DraftContent] }>()
const { t } = useI18n()
const words = useWords()
const router = useRouter()
const send = useCommands()

const saved = computed((): DraftContent => (props.order ? contentOf(props.order) : blank()))
const draft = reactive<DraftContent>(structuredClone(props.start ?? saved.value))
const dirty = computed(() => !sameDraft(draft, saved.value))
/** Saved elsewhere, or taken back: it stands here too, unless somebody is in the middle of it. */
watch(saved, (now, before) => { if (props.order && sameDraft(draft, before) && !sameDraft(now, before)) Object.assign(draft, structuredClone(now)) })

const customers = useLive(live.customers, () => ({ limit: 100 }))
const items = useLive(live.items, () => ({ limit: 100 }))
/** Without them the fields would only look empty. */
const unread = computed(() => (customers.error.value !== undefined && !customers.data.value) || (items.error.value !== undefined && !items.data.value))
function readAgain(): void {
  customers.retry()
  items.retry()
}
const customer = computed(() => customers.data.value?.items.find((each) => each.id === draft.customer))
const goods = computed(() => (items.data.value?.items ?? []).flatMap(({ id, name, price, free, made }) => (price === null ? [] : [{ value: id, label: name, price: Math.round(price * 100), hint: t(made ? 'erp.draft.toOrder' : 'erp.draft.stock', { id, free }) }])))
const offers = useLive(live.offers, () => askOf(draft))
const choice = ref<Choice>('all')
const empty = computed(() => askOf(draft).lines === '')
const offered = computed(() => (empty.value ? null : offers.data.value))
/** The date that stands there is of what stood in the form before: said as soon as that takes longer than a blink. */
const behind = useSlow(() => !empty.value && offers.stale.value)
const agreed = computed(() => offered.value?.offers.find((offer) => offer.choice === choice.value)?.deliveries.map(({ day }) => words.value.day(day)))
/** What the date on the button hangs on: said beside it, for on a phone the panel is a scroll away. Whoever promises the wish at his own risk is told there. */
const toOrder = computed(() => (behind.value || choice.value === 'wish' ? 0 : offered.value?.waitsFor.filter((part) => part.open).length ?? 0))
const confirmLabel = computed(() => (offers.error.value || behind.value || !agreed.value ? t('erp.draft.confirmPlain') : agreed.value.length > 1 ? t('erp.draft.confirmSplit', { day: agreed.value[0], later: agreed.value[1] }) : t('erp.draft.confirm', { day: agreed.value[0] })))
const weekend = (day: Day): string | undefined => (weekdayOf(day) > 5 ? t('erp.draft.weekend') : undefined)

/** A line without a number that can be made, or without a price, is refused at its field before anything is sent. */
const open = computed(() => draft.lines.flatMap((line, index) => (isOpen(line) ? [`lines.${index}.quantity`] : [])))
function checkLines(): void {
  const fields = Object.fromEntries([
    ...open.value.map((name) => [name, t('erp.draft.pieces', { most })]),
    ...draft.lines.flatMap((line, index) => (isUnpriced(line) ? [[`lines.${index}.price`, t('ui.fieldMissing')]] : [])),
  ]) as Record<string, string>
  const [first] = Object.values(fields)
  if (first !== undefined) throw Object.assign(refusal(first), { fields })
}

/** While a number is written anew the last date stays, quiet: without it the panel closes with one key and opens with the next, and the buttons below jump. */
const last = shallowRef<ShownOffers>()
watch(offered, (now) => { if (now) last.value = now }, { immediate: true })
const kept = computed(() => (offered.value == null && (open.value.length > 0 || (!empty.value && offers.loading.value)) ? last.value : undefined))

/** The number a new order was given, until its record is here: what is sent next is about the same one. */
const given = ref<string>()
/** It is being discarded: nobody is asked whether to keep it. */
const leaving = ref(false)
/** What was sent last and went through. A new order has it before its record is here: as long as nothing else is written, nothing would be lost. */
const sent = shallowRef<DraftContent>()
const safe = computed(() => sent.value !== undefined && sameDraft(draft, sent.value))
watch(() => props.order?.id, () => {
  given.value = undefined
  sent.value = undefined
})
/** Sends what stands here and says which order it became. */
async function store(name: 'saveSalesOrder' | 'confirmSalesOrder', body: object): Promise<void> {
  const content = structuredClone({ ...draft, lines: draft.lines.map((line) => ({ ...line })) })
  let id = props.order?.id ?? given.value
  await send(name, { id: name === 'confirmSalesOrder' ? id : undefined, body, facts: { ...(id === undefined ? {} : { order: id }), ...(name === 'confirmSalesOrder' && agreed.value ? { day: words.value.list(agreed.value) } : {}) }, onFailure: 'throw', onDone: ([first]) => {
    // Done again after Undo it is the same order, and this is its form.
    if (id !== undefined && !props.order) emit('kept', id, content)
    given.value = id ??= String(first?.data['order'])
  } } as Parameters<typeof send>[1])
  // Before the new one gets its address: that is no leaving.
  sent.value = content
  emit('kept', id!, content)
}
const confirming = useSubmit(async () => {
  checkLines()
  if (empty.value) throw refusal(t('erp.draft.needLine'))
  if (offers.error.value) throw refusal(t('erp.draft.noDate'))
  // What is agreed is the date on the button: not one that is only being worked out, nor another one the plan has by now.
  if (offers.stale.value) throw refusal(t('erp.draft.working'))
  await store('confirmSalesOrder', { choice: choice.value, dates: offered.value?.offers.find((offer) => offer.choice === choice.value)?.deliveries.map(({ day }) => ({ day })), order: bodyOf(draft) })
})
const missing = ref('')
watch(() => draft.customer, () => { missing.value = '' })
const saving = useSubmit(async () => {
  checkLines()
  const id = props.order?.id ?? given.value
  await store('saveSalesOrder', { ...bodyOf(draft), ...(id === undefined ? {} : { id }) })
})
const who = useTemplateRef<{ focus: () => void }>('who')
const form = useTemplateRef<HTMLFormElement>('form')
/** By key somebody is still in the field: a date that is typed is only one when he leaves it. */
async function takeTyped(): Promise<void> {
  const field = document.activeElement
  if (!(field instanceof HTMLInputElement) || !form.value?.contains(field)) return
  field.blur()
  field.focus()
  await nextTick()
}
async function save(): Promise<boolean> {
  await takeTyped()
  if (busy.value) return false
  const when = form.value?.elements.namedItem('wanted')
  // The field says itself what is wrong with it.
  if (when instanceof HTMLInputElement && !when.validity.valid) {
    when.focus()
    return false
  }
  if (draft.customer === null) {
    missing.value = t('erp.refused.noCustomer')
    who.value?.focus()
    return false
  }
  if (await saving.submit()) return true
  const [first] = Object.keys(saving.errors)
  if (first !== undefined) (form.value?.elements.namedItem(first) as HTMLElement | null)?.focus()
  return false
}
/** One of the two at a time: an order that is on its way under two names would be two orders. */
const busy = computed(() => confirming.busy.value || saving.busy.value)
/** It is about what stood here. What is on its way goes on, and says so. */
watch(draft, () => { if (!busy.value) { confirming.clear(); saving.clear() } })
const problem = computed(() => confirming.error.value || saving.error.value)

onBeforeUnmount(() => { if (props.order && dirty.value && !busy.value && !leaving.value && !safe.value) emit('lost', structuredClone({ ...draft, lines: draft.lines.map((line) => ({ ...line })) })) })

// Whoever begins a new one begins with the customer. A finger is not given a keyboard it did not ask for.
onMounted(() => { if (!props.order && !props.start && matchMedia('(pointer: fine)').matches) who.value?.focus() })

const { cancel } = useOrders(() => undefined)
async function discard(): Promise<void> {
  leaving.value = true
  if (await cancel(props.order!)) void router.push({ name: 'sales.list' })
  else leaving.value = false
}
const actions = computed((): PageAction[] => (props.order ? [{ label: t('erp.draft.discard'), icon: 'trash', danger: true, action: 'cancelSalesOrder', run: () => void discard() }] : []))
useShortcuts(() => t('erp.draft.title'), () => [
  { keys: 'mod+enter', label: t('erp.draft.confirmPlain'), run: () => void takeTyped().then(() => { if (!busy.value) form.value?.requestSubmit() }), inFields: true },
  { keys: 'mod+s', label: t('erp.draft.save'), run: () => void save(), inFields: true },
])
const leave = useTemplateRef<{ ask: () => Promise<boolean> }>('leave')
useLeaveGuard(computed(() => dirty.value), computed(() => (leaving.value || safe.value ? () => Promise.resolve(true) : leave.value?.ask)))
const title = computed(() => (props.order ? `${props.order.id}, ${props.order.customerName}` : t('erp.draft.title')))
</script>

<template>
  <Page data-page="sales.detail">
    <PageHeader :title="title" :back="backTo('sales', '/sales', order?.id)" :back-label="t('erp.order.title')" :actions="actions">
      <template v-if="order" #status><Badge plain>{{ t('erp.sales.draft') }}</Badge></template>
    </PageHeader>
    <form ref="form" class="draft" v-bind="confirming.form">
      <div class="order-columns" data-panes>
        <div class="order-column">
          <Banner v-if="unread" variant="danger">{{ t('erp.draft.listsFailed') }}<template #action><Button size="sm" @click="readAgain">{{ t('ui.retry') }}</Button></template></Banner>
          <Card as="section" :aria-label="t('erp.draft.customer')">
            <div class="room"><div class="who">
              <Field :label="t('erp.draft.customer')" :hint="customer ? `${customer.contact}, ${customer.deliverTo}, ${customer.city}` : undefined" :error="confirming.errors['customer'] || missing || undefined" required>
                <Combobox ref="who" v-model="draft.customer" name="customer" :options="(customers.data.value?.items ?? []).map(({ id, name, city }) => ({ value: id, label: name, hint: city }))" :placeholder="t('erp.draft.customerHint')" />
              </Field>
              <Field :label="t('erp.order.reference')" optional>
                <Input v-model="draft.reference" name="reference" autocomplete="off" />
              </Field>
              <Field :label="t('erp.draft.wanted')" :hint="draft.wanted === null ? t('erp.draft.wantedHint') : undefined" :error="confirming.errors['wanted'] || saving.errors['wanted']">
                <DateField v-model="draft.wanted" name="wanted" :min="today()" :blocked="weekend" />
              </Field>
            </div></div>
          </Card>
          <Card as="section" :title="t('erp.draft.lines')" flush>
            <LineItems v-model="draft.lines" :items="goods" items-only frameless :label="t('erp.draft.lines')" :loading="items.loading.value && items.data.value === undefined" :errors="{ ...saving.errors, ...confirming.errors }" />
          </Card>
        </div>
        <div class="order-column order-column--stays">
          <DatePanel v-model="choice" :offers="kept ?? offered" :wanted="draft.wanted !== null" :open="open.length > 0" :loading="!empty && offers.loading.value" :behind="behind || kept !== undefined" :error="!empty && offers.error.value !== undefined" @retry="offers.retry" />
        </div>
      </div>
      <ActionBar>
        <template #lead><span v-if="problem" class="problem" role="alert">{{ problem }}</span><template v-else>{{ t(order ? (dirty ? 'erp.draft.changed' : 'erp.draft.saved') : 'erp.draft.unsaved') }}<span v-if="toOrder > 0" class="holds">{{ words.say('erp.draft.holds', {}, toOrder) }}</span></template></template>
        <Button data-action="saveSalesOrder" :loading="saving.busy.value" :disabled="confirming.busy.value || (order !== undefined && !dirty)" keys="mod+s" @click="save">{{ t('erp.draft.save') }}</Button>
        <Button type="submit" variant="primary" data-action="confirmSalesOrder" :loading="confirming.busy.value" :disabled="saving.busy.value" :aria-keyshortcuts="ariaKeys('mod+enter')">{{ confirmLabel }}</Button>
      </ActionBar>
    </form>
    <LeaveDraft ref="leave" :what="title" :save="save" />
  </Page>
</template>

<style src="./order.css"></style>
<style scoped>
/* The lines of an order need the whole width: item, quantity, price and amount in one line each. */
.draft { --ui-card-title: above; display: grid; gap: var(--ui-grid-gap); }
.room { container-type: inline-size; }
.who { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 12rem) 12rem; gap: var(--ui-space-4); }
.problem { color: var(--ui-danger); }
.holds { display: block; color: var(--ui-ink-2); }
@container (max-width: 44rem) { .who { grid-template-columns: minmax(0, 1fr) 12rem; } .who > :first-child { grid-column: 1 / -1; } }
@container (max-width: 26rem) { .who { grid-template-columns: minmax(0, 1fr); } }
</style>
