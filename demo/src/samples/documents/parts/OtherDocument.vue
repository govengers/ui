<script setup lang="ts">
// Another document beside the one on the screen: the offer behind an invoice, the first copy of a
// second scan. With `against` both stand side by side, each with its own marks.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { errorText } from '../../../../../ui/submit'
import type { Id } from '../model/types'
import { live, type ShownDocument } from '../world'
import OtherPages from './OtherPages.vue'

const props = defineProps<{ id: Id; title: string; marked?: readonly string[] | undefined; /** The one on the screen, to hold it against. */ against?: ShownDocument | undefined }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const read = useLive(live.document, () => ({ id: props.id }))
const document = computed(() => read.data.value?.document)
</script>

<template>
  <Sheet v-model="open" :title="against ? t('documents.parts.sideBySide') : document?.title ?? title" :size="against ? 'xl' : 'lg'" :class="{ both: against }">
    <Banner v-if="read.error.value" variant="danger">{{ errorText(read.error.value, t) }}</Banner>
    <div v-else class="pages" :data-two="against !== undefined || undefined">
      <OtherPages v-if="against" class="against" :document="against" :marked="marked" named />
      <OtherPages v-if="document" :document="document" :marked="marked" :named="against !== undefined" />
      <Skeleton v-else shape="rect" height="60vh" />
    </div>
  </Sheet>
</template>

<style scoped>
/* Two pages in a size that can be read need nearly the whole screen. */
@media (min-width: 64.0625rem) { .both.both { width: min(90rem, 94vw); } }
.pages { display: grid; block-size: 100%; gap: var(--ui-space-4); }
.pages[data-two] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
/* No room for two: the one that is not on the screen already. */
@media (max-width: 64rem) { .pages[data-two] { grid-template-columns: minmax(0, 1fr); } .against { display: none; } }
</style>
