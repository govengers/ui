<script setup lang="ts">
// OptionList: the open list of Combobox, TokenField and ValuePicker. The rows with their groups, the
// person's typed words marked, and what stands there instead of rows: a placeholder while they load,
// why they did not come, nothing found, and the row that makes a new one. What happens in it is in
// options.ts; where it opens is OptionPanel.vue. The rows are no buttons: the focus stays in the field or
// on the listbox, which points at the active one and has its keys (the listbox pattern of the ARIA guide).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Kbd from '../Kbd/Kbd.vue'
import { useKeptFocus } from '../focus'
import { highlight, moveActive, typeAhead, type ListOption } from '../listbox'
import type { Keys } from '../shortcuts'
import Skeleton from '../Skeleton/Skeleton.vue'
import { errorText } from '../submit'
import { typeInto } from './left'
import { pageRows, type OptionListState, type OptionValue } from './options'
import OptionFace from './OptionFace.vue'

const props = withDefaults(defineProps<{
  /** What useOptions() answered. */
  list: OptionListState
  /** The name of what is chosen here: "Status". */
  label: string
  /** Several can be chosen: every row has a box to tick. */
  several?: boolean | undefined
  /** Values that only some of the records behind this list have. */
  partly?: readonly OptionValue[] | undefined
  /** Where the keys go: to a field `outside` that calls `list.keydown`, to a `search` field on top, or to the `list` itself, for a few rows. */
  keys?: 'outside' | 'search' | 'list' | undefined
  placeholder?: string | undefined
  /** The key that opened it, shown beside the search field. */
  shortcut?: Keys | undefined
}>(), { keys: 'outside' })

defineSlots<{
  /** Instead of the words of a row: its option, whether it is the active one, whether it is chosen. */
  option?: (scope: { option: ListOption; active: boolean; chosen: boolean }) => unknown
  /** Under the rows, for something that is no row: a date field, a link to where they are kept. */
  footer?: () => unknown
}>()

const { t } = useI18n()
const field = ref<HTMLInputElement | null>(null)
const box = ref<HTMLElement | null>(null)
const root = ref<HTMLElement | null>(null)

const list = props.list
const loading = computed(() => list.state.value === 'loading')
const place = computed(() => (list.rows.value.some((row) => row.avatar) ? 'person' : list.rows.value.some((row) => row.icon) ? 'icon' : undefined))
const listed = computed(() => list.sections.value.length > 0 || list.offered.value !== null)
const more = computed(() => (list.state.value !== 'failed' && list.total.value > list.drawn.value && list.drawn.value > 0 ? t('ui.moreResults', { n: list.drawn.value, total: list.total.value }) : ''))
const nothing = computed(() => {
  if (list.state.value !== 'ready' || list.sections.value.length > 0) return ''
  return list.asked.value ? t('ui.noOptionFor', { text: list.asked.value }) : t(list.offers.value ? 'ui.noOptionYet' : 'ui.noOptions')
})
/** Why the rows did not come, or a new one was not made. */
const why = computed(() => {
  if (list.state.value === 'failed') return [errorText(list.failure.value, t)]
  const { missed, refused } = list
  return [missed.value && t('ui.notAdded', { text: missed.value.text, why: errorText(missed.value.why, t) }), refused.value !== undefined && errorText(refused.value, t)].filter((text) => typeof text === 'string')
})
/** For assistive technology, outside the listbox; a piece that drives the list from its own field says it there. */
const status = computed(() => (loading.value ? '' : why.value.join(' ') || more.value || (list.offered.value !== null && list.rows.value.length === 0 ? t('ui.createOption', { text: list.offered.value }) : nothing.value) || t('ui.resultCount', { n: list.rows.value.length }, list.rows.value.length)))
defineExpose({ status, focus, select })

const tick = (option: ListOption): 'chosen' | 'partly' | undefined => (list.isChosen(option.value) ? 'chosen' : props.partly?.includes(option.value) ? 'partly' : undefined)

/** Who has the keys. On a touch screen the list, not the field: its keyboard would cover what just opened. */
const holder = (): HTMLElement | null => (field.value && !matchMedia('(pointer: coarse)').matches ? field.value : box.value ?? root.value)
function focus(): void {
  holder()?.focus({ preventScroll: true })
  // A sheet had no height before.
  reveal()
}

// Retry goes with what failed, and the rows come later than that.
useKeptFocus(root, holder)
watch(box, (now) => { if (now && props.keys !== 'outside' && document.activeElement === root.value) now.focus({ preventScroll: true }) })

/** After one was taken: the next letter starts anew, the arrows go on from here. */
function select(): void {
  if (field.value && document.activeElement === field.value) field.value.select()
}

/**
 * A list that goes on ends inside the words of a row, also where headings and rows of two lines stand
 * above it: a whole row at the edge looks like the last one. It does not fade: grey words are those of a
 * row that cannot be taken.
 */
function cut(): void {
  const { value: element } = box
  if (!element) return
  element.style.maxHeight = ''
  const { clientHeight, scrollHeight, offsetTop } = element
  if (scrollHeight <= clientHeight || getComputedStyle(element).maxHeight === 'none') return
  const ends = [...element.querySelectorAll<HTMLElement>('[role="option"]')].map((row) => row.offsetTop - offsetTop + 0.55 * row.offsetHeight)
  element.style.maxHeight = `${ends.filter((end) => end <= clientHeight).at(-1)}px`
}
watch(list.sections, cut, { flush: 'post' })
/** What is chosen may stand far down: the list opens where it is, in the middle and not at its edge. */
function reveal(): void {
  const row = list.activeId.value === undefined ? null : document.getElementById(list.activeId.value)
  const { value: element } = box
  if (row && element?.contains(row)) element.scrollTop = row.offsetTop - element.offsetTop - (element.clientHeight - row.offsetHeight) / 2
}
/** Its panel is shown right after it is drawn, and it has no height until then. */
onMounted(() => void nextTick(() => {
  cut()
  reveal()
}))
/** The window grew, or the keyboard of a phone went: the panel has other room, once it is placed, and the list ends elsewhere. */
let placed = 0
function onResize(): void {
  cancelAnimationFrame(placed)
  placed = requestAnimationFrame(cut)
}
onMounted(() => {
  window.addEventListener('resize', onResize)
  window.visualViewport?.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(placed)
  window.removeEventListener('resize', onResize)
  window.visualViewport?.removeEventListener('resize', onResize)
})

function hover(index: number): void {
  if (list.state.value === 'ready' && list.isEnabled(index) && list.active.value !== index) list.activate(index, false)
}
/** A press on a row leaves the focus where the keys of this list are, or brings it there: Enter must not go on in another list. */
function keepFocus(event: MouseEvent): void {
  if ((event.target as Element).closest('input, select, textarea, a, .ui-option-list__footer')) return
  event.preventDefault()
  if (props.keys !== 'outside' && !root.value?.contains(document.activeElement)) holder()?.focus({ preventScroll: true })
}
/** The rows have the keys: one of them is active, or nobody sees where the focus is. */
function begin(): void {
  if (props.keys === 'list' && list.active.value < 0 && list.state.value === 'ready') list.activate(moveActive(-1, list.rows.value.length, 'ArrowDown', list.isEnabled) ?? -1)
}
/** Empties the search, and the focus stays in it. */
function clear(): void {
  list.type('')
  if (!matchMedia('(pointer: coarse)').matches) field.value?.focus()
}

let typed = ''
let paused: ReturnType<typeof setTimeout> | undefined
/** Without a text field letters jump, Space takes, Home and End go to the ends. */
function onKeydown(event: KeyboardEvent): void {
  if (props.keys === 'outside' || (event.target as Element).closest('.ui-option-list__footer') || list.keydown(event)) return
  // Nor does a key take an old row while the next ones are on their way.
  if (event.target !== box.value || list.state.value !== 'ready' || event.ctrlKey || event.metaKey || event.altKey) return
  const { value: rows } = list.rows
  const jump = (letters: string): number => typeAhead(rows.map(({ label }) => label), letters, list.active.value, list.isEnabled)
  let next: number | undefined
  // Space takes, unless it goes on with a label that is being typed: "Stage l".
  if (event.key === ' ' && (typed === '' || jump(`${typed} `) < 0)) {
    event.preventDefault()
    typed = ''
    // Held it takes once: where several are chosen it would take and give back in turns.
    if (list.active.value >= 0 && !event.repeat) list.take(list.active.value)
    return
  }
  if (event.key.length === 1) {
    clearTimeout(paused)
    paused = setTimeout(() => (typed = ''), 700)
    typed += event.key
    next = jump(typed)
    if (next < 0) return
  } else next = moveActive(list.active.value, rows.length, event.key, list.isEnabled, pageRows)
  if (next === undefined) return
  event.preventDefault()
  list.activate(next)
}
</script>

<template>
  <div ref="root" class="ui-option-list" :data-several="several || undefined" :data-standing="list.standing || undefined" :data-asked="list.asked.value !== '' || undefined" tabindex="-1" @mousedown="keepFocus" @keydown="onKeydown">
    <div v-if="keys === 'search'" class="ui-option-list__search">
      <Icon name="search" class="ui-option-list__glass" />
      <input
        ref="field"
        class="ui-option-list__field"
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="done"
        aria-autocomplete="list"
        :aria-expanded="listed"
        :aria-label="t('ui.searchIn', { name: label })"
        :aria-controls="listed ? `${list.id}-list` : undefined"
        :aria-activedescendant="list.activeId.value"
        :placeholder="placeholder ?? t('ui.search')"
        :value="list.text.value ?? ''"
        @input="typeInto(list, $event)"
      >
      <button v-if="list.text.value" type="button" class="ui-option-list__clear" tabindex="-1" :aria-label="t('ui.clear')" @click="clear"><Icon name="x" size="sm" /></button>
      <Kbd v-else-if="shortcut" :keys="shortcut" hint />
      <span class="ui-visually-hidden" role="status">{{ status }}</span>
    </div>

    <p v-if="nothing && list.offered.value === null" class="ui-option-list__nothing">{{ nothing }}</p>
    <div
      v-if="listed"
      :id="`${list.id}-list`"
      ref="box"
      class="ui-option-list__rows"
      role="listbox"
      :tabindex="keys === 'list' ? 0 : -1"
      :aria-label="label"
      :aria-multiselectable="several || undefined"
      :aria-busy="loading || undefined"
      :aria-activedescendant="keys === 'outside' ? undefined : list.activeId.value"
      @focus="begin"
    >
      <div v-for="(section, at) in list.sections.value" :key="section.name ?? section.kind" class="ui-option-list__section" :role="section.name ? 'group' : 'none'" :aria-labelledby="section.name ? `${list.id}-group-${at}` : undefined">
        <div v-if="section.name" :id="`${list.id}-group-${at}`" class="ui-option-list__heading" role="none">{{ section.name }}</div>
        <div
          v-for="{ option, index } in section.rows"
          :id="list.optionId(index)"
          :key="option.value"
          class="ui-option-list__row"
          role="option"
          :data-value="option.value"
          :data-active="index === list.active.value || undefined"
          :data-chosen="tick(option)"
          :aria-selected="several ? undefined : tick(option) === 'chosen'"
          :aria-checked="several ? (tick(option) === 'partly' ? 'mixed' : tick(option) === 'chosen') : undefined"
          :aria-disabled="option.disabled || undefined"
          @pointermove="hover(index)"
          @click="list.take(index, true)"
        >
          <span v-if="several" class="ui-option-list__box"><Icon v-if="tick(option)" :name="tick(option) === 'partly' ? 'minus' : 'check'" size="sm" /></span>
          <OptionFace :option="option" :place="place" />
          <span class="ui-option-list__words"><slot name="option" :option="option" :active="index === list.active.value" :chosen="tick(option) === 'chosen'">
            <span class="ui-option-list__label"><template v-for="(run, nth) in highlight(option.label, list.asked.value)" :key="nth"><mark v-if="run.match" class="ui-option-list__match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
            <span v-if="option.hint" class="ui-option-list__hint"><template v-for="(run, nth) in highlight(option.hint, list.asked.value)" :key="nth"><mark v-if="run.match" class="ui-option-list__match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
            <span v-if="option.detail" class="ui-option-list__detail">{{ option.detail }}</span>
            <span v-if="option.note" class="ui-option-list__note">{{ option.note }}</span>
          </slot></span>
          <span v-if="!several" class="ui-option-list__check"><Icon v-if="tick(option)" name="check" size="sm" /></span>
        </div>
        <div v-for="word in section.coming" :key="`coming ${word}`" class="ui-option-list__row" role="option" data-coming aria-selected="false" aria-disabled="true" aria-busy="true">
          <Icon name="loader-circle" busy class="ui-option-list__icon" />
          <span class="ui-option-list__words">{{ word }}</span>
        </div>
      </div>
      <div v-if="list.offered.value !== null" class="ui-option-list__section" role="none">
        <div
          :id="list.optionId(list.rows.value.length)"
          class="ui-option-list__row"
          role="option"
          data-create
          :data-active="list.active.value === list.rows.value.length || undefined"
          aria-selected="false"
          :aria-busy="list.creating.value || undefined"
          @pointermove="hover(list.rows.value.length)"
          @click="list.take(list.rows.value.length, true)"
        >
          <Icon :name="list.creating.value ? 'loader-circle' : 'plus'" :busy="list.creating.value" class="ui-option-list__icon" />
          <span class="ui-option-list__words">{{ t('ui.createOption', { text: list.offered.value }) }}</span>
        </div>
      </div>
    </div>
    <div v-else-if="loading" class="ui-option-list__waiting" aria-hidden="true">
      <div v-for="width in ['62%', '48%', '55%']" :key="width" class="ui-option-list__row"><Skeleton :width="width" /></div>
    </div>

    <div v-for="text in why" :key="text" class="ui-option-list__line ui-option-list__failed">
      <Icon name="circle-exclamation-point" size="sm" />
      <span>{{ text }}</span>
      <Button v-if="list.state.value === 'failed'" size="sm" :tabindex="keys === 'list' ? undefined : -1" @click="list.retry">{{ t('ui.retry') }}</Button>
    </div>
    <p v-if="more && why.length === 0" class="ui-option-list__line">{{ more }}</p>
    <div v-if="$slots.footer" class="ui-option-list__footer"><slot name="footer" /></div>
  </div>
</template>

<style scoped>
.ui-option-list { display: flex; flex: 1 1 auto; flex-direction: column; min-height: 0; outline: 0; }
.ui-option-list__search { display: flex; flex: none; align-items: center; gap: var(--ui-space-2); padding-inline: var(--ui-space-3); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-option-list__glass { color: var(--ui-muted); }
/* The panel is its frame, and the caret says where the keys go: no ring inside a box that just opened for it. */
.ui-option-list__field { flex: 1; align-self: stretch; min-width: 0; min-height: var(--ui-control-h); padding: 0; background: none; border: 0; outline: 0; font-size: max(var(--ui-field-text-min), 1em); }
.ui-option-list__clear { display: inline-grid; flex: none; place-items: center; align-self: stretch; width: var(--ui-control-h); margin-inline-end: calc(var(--ui-icon-sm) / 2 - var(--ui-control-h) / 2); padding: 0; background: none; border: 0; color: var(--ui-muted); }
@media (hover: hover) { .ui-option-list__clear:hover { color: var(--ui-ink); } }
/* On a page nothing has just opened: here the ring says where the keys go. */
.ui-option-list[data-standing] :is(.ui-option-list__search:has(> .ui-option-list__field:focus-visible), .ui-option-list__rows:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: -2px; }

.ui-option-list__rows, .ui-option-list__waiting { flex: 0 1 auto; min-height: 0; padding: var(--ui-space-1); }
/* The last row is cut: the list goes on, also where scrollbars hide, and under the active one, too. */
.ui-option-list__rows { max-height: calc(var(--ui-option-h, var(--ui-control-h)) * 7.55 + var(--ui-space-1)); scroll-padding-block-end: calc(var(--ui-option-h, var(--ui-control-h)) * 0.55); overflow-y: auto; overscroll-behavior: contain; outline: 0; }
.ui-option-list__section + .ui-option-list__section { margin-block-start: var(--ui-space-1); }
.ui-option-list__section + .ui-option-list__section:not([role="group"]) { padding-block-start: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-option-list__heading { position: sticky; inset-block-start: calc(-1 * var(--ui-space-1)); z-index: 1; padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-1); background: var(--ui-raised); color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); line-height: var(--ui-leading-tight); }

.ui-option-list__row {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-height: var(--ui-option-h, var(--ui-control-h));
  padding: var(--ui-space-1) var(--ui-space-2);
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-card) - var(--ui-space-1) - var(--ui-border-width)));
  line-height: var(--ui-leading-tight);
  cursor: pointer;
  /* Room for the heading that sticks over it. */
  scroll-margin-block-start: var(--ui-space-8);
}
.ui-option-list__waiting > .ui-option-list__row { cursor: default; }
.ui-option-list__waiting :deep(.ui-skeleton) { flex: none; }
/* While somebody types, the one ground is that of the row that Enter takes; the check still says what is chosen. */
.ui-option-list:not([data-several], [data-asked]) .ui-option-list__row[data-chosen="chosen"] { background: var(--ui-selected); color: var(--ui-on-selected); }
/* The outline shows in forced colours only, which drop the ground. */
.ui-option-list__row[data-active] { background: var(--ui-surface-2); outline: 2px solid transparent; outline-offset: -2px; }
.ui-option-list:not([data-several], [data-asked]) .ui-option-list__row[data-active][data-chosen="chosen"] { background: color-mix(in srgb, var(--ui-selected) 96%, var(--ui-ink)); }
.ui-option-list__row[aria-disabled] { color: var(--ui-muted); cursor: not-allowed; }
.ui-option-list__row[data-coming] { cursor: progress; }
/* Old rows step back when the new ones take long; they stay readable and can still be taken. */
.ui-option-list__section { transition: opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-option-list__rows[aria-busy] .ui-option-list__section { opacity: 0.6; transition-delay: var(--ui-loading-delay); }

.ui-option-list__icon { color: var(--ui-muted); }
/* Words of a slot take the line as they like. */
.ui-option-list__words { display: flex; flex: 1; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: var(--ui-space-3); min-width: 0; overflow-wrap: anywhere; }
/* Hints stand on one edge down the whole list, so that prices and dates can be compared; a long label wraps beside them. */
.ui-option-list__words:has(> .ui-option-list__hint) { display: grid; grid-template-columns: minmax(0, 1fr) fit-content(50%); }
.ui-option-list__label { max-width: 100%; text-wrap: balance; }
.ui-option-list__match { background: none; color: inherit; font-weight: var(--ui-weight-semibold); }
.ui-option-list__note { flex: 0 0 100%; grid-column: 1 / -1; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-option-list__hint { text-align: end; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-option-list__detail { grid-area: 1 / -2; text-align: end; color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
.ui-option-list__words:has(> .ui-option-list__detail) { display: grid; grid-template-columns: minmax(0, 1fr) fit-content(50%) auto; }
/* Three things do not fit beside each other: a hint and a price that break where they like cannot be told apart. */
@media (max-width: 48rem) {
  .ui-option-list__words:has(> .ui-option-list__detail) { grid-template-columns: minmax(0, 1fr) auto; }
  .ui-option-list__words:has(> .ui-option-list__detail) > .ui-option-list__hint { grid-area: 2 / 1 / auto / -1; text-align: start; }
}
.ui-option-list__check { flex: none; width: var(--ui-icon-sm); color: var(--ui-accent); }
.ui-option-list__box { display: grid; flex: none; place-items: center; width: var(--ui-space-5); height: var(--ui-space-5); background: var(--ui-surface); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-sm); }
.ui-option-list__row[data-chosen] .ui-option-list__box { background: var(--ui-accent); border-color: var(--ui-accent); color: var(--ui-on-accent); }
.ui-option-list__row[aria-disabled] .ui-option-list__box { border-color: var(--ui-disabled-ink); }

/* The rows say how wide the list is, not a sentence and not what is being typed. */
.ui-option-list__nothing, .ui-option-list__line, .ui-option-list__row[data-create] { width: 0; min-width: 100%; }
.ui-option-list__nothing { padding: var(--ui-space-3) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-option-list__line { display: flex; flex: none; align-items: center; gap: var(--ui-space-2); padding: var(--ui-space-2) var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); }
.ui-option-list__rows + .ui-option-list__line { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-option-list__failed { color: var(--ui-ink); }
.ui-option-list__failed > :first-child { color: var(--ui-danger); }
.ui-option-list__failed > span { flex: 1; }
.ui-option-list__footer { flex: none; padding: var(--ui-space-2) var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>
