<script setup lang="ts">
// Begins a conversation with somebody, or with several at once: the one that is there already is opened, else a new one.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import TokenField from '../../../../../ui/TokenField/TokenField.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useAct } from '../act'
import { openDirect } from '../commands/channels'
import { peopleOf } from '../derive/search'
import { addressOf } from '../places'
import { state } from '../state'
import type { Id } from '../types'

const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const router = useRouter()
const { ask } = useAct()

const to = ref<Id[]>([])
watch(open, (now) => { if (now) { to.value = []; clear() } })
const people = computed(() => peopleOf(state).filter(({ id }) => id !== state.me).map(({ id, name, role }) => ({ value: id, label: name, hint: role, avatar: true })))
const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { id } = await ask(async () => openDirect({ people: to.value }))
  open.value = false
  await router.push(addressOf({ conversation: id }))
})
</script>

<template>
  <Dialog v-model="open" :title="t('chat.people.write')" :form="form" :busy="busy" :error="error" size="sm">
    <Field :label="t('chat.share.to')" :hint="t('chat.people.writeHint')" :error="errors['people']" required><TokenField v-model="to" name="people" :options="people" autofocus required /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="openDirect" :loading="busy">{{ t('chat.people.writeAct') }}</Button>
    </template>
  </Dialog>
</template>
