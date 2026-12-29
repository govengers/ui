<script setup lang="ts">
// Beside the page of a piece: a field that finds another one, and all of them by group, this group open.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { groups, pieces } from 'virtual:pieces'
import { pages } from 'virtual:previews'
import Icon from '../../../../ui/Icon/Icon.vue'
import Input from '../../../../ui/Input/Input.vue'
import NavList from '../../../../ui/NavList/NavList.vue'
import type { NavEntry } from '../../../../ui/NavList/nav'
import { find } from '../search/find'
import { groupTitle } from './groups'
import type { Entry } from './types'

const props = defineProps<{ entry: Entry }>()
const router = useRouter()
const text = ref('')
const item = ({ name, path }: Entry): { label: string; to: string; id: string } => ({ label: name, to: `/${path}`, id: path })
const hits = computed(() => find(pieces, ({ name, intent, line }) => ({ name, words: intent, line }), text.value, 12))
const entries = computed<NavEntry[]>(() => text.value.trim() !== ''
  ? hits.value.map(({ thing }) => item(thing))
  : groups.map(group => ({ label: groupTitle(group), folded: group !== props.entry.group, items: pieces.filter(piece => piece.group === group).map(item) })))

/** Enter goes to the first one found. */
function go(): void {
  const first = hits.value[0]
  if (first) { text.value = ''; void router.push(`/${first.thing.path}`) }
}
watch(() => props.entry.path, () => { text.value = '' })

/** The code of a page comes while the pointer is still on its way. */
function warm(event: Event): void {
  const path = (event.target as Element).closest('a')?.getAttribute('href')?.replace(import.meta.env.BASE_URL, '').split('?')[0]
  if (path && path in pages) void pages[path]!()
}

const list = ref<HTMLElement>()
/** The current entry in view, without moving the page. */
async function show(): Promise<void> {
  await nextTick()
  const box = list.value
  const current = box?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!box || !current) return
  const { top, bottom } = current.getBoundingClientRect()
  const frame = box.getBoundingClientRect()
  if (top < frame.top || bottom > frame.bottom) box.scrollTop += top - frame.top - frame.height / 3
}
onMounted(show)
watch(() => props.entry.path, show, { flush: 'post' })
</script>

<template>
  <div class="nav">
    <form role="search" @submit.prevent="go">
      <Input v-model="text" type="search" name="find" aria-label="Find a piece" placeholder="Find a piece"><template #prefix><Icon name="search" /></template></Input>
    </form>
    <div ref="list" class="list" @pointerover="warm" @focusin="warm">
      <NavList :key="text.trim() ? 'found' : entry.group" :entries="entries" class="tree" label="Pieces" size="sm" />
      <p v-if="text.trim() && hits.length === 0" role="status">Nothing for “{{ text.trim() }}”.</p>
    </div>
  </div>
</template>

<style scoped>
.nav { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.list .tree { gap: var(--ui-space-1); }
.list { max-height: calc(100dvh - var(--ui-sticky-top) - 7rem); overflow-y: auto; overscroll-behavior: contain; }
p { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
