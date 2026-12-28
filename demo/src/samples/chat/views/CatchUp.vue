<script setup lang="ts">
import Page from '../../../../../ui/Page/Page.vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
</script>
<template>
  <Page width="full" data-page="chat.catch-up"><h1>{{ t('chat.catchUp.waiting', 4) }}</h1></Page>
</template>
