<script setup lang="ts">
// What the application read, as a form to agree with: every field shows its place on the page, the one
// it could not read well says so. Filing confirms what the fields say.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import Select from '../../../../../ui/Select/Select.vue'
import { useSubmit } from '../../../../../ui/submit'
import type { FieldKind } from '../model/fields'
import { pathText } from '../model/folders'
import { partners } from '../model/partners'
import { personOf } from '../model/people'
import { documentTypes, type FieldKey } from '../model/types'
import { usePlace } from '../parts/place'
import { stepsOfInvoice } from '../rules/approval'
import { useWords } from '../words'
import { live, type DeskItem } from '../world'
import { useFiling } from './filing'
import PageClip from './PageClip.vue'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; customers: readonly string[]; file: Decisions['file']; /** The page is not beside the form: a field shows its place in the form itself. */ clips?: boolean }>()
const { t } = useI18n()
const words = useWords()
const { show, point } = usePlace()
const document = props.item.document

const tree = useLive(live.folders)
const folders = computed(() => tree.data.value ?? [])
const open = computed(() => folders.value.filter(({ locked }) => !locked).map(({ id }) => ({ value: id, label: pathText(folders.value, id) })))
const { answers, values, asked, folder, amount, checked, filing } = useFiling(document, {
  customers: () => props.customers, exists: (id) => folders.value.some((each) => each.id === id)
})
const types = computed(() => documentTypes.filter((type) => type !== 'record').map((value) => ({ value, label: t(`documents.words.type.${value}`) })))
const senders = partners.map(({ id, name, what }) => ({ value: id, label: name, hint: what }))
const known = document.type !== null
const said = document.source === 'upload' ? 'byName' : known ? (document.fields.some(({ unsure }) => unsure) ? 'doubtful' : 'recognised') : 'unknown'
/** The field in use, whose place is shown in the form where the page is out of sight. */
const inUse = ref<FieldKey>()
async function use(key: FieldKey, anchor: string | null, { currentTarget }: FocusEvent): Promise<void> {
  show(anchor)
  inUse.value = key
  await nextTick()
  // The field with its strip of the page, not only its line, above the button.
  if (props.clips) (currentTarget as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' })
}
const deciders = computed(() => stepsOfInvoice(amount.value ?? 0).flatMap(({ people }) => people.map(personOf)))

const { form, busy, error, errors } = useSubmit(() => {
  const sent = filing()
  return props.file(props.item, sent, pathText(folders.value, sent.folder))
})
defineExpose({ busy })

/** Where the answers that every document has stand on its page; nothing was found on one that could not be read. */
const place = (block: string): string | null => (known ? block : null)
/** Whom it is with, for a paper of our own; else whose paper it is. */
const sender = document.fields.find(({ value }) => value === document.partner)?.anchor ?? 'from'
const label = (key: FieldKey, kind: FieldKind): string => {
  const field = t(`documents.words.field.${key}`)
  return kind === 'money' ? t('documents.desk.inEuro', { field }) : field
}
const hintOf = (key: FieldKey, unsure: boolean): string | undefined => (unsure ? t('documents.desk.unsure', { value: values[key] ? values[key]!.slice(0, 4) : '' }) : undefined)
</script>

<template>
  <form id="desk-file" class="form" v-bind="form" @focusout="point(null)">
    <Banner v-if="error" variant="danger">{{ error }}</Banner>
    <p class="lead">{{ t(`documents.desk.arrived.${document.source}`, { when: words.since(document.arrivedAt) }) }} {{ t(`documents.desk.${said}`) }}</p>
    <div @focusin="show(place('title'))"><Field :label="t('documents.desk.name')" :error="errors['title']" required><Input v-model="answers.title" name="title" /></Field></div>
    <div class="beside">
      <div @focusin="show(place('title'))"><Field :label="t('documents.desk.type')" :error="errors['type']" required><Select v-model="answers.type" name="type" :options="types" :placeholder="t('documents.desk.chooseType')" /></Field></div>
      <div @focusin="show(place('date'))"><Field :label="t('documents.desk.date')" :error="errors['date']" required><DateField v-model="answers.date" name="date" /></Field></div>
    </div>
    <div @focusin="show(place(sender))"><Field :label="t('documents.desk.sender')" :error="errors['partner']"><Combobox v-model="answers.partner" name="partner" :options="senders" :placeholder="t('documents.desk.noSender')" /></Field></div>
    <Field :label="t('documents.desk.folder')" :error="errors['folder']" required><Combobox v-model="folder" name="folder" :options="open" :placeholder="t('documents.desk.noFolder')" /></Field>
    <div v-if="asked.length > 0" class="two">
      <div v-for="{ key, kind, anchor, unsure } in asked" :key="key" :class="{ unsure, wide: unsure || kind === 'text' && key !== 'places' }" @focusin="use(key, anchor, $event)">
        <Field :label="label(key, kind)" :error="errors[key]" :hint="hintOf(key, unsure !== undefined)" :required="key === 'amount'">
          <MoneyInput v-if="kind === 'money'" hide-currency :model-value="values[key] ? Number(values[key]) : null" :name="key" @update:model-value="(cents) => { values[key] = cents === null ? '' : String(cents) }" />
          <DateField v-else-if="kind === 'day'" :model-value="values[key] || null" :name="key" @update:model-value="(day) => { values[key] = day ?? ''; checked(key) }" />
          <Input v-else v-model="values[key]!" :name="key" />
        </Field>
        <PageClip v-if="anchor && document.paper && (unsure || (clips && inUse === key))" :paper="document.paper" :block="anchor" />
      </div>
    </div>
    <p v-if="answers.type === 'invoice'" class="lead">{{ t('documents.desk.routeFollows', { people: words.people(deciders) }) }}</p>
  </form>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); }
.lead { margin: 0; color: var(--ui-ink-2); text-wrap: pretty; }
/* Beside each other where the longest type fits, else below. */
.beside { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-3); }
.beside > div { flex: 1 1 11rem; min-inline-size: 0; }
.two { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: var(--ui-space-4) var(--ui-space-3); }
.wide { grid-column: 1 / -1; }
/* The one field to look at: its hint and its line take the colour of attention. */
.unsure { --ui-muted: var(--ui-warning); --ui-border-strong: var(--ui-warning); }
</style>
