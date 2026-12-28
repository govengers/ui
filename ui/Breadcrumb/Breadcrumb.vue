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
// what has no room between the first and the last levels stands behind "...", and in a narrow place
// only the level above is left, with an arrow back to it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useFit, widthOf } from '../fit'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuItem } from '../Menu/Menu.vue'
import CrumbText from './CrumbText.vue'

const props = defineProps<{
  /** From the top down. The last one without `to` is this page; if all have one, the page's title follows elsewhere. */
  items: readonly Crumb[]
}>()
const { t } = useI18n()
const row = ref<HTMLElement | null>(null)

/** In which order they are kept: this page, the top, and then from here upwards. */
const order = computed(() => {
  const places = props.items.map((_, index) => index)
  const last = places.pop()
  const first = places.shift()
  return [last, first, ...places.reverse()].filter(place => place !== undefined)
})
const count = useFit(row, box => {
  const widths = [...box.querySelectorAll('[data-fit="crumb"]')].map(widthOf)
  // This page may be cut at the moment: what it wants to have counts.
  const name = box.querySelector('[data-last] .ui-breadcrumb__text')
  if (name) widths.push(widths.pop()! + name.scrollWidth - name.clientWidth)
  const more = box.querySelector('[data-fit="more"]')
  return { widths: order.value.map(place => widths[place] ?? 0), room: box.clientWidth, more: more ? widthOf(more) : 0 }
})
const kept = computed(() => new Set(order.value.slice(0, Math.max(1, count.value))))
const between = computed<MenuItem[]>(() => props.items.flatMap(({ label, to }, place) => kept.value.has(place) ? [] : [{ label, to }]))
/** Behind the first one, or in its place. */
const at = computed(() => kept.value.has(0) ? 1 : 0)
const parent = computed(() => props.items.map(({ to }) => to !== undefined).lastIndexOf(true))
</script>

<template>
  <nav v-if="items.length > 0" class="ui-breadcrumb" :aria-label="t('ui.breadcrumb')">
    <ol ref="row" class="ui-breadcrumb__row">
      <template v-for="(item, place) in items" :key="place">
        <li v-if="place === at" class="ui-breadcrumb__crumb" data-fit="more" :data-away="between.length === 0 || undefined">
          <Menu :items="between" align="start" :label="t('ui.breadcrumbMore')">
            <template #trigger="{ toggle, expanded }">
              <button type="button" class="ui-breadcrumb__more" :aria-label="t('ui.breadcrumbMore')" v-bind="expanded" @click="toggle"><Icon name="ellipsis" size="sm" /></button>
            </template>
          </Menu>
          <Icon name="chevron-right" size="sm" class="ui-breadcrumb__step" />
        </li>
        <li class="ui-breadcrumb__crumb" data-fit="crumb" :data-away="!kept.has(place) || undefined" :data-parent="place === parent || undefined" :data-last="place === items.length - 1 || undefined">
          <component :is="item.to ? RouterLink : 'span'" v-bind="item.to ? { to: item.to } : {}" class="ui-breadcrumb__level" :aria-current="item.to ? undefined : 'page'">
            <Icon v-if="place === parent" name="chevron-left" size="sm" class="ui-breadcrumb__back" />
            <CrumbText :text="item.label" />
          </component>
          <Icon v-if="place < items.length - 1" name="chevron-right" size="sm" class="ui-breadcrumb__step" />
        </li>
      </template>
    </ol>
  </nav>
</template>

<style scoped>
.ui-breadcrumb { container-type: inline-size; min-width: 0; font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); }
.ui-breadcrumb__row { position: relative; display: flex; align-items: center; min-width: 0; margin: 0; padding: 0; list-style: none; }
.ui-breadcrumb__crumb { flex: none; display: flex; align-items: center; max-width: 18rem; white-space: nowrap; }
/* Out of the row, but still as wide as it is: fit.ts measures it. */
.ui-breadcrumb__crumb[data-away] { position: absolute; visibility: hidden; }
/* This page gives way before it is cut off at the edge. */
.ui-breadcrumb__crumb[data-last] { flex: 0 1 auto; min-width: 0; max-width: 100%; }

.ui-breadcrumb__level { min-width: 0; display: flex; align-items: center; min-height: 1.5rem; color: var(--ui-ink); }
a.ui-breadcrumb__level { color: var(--ui-muted); text-decoration: none; border-radius: var(--ui-radius-sm); }
@media (hover: hover) { a.ui-breadcrumb__level:hover { color: var(--ui-ink); text-decoration: underline; text-underline-offset: 0.2em; } }
.ui-breadcrumb__step { margin-inline: var(--ui-space-1); color: var(--ui-muted); }
.ui-breadcrumb__back { display: none; }
[dir="rtl"] .ui-breadcrumb__step, [dir="rtl"] .ui-breadcrumb__back { scale: -1 1; }

.ui-breadcrumb__more { display: grid; place-items: center; min-width: 1.5rem; min-height: 1.5rem; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: var(--ui-muted); }
@media (hover: hover) { .ui-breadcrumb__more:hover { background: var(--ui-surface-2); color: var(--ui-ink); } }
.ui-breadcrumb__more[aria-expanded="true"] { background: var(--ui-surface-2); color: var(--ui-ink); }

@media (pointer: coarse) {
  .ui-breadcrumb__level { min-height: var(--ui-touch-min); }
  .ui-breadcrumb__more { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); }
}

/* One level alone is a way back, at any width. */
.ui-breadcrumb__crumb[data-parent]:only-child .ui-breadcrumb__back { display: block; margin-inline: -0.25rem var(--ui-space-1); }

/* No room for a path: the way back to the level above. */
@container (max-width: 24rem) {
  .ui-breadcrumb__crumb:not([data-parent]):not(:only-child) { display: none; }
  .ui-breadcrumb__crumb[data-parent] { position: static; visibility: visible; flex: 0 1 auto; min-width: 0; max-width: 100%; }
  .ui-breadcrumb__crumb[data-parent] > .ui-breadcrumb__step { display: none; }
  .ui-breadcrumb__back { display: block; margin-inline: -0.25rem var(--ui-space-1); }
}
</style>
