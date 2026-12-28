<script setup lang="ts">
// /foundations: the tokens of the look on screen. First the running application, which says what each
// of its parts wears, then every token by its purpose, drawn, with its value here and now.
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { tokenGroups } from 'virtual:token-groups'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../ui/Button/Button.vue'
import Input from '../../../../ui/Input/Input.vue'
import { density, look } from '../appearance'
import { phone } from '../screen'
import { darkNow } from './dark'
import TokenGroup from './TokenGroup.vue'
import { kindOf } from './values'
import XRay from './XRay.vue'

const search = ref('')
/** Without its tags, for the search. */
const words = (html: string): string => html.replace(/<[^>]+>/g, '')
const groups = computed(() => {
  const asked = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const fits = (text: string): boolean => asked.every((word) => text.toLowerCase().includes(word))
  return tokenGroups.map((group) => ({ ...group, id: group.title.toLowerCase().replace(/\W+/g, '-'), rows: group.rows.filter((row) => fits(`${group.title} ${row.names.join(' ')} ${words(row.use)}`)) })).filter(({ rows }) => rows.length > 0)
})
const total = tokenGroups.reduce((sum, { rows }) => sum + rows.reduce((all, { names }) => all + names.length, 0), 0)

// What each token is worth on this screen: asked of the browser, so look, theme, density and pointer count.
const values = shallowRef<Record<string, string>>({})
const probe = ref<HTMLElement>()
function read(): void {
  if (!probe.value) return
  const root = getComputedStyle(document.documentElement)
  const own = getComputedStyle(probe.value)
  values.value = Object.fromEntries(tokenGroups.flatMap(({ rows }) => rows.flatMap(({ names }) => names)).map((name) => {
    const raw = root.getPropertyValue(name).trim()
    if (!['ground', 'ink', 'line'].includes(kindOf(name))) return [name, raw]
    probe.value!.style.color = ''
    probe.value!.style.color = `var(${name})`
    return [name, own.color]
  }))
}
onMounted(read)
watch([look, density, darkNow], () => void nextTick(read))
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
        <Input v-model="search" type="search" name="token" aria-label="Find a token" :placeholder="`Find one of ${total} tokens`" />
        <nav aria-label="Groups of tokens"><a v-for="group in groups" :key="group.id" :href="`#${group.id}`">{{ group.title }}</a></nav>
      </div>
      <div class="groups">
        <EmptyState v-if="groups.length === 0" icon="search" :title="`No token fits “${search}”`" description="Try what it is for: hover, title, table, corner.">
          <template #action><Button @click="search = ''">Show all of them</Button></template>
        </EmptyState>
        <!-- On a phone two hundred tokens are twenty screens: there each group opens by itself. -->
        <template v-if="phone && !search">
          <details v-for="group in groups" :key="group.id">
            <summary><h2>{{ group.title }}</h2><span>{{ group.rows.reduce((sum, { names }) => sum + names.length, 0) }}</span></summary>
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
    <span ref="probe" class="ui-visually-hidden" aria-hidden="true" />
  </article>
</template>

<style scoped>
.foundations { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
h1 { font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
.body { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: var(--ui-space-8); margin-block-start: var(--ui-space-8); }
.aside { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-space-4)); align-self: start; display: grid; gap: var(--ui-space-3); }
nav { display: grid; }
nav a { padding-block: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-decoration: none; }
@media (hover: hover) { nav a:hover { color: var(--ui-accent); text-decoration: underline; } }
.groups { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); min-width: 0; }
section { scroll-margin-block-start: calc(var(--ui-sticky-top) + var(--ui-space-4)); }
h2 { font-size: var(--ui-text-xl); }
details { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
summary { display: flex; align-items: center; justify-content: space-between; min-height: 3rem; cursor: pointer; }
summary h2 { font-size: var(--ui-text-lg); }
summary span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 48rem) {
  .body { grid-template-columns: minmax(0, 1fr); }
  .aside { position: static; }
  nav { display: none; }
  .groups:has(details) { gap: 0; }
}
</style>
