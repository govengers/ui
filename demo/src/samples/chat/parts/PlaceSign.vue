<script setup lang="ts">
// The sign of a conversation or a thread, the same wherever it is named: the face of the one person one writes
// with, a hash, a lock, a box for what is archived, a bubble for a thread. The words beside it name it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { personIn } from '../derive/places'
import { placeIcon } from '../marks'
import { state } from '../state'
import type { Place } from '../types'

const props = defineProps<{ place: Place; /** Whether the person is there right now, too; who hears it is told that, and which channel is private. */ presence?: boolean; size?: 'sm' | 'md' }>()
const person = computed(() => (props.place.thread === undefined ? personIn(state, props.place.conversation) : undefined))
const icon = computed(() => (props.place.thread === undefined ? placeIcon(state.conversations[props.place.conversation]!) : 'message-square'))
/** What the face and the lock say to the eye. */
const { t } = useI18n()
const heard = computed(() => (!props.presence ? undefined : person.value ? t(`ui.${person.value.presence}`) : icon.value === 'lock' ? t('chat.list.closed') : undefined))
</script>

<template>
  <Avatar v-if="person" :name="person.name" :status="presence ? person.presence : undefined" :size="size === 'md' ? 'sm' : 'xs'" aria-hidden="true" />
  <Icon v-else :name="icon" :size="size ?? 'sm'" />
  <span v-if="heard" class="ui-visually-hidden">{{ heard }}</span>
</template>
