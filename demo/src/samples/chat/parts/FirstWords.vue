<script setup lang="ts">
// Nobody has written here yet: who it is, what time it is for them, and what a first message should say.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import { useNow } from '../../../../../ui/now'
import { clockFor } from '../derive/talks'
import { momentOf } from '../time'
import type { Person } from '../types'
import { useWords } from '../words'

const props = defineProps<{ person: Person }>()
const { t } = useI18n()
const words = useWords()
const minute = useNow('minute')
const now = computed(() => [t(`ui.${props.person.presence}`), props.person.status, props.person.hoursAhead !== 0 && t('chat.person.theirTime', { time: words.clock(clockFor(props.person, momentOf(minute.value))) })].filter(Boolean).join('. '))
</script>

<template>
  <section class="first">
    <Avatar :name="person.name" :status="person.presence" size="lg" aria-hidden="true" />
    <h2 class="ui-display">{{ person.name }}</h2>
    <p>{{ person.role }}</p>
    <p class="quiet">{{ now }}</p>
    <p class="how">{{ t('chat.person.first') }}</p>
  </section>
</template>

<style scoped>
.first { padding-block: var(--ui-space-4); text-align: start; }
h2 { margin: var(--ui-space-3) 0 var(--ui-space-1); font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
p { max-width: var(--ui-measure); margin: 0; }
.quiet { color: var(--ui-muted); }
.how { margin-block-start: var(--ui-space-5); }
</style>
