<script setup lang="ts">
// A file of this site as an agent gets it: its address, its size, its text.
import { ref, watch } from 'vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import { read } from './published'

const props = defineProps<{ file: string }>()
const text = ref<string>()
const failed = ref(false)
const box = ref<HTMLElement>()
/** Longer than anybody reads here; the link has the rest. */
const most = 60_000
async function load(): Promise<void> {
  const file = props.file
  failed.value = false
  const got = await read(file)
  if (file !== props.file) return
  failed.value = got === undefined
  text.value = got && file.endsWith('.json') ? JSON.stringify(JSON.parse(got), null, 2) : got
  box.value?.scrollTo({ top: 0 })
}
watch(() => props.file, load, { immediate: true })
const address = (file: string): string => `${import.meta.env.BASE_URL}${file}`
</script>

<template>
  <figure class="reader">
    <figcaption><code>{{ file }}</code><a :href="address(file)" target="_blank">Open the file</a></figcaption>
    <Banner v-if="failed" variant="warning">This file is written when the site is built, or it could not be read.<template #actions><Button size="sm" @click="load">Try again</Button></template></Banner>
    <pre v-else ref="box" tabindex="0" :aria-label="`Text of ${file}`" :aria-busy="text === undefined || undefined">{{ text?.slice(0, most) }}{{ (text?.length ?? 0) > most ? '\n\nThe file goes on. Open it to read the rest.' : '' }}</pre>
  </figure>
</template>

<style scoped>
.reader { display: grid; grid-template-rows: auto minmax(0, 1fr); margin: 0; border: var(--ui-border-width) solid var(--ui-border); border-radius: min(var(--ui-radius-card), 0.75rem); background: var(--ui-surface); overflow: hidden; }
figcaption { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); padding: var(--ui-space-2) var(--ui-space-4); border-block-end: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
figcaption code { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
figcaption a { flex: none; }
pre { height: 27rem; margin: 0; padding: var(--ui-space-4); overflow: auto; font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; white-space: pre-wrap; }
@media (pointer: coarse) { figcaption a { padding-block: var(--ui-space-2); } }
@media (max-width: 48rem) { pre { height: 20rem; } }
</style>
