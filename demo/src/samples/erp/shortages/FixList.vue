<script setup lang="ts">
// What helps against the shortage: tick one or several, and the chart, the orders and the sentence
// beside the button say at once what that would do. A tick changes nothing yet. One that is carried out
// goes, and the others close up: give it a `key` for the part, or they would travel to those of another one.
import { useI18n } from 'vue-i18n'
import Checkbox from '../../../../../ui/Checkbox/Checkbox.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { FixKind } from '../rules/fixes'
import { useWords } from '../words'
import type { ShownFix } from '../world/reads'
import { titleOf } from './say'

const picks = defineModel<FixKind[]>({ required: true })
defineProps<{
  fixes: readonly ShownFix[]
  /** No customer order is late because of this part: the column about them says nothing. */
  noOrders: boolean
  disabled: boolean
}>()
const { t } = useI18n()
const words = useWords()

function note({ key, data }: ShownFix): string {
  const which = key === 'later' ? (data['stock'] === 1 ? 'laterStock' : 'laterNote') : key === 'order' && data['freight'] === 0 ? 'orderFree' : `${key}Note`
  return words.value.say(`erp.fix.${which}`, data)
}
const effect = ({ alone }: ShownFix): string => (alone === 0 ? t('erp.shortages.aloneNone') : t('erp.shortages.alone', { n: alone }, alone))
</script>

<template>
  <fieldset class="fixes" :data-orders="noOrders ? undefined : true">
    <legend><slot /></legend>
    <div class="head" aria-hidden="true"><span /><span>{{ t('erp.shortages.effective') }}</span><span>{{ t('erp.shortages.cost') }}</span><span v-if="!noOrders">{{ t('erp.shortages.effect') }}</span></div>
    <TransitionGroup tag="div" name="ui-list" class="rows" @before-leave="(row) => row.setAttribute('inert', '')">
      <Checkbox v-for="fix in fixes" :key="fix.key" v-model="picks" class="fix" :value="fix.key" :name="`fix-${fix.key}`" :disabled="disabled">
        <span class="line">
          <span class="what">
            <span class="title">{{ titleOf(fix, t, words) }}</span>
            <span class="note">{{ note(fix) }}</span>
            <span v-for="over in fix.overload" :key="`${over.op} ${over.day}`" class="over"><Icon name="triangle-exclamation-point" size="sm" />{{ words.say('erp.shortages.over', { ...over }) }}</span>
          </span>
          <span class="day"><span class="named">{{ t('erp.shortages.since') }}&nbsp;</span>{{ words.day(fix.day) }}</span>
          <span class="cost">{{ fix.cost === 0 ? t('erp.shortages.free') : words.money(fix.cost) }}</span>
          <span v-if="!noOrders" class="effect" :data-none="fix.alone === 0 || undefined"><span class="under">{{ effect(fix) }}</span><span class="named">{{ fix.alone === 0 ? effect(fix) : t('erp.shortages.aloneSaid', { n: fix.alone }, fix.alone) }}</span></span>
        </span>
      </Checkbox>
    </TransitionGroup>
  </fieldset>
</template>

<style scoped>
.fixes { --_cells: minmax(0, 1fr) 4rem 5.5rem; display: grid; min-width: 0; margin: 0; padding: 0; border: 0; container-type: inline-size; }
.fixes[data-orders] { --_cells: minmax(0, 1fr) 4rem 5.5rem 6rem; }
legend { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); width: 100%; padding: 0; }
.head, .line { display: grid; grid-template-columns: var(--_cells); column-gap: var(--ui-space-4); }
.head { padding-inline-start: calc(var(--ui-space-5) + var(--ui-space-3)); padding-block-end: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-xs); }
.head > :nth-child(n + 3), .cost, .effect { text-align: end; }
.rows { position: relative; }
/* Closing up, a row goes over the one that fades there, or for a moment two sentences would be printed on each other. */
.fix.ui-list-move { position: relative; z-index: 1; background: var(--ui-surface); }
.fix { width: 100%; padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-md); }
.fix :deep(.ui-checkbox__text), .fix :deep(.ui-checkbox__label) { flex: 1; min-width: 0; }
.line { align-items: baseline; }
.what { display: grid; min-width: 0; }
.title { font-weight: var(--ui-weight-medium); }
.note, .over { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.over { flex-basis: 100%; display: flex; align-items: flex-start; gap: var(--ui-space-1); color: var(--ui-warning-ink); }
.over > svg { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.day, .cost, .effect { font-variant-numeric: tabular-nums lining-nums; white-space: nowrap; }
.effect[data-none] { color: var(--ui-muted); }
/* Room for the fix and its note in one line. */
@container (min-width: 44rem) { .what { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-3); } }
/* Too narrow for columns: the facts stand under the sentence, and each says what it is. */
.named { display: none; }
@container (max-width: 34rem) {
  .head, .under { display: none; }
  .named { display: inline; }
  legend { padding-block-end: var(--ui-space-2); }
  .line { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-3); }
  .what { flex: 1 1 100%; }
}
</style>
