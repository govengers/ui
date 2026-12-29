<script setup lang="ts">
// The pages behind a link. One document fills the screen under its name; of several one chooses, from a
// list beside them where there is room, else from a field. Who may keep a copy prints or saves the open one
// from the tools above its pages, where every reader has it, and the name keeps its line on a phone.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Select from '../../../../../ui/Select/Select.vue'
import type { Id } from '../model/types'
import DocumentCell from '../parts/DocumentCell.vue'
import DocumentPages from '../parts/DocumentPages.vue'
import { roomIn, useWidth } from '../parts/panes'
import type { SharedContent } from '../world'

const props = defineProps<{ content: SharedContent; /** Who shares it until when. */ line: string }>()
const { t } = useI18n()
const box = useTemplateRef<HTMLElement>('box')
const width = useWidth(box)
const room = computed(() => roomIn(width.value))
/** Beside the tools of a phone there is room for its icon. */
const iconOnly = computed(() => width.value > 0 && width.value < 32)

const route = useRoute()
const router = useRouter()
/** Which one lies open stands in the address. */
const document = computed(() => props.content.documents.find(({ id }) => id === route.query['document']) ?? props.content.documents[0])
const choose = (id: Id): void => void router.replace({ query: { ...route.query, document: id } })
const several = computed(() => props.content.documents.length > 1)
const options = computed(() => props.content.documents.map(({ id, title }) => ({ value: id, label: title })))

const nth = computed(() => t('documents.sharing.guest.nth', { at: props.content.documents.findIndex(({ id }) => id === document.value?.id) + 1, of: props.content.documents.length }))

/** A page of paper on a phone is too small to be read: there it begins as text, and the page is one press away. */
const asText = ref(false)
const stop = watch(width, () => {
  asText.value = iconOnly.value
  stop()
})

/** What goes on paper is the page, also for whoever reads it as text. */
async function save(): Promise<void> {
  const file = document.value?.file
  if (!file) {
    asText.value = false
    await nextTick()
    return window.print()
  }
  const link = window.document.createElement('a')
  link.href = file.url
  link.download = file.name
  link.click()
}
</script>

<template>
  <Page width="fill" data-page="share">
    <PageHeader :title="content.title" :subtitle="line" :sticky="false" />
    <p v-if="content.note" class="note">{{ content.note }}</p>
    <div ref="box" class="read">
      <template v-if="several">
        <nav v-if="room !== 'narrow'" :aria-label="t('documents.sharing.guest.documents')">
          <button v-for="each in content.documents" :key="each.id" type="button" :aria-current="each.id === document?.id || undefined" @click="choose(each.id)"><DocumentCell :page="{ paper: each.paper, file: each.file, state: 'filed' }" :title="each.title" /></button>
        </nav>
        <div v-else class="which"><Select :model-value="document?.id ?? null" name="document" :options="options" :aria-label="t('documents.sharing.guest.documents')" @update:model-value="choose(String($event))" /><span>{{ nth }}</span></div>
      </template>
      <DocumentPages v-if="document" v-model:as-text="asText" class="pages" :keep="content.download" :title="document.title" :version="document" :main="content.download">
        <template v-if="content.download" #tools>
          <Button size="sm" variant="ghost" :label="iconOnly ? t('documents.sharing.guest.save') : undefined" @click="save"><template #icon><Icon name="download" /></template><template v-if="!iconOnly">{{ t('documents.sharing.guest.save') }}</template></Button>
        </template>
      </DocumentPages>
    </div>
  </Page>
</template>

<style scoped>
.note { margin: 0; max-inline-size: var(--ui-measure); }
.read { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--ui-space-3); min-block-size: 0; }
.read:not(:has(> :nth-child(2))) { grid-template-rows: minmax(0, 1fr); }
.read:has(nav) { grid-template: minmax(0, 1fr) / clamp(14rem, 26%, 18rem) minmax(0, 1fr); gap: var(--ui-space-6); }
.which { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink-2); }
nav { display: grid; align-content: start; gap: var(--ui-space-1); overflow: auto; }
nav button { min-block-size: var(--ui-touch-floor); padding: var(--ui-space-3); border: 0; border-radius: var(--ui-radius-control); background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
nav button[aria-current] { background: var(--ui-selected); }
@media (hover: hover) { nav button:not([aria-current]):hover { background: var(--ui-surface-2); } }
.pages { min-block-size: 0; border-radius: var(--ui-radius-control); overflow: hidden; }
</style>
