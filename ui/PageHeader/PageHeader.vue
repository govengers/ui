<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'
export type { Crumb } from '../Breadcrumb/Breadcrumb.vue'
export type { PageAction } from './PageActions.vue'

/** Something to know about a record at a glance. Without a value a bar holds its place while it loads. */
export interface Fact {
  label: string
  value?: string | undefined
  to?: RouteLocationRaw | undefined
  /** Somebody has to see to it: the value says so in words ("Jan 4, two days late"), this makes it stand out. */
  tone?: 'warning' | 'danger' | undefined
}
</script>

<script setup lang="ts">
// PageHeader: the head of a page (D32): the way up, the title with its status, what to know at a
// glance, and the actions, of which as many stand there as have room. On a page
// below another one the title stays: once it has scrolled away, a bar holds it with the way up and
// the actions.
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, useAttrs, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Breadcrumb, { type Crumb } from '../Breadcrumb/Breadcrumb.vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { useBeyond } from '../beyond'
import { howManyFit, useCut, useFit, widthOf } from '../fit'
import { controlsIn } from '../focus'
import PageActions, { primaryOf, staysFolded, type PageAction } from './PageActions.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  title: string
  subtitle?: string | undefined
  /** One level up, for a page below a list. */
  back?: RouteLocationRaw | undefined
  /** The name of that page. */
  backLabel?: string | undefined
  /** Two and more levels up, from the top down, without this page. */
  trail?: readonly Crumb[] | undefined
  /** What one can do with this page: what has no room is in a menu, what is dangerous always. */
  actions?: readonly PageAction[] | undefined
  facts?: readonly Fact[] | undefined
  /** Keeps title and actions in a bar when they have scrolled away. On when there is a way up. */
  sticky?: boolean | undefined
  /** The record behind the title is on its way: bars instead of the title and of what is not known. `title`: there will be no subtitle. `subtitle`, `facts`: the title is known, that or their values are not. */
  loading?: boolean | 'title' | 'subtitle' | 'facts' | undefined
  /** A sentence about as long as the subtitle that is on its way: the bars take as many lines as it would. */
  expected?: string | undefined
}>(), { actions: () => [], facts: () => [], sticky: undefined, loading: false })
const slots = defineSlots<{ /** Beside the way up: RecordNav. */ nav?: () => unknown; title?: () => unknown; subtitle?: () => unknown; status?: () => unknown; actions?: () => unknown; tabs?: () => unknown }>()
const { t } = useI18n()

const untitled = computed(() => props.loading === true || props.loading === 'title')
/** A line will stand under the title: until then a bar holds it, and what stands beside it stands where it will then. */
const unsaid = computed(() => !props.subtitle && !slots.subtitle && ((props.loading === true && props.facts.length === 0) || props.loading === 'subtitle'))
const levels = computed<readonly Crumb[]>(() => props.trail ?? (props.back ? [{ label: props.backLabel ?? t('ui.back'), to: props.back }] : []))
const up = computed(() => levels.value.at(-1))

// ---- as many actions as have room beside the title ----
const row = ref<HTMLElement | null>(null)
/** What the title keeps: its own width in one line, up to a share of the row. */
const kept = ref<number>()
/** Not even the primary one has room beside the title, or not the other answer that belongs to it: the actions take a row of their own. */
const below = ref(false)
let natural = 0
const primary = computed(() => primaryOf(props.actions))
const hasPrimary = computed(() => !!primary.value)
const paired = computed(() => !!props.actions.find(action => action !== primary.value)?.also)
const always = computed(() => props.actions.some(action => action !== primary.value && staysFolded(action)))
// With another word it is measured anew, beside the title.
watch(() => primary.value?.label, () => { natural = 0; below.value = false })
const fits = useFit(row, box => {
  const width = (part: string): number => { const found = box.querySelector(`[data-fit="${part}"]`); return found ? widthOf(found) : 0 }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  kept.value = Math.ceil(Math.min(width('title') + (slots.status ? width('status') + rem : 0), (box.clientWidth < 30 * rem ? 12 : 20) * rem))
  if (props.actions.length === 0) return undefined
  const gap = rem / 2
  // In the margin nothing stands beside the title: what it leaves is a row, and what the page brings wraps in it.
  const margin = getComputedStyle(box).getPropertyValue('--_margin-rows').trim() === '1'
  const own = slots.actions && !margin ? width('own') + gap : 0
  const more = width('more')
  // In a row of its own it is stretched: what it wants is what it had beside the title.
  if (!natural || !box.querySelector('[data-below]')) natural = width('primary')
  const primary = hasPrimary.value ? [Math.min(natural, box.clientWidth)] : []
  const all = { widths: [...primary, ...[...box.querySelectorAll('[data-fit="action"]')].map(widthOf)], gap, more: always.value ? 0 : more }
  const row = box.clientWidth - own - (always.value ? more + gap : 0)
  // The half pixel that howManyFit forgives is one too much for a row that wraps.
  const beside = row - kept.value - (parseFloat(getComputedStyle(box).columnGap) || 0) - 0.5
  // There an action has one place, on every page and also while it is not the primary one. Beside the page's own it shares their rows.
  // Two answers are parted only where the row under it could not hold both either.
  const together = paired.value && howManyFit({ ...all, room: row }) > 1 ? 2 : 1
  below.value = margin ? hasPrimary.value || !slots.actions : hasPrimary.value && howManyFit({ ...all, room: beside }) < together
  return { ...all, room: below.value || margin ? row : beside }
})
const count = computed(() => Math.max(0, fits.value - (hasPrimary.value ? 1 : 0)))

// ---- the bar that stays ----
/** Who listens to the header hears its bar, too: a useSteady that guards the one Button guards the other. */
const attrs = useAttrs()
const heard = computed(() => Object.fromEntries(Object.entries(attrs).filter(([name]) => /^on[A-Z]/.test(name))))
const head = ref<HTMLElement | null>(null)
const heading = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
const line = ref<HTMLElement | null>(null)
const inPage = ref(false)
onMounted(() => { inPage.value = !!head.value?.parentElement?.classList.contains('ui-page') })
const stays = computed(() => inPage.value && (props.sticky ?? levels.value.length > 0))
const edge = (): number => bar.value ? parseFloat(getComputedStyle(bar.value).top) || 0 : 0
/** The bar takes the place of the title when it covers all of it, but never at the top of the page. */
const past = useBeyond(heading, 'top', () => {
  const page = head.value?.parentElement
  const atRest = page && heading.value ? heading.value.getBoundingClientRect().bottom - page.getBoundingClientRect().top - 1 : 0
  return edge() + Math.max(0, Math.min(line.value?.offsetHeight ?? 0, atRest))
})
/** The actions of the header may stand under the title: while all of them are in sight, under the bar, it has none, so each is there once. */
const acts = ref<HTMLElement | null>(null)
const actsPast = useBeyond(acts, 'top', () => edge() + (line.value?.offsetHeight ?? 0), true)
/** The one line of the bar may cut the title: then a tooltip says all of it. */
const named = ref<HTMLElement | null>(null)
const cut = useCut(named)
// Back at the top: whoever stood in the bar stands on the same Button of the header now, or on the way up.
watch([past, actsPast], ([gone, away]) => {
  const held = document.activeElement
  if (!head.value || !bar.value?.contains(held)) return
  const fit = held?.closest('.ui-page-actions') ? held.closest<HTMLElement>('[data-fit]')?.dataset['fit'] : undefined
  if (gone && (away || !fit)) return
  const [same] = fit ? [...head.value.querySelectorAll(`.ui-page-actions > [data-fit="${fit}"]`)].flatMap(controlsIn) : [];
  (same ?? controlsIn(head.value)[0])?.focus({ preventScroll: true })
}, { flush: 'pre' })

/** The only one beside the primary: a menu for it would be a press too many. */
const lone = computed(() => {
  const others = props.actions.filter(action => action !== primary.value)
  return others.length === 1 && !staysFolded(others[0]!)
})
/** The bar has one line: of a title at least 12rem stay. What takes them goes into the menu, the primary action last. */
const inLine = useFit(line, box => {
  const name = box.querySelector('.ui-page-bar__title')
  const width = (part: string): number => { const found = box.querySelector(part); return found ? widthOf(found) : 0 }
  const more = width('[data-fit="more"]')
  const wanted = [...hasPrimary.value ? [width('[data-fit="primary"]')] : [], ...lone.value ? [width('[data-fit="action"]')] : []]
  if (!name || wanted.length === 0 || !box.clientWidth) return undefined
  const gap = parseFloat(getComputedStyle(box).columnGap) || 0
  const beside = [width('.ui-page-bar__up'), width('.ui-page-header__status'), !lone.value && props.actions.length > 1 ? more : 0]
  const taken = beside.filter(Boolean).reduce((sum, each) => sum + each + gap, 0)
  return { widths: [Math.min(name.scrollWidth, 12 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)), ...wanted], gap, more: lone.value ? more : 0, room: box.clientWidth - taken }
})

// ---- in the margin: how high all of it is, for one that is higher than the screen ----
const tall = ref(0)
const parts = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => { tall.value = head.value?.scrollHeight ?? 0 })
function observe(): void { for (const part of head.value?.children ?? []) parts?.observe(part) }
onMounted(observe)
onUpdated(observe)
onBeforeUnmount(() => parts?.disconnect())
</script>

<template>
  <!-- Before the header, so that it stands at the top from the moment the title is gone. -->
  <div v-if="stays" ref="bar" v-bind="heard" class="ui-page-bar" data-sticks :data-shown="past || undefined" :inert="!past || undefined">
    <div ref="line" class="ui-page-bar__line">
      <Button v-if="up?.to" :to="up.to" variant="ghost" size="sm" :label="up.label" class="ui-page-bar__up"><template #icon><Icon name="chevron-left" /></template></Button>
      <span class="ui-page-bar__name" aria-hidden="true"><span ref="named" class="ui-page-bar__title" dir="auto">{{ title }}</span><Tooltip v-if="cut" :text="title" kind="label" press="show" /></span>
      <span v-if="$slots.status && !untitled" class="ui-page-header__status"><slot name="status" /></span>
      <PageActions v-if="actions.length > 0" :actions="actions" :count="lone && inLine >= (hasPrimary ? 3 : 2) ? 1 : 0" :tight="hasPrimary && inLine < 2" size="sm" class="ui-page-bar__actions" :data-off="!actsPast || undefined" />
    </div>
  </div>
  <header ref="head" class="ui-page-header" :aria-busy="!!loading || undefined" :style="{ '--_tall': `${tall}px` }" v-bind="$attrs">
    <div v-if="levels.length > 0 || $slots.nav" class="ui-page-header__up">
      <Breadcrumb v-if="levels.length > 0" :items="levels" class="ui-page-header__levels" />
      <div v-if="$slots.nav" class="ui-page-header__nav"><slot name="nav" /></div>
    </div>
    <div ref="row" class="ui-page-header__row">
      <div class="ui-page-header__lead" :style="{ flexBasis: kept === undefined ? undefined : `${kept}px` }">
        <div class="ui-page-header__line">
          <h1 ref="heading" class="ui-page-header__title">
            <span v-if="untitled" class="ui-page-header__pending" data-width="title">&nbsp;<Skeleton width="100%" class="ui-page-header__bar" /><span class="ui-visually-hidden">{{ t('ui.loading') }}</span></span>
            <slot v-else name="title">{{ title }}</slot>
          </h1>
          <span v-if="$slots.status && !untitled" class="ui-page-header__status" data-fit="status"><slot name="status" /></span>
        </div>
        <p v-if="subtitle || $slots.subtitle" class="ui-page-header__subtitle"><slot name="subtitle">{{ subtitle }}</slot></p>
        <p v-else-if="unsaid" class="ui-page-header__subtitle">
          <span v-if="expected" class="ui-page-header__pending" data-width="expected" aria-hidden="true"><span>{{ expected }}</span><Skeleton :lines="6" class="ui-page-header__bars" /></span>
          <span v-else class="ui-page-header__pending" data-width="subtitle">&nbsp;<Skeleton width="100%" class="ui-page-header__bar" /></span>
        </p>
      </div>
      <div v-if="$slots.actions || actions.length > 0" ref="acts" class="ui-page-header__actions" :data-below="below || undefined">
        <div v-if="$slots.actions" class="ui-page-header__own" data-fit="own"><slot name="actions" /></div>
        <PageActions v-if="actions.length > 0" :actions="actions" :count="count" />
      </div>
      <!-- The texts in one line each, unseen: how wide they would like to be. -->
      <div class="ui-page-header__twin" data-fit="title" aria-hidden="true"><span v-if="untitled" class="ui-page-header__pending" data-width="title" /><span v-else class="ui-page-header__title ui-display">{{ title }}</span><span v-if="unsaid && !expected" class="ui-page-header__pending" data-width="subtitle" /><span v-else>{{ unsaid ? expected : subtitle }}</span></div>
    </div>
    <dl v-if="facts.length > 0" class="ui-page-header__facts">
      <div v-for="fact in facts" :key="fact.label" class="ui-page-header__fact">
        <dt>{{ fact.label }}</dt>
        <dd v-if="fact.value === undefined && loading"><span class="ui-page-header__pending" data-width="fact">&nbsp;<Skeleton width="100%" class="ui-page-header__bar" /></span></dd>
        <dd v-else :data-tone="fact.tone"><RouterLink v-if="fact.to && fact.value !== undefined" :to="fact.to">{{ fact.value }}</RouterLink><template v-else>{{ fact.value ?? '–' }}</template></dd>
      </div>
    </dl>
    <div v-if="$slots.tabs" class="ui-page-header__tabs"><slot name="tabs" /></div>
  </header>
</template>

<style scoped>
.ui-page-header {
  position: relative;
  isolation: isolate;
  container-type: inline-size;
  margin-top: calc(-1 * var(--ui-header-lift));
  padding-block: var(--ui-header-pad);
}
/* The band a preset may ask for (D128): a shadow paints it past the page's column to both edges, the
   clip keeps it to the header's own height. By default it has the page's colour and no bleed, and shows nothing. */
.ui-page-header::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--ui-header-ground);
  border-bottom: var(--ui-header-rule) solid var(--ui-ink);
  box-shadow: 0 0 0 var(--ui-header-bleed) var(--ui-header-ground);
  clip-path: inset(0 -100vmax);
}
/* Tabs bring their own line and close the header; what they show stands near them, however wide the page's gaps are. */
.ui-page-header:has(> .ui-page-header__tabs) { padding-bottom: 0; margin-block-end: min(0px, var(--ui-space-5) - var(--ui-page-p)); }
.ui-page-header:has(> .ui-page-header__tabs)::before { border-bottom: 0; }

.ui-page-header__up { display: flex; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); margin-block-end: var(--ui-space-1); }
.ui-page-header__levels { flex: 1 1 auto; min-width: 0; }
/* It takes no height of its own: with it and without it the title stands in the same place. */
.ui-page-header__nav { flex: none; margin-block: calc(-1 * var(--ui-space-2)); margin-inline-start: auto; margin-inline-end: calc((var(--ui-icon-md) - var(--ui-control-h-sm)) / 2); }
.ui-page-header__nav:empty { display: none; }
/* A finger's height, without pushing the title down by it. */
@media (pointer: coarse) { .ui-page-header__up { margin-block: calc(-1 * var(--ui-space-2)) calc(-1 * var(--ui-space-1)); } }

/* One row as long as the title keeps its share; what has no room is folded before (fit.ts), and a
   control of the page's own that is wider goes under the title. */
.ui-page-header__row { position: relative; display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--ui-space-3) var(--ui-space-4); }
.ui-page-header__lead { flex: 1 1 12rem; min-width: 0; }
/* As high as the Buttons beside it, so that both stand on one line. */
.ui-page-header__line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-3); min-height: var(--ui-control-h); }
.ui-page-header__title { min-width: 0; font-size: var(--ui-text-2xl); overflow-wrap: anywhere; text-wrap: pretty; }
.ui-page-header__twin { position: absolute; inset-block-start: 0; inset-inline-start: 0; display: grid; height: 0; max-width: 100%; overflow: hidden; visibility: hidden; white-space: nowrap; }
.ui-page-header__status { flex: none; display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.ui-page-header__subtitle { margin-top: var(--ui-space-1); text-wrap: balance; color: var(--ui-muted); font-size: var(--ui-subtitle-text); font-weight: var(--ui-subtitle-weight); line-height: var(--ui-subtitle-leading); }
/* A link in it is a word of the sentence, not a second title. */
.ui-page-header__subtitle :deep(a) { color: var(--ui-link-name); text-decoration-color: var(--ui-border-strong); }
@media (hover: hover) { .ui-page-header__subtitle :deep(a:hover) { color: var(--ui-ink); text-decoration-color: currentColor; } }
/* Room for a finger over and under the words, which moves nothing: a link is in the line. */
@media (pointer: coarse) { .ui-page-header__subtitle :deep(a) { padding-block: calc((var(--ui-touch-min) - 1em) / 2); } }
.ui-page-header__actions { flex: none; max-width: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.ui-page-header__actions[data-below] { flex-basis: 100%; }
/* Beside a control of the page's own only with room for its words in one line, else under it. */
.ui-page-header__actions[data-below] > .ui-page-actions { flex: 1 1 auto; min-width: 0; flex-wrap: wrap; }
/* Beside the menu as long as its longest word has room, else the menu gets a line of its own. */
.ui-page-header__actions[data-below] :deep(.ui-page-actions__primary) { flex: 1 1 min-content; min-width: 0; }
/* Wider than the page it gets a second line: cut, one could not read what one presses. */
.ui-page-header__actions[data-below] :deep(.ui-page-actions__primary > .ui-button) { width: 100%; flex-shrink: 1; padding-block: var(--ui-space-1); white-space: normal; }
.ui-page-header__own { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
/* A PeriodPicker ends in signs without a box: at the edge of the header the sign stands on it, not the room around it. */
.ui-page-header__own > :deep(.ui-period-picker) { --_beyond: calc((var(--ui-control-h) - var(--ui-icon-md)) / 2); --_before: 0px; --_after: 0px; max-width: calc(100% + var(--_before) + var(--_after)); margin-inline: calc(-1 * var(--_before)) calc(-1 * var(--_after)); }
.ui-page-header__own > :deep(.ui-period-picker:first-child) { --_before: var(--_beyond); }
.ui-page-header__own:last-child > :deep(.ui-period-picker:last-child) { --_after: var(--_beyond); }

/* A line of the text to come: the no-break space gives it the line's height, the bar sits across it. */
.ui-page-header__pending { position: relative; display: inline-block; max-width: 100%; }
.ui-page-header__pending[data-width="title"] { width: 18rem; }
.ui-page-header__pending[data-width="subtitle"] { width: 26rem; }
.ui-page-header__pending[data-width="fact"] { width: 6rem; }
/* The sentence holds the place, unseen, and cuts the bars where it ends. */
.ui-page-header__pending[data-width="expected"] { overflow: hidden; vertical-align: top; }
.ui-page-header__pending[data-width="expected"] > span:first-child { visibility: hidden; }
.ui-page-header__bars { position: absolute; inset-inline: 0; inset-block-start: 0; }
.ui-page-header__title:has(> .ui-page-header__pending), .ui-page-header__line:has(.ui-page-header__pending) { width: 100%; }
.ui-page-header__bar { position: absolute; inset-inline: 0; top: 50%; transform: translateY(-50%); }

.ui-page-header__facts { display: flex; flex-wrap: wrap; gap: var(--ui-space-3) var(--ui-space-8); margin: var(--ui-space-4) 0 0; }
.ui-page-header__fact { min-width: 0; }
.ui-page-header__fact > dt { color: var(--ui-muted); font-size: var(--ui-text-xs); }
.ui-page-header__fact > dd { margin: 0; font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ui-page-header__fact > dd[data-tone] { color: var(--ui-warning-ink); font-weight: var(--ui-weight-semibold); }
.ui-page-header__fact > dd[data-tone="danger"] { color: var(--ui-danger); }
/* The line under it says that it leads on, its colour why. */
.ui-page-header__fact > dd[data-tone] > a { color: inherit; }
/* A finger's reach, without moving the words. */
/* What a finger may hit reaches beyond the words, and takes no room: a value of two lines keeps its distance to what is under it. */
@media (pointer: coarse) {
  .ui-page-header__fact > dd > a { position: relative; display: inline-block; min-width: var(--ui-touch-min); }
  .ui-page-header__fact > dd > a::after { content: ""; position: absolute; inset-inline: 0; inset-block: calc((1lh - var(--ui-touch-min)) / 2); }
}

/* The Tabs strip scrolls sideways inside the header instead of widening the page. */
.ui-page-header__tabs { min-width: 0; margin-block-start: var(--ui-space-3); }

/* Beside a button there is half a phone for a sentence: it goes on under the button, which is as high as the title's line. */
@container (max-width: 30rem) { .ui-page-header__subtitle { width: 100cqi; } .ui-page-header__twin > :last-child:not(.ui-page-header__title) { display: none; } }
@container (max-width: 25rem) {
  .ui-page-header__title { font-size: var(--ui-title-narrow); }
  .ui-page-header__subtitle { font-size: min(var(--ui-text-lg), var(--ui-subtitle-text)); }
  .ui-page-header__facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr)); gap: var(--ui-space-3) var(--ui-space-4); }
}
/* Two beside each other: the last of an odd number has the line to itself, and a long one does not wrap beside nothing. */
@container (max-width: 22.9rem) { .ui-page-header__fact:last-child:nth-child(odd) { grid-column: 1 / -1; } }

/* ---- in the margin, which Page.vue keeps free: title, actions, facts and views under each other, there while the
   page scrolls; one higher than the screen goes along until its end is in sight. It has no height of its own, so
   that the page begins on the line of the title ---- */
@container style(--ui-page-head: beside) {
  .ui-page:is([data-width="page"], [data-width="content"]) > .ui-page-header {
    position: sticky;
    top: min(calc(var(--ui-sticky-top) + var(--ui-page-p)), calc(var(--ui-shell-h, 100dvh) - var(--_tall) - var(--ui-page-p)));
    flex: none;
    width: var(--ui-header-w);
    height: 0;
    margin-block: 0 calc(-1 * var(--ui-page-p));
    margin-inline-start: calc(-1 * (var(--ui-header-w) + var(--ui-space-10)));
    padding: 0;
    &::before { display: none; }
    .ui-page-header__title { font-size: var(--ui-text-2xl); hyphens: auto; }
    /* What the page brings and its actions share the narrow rows: a small one stands beside another, not under it. */
    --_margin-rows: 1;
    .ui-page-header__own { display: contents; }
    /* The title takes what they leave. In a row of their own they begin where it begins. */
    .ui-page-header__own > :deep(.ui-button[data-variant="ghost"]:first-child) { margin-inline-start: calc(-0.4 * var(--ui-control-h) - var(--ui-border-width)); }
    .ui-page-header__facts, .ui-page-header__tabs { margin-block-start: var(--ui-space-6); }
    .ui-page-header__tabs { --ui-tabs-flow: column; }
  }
  .ui-page:is([data-width="page"], [data-width="content"]) > .ui-page-bar { display: none; }
}

/* A field that gets the focus stops under it too (base.css). */
:global(:root:has(.ui-page-bar)) { --ui-pagebar: var(--ui-pagebar-h); }

/* ---- the bar: no height of its own in the page, over which it lies while the title is away ---- */
.ui-page-bar { position: sticky; top: var(--ui-pagebar-top, var(--_page-top, var(--ui-sticky-top))); z-index: var(--ui-pagebar-z, calc(var(--ui-z-sticky) + 1)); height: 0; margin-block-end: calc(-1 * var(--ui-page-p)); container-type: inline-size; }
.ui-page-bar__line {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  height: var(--ui-pagebar-h);
  padding-block-start: var(--ui-pagebar-safe, 0px);
  opacity: 0;
  visibility: hidden;
  translate: 0 calc(-1 * var(--ui-travel));
  transition: opacity var(--ui-duration-fast) var(--ui-ease-out), translate var(--ui-duration-fast) var(--ui-ease-out), visibility var(--ui-duration-fast);
}
.ui-page-bar[data-shown] > .ui-page-bar__line { opacity: 1; visibility: visible; translate: 0; }
/* Its ground and its line go to both edges of the page, as the header's band does. */
.ui-page-bar__line::before, .ui-page-bar__line::after { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--ui-header-ground); box-shadow: 0 0 0 100vmax var(--ui-header-ground); clip-path: inset(0 -100vmax); }
.ui-page-bar__line::after { inset-block-start: auto; height: max(1px, var(--ui-border-width)); background: var(--ui-divider); box-shadow: 0 0 0 100vmax var(--ui-divider); }
.ui-page-bar__name { min-width: 0; display: flex; align-items: center; min-height: var(--ui-control-h-sm); font-weight: var(--ui-weight-semibold); }
.ui-page-bar__title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-page-bar__up { margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h-sm)) / 2); }
.ui-page-bar__actions { margin-inline-start: auto; }
.ui-page-bar__actions[data-off] { visibility: hidden; }
@container (max-width: 30rem) { .ui-page-bar__line > .ui-page-header__status { display: none; } }
/* On paper nothing can be pressed: the title stays, what it is about, and the period. */
@media print { .ui-page-bar, .ui-page-header__up, .ui-page-header__actions > .ui-page-actions, .ui-page-header__own > :deep(:not(.ui-period-picker)) { display: none; } }
</style>
