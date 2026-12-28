<script setup lang="ts">
// How a channel is set up: what it is for, when it tells you something, who made it, and the way out of it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../../ui/DescriptionList/DescriptionList.vue'
import Dialog from '../../../../../../ui/Dialog/Dialog.vue'
import { useAct } from '../../act'
import { archiveChannel, followChannel, leaveChannel, updateChannel } from '../../commands/channels'
import { rulesOf, setChannelLevel } from '../../commands/settings'
import { isMine } from '../../derive/places'
import { state, type Inverse } from '../../state'
import type { Channel, Level } from '../../types'
import { useWords } from '../../words'

const props = defineProps<{ channel: Channel }>()
const emit = defineEmits<{ /** You are not in it any more. */ left: [] }>()
const { t } = useI18n()
const { act } = useAct()
const words = useWords()

const mine = computed(() => isMine(state, props.channel.id))
const open = computed(() => props.channel.archivedAt === undefined)
const general = 'general'
const level = computed(() => rulesOf().levels[props.channel.id] ?? general)
const levels = computed(() => [general, 'all', 'addressed', 'none'].map((value) => ({ value, label: t(`chat.about.level.${value}`) })))
const followed = computed(() => (state.seats[props.channel.id]?.followed ? 'yes' : 'no'))
const follows = computed(() => ['yes', 'no'].map((value) => ({ value, label: t(`chat.about.follow.${value}`) })))

const facts = computed<Description[]>(() => [
  { key: 'purpose', label: t('chat.about.purpose'), value: props.channel.purpose, empty: t('chat.about.noPurpose'), ...(mine.value && open.value ? { edit: { multiline: true, limit: 120 } } : {}) },
  ...(mine.value && open.value ? [
    { key: 'level', label: t('chat.about.tells'), value: t(`chat.about.level.${level.value}`), edit: { options: levels.value, value: level.value, required: true } },
    { key: 'followed', label: t('chat.about.inCatchUp'), value: t(`chat.about.follow.${followed.value}`), edit: { options: follows.value, value: followed.value, required: true } },
  ] : []),
  { key: 'made', label: t('chat.about.made'), value: t('chat.about.madeBy', { name: words.who(props.channel.createdBy), date: words.date(props.channel.createdAt) }) },
  ...(props.channel.archivedAt === undefined ? [] : [{ key: 'archived', label: t('chat.about.archived'), value: words.date(props.channel.archivedAt) }]),
])
async function save(key: string, value: string): Promise<void> {
  const id = props.channel.id
  const commands: Record<string, [string, () => Inverse]> = {
    purpose: [t('chat.about.purposeChanged'), () => updateChannel({ id, purpose: value })],
    level: [t('chat.about.levelChanged', { level: t(`chat.about.level.${value}`) }), () => setChannelLevel({ id, level: value === general ? null : (value as Level) })],
    followed: [t(value === 'yes' ? 'chat.about.nowFollowed' : 'chat.about.notFollowed', { name: `#${props.channel.name}` }), () => followChannel({ id, follow: value === 'yes' })],
  }
  await act(...commands[key]!)
}

/** Coming back to a private channel takes an invitation: that is asked before. */
const asking = ref(false)
async function leave(): Promise<void> {
  asking.value = false
  if (await act(t('chat.about.left', { name: `#${props.channel.name}` }), () => leaveChannel({ id: props.channel.id }))) emit('left')
}
const archive = (): void => void act(t(open.value ? 'chat.about.nowArchived' : 'chat.about.nowOpen', { name: `#${props.channel.name}` }), () => archiveChannel({ id: props.channel.id, archived: open.value }))
</script>

<template>
  <DescriptionList :items="facts" :columns="1" :save="save" stacked />
  <div class="ways">
    <Button v-if="mine && open" size="sm" data-action="leaveChannel" @click="channel.private ? (asking = true) : leave()">{{ t('chat.about.leave') }}</Button>
    <Button v-if="channel.createdBy === state.me" size="sm" data-action="archiveChannel" @click="archive">{{ t(open ? 'chat.about.archive' : 'chat.about.reopen') }}</Button>
  </div>
  <Dialog v-model="asking" size="sm" :title="t('chat.about.leaveTitle', { name: channel.name })">
    <p>{{ t('chat.about.leaveText') }}</p>
    <template #actions><Button @click="asking = false">{{ t('chat.about.stay') }}</Button><Button variant="danger" data-action="leaveChannel" @click="leave">{{ t('chat.about.leave') }}</Button></template>
  </Dialog>
</template>

<style scoped>
.ways { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-4); }
p { margin: 0; }
</style>
