<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from './Input.vue'

const contact = reactive({ name: 'Liv Aaberg', email: 'liv.aaberg@fjordtakst.example', phone: '+47 55 01 42 18', site: 'fjordtakst.example', postcode: '5003' })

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
  timer = setTimeout(() => (searched.value = text), 700)
})

const password = ref('Kiefer-Hobel-72')
const subject = ref('Offer 2026-0418: oak worktops for the canteen, delivery in two parts')
// Pasted with it, the address would begin twice.
const bare = (address: string): string => address.trim().replace(/^https?:\/\//i, '')
const refused = 'DE12 5001 0517 0648 4898 91'
const iban = ref(refused)
const quick = reactive({ sm: '', md: '', lg: '' })
const sizes = { sm: 'small', md: 'middle', lg: 'large' } as const
const tags = ref(['oak', 'canteen'])
function addTag(size: keyof typeof quick): void {
  const tag = quick[size].trim()
  if (tag && !tags.value.includes(tag)) tags.value.push(tag)
  quick[size] = ''
}
</script>

<template>
  <section>
    <h2>A contact at a supplier</h2>
    <div class="grid">
      <Field label="Name"><Input v-model="contact.name" name="name" /></Field>
      <Field label="Email"><Input v-model="contact.email" type="email" name="email" /></Field>
      <Field label="Phone"><Input v-model="contact.phone" type="tel" name="phone" /></Field>
      <Field label="Website"><Input v-model="contact.site" name="site" inputmode="url" @change="contact.site = bare(contact.site)"><template #prefix>https://</template></Input></Field>
      <Field label="Postcode"><Input v-model="contact.postcode" name="postcode" inputmode="numeric" /></Field>
      <Field label="Supplier number" hint="Given by the system."><Input model-value="S-20418" name="number" readonly /></Field>
    </div>
  </section>

  <section>
    <h2>Searching a list</h2>
    <div class="stack">
      <Input ref="searchField" v-model="search" type="search" name="suppliers" aria-label="Search suppliers" placeholder="Name or town" :loading="search !== searched" />
      <ul class="list" aria-live="polite">
        <li v-for="supplier in found" :key="supplier.name"><strong>{{ supplier.name }}</strong><span>{{ supplier.city }}</span></li>
        <li v-if="found.length === 0">No supplier with "{{ searched.trim() }}"<Button size="sm" @click="clearSearch">Clear search</Button></li>
      </ul>
    </div>
  </section>

  <section>
    <h2>Choosing a password</h2>
    <div class="stack">
      <Field label="New password" hint="At least 12 characters. A few words are easier to remember than signs."><Input v-model="password" type="password" name="newPassword" autocomplete="new-password" minlength="12" /></Field>
    </div>
  </section>

  <section>
    <h2>A subject line with a limit</h2>
    <div class="stack">
      <Field label="Subject" hint="Longer ones are cut off on a phone."><Input v-model="subject" name="subject" :limit="60" clearable /></Field>
    </div>
  </section>

  <section>
    <h2>Bank details, one of them refused</h2>
    <div class="grid">
      <Field label="IBAN" :error="iban === refused ? 'This account number belongs to no bank.' : undefined"><Input v-model="iban" name="iban" /></Field>
      <Field label="Account holder" hint="As the bank knows it."><Input model-value="Fjordtakst Trelast AS" name="holder" readonly /></Field>
      <Field label="Customer number" hint="Comes with the first invoice."><Input model-value="K-10877" name="customer" disabled /></Field>
      <Field label="Current password"><Input model-value="nicht-das-alte" type="password" name="currentPassword" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Three sizes, each as high as its Button</h2>
    <div class="stack">
      <p class="tags" aria-live="polite">Tags of this offer: <strong>{{ tags.join(', ') }}</strong></p>
      <form v-for="(word, size) in sizes" :key="size" class="row" @submit.prevent="addTag(size)">
        <Input v-model="quick[size]" :size="size" :name="`tag-${size}`" :aria-label="`Another tag, ${word} field`" placeholder="Another tag" />
        <Button type="submit" :size="size" :aria-label="`Add, ${word} button`" data-action="addTag">Add</Button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-3); max-width: 28rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 44rem; }
.row { display: flex; align-items: center; gap: var(--ui-space-2); }
.row > :first-child { flex: 1; min-width: 0; }
.list { display: grid; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.list li { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.list strong { font-weight: var(--ui-weight-medium); }
.list span { color: var(--ui-muted); }
.tags { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.tags strong { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
</style>
