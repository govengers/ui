<script setup lang="ts">
// An address nobody knows: the pieces with the nearest names, and the search.
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { pieces } from 'virtual:catalog'
import Button from '../../../../ui/Button/Button.vue'
import { nearest } from '../search/find'
import { openSearch } from '../search/open'

const route = useRoute()
const word = computed(() => decodeURIComponent(route.path.split('/').filter(Boolean).at(-1) ?? ''))
const close = computed(() => nearest(word.value, pieces, 3))
</script>

<template>
  <article class="missing" data-page="missing">
    <h1>There is no page at this address</h1>
    <template v-if="close.length > 0">
      <p>Did you mean one of these?</p>
      <ul>
        <li v-for="piece in close" :key="piece.to"><RouterLink :to="piece.to">{{ piece.name }}</RouterLink><span>{{ piece.line }}</span></li>
      </ul>
    </template>
    <p v-else>The page may have moved. The search finds every piece by the words people use for it.</p>
    <div class="actions"><Button variant="primary" @click="openSearch(word)">Search for "{{ word }}"</Button><Button to="/">Go to the start page</Button></div>
  </article>
</template>

<style scoped>
.missing { display: grid; gap: var(--ui-space-4); max-width: var(--ui-content-max); }
h1 { font-size: var(--ui-text-2xl); }
ul { display: grid; gap: var(--ui-space-3); margin: 0; padding: 0; list-style: none; }
li { display: grid; }
li span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
