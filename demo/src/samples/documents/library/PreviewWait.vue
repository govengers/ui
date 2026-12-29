<script setup lang="ts">
// The preview before there is a document for it: a head, a page and the lines under it, in their places.
import { useI18n } from 'vue-i18n'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'

const { t } = useI18n()
</script>

<template>
  <PaneHead :title="t('documents.library.preview')" />
  <Skeleton shape="rect" height="auto" class="page" />
  <Skeleton :lines="5" />
</template>

<style scoped>
.page { max-block-size: 40dvh; aspect-ratio: 210 / 297; margin-block-end: var(--ui-space-5); }
</style>
