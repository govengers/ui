<script setup lang="ts">
// An order that is being written: who, what, until when, and beside it the date the plan can hold,
// worked out with every change. Confirming saves what stands here in the same step.
import { computed, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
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
import type { SalesRow } from '../world/rows'
import DatePanel, { type Choice } from './DatePanel.vue'
import { askOf, blank, bodyOf, contentOf, isOpen, most, sameDraft, type DraftContent } from './draft'
import LeaveDraft from './LeaveDraft.vue'
import { useOrders } from './useOrders'

const props = defineProps<{ order?: SalesRow | undefined; /** What the form begins with, where that is not the saved draft. */ start?: DraftContent | undefined }>()
/** It has a number now, and this stood in the form. */
const emit = defineEmits<{ kept: [id: string, content: DraftContent] }>()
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
const customer = computed(() => customers.data.value?.items.find((each) => each.id === draft.customer))
const goods = computed(() => (items.data.value?.items ?? []).flatMap(({ id, name, price, free, made }) => (price === null ? [] : [{ value: id, label: name, price: Math.round(price * 100), hint: t(made ? 'erp.draft.toOrder' : 'erp.draft.stock', { id, free }) }])))
const offers = useLive(live.offers, () => askOf(draft))
const choice = ref<Choice>('all')
const empty = computed(() => askOf(draft).lines === '')
const offered = computed(() => (empty.value ? null : offers.data.value))
const agreed = computed(() => offered.value?.offers.find((offer) => offer.choice === choice.value)?.deliveries.map(({ day }) => words.value.day(day)))
const confirmLabel = computed(() => (offers.error.value || !agreed.value ? t('erp.draft.confirmPlain') : agreed.value.length > 1 ? t('erp.draft.confirmSplit', { day: agreed.value[0], later: agreed.value[1] }) : t('erp.draft.confirm', { day: agreed.value[0] })))
const weekend = (day: Day): string | undefined => (weekdayOf(day) > 5 ? t('erp.draft.weekend') : undefined)

/** A line without a number that can be made is refused at its field, before anything is sent. */
const open = computed(() => draft.lines.flatMap((line, index) => (isOpen(line) ? [`lines.${index}.quantity`] : [])))
function checkLines(): void {
  if (open.value.length > 0) throw Object.assign(refusal(t('erp.draft.pieces', { most })), { fields: Object.fromEntries(open.value.map((name) => [name, t('erp.draft.pieces', { most })])) })
}

let leaving = false
/** Sends what stands here and says which order it became. */
async function store(name: 'saveSalesOrder' | 'confirmSalesOrder', body: object): Promise<void> {
  const content = structuredClone({ ...draft, lines: draft.lines.map((line) => ({ ...line })) })
  let id = props.order?.id
  await send(name, { id: name === 'confirmSalesOrder' ? id : undefined, body, facts: { ...(id === undefined ? {} : { order: id }), ...(name === 'confirmSalesOrder' && agreed.value ? { day: words.value.list(agreed.value) } : {}) }, onFailure: 'throw', onDone: ([first]) => {
    // Done again after Undo it is the same order, and this is its form.
    if (id !== undefined && !props.order) emit('kept', id, content)
    id ??= String(first?.data['order'])
  } } as Parameters<typeof send>[1])
  leaving = true
  emit('kept', id!, content)
}
const confirming = useSubmit(async () => {
  checkLines()
  if (empty.value) throw refusal(t('erp.draft.needLine'))
  if (offers.error.value) throw refusal(t('erp.draft.noDate'))
  await store('confirmSalesOrder', { choice: choice.value, order: bodyOf(draft) })
})
const missing = ref('')
watch(() => draft.customer, () => { missing.value = '' })
const saving = useSubmit(async () => {
  checkLines()
  await store('saveSalesOrder', { ...bodyOf(draft), ...(props.order ? { id: props.order.id } : {}) })
})
const who = useTemplateRef<{ focus: () => void }>('who')
const form = useTemplateRef<HTMLFormElement>('form')
async function save(): Promise<boolean> {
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
/** It is about what stood here. */
watch(draft, () => { confirming.clear(); saving.clear() })
const problem = computed(() => confirming.error.value || saving.error.value)

// Whoever begins a new one begins with the customer. A finger is not given a keyboard it did not ask for.
onMounted(() => { if (!props.order && !props.start && matchMedia('(pointer: fine)').matches) who.value?.focus() })

const { cancel } = useOrders(() => undefined)
async function discard(): Promise<void> {
  leaving = true
  if (await cancel(props.order!)) void router.push({ name: 'sales.list' })
  else leaving = false
}
const actions = computed((): PageAction[] => (props.order ? [{ label: t('erp.draft.discard'), icon: 'trash', danger: true, action: 'cancelSalesOrder', run: () => void discard() }] : []))
useShortcuts(() => t('erp.draft.title'), () => [
  { keys: 'mod+enter', label: t('erp.draft.confirmPlain'), run: () => form.value?.requestSubmit(), inFields: true },
  { keys: 'mod+s', label: t('erp.draft.save'), run: () => void save(), inFields: true },
])
const leave = useTemplateRef<{ ask: () => Promise<boolean> }>('leave')
useLeaveGuard(computed(() => dirty.value), computed(() => (leaving ? () => Promise.resolve(true) : leave.value?.ask)))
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
          <Card as="section" :aria-label="t('erp.draft.customer')">
            <div class="room"><div class="who">
              <Field :label="t('erp.draft.customer')" :hint="customer ? `${customer.contact}, ${customer.deliverTo}, ${customer.city}` : undefined" :error="confirming.errors['customer'] || missing || undefined" required>
                <Combobox ref="who" v-model="draft.customer" name="customer" :options="(customers.data.value?.items ?? []).map(({ id, name, city }) => ({ value: id, label: name, hint: city }))" :placeholder="t('erp.draft.customerHint')" />
              </Field>
              <Field :label="t('erp.order.reference')" optional>
                <Input v-model="draft.reference" name="reference" autocomplete="off" />
              </Field>
              <Field :label="t('erp.draft.wanted')" :hint="draft.wanted === null ? t('erp.draft.wantedHint') : undefined" :error="confirming.errors['wanted']">
                <DateField v-model="draft.wanted" name="wanted" :min="today()" :blocked="weekend" />
              </Field>
            </div></div>
          </Card>
          <Card as="section" :title="t('erp.draft.lines')" flush>
            <LineItems v-model="draft.lines" :items="goods" items-only frameless :label="t('erp.draft.lines')" :loading="items.loading.value && items.data.value === undefined" :errors="{ ...saving.errors, ...confirming.errors }" />
          </Card>
        </div>
        <div class="order-column order-column--stays">
          <DatePanel v-model="choice" :offers="offered" :wanted="draft.wanted !== null" :open="open.length > 0" :loading="!empty && offers.loading.value" :error="!empty && offers.error.value !== undefined" @retry="offers.retry" />
        </div>
      </div>
      <ActionBar>
        <template #lead><span v-if="problem" class="problem" role="alert">{{ problem }}</span><template v-else>{{ t(order ? (dirty ? 'erp.draft.changed' : 'erp.draft.saved') : 'erp.draft.unsaved') }}</template></template>
        <Button data-action="saveSalesOrder" :loading="saving.busy.value" :disabled="order !== undefined && !dirty" keys="mod+s" @click="save">{{ t('erp.draft.save') }}</Button>
        <Button type="submit" variant="primary" data-action="confirmSalesOrder" :loading="confirming.busy.value" :aria-keyshortcuts="ariaKeys('mod+enter')">{{ confirmLabel }}</Button>
      </ActionBar>
    </form>
    <LeaveDraft ref="leave" :what="title" :save="save" />
  </Page>
</template>

<style src="./order.css"></style>
<style scoped>
.draft { display: grid; gap: var(--ui-grid-gap); }
.room { container-type: inline-size; }
.who { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 12rem) 12rem; gap: var(--ui-space-4); }
.problem { color: var(--ui-danger); }
@container (max-width: 44rem) { .who { grid-template-columns: minmax(0, 1fr) 12rem; } .who > :first-child { grid-column: 1 / -1; } }
@container (max-width: 26rem) { .who { grid-template-columns: minmax(0, 1fr); } }
</style>
