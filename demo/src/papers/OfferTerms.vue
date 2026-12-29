<script setup lang="ts">
// The terms of the offer, on its pages and in its running text: the words are the same in both.
import type { Term } from './offer'

withDefaults(defineProps<{ terms: readonly Term[]; heading?: 'h2' | 'h3' }>(), { heading: 'h2' })
</script>

<template>
  <template v-for="term in terms" :key="term.title">
    <component :is="heading">{{ term.title }}</component>
    <p><template v-for="(part, index) in term.parts" :key="index"><template v-if="typeof part === 'string'">{{ part }}</template><span v-else :data-mark="part.mark">{{ part.text }}</span></template></p>
  </template>
</template>
