<script setup lang="ts">
// OptionFace: what stands before the words of an option, in its row and in the closed field alike: a
// person's picture or initials, or an icon in the colour of its state. Decoration: the words say it.
import Avatar from '../Avatar/Avatar.vue'
import Icon from '../Icon/Icon.vue'
import type { ListOption } from '../listbox'

defineProps<{ option: ListOption; /** Others in the list have a face: without one, its place stays free. */ place?: 'person' | 'icon' | undefined; /** In a token: one letter, two do not fit into a circle this small. */ small?: boolean | undefined }>()
</script>

<template>
  <span v-if="option.avatar" class="ui-option-face" data-person aria-hidden="true"><Avatar :name="option.label" :src="typeof option.avatar === 'string' ? option.avatar : undefined" :size="small ? 'xs' : 'sm'" /></span>
  <span v-else-if="option.icon" class="ui-option-face" :data-tone="option.tone"><Icon :name="option.icon" /></span>
  <span v-else-if="place" class="ui-option-face" :data-place="place" />
</template>

<style scoped>
.ui-option-face { display: inline-flex; flex: none; align-items: center; color: var(--ui-muted); }
.ui-option-face[data-tone="info"] { color: var(--ui-info); }
.ui-option-face[data-tone="success"] { color: var(--ui-success); }
.ui-option-face[data-tone="warning"] { color: var(--ui-warning); }
.ui-option-face[data-tone="danger"] { color: var(--ui-danger); }
/* Smaller than an Avatar that stands alone: the name beside it is what is read. */
.ui-option-face[data-person] :deep(.ui-avatar) { width: var(--ui-option-face, 1.5rem); height: var(--ui-option-face, 1.5rem); }
.ui-option-face[data-place] { width: var(--ui-icon-md); }
.ui-option-face[data-place="person"] { width: var(--ui-option-face, 1.5rem); }
</style>
