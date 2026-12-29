<script setup lang="ts">
// FacetFailed: the values or the numbers of a facet did not come. Known values stand above it and can be ticked all the same.
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'

defineProps<{ /** There are values, only their numbers are missing. */ known: boolean }>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="ui-facet-failed" role="alert">
    <Icon name="circle-exclamation-point" size="sm" /><span>{{ t(known ? 'ui.countsFailed' : 'ui.valuesFailed') }}</span>
    <Button size="sm" @click="emit('retry')">{{ t('ui.retry') }}</Button>
  </div>
</template>

<style scoped>
.ui-facet-failed { display: flex; align-items: center; gap: var(--ui-space-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); }
.ui-facet-failed > :first-child { flex: none; color: var(--ui-danger); }
.ui-facet-failed > span { flex: 1; }
</style>
