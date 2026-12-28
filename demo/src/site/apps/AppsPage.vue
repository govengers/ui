<script setup lang="ts">
// Every sample application in a row of its own: what it looks like right now, the job on its first
// screen, the first thing to press there, what it is made of. `/apps#erp` leads to one of them.
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { apps } from '../appearance'
import { useArrival } from '../pieces/arrival'
import { aboutOf } from './about'
import AppRow from './AppRow.vue'

const page = ref<HTMLElement>()
useArrival(page)
</script>

<template>
  <article ref="page" class="apps" data-page="apps">
    <header>
      <h1>{{ apps.length > 1 ? 'Applications to try' : 'An application to try' }}</h1>
      <p>Each one is made of the pieces of this collection and has a day's work waiting in it. The people and figures are invented, and what you do stays in your browser.</p>
      <nav v-if="apps.length > 1" aria-label="Applications">
        <RouterLink v-for="app in apps" :key="app.id" :to="{ hash: `#${app.id}` }">{{ aboutOf(app.id).kind }}</RouterLink>
      </nav>
    </header>
    <AppRow v-for="app in apps" :key="app.id" :app="app" />
  </article>
</template>

<style scoped>
.apps { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h1 { font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); text-wrap: pretty; }
nav { display: flex; flex-wrap: wrap; gap: 0 var(--ui-space-5); margin-block-start: var(--ui-space-3); }
nav a { display: inline-flex; align-items: center; min-height: 1.75rem; }
@media (pointer: coarse) { nav a { min-height: var(--ui-touch-min); } }
</style>
