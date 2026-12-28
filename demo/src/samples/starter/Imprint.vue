<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Outside from './Outside.vue'

const { t } = useI18n()
</script>

<template>
  <Outside page="imprint">
    <PageHeader :title="t('starter.imprint.title')" :back="{ name: 'auth.login' }" :back-label="t('starter.imprint.back')" />
    <p class="text">{{ t('starter.imprint.text') }}</p>
  </Outside>
</template>

<style scoped>
.text { max-width: var(--ui-measure); line-height: var(--ui-leading); }
</style>
