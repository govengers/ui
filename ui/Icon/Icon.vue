<script setup lang="ts">
// Icon: one inline SVG from the curated Lucide set in icons.ts (D43). Decorative by default; give it
// a label when it is the only content of a control.
import { computed, watchEffect } from 'vue'
import { drawing, icons, type IconName } from './icons'

const props = withDefaults(defineProps<{
  name: IconName
  size?: 'sm' | 'md' | 'lg' | undefined
  label?: string | undefined
  /** Turns while something runs: only for round ones, `loader-circle` and `refresh-cw`. */
  busy?: boolean | undefined
}>(), { size: 'md' })

/** A dashed box with a cross: what a name without a drawing shows in development, in the danger colour. */
const missing = '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="m9 9 6 6"/><path d="m15 9-6 6"/>'
const markup = computed(() => drawing(props.name))
/** On and back in the line of reading, and the pane at its start or end. */
const way = computed(() => /^(arrow|chevrons?|panel)-(left|right)$/.test(props.name) || props.name === 'log-out')
if (import.meta.env.DEV) watchEffect(() => {
  if (markup.value !== undefined) return
  const parts = String(props.name).split('-')
  const near = Object.keys(icons).filter(name => name.split('-').some(part => parts.includes(part)))
  console.error(`Icon: no icon "${props.name}".${near.length > 0 ? ` Close to it: ${near.join(', ')}.` : ''} All names: ui/Icon/Icon.md`)
})
const dev = import.meta.env.DEV
</script>

<template>
  <svg
    class="ui-icon"
    :data-size="size"
    :data-busy="busy || undefined"
    :data-way="way || undefined"
    :data-missing="(dev && markup === undefined) || undefined"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
    v-html="markup ?? (dev ? missing : '')"
  />
</template>

<style scoped>
/* The line keeps its weight for the eye, not its pixels: at 16px a line of 1.75 fills the gaps of a
   cog, a line that shrinks with the icon is a hair. It goes half of the way: from 1.75 at 24px to
   1.6 at 20px and 1.46 at 16px, times what a look sets. non-scaling-stroke draws it in screen units.
   A parent whose text is small gives its icons the small size: --ui-icon-md: var(--ui-icon-sm). */
.ui-icon {
  --_size: var(--ui-icon-md);
  display: inline-block;
  flex: none;
  width: var(--_size);
  height: var(--_size);
  /* Beside text without flex: the middle of the icon on the middle of a capital letter. */
  vertical-align: calc((1cap - var(--_size)) / 2);
  stroke-width: calc(var(--ui-icon-stroke) * (0.03125rem + var(--_size) / 48));
}
.ui-icon[data-size="sm"] { --_size: var(--ui-icon-sm); }
.ui-icon[data-size="lg"] { --_size: var(--ui-icon-lg); }
.ui-icon[data-missing] { color: var(--ui-danger); }
.ui-icon :deep(*) { vector-effect: non-scaling-stroke; }
/* Where one reads from right to left, on points to the left. Turned and not mirrored, which is the same for
   these drawings, and without weight: a chevron that turns down when it opens writes its own `rotate` over it. */
:where([dir="rtl"] .ui-icon[data-way]) { rotate: 180deg; }
:where([dir="rtl"] [dir="ltr"] .ui-icon[data-way]) { rotate: none; }
/* A dot is a circle of radius 1: filled, so a thin line leaves no hole in it. */
.ui-icon :deep(circle[r="1"]) { fill: currentColor; }

/* Still where nothing moves (--ui-moves is 0), by the system's setting or by the person's own in the application. */
.ui-icon[data-busy] { animation: ui-icon-turn 0.8s linear infinite; }
@keyframes ui-icon-turn { to { rotate: calc(var(--ui-moves) * 1turn); } }
</style>
