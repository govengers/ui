<script setup lang="ts">
// The folders in this one, on a phone: one goes down through them. Wider, the tree stands there instead.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { FolderRow } from '../world'
import { folderPlace } from './address'

defineProps<{ folders: readonly FolderRow[] }>()
const { t, locale } = useI18n()
</script>

<template>
  <nav :aria-label="t('documents.library.folders')">
    <ul>
      <li v-for="folder in folders" :key="folder.id">
        <RouterLink :to="folderPlace(folder.id, $route.query)">
          <Icon :name="folder.locked ? 'lock' : 'folder'" />
          <span class="name">{{ folder.name }}</span>
          <span v-if="folder.count !== null" class="count">{{ new Intl.NumberFormat(locale).format(folder.count) }}</span>
          <Icon name="chevron-right" size="sm" />
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
ul { margin: 0 calc(-1 * var(--ui-page-p)) var(--ui-space-5); padding: 0; border-block: var(--ui-border-width) solid var(--ui-divider); list-style: none; }
nav { margin-block-start: calc(-1 * var(--ui-page-p)); }
ul { border-block-start: 0; }
a { display: flex; align-items: center; gap: var(--ui-space-3); min-block-size: 3rem; padding-inline: var(--ui-page-p); color: var(--ui-ink); text-decoration: none; }
li + li a { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
a > .ui-icon { flex: none; color: var(--ui-muted); }
.name { flex: 1; min-inline-size: 0; font-weight: var(--ui-weight-medium); }
.count { color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; }
</style>
