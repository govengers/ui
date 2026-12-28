<script setup lang="ts">
// What stands outside the application, where nobody is signed in: a page of words in the frame of the look,
// with the company's name and nowhere else to go.
import AppShell from '../../../../ui/AppShell/AppShell.vue'
import Page from '../../../../ui/Page/Page.vue'
import { companyName } from './session'

defineProps<{ page: string }>()
</script>

<template>
  <AppShell bare :title="companyName">
    <Page width="content" :data-page="page"><slot /></Page>
  </AppShell>
</template>
