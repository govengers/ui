<script setup lang="ts">
// A channel in which nobody has written: who made it and when, what it is for, and the three things that
// come first in a new one. Its name stands above it already.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { state } from '../state'
import type { Channel } from '../types'
import { useWords } from '../words'
import AddPeople from './AddPeople.vue'

const props = defineProps<{ channel: Channel; /** Nobody can write here now, or not you. */ closed: boolean }>()
const emit = defineEmits<{ attach: []; write: [] }>()
const { t } = useI18n()
const words = useWords()
const own = computed(() => props.channel.createdBy === state.me)
const adding = ref(false)
</script>

<template>
  <section class="beginning">
    <h2>{{ t(own ? 'chat.about.begunByYou' : 'chat.about.begun', { name: words.who(channel.createdBy), date: words.date(channel.createdAt) }) }}</h2>
    <p v-if="channel.purpose">{{ channel.purpose }}</p>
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
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); }
p { max-width: var(--ui-measure); margin: 0; color: var(--ui-muted); }
.steps { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-5); }
</style>
