<script setup lang="ts">
// Where the settings lead once the workspace is deleted: nothing is left to show, and the sample can begin again.
import { onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import AppShell from '../../../../ui/AppShell/AppShell.vue'
import Page from '../../../../ui/Page/Page.vue'
import { goOnAt } from '../../../../ui/focus'
import { useSample } from '../sample'
import { companyName } from './session'

const { t } = useI18n()
const { startOver } = useSample()
// The question that led here gave the focus back to a button that is gone.
const page = useTemplateRef('page')
onMounted(() => goOnAt(page.value?.$el))
</script>

<template>
  <AppShell bare :title="companyName">
    <Page ref="page" data-page="deleted" width="content">
      <EmptyState page kind="not-found" :title="t('starter.deleted.title', { name: companyName })" :description="t('starter.deleted.text')">
        <template #action><Button variant="primary" @click="startOver">{{ t('starter.deleted.again') }}</Button></template>
      </EmptyState>
    </Page>
  </AppShell>
</template>
