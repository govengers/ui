<script setup lang="ts">
// Every piece by what it is for, as plain columns of names, and the search for whoever has another word.
// The modules stay in the gallery: they come along with the pieces that need them.
import { RouterLink } from 'vue-router'
import { pieces } from 'virtual:catalog'
import { useReach } from '../frame/reach'
import { anchorOf, groupTitle } from '../pieces/groups'
import { phone } from '../screen'
import { openSearch } from '../search/open'

const reach = useReach()

const groups = [...new Set(pieces.map((piece) => piece.group))].filter((group) => group !== 'Modules').map((group) => ({
  title: groupTitle(group),
  to: group === 'Patterns' ? '/patterns' : `/components#${anchorOf(group)}`,
  pieces: pieces.filter((piece) => piece.group === group && reach(piece.to)),
})).filter((group) => group.pieces.length > 0)
const examples = ['side panel', 'kanban', 'kpi', 'date range']
</script>

<template>
  <section class="find" aria-labelledby="find">
    <header>
      <h2 id="find">Find it by what you need</h2>
      <p>The search knows other names too. Try <template v-for="(word, index) in examples" :key="word"><button type="button" @click="openSearch(word)">{{ word }}</button>{{ index < examples.length - 2 ? ', ' : index === examples.length - 2 ? ' or ' : '.' }}</template></p>
    </header>
    <!-- On a phone a hundred names are five screens: there each group opens by itself. -->
    <div v-if="phone" class="folds">
      <details v-for="group in groups" :key="group.title" name="need">
        <summary>{{ group.title }}<span>{{ group.pieces.length }}</span></summary>
        <ul>
          <li v-for="piece in group.pieces" :key="piece.to"><RouterLink :to="piece.to">{{ piece.name }}</RouterLink></li>
        </ul>
      </details>
    </div>
    <div v-else class="columns">
      <section v-for="group in groups" :key="group.title">
        <h3><RouterLink :to="group.to">{{ group.title }}</RouterLink></h3>
        <ul>
          <li v-for="piece in group.pieces" :key="piece.to"><RouterLink :to="piece.to" :title="piece.line">{{ piece.name }}</RouterLink></li>
        </ul>
      </section>
    </div>
  </section>
</template>

<style scoped>
header { margin-block-end: var(--ui-space-6); }
h2 { font-size: var(--ui-text-2xl); }
header p { margin-block-start: var(--ui-space-2); color: var(--ui-muted); }
button { padding: 0; border: 0; background: none; color: var(--ui-accent); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
.columns { columns: 13rem; column-gap: var(--ui-space-8); }
.columns section { break-inside: avoid; padding-block-end: var(--ui-space-6); }
h3 { margin-block-end: var(--ui-space-1); font-size: var(--ui-text-md); font-family: var(--ui-font-sans); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
.folds { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
details { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
summary { display: flex; align-items: center; justify-content: space-between; min-height: 3rem; font-weight: var(--ui-weight-medium); cursor: pointer; }
summary span { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
details ul { columns: 2; padding-block-end: var(--ui-space-4); }
ul { margin: 0; padding: 0; list-style: none; }
h3 a { color: inherit; text-decoration: none; }
li a { display: inline-flex; align-items: center; min-height: 1.75rem; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-decoration: none; }
@media (hover: hover) { :is(h3, li) a:hover { color: var(--ui-accent); text-decoration: underline; } }
@media (pointer: coarse) { li a { min-height: var(--ui-touch-min); } }
</style>
