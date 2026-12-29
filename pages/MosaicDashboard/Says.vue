<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** The heading of a tile, one sentence in two parts: what is so, and what to know about it. */
export interface Sentence {
  says: string
  rest?: string | undefined
  /** The rest goes on in the same sentence; without it a full stop stands between them. */
  joins?: boolean | undefined
  /** The list that holds the same rows. */
  to?: RouteLocationRaw | undefined
  /** The rows the rest speaks of, where they are fewer. */
  restTo?: RouteLocationRaw | undefined
}
</script>

<script setup lang="ts">
// What is so stands in the ink and is the link to its list; what to know about it is muted.
import { RouterLink } from 'vue-router'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'

withDefaults(defineProps<{ sentence: Sentence; loading?: boolean | undefined; /** The heading of the page: large. */ leads?: boolean | undefined }>(), { loading: false, leads: false })
</script>

<template>
  <component :is="leads ? 'h1' : 'h2'" class="says" :data-leads="leads || undefined">
    <Skeleton v-if="loading" :lines="2" />
    <template v-else><RouterLink v-if="sentence.to" :to="sentence.to" class="says__so">{{ sentence.says }}</RouterLink><template v-else>{{ sentence.says }}</template>{{ sentence.joins ? '' : sentence.rest ? '.' : '' }}{{ sentence.rest ? ' ' : '' }}<span v-if="sentence.rest" class="says__rest"><RouterLink v-if="sentence.restTo" :to="sentence.restTo">{{ sentence.rest }}</RouterLink><template v-else>{{ sentence.rest }}</template></span></template>
  </component>
</template>

<style scoped>
.says { font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); letter-spacing: normal; word-spacing: 0.05em; text-wrap: pretty; overflow-wrap: anywhere; }
.says[data-leads] { font-size: clamp(var(--ui-text-xl), 5.5cqi, var(--ui-text-3xl)); line-height: 1.15; letter-spacing: var(--ui-tracking-display); word-spacing: normal; }
.says[data-leads] > .says__rest { display: block; text-wrap: balance; }
/* With nothing to do it is said once in large letters; what comes instead is read, not seen from afar. */
.says[data-leads]:not(:has(> .says__so)) > .says__rest { max-width: 36ch; margin-block-start: var(--ui-space-3); font-family: var(--ui-font-sans); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-normal); line-height: var(--ui-leading); letter-spacing: normal; }
.says__so { color: var(--ui-link-name); text-decoration-color: var(--ui-border-strong); text-decoration-thickness: max(1px, 0.04em); text-underline-offset: 0.18em; }
.says__rest { color: var(--ui-muted); }
.says__rest > a { color: inherit; text-decoration-color: var(--ui-border-strong); text-decoration-thickness: max(1px, 0.04em); text-underline-offset: 0.18em; }
@media (hover: hover) { .says__so:hover, .says__rest > a:hover { text-decoration-color: currentColor; } }
@media (pointer: coarse) {
  .says__so, .says__rest > a { padding-block: calc((var(--ui-touch-min) - 1em) / 2); }
  /* Two links in one sentence may stand one under the other: then each has its height for itself, and the first word
     stands where that of the other tiles does. */
  .says:has(.says__rest > a) { margin-block-start: calc((1lh - var(--ui-touch-min)) / 2); }
  .says:has(.says__rest > a) :is(.says__so, .says__rest > a) { display: inline-block; padding-block: calc((var(--ui-touch-min) - 1lh) / 2); }
}
</style>
