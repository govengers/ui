<script setup lang="ts">
// /patterns/<name>: one guide. Its words come from patterns/<name>.md, read while the site is built;
// where something running says more than a table, it stands there instead (figures/).
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { guides, pages } from 'virtual:patterns'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import NotLoaded from '../frame/NotLoaded.vue'
import { narrow } from '../screen'
import { guidePrompt } from './ask'
import { figures } from './figures'
import Prose from './Prose.vue'
import { order } from './situations'
import Unknown from './Unknown.vue'
import type { GuidePage } from './virtual'

const props = defineProps<{ slug: string }>()
const router = useRouter()
const page = shallowRef<GuidePage>()
const failed = ref(false)
const known = computed(() => guides.find(({ slug }) => slug === props.slug))
const beside = (step: 1 | -1) => guides.find(({ slug }) => slug === order[order.indexOf(props.slug) + step])
const markdown = computed(() => `${import.meta.env.BASE_URL}patterns/${props.slug}.md`)

/** The words of a chapter around its figure: the figure follows the opening sentence, or takes the place of the table. */
const chapters = computed(() => (page.value?.chapters ?? []).map((chapter) => {
  const figure = figures[`${props.slug}/${chapter.id}`]
  if (!figure) return { ...chapter, figure, after: '' }
  const table = /<div class="scroll"><table>[\s\S]*?<\/table><\/div>/.exec(chapter.html)
  const at = table?.index ?? (chapter.html.startsWith('<p>') ? chapter.html.indexOf('</p>') + 4 : 0)
  return { ...chapter, figure, html: chapter.html.slice(0, at).trim(), after: chapter.html.slice(at + (figure.instead && table ? table[0].length : 0)).trim() }
}))

const here = ref('')
let seen: IntersectionObserver | undefined
const body = ref<HTMLElement>()
async function read(): Promise<void> {
  const { slug } = props
  seen?.disconnect()
  here.value = ''
  failed.value = false
  const loaded = await pages[slug]?.().then((module) => module.page, () => null)
  if (slug !== props.slug) return
  failed.value = loaded === null
  page.value = loaded ?? undefined
  await nextTick()
  // The chapter that crosses the upper part of the window is the one somebody reads.
  seen = new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) here.value = entry.target.id }, { rootMargin: '-15% 0px -75% 0px' })
  for (const chapter of body.value?.querySelectorAll('section[id]') ?? []) seen.observe(chapter)
  const { hash } = router.currentRoute.value
  if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
}
watch(() => props.slug, read, { immediate: true })
onBeforeUnmount(() => seen?.disconnect())
</script>

<template>
  <Unknown v-if="!known" :title="`There is no guide “${slug}”`" :links="guides.map(({ slug: name, title, line }) => ({ to: `/patterns/${name}`, label: title, line }))" />
  <article v-else class="guide">
    <header>
      <div>
        <h1 class="ui-display">{{ known.title }}</h1>
        <p class="line">{{ known.line }}</p>
      </div>
      <div v-if="page" class="take">
        <CopyButton :value="guidePrompt(known)" label="Copy for your agent" size="md" variant="secondary" />
        <a :href="markdown">As Markdown</a>
      </div>
    </header>
    <NotLoaded v-if="failed" @again="read" />
    <Skeleton v-else-if="!page" shape="text" :lines="6" />
    <div v-else class="body">
      <aside>
        <!-- Where it stands over the text, the first thing on a phone is the text and not fifteen links. -->
        <component :is="narrow ? 'details' : 'nav'" aria-label="On this page">
          <component :is="narrow ? 'summary' : 'h2'">On this page<Icon v-if="narrow" name="chevron-down" size="sm" /></component>
          <ul><li v-for="chapter in chapters" :key="chapter.id"><RouterLink :to="{ hash: `#${chapter.id}` }" :aria-current="here === chapter.id ? 'location' : undefined">{{ chapter.title }}</RouterLink></li></ul>
        </component>
        <component :is="narrow ? 'details' : 'nav'" class="pieces" aria-label="Pieces it uses">
          <component :is="narrow ? 'summary' : 'h2'">Pieces it uses<Icon v-if="narrow" name="chevron-down" size="sm" /></component>
          <ul><li v-for="piece in page.pieces" :key="piece.name"><RouterLink :to="piece.to" :title="piece.line">{{ piece.name }}</RouterLink></li></ul>
        </component>
      </aside>
      <div ref="body" class="text">
        <Prose v-if="page.lead" :html="page.lead" />
        <section v-for="chapter in chapters" :id="chapter.id" :key="`${slug}/${chapter.id}`">
          <h2>{{ chapter.title }}</h2>
          <Prose v-if="chapter.html" :html="chapter.html" />
          <component :is="chapter.figure.view" v-if="chapter.figure" class="figure" />
          <Prose v-if="chapter.after" :html="chapter.after" />
        </section>
        <nav class="on" aria-label="Other guides">
          <RouterLink v-if="beside(-1)" :to="`/patterns/${beside(-1)!.slug}`"><small>Before</small><Icon name="chevron-left" size="sm" />{{ beside(-1)!.title }}</RouterLink>
          <RouterLink v-if="beside(1)" class="next" :to="`/patterns/${beside(1)!.slug}`"><small>Next</small>{{ beside(1)!.title }}<Icon name="chevron-right" size="sm" /></RouterLink>
        </nav>
      </div>
    </div>
  </article>
</template>

<style scoped>
.guide { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-8); }
header { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--ui-space-4) var(--ui-space-8); }
h1 { font-size: var(--ui-text-2xl); text-wrap: balance; }
.line { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-lg); }
.take { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); font-size: var(--ui-text-sm); }
.body { display: grid; grid-template-columns: minmax(0, 1fr) 13rem; gap: var(--ui-space-12); }
aside { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-space-4)); order: 1; align-self: start; display: grid; gap: var(--ui-space-6); font-size: var(--ui-text-sm); }
aside h2 { margin-block-end: var(--ui-space-1); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
aside ul { margin: 0; padding: 0; list-style: none; }
aside a { display: block; padding-block: var(--ui-space-1); color: var(--ui-ink-2); text-decoration: none; }
aside a[aria-current] { color: var(--ui-accent); }
@media (hover: hover) { aside a:hover { color: var(--ui-link); text-decoration: underline; } }
.text { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); min-width: 0; }
section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); scroll-margin-block-start: var(--ui-space-2); }
.text h2 { font-size: var(--ui-text-xl); }
.figure { margin-block: var(--ui-space-2) var(--ui-space-4); }
.on { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-4); padding-block-start: var(--ui-space-6); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.on a { display: inline-grid; grid-template-columns: auto auto; align-items: center; justify-content: start; gap: 0 var(--ui-space-1); font-weight: var(--ui-weight-semibold); text-decoration: none; }
.on small { grid-column: 1 / -1; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.on .next { justify-content: end; margin-inline-start: auto; text-align: end; }
@media (max-width: 64rem) {
  .body { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
  aside { position: static; order: 0; gap: 0; }
  aside details { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
  summary { display: flex; align-items: center; justify-content: space-between; min-height: var(--ui-touch-min); font-weight: var(--ui-weight-semibold); cursor: pointer; }
  details[open] > summary svg { scale: 1 -1; }
  aside ul { padding-block-end: var(--ui-space-3); }
}
@media (pointer: coarse) { aside a { padding-block: var(--ui-space-3); } }
</style>
