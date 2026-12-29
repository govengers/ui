<script setup lang="ts">
// Steps: what is behind one, where one is and what comes, as segments of one bar with their names.
// Without room for the names it is one line, the bar with the current name, that opens into a list and
// names what is wrong elsewhere. `list` is that list alone, for the side of a form.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { useFit } from '../fit'
import type { Step } from './steps'

const props = defineProps<{
  steps: readonly Step[]
  /** What the steps belong to: "Steps", "Status of the order". */
  label: string
  /** The bar and the current name only, nothing to open: the row of a table. */
  compact?: boolean | undefined
  /** One under the other, each with its sign: at the side of what they belong to. */
  list?: boolean | undefined
}>()
const emit = defineEmits<{
  /** An `open` step was pressed. */
  go: [key: string]
}>()

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)
/** A name needs about 7.5rem to stand in two lines at most. */
const fits = useFit(root, (box) => {
  const name = 7.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)
  return box.clientWidth > 0 ? { widths: props.steps.map(() => name), room: box.clientWidth, gap: 8 } : undefined
})
const narrow = computed(() => !props.list && (props.compact || fits.value < props.steps.length))
const unfolded = ref(false)

const at = computed(() => props.steps.findIndex(({ state }) => state === 'current'))
const here = computed(() => props.steps[at.value] ?? props.steps.filter(({ state }) => state === 'done').at(-1) ?? props.steps[0])
const signs = { done: 'check', current: 'circle-dot', upcoming: 'circle', failed: 'circle-exclamation-point', skipped: 'minus' } as const
const words = { done: 'ui.done', failed: 'ui.failed', skipped: 'ui.skipped' } as const
const said = (step: Step): string => (step.state in words ? `, ${t(words[step.state as keyof typeof words])}` : '')
/** Looked at elsewhere than here, a red segment alone says nothing. */
const wrong = computed(() => props.steps.filter(({ state }) => state === 'failed'))
/** One that says more than "here" (paid, cancelled) needs no number. */
const position = computed(() => (at.value < 0 || here.value?.tone ? '' : t('ui.positionOf', { n: at.value + 1, total: props.steps.length })))

function go(step: Step): void {
  // The list folds up with the pressed line in it; a page that opens the step takes the focus there.
  if (unfolded.value) void focus()
  unfolded.value = false
  emit('go', step.key)
}
/** To the step one is on now, for a press whose Button is gone. */
async function focus(): Promise<void> {
  await nextTick()
  root.value?.querySelector<HTMLElement>('button.ui-steps__brief, [aria-current="step"]')?.focus({ preventScroll: true })
}
defineExpose({ focus })
</script>

<template>
  <div ref="root" class="ui-steps" :data-narrow="narrow || undefined" :role="compact ? 'img' : undefined" :aria-label="compact ? [`${label}: ${here?.label}`, position, ...wrong.map((step) => step.label + said(step))].filter(Boolean).join(', ') : undefined">
    <component
      :is="compact ? 'div' : 'button'" v-if="narrow && here" class="ui-steps__brief" :type="compact ? undefined : 'button'" :aria-expanded="compact ? undefined : unfolded"
      :aria-label="compact ? undefined : [`${label}: ${here.label}${said(here)}`, here.text?.replaceAll('\n', ', '), position].filter(Boolean).join(', ')" v-on="compact ? {} : { click: () => (unfolded = !unfolded) }"
    >
      <span class="ui-steps__bars" aria-hidden="true"><span v-for="step in steps" :key="step.key" class="ui-steps__bar" :data-state="step.state" :data-tone="step.tone" /></span>
      <span class="ui-steps__line">
        <span class="ui-steps__here"><span class="ui-steps__name">{{ here.label }}</span><span v-if="here.text && !compact" class="ui-steps__text">{{ here.text.replaceAll('\n', ', ') }}</span></span>
        <span v-if="position && !compact" class="ui-steps__position">{{ position }}</span>
        <Icon v-if="!compact" name="chevron-down" size="sm" class="ui-steps__more" />
      </span>
    </component>

    <ul v-if="narrow && !compact && !unfolded && wrong.length > 0" class="ui-steps__wrong">
      <li v-for="step in wrong" :key="step.key">
        <component :is="step.open ? 'button' : 'span'" :type="step.open ? 'button' : undefined" v-on="step.open ? { click: () => go(step) } : {}"><Icon :name="signs.failed" size="sm" /><span><span class="ui-steps__name">{{ step.label }}</span><span class="ui-visually-hidden">{{ said(step) }}</span>{{ step.text ? ` ${step.text}` : '' }}</span></component>
      </li>
    </ul>

    <ol v-if="!narrow || (unfolded && !compact)" class="ui-steps__list" :data-list="narrow || list || undefined" :aria-label="label">
      <li v-for="step in steps" :key="step.key" class="ui-steps__step" :data-state="step.state" :data-tone="step.tone" :aria-current="step.state === 'current' ? 'step' : undefined" :tabindex="step.state === 'current' ? -1 : undefined">
        <component :is="step.open ? 'button' : 'span'" :type="step.open ? 'button' : undefined" class="ui-steps__target" v-on="step.open ? { click: () => go(step) } : {}">
          <Icon v-if="narrow || list" :name="signs[step.state]" class="ui-steps__sign" />
          <span v-else class="ui-steps__bar" :data-state="step.state" :data-tone="step.tone" aria-hidden="true" />
          <span class="ui-steps__words">
            <span class="ui-steps__name"><Icon v-if="!narrow && !list && (step.state === 'failed' || step.state === 'skipped')" :name="signs[step.state]" size="sm" />{{ step.label }}<span v-if="said(step)" class="ui-visually-hidden">{{ said(step) }}</span></span>
            <span v-if="step.text" class="ui-steps__text">{{ step.text }}</span>
          </span>
        </component>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.ui-steps { min-width: 0; color: var(--ui-ink); font-size: var(--ui-text-sm); }

/* ---- the bar: a segment is an outline while one is there, and the strongest of all, and full once it is behind one: nothing
   of it is done yet, and the last one is not over either. With a tone it says more than "here", and is full, but for `info`: in work. ---- */
.ui-steps__bar { position: relative; display: block; overflow: hidden; width: 100%; height: var(--ui-space-1); border-radius: var(--ui-radius-sm); background: var(--ui-track); }
.ui-steps__bar[data-state="current"] { height: calc(var(--ui-space-1) * 2); margin-block: calc(var(--ui-space-1) / -2); }
.ui-steps__bar[data-state="current"]:is(:not([data-tone]), [data-tone="info"]) { background: none; box-shadow: inset 0 0 0 0.125rem var(--ui-ink); }
.ui-steps__bar[data-state="current"][data-tone="info"] { box-shadow: inset 0 0 0 0.125rem var(--ui-info-ink); }
.ui-steps__bar::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--ui-ink);
  transform-origin: left;
  transition: scale var(--ui-duration-slow) var(--ui-ease-out), opacity var(--ui-duration-fast) var(--ui-ease), background-color var(--ui-duration) var(--ui-ease);
}
[dir="rtl"] .ui-steps__bar::after { transform-origin: right; }
.ui-steps__bar:is([data-state="upcoming"], [data-state="skipped"], [data-state="current"]:is(:not([data-tone]), [data-tone="info"]))::after { opacity: 0; scale: calc(1 - var(--ui-moves)) 1; }
.ui-steps__bar[data-state="done"]::after { background: var(--ui-muted); }
.ui-steps__bar[data-state="failed"]::after, .ui-steps__bar[data-tone="danger"]::after { background: var(--ui-danger); }
.ui-steps__bar[data-tone="success"]::after { background: var(--ui-success); }
.ui-steps__bar[data-tone="warning"]::after { background: var(--ui-warning); }
.ui-steps__bar[data-tone="neutral"]::after { background: var(--ui-ink); }

/* ---- wide: every step under its segment ---- */
.ui-steps__list { display: flex; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.ui-steps__step { flex: 1 1 0; min-width: 0; border-radius: var(--ui-radius-sm); }
.ui-steps__step:focus:not(:focus-visible) { outline: none; }
.ui-steps__target { display: grid; align-content: start; gap: var(--ui-space-2); width: 100%; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; text-align: start; }
button.ui-steps__target { cursor: pointer; }
.ui-steps__words { display: grid; gap: calc(var(--ui-space-1) / 2); min-width: 0; padding-inline-end: var(--ui-space-2); overflow-wrap: anywhere; hyphens: auto; }
.ui-steps__name { color: var(--ui-ink); line-height: var(--ui-leading-tight); }
/* No higher than the words, so that all names stand on one line. */
.ui-steps__name > .ui-icon { margin-block: calc((1lh - var(--ui-icon-sm) - 0.25rem) / 2); margin-inline-end: var(--ui-space-1); vertical-align: calc((1cap - var(--ui-icon-sm)) / 2); }
.ui-steps__text { color: var(--ui-muted); white-space: pre-line; }
/* Where one can go the name is as strong as what is behind one. */
.ui-steps__step:is([data-state="upcoming"], [data-state="skipped"]) span.ui-steps__target .ui-steps__name { color: var(--ui-muted); }
.ui-steps__step[data-state="skipped"] .ui-steps__name { text-decoration: line-through; }
.ui-steps__step[data-state="current"] .ui-steps__name { font-weight: var(--ui-weight-semibold); }
.ui-steps__step[data-state="failed"] .ui-steps__name { color: var(--ui-danger); }
@media (hover: hover) { button.ui-steps__target:hover .ui-steps__name { text-decoration: underline; text-underline-offset: 0.2em; } }
@media (pointer: coarse) { button.ui-steps__target { min-height: var(--ui-touch-min); } }

/* ---- narrow: one line that opens ---- */
.ui-steps__brief { display: grid; gap: var(--ui-space-2); width: 100%; padding: var(--ui-space-1) 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; text-align: start; }
button.ui-steps__brief { min-height: var(--ui-touch-min); cursor: pointer; }
.ui-steps__bars { display: flex; gap: var(--ui-space-1); }
.ui-steps__bars > .ui-steps__bar { flex: 1 1 0; min-width: 0; }
.ui-steps__line { display: flex; align-items: center; gap: var(--ui-space-2); }
.ui-steps__here { display: flex; flex: 1; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-2); min-width: 0; overflow-wrap: anywhere; }
.ui-steps__here > .ui-steps__name { font-weight: var(--ui-weight-semibold); }
.ui-steps__position { flex: none; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
.ui-steps__more { flex: none; color: var(--ui-muted); transition: rotate var(--ui-duration-move) var(--ui-ease); }
[aria-expanded="true"] .ui-steps__more { rotate: 180deg; }
@media (hover: hover) { button.ui-steps__brief:hover .ui-steps__more { color: var(--ui-ink); } }

/* What is wrong elsewhere, by its name. */
.ui-steps__wrong { margin: 0; padding: 0; list-style: none; }
.ui-steps__wrong > li > * { display: flex; gap: var(--ui-space-2); width: 100%; padding: var(--ui-space-1) 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: var(--ui-danger); font: inherit; text-align: start; overflow-wrap: anywhere; }
.ui-steps__wrong .ui-icon { margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-steps__wrong .ui-steps__name { color: inherit; font-weight: var(--ui-weight-medium); line-height: inherit; }
.ui-steps__wrong button { cursor: pointer; }
@media (hover: hover) { .ui-steps__wrong button:hover .ui-steps__name { text-decoration: underline; text-underline-offset: 0.2em; } }
@media (pointer: coarse) { .ui-steps__wrong button { min-height: var(--ui-touch-min); align-items: center; } .ui-steps__wrong button > .ui-icon { margin-block-start: 0; } }

/* ---- one under the other: unfolded, or at the side ---- */
[data-list] { flex-direction: column; gap: var(--ui-space-1); }
[data-narrow] > [data-list] { padding-block: var(--ui-space-2); animation: ui-steps-open var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes ui-steps-open { from { opacity: 0; translate: 0 calc(-1 * var(--ui-travel-sm)); } }
[data-list] .ui-steps__step { flex: none; }
[data-list] .ui-steps__target { grid-template-columns: 1.25rem minmax(0, 1fr); gap: var(--ui-space-3); padding-block: var(--ui-space-2); }
.ui-steps__sign { height: 1lh; line-height: var(--ui-leading-tight); width: 1.25rem; color: var(--ui-border-strong); }
.ui-steps__step[data-state="done"] .ui-steps__sign { color: var(--ui-ink-2); }
.ui-steps__step[data-state="current"] .ui-steps__sign { color: var(--ui-ink); }
.ui-steps__step[data-state="failed"] .ui-steps__sign { color: var(--ui-danger); }

/* Without grounds the bar would be gone. */
@media print { .ui-steps__bar { print-color-adjust: exact; } }
@media (forced-colors: active) {
  .ui-steps__bar { forced-color-adjust: none; background: Canvas; box-shadow: inset 0 0 0 1px CanvasText; }
  .ui-steps__bar::after { background: CanvasText; }
  .ui-steps__bar[data-state="current"]:is(:not([data-tone]), [data-tone="info"]) { box-shadow: inset 0 0 0 2px Highlight; }
}
</style>
