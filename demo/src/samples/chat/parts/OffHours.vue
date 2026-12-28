<script setup lang="ts">
// Over the field: the other one does not work yet, or not any more. It can go out when they begin; sending at
// once stays what the big Button does.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useNow } from '../../../../../ui/now'
import { clockFor, startOf } from '../derive/talks'
import { momentOf } from '../time'
import type { Moment, Person } from '../types'
import { useWords } from '../words'

const props = defineProps<{ person: Person; /** There is something to send. */ ready: boolean }>()
const emit = defineEmits<{ send: [at: Moment] }>()
const { t } = useI18n()
const words = useWords()
const minute = useNow('minute')
const now = computed(() => momentOf(minute.value))
const start = computed(() => startOf(props.person, now.value))
</script>

<template>
  <p v-if="start" class="off">
    <Icon name="clock" size="sm" />
    <span>{{ t(person.hoursAhead === 0 ? 'chat.person.starts' : 'chat.person.startsThere', { name: words.short(person.id), now: words.clock(clockFor(person, now)), time: words.by(start.theirs) }) }}</span>
    <Button v-if="ready" size="sm" data-action="scheduleMessage" @click="emit('send', start.at)">{{ t('chat.person.sendThen') }}</Button>
  </p>
</template>

<style scoped>
.off { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); min-height: var(--ui-control-h-sm); margin: 0 0 var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.off :deep(.ui-icon) { flex: none; color: var(--ui-muted); }
</style>
