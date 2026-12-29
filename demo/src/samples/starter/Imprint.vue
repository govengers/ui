<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Outside from './Outside.vue'

const { t } = useI18n()
/** Where somebody was going when the sign-in came in between: it still leads there. */
const route = useRoute()
</script>

<template>
  <Outside page="imprint">
    <PageHeader :title="t('starter.imprint.title')" :back="{ name: 'auth.login', query: route.query }" :back-label="t('starter.imprint.back')" />
    <p class="text">{{ t('starter.imprint.text') }}</p>
  </Outside>
</template>

<style scoped>
.text { max-width: var(--ui-measure); line-height: var(--ui-leading); }
</style>
