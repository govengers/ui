<script setup lang="ts">
// /foundations: the tokens of the look on screen. First the running application, which says what each
// of its parts wears, then every token by its purpose, drawn, with its value here and now.
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { tokenGroups } from 'virtual:token-groups'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Input from '../../../../ui/Input/Input.vue'
import { density, look, motion } from '../appearance'
import { useArrival } from '../pieces/arrival'
import { coarse, narrow, phone, still } from '../screen'
import { darkNow } from './dark'
import { sources } from './inspect'
import TokenGroup from './TokenGroup.vue'
import { kindOf, type Worth } from './values'
import XRay from './XRay.vue'

// What somebody looks for stands in the address: "every token with radius" can be sent.
const route = useRoute()
const router = useRouter()
const asked = (): string => String(route.query['q'] ?? '')
const search = ref(asked())
watch(search, (text) => { if (text.trim() !== asked().trim()) void router.replace({ query: { ...route.query, q: text.trim() ? text : undefined } }) })
watch(asked, (text) => { if (text.trim() !== search.value.trim()) search.value = text })
const field = useTemplateRef<InstanceType<typeof Input>>('field')
/** The button goes with the empty result: the field has the focus again. */
function all(): void {
  search.value = ''
  void nextTick(() => field.value?.focus())
}
/** Without its tags, for the search. */
const words = (html: string): string => html.replace(/<[^>]+>/g, '')
const idOf = (title: string): string => title.toLowerCase().replace(/\W+/g, '-')
const groups = computed(() => {
  // As a stylesheet writes it, and as the names here are copied: `var(--ui-ink)`.
  const wanted = search.value.toLowerCase().trim().replace(/^var\(\s*(--[\w-]*)\s*\)?;?$/, '$1').split(/\s+/).filter(Boolean)
  const fits = (text: string): boolean => wanted.every((word) => text.toLowerCase().includes(word))
  if (wanted.length === 0) return tokenGroups.map((group) => ({ ...group, id: idOf(group.title), close: 0 }))
  const all = tokenGroups.flatMap(({ rows }) => rows.flatMap(({ names }) => names))
  const exact = wanted.length === 1 && all.includes(wanted[0]!)
  // Tokens whose names say it stand first, and alone; then the rows whose words do.
  return tokenGroups.map((group) => {
    const rows = group.rows.flatMap((row) => {
      const names = row.names.filter((name) => (exact ? name === wanted[0] : fits(name)))
      if (names.length > 0) return [{ ...row, names, close: 0 }]
      return !exact && fits(`${group.title} ${row.names.join(' ')} ${words(row.use)}`) ? [{ ...row, close: 1 }] : []
    }).sort((a, b) => a.close - b.close)
    return { ...group, id: idOf(group.title), rows, close: rows[0]?.close ?? 1 }
  }).filter(({ rows }) => rows.length > 0).sort((a, b) => a.close - b.close)
})
const total = tokenGroups.reduce((sum, { rows }) => sum + rows.reduce((all, { names }) => all + names.length, 0), 0)

// What each token is worth on this screen: asked of the browser, so look, theme, density and pointer count.
// A token that is no colour leaves the letters of the probe in the colour of what is around it, and nobody uses that one.
const values = shallowRef<Record<string, Worth>>({})
const nobody = 'rgb(1, 2, 3)'
const probe = ref<HTMLElement>()
function read(): void {
  if (!probe.value) return
  const root = getComputedStyle(document.documentElement)
  const own = getComputedStyle(probe.value)
  const source = sources(document)
  values.value = Object.fromEntries(tokenGroups.flatMap(({ rows }) => rows.flatMap(({ names }) => names)).map((name) => {
    const raw = root.getPropertyValue(name).trim()
    probe.value!.style.color = `var(${name})`
    const colour = own.color !== nobody
    return [name, { text: colour && !/currentcolor/i.test(raw) ? own.color : raw, kind: kindOf(name, colour), from: source(name) }]
  }))
}
onMounted(read)
// `/foundations#charts` leads to its group, also when somebody was sent that address.
useArrival(probe)
watch([look, density, darkNow, motion, phone, narrow, coarse, still], () => void nextTick(read))
</script>

<template>
  <article class="foundations">
    <header>
      <h1>Foundations</h1>
      <p>Every piece takes its colours, sizes and times from tokens, and a look is nothing but their values. Press a part of the application to see what it wears.</p>
    </header>
    <XRay />

    <div class="body">
      <div class="aside">
        <Input ref="field" v-model="search" type="search" name="token" aria-label="Find a token" :placeholder="`Find one of ${total} tokens`" />
        <nav aria-label="Groups of tokens"><RouterLink v-for="group in groups" :key="group.id" :to="{ query: route.query, hash: `#${group.id}` }">{{ group.title }}</RouterLink></nav>
      </div>
      <div class="groups">
        <EmptyState v-if="groups.length === 0" icon="search" :title="`No token fits “${search}”`" description="Try what it is for: hover, title, table, corner.">
          <template #action><Button @click="all">Show all of them</Button></template>
        </EmptyState>
        <!-- On a phone two hundred tokens are twenty screens: there each group opens by itself. -->
        <template v-if="phone && !search">
          <details v-for="group in groups" :id="group.id" :key="group.id" :open="route.hash === `#${group.id}`">
            <summary><Icon class="turns" name="chevron-right" size="sm" /><h2>{{ group.title }}</h2><span>{{ group.rows.reduce((sum, { names }) => sum + names.length, 0) }}</span></summary>
            <TokenGroup :group="group" :values="values" whole />
          </details>
        </template>
        <template v-else>
          <section v-for="group in groups" :id="group.id" :key="group.id">
            <h2>{{ group.title }}</h2>
            <TokenGroup :group="group" :values="values" :whole="!search" />
          </section>
        </template>
      </div>
    </div>
    <span class="ui-visually-hidden" :style="{ color: nobody }" aria-hidden="true"><i ref="probe" /></span>
  </article>
</template>

<style scoped>
.foundations { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
h1 { font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
.body { display: grid; grid-template-columns: 14rem minmax(0, 1fr); gap: var(--ui-space-8); margin-block-start: var(--ui-space-8); }
.aside { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-space-4)); align-self: start; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); min-width: 0; }
nav { display: grid; }
nav a { padding-block: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-decoration: none; }
@media (hover: hover) { nav a:hover { color: var(--ui-link); text-decoration: underline; } }
.groups { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); min-width: 0; }
:is(section, details) { scroll-margin-block-start: var(--ui-space-2); }
h2 { font-size: var(--ui-text-xl); }
details { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
summary { display: flex; align-items: center; gap: var(--ui-space-2); min-height: 3rem; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
.turns { color: var(--ui-muted); transition: rotate var(--ui-duration-fast) var(--ui-ease); }
[open] > summary .turns { rotate: 90deg; }
summary h2 { font-size: var(--ui-text-lg); }
summary span { margin-inline-start: auto; color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 48rem) {
  .body { grid-template-columns: minmax(0, 1fr); }
  .aside { position: static; }
  nav { display: none; }
  .groups:has(details) { gap: 0; }
}
</style>
