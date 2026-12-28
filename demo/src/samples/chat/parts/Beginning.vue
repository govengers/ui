<script setup lang="ts">
// A channel in which nobody has written: what it is for, who made it and when, and the three things that
// come first in a new one.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { memberCount } from '../derive/places'
import type { Channel } from '../types'
import { useWords } from '../words'
import AddPeople from './AddPeople.vue'

defineProps<{ channel: Channel; /** Nobody can write here now, or not you. */ closed: boolean }>()
const emit = defineEmits<{ attach: []; write: [] }>()
const { t } = useI18n()
const words = useWords()
const adding = ref(false)
</script>

<template>
  <section class="beginning">
    <h2 class="ui-display">#{{ channel.name }}</h2>
    <p v-if="channel.purpose" class="purpose">{{ channel.purpose }}</p>
    <p>{{ t('chat.about.since', { name: words.who(channel.createdBy), date: words.date(channel.createdAt) }) }} {{ t('chat.about.count', memberCount(channel)) }}</p>
    <div v-if="!closed" class="steps">
      <Button @click="adding = true"><template #icon><Icon name="users" /></template>{{ t('chat.about.addPeople') }}</Button>
      <Button @click="emit('attach')"><template #icon><Icon name="paperclip" /></template>{{ t('chat.about.attach') }}</Button>
      <Button @click="emit('write')"><template #icon><Icon name="pencil" /></template>{{ t('chat.about.first') }}</Button>
    </div>
    <AddPeople v-model="adding" :channel="channel" />
  </section>
</template>

<style scoped>
.beginning { padding-block: var(--ui-space-4); text-align: start; }
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
p { max-width: var(--ui-measure); margin: 0; color: var(--ui-muted); }
.purpose { margin-block-end: var(--ui-space-1); color: var(--ui-ink); }
.steps { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-5); }
</style>
