<script setup lang="ts">
// BrandPanel: a ground in the brand's colour that says whose product this is: the drawing of the
// look above, below it the name, which leads, and one sentence. The words have ground of their own, so
// no line runs through them, and the drawing is a tile, so it is sharp and whole in any size.
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  /** The product or the company, large: whoever arrives sees where she is. */
  name?: string | undefined
  /** One sentence under it. Without a name or a logo it leads: a notice. */
  line?: string | undefined
  /** Small, under it: who helps, where you are. */
  note?: string | undefined
  /** The address of a picture in place of the drawing. */
  image?: string | undefined
  /** What of it has to be seen when it is cut, as in `object-position`: "50% 80%". */
  imageAt?: string | undefined
  /** `band`: wider than high, the words at the start and the drawing beside them: a strip over the form on a phone, a notice across a page. */
  shape?: 'panel' | 'band' | undefined
  /** No drawing: a ground for what stands in the slot. */
  plain?: boolean | undefined
}>(), { shape: 'panel' })
const slots = defineSlots<{ logo?: () => unknown; default?: () => unknown }>()
const leads = computed(() => !props.name && !slots.logo)
/** More than two lines of a headline, three on a phone. */
const long = computed(() => (props.line?.length ?? 0) > 60)
/** The name of a company with its legal form: a size smaller it breaks once and not in the middle of each word. */
const wordy = computed(() => (props.name?.length ?? 0) > 24)
</script>

<template>
  <div class="ui-brand-panel" :data-shape="shape" :data-plain="plain || undefined">
    <div v-if="!plain" class="ui-brand-panel__art" aria-hidden="true"><img v-if="image" :src="image" alt="" :style="{ objectPosition: imageAt }"><div v-else class="ui-brand-panel__drawing" /></div>
    <div class="ui-brand-panel__words">
      <div v-if="name || $slots.logo" class="ui-brand-panel__name ui-display" :data-logo="$slots.logo ? '' : undefined" :data-long="(wordy && !$slots.logo) || undefined"><slot name="logo">{{ name }}</slot></div>
      <p v-if="line" class="ui-brand-panel__line" :class="{ 'ui-display': leads && !long }" :data-long="(leads && long) || undefined">{{ line }}</p>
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

/* It gives way to the words: neither a drawing nor a picture has a height of its own to insist on. */
.ui-brand-panel__art { container-type: size; min-height: 0; overflow: hidden; }
.ui-brand-panel__art img { display: block; width: 100%; height: 100%; object-fit: cover; }
/* A drawing with whole things in it gets smaller with its room, as far as its look lets it; the others are cut. A remnant is none: it needs 3rem. */
.ui-brand-panel__drawing { --_size: clamp(var(--ui-brand-small), tan(atan2(100cqb, 28rem)), 1); display: none; width: calc(100% / var(--_size)); height: calc(100% / var(--_size)); scale: var(--_size); transform-origin: 0 0; background: var(--ui-brand-mark); mask: var(--ui-brand-pattern), linear-gradient(transparent, transparent); }
[dir="rtl"] .ui-brand-panel__drawing { transform-origin: 100% 0; }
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
  /* A step more than a row takes: beside the filled one a fainter Button read as one that is not available. Mixed with the
     ground of the panel and not laid over that of the row, which took the contrast from its words under the pointer. */
  --ui-button-ground: color-mix(in srgb, var(--ui-on-chrome) 16%, var(--_brand-ground));
  --ui-button-hover: color-mix(in srgb, var(--ui-on-chrome) 20%, var(--_brand-ground));
  --ui-button-press: color-mix(in srgb, var(--ui-on-chrome) 24%, var(--_brand-ground));
  --ui-divider: color-mix(in srgb, var(--ui-on-chrome) 22%, transparent);
  --ui-table-rule: var(--ui-divider);
  --ui-border-strong: color-mix(in srgb, var(--ui-on-chrome) 56%, transparent);
  /* Its distance from the edge, for what wants to reach there: a list whose rows have a ground. */
  --ui-brand-p: clamp(var(--ui-space-5), 7cqi, var(--ui-space-10));
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2);
  min-width: 0;
  padding: var(--ui-brand-p);
  overflow-wrap: anywhere;
}
.ui-brand-panel__words > * { grid-column: var(--_column, auto); }
/* Whose product it is leads; what it is stands under it as text. */
.ui-brand-panel__name { font-size: clamp(var(--ui-text-xl), 9cqi, var(--ui-text-3xl)); line-height: 1.1; text-wrap: balance; }
.ui-brand-panel__name[data-long] { font-size: clamp(var(--ui-text-xl), 5cqi, var(--ui-text-2xl)); line-height: var(--ui-leading-tight); }
@supports (hyphenate-limit-chars: 14 5 5) { .ui-brand-panel__name { hyphens: auto; hyphenate-limit-chars: 14 5 5; } }
.ui-brand-panel__line { max-width: 34ch; font-size: var(--ui-text-lg); line-height: var(--ui-leading); text-wrap: balance; }
/* A logo has a size of its own; what is set in type beside it is no headline. */
.ui-brand-panel__name[data-logo] { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
.ui-brand-panel__name > :slotted(:is(img, svg)) { max-inline-size: 100%; }
/* A notice: the sentence is all there is to say. Set large it is read at a glance; a longer one is read as text. */
.ui-brand-panel__line:first-child { max-width: 24ch; font-size: clamp(var(--ui-text-xl), 7cqi, var(--ui-text-2xl)); line-height: var(--ui-leading-tight); }
.ui-brand-panel__line[data-long]:first-child { max-width: 34ch; font-size: var(--ui-text-lg); line-height: var(--ui-leading); text-wrap: pretty; }
.ui-brand-panel__note { margin-block-start: var(--ui-space-3); max-width: 45ch; font-size: var(--ui-text-sm); color: var(--ui-muted); text-wrap: balance; }
.ui-brand-panel :deep(a) { color: inherit; }

/* Wider than high: the words at the start, the drawing beside them. */
.ui-brand-panel[data-shape="band"] { grid-template: minmax(5rem, auto) / auto minmax(0, 1fr); min-height: 0; }
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__art { grid-area: 1 / 2; }
/* A picture is no wider than one is that shows something: cut to a strip it has neither heads nor feet. */
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__art:has(> img) { justify-self: end; height: 100%; max-width: 100%; aspect-ratio: 5 / 2; }
.ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { grid-area: 1 / 1; justify-content: center; }
/* On a phone it is a strip, and the sentence is a line under the name. */
@container (max-width: 40rem) {
  .ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { gap: var(--ui-space-1); max-width: 75cqi; padding: var(--ui-space-4) var(--ui-space-5); }
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__name { font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); }
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__line:not(:first-child) { font-size: var(--ui-text-sm); }
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__line:first-child { font-size: var(--ui-text-lg); }
}
@container (min-width: 40.01rem) {
  .ui-brand-panel[data-shape="band"] > .ui-brand-panel__words { max-width: 58cqi; }
  .ui-brand-panel[data-shape="band"] .ui-brand-panel__name:not([data-logo]) { font-size: clamp(var(--ui-text-xl), 4cqi, var(--ui-text-3xl)); }
}

/* A look without a drawing: its words have the whole ground and stand together at half its height, beside the middle of the form. */
@container style(--ui-brand-pattern: none) {
  .ui-brand-panel:has(> .ui-brand-panel__art > .ui-brand-panel__drawing) {
    grid-template: auto / 100%;
    & > .ui-brand-panel__art { display: none; }
    & > .ui-brand-panel__words { grid-area: 1 / 1; }
    &:not([data-shape="band"]) > .ui-brand-panel__words { justify-content: center; }
  }
}
/* In a band across the page there is no height for that, but width. */
@container style(--ui-brand-pattern: none) and (min-width: 40.01rem) {
  .ui-brand-panel[data-shape="band"]:has(> .ui-brand-panel__art > .ui-brand-panel__drawing) > .ui-brand-panel__words:has(> .ui-brand-panel__note) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--ui-brand-p);
    align-items: baseline;
    max-width: none;
    --_column: 1;
    & > .ui-brand-panel__note { grid-area: 1 / 2; margin: 0; }
  }
}

/* What stands back in a row does not on the ground it has under the pointer. */
@media (hover: hover) { .ui-brand-panel__words :deep(.ui-item:hover) { --ui-muted: var(--ui-on-chrome); } }
.ui-brand-panel__words :deep(.ui-item:active) { --ui-muted: var(--ui-on-chrome); }

@media (forced-colors: active) {
  .ui-brand-panel, .ui-brand-panel__words { border: 1px solid CanvasText; }
  .ui-brand-panel__drawing { forced-color-adjust: none; background: GrayText; }
}
</style>
