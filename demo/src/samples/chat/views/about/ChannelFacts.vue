<script setup lang="ts">
// How a channel is set up: what it is for, when it tells you something, who made it, and the way out of it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../../ui/DescriptionList/DescriptionList.vue'
import { useAct } from '../../act'
import { updateChannel } from '../../commands/channels'
import { rulesOf, setChannelLevel } from '../../commands/settings'
import { isMine } from '../../derive/places'
import { useRoomActs } from '../../parts/roomActs'
import { state } from '../../state'
import type { Channel, Level } from '../../types'
import { useWords } from '../../words'

const props = defineProps<{ channel: Channel }>()
const { t } = useI18n()
const { act } = useAct()
const words = useWords()
const { leave, follow, archive } = useRoomActs()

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
  if (key === 'purpose') await act(t('chat.about.purposeChanged'), () => updateChannel({ id, purpose: value }))
  else if (key === 'level') await act(t('chat.about.levelChanged', { level: t(`chat.about.level.${value}`) }), () => setChannelLevel({ id, level: value === general ? null : (value as Level) }))
  else follow(id, value === 'yes')
}
</script>

<template>
  <DescriptionList :items="facts" :record="channel.id" :columns="1" :save="save" stacked />
  <div class="ways">
    <Button v-if="mine && open" size="sm" data-action="leaveChannel" @click="leave(channel)">{{ t('chat.channels.leaveAction') }}</Button>
    <Button v-if="channel.createdBy === state.me" size="sm" data-action="archiveChannel" @click="archive(channel.id, open)">{{ t(open ? 'chat.channels.archive' : 'chat.channels.reopen') }}</Button>
  </div>
</template>

<style scoped>
.ways { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-4); }
</style>
