<script setup lang="ts" generic="Value extends string | number | null | undefined">
// Select: the native <select> (D9). With a mouse its open list is drawn like every other list here
// (`appearance: base-select`), where the browser can; elsewhere, and on every phone, it is the
// system's own. What the model holds is what it shows, also when that is not among the options.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import { useControl, useReset } from '../Field/field'
import { useCut, widthOf } from '../fit'
import Icon from '../Icon/Icon.vue'
import { grouped, type ListOption } from '../listbox'
import Tooltip from '../Tooltip/Tooltip.vue'
import SelectOption from './SelectOption.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: Value | undefined
  options: readonly ListOption[]
  /** Stands there while nothing is chosen; it is no row of the list. */
  placeholder?: string | undefined
  /** A first row that takes the value away, emitted as `null`: "No carrier". */
  none?: string | undefined
  /** The option of `modelValue` when `options` no longer holds it: its label is shown, not the bare value. */
  selected?: ListOption | null | undefined
  name?: string | undefined
  disabled?: boolean | undefined
  /** The value can be read, focused and sent, not changed. */
  readonly?: boolean | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  /** The options are on their way. */
  loading?: boolean | undefined
  /** The options did not come: says so and offers Retry. */
  failed?: boolean | undefined
}>(), { size: 'md' })

const emit = defineEmits<{ 'update:modelValue': [value: Value]; retry: [] }>()

const { t } = useI18n()
const id = useId()
const select = ref<HTMLSelectElement | null>(null)
const { native, box } = useControl(() => [props.failed ? `${id}-failed` : undefined])

const value = computed(() => props.modelValue ?? '')
const known = computed(() => props.options.some((option) => option.value === value.value))
/** Nothing is chosen: also where an option has the empty text for its value. The row of `none` is that nothing. */
const nothing = computed(() => (props.modelValue ?? null) === null && !props.none)
/** The rows in the order they are drawn. */
const sections = computed(() => {
  const rows = [...props.options]
  if (props.none) rows.unshift({ value: '', label: props.none })
  // Never another option instead of it: that would be a value nobody chose.
  if (!known.value && value.value !== '') rows.unshift(props.selected?.value === value.value ? props.selected : { value: value.value, label: String(value.value) })
  return grouped(props.readonly ? rows.filter((row) => row.value === value.value) : rows)
})
const flat = computed(() => sections.value.flatMap(({ rows }) => rows.map(({ option }) => option)))
const icons = computed(() => flat.value.some((row) => row.icon))
const current = computed(() => (nothing.value ? -1 : flat.value.findIndex((row) => row.value === value.value)))
const chosen = computed(() => flat.value[current.value])
/** Without a value one more option stands in front of the rows, with the words of the closed field. */
const lead = computed(() => (chosen.value ? 0 : 1))
/** Whether the list is ours: a mouse, and a browser that lets it be drawn. The system's knows labels only. */
const drawn = ref(true)
let mouse: MediaQueryList | undefined
const look = (): void => void (drawn.value = mouse!.matches && CSS.supports('appearance', 'base-select'))
onMounted(() => {
  // A tablet may get a mouse while the page is open.
  mouse = matchMedia('(hover: hover) and (pointer: fine)')
  mouse.addEventListener('change', look)
  look()
})
onBeforeUnmount(() => mouse?.removeEventListener('change', look))
const shownWords = ref<HTMLElement | null>(null)
/** Only what is cut needs saying again, by focus too, and not once the list with all of it is open. */
const cut = useCut(shownWords)
const opened = ref(false)
const words = computed(() => (props.failed ? t('ui.listFailed') : props.loading ? t('ui.loading') : props.placeholder ?? t('ui.notSet')))

/** The browser chooses an option by itself, the first one or the one just pressed. The model says which it is. */
function sync(): void {
  const index = Math.max(0, current.value)
  if (select.value && select.value.selectedIndex !== index) select.value.selectedIndex = index
}
watch([flat, current], sync, { flush: 'post' })
onMounted(sync)
useReset(() => select.value?.form, sync)

function onChange(): void {
  const row = flat.value[select.value!.selectedIndex - lead.value]
  if (row && row !== chosen.value) emit('update:modelValue', (props.none && row.value === '' ? null : row.value) as Value)
  // The page may keep its value.
  void nextTick(sync)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Tab') opened.value = true
  hold(event)
}
/** To read only: nothing opens and no key changes it. The others are the page's and the browser's. */
function hold(event: MouseEvent | KeyboardEvent): void {
  const changes = !(event instanceof KeyboardEvent) || /^(Arrow|Page|Home$|End$|Enter$|F4$)/.test(event.key) || (event.key.length === 1 && !event.ctrlKey && !event.metaKey)
  if (!props.readonly || !changes) return
  event.preventDefault()
  select.value?.focus()
}
/** The button lies in the field, and its word is longer in one language than in the other: so much room do the words leave it. */
const again = ref<InstanceType<typeof Button> | null>(null)
const retryRoom = ref<string>()
let sizes: ResizeObserver | undefined
watch(again, (button) => {
  sizes?.disconnect()
  if (!button || typeof ResizeObserver === 'undefined') return
  const element = button.$el as HTMLElement
  sizes = new ResizeObserver(() => (retryRoom.value = `${Math.ceil(widthOf(element))}px`))
  sizes.observe(element)
}, { flush: 'post' })
onBeforeUnmount(() => sizes?.disconnect())
/** The button goes with what failed. */
function retry(): void {
  select.value?.focus()
  emit('retry')
}

defineExpose({ focus: () => select.value?.focus() })
</script>

<template>
  <div class="ui-select" v-bind="box" :style="{ '--ui-select-retry': retryRoom }" :data-size="size" :title="drawn ? undefined : chosen?.label">
    <Icon v-if="chosen?.icon" :name="chosen.icon" class="ui-select__icon" :data-tone="chosen.tone" />
    <select
      ref="select"
      v-bind="native"
      class="ui-select__control ui-control"
      :name="name"
      :disabled="disabled"
      :data-size="size"
      :data-empty="chosen ? undefined : ''"
      :required="(!readonly && Boolean(native['required'])) || undefined"
      :data-readonly="readonly || undefined"
      :aria-readonly="readonly || undefined"
      :aria-busy="loading || undefined"
      @change="onChange"
      @mousedown="hold"
      @keydown="onKeydown"
      @blur="opened = false"
    >
      <!-- What the closed field shows where the list is drawn, and only there: with a button in it Safari shows no value in a list of the system.
           `component` here and for the heading: Vue does not know yet that they may stand here. -->
      <component :is="'button'" v-if="drawn" type="button" class="ui-select__shown"><span ref="shownWords" class="ui-select__words">{{ chosen?.label ?? words }}</span><span v-if="chosen?.hint" class="ui-select__hint">{{ chosen.hint }}</span></component>
      <option v-if="!chosen" value="" disabled hidden>{{ words }}</option>
      <template v-for="section in sections" :key="section.name ?? ''">
        <optgroup v-if="section.name" :label="section.name" class="ui-select__group">
          <component :is="'legend'" class="ui-select__heading">{{ section.name }}</component>
          <SelectOption v-for="{ option, index } in section.rows" :key="option.value" :option="option" :chosen="index === current" :indent="icons" :plain="!drawn" />
        </optgroup>
        <template v-else>
          <SelectOption v-for="{ option, index } in section.rows" :key="option.value" :option="option" :chosen="index === current" :indent="icons" :plain="!drawn" />
        </template>
      </template>
      <option v-if="options.length === 0 && !readonly" class="ui-select__nothing" disabled>{{ failed || loading ? words : t('ui.noOptions') }}</option>
    </select>
    <Button v-if="failed && !readonly && !disabled" ref="again" size="sm" class="ui-select__retry" @click="retry">{{ t('ui.retry') }}</Button>
    <span v-else-if="!readonly" class="ui-select__chevron" :data-busy="loading || undefined">
      <Icon name="chevron-down" />
      <span v-if="loading" class="ui-select__wait"><Icon name="loader-circle" busy /></span>
    </span>
    <Tooltip v-if="cut && !opened" :text="chosen?.label ?? words" kind="label" />
    <span v-if="failed" :id="`${id}-failed`" class="ui-visually-hidden">{{ t('ui.listFailed') }}</span>
  </div>
</template>

<style scoped>
.ui-select { position: relative; display: flex; align-items: center; min-width: 0; color: var(--ui-ink); }
.ui-select__control {
  flex: 1;
  min-width: 0;
  padding: 0;
  padding-inline: var(--ui-control-px) calc(var(--ui-icon-md) + 2 * var(--ui-control-px));
  appearance: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  /* The browser's own, on top of the colours of field.css. */
  opacity: 1;
}
.ui-select[data-size="sm"] { --ui-icon-md: var(--ui-icon-sm); }
.ui-select__icon { position: absolute; inset-inline-start: var(--ui-control-px); z-index: 1; color: var(--ui-muted); pointer-events: none; }
.ui-select__icon[data-tone="info"] { color: var(--ui-info); }
.ui-select__icon[data-tone="success"] { color: var(--ui-success); }
.ui-select__icon[data-tone="warning"] { color: var(--ui-warning); }
.ui-select__icon[data-tone="danger"] { color: var(--ui-danger); }
.ui-select__icon + .ui-select__control { padding-inline-start: calc(var(--ui-control-px) + var(--ui-icon-md) + var(--ui-space-2)); }
.ui-select__control[data-empty] { color: var(--ui-placeholder); }
.ui-select__control option, .ui-select__group { color: var(--ui-ink); }
.ui-select__control[data-readonly] { padding-inline-end: var(--ui-control-px); background-color: transparent; cursor: default; }
.ui-select__control[data-readonly]:not(:focus-visible) { --_line: var(--ui-divider); }

.ui-select__chevron { position: absolute; inset-inline-end: var(--ui-control-px); display: inline-grid; color: var(--ui-muted); pointer-events: none; }
.ui-select__chevron > * { grid-area: 1 / 1; }
.ui-select__chevron > svg { transition: rotate var(--ui-duration-fast) var(--ui-ease), opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-select:has(> .ui-select__control:open) > .ui-select__chevron > svg { rotate: calc(var(--ui-moves) * 180deg); }
.ui-select__control:disabled ~ .ui-select__chevron { color: var(--ui-disabled-ink); }
/* Options that come fast show no spinner. */
.ui-select__chevron[data-busy] > svg { opacity: 0; transition-delay: var(--ui-loading-delay); }
.ui-select__wait { display: inline-flex; animation: ui-select-wait 0s var(--ui-loading-delay) backwards; }
@keyframes ui-select-wait { from { visibility: hidden; } }
/* A part of the field, as high as it is with its line, not a box in the box. Its ground ends inside that line, also under the pointer. */
.ui-select > .ui-button.ui-select__retry { position: absolute; inset-block: 0; inset-inline-end: 0; height: auto; min-height: 0; background: none; background-clip: padding-box !important; border-color: transparent; border-inline-start-color: var(--ui-divider); border-start-start-radius: 0; border-end-start-radius: 0; }
.ui-select__control:has(~ .ui-select__retry) { padding-inline-end: calc(var(--ui-select-retry, 5rem) + var(--ui-space-2)); }

/* ---- The drawn list: a mouse, and a browser that lets it be drawn. ---- */
@media (hover: hover) and (pointer: fine) {
  @supports (appearance: base-select) {
    .ui-select__control, .ui-select__control::picker(select) { appearance: base-select; }
    .ui-select__control { display: flex; align-items: center; }
    .ui-select__shown { display: flex; flex: 1; align-items: center; gap: var(--ui-space-2); min-width: 0; padding: 0; background: none; border: 0; color: inherit; font: inherit; text-align: start; }
    .ui-select__words { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* Whole or not at all: where it does not fit it wraps onto a second line, and the box is one line high. */
    .ui-select__hint { display: flex; flex: 1 1 0; flex-wrap: wrap; justify-content: flex-end; min-width: 0; height: 1lh; overflow: hidden; color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
    .ui-select__hint::before { content: "\200b"; width: 1px; }
    .ui-select__control::picker-icon { display: none; }
    .ui-select__control::picker(select) {
      --_time: var(--ui-duration-fast);
      /* As high as its rows, up to the height of the other lists. It turns over when that has no
         room, and is cut to the room there is only when neither side has it. 8px stay to the edge. */
      box-sizing: border-box;
      block-size: calc-size(max-content, min(size, var(--ui-control-h) * 7.55 + var(--ui-space-2)));
      min-block-size: 0;
      max-block-size: none;
      /* As wide as the field; under a narrow one as its longest row, like the other lists. */
      max-inline-size: min(max(anchor-size(self-inline), 24rem), 100vw - 2 * var(--ui-space-2));
      margin-block: var(--ui-space-1);
      padding: var(--ui-space-1);
      overflow: hidden auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--ui-border-strong) transparent;
      background: var(--ui-raised);
      color: var(--ui-ink);
      border: var(--ui-border-width) solid var(--ui-raised-line);
      border-radius: var(--ui-radius-card);
      box-shadow: var(--ui-shadow-md);
      position-try-order: normal;
      position-try-fallbacks: flip-block, --ui-select-back, --ui-select-back flip-block, --ui-select-below, --ui-select-above;
      opacity: 0;
      scale: var(--ui-scale-in);
      transform-origin: 50% 0;
      transition: opacity var(--_time) var(--ui-ease-out), scale var(--_time) var(--ui-ease-out), display var(--_time), overlay var(--_time);
      transition-behavior: allow-discrete;
    }
    .ui-select__control:open::picker(select) { --_time: var(--ui-duration); opacity: 1; scale: 1; }
    @starting-style { .ui-select__control:open::picker(select) { opacity: 0; scale: var(--ui-scale-in); } }

    .ui-select__group { padding: 0; font-weight: var(--ui-weight-normal); }
    .ui-select__heading { padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); line-height: var(--ui-leading-tight); }
    .ui-select__nothing { min-height: var(--ui-control-h); padding: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
    .ui-select__nothing::checkmark { display: none; }
  }
}
/* From the end of the field, when the start has no room for a wide one. */
@position-try --ui-select-back { position-area: block-end span-inline-start; }
@position-try --ui-select-below { position-area: block-end span-inline-end; block-size: auto; max-block-size: calc(100% - 0.75rem); }
@position-try --ui-select-above { position-area: block-start span-inline-end; block-size: auto; max-block-size: calc(100% - 0.75rem); }
</style>
