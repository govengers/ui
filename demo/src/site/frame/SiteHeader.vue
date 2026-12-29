<script setup lang="ts">
// The bar over every page of the site. It stands on the navigation ground of the look, so a new look
// is seen here first. On a narrow screen the areas go into a sheet; search and the look stay in the bar.
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Icon from '../../../../ui/Icon/Icon.vue'
import Kbd from '../../../../ui/Kbd/Kbd.vue'
import Sheet from '../../../../ui/Sheet/Sheet.vue'
import { ariaKeys } from '../../../../ui/shortcuts'
import { warm, openSearch } from '../search/open'
import Appearance from './Appearance.vue'
import { look, titleOf } from '../appearance'
import { areas as all, foundations, type Area } from './areas'
import { phone } from '../screen'
import { useReach } from './reach'
import WordMark from './WordMark.vue'

const route = useRoute()
const reach = useReach()
const areas = all.filter((area) => reach(area.to))
type Place = Pick<Area, 'to' | 'label' | 'below'>
/** What the foot of the page has on a wide screen is in the menu on a phone. */
const places = [{ to: '/', label: 'Start page', below: /^\/$/ }, ...areas, ...(reach(foundations.to) ? [{ ...foundations, below: /^\/foundations(\/|$)/ }] : [])]
const here = (area: Place): boolean => current(area) !== undefined && (path.value !== foundations.to || area.to === foundations.to)
/** GitHub Pages ends the address of a folder with a slash. */
const path = computed(() => route.path.replace(/(.)\/$/, '$1'))
const current = (area: Place): 'page' | 'true' | undefined => (path.value === area.to ? 'page' : area.below.test(path.value) ? 'true' : undefined)
const menu = ref(false)
const appearance = ref(false)
// Turned on its side a phone may be wide enough for the bar with all its areas: nothing stays open that belongs to the narrow one.
watch(phone, () => { menu.value = appearance.value = false })
/** The keys that work now: whoever has turned single letters off is not told of them. */
const keys = computed(() => [ariaKeys('/'), ariaKeys('mod+k')].filter(Boolean).join(' '))
function dress(): void {
  menu.value = false
  appearance.value = true
}
</script>

<template>
  <header class="bar">
    <RouterLink to="/" class="brand" aria-label="govengers/ui, start page"><WordMark /></RouterLink>
    <nav class="areas" aria-label="Site">
      <RouterLink v-for="area in areas" :key="area.to" :to="area.to" class="area" :data-text="area.label" :aria-current="current(area)"><span>{{ area.label }}</span></RouterLink>
    </nav>
    <div class="tools">
      <button type="button" class="site-tool search" aria-label="Search" aria-haspopup="dialog" :aria-keyshortcuts="keys" @pointerenter="warm" @focus="warm" @click="openSearch()">
        <Icon name="search" size="sm" /><span class="word">Search</span><Kbd class="key" keys="/" hint />
      </button>
      <Appearance v-model="appearance" />
      <a class="site-tool source" href="https://github.com/govengers/ui">GitHub</a>
      <button type="button" class="site-tool menu" aria-haspopup="dialog" :aria-expanded="menu" aria-label="Menu" @click="menu = true"><Icon name="menu" /></button>
    </div>
    <Sheet v-model="menu" title="Menu">
      <nav class="list" aria-label="Site">
        <RouterLink v-for="area in places" :key="area.to" :to="area.to" :aria-current="here(area) ? current(area) : undefined" @click="menu = false"><span>{{ area.label }}</span><Icon v-if="here(area)" name="check" /></RouterLink>
        <button v-if="phone" type="button" class="out" aria-haspopup="dialog" @click="dress">Appearance<span class="now">{{ titleOf(look) }}</span></button>
        <a href="https://github.com/govengers/ui">Source on GitHub<Icon name="external-link" size="sm" /></a>
      </nav>
    </Sheet>
  </header>
</template>

<style scoped>
.bar {
  position: sticky;
  top: 0;
  z-index: var(--ui-z-sticky);
  display: flex;
  align-items: center;
  gap: var(--ui-space-6);
  min-height: var(--ui-topbar-h);
  padding-inline: var(--site-edge);
  border-block-end: var(--ui-border-width) solid var(--ui-nav-line);
  background: var(--ui-nav);
  color: var(--ui-on-nav);
}
.brand { display: flex; align-items: center; min-height: var(--ui-control-h); color: inherit; text-decoration: none; }
.areas { display: flex; gap: var(--ui-space-1); }
.area { display: grid; align-content: center; min-height: var(--ui-control-h-sm); padding-inline: var(--ui-space-3); border-radius: var(--ui-nav-radius); color: var(--ui-on-nav); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); text-decoration: none; white-space: nowrap; }
/* The room of its heavy form is there at rest, so nothing beside it moves. */
.area::after { content: attr(data-text) / ""; height: 0; overflow: hidden; visibility: hidden; font-weight: var(--ui-nav-weight); }
.area[aria-current] { background: var(--ui-nav-current); color: var(--ui-on-nav-current); }
.area[aria-current] > span { font-weight: var(--ui-nav-weight); }
.tools { display: flex; align-items: center; gap: var(--ui-space-2); margin-inline-start: auto; }
:is(.brand, .area):focus-visible { outline-color: var(--ui-nav-focus); }
.search { min-width: 13rem; border: var(--ui-border-width) solid var(--ui-nav-muted); color: var(--ui-nav-muted); }
.key { margin-inline-start: auto; }
.menu { display: none; }
@media (hover: hover) {
  .area:hover:not([aria-current]), .search:hover { background: var(--ui-nav-hover); color: var(--ui-on-nav-hover); }
}
.list { display: grid; }
/* The ground of a press reaches the edges of the sheet, the words stay where they are. */
.list > * { display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-touch-min); margin-inline: calc(-1 * var(--ui-space-2)); padding: 0 var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-ink); font-size: var(--ui-text-lg); text-align: start; text-decoration: none; }
.list > :active { background: var(--ui-selected); color: var(--ui-on-selected); }
.list > [aria-current] > span { font-weight: var(--ui-weight-semibold); }
/* Not places of the site: apart, and smaller. */
.list > .out, .list > a + a:last-child { margin-block-start: var(--ui-space-6); }
.list > .out, .list > a:last-child { color: var(--ui-ink-2); font-size: var(--ui-text-md); }
.now { color: var(--ui-muted); }
@media (hover: hover) { .list > :hover:not(:active) { background: var(--ui-surface-2); } }
.source { color: var(--ui-on-nav); text-decoration: none; }
@media (max-width: 64rem) { .search { min-width: 0; } .key, .source { display: none; } }
/* Below that the areas, the search and the look do not fit beside each other in every look. */
@media (max-width: 56rem) { .areas { display: none; } .menu { display: inline-flex; } }
@media (max-width: 48rem) {
  .bar { gap: var(--ui-space-2); }
  .search .word { display: none; }
  .tools { gap: 0; }
  .search { min-width: var(--ui-touch-min); border-color: transparent; color: var(--ui-on-nav); }
}
</style>

<style>
/* A button on the ground of the bar, here and in Appearance.vue: the pieces' Button is made for the page. */
.site-tool { display: inline-flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); padding-inline: var(--ui-space-2); border: 0; border-radius: var(--ui-nav-radius); background: none; color: var(--ui-on-nav); font-size: var(--ui-text-sm); white-space: nowrap; }
.site-tool:focus-visible { outline-color: var(--ui-nav-focus); }
@media (hover: hover) { .site-tool:hover { background: var(--ui-nav-hover); color: var(--ui-on-nav-hover); } }
@media (max-width: 48rem) { .site-tool { justify-content: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); } }
</style>
