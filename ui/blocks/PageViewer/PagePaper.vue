<script setup lang="ts">
// PagePaper: one page as paper: a picture, or drawn from the slot. As wide as its box, light in the
// dark theme, too. With `thumb` it is a small picture of the page, for a list or a tile.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { sizeOf, type PageInfo } from './pages'

const props = defineProps<{
  page?: PageInfo | undefined
  /** Small and only to be seen: nothing in it can be reached, and it is not read out. */
  thumb?: boolean | undefined
}>()
defineSlots<{
  /** The page, drawn. `--pt` and `--mm` are a point and a millimetre of the paper. */
  default?: () => unknown
}>()

const { t } = useI18n()
const size = computed(() => sizeOf(props.page))
const state = ref<'loading' | 'there' | 'failed'>('loading')
const tries = ref(0)
watch(() => props.page?.src, () => { state.value = 'loading' })
</script>

<template>
  <div class="ui-paper" :data-thumb="thumb || undefined" :style="{ aspectRatio: `${size.width} / ${size.height}` }" :inert="thumb || undefined" :aria-hidden="thumb || undefined">
    <div v-if="page?.src && state === 'failed'" class="ui-paper__failed">
      <template v-if="!thumb">
        <span>{{ t('ui.pageNotLoaded') }}</span>
        <Button size="sm" @click="tries++; state = 'loading'">{{ t('ui.retry') }}</Button>
      </template>
    </div>
    <img
      v-else-if="page?.src" :key="tries" :src="page.src" :alt="thumb ? '' : page.alt ?? ''" :data-state="state" loading="lazy" decoding="async" draggable="false"
      class="ui-paper__picture" @load="state = 'there'" @error="state = 'failed'"
    >
    <div v-else class="ui-paper__drawn" :style="{ '--pt': `calc(100cqi / ${size.width * 0.75})`, '--mm': `calc(100cqi / ${size.width * 25.4 / 96})` }"><slot /></div>
  </div>
</template>

<style scoped>
/* A printed page stays a light page, in forced colours too: whatever stands on it sees the light theme. And it keeps its own direction, or the marks lie beside the words. */
.ui-paper { position: relative; direction: ltr; forced-color-adjust: none; inline-size: 100%; overflow: clip; container-type: inline-size; isolation: isolate; background: var(--ui-paper); color: var(--ui-on-paper); color-scheme: light; box-shadow: 0 0 0 1px var(--ui-paper-line); }
.ui-paper__drawn, .ui-paper__picture { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.ui-paper__drawn { font-size: calc(10 * var(--pt)); line-height: 1.4; }
.ui-paper__picture { display: block; object-fit: contain; user-select: none; transition: opacity var(--ui-duration) var(--ui-ease-out); }
.ui-paper__picture[data-state="loading"] { opacity: 0; }
.ui-paper__failed { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--ui-space-3); padding: var(--ui-space-4); font-size: var(--ui-text-sm); text-align: center; }
@media print { .ui-paper { box-shadow: none; } }
</style>
