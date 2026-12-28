<script setup lang="ts">
// RouteFace: a person on a route. The sign at the face says where they stand, in shape as well as in
// colour: a tick, an arrow back, a clock when it is late, a ring around whose turn it is. Without colour
// is who comes later; the one who asked has theirs.
import { computed } from 'vue'
import Avatar from '../../Avatar/Avatar.vue'
import Icon from '../../Icon/Icon.vue'
import type { IconName } from '../../Icon/icons'

const props = defineProps<{
  name: string
  src?: string | undefined
  state: 'asked' | 'approved' | 'sentBack' | 'waiting' | 'late' | 'next'
}>()

const sign = computed((): IconName | undefined => ({ approved: 'check', sentBack: 'undo-2', late: 'clock', waiting: undefined, asked: undefined, next: undefined } as const)[props.state])
</script>

<template>
  <span class="ui-route-face" :data-state="state">
    <span class="ui-route-face__ring" />
    <Avatar :name="name" :src="src" size="sm" aria-hidden="true" />
    <Transition name="ui-swap"><span v-if="sign" :key="sign" class="ui-route-face__sign"><Icon :name="sign" /></span></Transition>
  </span>
</template>

<style scoped>
.ui-route-face { position: relative; display: inline-grid; flex: none; border-radius: var(--ui-radius-pill); }
/* Whose turn it is; it does not change the size of the face. */
.ui-route-face__ring { position: absolute; inset: -0.1875rem; border: 2px solid var(--ui-accent); border-radius: inherit; opacity: 0; scale: calc(1 - var(--ui-motion) * 0.15); transition: opacity var(--ui-duration) var(--ui-ease-out), scale var(--ui-duration) var(--ui-ease-out), border-color var(--ui-duration-fast) var(--ui-ease); }
.ui-route-face:is([data-state="waiting"], [data-state="late"]) > .ui-route-face__ring { opacity: 1; scale: 1; }
.ui-route-face[data-state="late"] > .ui-route-face__ring { border-color: var(--ui-danger); }
.ui-route-face__sign {
  --ui-icon-md: 0.625rem;
  --ui-icon-stroke: 3;
  position: absolute;
  inset-block-end: -0.25rem;
  inset-inline-end: -0.3125rem;
  display: grid;
  place-items: center;
  width: 0.9375rem;
  height: 0.9375rem;
  border: 1px solid var(--ui-route-ground, var(--ui-surface));
  border-radius: var(--ui-radius-pill);
  background: var(--ui-success);
  color: var(--ui-surface);
}
.ui-route-face[data-state="sentBack"] > .ui-route-face__sign { background: var(--ui-warning); }
.ui-route-face[data-state="late"] > .ui-route-face__sign { background: var(--ui-danger); }
/* Not yet: without colour, and still a face on a hovered row. */
.ui-route-face[data-state="next"] :deep(.ui-avatar__initials) { background: var(--ui-surface-2); box-shadow: inset 0 0 0 1px var(--ui-track); color: var(--ui-muted); }
.ui-route-face[data-state="next"] :deep(.ui-avatar__image) { filter: grayscale(1); opacity: 0.6; }
</style>
