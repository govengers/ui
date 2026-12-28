<script setup lang="ts">
// What Night watch measured before it asked: the slow one among the others.
import { useI18n } from 'vue-i18n'
import type { Body } from '../../model'

defineProps<{ body: Extract<Body, { kind: 'restart' }> }>()
const { t } = useI18n()
</script>

<template>
  <section>
    <h3>{{ t('agents.desk.restart.found') }}</h3>
    <dl><div v-for="found in body.findings" :key="found.label" :class="{ odd: found.odd }"><dt>{{ found.label }}</dt><dd>{{ found.value }}</dd></div></dl>
  </section>
</template>

<style scoped>
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
dl { margin: 0; max-inline-size: 28rem; }
dl > div { display: flex; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
dt { color: var(--ui-muted); }
dd { margin: 0; font-family: var(--ui-font-figures); }
.odd :is(dt, dd) { color: var(--ui-warning-ink); font-weight: var(--ui-weight-semibold); }
</style>
