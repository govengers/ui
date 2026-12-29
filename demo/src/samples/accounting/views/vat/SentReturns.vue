<script setup lang="ts">
// The returns that went out for one month, the last one first, each with its receipt to take along: a
// corrected return replaces what the tax office goes by, and not what was sent before.
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import { useI18n } from 'vue-i18n'
import { useWords } from '../../parts/words'
import type { SentReturn } from '../../rules/types'
import { isImported, useProtocol } from './protocol'

const props = defineProps<{
  title: string
  month: string
  /** In the order they went out, from the first on. */
  returns: readonly SentReturn[]
}>()
const { t } = useI18n()
const { money, date, time } = useWords()
const protocol = useProtocol()
const when = ({ filedAt }: SentReturn): string => [date(filedAt), time(filedAt)].filter(Boolean).join(', ')
const list = (): { sent: SentReturn; nth: number }[] => props.returns.map((sent, nth) => ({ sent, nth })).reverse()
</script>

<template>
  <section class="sent">
    <h2>{{ title }}</h2>
    <ul>
      <li v-for="{ sent, nth } in list()" :key="sent.ticket">
        <span class="what"><span class="when">{{ when(sent) }}</span><span class="amount">{{ money(sent.figures['83'] ?? 0) }}</span><span class="ticket">{{ isImported(sent.ticket) ? t('accounting.vat.receipt.imported') : sent.ticket }}</span></span>
        <Button variant="ghost" :label="t('accounting.vat.sent.download', { when: when(sent), ticket: isImported(sent.ticket) ? t('accounting.vat.receipt.imported') : sent.ticket })" @click="protocol(month, sent, nth)"><template #icon><Icon name="download" /></template></Button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.sent { display: grid; gap: var(--ui-space-2); }
h2 { margin: 0; font-size: var(--ui-text-md); }
ul { margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.what { display: grid; grid-template-columns: 1fr auto; column-gap: var(--ui-space-4); flex: 1; min-width: 0; }
.amount { font-family: var(--ui-font-figures); }
.ticket { grid-column: 1 / -1; color: var(--ui-muted); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
</style>
