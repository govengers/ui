<script setup lang="ts">
// NewCustomer: the dialog behind "New customer". It asks for what has to be known now, everything else is
// filled in on the page of the customer. The server checks it; what it refuses stands at its field.
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { prepareCall } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
// In a project: import { calls, type CreateCustomer, type Customer } from '@/api/api'
import { calls, type CreateCustomer, type Customer } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Dialog from '../../ui/Dialog/Dialog.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import Select from '../../ui/Select/Select.vue'
import { countryOptions } from '../../ui/format'
import { useSubmit } from '../../ui/submit'

const open = defineModel<boolean>({ default: false })
const emit = defineEmits<{ /** Once the dialog is gone, so that the row can take the focus. */ created: [customer: Customer] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const connection = useLiveConnection()

const blank = () => ({ name: '', contact: '', email: '', country: '' })
const draft = reactive(blank())
// REPLACE: the countries the product deals with.
const countries = computed(() => countryOptions(['AT', 'CH', 'DE', 'ES', 'FR', 'GB', 'IT', 'NL', 'SE', 'US'], locale.value))

let made: Customer | undefined
const { form, busy, error, errors, clear } = useSubmit(async (_, once) => {
  // Pressed again after no answer it is the same customer, not a second one.
  const { body, idempotencyKey } = once({ ...draft, status: 'active' } satisfies CreateCustomer, customer => prepareCall(calls.createCustomer, customer))
  made = await connection.value.call(calls.createCustomer, {}, body, { idempotencyKey })
  open.value = false
})
watch(open, (now) => {
  if (!now) return
  made = undefined
  Object.assign(draft, blank())
  clear()
})
</script>

<template>
  <Dialog v-model="open" :title="t('customers.list.create')" :form="form" :busy="busy" :error="error" @close="made && emit('created', made)">
    <!-- No autocomplete: the browser would offer the person's own company. -->
    <div class="fields">
      <Field :label="t('customers.list.fields.company')" :error="errors['name']" required><Input v-model="draft.name" name="name" autocomplete="off" /></Field>
      <Field :label="t('customers.list.fields.contact')" :error="errors['contact']"><Input v-model="draft.contact" name="contact" autocomplete="off" /></Field>
      <Field :label="t('customers.list.fields.email')" :hint="t('customers.list.emailHint')" :error="errors['email']" required><Input v-model="draft.email" type="email" name="email" autocomplete="off" /></Field>
      <Field :label="t('customers.list.fields.country')" :hint="t('customers.list.countryHint')" :error="errors['country']" required>
        <Select :model-value="draft.country || null" name="country" :options="countries" :placeholder="t('customers.list.chooseCountry')" @update:model-value="value => { draft.country = String(value ?? '') }" />
      </Field>
    </div>
    <template #actions="{ close }">
      <Button :disabled="busy" @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="createCustomer" :loading="busy">{{ t('customers.list.createSubmit') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
</style>
