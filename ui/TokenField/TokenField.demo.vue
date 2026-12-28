<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Field from '../Field/Field.vue'
import { matchOptions, type ListOption } from '../listbox'
import type { OptionResult } from '../OptionList/options'
import TokenField from './TokenField.vue'

const wait = (time: number) => new Promise((done) => setTimeout(done, time))

// The office of a housing cooperative sends out the minutes of its meeting.
const members: ListOption[] = ([
  ['ada', 'Adaeze Obi', 'Chair'], ['bo', 'Bo Li', 'Treasurer'], ['cem', 'Cem Aydın', 'House 4'], ['dor', 'Dorothea Lindqvist-Haas', 'House 7'], ['eli', 'Eliška Dvořáková', 'Caretaker'],
  ['fio', 'Fionn Gallagher', 'House 2'], ['gre', 'Greta Ruiz-Ortega', 'House 4'], ['hen', 'Henrik Solberg', 'Auditor'], ['ina', 'Ina Weißgerber', 'House 1'], ['jon', 'Jonas Okafor', 'House 2'],
] as const).map(([value, label, hint]) => ({ value, label, hint, avatar: true }))
const recipients = ref(['ada', 'eli', 'dor'])

const tags = ref<ListOption[]>(['Budget', 'Contract', 'Heating', 'House rules', 'Insurance', 'Minutes', 'Offer', 'Roof', 'Yard'].map((label) => ({ value: label.toLowerCase(), label })))
const filed = ref(['minutes', 'roof'])
/** The server takes 900 ms for a new one. */
async function addTag(text: string): Promise<ListOption> {
  await wait(900)
  const made = { value: text.toLowerCase(), label: text }
  if (!tags.value.some(({ value }) => value === made.value)) tags.value.push(made)
  return made
}

const words = ref(['gutter', 'east side'])
const asWord = (text: string): ListOption => ({ value: text, label: text })

/** Stands in for the server: 500 ms, the first four of the matches. */
async function searchMembers(text: string, signal: AbortSignal): Promise<OptionResult> {
  await wait(500)
  signal.throwIfAborted()
  const found = matchOptions(members, text)
  return { options: found.slice(0, 4), total: found.length }
}
const auditors = ref(['hen'])
const known = members.filter(({ value }) => value === 'hen')

const onAll = ref(['minutes'])
const onSome = ref(['budget', 'heating'])
const nobody = ref<string[]>([])
const long = ref(['minutes', 'yard', 'Notice of the annual general meeting on 14 March'])

// Open from the start, so the page shows the list. By key: a press would take the focus.
const first = ref<HTMLElement | null>(null)
onMounted(() => {
  if (matchMedia('(min-width: 48.01rem)').matches) first.value?.querySelector('input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
})
</script>

<template>
  <section ref="first" class="first">
    <h2>Who gets the minutes</h2>
    <Field label="Send to"><TokenField v-model="recipients" name="recipients" :options="members" placeholder="Name or house" /></Field>
  </section>
  <section class="narrow">
    <h2>New tags, one after the other</h2>
    <Field label="Tags" hint="Enter or a comma adds what you typed."><TokenField v-model="filed" name="tags" :options="tags" :create="addTag" placeholder="Add a tag" /></Field>
  </section>
  <section class="narrow">
    <h2>Words without a list</h2>
    <Field label="Also found by"><TokenField v-model="words" name="keywords" :create="asWord" placeholder="Words people search for" /></Field>
  </section>
  <section class="narrow">
    <h2>Who signed, pasted from a mail</h2>
    <Field label="Signed by" hint="Paste names with commas or on lines of their own."><TokenField v-model="auditors" name="signers" :search="searchMembers" :selected="known" placeholder="Search members" /></Field>
  </section>
  <section class="narrow">
    <h2>The tags of three documents at once</h2>
    <Field label="Tags" hint="Dashed: on some of the 3 documents. A press gives it to all."><TokenField v-model="onAll" v-model:partly="onSome" name="bulkTags" :options="tags" /></Field>
  </section>
  <section>
    <h2>Minutes without a reader, and some that are sent</h2>
    <div class="row">
      <Field label="Send to" :error="nobody.length === 0 ? 'Choose at least one person.' : undefined" required><TokenField v-model="nobody" name="missing" :options="members" placeholder="Name or house" /></Field>
      <Field label="Sent to"><TokenField :model-value="['bo', 'hen']" name="sent" :options="members" readonly /></Field>
      <Field label="Copy to" hint="Only the chair can change it now."><TokenField :model-value="['ada', 'gre']" name="locked" :options="members" disabled /></Field>
      <Field label="Filed under"><TokenField v-model="long" name="long" :options="tags" /></Field>
    </div>
  </section>
  <section>
    <h2>In two heights</h2>
    <div class="row">
      <TokenField v-model="filed" size="sm" name="small" aria-label="Tags, small" :options="tags" />
      <TokenField v-model="filed" name="middle" aria-label="Tags" :options="tags" />
    </div>
  </section>
</template>

<style scoped>
.first { max-width: 28rem; min-height: 28rem; }
.narrow { max-width: 28rem; }
.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(18rem, 100%), 1fr)); align-items: start; gap: var(--ui-space-4); max-width: 60rem; }
@media (max-width: 48rem) { .first { min-height: 0; } }
</style>
