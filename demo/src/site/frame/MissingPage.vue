<script setup lang="ts">
// An address nobody knows: the pieces it may have meant, else the areas of the site, and the search.
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { pieces } from 'virtual:catalog'
import Button from '../../../../ui/Button/Button.vue'
import { find, nearest } from '../search/find'
import { openSearch } from '../search/open'
import { areas } from './areas'
import { useReach } from './reach'

const route = useRoute()
const reach = useReach()
/** The router has decoded them already, and leaves alone what cannot be: "/100%". */
const parts = computed(() => [route.params['rest'] ?? []].flat().filter(Boolean))
const word = computed(() => (parts.value.at(-1) ?? '').replace(/\.(html|md)$/, ''))
const close = computed(() => nearest(word.value, pieces, 3).map(({ to, name, line }) => ({ to, label: name, line })))
const places = areas.filter(({ to }) => reach(to))
/** The search begins with the word only where it finds something for it. */
const wish = computed(() => (find(pieces, ({ name, intent, line }) => ({ name, words: intent, line }), word.value, 1).length > 0 ? word.value : ''))
</script>

<template>
  <article class="missing" data-page="missing">
    <header>
      <h1>There is no page at this address</h1>
      <p v-if="parts.length > 0"><code>/{{ parts.join('/') }}</code></p>
    </header>
    <section>
      <h2>{{ close.length > 0 ? 'Did you mean' : 'What is here' }}</h2>
      <ul>
        <li v-for="link in close.length > 0 ? close : places" :key="link.to"><RouterLink :to="link.to"><strong>{{ link.label }}</strong><span>{{ link.line }}</span></RouterLink></li>
      </ul>
    </section>
    <div class="actions"><Button @click="openSearch(wish)">Search the site</Button><Button variant="ghost" to="/">Go to the start page</Button></div>
  </article>
</template>

<style scoped>
.missing { display: grid; gap: var(--ui-space-8); max-width: var(--ui-content-max); }
h1 { font-size: var(--ui-text-2xl); }
h2 { font-size: var(--ui-text-lg); }
header p { margin-block-start: var(--ui-space-2); color: var(--ui-muted); overflow-wrap: anywhere; }
code { font-size: var(--ui-text-sm); }
ul { display: grid; margin: var(--ui-space-2) 0 0; padding: 0; border-block-start: var(--ui-border-width) solid var(--ui-divider); list-style: none; }
li { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
/* The whole row leads there, its line too. */
li a { display: grid; align-content: center; gap: var(--ui-space-1); min-height: var(--ui-touch-min); padding-block: var(--ui-space-3); color: var(--ui-ink-2); text-decoration: none; }
li strong { width: fit-content; color: var(--ui-link); font-weight: var(--ui-weight-semibold); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
li span { font-size: var(--ui-text-sm); }
@media (hover: hover) { li a:hover { color: var(--ui-ink); } li a:hover strong { text-decoration-thickness: 2px; } }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
</style>
