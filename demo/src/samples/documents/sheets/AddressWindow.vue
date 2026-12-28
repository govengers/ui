<script setup lang="ts">
// The address as it shows in the window of the envelope, the sender small above it, and beside it the
// facts of the paper (numbers, contact) with its date.
import { computed } from 'vue'
import { company } from '../model/people'
import { partnerOf } from '../model/partners'
import type { Day, Id } from '../model/types'
import { printDay } from '../papers/print'
import type { Fact } from '../papers/types'

const props = defineProps<{ from: Id; to?: readonly string[]; date: Day; facts: readonly Fact[]; dateLabel?: string }>()
const sender = computed(() => (props.from === company.id ? company : partnerOf(props.from)))
const recipient = computed(() => props.to ?? [company.name, 'Accounting', ...company.address])
</script>

<template>
  <div class="window">
    <i v-for="top of [105, 148.5, 210]" :key="top" class="fold" :style="{ insetBlockStart: `calc(${top} * var(--mm))` }" aria-hidden="true" />
    <div>
      <p class="sender">{{ sender.name }}, {{ sender.address.join(', ') }}</p>
      <p v-for="line of recipient" :key="line">{{ line }}</p>
    </div>
    <dl class="facts">
      <div v-for="fact of facts" :key="fact.id" :data-block="fact.id"><dt>{{ fact.label }}</dt><dd>{{ fact.text }}</dd></div>
      <div data-block="date"><dt>{{ dateLabel ?? 'Date' }}</dt><dd>{{ printDay(date) }}</dd></div>
    </dl>
  </div>
</template>

<style scoped>
.sender { font-size: calc(6 * var(--pt)); line-height: 1.6; border-block-end: calc(.4 * var(--pt)) solid currentColor; inline-size: fit-content; margin-block-end: calc(1.5 * var(--mm)); }
</style>
