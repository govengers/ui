<script setup lang="ts">
// A link for somebody outside: what they see, who they are, until when. With `documents` it is about
// those; without, the dialog asks. A link that ended is made once more with everything that was agreed for
// it. It ends with the link, because sending it is the person's own act.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import CopyButton from '../../../../../ui/CopyButton/CopyButton.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import type { ListOption } from '../../../../../ui/listbox'
import type { OptionSearch } from '../../../../../ui/OptionList/options'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Switch from '../../../../../ui/Switch/Switch.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import TokenField from '../../../../../ui/TokenField/TokenField.vue'
import { useNow } from '../../../../../ui/now'
import { useSubmit } from '../../../../../ui/submit'
import { dayOf, plusDays } from '../model/time'
import type { Id } from '../model/types'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, live, type ShownDocument, type ShownShare } from '../world'
import { useShareActs } from './useShareActs'

interface Given extends Pick<ShownDocument, 'id' | 'title'> { /** The one on the screen: they see what the person saw, also when a newer one comes while this is open. */ version?: number | undefined; /** There is a newer one: the title says which one it is. */ older?: boolean | undefined }
const props = defineProps<{ documents?: readonly Given[] | undefined; /** A link that ended, to be made once more: for the same person, under the same conditions, with what they saw. */ like?: ShownShare | undefined }>()
const emit = defineEmits<{ /** The id of the new link. */ shared: [id: Id] }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()
const connection = useLiveConnection()
const { run } = useCommand()
const { addressOf } = useShareActs()
const now = useNow('minute')
const today = computed(() => dayOf(now.value.getTime()))

// ---- which documents ----
const chosen = ref<ListOption[]>([])
const found = new Map<string, ListOption>()
/** The version of each that the person saw. A newer one that comes while this is open is not shared unseen. */
const versionOf = new Map<Id, number>()
const search: OptionSearch = async (text, signal) => {
  const page = await connection.value.query(live.documents, { filter: { ...(text ? { search: text } : {}), where: { and: [{ field: 'state', op: 'notIn', value: ['incoming', 'reading'] }, { field: 'trashedAt', op: 'isNull', value: true }] } }, limit: 20 }, { signal })
  const options = page.items.map(({ id, title, from, date }): ListOption => ({ value: id, label: title, hint: [from, date && words.value.soon(date)].filter(Boolean).join(', ') }))
  for (const option of options) found.set(String(option.value), option)
  for (const { id, version } of page.items) if (!versionOf.has(id)) versionOf.set(id, version)
  return { options, ...(page.total === undefined ? {} : { total: page.total }) }
}
const ids = computed({
  get: () => chosen.value.map(({ value }) => value),
  set: (values) => {
    const own = name.value !== '' && name.value !== chosen.value[0]?.label
    chosen.value = values.map((value) => chosen.value.find((each) => each.value === value) ?? found.get(String(value))!)
    // Nobody has typed it: then it is called after the first of those that are left.
    if (!own) name.value = chosen.value.length > 1 ? chosen.value[0]!.label : ''
  },
})

// ---- for whom and how ----
const name = ref('')
const forWhom = ref('')
const ends = ref<string | null>(null)
const locked = ref(false)
const password = ref('')
const download = ref(true)
const note = ref('')
const choices = computed(() => [7, 30, 90].map((n) => ({ label: t('documents.sharing.dialog.inDays', { n }), day: plusDays(today.value, n) })))
/** Easy to say on the telephone: no letters that sound or look alike. */
function suggested(): string {
  const [first, second] = [['Kaltkai', 'Fischmarkt', 'Laderampe', 'Palette', 'Hafentor', 'Kranbahn'], '23456789']
  const of = <T>(all: ArrayLike<T>): T => all[crypto.getRandomValues(new Uint32Array(1))[0]! % all.length]!
  return `${of(first!)}-${of(second!)}${of(second!)}${of(second!)}`
}
watch(locked, (is) => { if (is && password.value === '') password.value = suggested() })

/** Of a single document only: several are shared as they are now. */
const only = computed(() => (props.documents?.length === 1 ? props.documents[0] : undefined))
// ---- which version, when a link is made once more and there is a newer one ----
const which = ref<'before' | 'current'>('before')
const versions = computed(() => {
  const old = props.like?.outdated.filter(({ id }) => ids.value.includes(id)) ?? []
  if (old.length === 0) return undefined
  const [one, more] = old
  const waits = props.like!.items.some(({ id, page }) => old.some((each) => each.id === id) && page.state === 'inApproval')
  return [
    { value: 'before', label: more ? t('documents.sharing.dialog.before') : t('documents.sharing.dialog.beforeVersion', { n: one!.shared }) },
    { value: 'current', label: more ? t('documents.sharing.dialog.current') : t('documents.sharing.dialog.currentVersion', { n: one!.current }), ...(waits ? { description: t('documents.sharing.dialog.waits') } : {}) },
  ]
})

// ---- the link ----
const link = ref<string>()
const copy = useTemplateRef<HTMLElement>('copy')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  let made: { id: Id; token: string } | undefined
  const done = await run({
    text: t('documents.sharing.done.made', { who: forWhom.value.trim() }), onFailure: 'throw', call: calls.createShareLink, params: {},
    body: { documents: ids.value.map(String), versions: Object.fromEntries(ids.value.flatMap((id) => { const version = versionOf.get(String(id)); return version === undefined ? [] : [[id, version]] })), ...(props.like && which.value === 'before' ? { like: props.like.id } : {}), ...(ids.value.length > 1 ? { title: name.value.trim() } : {}), forWhom: forWhom.value.trim(), ends: ends.value, password: locked.value ? password.value.trim() : null, download: download.value, note: note.value.trim() },
    answered: (answer) => { made = { id: String(answer['id']), token: String(answer['token']) } },
  })
  if (!done || made === undefined) return
  link.value = addressOf(made.token)
  emit('shared', made.id)
  await nextTick()
  copy.value?.querySelector('button')?.focus()
})
watch(open, (is) => {
  if (!is) return
  link.value = undefined
  versionOf.clear()
  for (const { id, version } of props.documents ?? []) if (version !== undefined) versionOf.set(id, version)
  chosen.value = (props.documents ?? []).map(({ id, title }) => ({ value: id, label: title }))
  name.value = props.like?.title ?? (chosen.value.length > 1 ? chosen.value[0]!.label : '')
  forWhom.value = props.like?.forWhom ?? ''
  which.value = 'before'
  ends.value = plusDays(today.value, 30)
  password.value = props.like?.password ?? ''
  locked.value = password.value !== ''
  download.value = props.like?.download ?? true
  note.value = props.like?.note ?? ''
  clear()
}, { immediate: true })
const title = computed(() => (link.value ? t('documents.sharing.dialog.ready') : only.value ? t(only.value.older ? 'documents.sharing.dialog.aboutVersion' : 'documents.sharing.dialog.about', { title: only.value.title, n: only.value.version }) : t('documents.sharing.dialog.title')))
</script>

<template>
  <Dialog v-model="open" :title="title" :description="link ? t('documents.sharing.dialog.readyText', { day: words.day(ends!), who: forWhom }) : undefined" :form="link ? undefined : form" :busy="busy" :error="error">
    <div v-if="link" class="fields">
      <Field :label="t('documents.sharing.fact.link')"><Input :model-value="link" name="link" readonly /></Field>
      <Field v-if="locked" :label="t('documents.sharing.dialog.passwordLabel')" :hint="t('documents.sharing.dialog.apart')"><Input :model-value="password" name="password" readonly /></Field>
    </div>
    <div v-else class="fields">
      <Field v-if="documents?.length !== 1" :label="t('documents.sharing.dialog.documents')" :error="errors['documents']" required><TokenField v-model="ids" name="documents" :search="search" :selected="chosen" :placeholder="t('documents.sharing.dialog.search')" /></Field>
      <Field v-if="ids.length > 1" :label="t('documents.sharing.dialog.name')" :hint="t('documents.sharing.dialog.nameHint')" :error="errors['title']" required><Input v-model="name" name="title" /></Field>
      <Field :label="t('documents.sharing.dialog.who')" :hint="t('documents.sharing.dialog.whoHint')" :error="errors['forWhom']" required><Input v-model="forWhom" name="forWhom" autocomplete="off" :autofocus="(documents?.length ?? 0) > 0 && !like" /></Field>
      <Field v-if="versions" group :label="t('documents.sharing.dialog.which')"><RadioGroup v-model="which" name="which" :options="versions" /></Field>
      <Field :label="t('documents.sharing.dialog.ends')" :hint="t('documents.sharing.dialog.endsHint')" :error="errors['ends']" required><DateField v-model="ends" name="ends" :min="today" :choices="choices" /></Field>
      <Field :label="t('documents.sharing.dialog.note')" :hint="t('documents.sharing.dialog.noteHint')"><Textarea v-model="note" name="note" :rows="2" /></Field>
      <Switch v-model="download" name="download" :label="t('documents.sharing.dialog.download')" />
      <Switch v-model="locked" name="locked" :label="t('documents.sharing.dialog.password')" />
      <Field v-if="locked" :label="t('documents.sharing.dialog.passwordLabel')" :error="errors['password']" required><Input v-model="password" name="password" autocomplete="off" spellcheck="false" /></Field>
    </div>
    <template #actions="{ close }">
      <template v-if="link">
        <Button @click="close">{{ t('documents.sharing.dialog.done') }}</Button>
        <CopyButton v-if="locked" :value="password" size="md" variant="secondary" :label="t('documents.sharing.dialog.copyPassword')" />
        <span ref="copy" class="copy"><CopyButton :value="link" size="md" variant="primary" icon="link" :label="t('documents.sharing.dialog.copyLink')" /></span>
      </template>
      <template v-else>
        <Button @click="close">{{ t('documents.sharing.dialog.cancel') }}</Button>
        <Button type="submit" variant="primary" data-action="createShareLink" :loading="busy">{{ t('documents.sharing.dialog.make') }}</Button>
      </template>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.copy { display: contents; }
</style>
