<script setup lang="ts">
// Which two versions stand against each other. Each says who made it and when; the other one is no choice.
import { useI18n } from 'vue-i18n'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import { dayOf } from '../model/time'
import { useWords } from '../words'
import type { ShownVersion } from '../world'

const props = defineProps<{ versions: readonly ShownVersion[]; from: ShownVersion; to: ShownVersion }>()
defineEmits<{ choose: [side: 'from' | 'to', version: number] }>()
const { t } = useI18n()
const words = useWords()
const options = (other: ShownVersion): { value: number; label: string; hint: string }[] => props.versions.filter(({ number }) => number !== other.number).map(({ number, at, byName, note }) => ({ value: number, label: t('documents.compare.label', { n: number, day: words.value.soon(dayOf(at)), person: byName }), hint: note }))
</script>

<template>
  <div class="pair">
    <ValuePicker outline name="from" :model-value="from.number" :label="t('documents.compare.older')" :options="options(to)" @update:model-value="(version) => $emit('choose', 'from', Number(version))" />
    <span>{{ t('documents.compare.against') }}</span>
    <ValuePicker outline name="to" :model-value="to.number" :label="t('documents.compare.newer')" :options="options(from)" @update:model-value="(version) => $emit('choose', 'to', Number(version))" />
  </div>
</template>

<style scoped>
.pair { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); min-inline-size: 0; font-size: var(--ui-text-sm); }
.pair > span { color: var(--ui-muted); }
</style>
