<script setup lang="ts">
// An address inside a sample that leads to no view.
import { useI18n } from 'vue-i18n'
import Button from '../../../ui/Button/Button.vue'
import EmptyState from '../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../ui/Page/Page.vue'

const { t } = useI18n()
</script>

<template>
  <Page data-page="missing">
    <EmptyState kind="not-found" page :title="t('sample.missingTitle')" :description="t('sample.missingText')">
      <template #action><Button to="/">{{ t('sample.toStart') }}</Button></template>
    </EmptyState>
  </Page>
</template>
