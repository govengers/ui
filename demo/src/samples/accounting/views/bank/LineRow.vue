<script setup lang="ts">
// One line of the statement: when, who, what it belongs to, how much, and the one thing to do with it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import { useWords } from '../../parts/words'
import type { Line } from '../../rules/types'
import { isWaiting, notesOn, settles } from '../../state/derived'
import { proposalOf } from '../../state/reason'

const props = defineProps<{
  line: Line
  /** The one Tab stops at. */
  current: boolean
  /** The one whose details are shown. */
  marked: boolean
}>()
const emit = defineEmits<{ open: []; confirm: []; choose: [] }>()
const { t } = useI18n()
const { money, shortDate, person, time, say } = useWords()

const asked = computed(() => (isWaiting(props.line) ? notesOn('lines', props.line.id).at(-1) : undefined))
const fits = computed(() => settles(props.line))
/** The proposal, or who was asked; for a proposal that no longer fits, why. */
const says = computed(() => {
  if (asked.value) return t('accounting.bank.asking.waiting', { person: person(asked.value.to!), time: time(asked.value.at) })
  const { match } = props.line
  if (!props.line.placed && match?.kind === 'items' && !fits.value) return t('accounting.refused.paidMeanwhile', { number: match.items[0]?.id ?? '' })
  return say('accounting.bank.proposal', proposalOf(props.line))
})
</script>

<template>
  <li class="line" :data-plain="line.placed || asked ? '' : undefined" :data-marked="marked || undefined" :data-line="line.id">
    <span class="date">{{ shortDate(line.date) }}</span>
    <span class="who">
      <button type="button" class="open" :tabindex="current ? 0 : -1" :aria-current="marked || undefined" :data-main="line.placed || asked ? '' : undefined" @click="emit('open')">{{ line.party }}</button>
      <span class="says" :data-unknown="(!line.match && !asked) || undefined">{{ says }}</span>
    </span>
    <span class="amount">{{ money(line.amount) }}</span>
    <span v-if="!line.placed && !asked" class="act">
      <Button
        size="sm" :variant="marked ? 'secondary' : 'ghost'" :tabindex="current ? 0 : -1" data-main
        :data-action="fits ? 'placeLine' : 'findMatch'" :aria-label="`${t(fits ? 'accounting.bank.confirm' : 'accounting.bank.choose')}, ${line.party}`"
        @click="fits ? emit('confirm') : emit('choose')"
      >{{ t(fits ? 'accounting.bank.confirm' : 'accounting.bank.choose') }}</Button>
    </span>
  </li>
</template>

<style scoped>
.line { position: relative; display: grid; grid-template-columns: 3.5rem minmax(0, 1fr) auto 5.5rem; align-items: center; column-gap: var(--ui-space-4); width: 100%; padding: calc(var(--ui-space-1) * 1.5) var(--ui-space-3); line-height: var(--ui-leading-tight); border-block-end: var(--ui-border-width) solid var(--ui-table-rule); }
.line[data-plain] { grid-template-columns: 3.5rem minmax(0, 1fr) auto; }
.date { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.who { display: grid; min-width: 0; }
.open { all: unset; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: var(--ui-weight-medium); color: var(--ui-ink); cursor: pointer; }
/* The whole row opens the line; the button at its end stays its own. */
.open::after { content: ''; position: absolute; inset: 0; }
.open:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: -2px; border-radius: var(--ui-item-radius); }
.says { overflow-wrap: anywhere; text-wrap: pretty; font-size: var(--ui-text-sm); color: var(--ui-ink-2); }
.says[data-unknown] { color: var(--ui-warning-ink); }
.amount { text-align: end; white-space: nowrap; font-family: var(--ui-font-figures); }
.act { --ui-button-ghost-ink: var(--ui-accent); position: relative; z-index: 1; display: flex; justify-content: flex-end; }
.line[data-marked] { border-radius: var(--ui-item-radius); background: var(--ui-selected-page); color: var(--ui-on-selected); }
@media (hover: hover) { .line:not([data-marked]):hover { background: var(--ui-surface-2); } }
@container lines (max-width: 30rem) {
  .line, .line[data-plain] { grid-template: 'who amount' auto 'says act' auto / minmax(0, 1fr) auto; row-gap: var(--ui-space-1); padding-inline: 0; }
  .date { display: none; }
  .who { display: contents; }
  .open { grid-area: who; }
  .says { grid-area: says; }
  .amount { grid-area: amount; }
  /* What a finger can hit reaches into the free room around it; the row stays two lines. */
  .act { grid-area: act; margin-block: calc(-1 * var(--ui-space-2)); }
}
</style>
