<script setup lang="ts">
// Banner: a notice that stands as long as its cause does: what happened, what to do, one Button. In
// the page, a card or a dialog it is a quiet tinted block; `wide` it goes from edge to edge under the
// top bar. When it comes into a page that stands already, by `open` or by a `v-if`, what stands below
// slides down; by `open` it slides back up too. The focus that was in it goes on to what follows.
// Variants are attributes (D41).
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { handFocusOn } from '../focus'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'

type Variant = 'info' | 'warning' | 'danger' | 'success'

const props = withDefaults(defineProps<{
  variant?: Variant | undefined
  /** What happened, in a few words; the default slot then says what it means and what to do. */
  title?: string | undefined
  icon?: IconName | undefined
  /** A close button: sets `open` to false and emits `dismiss`. */
  dismissible?: boolean | undefined
  /** From edge to edge, without corners: in the shell's `banners`. */
  wide?: boolean | undefined
  /** How it is read out when it comes: `assertive` interrupts, `off` for one that is there from the start. */
  live?: 'polite' | 'assertive' | 'off' | undefined
}>(), { variant: 'info' })

const open = defineModel<boolean>('open', { default: true })
const emit = defineEmits<{ dismiss: [] }>()
const { t } = useI18n()

const signs: Record<Variant, IconName> = { info: 'info', warning: 'triangle-exclamation-point', danger: 'circle-exclamation-point', success: 'circle-check' }
const role = computed(() => ({ polite: 'status', assertive: 'alert', off: undefined })[props.live ?? (props.variant === 'danger' ? 'assertive' : 'polite')])

const root = useTemplateRef<HTMLElement>('root')
/** Made by a `v-if` in a page that stands already: it comes. One that is there with the page does not. */
const late = getCurrentInstance()!.parent?.isMounted ?? false
/** The space its parent keeps to the next thing goes with it, or the page would jump by that at the end. */
function measure(): void {
  const gap = root.value?.parentElement && getComputedStyle(root.value.parentElement).rowGap
  root.value?.style.setProperty('--_gap', gap && gap !== 'normal' ? gap : '0px')
}

// Before its first picture: while it was made it had no parent yet.
if (late) onMounted(measure)

/** The focus was in it, on its X or on "Try again": what follows takes it. */
function leave(fold: Element): void {
  measure()
  const go = handFocusOn(root.value)
  // Nothing in it can be pressed any more while it closes.
  fold.setAttribute('inert', '')
  // What follows may only now be told that the notice is gone.
  if (go) void nextTick(go)
}
/** The page took it away itself, with a `v-if`. */
onBeforeUnmount(() => {
  const go = handFocusOn(root.value)
  if (go) void nextTick(go)
})

function dismiss(): void {
  open.value = false
  emit('dismiss')
}
</script>

<template>
  <div ref="root" class="ui-banner" :data-variant="variant" :data-wide="wide || undefined" :role="role">
    <Transition name="ui-banner" :appear="late" @before-enter="measure" @before-leave="leave">
      <div v-if="open" class="ui-banner__fold">
        <div class="ui-banner__clip">
          <div class="ui-banner__box">
            <Icon :name="icon ?? signs[variant]" class="ui-banner__icon" />
            <div class="ui-banner__body">
              <div class="ui-banner__text"><strong v-if="title" class="ui-banner__title">{{ title }}</strong><div v-if="$slots.default"><slot /></div></div>
              <!-- Off: a Button that turns while it is tried again is nothing to read out. -->
              <div v-if="$slots.action" class="ui-banner__action" aria-live="off"><slot name="action" /></div>
            </div>
            <Button v-if="dismissible" class="ui-banner__close" variant="ghost" size="sm" :label="t('ui.close')" @click="dismiss">
              <template #icon><Icon name="x" /></template>
            </Button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ui-banner { --_tint: calc(1 - var(--ui-banner-lit)); --_line: calc(var(--ui-leading) * var(--ui-text-sm)); font-size: var(--ui-text-sm); line-height: var(--ui-leading); transition: margin-block-end var(--ui-duration-move) var(--ui-ease); }
/* Closed it keeps no place, not even the gap of its parent, but stays there: a region that was there
   before its words came is the one that is read out. */
.ui-banner:empty { position: absolute; }
.ui-banner__fold { display: grid; grid-template-rows: 1fr; }
.ui-banner__clip { min-width: 0; min-height: 0; }

/* Mixed into the ground it lies on, a card or the page: the soft tones are mixed into the card's, and on
   a grey or a beige page that is the colour of the page. */
.ui-banner[data-variant="info"] { --_sign: var(--ui-info-ink); --_ground: light-dark(color-mix(in srgb, var(--ui-info) calc(12% * var(--_tint)), transparent), color-mix(in srgb, var(--ui-info) calc(20% * var(--_tint)), transparent)); }
.ui-banner[data-variant="success"] { --_sign: var(--ui-success-ink); --_ground: light-dark(color-mix(in srgb, var(--ui-success) calc(15% * var(--_tint)), transparent), color-mix(in srgb, var(--ui-success) calc(18% * var(--_tint)), transparent)); }
.ui-banner[data-variant="warning"] { --_sign: var(--ui-warning-ink); --_ground: color-mix(in srgb, var(--ui-banner-warning) calc(100% * var(--_tint)), transparent); }
.ui-banner[data-variant="danger"] { --_sign: var(--ui-danger); --_ground: color-mix(in srgb, var(--ui-banner-danger) calc(100% * var(--_tint)), transparent); }

.ui-banner__box {
  color-scheme: var(--ui-banner-scheme);
  --ui-focus: var(--ui-ink);
  /* A Button is higher than a line of words: so far it reaches over the line it stands beside. */
  --_raise: calc((var(--_line) - var(--ui-control-h-sm)) / 2);
  display: flex;
  align-items: flex-start;
  gap: var(--ui-space-3);
  /* Above a Button there is still some ground, also above a big one for a finger. */
  padding: max(var(--ui-space-3), 0.375rem - var(--_raise)) var(--ui-space-4);
  /* Seen in forced colours only, where the ground is not. */
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-control);
  background: linear-gradient(var(--_ground), var(--_ground)) var(--ui-banner-ground);
  color: var(--ui-ink);
}
/* It can stick over the page, which must not show through. */
.ui-banner[data-wide] .ui-banner__box { padding-inline: var(--ui-page-p); border-width: 0 0 var(--ui-border-width); border-radius: 0; background: linear-gradient(var(--_ground), var(--_ground)), linear-gradient(var(--ui-banner-ground), var(--ui-banner-ground)) var(--ui-bg); }

/* The words are ink, the ground and the sign say how bad it is. Sign and X stand on the first line, the
   Button in the middle of the words. */
.ui-banner__icon { flex: none; margin-block-start: calc((var(--_line) - var(--ui-icon-md)) / 2); color: var(--_sign); }
/* The gap between two lines makes up for what the Button reaches over the one it stands in. */
.ui-banner__body { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: calc(var(--ui-space-3) - var(--_raise)) var(--ui-space-4); }
/* Percentages of the body's width: under 28rem --_narrow is huge, over it below any length. So the words
   take the whole line there and the Button goes under them. No container query: that would let the
   banner shrink to nothing in a box as wide as its content. */
.ui-banner__text, .ui-banner__action { --_narrow: calc((28rem - 100%) * 999); }
.ui-banner__text { flex: 1 1 clamp(12rem, var(--_narrow), 100%); min-width: 0; max-width: 46rem; overflow-wrap: break-word; text-wrap: pretty; }
.ui-banner__title { display: block; color: color-mix(in srgb, var(--_sign) calc(100% * var(--ui-banner-lit)), var(--ui-ink)); font-weight: var(--ui-weight-semibold); }
.ui-banner__action { flex: none; max-width: 100%; display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block: var(--_raise) clamp(var(--_raise), var(--_narrow), 0px); }
/* A long word in another language takes a second line, it does not run out of the block. */
.ui-banner__action > :slotted(.ui-button) { flex-shrink: 1; min-width: 0; padding-block: calc(var(--ui-space-1) / 2); overflow-wrap: anywhere; white-space: normal; }
.ui-banner__close {
  --ui-button-ghost-ink: var(--ui-ink-2);
  --ui-surface-2: color-mix(in srgb, var(--ui-ink) 10%, transparent);
  --ui-surface-3: color-mix(in srgb, var(--ui-ink) 18%, transparent);
  --ui-button-hover: var(--ui-surface-2);
  --ui-button-press: var(--ui-surface-3);
  margin-block: var(--_raise);
  /* Its sign ends on the edge of the words. */
  margin-inline-end: calc((var(--ui-icon-sm) - var(--ui-control-h-sm)) / 2);
}

/* On paper there is no ground, and nothing to press: a line around it, dark words on white. */
@media print {
  .ui-banner .ui-banner__box, .ui-banner[data-wide] .ui-banner__box { color-scheme: light; background: none; color: var(--ui-on-paper); border: var(--ui-border-width) solid var(--ui-border-strong); }
  .ui-banner__action, .ui-banner__close { display: none; }
}

/* It makes room and gives it back, so nobody loses the line they are reading. */
.ui-banner-enter-active, .ui-banner-leave-active { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-banner-enter-from, .ui-banner-leave-to { grid-template-rows: 0fr; opacity: 0; }
.ui-banner:has(> .ui-banner-enter-from), .ui-banner:has(> .ui-banner-leave-to) { margin-block-end: calc(-1 * var(--_gap, 0px)); }
.ui-banner:has(> .ui-banner-enter-from) { transition: none; }
.ui-banner-enter-active > .ui-banner__clip, .ui-banner-leave-active > .ui-banner__clip { overflow: hidden; }
</style>
