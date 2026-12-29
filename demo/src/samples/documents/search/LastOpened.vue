<script setup lang="ts">
// The documents the person had open last, as pages: what one looks for is often what one has just had,
// and it is known by its look before its name is read.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLiveList } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { errorText } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import PageThumb from '../parts/PageThumb.vue'
import { live } from '../world'
import { opened } from './last'

const { t } = useI18n()
const { items, loading, error, retry } = useLiveList(live.documents, { filter: { where: { and: [{ field: 'id', op: 'in', value: opened.value.map(({ id }) => id) }, { field: 'trashedAt', op: 'isNull', value: true }] } } as never, limit: opened.value.length })
const documents = computed(() => opened.value.flatMap(({ id }) => items.value.find((document) => document.id === id) ?? []))
</script>

<template>
  <section v-if="loading || error || documents.length > 0" :aria-busy="loading || undefined">
    <h2>{{ t('documents.search.opened') }}</h2>
    <p v-if="error && documents.length === 0" class="failed" role="alert">{{ errorText(error, t) }} <Button size="sm" @click="retry()">{{ t('ui.retry') }}</Button></p>
    <ul v-else>
      <template v-if="loading"><li v-for="{ id, title, from } in opened" :key="id" class="item"><Skeleton shape="rect" height="auto" class="wait" /><span class="name">{{ title }}</span><span class="from">{{ from }}</span></li></template>
      <li v-for="document in documents" v-else :key="document.id">
        <RouterLink :to="documentAt(document.id)" class="item">
          <PageThumb :document="document" />
          <span class="name">{{ document.title }}</span>
          <span class="from">{{ document.from }}</span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
section { container-type: inline-size; min-inline-size: 0; }
h2 { margin: 0 0 var(--ui-space-3); font-size: var(--ui-text-md); }
ul { display: grid; grid-template-columns: repeat(6, minmax(0, 10rem)); justify-content: space-between; gap: var(--ui-space-6); margin: 0; padding: 0; list-style: none; }
/* A row that goes by, out to the edges of the page: the fourth one is cut, and says that there are more. */
@container (max-width: 43.99rem) {
  ul { --_edge: var(--ui-page-p); grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: max(6.5rem, 29cqi); justify-content: start; gap: var(--ui-space-3); overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; scroll-padding-inline: var(--_edge); margin-inline: calc(-1 * var(--_edge)); padding: 0.1875rem var(--_edge); scrollbar-width: none; }
  li { scroll-snap-align: start; }
}
.item { display: grid; align-content: start; color: var(--ui-ink); font-size: var(--ui-text-sm); text-decoration: none; }
.item > :first-child { margin-block-end: var(--ui-space-2); }
.wait { aspect-ratio: 210 / 297; }
.name { font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
.from { color: var(--ui-muted); }
.failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); margin: 0; color: var(--ui-ink-2); }
@media (hover: hover) { a:hover > .name { text-decoration: underline; } }
</style>
