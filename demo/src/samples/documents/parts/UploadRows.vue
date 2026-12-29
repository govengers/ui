<script setup lang="ts">
// Files on their way into the folder, over its rows: how far each one is, or why it could not be taken.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import FileTile from '../../../../../ui/FileTile/FileTile.vue'
import type { Entry } from '../../../../../ui/blocks/FileUpload/uploads'
import type { Uploads } from '../../../../../ui/blocks/FileUpload/useUploads'

defineProps<{ uploads: Uploads; entries: readonly Entry[] }>()
const { t } = useI18n()
const stateOf = ({ status }: Entry): 'waiting' | 'sending' | undefined => (status === 'waiting' || status === 'sending' ? status : undefined)
</script>

<template>
  <TransitionGroup name="ui-list" tag="ul" class="uploads" @before-leave="(row) => row.setAttribute('inert', '')">
    <li v-for="entry in entries" :key="entry.key">
      <FileTile bare :name="entry.name" :size="entry.size" :type="entry.type" :state="stateOf(entry)" :progress="entry.progress" :error="entry.error">
        <template #actions>
          <Button v-if="entry.status === 'failed' && entry.upload?.retryable" variant="ghost" size="sm" data-action="uploadDocument" @click="uploads.retry(entry.upload)">{{ t('ui.retry') }}</Button>
          <Button variant="ghost" size="sm" :label="t(stateOf(entry) ? 'ui.cancelFile' : 'ui.removeFile', { name: entry.name })" @click="uploads.remove(entry)"><template #icon><Icon name="x" /></template></Button>
        </template>
      </FileTile>
    </li>
  </TransitionGroup>
</template>

<style scoped>
.uploads { position: relative; display: grid; margin: 0 0 var(--ui-space-4); padding: 0 0 var(--ui-space-2); list-style: none; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
</style>
