<script setup lang="ts">
// A file of this site as an agent gets it: its address, its size, its text.
import { computed, nextTick, ref, watch } from 'vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import { flowing, read } from './published'

const props = defineProps<{ file: string }>()
/** The file whose text stands here. Its name changes with its text: until the next one is read, both are the last one's. */
const shown = ref<{ file: string; text?: string | undefined }>()
const box = ref<HTMLElement>()
/** Longer than anybody reads here; the link has the rest. */
const most = 60_000
/** A file that came by half is shown as it came. */
function laid(text: string): string {
  try { return JSON.stringify(JSON.parse(text), null, 2) } catch { return text }
}
async function load(): Promise<void> {
  const file = props.file
  const got = await read(file)
  if (file !== props.file) return
  shown.value = { file, text: got && (file.endsWith('.json') ? laid(got) : /\.(md|txt)$/.test(file) ? flowing(got) : got) }
  await nextTick()
  box.value?.scrollTo({ top: 0 })
}
watch(() => props.file, load, { immediate: true })
const name = computed(() => shown.value?.file ?? props.file)
const text = computed(() => shown.value?.text)
const busy = computed(() => shown.value?.file !== props.file)
const address = (file: string): string => `${import.meta.env.BASE_URL}${file}`
/** GitHub Pages sends `.ts` as a video, which a browser would try to play. */
const script = computed(() => name.value.endsWith('.ts'))
</script>

<template>
  <figure class="reader" :aria-busy="busy || undefined">
    <figcaption><code>{{ name }}</code><a :href="address(name)" v-bind="script ? { download: '' } : { target: '_blank' }">{{ script ? 'Download' : 'Open' }} the file</a></figcaption>
    <Banner v-if="shown && text === undefined" variant="warning">This file is written when the site is built, or it could not be read.<template #action><Button size="sm" @click="load">Try again</Button></template></Banner>
    <Skeleton v-else-if="!shown" class="waits" :lines="8" />
    <pre v-else ref="box" tabindex="0" :aria-label="`Text of ${name}`">{{ text?.slice(0, most) }}{{ (text?.length ?? 0) > most ? '\n\nThe file goes on. Open it to read the rest.' : '' }}</pre>
  </figure>
</template>

<style scoped>
.reader { display: grid; grid-template-rows: auto minmax(0, 1fr); margin: 0; border: var(--ui-border-width) solid var(--ui-border); border-radius: min(var(--ui-radius-card), 0.75rem); background: var(--ui-surface); overflow: hidden; }
figcaption { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); padding: var(--ui-space-2) var(--ui-space-4); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
figcaption code { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
figcaption a { flex: none; display: inline-flex; align-items: center; min-height: var(--ui-space-6); }
.waits { height: 27rem; padding: var(--ui-space-4); }
pre { height: 27rem; margin: 0; padding: var(--ui-space-4); overflow: auto; font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; white-space: pre-wrap; }
@media (pointer: coarse) { figcaption a { min-height: var(--ui-touch-min); } }
@media (max-width: 48rem) { pre, .waits { height: 20rem; } }
</style>
