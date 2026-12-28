<script setup lang="ts">
// Changelog recipe (D62): what changed in every version, newest first, for whom, and the way to try it.
// A search and a choice of audience go through all of it; every release and every change has an address
// (#v2-4-1, #v2-4-1-3) that a colleague or a support answer can point at.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Input from '../../ui/Input/Input.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Select from '../../ui/Select/Select.vue'
import { compareVersions, plainVersion, versionLine, type ReleaseLine } from '../../ui/changelog'
import { formatDate } from '../../ui/format'
import ReleaseNotes from './ReleaseNotes.vue'
import { audiencesOf, changesOf, found, noted } from './entries'
import { messages } from './messages'

const props = defineProps<{
  /** parseChangelogs(files).lines, in a project from src/changelog.ts. */
  releases: readonly ReleaseLine[]
  /** The running build, import.meta.env.VITE_APP_VERSION: its release is the current one, and later ones are not there yet. */
  version?: string | undefined
  /** The version the person saw last (`2.3` or `2.3.2`): what came after it is marked off as new. */
  seen?: string | undefined
}>()

/** So many lines stand open; the older ones come with a press, a search or an address. */
const open = 3
const { t, locale } = useI18n({ useScope: 'global', messages })
const route = useRoute()

const lines = computed(() => noted(props.releases, props.version))
const query = ref('')
const audience = ref<string | null>(null)
const audiences = computed(() => audiencesOf(lines.value).map((name) => ({ value: name, label: name })))
const searching = computed(() => query.value.trim() !== '' || audience.value !== null)
const hits = computed(() => found(lines.value, query.value, audience.value ?? undefined))
const everything = ref(false)
const shown = computed(() => (searching.value || everything.value ? hits.value : hits.value.slice(0, open)))
const older = computed(() => lines.value.length - open)
function clear(): void {
  query.value = ''
  audience.value = null
}

const current = computed(() => plainVersion(props.version))
const running = computed(() => {
  if (!current.value) return undefined
  const date = lines.value.flatMap(({ releases }) => releases).find(({ version }) => version === current.value)?.date
  return date ? t('help.changelog.running', { version: current.value, date: formatDate(`${date}T12:00:00`, locale.value) }) : t('help.changelog.runningOnly', { version: current.value })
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

// ---- The address names a release or a change: it is brought on the page and into sight ----
const target = computed(() => route.hash.slice(1))
async function arrive(id: string): Promise<void> {
  if (!lines.value.some((line) => id === line.id || id.startsWith(`${line.id}-`))) return
  if (!document.getElementById(id)) {
    clear()
    everything.value = true
    await nextTick()
  }
  document.getElementById(id)?.scrollIntoView({ block: 'start' })
}
watch(target, arrive, { flush: 'post' })
onMounted(() => arrive(target.value))
</script>

<template>
  <Page data-page="help.changelog" class="changelog">
    <PageHeader :title="t('help.changelog.title')" :subtitle="running" />
    <EmptyState v-if="lines.length === 0" kind="first-use" :title="t('help.changelog.empty')" :description="t('help.changelog.emptyText')" />
    <div v-else class="changelog__body">
      <div class="changelog__notes">
        <div class="changelog__find">
          <Input v-model="query" type="search" name="changes" class="changelog__search" :aria-label="t('help.changelog.search')" :placeholder="t('help.changelog.search')" />
          <Select v-if="audiences.length > 0" v-model="audience" name="audience" class="changelog__audience" :aria-label="t('help.changelog.audience')" :options="audiences" :none="t('help.changelog.everybody')" :placeholder="t('help.changelog.everybody')" />
          <p class="changelog__count" role="status">{{ searching && hits.length > 0 ? t('help.changelog.found', { n: changesOf(hits).length }, changesOf(hits).length) : '' }}</p>
        </div>
        <section v-for="line in shown" :id="line.id" :key="line.id" class="changelog__line" :aria-labelledby="`${line.id}-title`">
          <h2 :id="`${line.id}-title`" class="changelog__title">{{ line.title }} <span class="changelog__number">{{ line.line }}</span></h2>
          <p v-if="line.intro" class="changelog__intro">{{ line.intro }}</p>
          <template v-for="release in line.releases" :key="release.id">
            <ReleaseNotes :release="release" :current="release.version === current" :query="query" :target="target" />
            <p v-if="release.version === upTo" class="changelog__seen">{{ t('help.changelog.seen') }}</p>
          </template>
        </section>
        <EmptyState v-if="hits.length === 0" class="changelog__nothing" kind="filtered" :query="query.trim() || undefined" :filters="audience ? [audience] : undefined">
          <template #action><Button @click="clear">{{ t('ui.clearSearch') }}</Button></template>
        </EmptyState>
        <Button v-if="!searching && !everything && older > 0" class="changelog__older" @click="everything = true">{{ t('help.changelog.older', { n: older }, older) }}</Button>
      </div>
      <nav v-if="lines.length > 1" class="changelog__versions" :aria-label="t('help.changelog.versions')">
        <RouterLink v-for="{ id, line, title } in lines" :key="id" :to="{ hash: `#${id}` }"><span>{{ line }}</span>{{ title }}</RouterLink>
      </nav>
    </div>
  </Page>
</template>

<style scoped>
.changelog { container-type: inline-size; }
.changelog__notes { container-type: inline-size; min-width: 0; max-width: var(--ui-content-max); }
.changelog__find { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); }
.changelog__search { flex: 4 1 14rem; }
.changelog__audience { flex: 1 1 11rem; }
.changelog__count { flex-basis: 100%; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.changelog__count:empty { position: absolute; }

.changelog__line { padding-block-start: var(--ui-space-8); scroll-margin-top: var(--ui-sticky-top); }
.changelog__title { font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); text-wrap: balance; }
.changelog__number { color: var(--ui-muted); font-weight: var(--ui-weight-normal); font-variant-numeric: tabular-nums; }
.changelog__intro { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); line-height: var(--ui-leading); text-wrap: pretty; }
.changelog__line > :deep(.release:not(:last-child, :has(+ .changelog__seen))) { border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.changelog__line:not(:last-of-type, :has(> .changelog__seen:last-child)) { border-block-end: var(--ui-border-width) solid var(--ui-border); }
/* In place of the hairline that would stand there. */
.changelog__seen { display: flex; align-items: center; gap: var(--ui-space-3); color: var(--ui-accent); font-size: var(--ui-text-sm); }
.changelog__seen::before, .changelog__seen::after { content: ""; flex: 1; border-block-start: var(--ui-border-width) solid currentcolor; }
.changelog__older, .changelog__nothing { margin-block-start: var(--ui-space-6); }

/* On a wide page the versions stand beside the notes, all of them, also those that are folded. */
.changelog__versions { display: none; }
@container (min-width: 64rem) {
  .changelog__body { display: grid; grid-template-columns: minmax(0, var(--ui-content-max)) minmax(0, 15rem); align-items: start; gap: var(--ui-space-10); }
  .changelog__versions { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-page-p)); display: grid; font-size: var(--ui-text-sm); }
  .changelog__versions a { display: grid; grid-template-columns: 2.5rem 1fr; padding-block: var(--ui-space-1); color: var(--ui-ink-2); text-decoration: none; }
  .changelog__versions a > span { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
}
@media (hover: hover) { .changelog__versions a:hover { color: var(--ui-ink); text-decoration: underline; } }
</style>
