<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Outside from './Outside.vue'

const { t } = useI18n()
/** It leads back to the screen it was opened from, and from there to where somebody was going when the sign-in came in between. */
const route = useRoute()
const back = computed(() => {
  const { from, ...query } = route.query
  return { to: { name: from === 'forgot' ? 'auth.forgot' : 'auth.login', query }, label: from === 'forgot' ? t('ui.back') : t('starter.imprint.back') }
})
</script>

<template>
  <Outside page="imprint">
    <PageHeader :title="t('starter.imprint.title')" :back="back.to" :back-label="back.label" />
    <p class="text">{{ t('starter.imprint.text') }}</p>
  </Outside>
</template>

<style scoped>
.text { max-width: var(--ui-measure); line-height: var(--ui-leading); }
</style>
