<script setup lang="ts">
// The bar over every page of the site. It stands on the navigation ground of the look, so a new look
// is seen here first. On phones the areas go into a sheet; search and the look stay in the bar.
import { ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Icon from '../../../../ui/Icon/Icon.vue'
import Sheet from '../../../../ui/Sheet/Sheet.vue'
import { warm, openSearch } from '../search/open'
import { command } from '../screen'
import Appearance from './Appearance.vue'
import { areas as all, type Area } from './areas'
import { useReach } from './reach'
import WordMark from './WordMark.vue'

const route = useRoute()
const reach = useReach()
const areas = all.filter((area) => reach(area.to))
const current = (area: Area): 'page' | 'true' | undefined => (route.path === area.to ? 'page' : area.below.test(route.path) ? 'true' : undefined)
const menu = ref(false)
</script>

<template>
  <header class="bar">
    <RouterLink to="/" class="brand" aria-label="govengers/ui, start page"><WordMark /></RouterLink>
    <nav class="areas" aria-label="Site">
      <RouterLink v-for="area in areas" :key="area.to" :to="area.to" class="area" :aria-current="current(area)">{{ area.label }}</RouterLink>
    </nav>
    <div class="tools">
      <button type="button" class="site-tool search" aria-haspopup="dialog" :aria-keyshortcuts="`/ ${command === 'Ctrl' ? 'Control' : 'Meta'}+K`" @pointerenter="warm" @focus="warm" @click="openSearch()">
        <Icon name="search" size="sm" /><span class="word">Search</span><kbd class="key" aria-hidden="true">/</kbd>
      </button>
      <Appearance />
      <button type="button" class="site-tool menu" aria-haspopup="dialog" :aria-expanded="menu" aria-label="Menu" @click="menu = true"><Icon name="menu" /></button>
    </div>
    <Sheet v-model="menu" title="Menu">
      <nav class="list" aria-label="Site">
        <RouterLink v-for="area in areas" :key="area.to" :to="area.to" :aria-current="current(area)" @click="menu = false">{{ area.label }}</RouterLink>
        <a href="https://github.com/govengers/ui">Source on GitHub</a>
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
.area { display: flex; align-items: center; min-height: var(--ui-control-h-sm); padding-inline: var(--ui-space-3); border-radius: var(--ui-nav-radius); color: var(--ui-on-nav); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); text-decoration: none; white-space: nowrap; }
.area[aria-current] { background: var(--ui-nav-current); color: var(--ui-on-nav-current); }
.tools { display: flex; align-items: center; gap: var(--ui-space-2); margin-inline-start: auto; }
:is(.brand, .area):focus-visible { outline-color: var(--ui-nav-focus); }
.search { min-width: 13rem; border: var(--ui-border-width) solid var(--ui-nav-muted); color: var(--ui-nav-muted); }
.search .key { margin-inline-start: auto; }
.key { padding-inline: var(--ui-space-1); border: var(--ui-border-width) solid currentcolor; border-radius: var(--ui-radius-sm); font-size: var(--ui-text-xs); line-height: 1.2; }
.menu { display: none; }
@media (hover: hover) {
  .area:hover:not([aria-current]), .search:hover { background: var(--ui-nav-hover); color: var(--ui-on-nav-hover); }
}
.list { display: grid; }
.list a { display: flex; align-items: center; min-height: var(--ui-touch-min); color: var(--ui-ink); font-size: var(--ui-text-lg); text-decoration: none; }
.list a + a { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.list a[aria-current] { color: var(--ui-accent); }
@media (max-width: 64rem) { .search { min-width: 0; } .search .key { display: none; } }
@media (max-width: 48rem) {
  .bar { gap: var(--ui-space-2); }
  .areas, .search .word { display: none; }
  .tools { gap: 0; }
  .search { border-color: transparent; color: var(--ui-on-nav); }
  .menu { display: inline-flex; }
}
</style>

<style>
/* A button on the ground of the bar, here and in Appearance.vue: the pieces' Button is made for the page. */
.site-tool { display: inline-flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); padding-inline: var(--ui-space-2); border: 0; border-radius: var(--ui-nav-radius); background: none; color: var(--ui-on-nav); font-size: var(--ui-text-sm); white-space: nowrap; }
.site-tool:focus-visible { outline-color: var(--ui-nav-focus); }
@media (hover: hover) { .site-tool:hover { background: var(--ui-nav-hover); color: var(--ui-on-nav-hover); } }
@media (max-width: 48rem) { .site-tool { justify-content: center; min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); } }
</style>
