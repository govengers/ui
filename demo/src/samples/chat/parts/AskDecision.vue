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
import { useAct } from '../act'
import { requestDecision } from '../commands/decide'
import { personOf } from '../derive/places'
import { state } from '../state'
import { dayAt, later, momentOf } from '../time'
import type { Id, Place } from '../types'

const props = defineProps<{ place: Place; /** What stands in the field already: the question, most of the time. */ draft: string }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { ask } = useAct()

/** More than this nobody reads before they answer. */
const most = 3
interface Detail { key: number; label: string; value: string }
const title = ref('')
const of = ref<Id | null>(null)
const until = ref('')
const earliest = ref('')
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
  await ask(() => requestDecision({
    place: props.place,
    decision: {
      title: title.value.trim(), of: of.value!, until: `${until.value}:00.000`,
      values: details.value.filter(({ label, value }) => label.trim() !== '' && value.trim() !== '').map(({ label, value }) => ({ label: label.trim(), value: value.trim() })),
      ...(amount.value === null ? {} : { amount: amount.value, ...(state.projects[props.place.conversation] ? { project: props.place.conversation } : {}) }),
    },
  }))
  open.value = false
})
watch(open, (now) => {
  if (!now) return
  clear()
  const moment = momentOf(Date.now())
  title.value = props.draft.trim()
  of.value = people.value.length === 1 ? people.value[0]!.value : null
  amount.value = null
  details.value = []
  earliest.value = moment.slice(0, 16)
  until.value = usual(moment).slice(0, 16)
})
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
      <Field :label="t('chat.ask.what')" :error="errors['title']" required><Input v-model="title" name="title" :limit="90" :placeholder="t('chat.ask.whatExample')" required /></Field>
      <div class="two">
        <Field :label="t('chat.ask.who')" :error="errors['of']" required><Combobox v-model="of" name="of" :options="people" required /></Field>
        <Field :label="t('chat.ask.until')" :error="errors['until']" required><Input v-model="until" type="datetime-local" name="until" :min="earliest" required /></Field>
      </div>
      <Field class="amount" :label="t('chat.decision.amount')" :error="errors['amount']"><MoneyInput v-model="amount" name="amount" align="start" :min="1" /></Field>
      <div v-if="details.length > 0" class="details" role="group" :aria-label="t('chat.ask.details')">
        <div v-for="(detail, index) in details" :key="detail.key" class="detail">
          <Input v-model="detail.label" :name="`label${index}`" :aria-label="t('chat.ask.detail')" :placeholder="t('chat.ask.detailExample')" />
          <Input v-model="detail.value" :name="`value${index}`" :aria-label="t('chat.ask.value')" :placeholder="t('chat.ask.valueExample')" />
          <Button variant="ghost" :label="t('chat.ask.removeDetail')" @click="details = details.filter((each) => each !== detail)"><template #icon><Icon name="x" /></template></Button>
        </div>
      </div>
      <Button v-if="details.length < most" size="sm" class="add" @click="add"><template #icon><Icon name="plus" size="sm" /></template>{{ t('chat.ask.addDetail') }}</Button>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="requestDecision" :loading="busy">{{ t('chat.ask.send') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: var(--ui-space-4); }
.amount { max-width: 13rem; }
.details { display: grid; gap: var(--ui-space-2); }
.detail { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto; gap: var(--ui-space-2); }
.add { justify-self: start; }
</style>
