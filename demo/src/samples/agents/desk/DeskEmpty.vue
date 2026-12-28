<script setup lang="ts">
// A company without agents: what the Desk will be, with three rows as they look on a working day.
import { useI18n } from 'vue-i18n'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import { startState } from '../data/start'
import { deskOf } from '../rules/desk'
import { useStore } from '../store'
import { useDeskLines } from './lines'

const { t } = useI18n()
const { now } = useStore()
const lineOf = useDeskLines()
const rows = deskOf(startState(now()), now()).yours.slice(0, 3).map((row) => ({ ...lineOf(row, 'yours'), icon: row.agent.icon }))
</script>

<template>
  <EmptyState page kind="first-use" :title="t('agents.desk.empty.none')" :description="t('agents.desk.empty.noneText')">
    <template #preview><p>{{ t('agents.desk.empty.example') }}</p><ItemList class="example" :label="t('agents.desk.empty.example')" :items="rows" /></template>
  </EmptyState>
</template>

<style scoped>
p { margin: 0; font-size: var(--ui-text-sm); }
.example { max-inline-size: 24rem; }
</style>
