<script setup lang="ts">
// FileFace: a file of which there is nothing to show, in the place where it would be shown: what it is,
// how large, why it is not here, and the way to have it all the same.
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { formatBytes } from '../format'
import { kindIcon, kindOf } from './file'

defineProps<{
  name: string
  /** Bytes. */
  size?: number | undefined
  type?: string | undefined
  /** Where it can be had: a Button to save it. */
  href?: string | undefined
  /** In place of "No preview for this kind of file." */
  why?: string | undefined
}>()
defineSlots<{ /** Another step, beside Download. */ default?: () => unknown }>()
const { t, locale } = useI18n()
</script>

<template>
  <div class="ui-file-face">
    <Icon :name="kindIcon[kindOf(name, type)]" class="ui-file-face__sign" />
    <p class="ui-file-face__name">{{ name }}</p>
    <p class="ui-file-face__why"><template v-if="size !== undefined">{{ formatBytes(size, locale) }}<br></template>{{ why ?? t('ui.noPreview') }}</p>
    <div v-if="href || $slots.default" class="ui-file-face__steps">
      <slot />
      <Button v-if="href" :href="href" :download="name"><template #icon><Icon name="download" /></template>{{ t('ui.download') }}</Button>
    </div>
  </div>
</template>

<style scoped>
.ui-file-face { display: grid; justify-items: center; gap: var(--ui-space-1); max-inline-size: 24rem; color: var(--ui-ink); font-size: var(--ui-text-sm); text-align: center; }
.ui-file-face__sign { inline-size: 2.5rem; block-size: 2.5rem; margin-block-end: var(--ui-space-2); color: var(--ui-muted); }
.ui-file-face__name { font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); overflow-wrap: anywhere; }
.ui-file-face__why { color: var(--ui-ink-2); }
.ui-file-face__steps { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--ui-space-2); margin-block-start: var(--ui-space-3); }
</style>
