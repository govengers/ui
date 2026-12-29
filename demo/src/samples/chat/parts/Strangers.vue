<script setup lang="ts">
// You named somebody who is not in the channel: they will not read it. Asked under the message, not in a
// window before it goes out.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { useAct } from '../act'
import { addMembers } from '../commands/channels'
import { firstName, mentioned } from '../derive/text'
import { isChannel, personOf } from '../derive/places'
import { state } from '../state'
import type { Id, Message } from '../types'
import { left } from './strangers'

const props = defineProps<{ message: Message }>()
const { t, locale } = useI18n()
const { act } = useAct()

const strangers = computed(() => {
  const channel = state.conversations[props.message.in]
  if (!isChannel(channel) || left.has(props.message.id)) return []
  return mentioned(props.message.text, Object.values(state.people)).filter((id) => !channel.members.includes(id))
})
const list = (words: readonly string[]): string => new Intl.ListFormat(locale.value).format(words)
const names = computed(() => list(strangers.value.map((id: Id) => personOf(state, id).name)))
const short = computed(() => list(strangers.value.map((id: Id) => firstName(personOf(state, id)))))
const add = (): void => {
  const members = [...strangers.value]
  void act(t('chat.people.added', { names: names.value, name: `#${props.message.in}` }), () => addMembers({ id: props.message.in, members }))
}
</script>

<template>
  <p v-if="strangers.length > 0" class="ask" role="status">
    <span>{{ t('chat.people.notHere', { names }, strangers.length) }}</span>
    <Button size="sm" data-action="addMembers" @click="add">{{ t('chat.people.addNamed', { names: short }) }}</Button>
    <Button size="sm" variant="ghost" @click="left.add(message.id)">{{ t('chat.people.notNow') }}</Button>
  </p>
</template>

<style scoped>
.ask { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); margin: var(--ui-space-1) 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
