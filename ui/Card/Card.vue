<script setup lang="ts">
// Card: one topic on one surface, with a title, actions, a body and a footer. With `to` the whole card
// is a link that is named by its title and shows a sign for it, and Buttons in it stay Buttons. `flush` lets a Table reach the
// edges; a Table in a card never has a frame of its own. `<section>`s in the body are its parts, with
// a rule between them.
import { computed, inject, useId } from 'vue'
import { routeLocationKey, RouterLink, routerKey, type RouteLocationRaw } from 'vue-router'
import Icon from '../Icon/Icon.vue'

const props = withDefaults(defineProps<{
  title?: string | undefined
  /** Under the title: a count, a period, a state. */
  description?: string | undefined
  /** The level of the title among the headings of the page. */
  level?: 2 | 3 | 4 | undefined
  as?: 'div' | 'article' | 'section' | undefined
  /** No padding around the body. */
  flush?: boolean | undefined
  to?: RouteLocationRaw | undefined
  /** With `to` and without a title: what the link is called. */
  label?: string | undefined
}>(), { as: 'div', level: 2 })

const slots = defineSlots<{
  default?: () => unknown
  /** In place of the title. */
  header?: () => unknown
  /** In place of the description, when a part of it is a link. */
  description?: () => unknown
  actions?: () => unknown
  /** A picture from edge to edge, above everything. */
  media?: () => unknown
  footer?: () => unknown
}>()
const id = useId()

const router = inject(routerKey, undefined)
const here = inject(routeLocationKey, undefined)
/** RouterLink calls every link to this path the current page, whatever its query asks for: five cards of a list were "current". */
const current = computed(() => (props.to && router?.resolve(props.to).fullPath === here?.fullPath ? 'page' : undefined))
</script>

<template>
  <component :is="as" class="ui-card" :data-flush="flush || undefined" :data-link="to ? '' : undefined">
    <RouterLink v-if="to && (!title || slots.header)" :to="to" class="ui-card__link" :aria-current="current" :aria-label="label" :aria-labelledby="label ? undefined : id" />
    <div v-if="slots.media" :id="slots.default ? undefined : id" class="ui-card__media"><slot name="media" /></div>
    <div v-if="title || slots.header || slots.actions" class="ui-card__header">
      <div class="ui-card__words">
        <slot name="header">
          <component :is="`h${level}`" v-if="title" class="ui-card__title"><template v-if="to"><RouterLink :to="to" class="ui-card__link" :aria-current="current">{{ title }}</RouterLink><Icon v-if="slots.actions" name="chevron-right" size="sm" class="ui-card__way" /></template><template v-else>{{ title }}</template></component>
        </slot>
        <p v-if="description || slots.description" class="ui-card__description"><slot name="description">{{ description }}</slot></p>
      </div>
      <div v-if="slots.actions" class="ui-card__actions"><slot name="actions" /></div>
      <Icon v-else-if="to && title && !slots.header" name="chevron-right" size="sm" class="ui-card__way" />
    </div>
    <div v-if="slots.default || slots.footer" class="ui-card__main">
      <div v-if="slots.default" :id="id" class="ui-card__body"><slot /></div>
      <div v-if="slots.footer" class="ui-card__footer"><slot name="footer" /></div>
    </div>
  </component>
</template>

<style scoped>
.ui-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  /* A box, or in some looks a section under a rule (--ui-card-box). */
  --_box: var(--ui-card-box);
  /* What the line of a card one can press takes more than that of the others: its text stands where theirs stands. */
  --_more: 0px;
  --_inset: calc((var(--ui-card-p) - var(--_more)) * var(--_box));
  --_lead: calc(var(--ui-card-lead) + (var(--ui-card-p) - var(--ui-card-lead) - var(--_more)) * var(--_box));
  background: color-mix(in srgb, var(--ui-card-ground) calc(var(--_box) * 100%), transparent);
  --_line: var(--ui-card-line-w);
  border: calc(var(--_line) * var(--_box)) solid var(--ui-card-line);
  border-block-start: calc(var(--_line) * var(--_box) + var(--ui-border-width) * (1 - var(--_box))) solid color-mix(in srgb, var(--ui-card-line) calc(var(--_box) * 100%), var(--ui-card-rule));
  border-radius: calc(var(--ui-radius-card) * var(--_box));
  box-shadow: var(--ui-card-shadow);
  color: var(--ui-ink);
  /* The frame of a Table in it is the card, and its text stands where the title stands; the ground of its
     rows may reach further out. */
  --ui-table-frame: 0px;
  --ui-table-radius: 0px;
  /* Its strong line, too: the rule over the title is that line, and two of them box the title in. */
  --ui-table-edge: 0px;
  --ui-table-head: var(--ui-table-head-card);
  --ui-table-inset: var(--ui-table-bleed);
  --ui-table-out: var(--ui-table-bleed);
}
.ui-card[data-flush] {
  --ui-table-inset: var(--_inset);
  --ui-table-out: 0px;
  /* An ItemList or a Tree in it, too: its text stands where the title stands, its sticky heads have the ground of the card. */
  --ui-list-p: var(--_inset);
  --ui-list-ground: color-mix(in srgb, var(--ui-card-ground) calc(var(--_box) * 100%), var(--ui-bg));
}
/* Where its names begin at its edge, the ring around one of them needs the room beside it. */
.ui-card :deep(.ui-table__box) { overflow-clip-margin: var(--ui-space-1); }
.ui-card[data-link] { --_box: 1; --_line: var(--ui-border-width); --_more: calc(var(--ui-border-width) - var(--ui-card-line-w)); border-color: var(--ui-card-link-line); }
/* The line under the tabs of a page is the rule of the first section after it, however deep that stands, and the
   room under it is the page's: the section begins where everything else beside it begins. */
:global(.ui-page-header:has(> .ui-page-header__tabs) + .ui-card), :global(.ui-page-header:has(> .ui-page-header__tabs) + * .ui-card:first-child:not(.ui-page-header + * :not(:first-child) *)) {
  --ui-card-rule: transparent; --ui-card-lead: 0px;
  /* As below, for a card that sets it itself. */
  @media (forced-colors: active) { border-block-start-width: calc(var(--_line) * var(--_box)); }
}
/* What reaches its corners is cut by them. clip, not hidden: a hidden box can still be scrolled by the focus, and
   holds what should stick to the page. Nothing else is cut: the ring of a field stands past the edge of a section. */
.ui-card:is([data-flush], :has(> .ui-card__media)) { overflow: clip; }
/* Forced colours draw a transparent line, and without room under it, it would run through the title. */
@media (forced-colors: active) {
  @container style(--ui-card-rule: transparent) { .ui-card { border-block-start-width: calc(var(--_line) * var(--_box)); } }
}
/* A section has no corners to cut: the ground of a table's rows and of a ghost Button at its end reaches past the text. */
@container style(--ui-card-box: 0) {
  .ui-card:not([data-link]) { overflow: visible; --ui-table-inset: var(--ui-table-bleed); --ui-table-out: var(--ui-table-bleed); }
}

/* The title takes what the actions leave, 10.5rem or 55 % at the least, and breaks inside a word if it
   has to; with less room the actions go below it. --_narrow is huge under 14rem and nothing above. A control is
   higher than the first line by twice --_raise: the header keeps that much less room above, the words
   take it back, so both stand on one line and yet nothing overlaps where the actions are below. */
.ui-card__header {
  --_raise: max(0px, (var(--ui-control-h-sm) - var(--ui-leading-tight) * var(--ui-text-lg)) / 2);
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--ui-space-2) var(--ui-space-3);
  padding: var(--_lead) var(--_inset) 0;
  font-size: var(--ui-text-lg);
  line-height: var(--ui-leading-tight);
}
.ui-card__header:has(> .ui-card__actions) { padding-block-start: max(0px, calc(var(--_lead) - var(--_raise))); margin-block-start: min(0px, calc(var(--_lead) - var(--_raise))); }
.ui-card[data-flush] .ui-card__header { margin-block-start: 0; }
.ui-card__header:has(> .ui-card__actions) > .ui-card__words { padding-block-start: var(--_raise); }
.ui-card__words { --_narrow: calc((14rem - 100%) * 999); flex: 1 1 clamp(min(10.5rem, 55%), var(--_narrow), 100%); min-width: 0; overflow-wrap: anywhere; hyphens: auto; }
.ui-card__title { font-size: inherit; line-height: inherit; }
.ui-card__description { margin-block-start: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading); text-wrap: pretty; hyphens: none; }
/* On the middle of the title's first line, a Badge as well as a Button. Every control in it is a small
   one; what opens over the page has its usual size. */
.ui-card__actions { --_usual: var(--ui-control-h); flex: none; max-width: 100%; min-height: var(--ui-control-h-sm); display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); margin-block-end: calc(-1 * var(--ui-space-1)); }
.ui-card__actions > * { --ui-control-h: var(--ui-control-h-sm); }
/* A Button longer than the card takes a second line, it does not run out of it. */
.ui-card__actions > :slotted(.ui-button:not([data-icon-only])) { flex-shrink: 1; min-width: 0; padding-block: calc(var(--ui-space-1) / 2); overflow-wrap: anywhere; white-space: normal; }
.ui-card__actions :deep(:is([popover], dialog)) { --ui-control-h: var(--_usual); }
/* The last ghost Button ends where its words or its sign end, on the edge of the text: --_out is the
   room it has beside them. */
.ui-card__actions, .ui-card__footer { --_out: calc(var(--ui-space-3) + var(--ui-border-width)); }
:is(.ui-card__actions, .ui-card__footer):has(> :last-child[data-icon-only], > :last-child > [data-icon-only]) { --_out: calc((var(--ui-control-h-sm) - var(--ui-icon-md)) / 2); }
.ui-card__actions:has(> :last-child[data-variant="ghost"], > :last-child > [data-variant="ghost"]) { margin-inline-end: calc(-1 * var(--_out)); }

@media print { .ui-card__actions > :deep(.ui-button) { display: none; } }

/* The title belongs to what follows: nearer to it than to the edge. */
/* A number without a space goes on in the next line. break-word: it leaves the columns of a table as wide as their words. */
.ui-card__body { flex: 1; min-width: 0; padding: var(--_lead) var(--_inset) var(--ui-card-p); overflow-wrap: break-word; }
.ui-card__main { display: contents; }
.ui-card__header ~ .ui-card__main > .ui-card__body { padding-block-start: var(--ui-space-3); }
.ui-card__header:has(.ui-card__description) ~ .ui-card__main > .ui-card__body { padding-block-start: var(--ui-space-4); }
.ui-card[data-flush] .ui-card__header { padding-block-end: var(--ui-space-3); }
.ui-card[data-flush] > .ui-card__main > .ui-card__body { padding: 0; }
.ui-card__header:last-child { padding-block-end: var(--ui-card-p); }

.ui-card__body > :slotted(section ~ section) { margin-block-start: var(--ui-card-p); margin-inline: calc(-1 * var(--_inset)); padding: var(--ui-card-p) var(--_inset) 0; border-block-start: var(--ui-border-width) solid var(--ui-divider); }

.ui-card__media { overflow: hidden; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-card__media > :slotted(*) { display: block; width: 100%; }

.ui-card__footer { margin-block-start: auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--ui-space-2) var(--ui-space-3); padding: var(--ui-space-3) var(--_inset); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-card__footer:has(> :last-child[data-variant="ghost"]) { padding-inline-end: max(0px, var(--_inset) - var(--_out)); }
.ui-card__footer > :slotted([data-variant="ghost"]:last-child) { margin-inline-end: min(0px, var(--_inset) - var(--_out)); }
/* Words before the Buttons stand on the text's edge. */
.ui-card__footer > :slotted(p:first-child) { flex: 1 1 8rem; }

/* ---- the title in a margin beside the body (--ui-card-title: beside), as on a printed form: the titles of a
   page stand under each other and are read down. The two share a line where the body keeps 22rem; with less
   the title stands above it, as everywhere else. Under the body no room is left: the page has its own ---- */
@container style(--ui-card-title: beside) {
  .ui-card:not([data-link]):has(> .ui-card__header):not(:has(> .ui-card__media)) {
    flex-flow: row wrap;
    align-content: flex-start;
    gap: calc(var(--ui-space-3) - var(--_top)) var(--ui-space-8);
    /* What the title keeps from its rule is split: a second line of the two needs room above it as well. */
    --_top: min(var(--_lead), var(--ui-space-3));
    padding-block-start: calc(var(--_lead) - var(--_top));
    > .ui-card__header { flex: 1 1 var(--ui-card-title-w); align-content: flex-start; padding-block: var(--_top) 0; font-size: var(--ui-text-md); }
    > .ui-card__header:has(> .ui-card__actions) { padding-block-start: max(0px, calc(var(--_top) - var(--_raise))); margin-block-start: min(0px, calc(var(--_top) - var(--_raise))); }
    /* Below the title its action begins where the title does. */
    > .ui-card__header > .ui-card__actions:has(> :first-child[data-variant="ghost"], > :first-child > [data-variant="ghost"]) { margin-inline-start: calc(-1 * var(--_out)); }
    > .ui-card__main { display: flex; flex-direction: column; flex: 999 1 22rem; min-width: 0; }
    /* A column does not grow by the row that goes to the next sheet, and what follows would lie over the last one. */
    @media print { > .ui-card__main { display: block; } }
    > .ui-card__main > .ui-card__body { padding-block: var(--_top) 0; }
    &:not([data-flush]) > .ui-card__main > .ui-card__body:not(:last-child) { padding-block-end: var(--ui-space-4); }
  }
  .ui-card[data-flush]:not([data-link]) > .ui-card__header + .ui-card__main > .ui-card__body { padding-block-start: 0; }
  /* Above a table, whose rows have a ground, an action keeps its lower edge. */
  .ui-card[data-flush]:not([data-link]) > .ui-card__header > .ui-card__actions { margin-block-end: 0; }
  /* The names of the columns, small, stand on the line of the title. */
  .ui-card[data-flush]:not([data-link]) > .ui-card__header + .ui-card__main { margin-block-start: calc((var(--ui-text-md) - var(--ui-text-xs)) * 0.75); }
}

/* ---- the whole card is a link: the title's link reaches over it, also over what places itself (the bar
   of a Meter); controls lie above that ---- */
.ui-card[data-link] { isolation: isolate; }
.ui-card__link { color: inherit; text-decoration-line: none; text-decoration-color: var(--ui-border-strong); }
.ui-card__link::after { content: ""; position: absolute; inset: 0; z-index: 1; }
/* It opens: said at rest, also to a finger that cannot hover. At the end of the line, or behind the title where
   actions stand there. */
.ui-card__way { flex: none; margin-block: calc((var(--ui-leading-tight) * var(--ui-text-lg) - var(--ui-icon-sm)) / 2) 0; margin-inline-end: calc(-0.25 * var(--ui-icon-sm)); color: var(--ui-muted); }
/* The room is the link's, and the sign takes none: so it never stands alone in a line. */
.ui-card__title > .ui-card__link:has(+ .ui-card__way) { padding-inline-end: calc(var(--ui-icon-sm) + 0.125em); }
.ui-card__title > .ui-card__way { display: inline-block; margin: 0; margin-inline-start: calc(-1 * var(--ui-icon-sm)); vertical-align: calc((0.7em - var(--ui-icon-sm)) / 2); }
/* No weight, so a control that places itself keeps its place. A field with all that stands in its frame: "EUR". */
:where(.ui-card[data-link]) :deep(:where(a:not(.ui-card__link), button, .ui-control, input, select, textarea, summary, label, [tabindex])) { position: relative; z-index: 2; }
.ui-card[data-link] { transition: box-shadow var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease), background-color var(--ui-duration-fast) var(--ui-ease); }
/* It stays put under the pointer: a card that moves away from it flickers at its edge (D122). */
@media (hover: hover) {
  .ui-card:has(> .ui-card__link:hover, > .ui-card__header .ui-card__link:hover) { box-shadow: var(--ui-shadow-md); border-color: var(--ui-border-strong); }
  .ui-card__link:hover { text-decoration-line: underline; }
  .ui-card__words:has(.ui-card__link:hover) + .ui-card__way, .ui-card__link:hover + .ui-card__way { color: var(--ui-ink); }
}
.ui-card:has(> .ui-card__link:active, > .ui-card__header .ui-card__link:active) { transition: none; background: var(--ui-surface-2); }
/* Inside the edge: where cards touch, the neighbour would lie over a ring around this one. And 2px away from it:
   a look may draw the edge itself as strong and as dark as the ring. */
.ui-card__link:focus-visible { outline: none; }
.ui-card:has(> .ui-card__link:focus-visible, > .ui-card__header .ui-card__link:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: calc(-1 * var(--_line) - var(--ui-space-1)); }
/* The edge takes the band of the look: where both have the colour of ink, the ring beside it is seen better. */
.ui-card__link:focus-visible::after { box-shadow: var(--ui-focus-band); }
/* Over a picture it lies on a band of the card's own ground: on white paper the light ring of a dark look has 1.5:1. */
@container not style(--ui-card-link: section) {
  .ui-card:has(> .ui-card__media):has(.ui-card__link:focus-visible) { outline: none; }
  .ui-card:has(> .ui-card__media) .ui-card__link:focus-visible::after { border-radius: calc(var(--ui-radius-card) * var(--_box) - var(--_line)); outline: 2px solid var(--ui-focus); outline-offset: calc(-2px - var(--ui-space-1)); box-shadow: inset 0 0 0 var(--ui-space-2) var(--ui-card-ground); }
}

/* ---- a look without boxes (--ui-card-link: section): the rule says what the edge says elsewhere ---- */
@container style(--ui-card-link: section) {
  .ui-card[data-link] { --_box: 0; border-color: var(--ui-card-rule); }
  .ui-card:has(> .ui-card__link:is(:active, :focus-visible), > .ui-card__header .ui-card__link:is(:active, :focus-visible)) { background: transparent; border-color: var(--ui-accent); outline-offset: var(--ui-space-2); }
  @media (hover: hover) {
    .ui-card:has(> .ui-card__link:hover, > .ui-card__header .ui-card__link:hover) { box-shadow: none; border-color: var(--ui-accent); }
    .ui-card:hover > .ui-card__header .ui-card__way { color: var(--ui-link); }
  }
}
</style>
