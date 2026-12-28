<script setup lang="ts">
// The messages somebody pinned: a press leads to the message, the X lets it go for everybody.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { useAct } from '../../act'
import { pinMessage } from '../../commands/channels'
import { placeOf } from '../../derive/places'
import { sentencesOf } from '../../derive/text'
import { addressOf } from '../../places'
import { state } from '../../state'
import type { Message } from '../../types'
import { useWords } from '../../words'

defineProps<{ messages: readonly Message[] }>()
const { t } = useI18n()
const { act } = useAct()
const words = useWords()
const wordsOf = ({ text, files }: Message): string => sentencesOf(text).join(' ') || files?.map((id) => state.files[id]?.name).filter(Boolean).join(', ') || ''
const letGo = ({ id }: Message): void => void act(t('chat.talk.unpinned'), () => pinMessage({ id, pinned: false }))
</script>

<template>
  <ul>
    <li v-for="message in messages" :key="message.id">
      <RouterLink :to="addressOf(placeOf(message), message.id)">
        <Icon name="pin" size="sm" />
        <span class="lines"><span class="text">{{ wordsOf(message) }}</span><span class="under">{{ t('chat.outcome.by', { name: words.who(message.from), time: words.after(message.at) }) }}</span></span>
      </RouterLink>
      <Button size="sm" variant="ghost" class="off" :label="t('chat.talk.unpin')" data-action="pinMessage" @click="letGo(message)"><template #icon><Icon name="x" size="sm" /></template></Button>
    </li>
  </ul>
</template>

<style scoped src="./rows.css"></style>
<style scoped>
a { padding-inline-end: calc(var(--ui-control-h-sm) + var(--ui-space-1)); }
.off { position: absolute; inset: var(--ui-space-1) var(--ui-space-1) auto auto; color: var(--ui-muted); }
@media (hover: hover) and (pointer: fine) {
  .off { opacity: 0; }
  li:is(:hover, :focus-within) > .off { opacity: 1; }
}
</style>
