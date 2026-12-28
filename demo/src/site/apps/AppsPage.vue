<script setup lang="ts">
// Every sample application in a row of its own: what it looks like right now, the job on its first
// screen, the first thing to press there, what it is made of.
import { apps } from '../appearance'
import AppRow from './AppRow.vue'
</script>

<template>
  <article class="apps" data-page="apps">
    <header>
      <h1>{{ apps.length > 1 ? 'Applications to try' : 'An application to try' }}</h1>
      <p>Built with the pieces of this collection and no other component library. Everything in them works, on data that adds up and stays in your browser.</p>
    </header>
    <AppRow v-for="app in apps" :key="app.id" :app="app" />
  </article>
</template>

<style scoped>
.apps { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h1 { font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
</style>
