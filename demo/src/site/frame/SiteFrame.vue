<script setup lang="ts">
// Around every page of the site: the way past the bar, the bar, the page, the foot, the search.
import { RouterLink, RouterView } from 'vue-router'
import SiteHeader from './SiteHeader.vue'
import SearchHost from '../search/SearchHost.vue'
import { useReach } from './reach'

const reach = useReach()
</script>

<template>
  <a class="skip" href="#content">Skip to the content</a>
  <SiteHeader />
  <main id="content" class="page" tabindex="-1"><RouterView /></main>
  <footer class="foot">
    <p>Apache-2.0. The files you copy are yours.</p>
    <nav aria-label="More">
      <RouterLink v-if="reach('/foundations')" to="/foundations">Foundations</RouterLink>
      <a href="https://github.com/govengers/ui">Source on GitHub</a>
      <a href="https://github.com/govengers/ui/issues">Report a fault</a>
    </nav>
  </footer>
  <SearchHost />
</template>

<style scoped>
.skip { position: fixed; inset-block-start: var(--ui-space-2); inset-inline-start: var(--ui-space-2); z-index: var(--ui-z-toast); padding: var(--ui-space-2) var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-chrome); color: var(--ui-on-chrome); }
.skip:not(:focus) { translate: 0 -200%; }
/* What is wider than the screen shows as a fault, it is not cut. */
.page { min-height: calc(100dvh - var(--ui-topbar-h) - 5rem); padding: var(--ui-space-8) var(--site-edge) var(--ui-space-16); }
.page:focus { outline: none; }
.foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-6); padding: var(--ui-space-5) var(--site-edge); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.foot nav { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-5); }
.foot a { color: inherit; }
@media (hover: hover) { .foot a:hover { color: var(--ui-ink); } }
@media (max-width: 48rem) { .page { padding-block-start: var(--ui-space-5); } .foot a { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); } }
</style>

<style>
/* Bar, page and foot share their edges; on a wide screen the site stays 90rem wide. */
:root { --site-edge: max(var(--ui-page-p), env(safe-area-inset-left), env(safe-area-inset-right), calc((100% - 90rem) / 2)); --ui-sticky-top: var(--ui-topbar-h); }
</style>
