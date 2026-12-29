<script setup lang="ts">
// Where the settings lead once the workspace is deleted: nothing is left to show, and the sample can begin again.
import { onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../ui/Button/Button.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import { hold } from '../../../../ui/focus'
import { useSample } from '../sample'
import Outside from './Outside.vue'
import { companyName } from './session'

const { t } = useI18n()
const { startOver } = useSample()
// The question that led here gave the focus back to a button that is gone. First what has happened, then the way on.
const page = useTemplateRef('page')
onMounted(() => {
  const title = (page.value?.$el as Element | undefined)?.querySelector<HTMLElement>('h1')
  if (title) hold(title, true)
})
</script>

<template>
  <Outside ref="page" page="deleted">
    <EmptyState page kind="not-found" :title="t('starter.deleted.title', { name: companyName })" :description="t('starter.deleted.text')">
      <template #action><Button variant="primary" @click="startOver">{{ t('starter.deleted.again') }}</Button></template>
    </EmptyState>
  </Outside>
</template>
