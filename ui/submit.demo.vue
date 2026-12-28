<script setup lang="ts">
import { nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import Avatar from './Avatar/Avatar.vue'
import Button from './Button/Button.vue'
import Field from './Field/Field.vue'
import Icon from './Icon/Icon.vue'
import Input from './Input/Input.vue'
import Select from './Select/Select.vue'
import { goOnAt, stillWaiting } from './focus'
import { useSubmit } from './submit'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const people = ref<{ name: string; email: string; role: string; invited?: true }[]>([
  { name: 'Leyla Sandkamp', email: 'leyla@nordhafen.example', role: 'Purchasing' },
  { name: 'Tomasz Wrona', email: 'tomasz@nordhafen.example', role: 'Accounting' },
  { name: 'Ines Halvorsen', email: 'ines@nordhafen.example', role: 'Management' },
])
const roles = ['Accounting', 'Purchasing', 'Warehouse', 'Management'].map((role) => ({ value: role, label: role }))
const person = reactive({ name: 'Mira Vogt', email: 'leyla@nordhafen.example', role: 'Purchasing' })

/** The server: it knows who is on the team already. */
async function inviteColleague(body: typeof person) {
  await wait(900)
  const there = people.value.find((other) => other.email === body.email)
  if (there) throw Object.assign(new Error('the request is not valid'), { status: 400, fields: { email: there.invited ? `${there.name} has an invitation to this address already.` : `This is the address of ${there.name}, who is on the team.` } })
  people.value.push({ ...body, invited: true })
}
const invited = ref('')
const entry = ref(0)
const fields = useTemplateRef<HTMLElement>('fields')
const { form, busy, done, error, errors } = useSubmit(async () => {
  const waits = stillWaiting()
  // What is sent now, whatever is typed while it is on its way.
  const { name, email, role } = person
  await inviteColleague({ name, email, role })
  invited.value = `Invitation sent to ${name}, ${role}.`
  const waiting = waits()
  // The next one starts with fresh fields, unless somebody has begun to type it already.
  if (person.name !== name || person.email !== email || person.role !== role) return
  Object.assign(person, { name: '', email: '' })
  entry.value += 1
  await nextTick()
  if (waiting) goOnAt(fields.value)
})
/** It went through is no news beside the next one, sent or refused. */
watch(() => busy.value || Object.keys(errors).length > 0, (next) => { if (next) invited.value = '' }, { flush: 'sync' })

let tries = 0
const sent = ref('')
const report = useSubmit(async () => {
  await wait(700)
  if (tries++ % 2 === 0) throw new TypeError('Failed to fetch')
  sent.value = 'The December report was sent.'
})
</script>

<template>
  <section>
    <h2>Inviting a colleague</h2>
    <div class="invite">
      <form v-bind="form" class="fields">
        <div :key="entry" ref="fields" class="fields">
          <Field label="Name" :error="errors.name" required><Input v-model="person.name" name="name" autocomplete="off" /></Field>
          <Field label="Email" :error="errors.email" required><Input v-model="person.email" name="email" type="email" autocomplete="off" /></Field>
          <Field label="Works in" :error="errors.role"><Select v-model="person.role" name="role" :options="roles" /></Field>
        </div>
        <div class="foot">
          <Button type="submit" variant="primary" data-action="inviteColleague" :loading="busy" :done="done">Send invitation</Button>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <p class="muted" role="status">{{ invited }}</p>
        </div>
      </form>
      <div>
        <h3>On the team</h3>
        <ul class="people">
          <li v-for="other in people" :key="other.email">
            <Avatar :name="other.name" />
            <span class="who"><strong>{{ other.name }}</strong><span class="muted">{{ other.email }}</span></span>
            <span class="muted">{{ other.invited ? `Invited, ${other.role}` : other.role }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
  <section>
    <h2>The December report</h2>
    <div class="foot">
      <Button data-action="sendReport" :loading="report.busy.value" :done="report.done.value" @click="report.submit"><template #icon><Icon name="send" /></template>Send to 3 people</Button>
      <p v-if="report.error.value" class="error" role="alert">{{ report.error.value }}</p>
      <p v-else class="muted" role="status">{{ report.busy.value ? '' : sent }}</p>
    </div>
  </section>
</template>

<style scoped>
.invite { display: grid; grid-template-columns: minmax(0, 22rem) minmax(0, 28rem); gap: var(--ui-space-12); align-items: start; }
.fields { display: grid; gap: var(--ui-space-4); }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.error { color: var(--ui-danger); font-size: var(--ui-text-sm); }
h3 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-md); }
.people { margin: 0; padding: 0; list-style: none; }
.people li { display: flex; align-items: center; gap: var(--ui-space-3); padding-block: var(--ui-space-3); }
.people li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.who { display: grid; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.who strong { font-weight: var(--ui-weight-medium); }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 56rem) {
  .invite { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-8); }
}
</style>
