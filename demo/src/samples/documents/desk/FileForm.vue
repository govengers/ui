<script setup lang="ts">
// What the application read, as a form to agree with: the value it could not read well stands first with
// its line of the page, every other field shows its place there. Filing confirms what the fields say.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, type LiveRead } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Select from '../../../../../ui/Select/Select.vue'
import TokenField from '../../../../../ui/TokenField/TokenField.vue'
import { errorText, useSubmit } from '../../../../../ui/submit'
import { pathText } from '../model/folders'
import { partners } from '../model/partners'
import { personOf } from '../model/people'
import { documentTypes, type FieldKey } from '../model/types'
import { usePlace } from '../parts/place'
import { stepsOfInvoice } from '../rules/approval'
import { useWords } from '../words'
import { live, type DeskItem, type FolderRow } from '../world'
import AskedField from './AskedField.vue'
import { useFiling } from './filing'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; customers: readonly string[]; folders: LiveRead<FolderRow[]>; file: Decisions['file']; /** The page is not beside the form: a field shows its place in the form itself. */ clips?: boolean }>()
const { t } = useI18n()
const words = useWords()
const { of } = usePlace()
const document = computed(() => props.item.document)

const rows = computed(() => props.folders.data.value ?? [])
const open = computed(() => rows.value.filter(({ locked }) => !locked).map(({ id }) => ({ value: id, label: pathText(rows.value, id) })))
const { answers, values, asked, folder, amount, checked, filing } = useFiling(() => document.value, {
  customers: () => props.customers, exists: (id) => rows.value.some((each) => each.id === id),
})
const types = computed(() => documentTypes.filter((type) => type !== 'record').map((value) => ({ value, label: t(`documents.words.type.${value}`) })))
const senders = partners.map(({ id, name, what }) => ({ value: id, label: name, hint: what }))
const known = computed(() => document.value.type !== null)
/** Only where the form is not filled in: that what stands in it was read, everybody sees. */
const said = computed(() => (document.value.source === 'upload' ? 'byName' : known.value ? undefined : 'unknown'))
/** Where filing it needs a look, then the rest. */
const parts = computed(() => [true, false].map((doubtful) => asked.value.filter((each) => each.doubtful === doubtful)))
/** Nothing ends, is due or comes again before the day it was written, or was looked at. */
const earliest = (key: FieldKey): string | undefined => (key === 'nextInspection' ? values['inspected'] : ['payBy', 'term', 'valid'].includes(key) ? answers.date : undefined) || undefined
const tags = useLive(live.tags)
const tag = (name: string): { value: string; label: string } => ({ value: name.trim(), label: name.trim() })
const deciders = computed(() => stepsOfInvoice(amount.value ?? 0).flatMap(({ people }) => people.map(personOf)))

const { form, busy, error, errors } = useSubmit(() => {
  const sent = filing()
  return props.file(props.item, sent, pathText(rows.value, sent.folder))
})
defineExpose({ busy })

/** Where the answers that every document has stand on its page; nothing was found on one that could not be read. */
const place = (block: string): string | null => (known.value ? block : null)
/** Whom it is with, for a paper of our own; else whose paper it is. */
const sender = computed(() => document.value.fields.find(({ value }) => value === document.value.partner)?.anchor ?? 'from')
</script>

<template>
  <form id="desk-file" class="form" v-bind="form">
    <Banner v-if="error" variant="danger">{{ error }}</Banner>
    <p class="lead">{{ t(`documents.desk.arrived.${document.source}`, { when: words.since(document.arrivedAt) }) }}{{ said ? ` ${t(`documents.desk.${said}`)}` : '' }}</p>
    <AskedField v-for="one in parts[0]" :key="one.key" v-model="values[one.key]!" :asked="one" :error="errors[one.key]" :not-before="earliest(one.key)" :paper="document.paper" :clips="clips" @checked="checked(one.key)" />
    <div v-bind="of(place('title'))"><Field :label="t('documents.desk.name')" :error="errors['title']" required><Input v-model="answers.title" name="title" /></Field></div>
    <div class="beside">
      <div><Field :label="t('documents.desk.type')" :error="errors['type']" required><Select v-model="answers.type" name="type" :options="types" :placeholder="t('documents.desk.chooseType')" /></Field></div>
      <div v-bind="of(place('date'))"><Field :label="t('documents.desk.date')" :error="errors['date']" required><DateField v-model="answers.date" name="date" /></Field></div>
    </div>
    <div v-bind="of(place(sender))"><Field :label="t('documents.desk.sender')" :error="errors['partner']"><Combobox v-model="answers.partner" name="partner" :options="senders" :placeholder="t('documents.desk.noSender')" /></Field></div>
    <div v-if="parts[1]!.length > 0" class="two">
      <AskedField v-for="one in parts[1]" :key="one.key" v-model="values[one.key]!" :asked="one" :error="errors[one.key]" :not-before="earliest(one.key)" :paper="document.paper" :clips="clips" @checked="checked(one.key)" />
    </div>
    <Banner v-if="folders.error.value && rows.length === 0" variant="danger">{{ t('documents.desk.foldersFailed') }} {{ errorText(folders.error.value, t) }}<template #action><Button size="sm" @click="folders.retry()">{{ t('ui.retry') }}</Button></template></Banner>
    <Field :label="t('documents.desk.folder')" :error="errors['folder']" required><Combobox v-model="folder" name="folder" :options="open" :placeholder="t('documents.desk.noFolder')" /></Field>
    <Field :label="t('documents.desk.tags')" :error="errors['tags']"><TokenField v-model="answers.tags" name="tags" :options="(tags.data.value ?? []).map(tag)" :create="tag" /></Field>
    <p v-if="answers.type === 'invoice'" class="lead">{{ t('documents.desk.routeFollows', { people: words.people(deciders) }) }}</p>
  </form>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); }
.lead { margin: 0; color: var(--ui-ink-2); text-wrap: pretty; }
/* Beside each other where the longest type fits, else below. */
.beside { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-3); }
.beside > div { flex: 1 1 11rem; min-inline-size: 0; }
/* Two where a whole date fits into each, with the button of its calendar. */
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(9.5rem, 100%), 1fr)); gap: var(--ui-space-4) var(--ui-space-3); }
</style>
