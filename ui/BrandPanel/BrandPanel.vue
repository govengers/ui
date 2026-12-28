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
  /** `band`: wider than high, the words at the start and the drawing beside them: a strip over the form on a phone, a notice across a page. */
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
/* The chrome of the theme that is on, as a colour: the words have the night's (color-scheme), and there the token would be another one. */
@property --_brand-ground { syntax: "<color>"; inherits: true; initial-value: transparent; }
.ui-brand-panel {
  --_brand-ground: var(--ui-chrome);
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
  background: var(--_brand-ground);
  color: var(--ui-on-chrome);
  print-color-adjust: exact;
}
.ui-brand-panel[data-plain] { grid-template-rows: auto; }

.ui-brand-panel__art { width: 100%; height: 100%; min-height: 0; object-fit: cover; }
/* A picture gives way to the words; it has no height of its own to insist on. */
img.ui-brand-panel__art { position: absolute; inset: 0; }
.ui-brand-panel:has(> img) > .ui-brand-panel__words { position: relative; grid-row: 2; background: var(--_brand-ground); }
/* A remnant of a drawing is none: it needs 3rem. */
div.ui-brand-panel__art { container-type: size; }
.ui-brand-panel__drawing { display: none; height: 100%; background: var(--ui-brand-mark); mask: var(--ui-brand-pattern); }
@container (min-height: 3rem) { .ui-brand-panel__drawing { display: block; } }

/* In two parts, each on a ground of its own with the corners of a card, for a look made of tiles. */
@container style(--ui-brand-parts: apart) {
  .ui-brand-panel:not([data-plain], [data-shape="band"]) {
    gap: var(--ui-sheet-inset);
    background: none;
    & > .ui-brand-panel__art { grid-row: 1 / 2; border-radius: var(--ui-radius-card); background: var(--_brand-ground); }
    & > .ui-brand-panel__words { grid-row: 2; border-radius: var(--ui-radius-card); background: var(--_brand-ground); }
  }
}

.ui-brand-panel__words {
  /* Where the chrome is dark in both themes, what stands on it takes the dark half of every token; what it
     lays under a row or a Button is mixed with this ground. */
  color-scheme: var(--ui-chrome-scheme);
  --ui-surface: color-mix(in srgb, var(--ui-on-chrome) 10%, transparent);
  --ui-surface-2: color-mix(in srgb, var(--ui-on-chrome) 14%, transparent);
  --ui-surface-3: color-mix(in srgb, var(--ui-on-chrome) 22%, transparent);
  --ui-button-ground: var(--ui-surface);
  --ui-button-hover: var(--ui-surface-2);
  --ui-button-press: var(--ui-surface-3);
  --ui-divider: color-mix(in srgb, var(--ui-on-chrome) 22%, transparent);
  --ui-table-rule: var(--ui-divider);
  --ui-border-strong: color-mix(in srgb, var(--ui-on-chrome) 56%, transparent);
  /* Its distance from the edge, for what wants to reach there: a list whose rows have a ground. */
  --ui-brand-p: clamp(var(--ui-space-5), 7cqi, var(--ui-space-10));
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3);
  min-width: 0;
  padding: var(--ui-brand-p);
}
.ui-brand-panel__name { font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); }
.ui-brand-panel__line { max-width: max(17ch, 70cqi); font-size: clamp(var(--ui-text-xl), 9cqi, var(--ui-text-3xl)); line-height: 1.05; text-wrap: balance; overflow-wrap: anywhere; }
.ui-brand-panel__note { margin-block-start: var(--ui-space-3); max-width: 45ch; font-size: var(--ui-text-sm); color: var(--ui-muted); text-wrap: balance; }
.ui-brand-panel :deep(a) { color: inherit; }

/* Wider than high: the words at the start, the drawing goes on beside them and comes out of the ground there,
   so that its edge is no line of its own; a look with solid marks cuts them off. */
.ui-brand-panel[data-shape="band"] { grid-template: minmax(5rem, auto) / auto minmax(0, 1fr); min-height: 0; }
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__art { grid-area: 1 / 2; }
.ui-brand-panel[data-shape="band"] > div.ui-brand-panel__art { mask: linear-gradient(to right, transparent, black var(--ui-brand-edge)); }
[dir="rtl"] .ui-brand-panel[data-shape="band"] > div.ui-brand-panel__art { mask-image: linear-gradient(to left, transparent, black var(--ui-brand-edge)); }
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { grid-area: 1 / 1; justify-content: center; }
/* Smaller there, more of it is seen. */
.ui-brand-panel[data-shape="band"] .ui-brand-panel__drawing { --_size: var(--ui-brand-band); width: calc(100% / var(--_size)); height: calc(100% / var(--_size)); scale: var(--_size); transform-origin: 0 0; }
[dir="rtl"] .ui-brand-panel[data-shape="band"] .ui-brand-panel__drawing { transform-origin: 100% 0; }
/* On a phone it is a strip, and the sentence is a line under the name. */
@container (max-width: 40rem) {
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__drawing { --_size: calc(var(--ui-brand-band) * var(--ui-brand-band)); }
  .ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { gap: var(--ui-space-1); max-width: 75cqi; padding: var(--ui-space-4) var(--ui-space-5); }
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__line { font-size: var(--ui-text-sm); line-height: var(--ui-leading); font-family: var(--ui-font-sans); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
}
@container (min-width: 40.01rem) {
  .ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { max-width: 58cqi; }
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__line { max-width: none; font-size: clamp(var(--ui-text-xl), 4cqi, var(--ui-text-3xl)); }
}

@media (forced-colors: active) {
  .ui-brand-panel, .ui-brand-panel__words { border: 1px solid CanvasText; }
  .ui-brand-panel__drawing { forced-color-adjust: none; background: GrayText; }
}
</style>
