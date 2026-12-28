<script setup lang="ts">
// A company without agents: what the Desk will be, with three rows as they look on a working day.
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import { startState } from '../data/start'
import { deskOf } from '../rules/desk'
import { useStore } from '../store'
import DeskLine from './DeskLine.vue'

const { t } = useI18n()
const { now } = useStore()
const rows = deskOf(startState(now()), now()).yours.slice(0, 3)
</script>

<template>
  <EmptyState kind="first-use" :title="t('agents.desk.empty.none')" :description="t('agents.desk.empty.noneText')">
    <template #preview>
      <p>{{ t('agents.desk.empty.example') }}</p>
      <DeskLine v-for="row in rows" :key="row.id" :row="row" group="yours" />
    </template>
  </EmptyState>
</template>

<style scoped>
p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.line { margin-block-start: var(--ui-space-4); max-inline-size: 24rem; }
</style>
