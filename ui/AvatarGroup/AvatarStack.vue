<script setup lang="ts">
// The discs of an AvatarGroup, one over the other, and the number of those that found no room. The gap
// is cut out of the lower disc, so it is right on every ground, and its letters stand in the middle of
// what is left. Decoration: the group around it says the names.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../Avatar/Avatar.vue'
import { formatNumber } from '../format'
import type { AvatarPerson, AvatarSize } from './people'

const props = defineProps<{ people: readonly AvatarPerson[]; more: number; size: AvatarSize }>()
const { locale } = useI18n()

/** The form of what lies over this one. */
const next = computed(() => props.people.map((_, index) => {
  const after = props.people[index + 1]
  return after ? (!after.kind || after.kind === 'person' ? 'round' : 'square') : props.more > 0 ? 'round' : undefined
}))
</script>

<template>
  <span class="ui-avatar-stack" :data-size="size" aria-hidden="true">
    <span v-for="({ id, name, src, kind, icon }, index) in people" :key="id ?? `${name}-${index}`" class="ui-avatar-stack__one" :data-next="next[index]">
      <Avatar :name :src :kind :icon :size />
    </span>
    <span v-if="more > 0" class="ui-avatar-stack__more" dir="ltr">+{{ formatNumber(more, locale) }}</span>
  </span>
</template>

<style scoped>
.ui-avatar-stack { --_size: 1.75rem; --_over: 0.1875rem; display: inline-flex; font-size: var(--ui-text-xs); }
.ui-avatar-stack[data-size="xs"] { --_size: 1.25rem; --_over: 0.1875rem; }
.ui-avatar-stack[data-size="md"] { --_size: 2.5rem; --_over: 0.5rem; font-size: var(--ui-text-sm); }
.ui-avatar-stack[data-size="lg"] { --_size: 3.5rem; --_over: 0.75rem; font-size: var(--ui-text-lg); }

.ui-avatar-stack__one { display: inline-flex; flex: none; }
.ui-avatar-stack__one:not(:last-child) { margin-inline-end: calc(var(--_over) * -1); }

/* The circle of the next disc and 2px around it, taken out of this one; before a square a straight cut. */
.ui-avatar-stack__one[data-next] {
  --ui-avatar-covered: calc(var(--_over) + 2px);
  --_side: right;
  --_centre: calc(100% + var(--_size) / 2 - var(--_over));
  --_cut: calc(var(--_size) / 2 + 2px);
  mask-image: radial-gradient(circle at var(--_centre) 50%, transparent var(--_cut), black calc(var(--_cut) + 0.03rem));
}
.ui-avatar-stack__one[data-next="square"] { mask-image: linear-gradient(to var(--_side), black calc(100% - var(--_over) - 2px), transparent 0); }
[dir="rtl"] .ui-avatar-stack__one[data-next] { --_side: left; --_centre: calc(var(--_over) - var(--_size) / 2); }

/* As wide as its number, and round as long as that fits. */
.ui-avatar-stack__more {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  min-width: var(--_size);
  height: var(--_size);
  padding-inline: 0.25em;
  border-radius: var(--ui-radius-pill);
  background: color-mix(in srgb, currentColor 8%, transparent);
  font-weight: var(--ui-weight-medium);
  font-variant-numeric: lining-nums tabular-nums;
  line-height: 1;
}
@media (forced-colors: active) { .ui-avatar-stack__more { border: var(--ui-border-width) solid CanvasText; } }
</style>
