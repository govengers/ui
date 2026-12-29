<script setup lang="ts">
// A customer, written down while the invoice waits: what the law wants on the paper, where the mail goes,
// and the terms. `ask` answers with the customer, or with nothing when somebody thought better of it.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import NumberField from '../../../../../../ui/NumberField/NumberField.vue'
import Select from '../../../../../../ui/Select/Select.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useCustomerActs } from '../../acts/customers'
import { useWords } from '../../parts/words'
import type { Customer } from '../../rules/types'

type Fields = Omit<Customer, 'id' | 'discount' | 'vatId' | 'country'> & { country: string; vatId: string; percent: number | null; within: number | null }

const { t } = useI18n()
const { country } = useWords()
const { saveCustomer } = useCustomerActs()
const say = (key: string): string => t(`accounting.customer.${key}`)

const open = ref(false)
const id = ref<string>()
const row = ref<Fields>(blank(''))
const body = useTemplateRef<HTMLElement>('body')
let answer: (made: Customer | undefined) => void = () => undefined

function blank(name: string): Fields {
  return { name, street: '', zip: '', city: '', country: 'DE', vatId: '', mail: '', days: 14, percent: null, within: null }
}
const inEu = 'AT BE BG HR CY CZ DK EE FI FR GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ')
const countries = computed(() => [{ value: 'DE', label: country('DE') }, ...inEu.map((value) => ({ value, label: country(value) })).sort((a, b) => a.label.localeCompare(b.label))])
const abroad = computed(() => row.value.country !== 'DE')

const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { country: at, vatId, percent, within, ...rest } = row.value
  const made = await saveCustomer({
    ...rest, days: rest.days, ...(id.value === undefined ? {} : { id: id.value }),
    ...(abroad.value ? { country: at, ...(vatId.trim() ? { vatId: vatId.trim() } : {}) } : {}),
    ...(percent ? { discount: { percent, days: within ?? 10 } } : {}),
  }).catch((failure: Error & { reason?: string }) => { throw failure.reason === 'customerKnown' ? Object.assign(failure, { status: 422, fields: { name: failure.message } }) : failure })
  answer(made)
  open.value = false
})
defineExpose({
  ask(from: Customer | { name: string }): Promise<Customer | undefined> {
    clear()
    id.value = 'id' in from ? from.id : undefined
    const { discount, ...known } = { discount: undefined, ...from } as Customer
    row.value = { ...blank(''), ...known, percent: discount?.percent ?? null, within: discount?.days ?? null }
    open.value = true
    // The name was typed already: on to what is missing.
    if (id.value === undefined && from.name !== '') void nextTick(() => body.value?.querySelector<HTMLElement>('[name="street"]')?.focus())
    return new Promise((resolve) => { answer = resolve })
  },
})
</script>

<template>
  <Dialog v-model="open" :title="say(id === undefined ? 'new' : 'edit')" :form="form" :busy="busy" :error="error" @update:model-value="$event || answer(undefined)">
    <div ref="body" class="customer">
      <Field :label="say('name')" :error="errors['name']" required><Input v-model="row.name" name="name" autocomplete="off" /></Field>
      <Field :label="say('street')" :error="errors['street']" required><Input v-model="row.street" name="street" autocomplete="off" /></Field>
      <div class="place">
        <Field :label="say('zip')" :error="errors['zip']" required><Input v-model="row.zip" name="zip" autocomplete="off" /></Field>
        <Field :label="say('city')" :error="errors['city']" required><Input v-model="row.city" name="city" autocomplete="off" /></Field>
      </div>
      <div class="pair">
        <Field :label="say('country')"><Select v-model="row.country" name="country" :options="countries" /></Field>
        <Field v-if="abroad" :label="say('vatId')" :hint="say('vatIdHint')" optional><Input v-model="row.vatId" name="vatId" autocomplete="off" /></Field>
      </div>
      <Field :label="say('mail')" :hint="say('mailHint')" :error="errors['mail']" required><Input v-model="row.mail" name="mail" type="email" autocomplete="off" /></Field>
      <div class="terms">
        <Field :label="say('days')" :error="errors['days']" required><NumberField v-model="row.days" name="days" :min="0" :max="90" :buttons="false" align="start" block /></Field>
        <Field :label="say('percent')" optional><NumberField v-model="row.percent" name="percent" :min="0" :max="10" :max-digits="1" unit="%" :buttons="false" align="start" block /></Field>
        <Field v-if="row.percent" :label="say('within')"><NumberField v-model="row.within" name="within" :min="1" :max="row.days || 90" placeholder="10" :buttons="false" align="start" block /></Field>
      </div>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="saveCustomer" :loading="busy">{{ say(id === undefined ? 'add' : 'save') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.customer { display: grid; gap: var(--ui-space-4); container-type: inline-size; }
.place, .pair, .terms { display: grid; gap: var(--ui-space-4); align-items: start; }
.place { grid-template-columns: 7rem minmax(0, 1fr); }
@container (min-width: 24rem) {
  .pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .terms { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
