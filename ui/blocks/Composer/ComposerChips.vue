<script setup lang="ts">
// ComposerChips: what goes along with a text that is being written: files with their progress, the
// record it is about. Each can be taken away again, a failed upload tried once more.
import { nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { splitName } from '../../FileTile/file'
import { rememberFocus } from '../../focus'
import { formatPercent } from '../../format'
import type { ComposerChip } from './composer'

defineProps<{ chips: readonly ComposerChip[] }>()
const emit = defineEmits<{ remove: [id: string]; retry: [id: string] }>()
const { t, locale } = useI18n()

/** The focus goes to the next one, or stays in the composer. */
async function remove(id: string): Promise<void> {
  const back = rememberFocus()
  emit('remove', id)
  await nextTick()
  back()
}
const running = (chip: ComposerChip): boolean => chip.progress !== undefined && chip.progress < 1 && !chip.error
</script>

<template>
  <TransitionGroup tag="ul" name="ui-list" class="ui-composer-chips" role="list" @before-leave="(row) => row.setAttribute('inert', '')">
    <li v-for="chip in chips" :key="chip.id" class="ui-composer-chips__chip" :data-state="chip.error ? 'failed' : running(chip) ? 'running' : undefined">
      <img v-if="chip.preview" class="ui-composer-chips__preview" :src="chip.preview" alt="">
      <Icon v-else :name="chip.error ? 'circle-exclamation-point' : (chip.icon ?? 'file')" size="sm" />
      <span class="ui-composer-chips__text">
        <!-- Cut in the middle: what tells two files apart stands at the end. -->
        <span class="ui-composer-chips__name" :title="chip.label"><span class="ui-visually-hidden">{{ chip.label }}</span><span v-for="part in splitName(chip.label).filter(Boolean)" :key="part" aria-hidden="true">{{ part }}</span></span>
        <span v-if="chip.error" class="ui-composer-chips__error">{{ chip.error }}</span>
        <span v-else-if="running(chip) || chip.hint" class="ui-composer-chips__hint">{{ running(chip) ? formatPercent(chip.progress!, locale) : chip.hint }}</span>
      </span>
      <Button v-if="chip.error && chip.retryable" size="sm" variant="ghost" :label="t('ui.retryFile', { file: chip.label })" @click="emit('retry', chip.id)"><template #icon><Icon name="refresh-cw" /></template></Button>
      <Button size="sm" variant="ghost" :label="t('ui.composerRemove', { name: chip.label })" @click="remove(chip.id)"><template #icon><Icon name="x" /></template></Button>
      <span v-if="running(chip)" class="ui-composer-chips__bar" role="progressbar" :aria-label="chip.label" :aria-valuenow="Math.round(chip.progress! * 100)" :style="{ '--ui-composer-done': chip.progress }" />
    </li>
  </TransitionGroup>
</template>

<style scoped>
/* Three rows and the beginning of a fourth: whatever goes along, the text stays in reach on a small phone. */
.ui-composer-chips { position: relative; display: flex; flex-wrap: wrap; gap: var(--ui-space-2); max-height: 10.5rem; margin: 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
.ui-composer-chips__chip { position: relative; display: flex; align-items: center; gap: var(--ui-space-2); max-width: 100%; min-height: 2.5rem; padding-inline-start: var(--ui-space-2); overflow: hidden; border-radius: var(--ui-radius-control); background: var(--ui-surface-2); font-size: var(--ui-text-xs); }
.ui-composer-chips__chip[data-state="failed"] { background: var(--ui-danger-soft); color: var(--ui-on-danger-soft); }
.ui-composer-chips__chip > .ui-icon { color: var(--ui-muted); }
.ui-composer-chips__chip[data-state="failed"] > .ui-icon { color: inherit; }
.ui-composer-chips__preview { flex: none; width: 1.75rem; height: 1.75rem; border-radius: var(--ui-radius-sm); object-fit: cover; }
.ui-composer-chips__text { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-2); min-width: 0; }
.ui-composer-chips__name { display: flex; min-width: 0; max-width: 16rem; white-space: pre; font-weight: var(--ui-weight-medium); }
.ui-composer-chips__name > :nth-child(2) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ui-composer-chips__hint { color: var(--ui-muted); }
.ui-composer-chips__bar { position: absolute; inset: auto 0 0; height: 2px; background: var(--ui-info); transform-origin: 0 50%; scale: var(--ui-composer-done) 1; transition: scale var(--ui-duration) var(--ui-ease); }
[dir="rtl"] .ui-composer-chips__bar { transform-origin: 100% 50%; }
</style>
