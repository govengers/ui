<script setup lang="ts">
// What a talk leaves in its conversation: how long it was, who was there, and what was noted down.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { minutesOf } from '../derive/talks'
import { state } from '../state'
import type { Message } from '../types'
import { useWords } from '../words'
import MessageText from './MessageText.vue'

const props = defineProps<{ call: NonNullable<Message['call']> }>()
const { t, locale } = useI18n()
const words = useWords()
const minutes = computed(() => minutesOf(props.call.seconds))
/** "Seun and you" */
const who = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format([...props.call.people.filter((id) => id !== state.me).map(words.short), ...(props.call.people.includes(state.me) ? [t('chat.person.youBy')] : [])]))
</script>

<template>
  <div class="call">
    <p><Icon name="headphones" size="sm" /><span><strong>{{ t('chat.huddle.was', { n: minutes }, minutes) }}</strong>, {{ who }}</span></p>
    <MessageText v-if="call.notes" :text="call.notes" />
  </div>
</template>

<style scoped>
.call { max-width: var(--ui-measure); }
p { display: flex; gap: var(--ui-space-2); margin: 0; }
p :deep(.ui-icon) { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
strong { font-weight: var(--ui-weight-semibold); }
</style>
