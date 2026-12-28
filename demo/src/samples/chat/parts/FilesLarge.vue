<script setup lang="ts">
// The photographs and drawings of a conversation, large over the page, one after the other, with who
// sent each and whether a drawing is still the valid one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Lightbox, { type LightboxItem } from '../../../../../ui/blocks/Lightbox/Lightbox.vue'
import PageViewer from '../../../../../ui/blocks/PageViewer/PageViewer.vue'
import { bytesOf, replacedBy, revisionOf } from '../derive/files'
import { drawings, landscape, pictureOf } from '../pictures'
import { state } from '../state'
import type { Id, Message } from '../types'
import { useWords } from '../words'

const props = defineProps<{ messages: readonly Message[]; /** What they are together: "Files in #drawings". */ label: string }>()
const shown = defineModel<Id | undefined>()
const { t } = useI18n()
const words = useWords()

const items = computed<LightboxItem[]>(() => [...new Set(props.messages.flatMap(({ files }) => files ?? []))].flatMap((id) => {
  const file = state.files[id]
  const src = pictureOf(id)
  if (file === undefined || (src === undefined && drawings[id] === undefined)) return []
  return [{ id, name: file.name, size: bytesOf(file), ...(src === undefined ? {} : { src, alt: file.shows ?? file.name, width: 1200, height: 900, href: src }) }]
}))
function factsOf(id: Id): Description[] {
  const file = state.files[id]!
  const newer = replacedBy(state, id)
  const drawn = drawings[id] !== undefined
  return [
    { key: 'from', label: t('chat.file.from'), value: words.who(file.from) },
    { key: 'at', label: t('chat.file.at'), value: words.at(file.at) },
    { key: 'size', label: t('chat.file.size'), value: words.size(file) },
    ...(drawn ? [{ key: 'version', label: t('chat.file.version'), value: newer === undefined ? t('chat.file.valid') : t('chat.file.replaced', { revision: revisionOf(newer) ?? '' }) }] : []),
  ]
}
</script>

<template>
  <Lightbox v-model="shown" :items="items" :label="label">
    <template #item="{ item }">
      <PageViewer v-if="drawings[item.id]" :title="item.name" :doc="item.id" :pages="Array.from({ length: state.files[item.id]?.pages ?? 1 }, () => landscape)" zoom="whole" main>
        <template #page="{ number }"><component :is="drawings[item.id]!.component" v-bind="{ ...drawings[item.id]!.props, page: number }" /></template>
      </PageViewer>
    </template>
    <template #aside="{ item }">
      <p v-if="state.files[item.id]?.shows" class="shows">{{ state.files[item.id]!.shows }}</p>
      <DescriptionList :items="factsOf(item.id)" :columns="1" />
    </template>
  </Lightbox>
</template>

<style scoped>
.shows { margin: 0 0 var(--ui-space-4); }
</style>
