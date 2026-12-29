<script lang="ts">
/** A page is on the screen already: the next one is an arrival. */
let seen = false
</script>

<script setup lang="ts">
// Page: the content column of every page (D32). The root carries the page's data-page (D23), passed
// through from the page component. Its width follows what stands on it; `page` and `content` have the same
// left edge. A page that takes the place of another one fades in, the first one stands at once.
import { onMounted } from 'vue'

withDefaults(defineProps<{
  /**
   * content: forms, settings, text. page: lists, records, dashboards. full: as wide as the screen.
   * fill: as high as the screen too, its panes scroll instead of the page.
   */
  width?: 'content' | 'page' | 'full' | 'fill' | undefined
}>(), { width: 'page' })

const arrives = seen
onMounted(() => setTimeout(() => { seen = true }))
</script>

<template>
  <div class="ui-page" :data-width="width" :data-arrives="arrives || undefined">
    <slot />
  </div>
</template>

<style scoped>
.ui-page {
  /* Its own name for it: a child that calls the same thing --_top would close a circle, and both were void. */
  --_page-top: var(--ui-sticky-top);
  width: 100%;
  margin: 0 auto;
  padding: var(--ui-page-p);
  display: flex;
  flex-direction: column;
  gap: var(--ui-page-p);
}
.ui-page:is([data-width="page"], [data-width="content"]) { max-width: calc(var(--ui-page-max) + 2 * var(--ui-page-p)); }
/* Narrower at its end alone, so a form begins where the list before it began. 100% is what stands around the
   page: on a wide screen that is more than the page. */
.ui-page { --_whole: min(100%, var(--ui-page-max) + 2 * var(--ui-page-p)); }
.ui-page[data-width="content"] { padding-inline-end: max(var(--ui-page-p), calc(var(--_whole) - var(--ui-content-max) - var(--ui-page-p))); }

/* The page itself does not scroll: what stands last takes the height that is left, and what sticks
   inside a pane sticks to the pane. A dialog, a popover or something hidden after it does not stand in the page. As high
   as what it stands in: a column gives it the room that is left, a box its height. On a phone on its side, or at 300
   percent, nothing would be left under its head: there the last one keeps 14rem and the page scrolls after all. */
.ui-page[data-width="fill"] { --_page-top: 0px; --ui-sticky-bottom: 0px; flex: 1; height: 100%; min-height: 0; overflow: hidden auto; }
.ui-page[data-width="fill"] > :nth-last-child(1 of :not(dialog, [popover], [hidden])) { flex: 1; min-height: min(14rem, 100%); }

/* What sticks in the page stops under PageHeader's bar. */
.ui-page { --_page-stop: var(--_page-top); }
.ui-page > * { --ui-sticky-top: var(--_page-stop); }
.ui-page:has(> .ui-page-bar) { --_page-stop: max(var(--_page-top), calc(var(--ui-pagebar-top, var(--_page-top)) + var(--ui-pagebar-h))); }

/* The head of a page in its margin, in a look that wishes it there (--ui-header-place) and a shell with the room
   (AppShell.css): the page keeps the margin free. PageHeader.vue has the other half of this. */
@container style(--ui-page-head: beside) {
  .ui-page:is([data-width="page"], [data-width="content"]):has(> .ui-page-header) {
    --_margin: calc(var(--ui-header-w) + var(--ui-space-10));
    /* The title never scrolls away, so there is no bar for it. */
    --ui-pagebar-h: 0px;
    padding-inline-start: calc(var(--ui-page-p) + var(--_margin));
  }
  .ui-page[data-width="content"]:has(> .ui-page-header) { padding-inline-end: max(var(--ui-page-p), calc(var(--_whole) - var(--ui-page-p) - var(--_margin) - var(--ui-content-max))); }
}

/* It is there and can be pressed from the first moment, only its paint comes in. */
.ui-page[data-arrives] { animation: ui-page-arrive var(--ui-duration-fast) var(--ui-ease-out) backwards; }
/* Half of it is there in the first frame: from nothing the ground alone would be seen between two pages. */
@keyframes ui-page-arrive { from { opacity: 0.5; } }
/* What fades is a layer of its own: a pane that covers a phone would lie behind the bars of the shell until it ends.
   Without a duration it is over at once, and does not begin again when the pane has gone, as it would after "none". */
.ui-page[data-arrives]:has([data-covers]) { animation-duration: 0s; }

/* On paper the sheet has a margin of its own. */
@media print { .ui-page[data-width] { max-width: none; height: auto; padding: 0; overflow: visible; } }
</style>

<style src="./panes.css"></style>
