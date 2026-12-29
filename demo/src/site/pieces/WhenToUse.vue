<script setup lang="ts">
// The decision: when this piece is right, and which one is better when it is not, each with its picture,
// so that the choice does not need five open pages.
import { computed } from 'vue'
import { neighbour } from './neighbours'
import PieceRow from './PieceRow.vue'
import type { Piece } from './types'
import './code.css'

const props = defineProps<{ piece: Omit<Piece, 'examples'> }>()
const others = computed(() => props.piece.instead.flatMap(({ reason, pieces: [first, ...also] }) => (first ? [{ ...neighbour(first, reason), also: also.map(path => neighbour(path)) }] : [])))
</script>

<template>
  <section aria-labelledby="when">
    <h2 id="when">Use it when</h2>
    <ul class="site-prose site-words reasons"><li v-for="line in piece.when" :key="line" v-html="line" /></ul>
  </section>
  <section v-if="others.length > 0" aria-labelledby="instead">
    <h2 id="instead">Take another when</h2>
    <PieceRow :items="others" />
  </section>
</template>

<style scoped>
h2 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-xl); scroll-margin-block-start: var(--ui-space-4); }
.reasons { margin: 0; }
</style>
