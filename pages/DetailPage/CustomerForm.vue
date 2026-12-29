<script setup lang="ts">
// CustomerForm: the details of a customer as fields, over useLiveForm: only what was changed is sent, what a
// colleague changes meanwhile shows at its field, and leaving or cancelling with something unsaved asks.
import { computed, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import { calls, live, type Customer, type UpdateCustomer, type User } from '@/api/api'
import { calls, live, type Customer, type UpdateCustomer, type User } from '@/fake/api'
import ActionBar from '../../ui/ActionBar/ActionBar.vue'
import Button from '../../ui/Button/Button.vue'
import { useConfirm } from '../../ui/Dialog/confirm'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import Select from '../../ui/Select/Select.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Textarea from '../../ui/Textarea/Textarea.vue'
import TokenField from '../../ui/TokenField/TokenField.vue'
import FormRow from '../../ui/blocks/DetailForm/FormRow.vue'
import LeaveDialog from '../../ui/blocks/LiveForm/LeaveDialog.vue'
import LiveChanges from '../../ui/blocks/LiveForm/LiveChanges.vue'
import { useLiveForm } from '../../ui/blocks/LiveForm/liveForm'
import { countryOptions } from '../../ui/format'
import { ariaKeys, useShortcuts } from '../../ui/shortcuts'
import { errorText } from '../../ui/submit'
import CustomerPicture from './CustomerPicture.vue'

const props = defineProps<{ id: string; users: readonly User[]; /** The place has a picture on their page: here it is chosen. */ pictures?: boolean | undefined }>()
const emit = defineEmits<{ /** The form can go; `saved` when something was. */ done: [saved: boolean] }>()
const { t, locale } = useI18n({ useScope: 'global' })
// REPLACE: the countries the product deals with, and its tags.
const countries = ['AT', 'CH', 'DE', 'ES', 'FR', 'GB', 'IT', 'NL', 'SE', 'US']
const tags = ['priority', 'rental machine', 'early delivery', 'events', 'own label', 'reseller', 'sample box', 'public sector'].map(value => ({ value, label: value }))

const state = useLiveForm({
  target: live['customers.item'],
  params: () => ({ id: props.id }),
  call: calls.updateCustomer,
  pick: ({ name, contact, phone, email, street, postalCode, city, country, owner, tags, note, reason, picture }: Customer): UpdateCustomer => ({ name, contact, phone, email, street, postalCode, city, country, owner, tags, note, reason, picture }),
  by: ({ changedBy }) => changedBy,
})
const { fields, errors, item, error, retry } = state
const owners = computed(() => props.users.map(({ id, name }) => ({ value: id, label: name })))

const element = useTemplateRef<HTMLFormElement>('element')
async function save(): Promise<boolean> {
  const changed = state.dirty.value
  const saved = await state.save(element.value)
  // What somebody typed while it was saved keeps the form open.
  if (saved && !state.dirty.value) emit('done', changed)
  return saved
}
const confirm = useConfirm()
/** As a Dialog with something typed in it: nothing goes without a question. */
async function cancel(): Promise<void> {
  if (state.dirty.value && !await confirm({ title: t('ui.discardAsk'), action: t('ui.discard'), cancel: t('ui.keepEditing'), danger: true })) return
  state.reset()
  emit('done', false)
}
useShortcuts(() => t('customers.detail.details.title'), () => [{ keys: 'mod+s', label: t('ui.save'), run: () => element.value?.requestSubmit(), inFields: true }], { scope: element })
watch(element, (form) => {
  if (!form) return
  form.querySelector<HTMLElement>('input')?.focus({ preventScroll: true })
  // Asked for from the head of the page, all of it comes into sight; higher than the screen, its beginning does, unless it is there already.
  const { top, height } = form.getBoundingClientRect()
  const high = height > window.innerHeight
  if (!high || top < 0 || top > window.innerHeight / 2) form.scrollIntoView({ block: high ? 'start' : 'nearest' })
}, { flush: 'post' })
</script>

<template>
  <!-- No field before it says what is there: what somebody typed would go when it comes. -->
  <p v-if="!item && error" class="failed" role="alert">{{ errorText(error, t) }} <Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></p>
  <div v-else-if="!item" class="form" aria-busy="true"><div v-for="nth in 8" :key="nth" class="shape"><Skeleton width="6rem" /><Skeleton shape="rect" height="var(--ui-control-h)" /></div></div>
  <form v-else ref="element" class="form" @submit.prevent="save" @focusout="state.form.onFocusout">
    <Field :label="t('customers.detail.details.name')" :error="errors['name']" required><Input v-model="fields.name" name="name" autocomplete="off" /></Field>
    <CustomerPicture v-if="pictures" :model-value="fields.picture ?? null" :error="errors['picture']" @update:model-value="address => { fields.picture = address }" />
    <Field :label="t('customers.detail.details.contact')" :error="errors['contact']"><Input v-model="fields.contact" name="contact" autocomplete="off" /></Field>
    <Field :label="t('customers.detail.details.phone')" :error="errors['phone']"><Input v-model="fields.phone" type="tel" name="phone" autocomplete="off" /></Field>
    <Field :label="t('customers.detail.details.email')" :error="errors['email']" required><Input v-model="fields.email" type="email" name="email" autocomplete="off" /></Field>
    <Field :label="t('customers.detail.details.street')" :error="errors['street']"><Input v-model="fields.street" name="street" autocomplete="off" /></Field>
    <FormRow split="7rem 1fr">
      <Field :label="t('customers.detail.details.postalCode')" :error="errors['postalCode']"><Input v-model="fields.postalCode" name="postalCode" autocomplete="off" /></Field>
      <Field :label="t('customers.detail.details.city')" :error="errors['city']"><Input v-model="fields.city" name="city" autocomplete="off" /></Field>
    </FormRow>
    <Field :label="t('customers.detail.details.country')" :error="errors['country']" required><Select v-model="fields.country" name="country" :options="countryOptions(countries, locale, fields.country)" /></Field>
    <Field :label="t('customers.detail.details.owner')" :error="errors['owner']" required><Select v-model="fields.owner" name="owner" :options="owners" /></Field>
    <Field :label="t('customers.detail.details.tags')" :error="errors['tags']"><TokenField :model-value="fields.tags ?? []" name="tags" :options="tags" @update:model-value="value => { fields.tags = value.map(String) }" /></Field>
    <Field v-if="item.status !== 'active'" :label="t('customers.detail.details.reason')" :hint="t('customers.detail.details.reasonHint')" :error="errors['reason']" required><Textarea v-model="fields.reason" name="reason" :rows="2" /></Field>
    <Field :label="t('customers.detail.details.note')" :hint="t('customers.detail.details.noteHint')" :error="errors['note']"><Textarea v-model="fields.note" name="note" :rows="2" /></Field>
    <LiveChanges :form="state" :show="{ tags: (value: string[]) => value.join(', '), owner: (id: string) => users.find(user => user.id === id)?.name ?? id }" />
    <p v-if="state.saveError.value" class="failed" role="alert">{{ errorText(state.saveError.value, t) }}</p>
    <ActionBar :state="state.saving.value ? 'saving' : state.saveError.value ? 'error' : state.dirty.value ? 'dirty' : 'clean'">
      <Button :disabled="state.saving.value" @click="cancel">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="updateCustomer" :loading="state.saving.value" :aria-keyshortcuts="ariaKeys('mod+s')">{{ t('ui.save') }}</Button>
    </ActionBar>
    <LeaveDialog :form="state" action="updateCustomer" :save="save" />
  </form>
</template>

<style scoped>
/* A column, not a grid: in a grid the bar with the Buttons would stay in its own row. */
.form { --ui-page-p: var(--ui-card-p); display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 34rem; scroll-margin-block: calc(var(--ui-control-h) + var(--ui-space-8)); }
.shape { display: grid; gap: var(--ui-space-2); }
.failed { color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
