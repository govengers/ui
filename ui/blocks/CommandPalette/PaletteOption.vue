<script setup lang="ts">
// PaletteOption: one row of a CommandPalette: the sign of its kind, its name with the typed words marked,
// what tells it from the others, and at the end what is set, its keys or that there is more behind it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import Kbd from '../../Kbd/Kbd.vue'
import { highlight } from '../../listbox'
import { ariaKeys } from '../../shortcuts'
import { askOf, unquoted, type PaletteRow } from './rows'

const props = defineProps<{
  row: PaletteRow
  /** The text the list answers. */
  text: string
  active: boolean
  /** It waits for the second Enter. */
  asking: boolean
  /** Where it leads: a link then, so that the browser can open it in another tab or copy its address. */
  href?: string | undefined
}>()
defineSlots<{ mark?: () => unknown }>()

const { t } = useI18n()
const label = computed(() => highlight(props.row.label, unquoted(props.text)))
/** A record may have been found by it; what explains a command is not marked. */
const hint = computed(() => (props.row.hint ? highlight(props.row.hint, props.row.pick ? unquoted(props.text) : '') : []))
</script>

<template>
  <!-- A link where it leads somewhere, a Button where it does something. The keyboard stays in the field: neither is a stop of the Tab key. -->
  <component
    :is="href === undefined ? 'button' : 'a'"
    role="option"
    class="ui-palette-option"
    v-bind="href === undefined ? { type: 'button' } : { href, draggable: false }"
    tabindex="-1"
    :aria-selected="active"
    :aria-keyshortcuts="row.keys && ariaKeys(row.keys)"
    :data-action="row.command?.action"
    :data-record="row.pick && `${row.pick.group}:${row.pick.id}`"
    :data-asking="asking ? (row.command?.danger ? 'danger' : 'run') : undefined"
    :data-all="row.to ? '' : undefined"
  >
    <span class="ui-palette-option__mark"><slot name="mark"><Icon v-if="row.icon" :name="row.icon" size="sm" /></slot></span>
    <span class="ui-palette-option__label"><span v-if="row.before" class="ui-palette-option__before">{{ row.before }}: </span><template v-for="(run, index) in label" :key="index"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
    <span v-if="row.hint" class="ui-palette-option__hint"><template v-for="(run, index) in hint" :key="index"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
    <span v-if="asking" class="ui-palette-option__end">{{ t(askOf(row)) }}</span>
    <span v-else-if="row.detail || row.keys || row.command?.items || row.command?.checked" class="ui-palette-option__end">
      <span v-if="row.detail">{{ row.detail }}</span>
      <Kbd v-if="row.keys" :keys="row.keys" hint />
      <Icon v-if="row.command?.checked" name="check" size="sm" :label="t('ui.paletteSet')" />
      <Icon v-if="row.command?.items" name="chevron-right" size="sm" />
    </span>
  </component>
</template>

<style scoped>
/* Wide, the rows share the columns of the list, so that what tells them apart stands on one edge. */
.ui-palette-option {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  width: 100%;
  min-height: max(2.25rem, var(--ui-control-h-sm));
  padding: var(--ui-space-1) var(--ui-space-2);
  border: var(--ui-border-width) solid transparent;
  background: none;
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-card) - var(--ui-space-1) - var(--ui-border-width)));
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading-tight);
  color: inherit;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
}
/* It stands for the focus, which the field keeps without a ring: a line as strong as that, for in some looks the ground alone is hardly seen. */
.ui-palette-option[aria-selected="true"] { border-color: var(--ui-focus); background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-palette-option > * { grid-row: 1; }
.ui-palette-option__mark { display: none; place-items: center; min-width: var(--ui-icon-sm); color: var(--ui-muted); }
/* A list without a single sign keeps no room for one. */
[data-icons] .ui-palette-option__mark { display: grid; grid-column: 1; }
/* Two lines before anything is cut: the end of a name may be what tells it from the next. */
.ui-palette-option__label, .ui-palette-option__hint { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; }
.ui-palette-option__label { grid-column: -4 / -2; }
.ui-palette-option:has(> .ui-palette-option__hint) > .ui-palette-option__label { grid-column: -4; min-width: 11rem; }
.ui-palette-option__hint { grid-column: -3; min-width: 0; color: var(--ui-muted); }
/* A long one breaks: the name keeps its room. */
.ui-palette-option__end { grid-column: -2; min-width: 0; overflow-wrap: anywhere; text-align: end; display: inline-flex; align-items: center; justify-content: flex-end; gap: var(--ui-space-2); color: var(--ui-muted); }
.ui-palette-option__before { color: var(--ui-muted); }
/* No record, a way on. */
.ui-palette-option[data-all]:not([aria-selected="true"]) { color: var(--ui-link); }
.ui-palette-option[aria-selected="true"] > *, .ui-palette-option[aria-selected="true"] .ui-palette-option__before { color: inherit; }
.ui-palette-option[data-asking] > .ui-palette-option__end { font-weight: var(--ui-weight-medium); }
.ui-palette-option[data-asking="danger"] > .ui-palette-option__end { color: var(--ui-danger); }
mark { background: none; color: inherit; font-weight: var(--ui-weight-semibold); }

/* On a phone and beside a preview a row is narrow: what tells it apart stands under its name. */
@container palette-list (max-width: 32rem) {
  .ui-palette-option { grid-template-columns: minmax(0, 1fr) fit-content(40%); column-gap: var(--ui-space-2); }
  [data-icons] .ui-palette-option { grid-template-columns: auto minmax(0, 1fr) fit-content(40%); }
  .ui-palette-option > * { grid-row: 1 / span 2; }
  /* Here a line is short, and two branches of one customer may differ at the end only. */
  .ui-palette-option__label, .ui-palette-option__hint { -webkit-line-clamp: 4; }
  .ui-palette-option__label { grid-column: -3; }
  .ui-palette-option:has(> .ui-palette-option__hint) > .ui-palette-option__label { grid-column: -3; grid-row: 1; min-width: 0; align-self: end; }
  .ui-palette-option__hint { grid-column: -3; grid-row: 2; align-self: start; font-size: var(--ui-text-xs); line-height: var(--ui-leading); }
  /* The question stands under the whole name of what it is about. */
  .ui-palette-option[data-asking] > .ui-palette-option__end { grid-column: -3 / -1; grid-row: 3; justify-self: start; }
}

/* Grounds go in a contrast theme and a transparent line gets a colour: only the marked row may have one. */
@media (forced-colors: active) {
  .ui-palette-option { border-color: Canvas; }
  .ui-palette-option[aria-selected="true"] { forced-color-adjust: none; border-color: Highlight; background: Highlight; color: HighlightText; }
  .ui-palette-option[aria-selected="true"][data-asking] > .ui-palette-option__end { color: inherit; }
}
</style>
