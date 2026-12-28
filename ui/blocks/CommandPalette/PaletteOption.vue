<script setup lang="ts">
// PaletteOption: one row of a CommandPalette: the sign of its kind, its name with the typed words marked,
// what tells it from the others, and at the end what is set, its keys or that there is more behind it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../Icon/Icon.vue'
import Kbd from '../../Kbd/Kbd.vue'
import { highlight } from '../../listbox'
import { ariaKeys } from '../../shortcuts'
import type { PaletteRow } from './rows'

const props = defineProps<{
  row: PaletteRow
  /** The text the list answers. */
  text: string
  active: boolean
  /** It cannot be taken back and waits for the second Enter. */
  asking: boolean
}>()
defineSlots<{ mark?: () => unknown }>()

const { t } = useI18n()
const label = computed(() => highlight(props.row.label, props.text))
/** A record may have been found by it; what explains a command is not marked. */
const hint = computed(() => (props.row.hint ? highlight(props.row.hint, props.row.pick ? props.text : '') : []))
</script>

<template>
  <div
    role="option"
    class="ui-palette-option"
    :aria-selected="active"
    :aria-keyshortcuts="row.keys && ariaKeys(row.keys)"
    :data-action="row.command?.action"
    :data-asking="asking || undefined"
    :data-all="row.to ? '' : undefined"
  >
    <span class="ui-palette-option__mark"><slot name="mark"><Icon v-if="row.icon" :name="row.icon" size="sm" /></slot></span>
    <span class="ui-palette-option__label"><template v-for="(run, index) in label" :key="index"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
    <span v-if="row.hint" class="ui-palette-option__hint"><template v-for="(run, index) in hint" :key="index"><mark v-if="run.match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
    <span v-if="asking" class="ui-palette-option__end">{{ t('ui.paletteAgain') }}</span>
    <span v-else-if="row.detail || row.keys || row.command?.items || row.command?.checked" class="ui-palette-option__end">
      <span v-if="row.detail">{{ row.detail }}</span>
      <Kbd v-if="row.keys" :keys="row.keys" hint />
      <Icon v-if="row.command?.checked" name="check" size="sm" :label="t('ui.paletteSet')" />
      <Icon v-if="row.command?.items" name="chevron-right" size="sm" />
    </span>
  </div>
</template>

<style scoped>
.ui-palette-option {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-height: max(2.25rem, var(--ui-control-h-sm));
  padding-inline: var(--ui-space-2);
  border-radius: var(--ui-radius-sm);
  /* Without grounds (forced colours) the marked row has this edge. */
  border: var(--ui-border-width) solid transparent;
  font-size: var(--ui-text-sm);
  line-height: var(--ui-leading-tight);
  cursor: pointer;
}
.ui-palette-option[aria-selected="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-palette-option__mark { flex: none; display: none; place-items: center; min-width: var(--ui-icon-sm); color: var(--ui-muted); }
/* A list without a single sign keeps no room for one. */
[data-icons] .ui-palette-option__mark { display: grid; }
.ui-palette-option__label { flex: 0 1 auto; min-width: min(50%, 12rem); max-width: max-content; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-palette-option__hint { flex: 0 4 auto; min-width: 0; overflow: hidden; color: var(--ui-muted); text-overflow: ellipsis; white-space: nowrap; }
.ui-palette-option__end { flex: none; display: inline-flex; align-items: center; gap: var(--ui-space-2); max-width: 45%; margin-inline-start: auto; padding-inline-start: var(--ui-space-2); color: var(--ui-muted); }
.ui-palette-option[data-all]:not([aria-selected="true"]) { color: var(--ui-muted); }
.ui-palette-option[aria-selected="true"] :is(.ui-palette-option__hint, .ui-palette-option__end, .ui-palette-option__mark) { color: inherit; }
.ui-palette-option[data-asking] .ui-palette-option__end { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
mark { background: none; color: inherit; font-weight: var(--ui-weight-semibold); }
@media (forced-colors: active) { .ui-palette-option[aria-selected="true"] { border-color: Highlight; } }

/* On a phone and beside a preview a row is narrow: what tells it apart stands under its name. */
@container palette-list (max-width: 32rem) {
  .ui-palette-option:has(> .ui-palette-option__hint) { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-auto-flow: column; row-gap: 0; padding-block: var(--ui-space-1); }
  [data-icons] .ui-palette-option:has(> .ui-palette-option__hint) { grid-template-columns: auto minmax(0, 1fr) auto; }
  .ui-palette-option__mark, .ui-palette-option__end { grid-row: 1 / span 2; }
  .ui-palette-option__label { max-width: none; }
  .ui-palette-option:has(> .ui-palette-option__hint) :is(.ui-palette-option__label, .ui-palette-option__hint) { grid-column: 1; min-width: 0; max-width: none; }
  [data-icons] .ui-palette-option:has(> .ui-palette-option__hint) :is(.ui-palette-option__label, .ui-palette-option__hint) { grid-column: 2; }
  .ui-palette-option:has(> .ui-palette-option__hint) .ui-palette-option__label { grid-row: 1; align-self: end; }
  .ui-palette-option__hint { grid-row: 2; align-self: start; font-size: var(--ui-text-xs); }
  .ui-palette-option__end { grid-column: -2; max-width: none; }
}
</style>
