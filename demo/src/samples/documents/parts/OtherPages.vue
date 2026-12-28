<script setup lang="ts">
// The pages of a second document and the lines somebody wants to hold against the first.
import { onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWords } from '../words'
import type { ShownDocument } from '../world'
import PagePane from './PagePane.vue'
import { providePlace } from './place'

const props = defineProps<{ document: ShownDocument; marked?: readonly string[] | undefined; /** Its title, where no heading says it. */ named?: boolean }>()
const { t } = useI18n()
const words = useWords()
const place = providePlace()
watch(() => props.marked, (marked) => { place.marked.value = marked ?? [] }, { immediate: true })
onMounted(() => { if (props.marked?.[0]) place.wanted.value = { block: props.marked[0] } })
</script>

<template>
  <PagePane class="other" :document="document"><template #lead><h3 v-if="named">{{ document.title }}</h3><p>{{ t(`documents.words.source.${document.source}`) }}, {{ words.since(document.arrivedAt) }}</p></template></PagePane>
</template>

<style scoped>
.other { block-size: 100%; min-block-size: 30rem; border-radius: var(--ui-radius-control); }
h3 { overflow: hidden; margin: 0; font-size: var(--ui-text-sm); text-overflow: ellipsis; white-space: nowrap; }
p { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-xs); }
</style>
