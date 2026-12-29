<script setup lang="ts" generic="Kind extends MarkKind">
// A state as its sign and its word (marks.ts): `<Mark kind="status" value="review" />`. `bare` leaves
// the word to the reader of the screen, where a column or a neighbour says it already.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../ui/Icon/Icon.vue'
import { marks, type Mark as Sign, type MarkKind } from './marks'

const props = defineProps<{ kind: Kind; value: keyof (typeof marks)[Kind] & string; bare?: boolean | undefined }>()
const { t } = useI18n()
const sign = computed(() => (marks[props.kind] as Record<string, Sign>)[props.value]!)
</script>

<template>
  <span class="mark" :data-tone="sign.tone"><Icon :name="sign.icon" size="sm" :label="bare ? t(sign.word) : undefined" /><template v-if="!bare">{{ t(sign.word) }}</template></span>
</template>

<style scoped>
.mark { display: inline-flex; align-items: center; gap: var(--ui-space-1); white-space: nowrap; }
.mark > :first-child { color: var(--ui-muted); }
[data-tone="plain"] > :first-child { color: var(--ui-ink-2); }
[data-tone="info"] > :first-child { color: var(--ui-info); }
[data-tone="success"] > :first-child { color: var(--ui-success); }
[data-tone="warning"] > :first-child { color: var(--ui-warning); }
[data-tone="danger"] > :first-child { color: var(--ui-danger); }
</style>
