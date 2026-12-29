<script setup lang="ts">
// How the piece gets into a project: the text for an agent, the command, and every file by hand, in the
// order in which each finds what it needs already there.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { home } from '../files/prompts'
import Icon from '../../../../ui/Icon/Icon.vue'
import FileRow from './FileRow.vue'
import { kilobytes, many } from './sizes'
import type { Piece } from './types'

const props = defineProps<{ piece: Omit<Piece, 'examples'>; /** The text for an agent, the same as at the head of the page. */ prompt: string }>()
const command = computed(() => `curl -fsSO ${home}copy.ts && bun copy.ts ${props.piece.name}`)
const own = computed(() => props.piece.copy.at(-1)!)
const others = computed(() => props.piece.copy.slice(0, -1))
const files = computed(() => props.piece.copy.flatMap(step => step.files))
const bytes = computed(() => files.value.reduce((sum, file) => sum + file.bytes, 0))
const sizeOf = (step: { files: { bytes: number }[] }): string => kilobytes(step.files.reduce((sum, file) => sum + file.bytes, 0))
const packages = computed(() => props.piece.packages.filter(name => name !== 'vue'))
</script>

<template>
  <section aria-labelledby="copy">
    <h2 id="copy">Copy it</h2>
    <p class="sum">{{ many(files.length, 'file') }}, {{ kilobytes(bytes) }}<template v-if="others.length > 0">: {{ piece.name }} and {{ many(others.length, 'piece') }} it is built from</template>.
      <template v-if="packages.length > 0">From npm: <template v-for="(name, index) in packages" :key="name"><code>{{ name }}</code>{{ index < packages.length - 1 ? ', ' : '.' }}</template></template>
      <template v-if="piece.livewire"> It reads live data, so it needs a livewire backend or your own source behind the same calls.</template></p>

    <div class="ways">
      <div>
        <h3>With an agent</h3>
        <div class="box"><pre class="prompt" tabindex="0" aria-label="Prompt for an agent">{{ prompt }}</pre><CopyButton class="copy" :value="prompt" label="Copy the prompt" icon-only /></div>
      </div>
      <div>
        <h3>With a command</h3>
        <div class="box"><pre class="command" tabindex="0" aria-label="Command"><code>{{ command }}</code></pre><CopyButton class="copy" :value="command" label="Copy the command" icon-only /></div>
        <p class="note">It needs <a href="https://bun.sh">Bun</a>. Run it in the folder with <code>package.json</code>. It writes to <code>src/</code> and says what is left to do. Files of yours stay as they are; tokens and texts that are missing are added to those you have. <code>--dry</code> only shows what would happen.</p>
      </div>
    </div>

    <h3>By hand</h3>
    <p class="note">Keep the folders below <code>src/</code>, the imports rely on them. The tokens, base styles, motion and texts of the collection have to be there already.</p>
    <div class="files">
      <div class="step">
        <p class="who"><strong>{{ own.name }}</strong><span>{{ sizeOf(own) }}</span></p>
        <FileRow v-for="file in own.files" :key="file.path" v-bind="file" />
      </div>
      <details v-if="others.length > 0" class="others">
        <summary><Icon name="chevron-right" size="sm" class="sign" /><span>{{ many(others.length, 'piece') }} it needs, copied first: {{ others.map(({ name }) => name).join(', ') }}</span></summary>
        <div v-for="step in others" :key="step.name" class="step">
          <p class="who"><RouterLink :to="`/${step.path}`">{{ step.name }}</RouterLink><span>{{ sizeOf(step) }}</span></p>
          <FileRow v-for="file in step.files" :key="file.path" v-bind="file" />
        </div>
      </details>
      <details v-if="piece.messages.length > 0" class="others">
        <summary><Icon name="chevron-right" size="sm" class="sign" /><span>{{ many(piece.messages.length, 'text') }} in <code>ui/messages.ts</code></span></summary>
        <table>
          <thead><tr><th scope="col">Key</th><th scope="col">English</th><th scope="col">German</th></tr></thead>
          <tbody><tr v-for="text in piece.messages" :key="text.key"><th scope="row"><code>{{ text.key }}</code></th><td>{{ text.en }}</td><td lang="de">{{ text.de }}</td></tr></tbody>
        </table>
      </details>
    </div>
  </section>
</template>

<style scoped>
h2 { font-size: var(--ui-text-xl); scroll-margin-block-start: var(--ui-space-4); }
h3 { margin-block: var(--ui-space-6) var(--ui-space-2); font-size: var(--ui-text-md); }
.sum { margin-block-start: var(--ui-space-2); max-width: var(--ui-measure); color: var(--ui-ink-2); }
.note { max-width: var(--ui-measure); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.box { display: grid; grid-template-columns: minmax(0, 1fr) auto; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); background: var(--ui-surface); }
pre { margin: 0; padding: var(--ui-space-3) var(--ui-space-2) var(--ui-space-3) var(--ui-space-4); font-size: var(--ui-text-sm); line-height: 1.55; }
.prompt { max-height: 13rem; overflow-y: auto; font-family: var(--ui-font-sans); white-space: pre-wrap; overflow-wrap: anywhere; }
.command { overflow-x: auto; font-family: var(--ui-font-mono); }
.command code { font-size: inherit; }
.copy { align-self: start; margin: var(--ui-space-1); }
.box + .note { margin-block-start: var(--ui-space-2); }
.files { margin-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-border-strong); }
.step { padding-block: var(--ui-space-2); }
.step + .step { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.who { display: flex; justify-content: space-between; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.who a { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.who span { color: var(--ui-ink-2); font-weight: var(--ui-weight-medium); }
.others { border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.others > summary { display: flex; align-items: center; gap: var(--ui-space-2); padding-block: var(--ui-space-3); color: var(--ui-ink-2); cursor: pointer; list-style: none; }
.others > summary::-webkit-details-marker { display: none; }
.sign { color: var(--ui-muted); transition: rotate var(--ui-duration-fast) var(--ui-ease); }
/* On the first line, however many names follow. */
.others > summary > .sign { flex: none; align-self: flex-start; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.others[open] > summary > .sign { rotate: 90deg; }
.others > :is(.step, table) { margin-inline-start: var(--ui-space-6); width: auto; }
table { width: 100%; margin-block-end: var(--ui-space-3); border-collapse: collapse; }
:is(th, td) { padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); text-align: start; vertical-align: top; font-weight: var(--ui-weight-normal); overflow-wrap: anywhere; }
thead th { color: var(--ui-muted); }
@media (hover: hover) { .others > summary:hover { color: var(--ui-ink); text-decoration: underline; } }
@media (pointer: coarse) { .others > summary { min-height: var(--ui-touch-min); } }
</style>
