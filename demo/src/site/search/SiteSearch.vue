<script setup lang="ts">
// The search dialog: the CommandPalette over the catalog. It finds pieces by the words people use,
// says what is not here and what stands in for it, and leads to the looks, applications and guides.
import { useRouter } from 'vue-router'
import { elsewhere, pieces } from 'virtual:catalog'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import { appAddress, apps, looks, titleOf } from '../appearance'
import { areas } from '../frame/areas'
import { useReach } from '../frame/reach'
import { find, findElsewhere, findPieces } from './find'
import { query, searching } from './open'
import SearchPreview from './SearchPreview.vue'

const router = useRouter()
const reach = useReach()
const there = pieces.filter((piece) => reach(piece.to))
const group = (key: string, label: string, search: (text: string) => PaletteResult[]): PaletteGroup => ({ key, label, search: async (_connection, text) => search(text) })

const groups: PaletteGroup[] = [
  group('pieces', 'Pieces', (text) => findPieces(there, text).map(({ thing, by }) => ({ id: thing.to, label: thing.name, hint: by ? `${thing.line} (${by})` : thing.line }))),
  group('elsewhere', 'Not in the collection', (text) => findElsewhere(elsewhere, text).map(({ thing, by }) => ({ id: `${thing.pieces[0] ?? ''}:${by}`, label: by!.charAt(0).toUpperCase() + by!.slice(1), hint: `Take instead: ${thing.use}` }))),
  group('looks', 'Looks', (text) => find(looks, (look) => ({ name: look.preset, words: [], line: look.suits }), text, 3).map(({ thing }) => ({ id: reach(`/looks/${thing.preset}`) ? `/looks/${thing.preset}` : '/looks', label: titleOf(thing.preset), hint: thing.suits }))),
  group('apps', 'Applications', (text) => find(apps, (app) => ({ name: app.name, words: [app.id], line: app.job }), text, 3).map(({ thing }) => ({ id: thing.id, label: thing.name, hint: thing.job }))),
  group('areas', 'Pages', (text) => find(areas.filter((area) => reach(area.to)), (area) => ({ name: area.label, words: [], line: '' }), text, 3).map(({ thing }) => ({ id: thing.to, label: thing.label }))),
]

function go(pick: { group: string; id: string }): void {
  if (pick.group === 'apps') return void location.assign(appAddress(pick.id))
  const to = pick.group === 'elsewhere' ? pieces.find((piece) => piece.name === pick.id.split(':')[0])?.to : pick.id
  if (to) void router.push(to)
}
</script>

<template>
  <CommandPalette v-model:open="searching" hotkey="" storage-key="site.recent" :groups="groups" :initial-text="query" placeholder="What do you need? Say it in your words" @select="go">
    <template #preview="{ pick }"><SearchPreview :pick="pick" /></template>
  </CommandPalette>
</template>
