<script setup lang="ts">
// The page of one piece, in the order in which somebody decides: what it is, how it looks and answers,
// when it is right and what is better when not, how it is written, and how it comes into a project.
import { computed, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { pieces } from 'virtual:pieces'
import { pages } from 'virtual:previews'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../ui/Menu/Menu.vue'
import Select from '../../../../ui/Select/Select.vue'
import { piecePrompt, repository } from '../files/prompts'
import NotLoaded from '../frame/NotLoaded.vue'
import { useArrival } from './arrival'
import { chosenIn } from './code'
import ExampleBlock from './ExampleBlock.vue'
import { anchorOf, groupTitle } from './groups'
import { inOrder, nameOf, neighbour } from './neighbours'
import PieceNav from './PieceNav.vue'
import PieceRow from './PieceRow.vue'
import PlayGround from './PlayGround.vue'
import ReferenceTables from './ReferenceTables.vue'
import { kilobytes, many } from './sizes'
import { useSpy } from './spy'
import { propsIn } from './stage-frame'
import TakeIt from './TakeIt.vue'
import type { Entry, PageModule } from './types'
import WhenToUse from './WhenToUse.vue'
import './code.css'

const props = defineProps<{ group: string; name: string }>()
const route = useRoute()
const router = useRouter()
const path = computed(() => `${props.group}/${props.name}`)

/** The piece on the page. It is loaded before the page changes (frame/arrive.ts), so the one before stays for that long. */
const shown = shallowRef<{ entry: Entry; page?: PageModule }>()
const failed = ref(false)
async function read(): Promise<void> {
  const of = path.value
  const entry = pieces.find(each => each.path === of)
  if (!entry) return
  failed.value = false
  if (!shown.value) shown.value = { entry }
  const page = await pages[of]!().catch(() => undefined)
  if (of !== path.value) return
  failed.value = page === undefined
  shown.value = page ? { entry, page } : { entry }
}
watch(path, read, { immediate: true })
const entry = computed(() => shown.value?.entry)
const piece = computed(() => shown.value?.page?.piece)
/** The name in the address: it stays when another example comes before it. */
const plain = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const examples = computed(() => (shown.value?.page?.examples ?? []).map((example, index) => ({ example, index, anchor: `example-${plain(example.title) || index + 1}` })).slice(1))

/** What is set on the stage goes along: the address has it (PlayGround). */
const chosen = computed(() => (piece.value ? chosenIn(propsIn(String(route.query['props'] ?? '')), piece.value.props.filter(({ of, still }) => !still && (of === undefined || of === piece.value!.name))) : ''))
const prompt = computed(() => (piece.value ? piecePrompt({ name: piece.value.name, path: piece.value.card, order: piece.value.copy.map(({ name }) => name), set: chosen.value }) : ''))
const open = (address: string) => (): void => { window.open(address, '_blank', 'noopener') }
const base = import.meta.env.BASE_URL
const ways = computed<MenuItem[]>(() => (piece.value ? [
  { label: 'Read it as Markdown', icon: 'file-text', run: open(`${base}${piece.value.path}.md`) },
  { label: 'Files as JSON', icon: 'code', run: open(`${base}r/${piece.value.name}.json`) },
  { label: '-' },
  { label: 'Source on GitHub', icon: 'external-link', run: open(`${repository}/tree/main/${piece.value.card.replace(/\/[^/]+$/, '')}`) },
] : []))

const at = computed(() => inOrder.findIndex(each => each.path === entry.value?.path))
const before = computed(() => inOrder[at.value - 1])
const after = computed(() => inOrder[at.value + 1])

const parts = computed<{ id: string; label: string; of?: 'examples' }[]>(() => {
  const it = piece.value
  if (!it) return []
  return [
    { id: 'when', label: 'Use it when' },
    ...(it.instead.length > 0 ? [{ id: 'instead', label: 'Take another when' }] : []),
    ...(examples.value.length > 0 ? [{ id: 'examples', label: 'Examples' }, ...examples.value.map(({ example, anchor }) => ({ id: anchor, label: example.title || it.name, of: 'examples' as const }))] : []),
    ...(it.props.length > 0 ? [{ id: 'props', label: 'Props' }] : []),
    ...(it.events.length > 0 || it.noEvents ? [{ id: 'events', label: 'Events' }] : []),
    ...(it.slots.length > 0 ? [{ id: 'slots', label: 'Slots' }] : []),
    ...(it.keys.length > 0 ? [{ id: 'keys', label: 'Keys' }] : []),
    ...(it.motion ? [{ id: 'motion', label: 'Motion' }] : []),
    ...it.more.map(({ title }, index) => ({ id: `more-${index}`, label: title })),
    ...(it.gotchas.length > 0 ? [{ id: 'gotchas', label: 'Good to know' }] : []),
    { id: 'copy', label: 'Copy it' },
  ]
})
/** The names of the examples have the whole width of a phone: they stand under one heading. */
const options = computed(() => parts.value.map(({ id, label, of }) => ({ value: id, label, group: of || id === 'examples' ? 'Examples' : id === 'when' || id === 'instead' ? 'The choice' : 'How it is written' })))
const reading = useSpy(() => parts.value.map(({ id }) => id))

/** Where there is no room for the contents beside the text, they are a list over it. */
const jump = computed({ get: () => reading.value ?? null, set: id => { if (id) void router.push({ query: route.query, hash: `#${id}` }) } })

/** What it brings along, said in the head: the cost of a piece is part of the choice. */
const files = computed(() => piece.value?.copy.flatMap(step => step.files) ?? [])
const cost = computed(() => `${many(files.value.length, 'file')}, ${kilobytes(files.value.reduce((sum, { bytes }) => sum + bytes, 0))}`)
/** Whole pages show best what a piece is for, then the largest pieces built with it. */
const users = computed(() => [...(piece.value?.usedBy ?? [])].sort((a, b) => Number(b.startsWith('pages/')) - Number(a.startsWith('pages/')) || Number(b.startsWith('ui/blocks/')) - Number(a.startsWith('ui/blocks/'))))

useArrival(piece)
</script>

<template>
  <article v-if="entry" class="piece" :data-page="`piece.${entry.name}`">
    <aside class="side"><PieceNav :entry="entry" /></aside>

    <header class="head">
      <div class="name">
        <RouterLink class="up" :to="{ path: '/components', hash: `#${anchorOf(entry.group)}` }"><Icon name="chevron-left" size="sm" />{{ groupTitle(entry.group) }}</RouterLink>
        <h1>{{ entry.name }}</h1>
        <p>{{ entry.line }}.<template v-if="files.length > 0">{{ ' ' }}<RouterLink :to="{ query: route.query, hash: '#copy' }">Get the files</RouterLink> ({{ cost }})<template v-if="entry.livewire">. It reads live data</template>.</template></p>
      </div>
      <div class="actions">
        <Button v-if="before" variant="ghost" class="turning" :to="`/${before.path}`" :label="`Previous: ${before.name}`"><template #icon><Icon name="chevron-left" /></template></Button>
        <Button v-if="after" variant="ghost" class="turning" :to="`/${after.path}`" :label="`Next: ${after.name}`"><template #icon><Icon name="chevron-right" /></template></Button>
        <CopyButton v-if="prompt" :value="prompt" label="Copy prompt" size="md" variant="secondary" />
        <Menu :items="ways" label="Other ways to read and take it" align="end">
          <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" label="Other ways to read and take it" @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button></template>
        </Menu>
      </div>
    </header>

    <PlayGround v-if="shown?.page && shown.page.examples.length > 0" class="ground" :page="shown.page" />
    <NotLoaded v-else-if="failed" class="ground" @again="read" />
    <div v-else-if="!shown?.page" class="ground waiting" aria-hidden="true" />

    <div v-if="piece" class="body">
      <div class="jump"><Select v-model="jump" name="part" aria-label="On this page" placeholder="On this page" :options="options" /></div>
      <div class="text">
        <div class="about site-prose site-words" v-html="piece.about" />
        <WhenToUse :piece="piece" />

        <section v-if="examples.length > 0" class="examples" aria-labelledby="examples">
          <h2 id="examples">Examples</h2>
          <ExampleBlock v-for="{ example, index, anchor } in examples" :key="`${piece.path} ${index}`" :entry="piece" :example="example" :index="index" :anchor="anchor" />
        </section>

        <ReferenceTables :piece="piece" />

        <section v-if="piece.motion" aria-labelledby="motion"><h2 id="motion">Motion</h2><div class="site-prose site-words" v-html="piece.motion" /></section>
        <section v-for="({ title, html }, index) in piece.more" :key="title" :aria-labelledby="`more-${index}`"><h2 :id="`more-${index}`">{{ title }}</h2><div class="site-prose site-words" v-html="html" /></section>
        <section v-if="piece.gotchas.length > 0" aria-labelledby="gotchas">
          <h2 id="gotchas">Good to know</h2>
          <ul class="site-prose site-words gotchas"><li v-for="line in piece.gotchas" :key="line" v-html="line" /></ul>
        </section>

        <TakeIt :piece="piece" :prompt="prompt" />

        <section v-if="piece.usedBy.length > 0 || piece.guides.length > 0" class="more" aria-labelledby="seen">
          <h2 id="seen">See it at work</h2>
          <PieceRow v-if="users.length > 0" :items="users.slice(0, users.length === 2 ? 2 : 3).map(user => neighbour(user))" />
          <p v-if="users.length > 3">Also built into <template v-for="(user, index) in users.slice(3)" :key="user"><RouterLink :to="`/${user}`">{{ nameOf(user) }}</RouterLink>{{ index < users.length - 4 ? ', ' : '.' }}</template></p>
          <p v-if="piece.guides.length > 0">Guides that use it: <template v-for="(guide, index) in piece.guides" :key="guide.path"><RouterLink :to="`/${guide.path}`">{{ guide.name }}</RouterLink>{{ index < piece.guides.length - 1 ? ', ' : '.' }}</template></p>
        </section>

        <nav class="turn" aria-label="Previous and next piece">
          <RouterLink v-if="before" :to="`/${before.path}`" rel="prev"><Icon name="arrow-left" size="sm" /><span>{{ before.name }}</span></RouterLink>
          <RouterLink v-if="after" class="next" :to="`/${after.path}`" rel="next"><span>{{ after.name }}</span><Icon name="arrow-right" size="sm" /></RouterLink>
        </nav>
      </div>

      <nav class="contents" aria-label="On this page">
        <ul><li v-for="part in parts" :key="part.id" :data-of="part.of"><RouterLink :to="{ query: route.query, hash: `#${part.id}` }" :aria-current="reading === part.id ? 'location' : undefined">{{ part.label }}</RouterLink></li></ul>
      </nav>
    </div>
  </article>
</template>

<style scoped>
.piece { display: grid; grid-template-columns: 14rem minmax(0, 1fr); column-gap: var(--ui-space-8); align-items: start; }
.side { grid-row: 1 / span 4; position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-space-5)); }
.head, .ground, .body { grid-column: 2; }
.head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: start; gap: var(--ui-space-3) var(--ui-space-6); margin-block-end: var(--ui-space-5); }
.name { flex: 1 1 22rem; min-width: 0; }
h1 { font-size: var(--ui-text-2xl); overflow-wrap: anywhere; }
h1:focus { outline: none; }
.name p { margin-block-start: var(--ui-space-1); color: var(--ui-muted); text-wrap: pretty; }
.actions { display: flex; gap: var(--ui-space-2); }
.waiting { min-height: 34rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
.body { display: grid; grid-template-columns: minmax(0, 1fr) 9.5rem; gap: var(--ui-space-6); margin-block-start: var(--ui-space-8); }
.text { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); min-width: 0; }
.about { margin-block-end: calc(-1 * var(--ui-space-4)); }
h2 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-xl); scroll-margin-block-start: var(--ui-space-4); }
.examples { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-10); }
.examples > h2 { margin-block-end: calc(-1 * var(--ui-space-6)); }
.gotchas { margin: 0; color: var(--ui-ink-2); }
.gotchas :deep(strong) { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.more p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-4); color: var(--ui-ink-2); }
.up { display: none; }
.name p a { color: inherit; white-space: nowrap; }
.contents { position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-space-5)); align-self: start; max-height: calc(100dvh - var(--ui-sticky-top) - var(--ui-space-8)); overflow-y: auto; font-size: var(--ui-text-sm); }
.jump { display: none; position: sticky; inset-block-start: var(--ui-sticky-top); z-index: var(--ui-z-sticky); padding-block: var(--ui-space-2); background: var(--ui-bg); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.contents ul { margin: 0; padding: 0; list-style: none; }
.contents a { display: block; padding-block: var(--ui-space-1); color: var(--ui-muted); text-decoration: none; }
/* In two lines the start of a name tells one from the other; read out it is whole. */
.contents li[data-of] a { display: -webkit-box; margin-inline-start: var(--ui-space-3); overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.contents a[aria-current] { color: var(--ui-accent); }
.turn { display: flex; justify-content: space-between; gap: var(--ui-space-4); padding-block-start: var(--ui-space-5); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.turn a { min-width: 0; overflow-wrap: anywhere; display: inline-flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h); color: var(--ui-ink); font-weight: var(--ui-weight-semibold); text-decoration: none; }
.turn .next { margin-inline-start: auto; }
@media (hover: hover) { :is(.contents, .turn) a:hover { color: var(--ui-ink); text-decoration: underline; } }
@media (max-width: 72rem) { .body { grid-template-columns: minmax(0, 1fr); } .contents { display: none; } .jump { display: block; } .text :deep(:is(h2, h3)) { scroll-margin-block-start: calc(var(--ui-control-h) + var(--ui-space-6)); } }
@media (max-width: 64rem) { .piece { grid-template-columns: 12rem minmax(0, 1fr); column-gap: var(--ui-space-6); } }
@media (max-width: 48rem) {
  .piece { grid-template-columns: minmax(0, 1fr); }
  .side { display: none; }
  .up { display: inline-flex; align-items: center; gap: var(--ui-space-1); min-height: var(--ui-touch-min); margin-inline-start: calc(-1 * var(--ui-space-1)); color: var(--ui-muted); font-size: var(--ui-text-sm); text-decoration: none; }
  .actions { flex: 1; }
  /* The sign stands at the edge, its press area reaches over it. */
  .actions .turning:first-child { margin-inline-start: calc(-1 * var(--ui-space-3)); }
  .head, .ground, .body { grid-column: 1; }
  .text { gap: var(--ui-space-10); }
}
</style>
