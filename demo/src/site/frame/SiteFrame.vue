<script setup lang="ts">
// Around every page of the site: the way past the bar, the bar, the page, the foot, the search, the
// list of the keys with the switch that turns single letters and signs off.
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import Kbd from '../../../../ui/Kbd/Kbd.vue'
import { ariaKeys, useShortcuts } from '../../../../ui/shortcuts'
import { toasts } from '../../../../ui/Toast/toast'
import { repository } from '../files/prompts'
import SearchHost from '../search/SearchHost.vue'
import { foundations } from './areas'
import { useReach } from './reach'
import SiteHeader from './SiteHeader.vue'

const { t } = useI18n()
const reach = useReach()
const route = useRoute()
/** There is no server that could keep what people say: an issue that already knows the page it is about. */
const feedback = computed(() => `${repository}/issues/new?${new URLSearchParams({ title: `${route.path.split('/').at(-1) || 'Start page'}: `, body: `\n\nPage: ${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${route.fullPath}` })}`)
const ShortcutSheet = defineAsyncComponent(() => import('../../../../ui/ShortcutSheet/ShortcutSheet.vue'))
/** What an example says after an action, "Archived, Undo": the host comes with the first of it, and an example that brings its own speaks itself. */
const Toast = defineAsyncComponent(() => import('../../../../ui/Toast/Toast.vue'))
const said = ref(false)
const quiet = watch(() => toasts.length, (length) => { if (length > 0) { said.value = true; quiet() } })
/** Nothing until somebody asks: the sheet is loaded then, and answers to its keys itself from there on. */
const keys = ref<boolean>()
const show = (): void => { keys.value = true }
useShortcuts(() => t('ui.shortcutsEverywhere'), () => (keys.value === undefined ? [{ keys: ['?', 'mod+/'], label: t('ui.shortcutsShow'), run: show }] : []))
// As the sheet has it once it is there: with Ctrl or Cmd also out of a field.
useShortcuts(() => t('ui.shortcutsEverywhere'), () => (keys.value === undefined ? [{ keys: 'mod+/', label: t('ui.shortcutsShow'), run: show, inFields: true }] : []), { listed: false })
</script>

<template>
  <a class="skip" href="#content">Skip to the content</a>
  <SiteHeader />
  <main id="content" class="page" tabindex="-1"><RouterView /></main>
  <footer class="foot">
    <p>Apache-2.0. The files you copy are yours.</p>
    <nav aria-label="More">
      <RouterLink v-if="reach(foundations.to)" :to="foundations.to">{{ foundations.label }}</RouterLink>
      <a href="https://github.com/govengers/ui">Source on GitHub</a>
      <a :href="feedback">Send feedback</a>
      <button type="button" class="keys" aria-haspopup="dialog" :aria-keyshortcuts="ariaKeys('?')" @click="show">Keyboard shortcuts <Kbd keys="?" hint /></button>
    </nav>
  </footer>
  <SearchHost />
  <Toast v-if="said" />
  <ShortcutSheet v-if="keys !== undefined" v-model="keys" />
</template>

<style scoped>
.skip { position: fixed; inset-block-start: var(--ui-space-2); inset-inline-start: var(--ui-space-2); z-index: var(--ui-z-toast); padding: var(--ui-space-2) var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-chrome); color: var(--ui-on-chrome); }
.skip:not(:focus) { translate: 0 -200%; }
/* What is wider than the screen shows as a fault, it is not cut. */
.page { min-height: calc(100dvh - var(--ui-topbar-h) - 5rem); padding: var(--ui-space-8) var(--site-edge) var(--ui-space-16); }
.page:focus { outline: none; }
.foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-6); padding: var(--ui-space-5) var(--site-edge); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.foot nav { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-5); }
.foot :is(a, .keys) { min-height: 1.5rem; color: inherit; }
.foot a { display: inline-flex; align-items: center; }
/* Only where there may be a keyboard. */
.keys { display: none; align-items: center; gap: var(--ui-space-2); padding: 0; border: 0; background: none; color: inherit; text-decoration: underline; }
@media (hover: hover) {
  .foot :is(a, .keys):hover { color: var(--ui-ink); }
  .keys { display: inline-flex; }
}
@media (pointer: coarse) { .foot :is(a, .keys) { min-height: var(--ui-touch-min); } .foot nav { row-gap: 0; } }
@media (max-width: 48rem) { .page { padding-block-start: var(--ui-space-5); } }
</style>

<style>
/* Bar, page and foot share their edges; on a wide screen the site stays 90rem wide. */
:root { --site-edge: max(var(--ui-page-p), env(safe-area-inset-left), env(safe-area-inset-right), calc((100% - 90rem) / 2)); --ui-sticky-top: var(--ui-topbar-h); }
</style>
