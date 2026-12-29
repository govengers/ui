<script setup lang="ts">
// The top of a page: whose paper it is. Five ways to print a name, and each sender's own ink.
import { computed } from 'vue'
import { company } from '../model/people'
import { partnerOf } from '../model/partners'
import type { Id } from '../model/types'
import { liveryOf } from './livery'
import Mark from './Mark.vue'

const props = defineProps<{ from: Id; /** The sender stands once more on this page, and that is the place to point at. */ unmarked?: boolean }>()
const sender = computed(() => (props.from === company.id ? company : partnerOf(props.from)))
const livery = computed(() => liveryOf(props.from))
</script>

<template>
  <header class="head" :data-head="livery.head">
    <div class="name" :data-mark="unmarked ? undefined : 'from'" :style="{ fontFamily: livery.nameFace }">
      <Mark :name="livery.mark" />
      <span>{{ sender.name }}</span>
    </div>
    <p class="what">{{ sender.what }}</p>
    <address v-if="livery.head !== 'center' && livery.head !== 'band'" class="contact">
      {{ sender.address.join(', ') }}<template v-if="sender.phone"><br>{{ sender.phone }}</template><template v-if="sender.email"><br>{{ sender.email }}</template>
    </address>
  </header>
</template>

<style scoped>
.head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; column-gap: calc(8 * var(--mm)); padding: calc(14 * var(--mm)) calc(20 * var(--mm)) calc(5 * var(--mm)) calc(25 * var(--mm)); min-block-size: calc(38 * var(--mm)); }
.name { display: flex; align-items: center; gap: calc(3 * var(--mm)); font-size: calc(17 * var(--pt)); font-weight: 700; line-height: 1.1; color: var(--sheet-ink); }
.name :deep(.mark) { font-size: 1.7em; }
.what { font-size: calc(8 * var(--pt)); color: var(--sheet-ink); grid-column: 1; }
.contact { font-style: normal; font-size: calc(7.6 * var(--pt)); line-height: 1.45; grid-column: 2; grid-row: 1 / 3; color: color-mix(in srgb, var(--ui-on-paper) 75%, var(--ui-paper)); }

.head[data-head="right"] { grid-template-columns: auto minmax(0, 1fr); text-align: end; }
.head[data-head="right"] .name { grid-column: 2; justify-content: flex-start; flex-direction: row-reverse; }
.head[data-head="right"] .what { grid-column: 2; }
.head[data-head="right"] .contact { grid-column: 1; text-align: start; }

.head[data-head="center"] { grid-template-columns: minmax(0, 1fr); justify-items: center; text-align: center; padding-inline: calc(20 * var(--mm)); }
.head[data-head="center"] .name { flex-direction: column; gap: calc(1.5 * var(--mm)); font-size: calc(19 * var(--pt)); font-weight: 600; }
.head[data-head="center"] .what { margin-block-start: calc(1 * var(--mm)); }

.head[data-head="band"] { grid-template-columns: minmax(0, 1fr) auto; align-items: center; background: var(--sheet-ink); min-block-size: calc(24 * var(--mm)); padding-block: calc(6 * var(--mm)); margin-block-end: calc(14 * var(--mm)); }
.head[data-head="band"] :is(.name, .what) { color: #ffffff; }
.head[data-head="band"] .name { font-size: calc(16 * var(--pt)); font-weight: 800; white-space: nowrap; }
.head[data-head="band"] .what { grid-column: 2; grid-row: 1; max-inline-size: calc(38 * var(--mm)); text-align: end; }

.head[data-head="rule"] { margin: 0 calc(20 * var(--mm)) calc(6 * var(--mm)) calc(25 * var(--mm)); padding-inline: 0; padding-block-end: calc(3 * var(--mm)); border-block-end: calc(1.4 * var(--pt)) solid var(--sheet-ink); min-block-size: calc(32 * var(--mm)); }
</style>
