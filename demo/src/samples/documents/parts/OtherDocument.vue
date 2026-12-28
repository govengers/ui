<script setup lang="ts">
// Another document beside the one on the screen: the offer behind an invoice, the first copy of a
// second scan. With `against` both stand side by side, each with its own marks.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { errorText } from '../../../../../ui/submit'
import type { Id } from '../model/types'
import { live, type ShownDocument } from '../world'
import OtherPages from './OtherPages.vue'
import { useRoom } from './panes'

const props = defineProps<{ id: Id; title: string; marked?: readonly string[] | undefined; /** The one on the screen, to hold it against. */ against?: ShownDocument | undefined }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const read = useLive(live.document, () => ({ id: props.id }))
const document = computed(() => read.data.value?.document)
/** Without room for two it is the one that is not on the screen already. */
const room = useRoom(useTemplateRef<HTMLElement>('box'))
const first = computed(() => (room.value === 'narrow' ? undefined : props.against))
</script>

<template>
  <Sheet v-model="open" :title="first ? t('documents.parts.sideBySide') : document?.title ?? title" :size="against ? 'xl' : 'lg'" :class="{ both: against }">
    <Banner v-if="read.error.value" variant="danger">{{ errorText(read.error.value, t) }}</Banner>
    <div v-else ref="box" class="pages" :data-two="first !== undefined || undefined">
      <OtherPages v-if="first" :document="first" :marked="marked" beside />
      <OtherPages v-if="document" :document="document" :marked="marked" :beside="first !== undefined" />
      <Skeleton v-else shape="rect" height="60vh" />
    </div>
  </Sheet>
</template>

<style scoped>
/* Two pages in a size that can be read need nearly the whole screen. */
@media (min-width: 64.0625rem) { .both.both { width: min(90rem, 94vw); } }
.pages { display: grid; block-size: 100%; gap: var(--ui-space-4); }
.pages[data-two] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
</style>
