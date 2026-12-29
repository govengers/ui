<script setup lang="ts">
// MenuRow: one entry of a menu. Its sign or tick at the start, its text and the line that explains
// it, and at the end a value, its keys or the way to the menu behind it.
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { formatNumber } from '../format'
import Icon from '../Icon/Icon.vue'
import Kbd from '../Kbd/Kbd.vue'
import { ariaKeys, worksNow } from '../shortcuts'
import type { MenuItem } from './menu'

const props = defineProps<{
  item: MenuItem
  /** One of its group at a time: a radio instead of a check. */
  single?: boolean | undefined
  /** The menu has signs or ticks: this one keeps the place free even if it has none. */
  signs?: boolean | undefined
  /** The menu behind it stands open. */
  expanded?: boolean | undefined
}>()

const { locale } = useI18n()
const id = useId()
const link = computed(() => props.item.to !== undefined && !props.item.disabled && !props.item.items)
const toggles = computed(() => props.item.checked !== undefined && !props.item.items)
const role = computed(() => toggles.value ? props.single ? 'menuitemradio' : 'menuitemcheckbox' : 'menuitem')
// The router calls every link to this path the current page, also those that differ in their query only, a folder above this one: which one is chosen is said by `aria-checked`.
const attributes = computed(() => !link.value ? { type: 'button' } : { 'to': props.item.to!, 'aria-current': null })
/** Two keys after each other cannot be said by `aria-keyshortcuts`: they are heard after the hint. */
const described = computed(() => [props.item.hint && `${id}-hint`, props.item.keys && worksNow(props.item.keys) && !ariaKeys(props.item.keys) && `${id}-keys`].filter(Boolean).join(' ') || undefined)
const detail = computed(() => typeof props.item.detail === 'number' ? formatNumber(props.item.detail, locale.value) : props.item.detail)
</script>

<template>
  <component
    :is="link ? RouterLink : 'button'"
    v-bind="attributes"
    :role="role"
    tabindex="-1"
    class="ui-menu__item"
    :data-variant="item.danger ? 'danger' : undefined"
    :data-action="item.action"
    :aria-labelledby="detail === undefined ? `${id}-label` : `${id}-label ${id}-detail`"
    :aria-describedby="described"
    :aria-disabled="item.disabled || undefined"
    :aria-checked="toggles ? item.checked === true : undefined"
    :aria-haspopup="item.items ? 'menu' : undefined"
    :aria-expanded="item.items ? expanded === true : undefined"
    :aria-keyshortcuts="item.keys && worksNow(item.keys) ? ariaKeys(item.keys) : undefined"
  >
    <span v-if="signs" class="ui-menu__sign">
      <Icon v-if="item.icon" :name="item.icon" size="sm" />
      <Icon v-else-if="toggles" name="check" size="sm" class="ui-menu__tick" :data-on="item.checked || undefined" />
    </span>
    <span class="ui-menu__text">
      <span :id="`${id}-label`">{{ item.label }}</span>
      <span v-if="item.hint" :id="`${id}-hint`" class="ui-menu__hint">{{ item.hint }}</span>
    </span>
    <span v-if="detail !== undefined" :id="`${id}-detail`" class="ui-menu__detail">{{ detail }}</span>
    <Kbd v-if="item.keys" :id="`${id}-keys`" :keys="item.keys" hint class="ui-menu__keys" />
    <Icon v-if="toggles && item.icon" name="check" size="sm" class="ui-menu__tick" :data-on="item.checked || undefined" />
    <Icon v-if="item.items" name="chevron-right" size="sm" class="ui-menu__more" />
  </component>
</template>

<style scoped>
.ui-menu__item {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  width: 100%;
  min-height: var(--ui-menu-h);
  padding: var(--ui-space-1) var(--ui-space-2);
  border: 0;
  /* Inside the corner of the panel: its radius less its border and the space around the rows. */
  border-radius: max(0px, calc(var(--ui-radius-card) - var(--ui-border-width) - var(--ui-space-1)));
  background: none;
  color: var(--ui-ink);
  font-family: var(--ui-font-menu);
  font-size: var(--ui-menu-text);
  font-weight: var(--ui-menu-weight);
  line-height: var(--ui-leading-tight);
  text-align: start;
  text-decoration: none;
  cursor: pointer;
}
/* One mark for the pointer and the keys: the row that has the focus. It never fades, it is chased. */
.ui-menu__item:is(:focus, [aria-expanded="true"]) { background: color-mix(in srgb, var(--ui-ink) 7%, transparent); }
.ui-menu__item:focus-visible { outline-offset: -2px; }
/* Seen in forced colours only, which take the ground away. */
.ui-menu__item:focus:not(:focus-visible) { outline: 2px solid transparent; outline-offset: -2px; }
.ui-menu__item:active:not([aria-disabled]) { background: var(--ui-selected); }

.ui-menu__item[data-variant="danger"] { color: var(--ui-danger); }
.ui-menu__item[data-variant="danger"]:is(:focus, :active):not([aria-disabled]) { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }
.ui-menu__item[data-variant="danger"]:is(:focus, :active):not([aria-disabled]) :is(.ui-menu__hint, .ui-menu__detail) { color: inherit; }
.ui-menu__item[aria-disabled] { color: var(--ui-disabled-ink); cursor: not-allowed; }
/* Whoever is told why has to be able to read what. `:where`, so that forced colours below still win. */
.ui-menu__item[aria-disabled] > .ui-menu__text:where(:has(> .ui-menu__hint)) { color: var(--ui-muted); }
@media (forced-colors: active) { .ui-menu__item[aria-disabled], .ui-menu__item[aria-disabled] > .ui-menu__text { color: GrayText; } }

/* Beside the first line, also where a second one explains it. */
.ui-menu__sign { flex: none; align-self: start; display: grid; place-items: center; width: var(--ui-icon-sm); height: 1lh; }
.ui-menu__item:not(:has(> .ui-menu__text > .ui-menu__hint)) > .ui-menu__sign { align-self: center; }
.ui-menu__text { flex: 1; min-width: 0; display: grid; gap: 0.125rem; overflow-wrap: anywhere; }
/* The reason of a disabled one is what has to be read: it keeps its ink. */
/* What is said about it is text in every look. */
.ui-menu__hint, .ui-menu__detail { font-family: var(--ui-font-sans); font-weight: var(--ui-weight-normal); }
.ui-menu__hint { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-menu__item:has(> .ui-menu__text > .ui-menu__hint) { padding-block: var(--ui-space-2); }
.ui-menu__detail { flex: none; max-width: 10rem; color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-menu__keys { flex: none; color: var(--ui-muted); }
.ui-menu__more { flex: none; margin-inline-end: calc(var(--ui-space-1) * -1); color: var(--ui-muted); }

.ui-menu__tick { flex: none; opacity: 0; scale: calc(1 - var(--ui-motion) * 0.4); transition: opacity var(--ui-duration-fast) var(--ui-ease-out), scale var(--ui-duration-fast) var(--ui-ease-out); }
.ui-menu__tick[data-on] { opacity: 1; scale: 1; }
</style>
