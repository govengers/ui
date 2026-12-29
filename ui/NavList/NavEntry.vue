<script setup lang="ts">
// NavEntry: one line of a navigation, a link, or a button when it opens something (a group on the
// rail, "More"). NavList and AppShell draw every entry with it, in three shapes: `row` in a list,
// `stack` (icon over name) on the rail and in the phone's tabs, `tile` for hands with gloves.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { useCut } from '../fit'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import Tooltip from '../Tooltip/Tooltip.vue'
import { countText, type NavMark } from './nav'

const props = withDefaults(defineProps<{
  label: string
  /** Without it the entry is a button. */
  to?: RouteLocationRaw | undefined
  icon?: IconName | undefined
  count?: number | undefined
  countLabel?: string | undefined
  mark?: NavMark | undefined
  unread?: boolean | undefined
  /** `page`: this page. `true`: one above it. */
  current?: 'page' | 'true' | undefined
  shape?: 'row' | 'stack' | 'tile' | undefined
  /** Where its tooltip stands: beside an entry of a column, `auto` under one of a bar. */
  tip?: 'end' | 'auto' | undefined
}>(), { shape: 'row', unread: undefined, tip: 'end' })
const slots = defineSlots<{ lead?: () => unknown; trail?: () => unknown; end?: () => unknown }>()
const { t } = useI18n()

const tag = computed(() => props.to === undefined ? 'button' : RouterLink)

// What the entry cannot show stands in a tooltip, under the pointer and with the focus: the whole of a name
// that is cut, what its number counts and what its sign means.
const name = ref<HTMLElement | null>(null)
const cut = useCut(name, true)
const counted = computed(() => props.count && !slots.trail ? props.countLabel : undefined)
const more = computed(() => [cut.value ? props.label : '', counted.value, slots.trail ? '' : props.mark?.label].filter(Boolean).join('. '))
</script>

<template>
  <component
    :is="tag"
    v-bind="to === undefined ? { type: 'button' } : { to }"
    class="ui-nav-entry"
    :data-shape="shape"
    :data-current="current ? '' : undefined"
    :data-unread="unread"
    :aria-current="current"
  >
    <span v-if="current" class="ui-nav-entry__mark" data-nav-mark aria-hidden="true" />
    <span v-if="icon || $slots.lead" class="ui-nav-entry__lead" :data-icon="$slots.lead ? undefined : ''"><slot name="lead"><Icon :name="icon!" /></slot></span>
    <span ref="name" class="ui-nav-entry__label" :data-text="label">{{ label }}</span>
    <!-- The weight says it to the eye alone. -->
    <span v-if="unread" class="ui-visually-hidden">{{ t('ui.unread') }}</span>
    <Tooltip v-if="more" :text="more" kind="label" :placement="tip" />
    <slot name="trail">
      <span v-if="mark" class="ui-nav-entry__sign ui-nav-entry__corner" :data-tone="mark.tone"><Icon :name="mark.icon" size="sm" /><span class="ui-visually-hidden">{{ mark.label }}</span></span>
      <span v-if="count" class="ui-nav-entry__count ui-nav-entry__corner" :aria-hidden="counted ? true : undefined">{{ countText(count, shape === 'row' ? 999 : 99) }}</span>
      <span v-if="counted" class="ui-visually-hidden">{{ counted }}</span>
    </slot>
    <slot name="end" />
    <!-- No tooltip comes under a finger: there the sign has its words under the name. -->
    <span v-if="mark && shape === 'row' && !$slots.trail" class="ui-nav-entry__why" aria-hidden="true">{{ mark.label }}</span>
  </component>
</template>

<style scoped>
/* The inks are those of the page. A navigation with a ground of its own sets --ui-nav-list-* on
   itself (AppShell does), so the same list is readable in the sidebar, in a Sheet and on a page. */
.ui-nav-entry {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--ui-nav-list-gap, var(--ui-space-3));
  width: 100%;
  min-height: var(--ui-nav-list-h, var(--ui-control-h));
  padding: 0 var(--ui-nav-list-pad, var(--ui-space-3));
  border: 0;
  border-radius: var(--ui-nav-radius);
  background: none;
  color: var(--ui-nav-list-ink, var(--ui-ink-2));
  font-family: var(--ui-font-control);
  font-size: var(--ui-text-control);
  font-weight: var(--ui-weight-control);
  line-height: var(--ui-leading-tight);
  text-align: start;
  text-decoration: none;
  transition: color var(--ui-duration) var(--ui-ease), background-color var(--ui-duration-fast) var(--ui-ease);
}
/* Where unread counts, what is read steps back. */
.ui-nav-entry[data-unread="false"] { color: var(--ui-nav-list-muted, var(--ui-muted)); font-weight: var(--ui-weight-normal); }
.ui-nav-entry[data-unread="true"] { color: var(--ui-nav-list-strong, var(--ui-ink)); font-weight: var(--ui-weight-semibold); }
@media (hover: hover) {
  .ui-nav-entry:hover:not([data-current]) { background: var(--ui-nav-list-hover, var(--ui-surface-2)); color: var(--ui-nav-list-on-hover, var(--ui-ink)); transition-duration: var(--ui-duration-fast); }
}
.ui-nav-entry:active:not([data-current]) { background: var(--ui-nav-list-hover, var(--ui-surface-2)); color: var(--ui-nav-list-on-hover, var(--ui-ink)); transition: none; }
.ui-nav-entry:active > :not(.ui-nav-entry__mark, .ui-tooltip) { translate: 0 calc(var(--ui-moves) * 1px); }
/* Inside, where no scroll box cuts it. On the current entry it stands inside the mark, in that entry's ink: the
   mark may be smaller than the entry, and around it a ring in this ink would not be seen. */
.ui-nav-entry:focus-visible { outline: 2px solid var(--ui-nav-list-focus, var(--ui-focus)); outline-offset: -2px; }
.ui-nav-entry[data-current]:focus-visible { outline: 0; }
.ui-nav-entry[data-current]:focus-visible > .ui-nav-entry__mark { outline: 2px solid currentColor; outline-offset: -0.25rem; }

.ui-nav-entry[data-current] { --ui-avatar-scheme: initial; color: var(--ui-nav-list-on-current, var(--ui-on-selected)); }
/* The label keeps the room of its heavier self (::after), so a new weight moves nothing. */
.ui-nav-entry[data-current] > .ui-nav-entry__label { font-weight: var(--ui-nav-weight); }
.ui-nav-entry[data-unread="true"] > .ui-nav-entry__label { font-weight: var(--ui-weight-semibold); }

/* Under the words of every entry it passes: the list is one stacking context. Its size is a length and
   not left to the edges, or it would jump on the way; from the left, as travel.ts measures. */
.ui-nav-entry__mark {
  position: absolute;
  z-index: -1;
  inset-block-start: var(--ui-nav-list-mark-y, 0px);
  left: var(--ui-nav-list-mark-x, calc((100% - var(--ui-nav-list-mark-w, 100%)) / 2));
  width: var(--ui-nav-list-mark-w, 100%);
  height: var(--ui-nav-list-mark-h, 100%);
  border-radius: inherit;
  /* Where a look opens it to the page, that side has no corners: its end in a column, its top in the tabs. */
  border-start-start-radius: var(--ui-nav-list-mark-top, inherit);
  border-start-end-radius: var(--ui-nav-list-mark-top, var(--ui-nav-list-mark-end, inherit));
  border-end-end-radius: var(--ui-nav-list-mark-end, inherit);
  background: var(--ui-nav-list-current, var(--ui-selected-page));
  box-shadow: var(--ui-nav-list-shadow, none);
}
.ui-nav-entry__mark[data-travels] { animation: ui-nav-travel var(--ui-duration) var(--ui-ease); }
.ui-nav-entry__mark[data-arrives] { animation: ui-nav-arrive var(--ui-duration-fast) var(--ui-ease-out); }
/* Its size changes on the way too: two entries of a bar are not equally wide. --_x to --_h: travel.ts. */
@keyframes ui-nav-travel {
  from {
    translate: calc(var(--ui-moves) * var(--_x)) calc(var(--ui-moves) * var(--_y));
    width: calc(var(--ui-nav-list-mark-w, 100%) + var(--ui-moves) * var(--_w));
    height: calc(var(--ui-nav-list-mark-h, 100%) + var(--ui-moves) * var(--_h));
  }
}
@keyframes ui-nav-arrive { from { opacity: 0; } }
@media (forced-colors: active) {
  .ui-nav-entry__mark { outline: 2px solid Highlight; outline-offset: -2px; }
}

.ui-nav-entry__lead { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: var(--ui-icon-md); }
/* A look may set the names of a column alone; a face or a mark of its own stays. */
.ui-nav-entry[data-shape="row"] > .ui-nav-entry__lead[data-icon] { display: var(--ui-nav-list-icon, inline-flex); }
.ui-nav-entry__label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* No tooltip comes under a finger: in a list a long name gets a second line there. */
.ui-nav-entry__why { display: none; }
@media (pointer: coarse) {
  :where(.ui-nav-list) .ui-nav-entry[data-shape="row"]:has(> .ui-nav-entry__why) { flex-wrap: wrap; row-gap: 0; padding-block: var(--ui-space-1); }
  :where(.ui-nav-list) .ui-nav-entry > .ui-nav-entry__why { display: block; flex-basis: 100%; color: var(--ui-nav-list-muted, var(--ui-muted)); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-normal); line-height: var(--ui-leading-tight); }
  /* The current one may lie on another ground than the rest. */
  :where(.ui-nav-list) .ui-nav-entry[data-current] > .ui-nav-entry__why { color: inherit; }
  :where(.ui-nav-list) .ui-nav-entry:has(> .ui-nav-entry__lead) > .ui-nav-entry__why { padding-inline-start: calc(var(--ui-icon-md) + var(--ui-nav-list-gap, var(--ui-space-3))); }
}
@media (pointer: coarse) { :where(.ui-nav-list) .ui-nav-entry[data-shape="row"] > .ui-nav-entry__label { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; padding-block: var(--ui-space-1); white-space: normal; overflow-wrap: anywhere; line-height: var(--ui-leading-tight); } }
.ui-nav-entry__label::after { content: attr(data-text) / ""; display: block; height: 0; overflow: hidden; visibility: hidden; font-weight: var(--ui-nav-weight); }
.ui-nav-entry__sign { flex: none; display: inline-flex; color: var(--ui-nav-list-muted, var(--ui-muted)); }
.ui-nav-entry__sign[data-tone="warning"] { color: var(--ui-nav-list-sign, var(--ui-warning-ink)); }
.ui-nav-entry__sign[data-tone="danger"] { color: var(--ui-nav-list-sign, var(--ui-danger)); }
.ui-nav-entry[data-current] .ui-nav-entry__sign { color: inherit; }
.ui-nav-entry__count {
  flex: none;
  min-width: 1.25rem;
  padding: 0 0.375rem;
  border-radius: min(var(--ui-radius-pill), calc(var(--ui-radius-badge) * 999));
  background: var(--ui-nav-list-count, var(--ui-surface-2));
  color: var(--ui-nav-list-on-count, var(--ui-muted));
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-semibold);
  line-height: 1.25rem;
  text-align: center;
}

/* ---- the name under the icon ---- */
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) {
  flex-direction: column;
  justify-content: center;
  gap: var(--ui-space-1);
  min-height: 3.5rem;
  padding: var(--ui-space-2) var(--ui-space-1);
  font-size: var(--ui-text-control-sm);
  text-align: center;
}
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) > .ui-nav-entry__label {
  flex: none;
  max-width: 100%;
  /* Two lines, broken at a syllable where the language is known; a tab of the phone sets one. */
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--ui-nav-list-lines, 2);
  line-clamp: var(--ui-nav-list-lines, 2);
  white-space: normal;
  overflow-wrap: anywhere;
  hyphens: auto;
}
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) > .ui-nav-entry__label::after { display: none; }
/* The number hangs at the corner of the icon and leaves its shape alone; a line of the ground keeps the
   two apart. A sign beside a number takes the other corner. */
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) .ui-nav-entry__corner { --_from: calc(50% + var(--ui-icon-md) / 2 - 0.0625rem); position: absolute; inset-block-start: 0.125rem; inset-inline-start: var(--_from); }
/* A sign has no ground of its own that would keep them apart: it stands free of the icon, or it reads as a part of it. */
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) .ui-nav-entry__sign { --_from: calc(50% + var(--ui-icon-md) / 2 + 0.125rem); }
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) .ui-nav-entry__sign:has(+ .ui-nav-entry__count) { inset-inline: auto var(--_from); }
.ui-nav-entry:is([data-shape="stack"], [data-shape="tile"]) > .ui-nav-entry__count { min-width: 1.125rem; padding: 0 0.25rem; line-height: 1.125rem; box-shadow: 0 0 0 2px var(--ui-nav-list-ground, var(--ui-bg)); }
.ui-nav-entry[data-current]:is([data-shape="stack"], [data-shape="tile"]) > .ui-nav-entry__count { box-shadow: 0 0 0 2px var(--ui-nav-list-current, var(--ui-selected-page)); }
.ui-nav-entry[data-shape="tile"] { --ui-icon-md: 1.75rem; gap: var(--ui-space-2); min-height: 5.5rem; font-size: var(--ui-text-control); }
.ui-nav-entry[data-shape="tile"] .ui-nav-entry__corner { inset-block-start: var(--ui-space-1); }
.ui-nav-entry[data-shape="tile"] > .ui-nav-entry__count { font-size: var(--ui-text-sm); min-width: 1.375rem; line-height: 1.375rem; }
</style>
