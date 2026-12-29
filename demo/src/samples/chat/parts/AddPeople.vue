<script setup lang="ts">
// Brings people into a channel: those who are not in it yet, by name. They read it from now on, and what was
// written before.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import { useSubmit } from '../../../../../ui/submit'
import TokenField from '../../../../../ui/TokenField/TokenField.vue'
import { useAct } from '../act'
import { addMembers } from '../commands/channels'
import { peopleOf } from '../derive/search'
import { state } from '../state'
import type { Channel, Id } from '../types'
import { useWords } from '../words'

const props = defineProps<{ channel: Channel }>()
const open = defineModel<boolean>({ required: true })
const { t, locale } = useI18n()
const { act } = useAct()
const words = useWords()

const chosen = ref<Id[]>([])
const options = computed(() => peopleOf(state).filter(({ id }) => !props.channel.members.includes(id)).map(({ id, name, role }) => ({ value: id, label: name, hint: role, avatar: true })))
const { form, errors, clear } = useSubmit(async () => {
  const members = [...chosen.value]
  open.value = false
  await act(t('chat.people.added', { names: new Intl.ListFormat(locale.value).format(members.map(words.who)), name: `#${props.channel.name}` }), () => addMembers({ id: props.channel.id, members }))
})
watch(open, (now) => { if (now) { chosen.value = []; clear() } })
</script>

<template>
  <Dialog v-model="open" :title="t('chat.people.title', { name: channel.name })" size="sm">
    <form id="chat-add-people" v-bind="form">
      <Field v-if="options.length > 0" :label="t('chat.people.who')" :error="errors['members']" required><TokenField v-model="chosen" name="members" :options="options" required /></Field>
      <p v-else>{{ t('chat.people.everybody') }}</p>
    </form>
    <template #actions>
      <Button @click="open = false">{{ t('ui.cancel') }}</Button>
      <Button v-if="options.length > 0" type="submit" form="chat-add-people" variant="primary" data-action="addMembers">{{ t('chat.people.add') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
p { margin: 0; }
</style>
