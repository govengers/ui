<script setup lang="ts">
// A new channel: the name as it will stand, what belongs in it, who finds it, who is in it from the start.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import RadioGroup from '../../../../../../ui/RadioGroup/RadioGroup.vue'
import TokenField from '../../../../../../ui/TokenField/TokenField.vue'
import { useSubmit } from '../../../../../../ui/submit'
import { useUndo } from '../../../../../../ui/undo'
import { Said, useAct } from '../../act'
import { channelName, createChannel } from '../../commands/channels'
import { channelNamed, isMine, memberCount } from '../../derive/places'
import { peopleOf } from '../../derive/search'
import { addressOf } from '../../places'
import { state } from '../../state'
import type { Id } from '../../types'

const props = defineProps<{ /** What a search did not find: the name to begin with. */ named?: string }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { change } = useUndo()
const { ask } = useAct()

const name = ref('')
const purpose = ref('')
const who = ref<'open' | 'private'>('open')
const members = ref<Id[]>([])

const people = computed(() => peopleOf(state).filter(({ id }) => id !== state.me).map((person) => ({ value: person.id, label: person.name, hint: person.role, avatar: true })))
const workspace = computed(() => state.workspaces[state.workspace]!.name)

/** The channel that has this name already. Of a private one nobody else hears more than that. */
const there = computed(() => channelNamed(state, name.value.replace(/-$/, '')))
const readable = computed(() => there.value !== undefined && (!there.value.private || isMine(state, there.value.id)))
/** Said only while nothing is on its way: the new channel has its name before the dialog is gone. */
const taken = computed(() => (there.value === undefined ? undefined : t(readable.value ? 'chat.channels.form.taken' : 'chat.channels.form.takenClosed', { name: there.value.name, people: memberCount(there.value) }, memberCount(there.value))))

/** Whoever went on to another page meanwhile is not fetched back: the toast says that it is there. */
let left = false
onScopeDispose(router.beforeEach((to) => { left ||= to.path !== route.path }))
const { form, busy, error, errors, clear } = useSubmit(async () => {
  left = false
  if (taken.value !== undefined) throw Object.assign(new Said(taken.value, 422), { fields: { channelName: taken.value } })
  let id = ''
  // Redo makes the same again, whatever stands in the form by then.
  const given = { workspace: state.workspace, name: name.value, purpose: purpose.value, private: who.value === 'private', members: [...members.value] }
  const done = await change({
    text: t('chat.channels.wasCreated', { name: name.value.replace(/-$/, '') }),
    onFailure: 'throw',
    do: () => ask(async () => {
      const back = await createChannel(given)
      id = back.id
      return back
    }),
    undo: (back) => back(),
    // Once somebody has written there it is more than a slip: it can be archived or left.
    over: () => Object.values(state.messages).some((message) => message.in === id),
  })
  if (!done || left || !open.value) return
  // Back leads to the channels, not into the form again.
  const { new: _, ...rest } = route.query
  await router.replace({ query: rest })
  await router.push(addressOf({ conversation: id }))
})

/** People who were chosen stand in no field of their own: the dialog would not know that they are lost. */
const dirty = computed(() => name.value !== channelName(props.named ?? '') || purpose.value !== '' || who.value !== 'open' || members.value.length > 0)

/** An empty form each time it opens. */
watch(open, (now) => {
  if (!now) return
  clear()
  name.value = channelName(props.named ?? '')
  purpose.value = ''
  who.value = 'open'
  members.value = []
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('chat.channels.create')" :form="form" :dirty="dirty" :busy="busy" :error="error">
    <div class="fields">
      <Field :label="t('chat.channels.form.name')" :error="busy ? undefined : taken ?? errors['channelName']" required>
        <template v-if="there && readable && !busy" #aside><RouterLink :to="addressOf({ conversation: there.id })">{{ t('chat.channels.form.open', { name: there.name }) }}</RouterLink></template>
        <Input :model-value="name" name="channelName" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" @update:model-value="name = channelName($event)"><template #prefix><Icon :name="who === 'private' ? 'lock' : 'hash'" size="sm" /></template></Input>
      </Field>
      <Field :label="t('chat.channels.form.purpose')" :hint="t('chat.channels.form.purposeHint')" optional><Input v-model="purpose" name="channelPurpose" :limit="90" /></Field>
      <Field :label="t('chat.channels.form.who')" group>
        <RadioGroup
          v-model="who" name="who"
          :options="[{ value: 'open', label: t('chat.channels.form.everybody', { workspace }), description: t('chat.channels.form.everybodyText') }, { value: 'private', label: t('chat.channels.form.invited'), description: t('chat.channels.form.invitedText') }]"
        />
      </Field>
      <Field :label="t('chat.channels.form.people')" :hint="t('chat.channels.form.peopleHint')" optional><TokenField v-model="members" name="members" :options="people" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="createChannel" :loading="busy">{{ t('chat.channels.form.submit') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-5); }
</style>
