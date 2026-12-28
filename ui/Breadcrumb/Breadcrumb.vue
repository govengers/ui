<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** One level of the path. Without `to` it is the page itself. */
export interface Crumb {
  label: string
  to?: RouteLocationRaw | undefined
}
</script>

<script setup lang="ts">
// Breadcrumb: where a page stands, from the top down, each level a link. In one line at every width:
// this page and the level above it always stand there, then the top, then the others from here upwards,
// and what has no room is behind "...", so that every level is within reach on a phone, too.
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useFit, widthOf } from '../fit'
import { controlsIn } from '../focus'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuItem } from '../Menu/Menu.vue'
import CrumbText from './CrumbText.vue'

const props = defineProps<{
  /** From the top down. The last one without `to` is this page; if all have one, the page's title follows elsewhere. */
  items: readonly Crumb[]
  /** Its name for assistive technology, where a page has more than one: "Document location". */
  label?: string | undefined
}>()
const { t } = useI18n()
const row = ref<HTMLElement | null>(null)
/** The page itself is in the path; without it its last level is the one above. */
const holdsPage = computed(() => props.items.length > 1 && props.items.at(-1)?.to === undefined)

/** In which order they are kept: this page, the one above it, the top, and then from here upwards. */
const order = computed(() => {
  const up = props.items.map((_, index) => index).reverse()
  const near = up.splice(0, holdsPage.value ? 2 : 1)
  const top = up.pop()
  return [...near, ...(top === undefined ? [] : [top]), ...up]
})
/** A name longer than this many rem is cut wherever it stands above the page, unless there is room for every name. */
const widest = 18
const roomy = ref(false)
/** What the level above leaves for this page when it has its whole name. */
const left = ref(0)
const count = useFit(row, box => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  // One that gives way at the moment counts with what it would like to have.
  const natural = [...box.querySelectorAll<HTMLElement>('[data-fit="crumb"]')].map((crumb) => {
    const text = crumb.querySelector('.ui-breadcrumb__text')
    return widthOf(crumb) + (text ? text.scrollWidth - text.clientWidth : 0)
  })
  roomy.value = natural.reduce((sum, width) => sum + width, 0) <= box.clientWidth
  const widths = natural.map((width, place) => roomy.value || place === natural.length - 1 ? width : Math.min(width, widest * rem))
  const button = box.querySelector('[data-fit="more"]')
  const more = button ? widthOf(button) : 0
  const above = holdsPage.value ? widths.at(-2) ?? 0 : 0
  left.value = Math.max(0, Math.floor(box.clientWidth - more - above))
  return { widths: order.value.map(place => widths[place] ?? 0), room: box.clientWidth, more }
})
const kept = computed(() => new Set(order.value.slice(0, Math.max(holdsPage.value ? 2 : 1, count.value))))
/** Under a finger no tooltip comes: there the levels whose names are cut stand in the menu as well, with all of their name. */
const cuts = reactive(new Set<number>())
const touch = matchMedia('(pointer: coarse)').matches
const above = computed<MenuItem[]>(() => props.items.flatMap(({ label, to }, place) => to && (!kept.value.has(place) || (touch && cuts.has(place))) ? [{ label, to }] : []))
/** Behind the top one, or in its place. */
const at = computed(() => kept.value.has(0) ? 1 : 0)

/** The name of this page is no link. Where it is cut the keyboard can stop at it, and the tooltip says all of it. */
const cut = ref(false)

// A level that goes behind "..." while the keyboard is on it hands it to that button; when the button goes, or is
// drawn anew at another place, to that one or to the levels that are back.
watch(kept, async () => {
  const held = document.activeElement
  if (!held || !row.value?.contains(held)) return
  await nextTick()
  if (held.isConnected && !held.closest('[data-away]')) return
  if (![held, document.body].includes(document.activeElement as HTMLElement)) return
  const stops = controlsIn(row.value)
  const next = stops.find(stop => stop.matches('.ui-breadcrumb__more')) ?? stops.at(-1)
  next?.focus()
})
</script>

<template>
  <nav v-if="items.length > 0" class="ui-breadcrumb" :aria-label="label ?? t('ui.breadcrumb')">
    <ol ref="row" class="ui-breadcrumb__row" :data-roomy="roomy || undefined" :style="{ '--_left': `${left}px` }">
      <template v-for="(item, place) in items" :key="place">
        <li v-if="place === at" class="ui-breadcrumb__crumb" data-fit="more" :data-away="above.length === 0 || undefined">
          <Menu :items="above" align="start" :label="t('ui.breadcrumbMore')">
            <template #trigger="{ toggle, expanded }">
              <button type="button" class="ui-breadcrumb__more" :aria-label="t('ui.breadcrumbMore')" v-bind="expanded" @click="toggle"><Icon name="ellipsis" size="sm" /></button>
            </template>
          </Menu>
          <Icon name="chevron-right" size="sm" class="ui-breadcrumb__step" />
        </li>
        <li class="ui-breadcrumb__crumb" data-fit="crumb" :data-away="!kept.has(place) || undefined" :data-last="place === items.length - 1 || undefined">
          <!-- A level above is never this page, though the router takes it for it where only the query differs. -->
          <RouterLink v-if="item.to" :to="item.to" class="ui-breadcrumb__level" :aria-current="undefined">
            <!-- One level alone is a way back. -->
            <Icon v-if="items.length === 1" name="chevron-left" size="sm" class="ui-breadcrumb__back" />
            <CrumbText :text="item.label" @cut="$event ? cuts.add(place) : cuts.delete(place)" />
          </RouterLink>
          <span v-else class="ui-breadcrumb__level" aria-current="page" :tabindex="cut ? 0 : undefined"><CrumbText :text="item.label" press="show" @cut="cut = $event" /></span>
          <Icon v-if="place < items.length - 1" name="chevron-right" size="sm" class="ui-breadcrumb__step" />
        </li>
      </template>
    </ol>
  </nav>
</template>

<style scoped>
.ui-breadcrumb { min-width: 0; font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); }
.ui-breadcrumb__row { position: relative; display: flex; align-items: center; min-width: 0; margin: 0; padding: 0; list-style: none; }
/* When not even this page and the one above it have room, that one gives way first: a long name above does not cut a short one
   here. But it keeps enough for a finger and its step. */
.ui-breadcrumb__crumb { flex: 0 1 auto; min-width: 0; display: flex; align-items: center; max-width: 18rem; }
.ui-breadcrumb__crumb[data-fit="more"] { flex: none; }
/* Out of the row, but still as wide as it is: fit.ts measures it. */
.ui-breadcrumb__crumb[data-away] { position: absolute; visibility: hidden; }
.ui-breadcrumb__crumb[data-last], [data-roomy] > .ui-breadcrumb__crumb.ui-breadcrumb__crumb { max-width: 100%; }
.ui-breadcrumb__crumb:has(> [aria-current]):not(:first-child) { flex-shrink: 0; max-width: max(min(60%, 100% - 7rem), var(--_left)); }

.ui-breadcrumb__level { min-width: 0; display: flex; align-items: center; min-height: 1.5rem; color: var(--ui-ink); border-radius: var(--ui-radius-sm); }
a.ui-breadcrumb__level { min-width: 1.5rem; color: var(--ui-muted); text-decoration: none; }
@media (hover: hover) { a.ui-breadcrumb__level:hover { color: var(--ui-ink); text-decoration: underline; text-underline-offset: 0.2em; } }
.ui-breadcrumb__step { flex: none; margin-inline: var(--ui-space-1); color: var(--ui-muted); }
.ui-breadcrumb__back { flex: none; margin-inline: -0.25rem var(--ui-space-1); }

.ui-breadcrumb__more { display: grid; place-items: center; min-width: 1.5rem; min-height: 1.5rem; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: var(--ui-muted); }
@media (hover: hover) { .ui-breadcrumb__more:hover { background: var(--ui-surface-2); color: var(--ui-ink); } }
.ui-breadcrumb__more[aria-expanded="true"] { background: var(--ui-surface-2); color: var(--ui-ink); }

/* A finger's reach. The dots stand on the edge of the text, not the room around them. */
@media (pointer: coarse) {
  .ui-breadcrumb__level { min-height: var(--ui-touch-min); }
  a.ui-breadcrumb__level { min-width: var(--ui-touch-min); }
  .ui-breadcrumb__more { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-inline-end: calc((1rem - var(--ui-touch-min)) / 2); }
  .ui-breadcrumb__crumb[data-fit="more"]:first-child { margin-inline-start: calc((1rem - var(--ui-touch-min)) / 2); }
}
</style>
