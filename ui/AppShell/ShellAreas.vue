<script setup lang="ts">
// ShellAreas: the areas in one row of the top bar (layout `top`). As many as fit; the rest stands
// behind "More", a group behind its own name.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useFit, widthOf } from '../fit'
import { currentOf, isGroup, itemsOf, keyOf, type NavEntry as Entry } from '../NavList/nav'
import NavEntry from '../NavList/NavEntry.vue'
import NavFlyout from '../NavList/NavFlyout.vue'
import { useTravel } from '../NavList/travel'

const props = defineProps<{ nav: readonly Entry[]; remember?: string | undefined }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const row = ref<HTMLElement | null>(null)

const current = computed(() => currentOf(itemsOf(props.nav), route, router))
const holds = (entry: Entry): boolean => isGroup(entry) ? entry.items.some(item => item === current.value?.item) : entry === current.value?.item
const count = useFit(row, box => ({
  widths: [...box.querySelectorAll('[data-fit="area"]')].map(widthOf),
  room: box.clientWidth,
  gap: parseFloat(getComputedStyle(box).columnGap) || 0,
  more: widthOf(box.querySelector('[data-fit="more"]')!),
}))
const rest = computed(() => props.nav.slice(count.value))
useTravel(row, () => current.value && keyOf(current.value.item))

// A window that gets narrower, letters that get larger: the area with the keyboard goes behind More, and the
// keyboard with it. It comes back with the area; when More goes, it is on the last one.
let folded: HTMLElement | undefined
watch(count, async () => {
  const held = document.activeElement
  if (!(held instanceof HTMLElement) || !row.value?.contains(held)) return
  await nextTick()
  // The first entry of a place: a group and More have those of their panel after it.
  const last = [...row.value.children].filter(area => !area.hasAttribute('data-away')).at(-1)?.querySelector<HTMLElement>('.ui-nav-entry')
  if (held.closest('[data-away]')) {
    if (last !== held && !held.closest('[data-fit="more"]')) folded = held
    ;(folded && !folded.closest('[data-away]') ? folded : last)?.focus()
  } else if (held === last && folded?.isConnected && !folded.closest('[data-away]')) folded.focus()
})
</script>

<template>
  <ul ref="row" class="ui-shell-areas">
    <li v-for="(entry, index) in nav" :key="keyOf(entry)" class="ui-shell-areas__area" data-fit="area" :data-away="index >= count || undefined">
      <NavFlyout v-if="isGroup(entry)" :label="entry.label" :entries="entry.items" :current="holds(entry) && index < count" :remember="remember" />
      <NavEntry v-else :label="entry.label" :to="entry.to" :count="entry.count" :count-label="entry.countLabel" :mark="entry.mark" :unread="entry.unread" :current="holds(entry) && index < count ? (current!.exact ? 'page' : 'true') : undefined" tip="auto" />
    </li>
    <li class="ui-shell-areas__area" data-fit="more" :data-away="rest.length === 0 || undefined">
      <NavFlyout :label="t('ui.more')" :entries="rest" :current="rest.some(holds)" align="end" :remember="remember" />
    </li>
  </ul>
</template>

<style scoped>
.ui-shell-areas { --ui-nav-list-gap: var(--ui-space-2); --ui-nav-list-mark-h: calc(100% + min(var(--ui-nav-drop), (var(--ui-topbar-h) - var(--ui-control-h)) / 2)); isolation: isolate; position: relative; flex: 1; min-width: 0; display: flex; align-items: stretch; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.ui-shell-areas__area { flex: none; display: flex; align-items: center; white-space: nowrap; }
/* Out of the row, but still as wide as it is: fit.ts measures it. */
.ui-shell-areas__area[data-away] { position: absolute; inset-block-start: 0; inset-inline-start: 0; visibility: hidden; }
</style>
