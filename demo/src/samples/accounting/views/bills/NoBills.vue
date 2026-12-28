<script setup lang="ts">
// The three Bills views before the first document: the way to hand one in, instead of an empty table each.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'

const emit = defineEmits<{ upload: [] }>()
const { t } = useI18n()
</script>

<template>
  <EmptyState kind="first-use" :title="t('accounting.bills.none.title')" :description="t('accounting.bills.none.text')">
    <template #action><Button variant="primary" @click="emit('upload')">{{ t('accounting.bills.upload.open') }}</Button></template>
  </EmptyState>
</template>
