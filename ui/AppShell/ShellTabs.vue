<script setup lang="ts">
// ShellTabs: the phone's bar. Up to five areas are tabs; with more, or with something else in the
// column (a list, a footer, a group), the first four and "More", a Sheet that holds all the rest (D92).
// With enlarged letters there are fewer of them, as `most` says.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { scroller } from '../beyond'
import { currentOf, isGroup, itemsOf, keyOf, leadsAway, waitsIn, type NavEntry as Entry, type NavItem } from '../NavList/nav'
import NavEntry from '../NavList/NavEntry.vue'
import NavList from '../NavList/NavList.vue'
import { useTravel } from '../NavList/travel'
import Sheet from '../Sheet/Sheet.vue'

const props = defineProps<{ nav: readonly Entry[]; most: number; remember?: string | undefined; listUnread?: boolean | undefined }>()
const slots = defineSlots<{ list?: () => unknown; footer?: () => unknown }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const row = ref<HTMLElement | null>(null)
const open = ref(false)

const areas = computed(() => props.nav.filter((entry): entry is NavItem => !isGroup(entry)))
const more = computed(() => areas.value.length > props.most || areas.value.length < props.nav.length || !!slots.list || !!slots.footer)
const tabs = computed(() => areas.value.slice(0, more.value ? props.most - 1 : props.most))
const rest = computed(() => props.nav.filter(entry => isGroup(entry) || !tabs.value.includes(entry)))
const current = computed(() => currentOf(itemsOf(props.nav), route, router))
/** A page that is no area belongs to the application's own list, which is in More. */
const behind = computed(() => current.value ? !tabs.value.includes(current.value.item) : !!slots.list && route.matched.length > 0)
/** What waits behind More is said on More. */
const waiting = computed(() => { const inside = waitsIn(rest.value); return { ...inside, unread: inside.unread ?? (props.listUnread || undefined) } })
useTravel(row, () => behind.value ? 'more' : current.value && keyOf(current.value.item))

// Any navigation closes it; so does a tap on the page one is on, which is none.
watch(() => route.fullPath, () => { open.value = false })
function onClick(event: MouseEvent): void {
  if (leadsAway(event)) open.value = false
}
/** A tap on the tab of the page one is on goes back to its top, as everywhere on a phone. */
function toTop(event: MouseEvent): void {
  if (!(event.target as Element).closest('a[aria-current="page"]')) return
  const behavior = getComputedStyle(row.value!).getPropertyValue('--ui-motion').trim() === '0' ? 'auto' : 'smooth'
  // A page that fills the screen does not scroll: the pane that is on the screen does.
  const panes = [...row.value!.closest('.ui-app-shell')?.querySelectorAll('.ui-page[data-width="fill"], .ui-page[data-width="fill"] *') ?? []].filter(box => box.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(box).overflowY) && !box.closest('[inert]'))
  for (const box of [scroller(row.value!) ?? document.scrollingElement, ...panes]) box?.scrollTo({ top: 0, behavior })
}
</script>

<template>
  <nav class="ui-app-shell__nav ui-shell-tabs" :aria-label="t('ui.mainNav')">
    <ul ref="row" class="ui-shell-tabs__row" @click="toTop">
      <li v-for="item in tabs" :key="keyOf(item)" class="ui-shell-tabs__tab">
        <NavEntry :label="item.label" :to="item.to" :icon="item.icon" :count="item.count" :count-label="item.countLabel" :mark="item.mark" :unread="item.unread" :current="item === current?.item ? (current.exact ? 'page' : 'true') : undefined" shape="stack" />
      </li>
      <li v-if="more" class="ui-shell-tabs__tab">
        <NavEntry :label="t('ui.more')" icon="ellipsis" :count="waiting.count" :mark="waiting.mark" :unread="waiting.unread" :current="behind ? 'true' : undefined" shape="stack" aria-haspopup="dialog" :aria-expanded="open" @click="open = true" />
      </li>
    </ul>
  </nav>
  <Sheet v-if="more" v-model="open" :title="t('ui.more')">
    <div class="ui-shell-tabs__sheet" @click="onClick">
      <NavList v-if="rest.length > 0" :entries="rest" :remember="remember" />
      <slot name="list" />
      <div v-if="$slots.footer" class="ui-shell-tabs__footer"><slot name="footer" /></div>
    </div>
  </Sheet>
</template>

<style scoped>
.ui-shell-tabs { display: flex; }
.ui-shell-tabs__row { isolation: isolate; flex: 1; min-width: 0; display: flex; margin: 0; padding: var(--_inset); list-style: none; }
/* Equal shares whatever the names: a long or enlarged one ends in an ellipsis and More stays on the screen. */
.ui-shell-tabs__tab { container-type: inline-size; flex: 1 1 0; min-width: 0; }
/* A tab has 4rem or more (size.ts). In a look with larger letters a whole name goes before a large one. */
.ui-shell-tabs__row > .ui-shell-tabs__tab > :deep(.ui-nav-entry) { font-size: min(var(--ui-text-control-sm), max(19.5cqi, var(--ui-text-xs))); }
/* With two areas a tab is half a screen wide; the mark on it stays as wide as one of five. In a look whose entries
   go from edge to edge (--ui-nav-inset: 0px) it fills the tab. */
.ui-shell-tabs__row { --_inset: min(var(--ui-space-1), var(--ui-nav-inset)); --ui-nav-list-lines: 1; --ui-nav-list-mark-w: clamp(100% - var(--ui-nav-inset) * 999, 5rem, 100%); }
/* The page lies above: the mark goes up to it, over the row's padding and the line of the bar at the most. */
.ui-shell-tabs__row { --_up: min(var(--ui-nav-drop), var(--_inset) + var(--ui-nav-edge)); --ui-nav-list-mark-h: calc(100% + var(--_up)); --ui-nav-list-mark-y: calc(-1 * var(--_up)); --ui-nav-list-mark-top: max(0px, calc(var(--ui-nav-radius) - var(--ui-nav-drop))); }
.ui-shell-tabs__row :deep(.ui-nav-entry) { min-height: 0; height: 100%; padding: var(--ui-space-1) 0; gap: 0.125rem; }
.ui-shell-tabs__sheet { display: flex; flex-direction: column; gap: var(--ui-space-4); margin-inline: calc(-1 * var(--ui-space-3)); }
.ui-shell-tabs__footer { margin-inline: var(--ui-space-3); padding-block-start: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>
