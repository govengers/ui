<script setup lang="ts">
// What a project copies for this look, with sizes, and the order it is imported in.
import { computed } from 'vue'
import { lookFiles } from 'virtual:look-files'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { formatBytes } from '../../../../ui/format'
import { repository } from '../files/prompts'

const props = defineProps<{
  look: string
  /** The look whose letters the headings have, when somebody chose another one. */
  face?: string | undefined
  /** The tokens somebody set on top; empty without any. */
  own?: string | undefined
}>()
const files = computed(() => lookFiles[props.look])
const other = computed(() => (props.face ? lookFiles[props.face] : undefined))
const size = (bytes: number): string => formatBytes(bytes, 'en')
const rows = computed(() => {
  const found = files.value
  if (!found) return []
  const [latin, extended] = [found.faces.filter(({ path }) => !/ext/.test(path)), found.faces.filter(({ path }) => /ext/.test(path))]
  const sum = (all: typeof latin): number => all.reduce((total, { bytes }) => total + bytes, 0)
  return [
    ...found.shared.map((file) => ({ path: file.path, use: { 'ui/tokens.css': 'every token with its default', 'ui/base.css': 'letters, focus, selected text', 'ui/motion.css': 'the shared movements' }[file.path] ?? '', bytes: file.bytes, href: file.path })),
    { path: found.fonts.path, use: `declares ${found.families.map(({ family }) => family).join(', ')}`, bytes: found.fonts.bytes, href: found.fonts.path },
    { path: `ui/fonts/*/*.woff2`, use: `${latin.length} files, loaded when a page shows them`, bytes: sum(latin), href: 'ui/fonts' },
    ...(extended.length ? [{ path: 'ui/fonts/*/*-ext*.woff2', use: `${extended.length} more for ą, č, ő, ş; loaded only for a name that needs them`, bytes: sum(extended), href: 'ui/fonts' }] : []),
    ...(other.value ? [{ path: other.value.fonts.path, use: 'the letters of your headings, with the files it names', bytes: other.value.fonts.bytes, href: other.value.fonts.path }] : []),
    { path: found.preset.path, use: 'the look itself', bytes: found.preset.bytes, href: found.preset.path },
    ...(props.own ? [{ path: 'ui/presets/own.css', use: 'your tokens, from the block above', bytes: props.own.length, href: undefined }] : []),
  ]
})
const imports = computed(() => ['tokens.css', 'base.css', 'motion.css', `fonts/${props.look}.css`, ...(props.face ? [`fonts/${props.face}.css`] : []), `presets/${props.look}.css`, ...(props.own ? ['presets/own.css'] : [])].map((file) => `import './ui/${file}'`).join('\n'))
</script>

<template>
  <div v-if="files" class="files">
    <table>
      <thead><tr><th scope="col">File</th><th scope="col">What it is</th><th scope="col" class="end">Size</th></tr></thead>
      <tbody>
        <tr v-for="row in rows" :key="row.path"><td><a v-if="row.href" :href="`${repository}/blob/main/${row.href}`"><code>{{ row.path }}</code></a><code v-else>{{ row.path }}</code></td><td>{{ row.use }}</td><td class="end">{{ size(row.bytes) }}</td></tr>
      </tbody>
    </table>
    <div class="code">
      <pre><code>{{ imports }}</code></pre>
      <CopyButton :value="imports" label="Copy the imports" />
    </div>
    <p class="licence">The letters are free to ship: <template v-for="(family, index) in files.families" :key="family.family"><a :href="family.source">{{ family.family }}</a>{{ index < files.families.length - 1 ? ', ' : '' }}</template>, all under the SIL Open Font License. Its text lies beside each file.</p>
  </div>
</template>

<style scoped>
.files { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
th, td { padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); text-align: start; vertical-align: baseline; }
th { color: var(--ui-muted); font-weight: var(--ui-weight-medium); }
td { color: var(--ui-ink-2); overflow-wrap: anywhere; }
.end { padding-inline-end: 0; text-align: end; white-space: nowrap; }
.code { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: var(--ui-space-3); padding: var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-sunk); }
pre { margin: 0; min-width: 0; overflow-x: auto; font-size: var(--ui-text-sm); }
.licence { max-width: var(--ui-measure); color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 40rem) { th:nth-child(2), td:nth-child(2) { display: none; } }
</style>
