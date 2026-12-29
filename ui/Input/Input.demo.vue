<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from './Input.vue'

const contact = reactive({ name: 'Liv Aaberg', email: 'liv.aaberg@fjordtakst.example', phone: '+47 55 01 42 18', site: 'https://fjordtakst.example', page: 'fjordtakst' })

const suppliers = [
  { name: 'Fjordtakst Trelast', city: 'Bergen' }, { name: 'Hollerbach Schrauben', city: 'Siegen' }, { name: 'Maison Tournier', city: 'Lyon' },
  { name: 'Nyberg Glas', city: 'Malmö' }, { name: 'Oude Haven Verf', city: 'Rotterdam' }, { name: 'Schwarzwald Holz', city: 'Freudenstadt' },
]
const search = ref('ho')
const searched = ref('ho')
const found = computed(() => suppliers.filter(({ name, city }) => `${name} ${city}`.toLowerCase().includes(searched.value.trim().toLowerCase())))
const searchField = useTemplateRef('searchField')
function clearSearch(): void {
  search.value = searched.value = ''
  searchField.value?.focus()
}
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (text) => {
  clearTimeout(timer)
  // Nothing to look up: all of them are back at once.
  if (text === '') searched.value = ''
  else timer = setTimeout(() => (searched.value = text), 700)
})

const password = ref('Kiefer-Hobel-72')
const subject = ref('Offer 0418: oak worktops, 2 parts')
const refused = 'DE12 5001 0517 0648 4898 91'
const iban = ref(refused)
const sameIban = computed(() => iban.value.replace(/\s/g, '').toUpperCase() === refused.replace(/\s/g, ''))

const tag = ref('')
const tags = ref(['oak', 'canteen'])
const tagTwice = computed(() => (tags.value.includes(tag.value.trim().toLowerCase()) ? 'The offer has this tag already.' : undefined))
function addTag(): void {
  if (tagTwice.value) return
  tags.value.push(tag.value.trim().toLowerCase())
  tag.value = ''
}
const colleague = ref('')
const invited = ref('')
function invite(): void {
  invited.value = colleague.value
  colleague.value = ''
}
const orders: Readonly<Record<string, string>> = { '4471': 'Order 4471 goes to Bergen on Thursday.', '4480': 'Order 4480 waits for the glass.' }
const order = ref('')
const told = ref('')
watch(order, () => (told.value = ''))
const track = (): void => void (told.value = orders[order.value.trim()] ?? `There is no order ${order.value.trim()}. The number stands on the confirmation.`)
</script>

<template>
  <section>
    <h2>A contact at a supplier</h2>
    <div class="grid">
      <Field label="Name"><Input v-model="contact.name" name="name" /></Field>
      <Field label="Email"><Input v-model="contact.email" type="email" name="email" /></Field>
      <Field label="Phone"><Input v-model="contact.phone" type="tel" name="phone" /></Field>
      <Field label="Website"><Input v-model="contact.site" type="url" name="site" pattern="https:.+" title="Write a web address that starts with https." /></Field>
      <Field label="Page in our portal"><Input v-model="contact.page" name="page" autocapitalize="off"><template #prefix>portal.example/</template></Input></Field>
      <Field label="Supplier number" hint="Given by the system."><Input model-value="S-20418" name="number" readonly /></Field>
    </div>
  </section>

  <section>
    <h2>Finding a supplier</h2>
    <div class="stack">
      <Input ref="searchField" v-model="search" type="search" name="suppliers" aria-label="Search suppliers" placeholder="Name or town" :loading="search !== searched" />
      <p class="count" role="status">{{ found.length === 0 ? `No supplier with "${searched.trim()}"` : `${found.length} of ${suppliers.length} suppliers` }}</p>
      <ul v-if="found.length > 0" class="list">
        <li v-for="supplier in found" :key="supplier.name"><strong>{{ supplier.name }}</strong><span>{{ supplier.city }}</span></li>
      </ul>
      <div v-else><Button size="sm" @click="clearSearch">Clear search</Button></div>
    </div>
  </section>

  <section>
    <h2>Choosing a password</h2>
    <div class="stack">
      <Field label="New password" hint="At least 12 characters. A few words are easier to remember than signs."><Input v-model="password" type="password" name="newPassword" autocomplete="new-password" minlength="12" /></Field>
    </div>
  </section>

  <section>
    <h2>The subject of an offer</h2>
    <div class="stack">
      <Field label="Subject" hint="Longer ones are cut off on a phone."><Input v-model="subject" name="subject" :limit="30" clearable /></Field>
    </div>
  </section>

  <section>
    <h2>Bank details</h2>
    <div class="grid">
      <Field label="IBAN" :error="sameIban ? 'No bank has this account. Compare it with their invoice.' : undefined"><Input v-model="iban" name="iban" /></Field>
      <Field label="Account holder" hint="As the bank knows it."><Input model-value="Fjordtakst Trelast AS" name="holder" readonly /></Field>
      <Field label="Customer number" hint="Comes with the first invoice."><Input model-value="K-10877" name="customer" disabled /></Field>
      <Field label="Current password"><Input model-value="nicht-das-alte" type="password" name="currentPassword" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Tagging, inviting, tracking</h2>
    <div class="grid quick">
      <form @submit.prevent="addTag">
        <Field label="Another tag" :error="tagTwice" required><Input v-model="tag" size="sm" name="tag" /></Field>
        <Button type="submit" size="sm" data-action="addTag">Add</Button>
        <p role="status">On the offer: {{ tags.join(', ') }}</p>
      </form>
      <form @submit.prevent="invite">
        <Field label="Email of a colleague" required><Input v-model="colleague" type="email" name="colleague" /></Field>
        <Button type="submit" data-action="inviteColleague">Invite</Button>
        <p role="status">{{ invited && `Invited ${invited}` }}</p>
      </form>
      <form @submit.prevent="track">
        <Field label="Order number" required><Input v-model="order" size="lg" name="orderNumber" inputmode="numeric" placeholder="4471" /></Field>
        <Button type="submit" size="lg" data-action="trackOrder">Track</Button>
        <p role="status">{{ told }}</p>
      </form>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-3); max-width: 28rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 44rem; }
.quick form { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-2); align-items: start; }
/* On one line with the field, under the line of its label. */
.quick form > button { margin-block-start: calc(var(--ui-text-sm) * var(--ui-leading) + var(--ui-space-1)); }
.quick p { grid-column: 1 / -1; margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.count { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.list { display: grid; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.list li { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.list strong { font-weight: var(--ui-weight-medium); }
.list span { color: var(--ui-muted); }
</style>
