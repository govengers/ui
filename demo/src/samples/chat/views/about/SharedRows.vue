<script setup lang="ts">
// What one has going on with somebody outside this conversation: what they wait for first, then the threads both
// are in. A press leads to the message that asks, or to the thread.
import { RouterLink } from 'vue-router'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { Shared } from '../../derive/about'
import { addressOf } from '../../places'
import { useWords } from '../../words'

defineProps<{ rows: readonly Shared[] }>()
const words = useWords()
</script>

<template>
  <ul>
    <li v-for="{ place, asks, last } in rows" :key="place.thread ?? place.conversation">
      <RouterLink :to="addressOf(place, asks?.message.id)" :data-asks="asks !== undefined || undefined">
        <Icon :name="asks ? 'clock' : 'message-square'" size="sm" />
        <span class="lines"><span class="text">{{ words.titleOf(place) }}</span><span class="under">{{ asks ? words.why(asks.reason) : [words.where(place.conversation), words.after(last.at)].join(', ') }}</span></span>
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped src="./rows.css"></style>
<style scoped>
[data-asks] .text { font-weight: var(--ui-weight-semibold); }
</style>
