<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Input from './Input.vue'

const contact = reactive({ name: 'Liv Aaberg', email: 'liv.aaberg@fjordtakst.example', phone: '+47 55 01 42 18', site: 'fjordtakst.example', since: '2026-03-16' })

const suppliers = [
  { name: 'Fjordtakst Trelast', city: 'Bergen' }, { name: 'Hollerbach Schrauben', city: 'Siegen' }, { name: 'Maison Tournier', city: 'Lyon' },
  { name: 'Nyberg Glas', city: 'Malmö' }, { name: 'Oude Haven Verf', city: 'Rotterdam' }, { name: 'Schwarzwald Holz', city: 'Freudenstadt' },
]
const search = ref('ho')
const searched = ref('ho')
const found = computed(() => suppliers.filter(({ name, city }) => `${name} ${city}`.toLowerCase().includes(searched.value.toLowerCase())))
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (text) => {
  clearTimeout(timer)
  timer = setTimeout(() => (searched.value = text), 700)
})

const password = ref('Kiefer-Hobel-72')
const subject = ref('Offer 2026-0418: oak worktops for the canteen, delivery in two parts')
const quick = reactive({ sm: '', md: '', lg: '' })
</script>

<template>
  <section>
    <h2>A contact at a supplier</h2>
    <div class="grid">
      <Field label="Name"><Input v-model="contact.name" name="name" autocomplete="name" /></Field>
      <Field label="Email"><Input v-model="contact.email" type="email" name="email" autocomplete="email" /></Field>
      <Field label="Phone"><Input v-model="contact.phone" type="tel" name="phone" autocomplete="tel" /></Field>
      <Field label="Website"><Input v-model="contact.site" name="site" inputmode="url"><template #prefix>https://</template></Input></Field>
      <Field label="Supplier since"><Input v-model="contact.since" type="date" name="since" /></Field>
      <Field label="Supplier number" hint="Given by the system."><Input model-value="S-20418" name="number" readonly /></Field>
    </div>
  </section>

  <section>
    <h2>Searching a list</h2>
    <div class="stack">
      <Input v-model="search" type="search" name="suppliers" aria-label="Search suppliers" placeholder="Name or town" :loading="search !== searched" />
      <ul class="list" aria-live="polite">
        <li v-for="supplier in found" :key="supplier.name"><strong>{{ supplier.name }}</strong><span>{{ supplier.city }}</span></li>
        <li v-if="found.length === 0">No supplier with "{{ searched }}"</li>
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
    <h2>Refused, fixed and not available</h2>
    <div class="grid">
      <Field label="IBAN" error="This account number belongs to no bank."><Input model-value="DE12 5001 0517 0648 4898 91" name="iban" /></Field>
      <Field label="Account holder" hint="As the bank knows it."><Input model-value="Fjordtakst Trelast AS" name="holder" readonly /></Field>
      <Field label="Discount" hint="Agreed for the whole group."><Input model-value="4.5" name="discount" align="end" disabled><template #suffix>%</template></Input></Field>
      <Field label="Current password"><Input model-value="nicht-das-alte" type="password" name="currentPassword" disabled /></Field>
    </div>
  </section>

  <section>
    <h2>Three sizes, each as high as its Button</h2>
    <div class="stack">
      <div v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" class="row">
        <Input v-model="quick[size]" :size="size" :name="`tag-${size}`" aria-label="Tag" placeholder="Add a tag" />
        <Button :size="size">Add</Button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-3); max-width: 28rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 44rem; }
.row { display: flex; align-items: center; gap: var(--ui-space-2); }
.row > :first-child { flex: 1; min-width: 0; }
.list { display: grid; margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.list li { display: flex; justify-content: space-between; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.list strong { font-weight: var(--ui-weight-medium); }
.list span { color: var(--ui-muted); }
</style>
