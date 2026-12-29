<script setup lang="ts">
// The refunds of one sailing: the one nobody is sure about on top, the others with a tick each. What is
// left out stays in its place and says who left it out, and what is odd about one stays with it, in or out.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Checkbox from '../../../../../../ui/Checkbox/Checkbox.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { Body, Party, RefundLine } from '../../model'
import { agreed } from '../../rules/desk'
import { fareOf, sumOf } from '../../rules/fares'
import { useWords } from '../../parts/words'
import LookFirst from '../LookFirst.vue'

const props = defineProps<{ body: Extract<Body, { kind: 'payments' }>; closed: boolean; pending: ReadonlySet<string>; error?: { text: string; at?: string | undefined } | null }>()
const emit = defineEmits<{ choose: [line: string, pay: boolean] }>()
const { t } = useI18n()
const { euro } = useWords()

const open = computed(() => props.body.lines.filter((line) => line.choice === 'open'))
const settled = computed(() => props.body.lines.filter((line) => line.choice !== 'open'))
/** The ticked ones; once it is decided those the yes was for, whatever the bank did with them. */
const chosen = computed(() => { const ids = new Set(agreed(props.body).map(({ id }) => id)); return settled.value.filter(({ id }) => ids.has(id)) })
const isRefused = ({ id }: RefundLine): boolean => props.body.refused?.includes(id) === true
/** The sum beside it is that of the ticked ones, so the head counts those. */
const heading = computed(() => {
  const [of, n] = [settled.value.length, chosen.value.length]
  return t(`agents.desk.${open.value.length > 0 ? 'others' : 'all'}${n < of ? 'Kept' : ''}`, { n, of })
})
const travelling = (party: Party): string => (Object.entries(party) as [keyof Party, number][]).map(([who, n]) => t(`agents.desk.party.${who}`, { n }, n)).join(', ')
/** The payments go out from top to bottom. */
const isPaid = (line: RefundLine): boolean => line.choice === 'pay' && settled.value.filter((each) => each.choice === 'pay').indexOf(line) < props.body.paid
</script>

<template>
  <div class="payments">
    <LookFirst v-for="line in open" :key="line.id" class="first" :title="line.doubt?.what ?? ''" :data-booking="line.id">
      <div class="who"><span class="id">{{ line.id }}</span> <strong>{{ line.guest }}</strong> <span>{{ travelling(line.party) }}</span><span class="amount">{{ euro(fareOf(line.party)) }}</span></div>
      <p>{{ line.doubt?.why }}</p>
      <p v-if="error?.at === line.id" class="error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ error.text }}</p>
      <div v-if="!closed" class="choice">
        <Button :id="`line-${line.id}`" data-action="setRefundLine" :loading="pending.has(`leave-${line.id}`)" @click="emit('choose', line.id, false)">{{ t('agents.desk.leaveOut') }}</Button>
        <Button data-action="setRefundLine" :loading="pending.has(`pay-${line.id}`)" @click="emit('choose', line.id, true)">{{ t('agents.desk.payAnyway') }}</Button>
      </div>
    </LookFirst>

    <section>
      <h3 class="sum">{{ heading }}<span class="amount">{{ euro(sumOf(chosen.map((line) => ({ ...line, choice: 'pay' })))) }}</span></h3>
      <TransitionGroup tag="ul" name="ui-list" :aria-label="heading" @before-leave="(row) => row.setAttribute('inert', '')">
        <li v-for="line in settled" :key="line.id" :data-booking="line.id" :data-out="(line.choice === 'leave' && !isRefused(line)) || undefined">
          <component :is="closed ? 'div' : Checkbox" class="line" v-bind="closed ? {} : { modelValue: line.choice === 'pay', name: `pay-${line.id}`, 'data-action': 'setRefundLine' }" @update:model-value="(pay: boolean) => emit('choose', line.id, pay)">
            <span class="cells">
              <span class="id">{{ line.id }}</span>
              <span class="guest">{{ line.guest }}</span>
              <span class="party">{{ isRefused(line) ? t('agents.desk.refusedBank') : line.choice === 'leave' ? t('agents.desk.leftOut') : travelling(line.party) }}<span v-if="line.doubt" class="doubt"><Icon name="triangle-exclamation-point" size="sm" />{{ line.doubt.what }}</span></span>
              <span class="amount">{{ euro(fareOf(line.party)) }}<Icon v-if="pending.has(`pay-${line.id}`) || pending.has(`leave-${line.id}`)" class="paid" name="loader-circle" size="sm" busy :label="t('ui.running')" /><Icon v-else-if="isPaid(line)" class="paid" name="check" size="sm" :label="t('agents.desk.paid')" /></span>
            </span>
          </component>
        </li>
      </TransitionGroup>
    </section>
  </div>
</template>

<style scoped>
.payments { display: grid; gap: var(--ui-space-6); }
.sum { margin: 0 0 var(--ui-space-2); display: flex; justify-content: space-between; align-items: baseline; gap: var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
.id, .amount { font-family: var(--ui-font-figures); font-variant-numeric: tabular-nums lining-nums; }

.first p { margin: var(--ui-space-1) 0 0; max-inline-size: var(--ui-measure); }
.who { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-3); }
.who .amount { margin-inline-start: auto; font-weight: var(--ui-weight-semibold); }
.choice { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); }
.error { display: flex; align-items: center; gap: var(--ui-space-1); font-weight: var(--ui-weight-medium); }

ul { position: relative; margin: 0; padding: 0; list-style: none; }
li { border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.line { inline-size: 100%; }
div.line { padding-block: var(--ui-space-2); }
.line :deep(.ui-checkbox__text) { flex: 1; min-inline-size: 0; }
/* On a phone the party stands under the name; the number is what somebody reads out on the phone, so it stays. */
.cells { display: grid; grid-template-columns: 4rem minmax(0, 1fr) auto; column-gap: var(--ui-space-3); }
.party { grid-area: 2 / 2; }
.amount { text-align: end; }
.cells .amount { grid-area: 1 / 3; }
.cells .id, .party { color: var(--ui-muted); }
.doubt { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-warning-ink); }
@container (min-width: 34rem) {
  .cells { grid-template-columns: 4rem minmax(0, 2fr) minmax(0, 3fr) 6rem; }
  .party { grid-area: 1 / 3; }
  .cells .amount { grid-area: 1 / 4; }
}
[data-out] .guest, [data-out] .amount { color: var(--ui-muted); text-decoration: line-through; }
.paid { margin-inline-start: var(--ui-space-1); color: var(--ui-success-ink); vertical-align: text-bottom; }
</style>
