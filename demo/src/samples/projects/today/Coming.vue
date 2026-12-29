<script setup lang="ts">
// The shape of an entry while the first answer is on the way: its title, who asks, the matter.
import { useI18n } from 'vue-i18n'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'

const { t } = useI18n()
</script>

<template>
  <PaneHead :title="t('ui.loading')"><template #title><Skeleton width="min(20rem, 80%)" /><span class="ui-visually-hidden">{{ t('ui.loading') }}</span></template></PaneHead>
  <div class="coming">
    <Skeleton width="40%" />
    <Skeleton shape="rect" height="7rem" />
    <Skeleton :lines="4" />
  </div>
</template>

<style scoped>
.coming { display: grid; align-content: start; gap: var(--ui-space-5); }
</style>
