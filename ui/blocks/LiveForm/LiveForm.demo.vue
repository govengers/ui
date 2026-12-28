<script setup lang="ts">
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Switch from '../../Switch/Switch.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { formatTime } from '../../format'
import { errorText } from '../../submit'
import LiveChanges from './LiveChanges.vue'
import { useLiveForm } from './liveForm'
import { calls, live, type Customer, type Settings, type UpdateCustomer, type UpdateSettings } from '@/fake/api'
import { engine } from '@/fake/live'

const { t, locale } = useI18n()

// Two people have the same customer open: each has a form of their own over one record.
const id = 'cus-001'
const pick = ({ contact, email, note }: Customer): UpdateCustomer => ({ contact, email, note })
// The demo changes things by itself: no question before leaving (the DetailPage demo shows it).
const open = (other: string) => useLiveForm({ target: live['customers.item'], params: { id }, call: calls.updateCustomer, pick, by: () => other, leaveGuard: false })
/** Ada is typing when Mirela saves another person for the same field, and an address Ada has not touched. */
function meanwhile(ada: ReturnType<typeof open>): ReturnType<typeof open> {
  let there = false
  watch(ada.item, (loaded) => {
    if (!loaded || there) return
    there = true
    ada.fields.contact = 'Wiebke Wessels-Brandt'
    setTimeout(() => engine.store.update('customers', id, { contact: 'Henrik Wessels', email: 'kueche@hotelkranichhof.example' }), 600)
  }, { immediate: true })
  return ada
}
const desks = [{ name: 'Ada Winterfeld', state: meanwhile(open('Mirela Popescu')) }, { name: 'Mirela Popescu', state: open('Ada Winterfeld') }]

const digest = useLiveForm({
  target: live.settings, params: {}, call: calls.updateSettings, leaveGuard: false,
  pick: ({ weeklyDigest }: Settings): UpdateSettings => ({ weeklyDigest }),
})
async function toggle(on: boolean): Promise<void> {
  digest.fields.weeklyDigest = on
  if (await digest.save()) return
  const why = digest.saveError.value
  digest.reset()
  throw why
}
</script>

<template>
  <section>
    <h2>Two people change the same customer</h2>
    <div class="desks">
      <form v-for="{ name, state } in desks" :key="name" v-bind="state.form" class="desk" :aria-label="name">
        <p class="who"><Avatar :name="name" size="sm" aria-hidden="true" />{{ name }}</p>
        <Field label="Contact person" :error="state.errors['contact']"><Input v-model="state.fields.contact" name="contact" /></Field>
        <Field label="Email for orders" :error="state.errors['email']" required><Input v-model="state.fields.email" type="email" name="email" /></Field>
        <Field label="Note for the team" :error="state.errors['note']" optional><Textarea v-model="state.fields.note" name="note" :rows="2" /></Field>
        <LiveChanges :form="state" />
        <div class="foot">
          <Button type="submit" :variant="state.dirty.value ? 'primary' : 'secondary'" data-action="updateCustomer" :loading="state.saving.value">Save</Button>
          <Button v-if="state.dirty.value" variant="ghost" @click="state.reset()">Discard</Button>
          <p v-if="state.saveError.value" class="failed" role="alert">{{ errorText(state.saveError.value, t) }}</p>
          <p v-else-if="state.savedAt.value" role="status">Saved at {{ formatTime(state.savedAt.value, locale) }}</p>
        </div>
      </form>
    </div>
  </section>
  <section>
    <h2>A setting that is saved as it is switched</h2>
    <div class="one">
      <Switch :model-value="digest.fields.weeklyDigest ?? false" name="weeklyDigest" data-action="updateSettings" label="Weekly digest" description="On Mondays: new customers, late payments, what was shipped." :save="toggle" />
    </div>
  </section>
</template>

<style scoped>
.desks { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: var(--ui-space-6) var(--ui-space-10); width: 60rem; max-width: 100%; }
.desk { display: flex; flex-direction: column; gap: var(--ui-space-4); }
.who { display: flex; align-items: center; gap: var(--ui-space-2); padding-block-end: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-weight: var(--ui-weight-semibold); }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.failed { color: var(--ui-danger); }
.one { max-width: 32rem; }
</style>
