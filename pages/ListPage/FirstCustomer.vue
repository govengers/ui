<script setup lang="ts">
// FirstCustomer: in place of the list while there is no customer at all: what will stand here, and how to begin.
import { useI18n } from 'vue-i18n'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import { formatCurrency } from '../../ui/format'

defineEmits<{ create: [] }>()
const { t, locale } = useI18n({ useScope: 'global' })
const examples = [
  { name: 'Café Morgenrot', city: 'Bremen', waiting: 240 },
  { name: 'Hotel Seeblick', city: 'Lindau', waiting: 1180 },
  { name: 'Harbour Bakery', city: 'Whitby', waiting: 96 },
]
const money = (amount: number) => formatCurrency(amount, locale.value, 'EUR', { maximumFractionDigits: 0 })
</script>

<template>
  <EmptyState kind="first-use" :title="t('customers.list.emptyFirst')" :description="t('customers.list.emptyFirstHint')">
    <template #action><Button variant="primary" data-action="createCustomer" @click="$emit('create')"><template #icon><Icon name="plus" /></template>{{ t('customers.list.create') }}</Button></template>
    <template #preview>
      <table class="example">
        <caption>{{ t('customers.list.example') }}</caption>
        <tbody><tr v-for="{ name, city, waiting } in examples" :key="name"><td>{{ name }}<small>{{ city }}</small></td><td>{{ money(waiting) }}<small>{{ t('customers.list.fields.waiting') }}</small></td></tr></tbody>
      </table>
    </template>
  </EmptyState>
</template>

<style scoped>
.example { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
.example caption { padding-block-end: var(--ui-space-2); color: var(--ui-muted); text-align: start; }
.example td { padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.example td:last-child { text-align: end; font-family: var(--ui-font-figures); }
.example small { display: block; color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-xs); }
</style>
