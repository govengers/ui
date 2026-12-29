<script setup lang="ts">
// Asking for a decision: about which document, who decides in which order, until when. Opened from the
// approvals it asks for the document first, from a document it is about that one.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import type { OptionSearch } from '../../../../../ui/OptionList/options'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import TokenField from '../../../../../ui/TokenField/TokenField.vue'
import { useNow } from '../../../../../ui/now'
import { useSubmit } from '../../../../../ui/submit'
import { me, people as staff, personOf } from '../model/people'
import { dayOf, plusDays } from '../model/time'
import type { Id } from '../model/types'
import { managementFrom, stepsOfInvoice } from '../rules/approval'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, live, type ShownDocument } from '../world'

type Asked = Pick<ShownDocument, 'id' | 'title' | 'type' | 'amount'>
const props = defineProps<{ /** The one it is about; without it the dialog asks. */ document?: Asked | undefined }>()
const emit = defineEmits<{ /** The id of the new route. */ asked: [route: Id] }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()
const connection = useLiveConnection()
const now = useNow('minute')
const today = computed(() => dayOf(now.value))

const chosen = ref<Asked>()
const deciders = ref<(string | number)[]>([])
const order = ref<'after' | 'together'>('after')
const due = ref<string | null>(null)
const message = ref('')

/** What is being decided already is found, too, but cannot be chosen: its line says who has it. */
const found = new Map<Id, Asked>()
const search: OptionSearch = async (text, signal) => {
  const page = await connection.value.query(live.documents, { filter: { ...(text ? { search: text } : {}), where: { and: [{ field: 'state', op: 'notIn', value: ['incoming', 'reading'] }, { field: 'trashedAt', op: 'isNull', value: true }] } }, limit: 20 }, { signal })
  for (const row of page.items) found.set(row.id, row)
  const options = page.items.map(({ id, title, from, date, state, waitingFor }) => (state === 'inApproval'
    ? { value: id, label: title, hint: t('documents.approvals.askDialog.already', { person: words.value.people(staff.filter(({ name }) => waitingFor?.split(', ').includes(name))) }), disabled: true }
    : { value: id, label: title, hint: [state === 'sentBack' && t('documents.words.state.sentBack'), from, date && words.value.soon(date)].filter(Boolean).join(', ') }))
  return { options, ...(page.total === undefined ? {} : { total: page.total }) }
}
/** An invoice has an order of its own. */
const together = computed(() => order.value === 'together' && chosen.value?.type !== 'invoice')
function choose(id: string | number | null): void {
  chosen.value = id === null ? undefined : found.get(String(id))
  deciders.value = chosen.value?.type === 'invoice' ? stepsOfInvoice(chosen.value.amount ?? 0).flatMap(({ people }) => people) : []
}
const options = computed(() => staff.map((person) => ({ value: person.id, label: person.name, hint: person.id === me ? words.value.person(person) : person.role, avatar: true })))
const hint = computed(() => {
  if (chosen.value?.type === 'invoice') return t('documents.approvals.askDialog.invoiceRule', { amount: words.value.money(managementFrom) })
  if (deciders.value.length < 2) return undefined
  return order.value === 'together' ? t('documents.approvals.askDialog.all') : t('documents.approvals.askDialog.first', { person: personOf(String(deciders.value[0])).name })
})
const choices = computed(() => [3, 7, 14].map((n) => ({ label: t('documents.approvals.askDialog.inDays', { n }), day: plusDays(today.value, n) })))

const { run } = useCommand()
const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { id, title } = chosen.value!
  const people = deciders.value.map(String)
  const first = together.value ? people : people.slice(0, 1)
  let route: Id | undefined
  const done = await run({
    text: t('documents.approvals.done.asked', { people: words.value.people(first.map(personOf)), title }), onFailure: 'throw',
    call: calls.askForApproval, params: { id }, body: { people, due: due.value!, message: message.value.trim(), all: together.value && people.length > 1 },
    answered: (answer) => { route = String(answer['route']) },
  })
  if (!done) return
  open.value = false
  if (route !== undefined) emit('asked', route)
})
watch(open, (is) => {
  if (!is) return
  chosen.value = props.document
  deciders.value = props.document?.type === 'invoice' ? stepsOfInvoice(props.document.amount ?? 0).flatMap(({ people }) => people) : []
  order.value = 'after'
  due.value = plusDays(today.value, 7)
  message.value = ''
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('documents.approvals.ask')" :description="document?.title" :form="form" :busy="busy" :error="error">
    <div class="fields">
      <Field v-if="!document" :label="t('documents.approvals.askDialog.document')" :error="errors['document']" required>
        <Combobox :model-value="chosen?.id ?? null" name="document" :search="search" :selected="chosen ? { value: chosen.id, label: chosen.title } : null" :placeholder="t('documents.approvals.askDialog.searchDocument')" @update:model-value="choose" />
      </Field>
      <Field :label="t('documents.approvals.askDialog.people')" :hint="hint" :error="errors['people']" required>
        <TokenField v-model="deciders" name="people" :options="options" :placeholder="t('documents.approvals.askDialog.peoplePlaceholder')" />
      </Field>
      <Field v-if="deciders.length > 1 && chosen?.type !== 'invoice'" :label="t('documents.approvals.askDialog.order')" group>
        <SegmentedControl v-model="order" name="order" block :options="[{ value: 'after', label: t('documents.approvals.askDialog.after') }, { value: 'together', label: t('documents.approvals.askDialog.together') }]" />
      </Field>
      <Field :label="t('documents.approvals.askDialog.due')" :error="errors['due']" required><DateField v-model="due" name="due" :min="today" :choices="choices" /></Field>
      <Field :label="t('documents.approvals.askDialog.message')" :hint="t('documents.approvals.askDialog.messageHint')"><Textarea v-model="message" name="message" :rows="2" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.approvals.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="askForApproval" :loading="busy">{{ t('documents.approvals.ask') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
</style>
