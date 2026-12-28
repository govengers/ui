<script setup lang="ts">
// What was looked at before a person has to decide. What is wrong stands open, with the line on the
// page and the other document one press away; what is fine is one line that opens.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Id } from '../model/types'
import { usePlace } from '../parts/place'
import type { Check } from '../rules/checks'
import { useCheckText } from './findings'

const props = defineProps<{ checks: readonly Check[]; names: Record<Id, string> }>()
defineEmits<{ open: [id: Id, marked: string[]]; shown: [] }>()
const { t } = useI18n()
const { show } = usePlace()

const failed = computed(() => props.checks.filter(({ ok }) => !ok))
const passed = computed(() => props.checks.filter(({ ok }) => ok))
const textOf = useCheckText()
</script>

<template>
  <div class="checks">
    <div v-for="check in failed" :key="check.id" class="failed">
      <Icon name="triangle-alert" class="sign" />
      <div>
        <p class="what">{{ textOf(check, names) }}</p>
        <p v-for="line in check.lines" :key="line.block" class="line">{{ t('documents.desk.checks.offerLine', { text: line.text, billed: `${line.billed} ${line.unit}`, offered: `${line.offered} ${line.unit}` }) }}</p>
        <p class="ways">
          <Button v-if="check.lines?.[0]" size="sm" @click="show(check.lines[0].block); $emit('shown')">{{ t('documents.desk.checks.show') }}</Button>
          <Button v-if="check.document" size="sm" @click="$emit('open', check.document, (check.lines ?? []).map(({ block }) => block))">{{ t(check.id === 'offer' ? 'documents.desk.checks.openOffer' : 'documents.desk.checks.openOther') }}</Button>
        </p>
      </div>
    </div>
    <details v-if="passed.length > 0" class="passed">
      <summary><Icon name="check" class="sign" />{{ failed.length > 0 ? t('documents.desk.checks.passed', { n: passed.length }, passed.length) : t('documents.desk.checks.allPassed', { n: passed.length }, passed.length) }}<Icon name="chevron-down" class="more" /></summary>
      <ul><li v-for="check in passed" :key="check.id">{{ textOf(check, names) }}</li></ul>
    </details>
  </div>
</template>

<style scoped>
.checks { display: grid; gap: var(--ui-space-3); }
p { margin: 0; }
.failed { display: grid; grid-template-columns: 1.25rem minmax(0, 1fr); gap: var(--ui-space-2); }
.failed .sign { margin-block-start: .2em; color: var(--ui-warning); }
.what { font-size: var(--ui-text-md); font-weight: 600; text-wrap: balance; }
.line { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.ways { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: var(--ui-space-2); }
summary { display: flex; align-items: center; gap: var(--ui-space-2); padding-block: var(--ui-space-1); border-radius: var(--ui-radius-control); color: var(--ui-ink-2); font-size: var(--ui-text-sm); cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
@media (hover: hover) { summary:hover { color: var(--ui-ink); } }
@media (pointer: coarse) { summary { min-block-size: var(--ui-touch-target, 2.75rem); } }
summary { user-select: none; }
.passed .sign { flex: 0 0 1.25rem; color: var(--ui-success); }
.more { transition: rotate var(--ui-duration-fast) var(--ui-ease-out); }
.passed[open] .more { rotate: 180deg; }
.passed ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: var(--ui-space-1) 0 0 1.75rem; color: var(--ui-ink-2); font-size: var(--ui-text-sm); list-style: none; }
</style>
