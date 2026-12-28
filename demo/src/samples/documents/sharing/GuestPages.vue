<script setup lang="ts">
// The pages behind a link. One document fills the screen under its name; of several one chooses, from a
// list beside them where there is room, else from a field. On paper all pages of the open one are printed.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Select from '../../../../../ui/Select/Select.vue'
import type { Id } from '../model/types'
import { sheetsOf } from '../papers'
import DocumentCell from '../parts/DocumentCell.vue'
import PagePane from '../parts/PagePane.vue'
import { useRoom } from '../parts/panes'
import { providePlace } from '../parts/place'
import Sheet from '../sheets/Sheet.vue'
import type { SharedContent } from '../world'

const props = defineProps<{ content: SharedContent; /** Who shares it until when. */ line: string }>()
const { t } = useI18n()
providePlace()
const box = useTemplateRef<HTMLElement>('box')
const room = useRoom(box)

const route = useRoute()
const router = useRouter()
/** Which one lies open stands in the address. */
const document = computed(() => props.content.documents.find(({ id }) => id === route.query['document']) ?? props.content.documents[0])
const choose = (id: Id): void => void router.replace({ query: { ...route.query, document: id } })
const several = computed(() => props.content.documents.length > 1)
const options = computed(() => props.content.documents.map(({ id, title }) => ({ value: id, label: title })))
const sheets = computed(() => (document.value?.paper ? sheetsOf(document.value.paper) : []))

function save(): void {
  const file = document.value?.file
  if (!file) return window.print()
  const link = window.document.createElement('a')
  link.href = file.url
  link.download = file.name
  link.click()
}
const actions = computed<PageAction[]>(() => (props.content.download ? [{ label: t('documents.sharing.guest.save'), icon: 'download', run: save }] : []))
</script>

<template>
  <Page width="fill" data-page="share">
    <PageHeader :title="content.title" :subtitle="line" :actions="actions" :sticky="false" />
    <p v-if="content.note" class="note">{{ content.note }}</p>
    <div ref="box" class="read">
      <template v-if="several">
        <nav v-if="room !== 'narrow'" :aria-label="t('documents.sharing.guest.documents')">
          <button v-for="each in content.documents" :key="each.id" type="button" :aria-current="each.id === document?.id || undefined" @click="choose(each.id)"><DocumentCell :page="{ paper: each.paper, file: each.file, state: 'filed' }" :title="each.title" /></button>
        </nav>
        <Select v-else :model-value="document?.id ?? null" name="document" :options="options" :aria-label="t('documents.sharing.guest.documents')" @update:model-value="choose(String($event))" />
      </template>
      <PagePane v-if="document" class="pages" :document="document" :slim="room === 'narrow'" />
    </div>
    <!-- Beside the application, so that a print has these pages and nothing else. -->
    <Teleport v-if="content.download" to="body"><div class="shared-print" aria-hidden="true"><Sheet v-for="(sheet, index) in sheets" :key="index" :sheet="sheet" /></div></Teleport>
  </Page>
</template>

<style scoped>
.note { margin: 0; max-inline-size: var(--ui-measure); }
.read { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--ui-space-3); min-block-size: 0; }
.read:not(:has(> :nth-child(2))) { grid-template-rows: minmax(0, 1fr); }
.read:has(nav) { grid-template: minmax(0, 1fr) / clamp(14rem, 26%, 18rem) minmax(0, 1fr); gap: var(--ui-space-6); }
nav { display: grid; align-content: start; gap: var(--ui-space-1); overflow: auto; }
nav button { min-block-size: var(--ui-touch-floor); padding: var(--ui-space-3); border: 0; border-radius: var(--ui-radius-control); background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
nav button[aria-current] { background: var(--ui-selected); }
@media (hover: hover) { nav button:not([aria-current]):hover { background: var(--ui-surface-2); } }
.pages { min-block-size: 0; border-radius: var(--ui-radius-control); overflow: hidden; }
.shared-print { display: none; }
@page sheet { size: A4; margin: 0; }
@media print {
  :global(body:has(> .shared-print) > :not(.shared-print)) { display: none; }
  .shared-print { display: block; page: sheet; }
  .shared-print > * { inline-size: 210mm; break-after: page; }
}
</style>
