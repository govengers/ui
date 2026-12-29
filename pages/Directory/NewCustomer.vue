<script setup lang="ts">
// The dialog that adds a customer to the directory. The server validates; what it refuses stands at the
// field. `created` tells the page once the dialog is gone, so that the focus can go to the new card.
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { prepareCall } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
// In a project: import { calls, type CreateCustomer } from '@/api/api'
import { calls, type CreateCustomer } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Dialog from '../../ui/Dialog/Dialog.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import Select from '../../ui/Select/Select.vue'
import { useAgentAction } from '../../ui/agent/registry'
import { countryOptions } from '../../ui/format'
import { useSubmit } from '../../ui/submit'
import { createCustomer } from './actions'

const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ created: [id: string, name: string] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const connection = useLiveConnection()

const blank = { name: '', city: '', country: '', contact: '', email: '' }
const draft = reactive({ ...blank })
// REPLACE: the countries the product deals with.
const countries = computed(() => countryOptions(['AT', 'CH', 'DE', 'ES', 'FR', 'GB', 'IT', 'NL', 'SE', 'US'], locale.value))

let made: { id: string; name: string } | undefined
const { form, busy, error, errors, clear } = useSubmit(async (_, once) => {
  // Pressed again after no answer it is the same customer, not a second one.
  const { body, idempotencyKey } = once({ ...draft }, one => prepareCall(calls.createCustomer, one))
  const customer = await connection.value.call(calls.createCustomer, {}, body, { idempotencyKey })
  made = customer
  open.value = false
})
function closed(): void {
  if (made !== undefined) emit('created', made.id, made.name)
  made = undefined
}
watch(open, (opens) => {
  if (!opens) return
  Object.assign(draft, blank)
  clear()
})

useAgentAction(createCustomer, params => connection.value.call(calls.createCustomer, {}, params as unknown as CreateCustomer))
</script>

<template>
  <Dialog v-model="open" :title="t('customers.directory.create')" :form="form" :busy="busy" :error="error" @close="closed">
    <!-- No autocomplete: the browser would offer the person's own address. -->
    <div class="fields">
      <Field :label="t('customers.directory.fields.name')" :error="errors['name']" required><Input v-model="draft.name" name="name" autocomplete="off" /></Field>
      <div class="fields__pair">
        <Field :label="t('customers.directory.fields.city')" :error="errors['city']"><Input v-model="draft.city" name="city" autocomplete="off" /></Field>
        <Field :label="t('customers.directory.fields.country')" :hint="t('customers.directory.countryHint')" :error="errors['country']" required>
          <Select :model-value="draft.country || null" name="country" autocomplete="off" :options="countries" :placeholder="t('customers.directory.chooseCountry')" @update:model-value="value => { draft.country = String(value ?? '') }" />
        </Field>
      </div>
      <Field :label="t('customers.directory.fields.contact')" :error="errors['contact']"><Input v-model="draft.contact" name="contact" autocomplete="off" /></Field>
      <Field :label="t('customers.directory.fields.email')" :hint="t('customers.directory.emailHint')" :error="errors['email']" required><Input v-model="draft.email" type="email" name="email" autocomplete="off" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="createCustomer" :loading="busy">{{ t('customers.directory.add') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); container-type: inline-size; }
.fields__pair { display: grid; gap: var(--ui-space-4); }
@container (min-width: 26rem) { .fields__pair { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
</style>
