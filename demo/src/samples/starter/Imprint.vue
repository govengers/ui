<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppShell from '../../../../ui/AppShell/AppShell.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import { companyName } from './session'

const { t } = useI18n()
</script>

<template>
  <AppShell bare :title="companyName">
    <Page data-page="imprint" width="content">
      <PageHeader :title="t('starter.imprint.title')" :back="{ name: 'auth.login' }" :back-label="t('starter.forgot.back')" />
      <p class="text">{{ t('starter.imprint.text') }}</p>
    </Page>
  </AppShell>
</template>

<style scoped>
.text { max-width: var(--ui-measure); }
</style>
