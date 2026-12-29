<script setup lang="ts">
// Before something is typed: the documents that were open last, the searches that were saved, with how
// much each finds now, and the last ones the person made. On a phone these come first: words are what one
// has just typed, and nothing else is as long to type again.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ItemList, { type ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import Menu, { type MenuEntry } from '../../../../../ui/Menu/Menu.vue'
import { errorText } from '../../../../../ui/submit'
import type { SavedSearch } from '../model/types'
import { useCommand } from '../useCommand'
import { calls, live } from '../world'
import { searchPlace } from './address'
import { keyOf, last, type Asked } from './last'
import LastOpened from './LastOpened.vue'
import { useRoom } from '../parts/panes'
import SearchDialog from './SearchDialog.vue'

const props = defineProps<{ /** What a search asks besides its words, as a sentence. */ inWords: (search: Asked) => string }>()
const { t, locale } = useI18n()
const { run } = useCommand()
const read = useLive(live.savedSearches)

interface Row extends ListItem { search: SavedSearch }
const saved = computed((): Row[] => (read.data.value ?? []).map(({ count, ...search }) => ({ id: search.id, title: search.name, end: t('documents.search.documents', { n: new Intl.NumberFormat(locale.value).format(count) }, count), text: props.inWords(search), to: searchPlace(search), search } as Row)))
const recent = computed((): ListItem[] => last.value.map((asked) => ({ id: keyOf(asked), title: props.inWords(asked), to: searchPlace(asked) })))

const box = useTemplateRef<HTMLElement>('box')
const room = useRoom(box, { three: 48, two: 48 })

const changing = ref(false)
const chosen = ref<SavedSearch>()
const tell = (search: SavedSearch): void => void run({ text: t(search.notify ? 'documents.search.silent' : 'documents.search.telling', { name: search.name }), call: calls.updateSearch, params: { id: search.id }, body: { notify: !search.notify } })
const actions = (search: SavedSearch): MenuEntry[] => [
  { label: t('documents.search.rename'), icon: 'pencil', action: 'updateSearch', run: () => { chosen.value = search; changing.value = true } },
  { label: t('documents.search.remove'), icon: 'trash', danger: true, action: 'deleteSearch', run: () => void run({ text: t('documents.search.deleted', { name: search.name }), call: calls.deleteSearch, params: { id: search.id }, body: undefined }) },
]
</script>

<template>
  <div ref="box" class="start">
    <section v-if="recent.length > 0 && room === 'narrow'">
      <h2>{{ t('documents.search.last') }}</h2>
      <ItemList :label="t('documents.search.last')" :items="recent" :follow="false" />
    </section>
    <LastOpened class="opened" />
    <section>
      <h2>{{ t('documents.search.saved') }}</h2>
      <ItemList :label="t('documents.search.saved')" :items="saved" :follow="false" :loading="read.loading.value" :loading-rows="4" :error="read.error.value && errorText(read.error.value, t)" @retry="read.retry()">
        <template #text="{ item }"><span class="asks">{{ item.text }}</span></template>
        <template #action="{ item }"><Button variant="ghost" size="sm" data-action="updateSearch" :label="t('documents.search.tellOf', { name: item.title })" :aria-pressed="(item as Row).search.notify" @click="tell((item as Row).search)"><template #icon><Icon :name="(item as Row).search.notify ? 'bell' : 'bell-off'" /></template></Button><Menu :items="actions((item as Row).search)" :label="t('documents.search.actions', { name: item.title })" /></template>
        <template #empty><p class="none">{{ t('documents.search.savedNone') }}</p></template>
      </ItemList>
    </section>
    <section v-if="recent.length > 0 && room !== 'narrow'">
      <h2>{{ t('documents.search.last') }}</h2>
      <ItemList :label="t('documents.search.last')" :items="recent" :follow="false" />
    </section>
    <SearchDialog v-if="chosen" v-model="changing" :search="chosen" />
  </div>
</template>

<style scoped>
.start { --ui-list-ground: var(--ui-bg); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, max(22rem, 40%)), 1fr)); align-content: start; gap: var(--ui-space-8) calc(2 * var(--ui-space-8)); inline-size: 100%; max-inline-size: 92rem; }
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); }
section { min-inline-size: 0; }
.opened { grid-column: 1 / -1; }
/* The rows reach a little over the margin, their text stands on it. */
section > .ui-item-list { --ui-list-p: var(--ui-space-3); margin-inline: calc(-1 * var(--ui-space-3)); }
/* What it asks is what tells it from the others: it is not cut. */
.asks { white-space: normal; text-wrap: pretty; }
.none { margin: 0; color: var(--ui-ink-2); }
</style>
