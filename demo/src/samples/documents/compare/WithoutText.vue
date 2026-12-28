<script setup lang="ts">
// Two versions of which one has no text, a photo or a drawing: nothing can be compared for them, so
// both lie side by side for the eye. One under the other where there is no room.
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import DocumentPages from '../parts/DocumentPages.vue'
import type { ShownVersion } from '../world'

defineProps<{ title: string; versions: readonly [from: ShownVersion, to: ShownVersion] }>()
defineSlots<{ /** Over each side: which version it is. */ default?: (scope: { side: 'from' | 'to' }) => unknown }>()
const { t } = useI18n()
const sides = ['from', 'to'] as const
</script>

<template>
  <div class="without">
    <Banner variant="info">{{ t('documents.compare.noText', { versions: versions.filter(({ paper }) => paper === null).map(({ number }) => t('documents.words.version', { n: number })).join(', ') }, versions.filter(({ paper }) => paper === null).length) }}</Banner>
    <div class="both">
      <section v-for="(version, index) in versions" :key="sides[index]" :aria-label="t('documents.words.version', { n: version.number })"><div><slot :side="sides[index]!" /></div><DocumentPages class="pages" :title="title" :version="version" /></section>
    </div>
  </div>
</template>

<style scoped>
.without { display: grid; gap: var(--ui-space-4); }
.both { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--ui-space-4); }
section { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--ui-space-2); min-inline-size: 0; }
.pages { block-size: max(24rem, 70dvh); border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
</style>
