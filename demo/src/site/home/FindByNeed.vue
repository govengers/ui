<script setup lang="ts">
// The pieces by what they are for, as plain columns of names, and the search for whoever has another word.
// The modules stay in the gallery: they come along with the pieces that need them.
import { RouterLink } from 'vue-router'
import { pieces } from 'virtual:catalog'
import Icon from '../../../../ui/Icon/Icon.vue'
import { useReach } from '../frame/reach'
import { anchorOf, groupTitle } from '../pieces/groups'
import { phone } from '../screen'
import { openSearch, warm } from '../search/open'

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
      <h2 id="find" tabindex="-1">Pieces and guides, by what they are for</h2>
      <button type="button" class="field" aria-haspopup="dialog" @pointerenter="warm" @focus="warm" @click="openSearch()"><Icon name="search" size="sm" />What do you need?</button>
      <p>Your own words will do: <template v-for="(word, index) in examples" :key="word"><button type="button" class="word" @click="openSearch(word)">{{ word }}</button>{{ index < examples.length - 2 ? ', ' : index === examples.length - 2 ? ' or ' : '.' }}</template></p>
    </header>
    <!-- On a phone a hundred names are five screens: there each group opens by itself. -->
    <div v-if="phone" class="folds">
      <details v-for="group in groups" :key="group.title" name="need">
        <summary>{{ group.title }}<span class="count">{{ group.pieces.length }}</span><Icon class="turn" name="chevron-down" size="sm" /></summary>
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
header { display: grid; grid-template-columns: minmax(0, 26rem) minmax(0, 1fr); align-items: center; gap: var(--ui-space-3) var(--ui-space-4); margin-block-end: var(--ui-space-8); }
h2 { grid-column: 1 / -1; font-size: var(--ui-text-2xl); }
header p { color: var(--ui-muted); }
/* Looks like the field it opens: the search has its own window. */
.field { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h); padding-inline: var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-field-ground); color: var(--ui-muted); font-size: var(--ui-text-md); text-align: start; cursor: text; }
.word { padding: 0; border: 0; background: none; color: var(--ui-link); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
.columns { columns: 13rem; column-gap: var(--ui-space-8); }
.columns section { break-inside: avoid; padding-block-end: var(--ui-space-6); }
h3 { margin-block-end: var(--ui-space-1); font-size: var(--ui-text-md); font-family: var(--ui-font-sans); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
.folds { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
details { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
summary { display: flex; align-items: center; gap: var(--ui-space-3); min-height: 3rem; font-weight: var(--ui-weight-medium); cursor: pointer; }
.count { margin-inline-start: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.turn { color: var(--ui-muted); }
details[open] .turn { rotate: 180deg; }
details ul { columns: 2; padding-block-end: var(--ui-space-4); }
ul { margin: 0; padding: 0; list-style: none; }
h3 a { color: inherit; text-decoration: none; }
li a { display: inline-flex; align-items: center; min-height: 1.75rem; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-decoration: none; }
@media (hover: hover) { :is(h3, li) a:hover { color: var(--ui-link); text-decoration: underline; } .field:hover { border-color: var(--ui-ink-2); } }
/* A word is as large as a finger, and the sentence around it stays one. */
@media (pointer: coarse) { :is(li a, .word) { min-height: var(--ui-touch-min); } .word { padding-inline: 0.625rem; margin-inline: -0.625rem; } }
@media (max-width: 48rem) { header { grid-template-columns: minmax(0, 1fr); margin-block-end: var(--ui-space-5); } }
</style>
