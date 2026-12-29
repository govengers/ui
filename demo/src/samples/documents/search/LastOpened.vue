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
const { items, loading, error, retry } = useLiveList(live.documents, { filter: { where: { and: [{ field: 'id', op: 'in', value: opened.value }, { field: 'trashedAt', op: 'isNull', value: true }] } } as never, limit: opened.value.length })
const documents = computed(() => opened.value.flatMap((id) => items.value.find((document) => document.id === id) ?? []))
</script>

<template>
  <section v-if="loading || error || documents.length > 0" :aria-busy="loading || undefined">
    <h2>{{ t('documents.search.opened') }}</h2>
    <p v-if="error && documents.length === 0" class="failed" role="alert">{{ errorText(error, t) }} <Button size="sm" @click="retry()">{{ t('ui.retry') }}</Button></p>
    <ul v-else>
      <template v-if="loading"><li v-for="n in opened.length" :key="n"><Skeleton shape="rect" height="auto" class="wait" /></li></template>
      <li v-for="document in documents" v-else :key="document.id">
        <RouterLink :to="documentAt(document.id)">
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
/* Six in a row, and the last three where a row holds no more. */
ul { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
@container (max-width: 43.99rem) { li:nth-child(n + 4) { display: none; } }
@container (min-width: 44rem) { ul { grid-template-columns: repeat(6, minmax(0, 11rem)); justify-content: space-between; gap: var(--ui-space-6); } }
a { display: grid; color: var(--ui-ink); font-size: var(--ui-text-sm); text-decoration: none; }
a > :first-child { margin-block-end: var(--ui-space-2); }
.wait { aspect-ratio: 210 / 297; }
.name { font-weight: var(--ui-weight-medium); overflow-wrap: anywhere; }
.from { color: var(--ui-muted); }
.failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); margin: 0; color: var(--ui-ink-2); }
@media (hover: hover) { a:hover > .name { text-decoration: underline; } }
</style>
