<script setup lang="ts">
// Files on their way into the folder: how far each one is, or why it could not be taken. They lie over the lower
// corner of the page: nothing of what is being read moves for a file that is there after a second.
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
  <Transition name="uploads" @before-leave="(rows) => rows.setAttribute('inert', '')">
    <TransitionGroup v-if="entries.length > 0" name="ui-list" tag="ul" class="uploads" data-toasts-above @before-leave="(row) => row.setAttribute('inert', '')">
      <li v-for="entry in entries" :key="entry.key">
        <FileTile bare :name="entry.name" :size="entry.size" :type="entry.type" :state="stateOf(entry)" :progress="entry.progress" :error="entry.error">
          <template #actions>
            <Button v-if="entry.status === 'failed' && entry.upload?.retryable" variant="ghost" size="sm" data-action="uploadDocument" @click="uploads.retry(entry.upload)">{{ t('ui.retry') }}</Button>
            <Button variant="ghost" size="sm" :label="t(stateOf(entry) ? 'ui.cancelFile' : 'ui.removeFile', { name: entry.name })" @click="uploads.remove(entry)"><template #icon><Icon name="x" /></template></Button>
          </template>
        </FileTile>
      </li>
    </TransitionGroup>
  </Transition>
</template>

<style scoped>
:global(.ui-page:has(> .uploads)) { position: relative; }
.uploads {
  position: absolute;
  inset-block-end: var(--ui-space-4);
  inset-inline-start: var(--ui-space-4);
  z-index: var(--ui-z-sticky);
  box-sizing: border-box;
  width: min(24rem, 100% - 2 * var(--ui-space-4));
  max-height: 50%;
  overflow-y: auto;
  margin: 0;
  padding: var(--ui-space-2) 0;
  border: var(--ui-border-width) solid var(--ui-raised-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-raised);
  box-shadow: var(--ui-shadow-md);
  list-style: none;
}
.uploads > li { padding-inline: var(--ui-space-4); }
.uploads-enter-active { transition: opacity var(--ui-duration) var(--ui-ease-out), translate var(--ui-duration) var(--ui-ease-out); }
.uploads-enter-from { opacity: 0; translate: 0 var(--ui-travel-lg); }
/* The file it spoke of stands in its place by then. */
.uploads-leave-active { transition: opacity var(--ui-duration-fast) var(--ui-ease-out); }
.uploads-leave-to { opacity: 0; }
</style>
