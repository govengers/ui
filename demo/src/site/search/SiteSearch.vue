<script setup lang="ts">
// The search dialog: the CommandPalette over the catalog. It finds pieces by the words people use,
// says what is not here and what stands in for it, and leads to the looks, the applications and the
// guides. With nothing typed yet it offers the places and how the site looks (commands.ts).
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { elsewhere, pieces } from 'virtual:catalog'
import type { Piece } from '../catalog-types'
import CommandPalette from '../../../../ui/blocks/CommandPalette/CommandPalette.vue'
import type { PaletteAnswer, PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import { looks, titleOf } from '../appearance'
import { useReach } from '../frame/reach'
import { commandsOf } from './commands'
import { find, findElsewhere, findPartly, findPieces, insteadOf, nearest } from './find'
import { query, searching } from './open'
import SearchPreview from './SearchPreview.vue'

const router = useRouter()
const reach = useReach()
const there = pieces.filter((piece) => reach(piece.to))
/** What a page of the site is about, from what the gallery shows. */
const [guides, parts] = [there.filter((piece) => piece.group === 'Patterns'), there.filter((piece) => piece.group !== 'Patterns')]
const group = (key: string, label: string, search: (text: string) => PaletteResult[] | PaletteAnswer, all?: PaletteGroup['all']): PaletteGroup => ({ key, label, search: (_connection, text) => search(text), all })
/** A module is a file of code and is called like one: whoever types "modal" and Enter wants the Dialog. */
const called = ({ group, name }: Piece): string => (group !== 'Modules' ? name : name === 'tokens' ? 'tokens.css' : `${name}.ts`)
/** The best few, and how many there are. */
function few(among: readonly Piece[], text: string, limit: number): PaletteAnswer {
  const found = findPieces(among, text, among.length)
  return { total: found.length, results: found.slice(0, limit).map(({ thing, by }) => ({ id: thing.to, label: called(thing), hint: by ? `${thing.line} (${by})` : thing.line })) }
}

/** Only when the text itself finds nothing: what fits some of its words, or is spelled nearly like it. */
function almost(text: string): PaletteResult[] {
  if (text.length < 4 || findPieces(there, text, 1).length > 0 || findElsewhere(elsewhere, text).length > 0) return []
  const partly = findPartly(there, text, 5)
  return (partly.length > 0 ? partly : nearest(text, there, 3)).map(({ to, name, line }) => ({ id: to, label: name, hint: line }))
}

const groups: PaletteGroup[] = [
  group('pieces', 'Pieces', (text) => few(parts, text, 7), (text) => ({ path: '/components', query: { find: text } })),
  group('guides', 'Guides', (text) => few(guides, text, 3)),
  group('elsewhere', 'Not here, take instead', (text) => insteadOf(elsewhere, there, text)),
  group('almost', 'Did you mean', almost),
  group('looks', 'Looks', (text) => find(looks, (look) => ({ name: look.preset, words: [], line: look.suits }), text, 3).map(({ thing }) => ({ id: reach(`/looks/${thing.preset}`) ? `/looks/${thing.preset}` : '/looks', label: titleOf(thing.preset), hint: thing.suits }))),
]

const commands = computed(() => commandsOf(reach))

/** Every row leads to a page; what is kept from an earlier visit may be the name of something else. */
function go({ id }: { id: string }): void {
  if (id.startsWith('/')) void router.push(id)
}
</script>

<template>
  <CommandPalette v-model:open="searching" hotkey="" storage-key="site.recent" :groups="groups" :commands="commands" :initial-text="query" placeholder="What do you need?" @select="go">
    <template #preview="{ pick, command }"><SearchPreview :pick="pick" :command="command" /></template>
  </CommandPalette>
</template>
