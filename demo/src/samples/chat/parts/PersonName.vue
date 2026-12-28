<script setup lang="ts">
// A colleague's name, and who that is by hover, focus or a press: what they do, whether they are there,
// what time it is for them, and the way to write to them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import HoverCard from '../../../../../ui/HoverCard/HoverCard.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useNow } from '../../../../../ui/now'
import { openDirect } from '../commands/channels'
import { personOf } from '../derive/places'
import { addressOf } from '../places'
import { state } from '../state'
import { later, momentOf } from '../time'
import type { Id } from '../types'
import { useWords } from '../words'

const props = defineProps<{ id: Id }>()
const { t } = useI18n()
const router = useRouter()
const words = useWords()
const minute = useNow('minute')

const person = computed(() => personOf(state, props.id))
const now = computed(() => [person.value.status ?? t(`ui.${person.value.presence}`), person.value.hoursAhead === 0 ? '' : t('chat.person.theirTime', { time: words.clock(later(momentOf(minute.value), person.value.hoursAhead * 60)) })].filter(Boolean).join('. '))
const write = (): void => void router.push(addressOf({ conversation: openDirect({ people: [props.id] }).id }))
</script>

<template>
  <template v-if="id === state.me || person.app">{{ person.name }}</template>
  <HoverCard v-else :label="person.name" placement="top">
    <button type="button" class="name">{{ person.name }}</button>
    <template #card="{ close }">
      <div class="who">
        <Avatar :name="person.name" :status="person.presence" size="lg" aria-hidden="true" />
        <div>
          <strong>{{ person.name }}</strong>
          <p>{{ person.role }}</p>
          <p>{{ now }}</p>
        </div>
      </div>
      <Button size="sm" data-action="openDirect" @click="close(); write()"><template #icon><Icon name="message-square" size="sm" /></template>{{ t('chat.person.write') }}</Button>
    </template>
  </HoverCard>
</template>

<style scoped>
.name { padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
@media (hover: hover) { .name:hover { text-decoration: underline; text-underline-offset: 0.2em; } }
.who { display: flex; gap: var(--ui-space-3); margin-block-end: var(--ui-space-4); font-weight: var(--ui-weight-normal); }
.who strong { font-size: var(--ui-text-md); }
.who p { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
@media (pointer: coarse) { button.name { position: relative; } button.name::after { content: ""; position: absolute; inset: calc(var(--ui-space-4) * -1) calc(var(--ui-space-2) * -1) calc(var(--ui-space-3) * -1); } }
</style>
