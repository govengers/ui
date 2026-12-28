<script setup lang="ts">
// BrandPanel: a ground in the brand's colour that says whose product this is: the drawing of the
// look above, the name and one sentence below. The words have ground of their own, so no line runs
// through them, and the drawing is a tile, so it is sharp and whole in any size.
withDefaults(defineProps<{
  /** The product or the company, where there is no logo. */
  name?: string | undefined
  /** One sentence, large. */
  line?: string | undefined
  /** Small, under it: who helps, where you are. */
  note?: string | undefined
  /** The address of a picture in place of the drawing. */
  image?: string | undefined
  /** `band`: a strip over the form on a phone, the drawing behind the name. */
  shape?: 'panel' | 'band' | undefined
  /** No drawing: a ground for what stands in the slot. */
  plain?: boolean | undefined
}>(), { shape: 'panel' })
defineSlots<{ logo?: () => unknown; default?: () => unknown }>()
</script>

<template>
  <div class="ui-brand-panel" :data-shape="shape" :data-plain="plain || undefined">
    <img v-if="image && !plain" class="ui-brand-panel__art" :src="image" alt="">
    <div v-else-if="!plain" class="ui-brand-panel__art" aria-hidden="true"><div class="ui-brand-panel__drawing" /></div>
    <div class="ui-brand-panel__words">
      <div v-if="name || $slots.logo" class="ui-brand-panel__name ui-display"><slot name="logo">{{ name }}</slot></div>
      <p v-if="line" class="ui-brand-panel__line ui-display">{{ line }}</p>
      <slot />
      <p v-if="note" class="ui-brand-panel__note">{{ note }}</p>
    </div>
  </div>
</template>

<style scoped>
.ui-brand-panel {
  /* What stands on it and writes in ink writes in the ink of this ground. */
  --ui-ink: var(--ui-on-chrome);
  --ui-ink-2: var(--ui-on-chrome);
  --ui-muted: color-mix(in srgb, var(--ui-on-chrome) 76%, var(--ui-chrome));
  --ui-focus: var(--ui-on-chrome);
  container-type: inline-size;
  position: relative;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  width: 100%;
  min-height: 100%;
  overflow: hidden;
  background: var(--ui-chrome);
  color: var(--ui-on-chrome);
  print-color-adjust: exact;
}
.ui-brand-panel[data-plain] { grid-template-rows: auto; }

.ui-brand-panel__art { width: 100%; height: 100%; min-height: 0; object-fit: cover; }
/* A picture gives way to the words; it has no height of its own to insist on. */
img.ui-brand-panel__art { position: absolute; inset: 0; }
.ui-brand-panel:has(> img) > .ui-brand-panel__words { position: relative; grid-row: 2; background: var(--ui-chrome); }
/* A remnant of a drawing is none: it needs 3rem. */
div.ui-brand-panel__art { container-type: size; }
.ui-brand-panel__drawing { display: none; height: 100%; background: var(--ui-brand-mark); mask: var(--ui-brand-pattern); }
@container (min-height: 3rem) { .ui-brand-panel__drawing { display: block; } }

.ui-brand-panel__words { display: flex; flex-direction: column; gap: var(--ui-space-3); min-width: 0; padding: clamp(var(--ui-space-5), 7cqi, var(--ui-space-10)); }
.ui-brand-panel__name { font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); }
.ui-brand-panel__line { max-width: max(17ch, 70cqi); font-size: clamp(var(--ui-text-xl), 9cqi, var(--ui-text-3xl)); line-height: 1.05; text-wrap: balance; overflow-wrap: anywhere; }
.ui-brand-panel__note { margin-block-start: var(--ui-space-3); max-width: 45ch; font-size: var(--ui-text-sm); color: var(--ui-muted); }
.ui-brand-panel :deep(a) { color: inherit; }

/* A strip: the words at the start, the drawing goes on beside them. */
.ui-brand-panel[data-shape="band"] { grid-template: minmax(5rem, auto) / auto minmax(0, 1fr); min-height: 0; }
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__art { grid-area: 1 / 2; }
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { grid-area: 1 / 1; justify-content: center; gap: var(--ui-space-1); max-width: 75cqi; padding: var(--ui-space-4) var(--ui-space-5); }
.ui-brand-panel[data-shape="band"] .ui-brand-panel__line { font-size: var(--ui-text-sm); line-height: var(--ui-leading); font-family: var(--ui-font-sans); font-weight: var(--ui-weight-normal); letter-spacing: normal; }

@media (forced-colors: active) {
  .ui-brand-panel { border: 1px solid CanvasText; }
  .ui-brand-panel__drawing { forced-color-adjust: none; background: GrayText; }
}
</style>
