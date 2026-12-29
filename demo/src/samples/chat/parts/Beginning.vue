<script setup lang="ts">
// A channel in which nobody has written: who made it and when, and the two things that come first in a new one.
// Its name and what it is for stand above it already, files are added in the field below.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import { state } from '../state'
import type { Channel } from '../types'
import { useWords } from '../words'
import AddPeople from './AddPeople.vue'

const props = defineProps<{ channel: Channel; /** Nobody can write here now, or not you. */ closed: boolean; /** Who is in it stands beside it, with the way to add somebody. */ known?: boolean | undefined }>()
const emit = defineEmits<{ write: [] }>()
const { t } = useI18n()
const words = useWords()
const own = computed(() => props.channel.createdBy === state.me)
const adding = ref(false)
</script>

<template>
  <section class="beginning">
    <h2>{{ t(own ? 'chat.about.begunByYou' : 'chat.about.begun', { name: words.who(channel.createdBy), date: words.date(channel.createdAt) }) }}</h2>
    <div v-if="!closed" class="steps">
      <Button variant="primary" @click="emit('write')">{{ t('chat.about.first') }}</Button>
      <Button v-if="!known" @click="adding = true">{{ t('chat.about.addPeople') }}</Button>
    </div>
    <AddPeople v-model="adding" :channel="channel" />
  </section>
</template>

<style scoped>
.beginning { padding-block: var(--ui-space-4); text-align: start; }
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); }
.steps { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-4); }
</style>
