<script setup lang="ts">
// A question with one answer, one name and a time: it goes out as a message whose card the other one
// answers with a press, and what they say stands where everybody finds it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import { useSubmit } from '../../../../../ui/submit'
import { Said, useAct } from '../act'
import { requestDecision } from '../commands/decide'
import { deleteMessage } from '../commands/write'
import { personOf } from '../derive/places'
import { state } from '../state'
import { dayAt, later, momentOf } from '../time'
import type { Id, Message, Place } from '../types'
import { useWords } from '../words'
import DayAndTime from './DayAndTime.vue'
import { useMoment } from './moment'

const props = defineProps<{ place: Place; /** What stands in the field already: the question, most of the time. */ draft: string; /** The names of what goes along with it, and those files once all have been taken in. */ files: readonly string[]; take: () => Promise<{ files: readonly Id[]; lost: string[] }>; /** One that was refused: it is asked again with what stood in it, and goes when it does. */ again?: Message | undefined }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()
const { ask } = useAct()

/** More than this nobody reads before they answer. */
const most = 3
interface Detail { key: number; label: string; value: string }
const isEmpty = ({ label, value }: Pick<Detail, 'label' | 'value'>): boolean => label.trim() === '' && value.trim() === ''
const title = ref('')
const of = ref<Id | null>(null)
const { day, time, set, take: moment } = useMoment()
const amount = ref<number | null>(null)
const details = ref<Detail[]>([])
let count = 0
const add = (): void => { details.value = [...details.value, { key: ++count, label: '', value: '' }] }

/** Today at noon, or tomorrow when noon is near. */
function usual(now: string): string {
  const noon = dayAt(now, 0, '12:00')
  return later(now, 60) < noon ? noon : dayAt(now, 1, '12:00')
}
const { form, busy, error, errors, clear } = useSubmit(async () => {
  // Half a detail says nothing: what is missing is asked for, not left out without a word.
  const half = details.value.flatMap((detail) => (isEmpty(detail) ? [] : [...(detail.label.trim() === '' ? [`label${detail.key}`] : []), ...(detail.value.trim() === '' ? [`value${detail.key}`] : [])]))
  if (half.length > 0) throw Object.assign(new Error('half a detail'), { fields: Object.fromEntries(half.map((name) => [name, t('ui.fieldMissing')])) })
  const until = moment()
  // It goes where it was asked, whatever is on the screen when its files have come.
  const { place, again } = props
  const decision = {
    title: title.value.trim(), of: of.value!, until,
    values: details.value.filter((detail) => !isEmpty(detail)).map(({ label, value }) => ({ label: label.trim(), value: value.trim() })),
    ...(amount.value === null ? {} : { amount: amount.value, ...(state.projects[place.conversation] ? { project: place.conversation } : {}) }),
  }
  const { files, lost } = again ? { files: again.files ?? [], lost: [] } : await props.take()
  // Without the offer it is another question: the person decides, a second press sends it as it is.
  if (lost.length > 0) throw new Said(t('chat.ask.lost', { files: lost.join(', ') }), 409)
  await ask(() => requestDecision({ place, files, again: again !== undefined, text: again?.text ?? '', decision }))
  if (again) deleteMessage({ id: again.id })
  open.value = false
})
watch(open, (opens) => {
  if (!opens) return
  clear()
  const now = momentOf(Date.now())
  const asked = props.again?.decision
  title.value = asked?.title ?? props.draft.trim()
  of.value = asked?.of ?? (people.value.length === 1 ? people.value[0]!.value : null)
  amount.value = asked?.amount ?? null
  details.value = (asked?.values ?? []).map((detail) => ({ key: ++count, ...detail }))
  set(asked !== undefined && asked.until > now ? asked.until : usual(now))
})
const along = computed(() => (props.again ? (props.again.files ?? []).flatMap((id) => state.files[id]?.name ?? []) : props.files))
/** Whoever reads here can be asked. */
const people = computed(() => {
  const at = state.conversations[props.place.conversation]
  const ids = at === undefined ? [] : at.kind === 'channel' ? at.members : at.people
  return ids.filter((id) => id !== state.me).map((id) => personOf(state, id)).filter(({ app }) => !app).map(({ id, name, role, status }) => ({ value: id, label: name, hint: status ?? role, avatar: true }))
})
</script>

<template>
  <Dialog v-model="open" :title="t('chat.ask.title')" :form="form" :busy="busy" :error="error">
    <div class="fields">
      <Field :label="t('chat.ask.what')" :error="errors['title']" required><Input v-model="title" name="title" :placeholder="t('chat.ask.whatExample')" required /></Field>
      <Field :label="t('chat.ask.who')" :error="errors['of']" required><Combobox v-model="of" name="of" :options="people" required /></Field>
      <DayAndTime v-model:day="day" v-model:time="time" :label="t('chat.ask.until')" :errors="errors" />
      <Field class="amount" :label="t('chat.decision.amount')" :error="errors['amount']"><MoneyInput v-model="amount" name="amount" align="start" :min="1" /></Field>
      <div v-if="details.length > 0" class="details" role="group" :aria-label="t('chat.ask.details')">
        <div v-for="detail in details" :key="detail.key" class="detail">
          <Field :label="t('chat.ask.detail')" hide-label :error="errors[`label${detail.key}`]"><Input v-model="detail.label" :name="`label${detail.key}`" :placeholder="t('chat.ask.detailExample')" /></Field>
          <Field :label="t('chat.ask.value')" hide-label :error="errors[`value${detail.key}`]"><Input v-model="detail.value" :name="`value${detail.key}`" :placeholder="t('chat.ask.valueExample')" /></Field>
          <Button variant="ghost" :label="t('chat.ask.removeDetail')" @click="details = details.filter((each) => each !== detail)"><template #icon><Icon name="x" /></template></Button>
        </div>
      </div>
      <p v-if="along.length > 0" class="along"><Icon name="paperclip" size="sm" /><span>{{ t('chat.ask.along', { files: along.join(', ') }) }}</span></p>
      <Button v-if="details.length < most" size="sm" class="add" @click="add"><template #icon><Icon name="plus" size="sm" /></template>{{ t('chat.ask.addDetail') }}</Button>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="requestDecision" :loading="busy">{{ of === null ? t('chat.ask.send') : t('chat.ask.sendTo', { name: words.short(of) }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.amount { max-width: 13rem; }
.details { display: grid; gap: var(--ui-space-2); }
.detail { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto; gap: var(--ui-space-2); }
.add { justify-self: start; }
.along { display: flex; gap: var(--ui-space-2); margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.along :deep(.ui-icon) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
</style>
