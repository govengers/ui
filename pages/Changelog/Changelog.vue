<script setup lang="ts">
// Changelog recipe (D62): what changed in every version, newest first, for whom, and the way to try it.
// A search and a choice of audience go through all of it and stand in the address, so that Back and a reload
// bring them back; every release and every change has an address of its own (#v2-4-1, #v2-4-1-3) that a
// colleague or a support answer can point at.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Input from '../../ui/Input/Input.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Select from '../../ui/Select/Select.vue'
import { textIn, useAddress } from '../../ui/address'
import { compareVersions, plainVersion, versionLine, type ReleaseLine } from '../../ui/releases'
import { goOnAt, hold } from '../../ui/focus'
import { formatDate } from '../../ui/format'
import ReleaseNotes from './ReleaseNotes.vue'
import { audienceKey, audienceOf, audiencesOf, changesOf, found, noted } from './entries'
import { Marked } from './marked'
import { messages } from './messages'

const props = defineProps<{
  /** parseChangelogs(files).lines, in a project from src/changelog.ts. */
  releases: readonly ReleaseLine[]
  /** The running build, import.meta.env.VITE_APP_VERSION: what was written ahead of it is not there yet. */
  version?: string | undefined
  /** The version the person saw last (`2.3` or `2.3.2`): what came after it is marked off as new. */
  seen?: string | undefined
}>()

/** So many lines stand open; the older ones come with a press, a search or an address. */
const open = 3
const { t, locale } = useI18n({ useScope: 'global', messages })
const route = useRoute()
const { query: address, write } = useAddress()

const lines = computed(() => noted(props.releases, props.version))
const audiences = computed(() => audiencesOf(lines.value).map((name) => ({ value: name, label: name })))
const query = computed({ get: () => textIn(address.value, 'search') ?? '', set: (text) => write({ search: text || undefined }) })
/** Whom nobody here knows is nobody. */
const audience = computed({
  get: () => audienceOf(lines.value, textIn(address.value, 'audience')) ?? null,
  set: (name) => write({ audience: name === null ? undefined : audienceKey(lines.value, name) }),
})
const searching = computed(() => query.value.trim() !== '' || audience.value !== null)
const hits = computed(() => found(lines.value, query.value, audience.value ?? undefined, (group) => t(`ui.group${group}`)))
/** What the address names: a line, a release or a change. */
const target = computed(() => route.hash.slice(1))
const within = (id: string, line: string): boolean => id === line || id.startsWith(`${line}-`)
/** The version an address names that has no notes here: a colleague has a newer build, or there never was one. */
const unknown = computed(() => {
  const [, named] = /^v(\d+-\d+(?:-\d+)?)/.exec(target.value) ?? []
  if (!named || lines.value.some(({ id, releases }) => target.value === id || releases.some((release) => within(target.value, release.id)))) return undefined
  const version = named.replaceAll('-', '.')
  const newest = lines.value[0]?.releases[0]?.version
  return t(`help.changelog.${newest === undefined || compareVersions(version, newest) > 0 ? 'unknown' : 'never'}`, { named: version })
})
const everything = computed(() => textIn(address.value, 'older') !== undefined || lines.value.slice(open).some(({ id }) => within(target.value, id)))
const shown = computed(() => (searching.value || everything.value ? hits.value : hits.value.slice(0, open)))
const older = computed(() => lines.value.length - open)
const root = ref<HTMLElement>()
const notice = ref<HTMLElement>()
const titleOf = (id: string | undefined): HTMLElement | null => document.getElementById(`${id}-title`)
async function unfold(): Promise<void> {
  const next = lines.value[open]?.id
  write({ older: 'open' })
  await nextTick()
  // The button is gone: a keyboard goes on where the older ones begin.
  const title = titleOf(next)
  if (title) hold(title, true)
}
async function clear(): Promise<void> {
  write({ search: undefined, audience: undefined })
  await nextTick()
  goOnAt(root.value)
}

const running = computed(() => {
  const current = plainVersion(props.version)
  if (!current) return undefined
  const date = lines.value.flatMap(({ releases }) => releases).find(({ version }) => version === current)?.date
  return date ? t('help.changelog.running', { version: current, date: formatDate(`${date}T12:00:00`, locale.value) }) : t('help.changelog.runningOnly', { version: current })
})
/** The last release that is new to the person; nothing while all of them are, or none. */
const upTo = computed(() => {
  const seen = plainVersion(props.seen) ?? versionLine(props.seen)
  if (!seen || searching.value) return undefined
  const all = lines.value.flatMap(({ releases }) => releases.map(({ version }) => version))
  // A line that was seen ("2.3") was seen with all its patches.
  const news = all.filter((version) => compareVersions(seen.split('.').length === 2 ? versionLine(version)! : version, seen) > 0)
  return news.length < all.length ? news.at(-1) : undefined
})

// ---- What the address names is brought on the page and into sight, and the keyboard goes on there ----
/** `typed`: somebody has searched since; after a reload that counts, not the place they came for before it. */
async function arrive(id: string, typed = false): Promise<void> {
  // No place of its own: that is what it says, over the notes, and nothing is shown in its stead.
  if (unknown.value) return void notice.value?.scrollIntoView({ block: 'center' })
  if (!lines.value.some((line) => within(id, line.id))) return
  if (!document.getElementById(id)) {
    if (typed) return
    write({ search: undefined, audience: undefined })
    await nextTick()
  }
  // Of a change that is not there, its release is.
  const place = document.getElementById(id) ?? document.getElementById(id.replace(/-\d+$/, ''))
  if (!place) return
  place.scrollIntoView({ block: 'start' })
  hold(titleOf(place.id) ?? place, true)
}
watch(target, (id) => void arrive(id), { flush: 'post' })
// It has come with the new build.
watch(unknown, (now, before) => { if (before !== undefined && now === undefined) void arrive(target.value) }, { flush: 'post' })

// ---- The list of versions says which of them are on the screen ----
const inSight = reactive(new Set<string>())
let sight: IntersectionObserver | undefined
function look(): void {
  sight?.disconnect()
  inSight.clear()
  for (const line of root.value?.querySelectorAll('.changelog__line') ?? []) sight?.observe(line)
}
watch(shown, look, { flush: 'post' })
onMounted(() => {
  if (typeof IntersectionObserver !== 'undefined') {
    sight = new IntersectionObserver((seen) => { for (const { target: line, isIntersecting } of seen) inSight[isIntersecting ? 'add' : 'delete'](line.id) }, { rootMargin: '-20% 0px' })
  }
  look()
  void arrive(target.value, searching.value)
})
onBeforeUnmount(() => sight?.disconnect())
</script>

<template>
  <Page data-page="help.changelog" class="changelog">
    <PageHeader :title="t('help.changelog.title')" :subtitle="running" />
    <div v-if="unknown" ref="notice" class="changelog__unknown"><Banner>{{ unknown }}</Banner></div>
    <EmptyState v-if="lines.length === 0" kind="first-use" :title="t('help.changelog.empty')" :description="t('help.changelog.emptyText')" />
    <div v-else ref="root" class="changelog__body">
      <div class="changelog__find">
        <Input v-model="query" type="search" name="changes" class="changelog__search" :aria-label="t('help.changelog.search')" :placeholder="t('help.changelog.search')" />
        <Select v-if="audiences.length > 0" v-model="audience" name="audience" class="changelog__audience" :aria-label="t('help.changelog.audience')" :options="audiences" :none="t('help.changelog.everybody')" :placeholder="t('help.changelog.everybody')" />
        <!-- Nothing found is said by the page, and by this to whoever only hears it. -->
        <p class="changelog__count" :class="{ 'ui-visually-hidden': hits.length === 0 }" role="status">{{ searching ? t('help.changelog.found', { n: changesOf(hits).length }, changesOf(hits).length) : '' }}</p>
      </div>
      <!-- Before the notes, so that a keyboard needs not go through all of them to get to another version. -->
      <nav v-if="hits.length > 1" class="changelog__versions" :aria-label="t('help.changelog.versions')">
        <RouterLink v-for="{ id, line, title } in hits" :key="id" :to="{ hash: `#${id}`, query: address }" :aria-current="within(target, id) ? 'location' : undefined" :data-in-sight="inSight.has(id) || undefined"><span>{{ line }}</span>{{ title }}</RouterLink>
      </nav>
      <div class="changelog__notes">
        <section v-for="line in shown" :id="line.id" :key="line.id" class="changelog__line" :data-target="target === line.id || undefined" :aria-labelledby="`${line.id}-title`">
          <h2 :id="`${line.id}-title`" class="changelog__title"><Marked :text="line.title" :query="query" /> <span class="changelog__number">{{ line.line }}</span></h2>
          <p v-if="line.intro" class="changelog__intro"><Marked :text="line.intro" :query="query" /></p>
          <template v-for="release in line.releases" :key="release.id">
            <ReleaseNotes :release="release" :query="query" :target="target" />
            <p v-if="release.version === upTo" class="changelog__seen">{{ t('help.changelog.seen') }}</p>
          </template>
        </section>
        <EmptyState v-if="hits.length === 0" class="changelog__nothing" kind="filtered" :query="query.trim() || undefined" :filters="audience ? [audience] : undefined">
          <template #action><Button @click="clear">{{ t(audience === null ? 'ui.clearSearch' : query.trim() ? 'ui.clearBoth' : 'ui.clearFilters') }}</Button></template>
        </EmptyState>
        <Button v-if="!searching && !everything && older > 0" class="changelog__older" @click="unfold">{{ t('help.changelog.older', { n: older }, older) }}</Button>
      </div>
    </div>
  </Page>
</template>

<style scoped>
.changelog { container-type: inline-size; }
.changelog__body { display: grid; grid-template-columns: minmax(0, var(--ui-content-max)); }
.changelog__notes { grid-column: 1; container-type: inline-size; min-width: 0; }
.changelog__find { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); margin-block-end: var(--ui-space-3); }
.changelog__search { flex: 4 1 min(14rem, 100%); min-width: 0; }
.changelog__audience { flex: 1 1 min(11rem, 100%); min-width: 0; }
/* In the room there is over the first line: the notes stay where they are while somebody searches. */
.changelog__count { position: absolute; inset-block-start: calc(100% + var(--ui-space-2)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.changelog__notes :deep(mark) { border-radius: 2px; background: var(--ui-selected); color: inherit; }

.changelog__line { padding-block-start: var(--ui-space-8); }
.changelog__title { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); text-wrap: balance; }
.changelog__number { color: var(--ui-muted); font-weight: var(--ui-weight-normal); font-variant-numeric: tabular-nums; }
/* The ground says where one was led to, also at the end of the page, where it cannot come to the top; a ring is for what can be pressed. */
.changelog__title:focus { outline: none; }
.changelog__line[data-target] > .changelog__title { width: fit-content; border-radius: var(--ui-radius-sm); background: var(--ui-selected); box-shadow: 0 0 0 var(--ui-space-1) var(--ui-selected); }
@media (forced-colors: active) { .changelog__line[data-target] > .changelog__title { outline: 2px solid Highlight; } }
.changelog__intro { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); line-height: var(--ui-leading); text-wrap: pretty; }
.changelog__line > :deep(.release:not(:last-child, :has(+ .changelog__seen))) { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.changelog__line:not(:last-of-type, :has(> .changelog__seen:last-child)) { border-block-end: var(--ui-border-width) solid var(--ui-border); }
/* In place of the hairline that would stand there. */
.changelog__seen { display: flex; align-items: center; gap: var(--ui-space-3); color: var(--ui-accent); font-size: var(--ui-text-sm); }
.changelog__seen::before, .changelog__seen::after { content: ""; flex: 1; border-block-start: var(--ui-border-width) solid currentcolor; }
.changelog__older, .changelog__nothing { margin-block-start: var(--ui-space-6); }

/* Where there is room the versions stand beside the notes, also those that are folded; what is on the screen stands out. */
.changelog__versions { display: none; }
@container (min-width: 56rem) {
  .changelog__body { grid-template: auto 1fr / minmax(0, var(--ui-content-max)) minmax(0, 15rem); column-gap: var(--ui-space-10); }
  .changelog__versions {
    position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-page-p)); display: grid; grid-area: 1 / 2 / span 2; align-self: start; font-size: var(--ui-text-sm);
    /* Its first entry stands on the line of the search. */
    padding-block-start: calc((var(--ui-control-h) - 1lh) / 2 - var(--ui-space-1));
    max-height: calc(var(--ui-shell-h, 100dvh) - var(--ui-sticky-top) - 2 * var(--ui-page-p)); overflow-y: auto;
  }
  .changelog__versions a { display: grid; grid-template-columns: 2.5rem 1fr; padding-block: var(--ui-space-1); outline-offset: -2px; color: var(--ui-muted); font-variant-numeric: tabular-nums; text-decoration: none; transition: color var(--ui-duration-fast) var(--ui-ease); }
  .changelog__versions a[data-in-sight] { color: var(--ui-ink); }
}
@media (hover: hover) { .changelog__versions a:hover { color: var(--ui-ink); text-decoration: underline; } }
</style>
