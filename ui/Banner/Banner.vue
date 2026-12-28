<script setup lang="ts">
// Banner: a notice that stands as long as its cause does: what happened, what to do, one Button. In
// the page, a card or a dialog it is a quiet tinted block; `wide` it goes from edge to edge under the
// top bar. It comes and goes by `open`: what stands below slides, and the focus that was in it goes on
// to what follows. Variants are attributes (D41).
import { computed, nextTick, onBeforeUnmount, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { rememberFocus } from '../focus'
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
/** The space its parent keeps to the next thing goes with it, or the page would jump by that at the end. */
function measure(): void {
  const gap = root.value?.parentElement && getComputedStyle(root.value.parentElement).rowGap
  root.value?.style.setProperty('--_gap', gap && gap !== 'normal' ? gap : '0px')
}

/** The focus was in it (on its X, on "Try again"): what follows takes it. Not on a touch screen, where the keyboard would open over the page. */
function handOn(part: HTMLElement | null): (() => void) | undefined {
  return part?.contains(document.activeElement) && !matchMedia('(pointer: coarse)').matches ? rememberFocus(part) : undefined
}
function leave(fold: Element): void {
  measure()
  const go = handOn(fold as HTMLElement)
  // Nothing in it can be pressed any more while it closes.
  fold.setAttribute('inert', '')
  go?.()
}
/** The page took it away itself, with a `v-if`. */
onBeforeUnmount(() => {
  const go = handOn(root.value)
  if (go) void nextTick(go)
})

function dismiss(): void {
  open.value = false
  emit('dismiss')
}
</script>

<template>
  <div ref="root" class="ui-banner" :data-variant="variant" :data-wide="wide || undefined" :role="role">
    <Transition name="ui-banner" @before-enter="measure" @before-leave="leave">
      <div v-if="open" class="ui-banner__fold">
        <div class="ui-banner__clip">
          <div class="ui-banner__box">
            <Icon :name="icon ?? signs[variant]" class="ui-banner__icon" />
            <div class="ui-banner__body">
              <div class="ui-banner__text"><strong v-if="title" class="ui-banner__title">{{ title }}</strong><div v-if="$slots.default"><slot /></div></div>
              <div v-if="$slots.action" class="ui-banner__action"><slot name="action" /></div>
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
.ui-banner { font-size: var(--ui-text-sm); transition: margin-block-end var(--ui-duration-move) var(--ui-ease); }
/* Closed it keeps no place, not even the gap of its parent, but stays there: a region that was there
   before its words came is the one that is read out. */
.ui-banner:empty { position: absolute; }
.ui-banner__fold { display: grid; grid-template-rows: 1fr; }
.ui-banner__clip { min-width: 0; min-height: 0; }

.ui-banner[data-variant="info"] .ui-banner__box { background: var(--ui-info-soft); }
.ui-banner[data-variant="info"] .ui-banner__icon { color: var(--ui-info); }
.ui-banner[data-variant="warning"] .ui-banner__box { background: var(--ui-warning-soft); }
.ui-banner[data-variant="warning"] .ui-banner__icon { color: var(--ui-warning); }
.ui-banner[data-variant="danger"] .ui-banner__box { background: var(--ui-danger-soft); }
.ui-banner[data-variant="danger"] .ui-banner__icon { color: var(--ui-danger); }
.ui-banner[data-variant="success"] .ui-banner__box { background: var(--ui-success-soft); }
.ui-banner[data-variant="success"] .ui-banner__icon { color: var(--ui-success); }

.ui-banner__box {
  --ui-focus: var(--ui-ink);
  display: flex;
  align-items: flex-start;
  gap: var(--ui-space-3);
  padding: var(--ui-space-3) var(--ui-space-4);
  /* Seen in forced colours only, where the ground is not. */
  border: var(--ui-border-width) solid transparent;
  border-radius: var(--ui-radius-control);
  color: var(--ui-ink);
  transition: background-color var(--ui-duration-fast) var(--ui-ease);
}
.ui-banner[data-wide] .ui-banner__box { padding-inline: var(--ui-page-p); border-width: 0 0 var(--ui-border-width); border-radius: 0; }

/* The words are ink, the ground and the sign say how bad it is. Sign, Button and X stand on the first
   line, however many there are. */
.ui-banner__icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-md)) / 2); }
.ui-banner__body { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: var(--ui-space-3) var(--ui-space-4); }
/* Percentages of the body's width: under 28rem --_narrow is huge, over it below any length. So the words
   take the whole line there and the Button goes under them. No container query: that would let the
   banner shrink to nothing in a box as wide as its content. */
.ui-banner__text, .ui-banner__action { --_narrow: calc((28rem - 100%) * 999); --_raise: calc((1lh - var(--ui-control-h-sm)) / 2); }
.ui-banner__text { flex: 1 1 clamp(12rem, var(--_narrow), 100%); min-width: 0; max-width: 46rem; overflow-wrap: break-word; text-wrap: pretty; }
.ui-banner__title { display: block; font-weight: var(--ui-weight-semibold); }
.ui-banner__action { flex: none; max-width: 100%; display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block: clamp(var(--_raise), var(--_narrow), 0px); }
.ui-banner__close {
  --ui-button-ghost-ink: var(--ui-ink-2);
  --ui-surface-2: color-mix(in srgb, var(--ui-ink) 10%, transparent);
  --ui-surface-3: color-mix(in srgb, var(--ui-ink) 18%, transparent);
  margin-block: calc((1lh - var(--ui-control-h-sm)) / 2);
  margin-inline-end: calc(-1 * var(--ui-space-2));
}

/* It makes room and gives it back, so nobody loses the line they are reading. */
.ui-banner-enter-active, .ui-banner-leave-active { transition: grid-template-rows var(--ui-duration-move) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease-out); }
.ui-banner-enter-from, .ui-banner-leave-to { grid-template-rows: 0fr; opacity: 0; }
.ui-banner:has(> .ui-banner-enter-from), .ui-banner:has(> .ui-banner-leave-to) { margin-block-end: calc(-1 * var(--_gap, 0px)); }
.ui-banner:has(> .ui-banner-enter-from) { transition: none; }
.ui-banner-enter-active > .ui-banner__clip, .ui-banner-leave-active > .ui-banner__clip { overflow: hidden; }
</style>
