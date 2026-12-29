<script setup lang="ts">
// Over a page of the comparison: which version it is, and the others that could stand there. The one on
// the other page is no choice.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import { dayOf } from '../model/time'
import { useWords } from '../words'
import type { ShownVersion } from '../world'

const props = defineProps<{ side: 'from' | 'to'; versions: readonly ShownVersion[]; /** The number of the one that counts while the current one waits; null in the normal case. */ inForce: number | null; other: ShownVersion; /** No room for more than its number. */ short?: boolean }>()
const chosen = defineModel<ShownVersion>({ required: true })
const { t } = useI18n()
const words = useWords()
const day = ({ at }: ShownVersion): string => words.value.soon(dayOf(at))
const options = computed(() => props.versions.filter(({ number }) => number !== props.other.number).map((version) => ({
  value: version.number, label: t('documents.compare.label', { n: version.number, day: day(version), person: version.byName }), hint: [version.number === props.inForce && t('documents.document.versions.inForce'), version.note].filter(Boolean).join('. '),
})))
</script>

<template>
  <ValuePicker outline :name="side" :model-value="chosen.number" :label="t(side === 'from' ? 'documents.compare.older' : 'documents.compare.newer')" :options="options" @update:model-value="(number) => { chosen = versions.find((each) => each.number === number)! }">
    <template #value><strong>{{ t('documents.words.version', { n: chosen.number }) }}</strong><span v-if="!short" class="who">{{ day(chosen) }}, {{ chosen.byName }}</span></template>
  </ValuePicker>
</template>

<style scoped>
strong { font-weight: var(--ui-weight-semibold); white-space: nowrap; }
.who { margin-inline-start: var(--ui-space-2); overflow: hidden; color: var(--ui-ink-2); text-overflow: ellipsis; white-space: nowrap; }
</style>
