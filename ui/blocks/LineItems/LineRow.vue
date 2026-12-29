<script setup lang="ts">
// LineRow: one line as a row, its fields under the heads of the columns. At rest it reads like a printed
// line, also under a finger; the line somebody is in shows its fields, and the pointer the one it is on. The
// number of the line is also what it is moved by, and a press on it opens what else can be done.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import { useLinesContext } from './context'
import LineCell from './LineCell.vue'
import type { Line, LineErrors } from './lines'
import LineOff from './LineOff.vue'

const props = defineProps<{
  line: Line
  /** Its place in the array. */
  index: number
  /** What people call it by; words between the lines have none. */
  number?: number | undefined
  /** What it comes to; null while something is missing. */
  amount?: number | null | undefined
  /** What a discount is taken off. */
  above?: number | undefined
  errors?: LineErrors | undefined
  /** In the place of an amount: what is missing. */
  lacks?: string | undefined
  /** The empty row after the last line: writing in it makes the next one. */
  blank?: boolean | undefined
}>()

const { t } = useI18n()
const { fields, money, itemOf, nameOf, remove, menuOf } = useLinesContext()

const rest = computed(() => (props.line.kind || props.blank ? [] : fields.value.slice(1)))
/** The menu of a hundred rows is only made for those somebody comes near. */
const near = ref(false)
const entries = computed(() => (near.value ? menuOf(props.line.id) : []))

const called = computed(() => nameOf(props.line))
function toField(event: MouseEvent): void {
  event.preventDefault()
  ;(event.currentTarget as Element).parentElement!.querySelector<HTMLElement>('[data-cell] :is(textarea, input)')?.focus()
}
</script>

<template>
  <div class="ui-line-row" role="row" v-bind="blank ? {} : itemOf(line.id)" :data-line="line.id" :data-kind="line.kind" :data-blank="blank || undefined" @pointerenter="near = true" @focusin="near = true">
    <!-- The plus is no button of its own: the field beside it is where one writes, and a press on the sign goes there. -->
    <div class="ui-line-row__start" role="cell" @mousedown="blank && toField($event)">
      <Icon v-if="blank" name="plus" size="sm" class="ui-line-row__plus" />
      <Menu v-else :items="entries" align="start" :label="t('ui.lineMore', { line: called })">
        <template #trigger="{ toggle, expanded }">
          <button type="button" class="ui-line-row__grip" tabindex="-1" data-drag-grip v-bind="expanded" :aria-label="t('ui.lineMore', { line: called })" @click="toggle">
            <span class="ui-line-row__number">{{ number }}</span>
            <Icon name="grip-vertical" size="sm" class="ui-line-row__dots" />
          </button>
        </template>
      </Menu>
    </div>
    <div class="ui-line-row__cell" role="cell" :aria-colspan="line.kind === 'text' ? fields.length + 1 : undefined" data-cell="text"><LineCell field="text" :line="line" :index="index" :number="number" :error="errors?.text" :blank="blank" /></div>
    <div v-if="line.kind === 'discount'" class="ui-line-row__off" role="cell" :aria-colspan="fields.length - 1" data-cell="quantity">
      <LineOff :line="line" :index="index" :above="above" :error="errors?.discount ?? errors?.price" />
      <bdi v-if="above !== undefined" class="ui-line-row__above">{{ t('ui.lineOff', { amount: money(above) }) }}</bdi>
    </div>
    <div v-for="field in rest" :key="field" class="ui-line-row__cell" role="cell" :data-cell="field">
      <LineCell :field="field" :line="line" :index="index" :number="number" :error="errors?.[field]" />
    </div>
    <div v-if="line.kind !== 'text' && !blank" class="ui-line-row__amount" role="cell"><span v-if="lacks" class="ui-line-row__lacks">{{ lacks }}</span><bdi v-else>{{ amount == null ? '' : money(amount) }}</bdi></div>
    <div class="ui-line-row__end" role="cell">
      <button v-if="!blank" type="button" class="ui-line-row__remove" data-remove tabindex="-1" :aria-label="t('ui.lineDeleteThis', { line: called })" :title="t('ui.lineDelete')" @click="remove(line.id, $event)"><Icon name="trash" size="sm" /></button>
    </div>
  </div>
</template>

<style scoped>
.ui-line-row {
  /* The fields are as high as a small control; what the look wants more stands above and below them. In whole pixels, or the
     browser rounds the words of a field and the amount beside it to different ones. */
  --_air: max(var(--ui-border-width), round(down, (var(--ui-table-row-min) - var(--ui-control-h-sm) - var(--ui-border-width)) / 2, 1px));
  --ui-control-px: var(--ui-space-2);
  position: relative;
  display: grid;
  grid-template-columns: var(--_columns);
  column-gap: var(--_gap);
  align-items: start;
  width: 100%;
  min-height: var(--ui-table-row-min);
  padding-block: var(--_air);
  border-block-end: var(--ui-border-width) solid var(--ui-table-rule);
  scroll-margin-block: var(--ui-space-8);
  /* An even height: at an odd one a field and the words beside it are rounded to different pixels. */
  line-height: round(down, 1lh, 2px);
}
.ui-line-row[data-blank] { border-block-end: 0; }
.ui-line-row[data-lifted="pointer"] { display: none; }
.ui-line-row__cell { min-width: 0; }
.ui-line-row__off { grid-column: 3 / -3; display: flex; align-items: start; gap: var(--_gap); min-width: 0; }
.ui-line-row[data-kind="text"] > .ui-line-row__cell { grid-column: 2 / -2; }
.ui-line-row[data-kind="text"] :deep(.ui-control) { font-weight: var(--ui-weight-medium); }
.ui-line-row[data-blank] > .ui-line-row__cell { grid-column: 2 / -2; }
.ui-line-row > .ui-line-row__end { grid-column: -2; }
:is(.ui-line-row__amount, .ui-line-row__above) { display: flex; align-items: center; justify-content: flex-end; min-height: var(--ui-control-h-sm); padding-inline: calc(var(--ui-space-2) + var(--ui-border-width)); font-family: var(--ui-font-figures); font-size: max(var(--ui-field-text-min), var(--ui-table-text)); white-space: nowrap; }
.ui-line-row__lacks { color: var(--ui-warning-ink); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); }
/* Under the prices; a longer one goes on into the empty columns beside it. */
.ui-line-row__above { min-width: var(--_price); padding-inline-start: 0; color: var(--ui-muted); }

/* What is wrong with a narrow field is said on one line, out to the side where the row is empty under the others.
   Only the first one: the next has the width of its own column. */
.ui-line-row__cell:not([data-cell="text"]) :deep(:is(.ui-field__error, .ui-field__note)), .ui-line-row__off :deep(:is(.ui-field__error, .ui-field__note)) { justify-self: end; width: max-content; max-width: 20rem; }
:is(.ui-line-row__cell, .ui-line-row__off):has([data-invalid]) ~ .ui-line-row__cell :deep(:is(.ui-field__error, .ui-field__note)) { width: auto; max-width: 100%; }

/* ---- Fields that read like print, until somebody is in the line ---- */
.ui-line-row :deep(.ui-control) { font-size: max(var(--ui-field-text-min), var(--ui-table-text)); }
.ui-line-row :deep(:is([data-cell="quantity"], [data-cell="price"], [data-cell="discount"]) input) { font-family: var(--ui-font-figures); }
.ui-line-row:not(:focus-within) :deep(.ui-control:not([data-invalid], [aria-invalid="true"])) { background-color: transparent; --_line: transparent; }
.ui-line-row:not(:focus-within) :deep(:is(.ui-select__chevron, .ui-combobox__chevron, input:placeholder-shown + .ui-number__unit)) { opacity: 0; }
.ui-line-row:focus-within :deep(.ui-control:not([data-invalid], [aria-invalid="true"], :focus-visible, :has(> .ui-control__native:focus-visible))) { --_line: var(--ui-border); }
/* What a sum comes to hangs under its field: beside it there is no room, and the unit it is for has to be read. */
.ui-line-row__cell[data-cell="price"] :deep(.ui-money-input__result) { position: absolute; z-index: 1; inset-block-start: calc(100% + var(--ui-space-1)); inset-inline-end: calc(-1 * var(--ui-border-width)); padding: 0 var(--ui-space-2); background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-sm); box-shadow: var(--ui-shadow-md); font-family: var(--ui-font-figures); white-space: nowrap; }
@media (hover: hover) {
  /* Only a pointer that moves: one that rests while somebody types lights up nothing. */
  [data-pointing] .ui-line-row :deep(.ui-control:not([data-invalid], [aria-invalid="true"], :focus-visible, :has(> .ui-control__native:focus-visible)):hover) { --_line: var(--ui-field-line-hover); }
  [data-pointing] .ui-line-row :deep(:is(.ui-select, .ui-combobox):hover > :is(.ui-select__chevron, .ui-combobox__chevron)) { opacity: 1; }
}

/* ---- The number of the line, which is its grip ---- */
.ui-line-row__start, .ui-line-row__end { display: grid; justify-items: center; }
.ui-line-row__plus { margin-block: calc((var(--ui-control-h-sm) - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
.ui-line-row__grip, .ui-line-row__remove { position: relative; display: inline-grid; place-content: center; place-items: center; width: calc(var(--_side) - var(--ui-space-1)); height: var(--ui-control-h-sm); padding: 0; background: none; border: 0; border-radius: var(--ui-radius-control); color: var(--ui-muted); }
.ui-line-row__grip { cursor: grab; touch-action: none; }
@media (hover: hover) {
  .ui-line-row__grip > * { grid-area: 1 / 1; }
  .ui-line-row__dots, .ui-line-row__remove { opacity: 0; }
  .ui-line-row:is(:focus-within, [data-pointing] :hover) :is(.ui-line-row__dots, .ui-line-row__remove), .ui-line-row__grip[aria-expanded="true"] > .ui-line-row__dots { opacity: 1; }
  .ui-line-row:is(:focus-within, [data-pointing] :hover) .ui-line-row__number, .ui-line-row__grip[aria-expanded="true"] > .ui-line-row__number { opacity: 0; }
  :is(.ui-line-row__grip, .ui-line-row__remove):hover { background: var(--ui-surface-2); color: var(--ui-ink); }
}
@media (hover: none) {
  /* Dots and number beside each other; the bin only in the line somebody is in, and in the menu of all. */
  .ui-line-row__grip { grid-auto-flow: column; column-gap: calc(var(--ui-space-1) / 2); }
  .ui-line-row__grip, .ui-line-row__remove { width: 100%; }
  .ui-line-row__number:empty { display: none; }
  .ui-line-row:not(:focus-within) .ui-line-row__remove { visibility: hidden; }
}
:is(.ui-line-row__grip, .ui-line-row__remove):active { background: var(--ui-surface-3); }
</style>
