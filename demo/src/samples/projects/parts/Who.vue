<script setup lang="ts">
// Somebody by id: the face, and the name beside it with `named`, or the `first` one. Reports of customers come in as
// 'support', which is no person and has a sign instead of a face.
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useDirectory } from '../directory'

defineProps<{ id: string | null; named?: boolean | 'first' | undefined }>()
const { t } = useI18n()
const { nameOf, firstNameOf } = useDirectory()
</script>

<template>
  <span class="who">
    <span v-if="id === 'support'" class="sign" :role="named ? undefined : 'img'" :aria-label="named ? undefined : t('projects.support')"><Icon name="inbox" size="sm" /></span>
    <Avatar v-else :name="nameOf(id)" size="sm" :aria-hidden="named ? true : undefined" />
    <template v-if="named">{{ id === null ? t('projects.fields.nobody') : named === 'first' ? firstNameOf(id) : nameOf(id) }}</template>
  </span>
</template>

<style scoped>
.who { display: inline-flex; align-items: center; gap: var(--ui-space-2); white-space: nowrap; }
.sign { display: grid; flex: none; place-items: center; width: 1.75rem; height: 1.75rem; border-radius: var(--ui-radius-pill); background: var(--ui-surface-2); color: var(--ui-ink-2); }
</style>
