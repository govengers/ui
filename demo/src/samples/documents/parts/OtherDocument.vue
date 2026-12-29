<script setup lang="ts">
// Another document beside the one on the screen: the offer behind an invoice, the first copy of a
// second scan. With `against` both stand side by side, each with its own marks, and move together. With `walk`
// one reads on from one to the next, and `actions` is what can be decided about it.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { Walk } from '../../../../../ui/blocks/DetailDrawer/walk'
import type { Scale } from '../../../../../ui/zoom'
import { formatNumber } from '../../../../../ui/format'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText } from '../../../../../ui/submit'
import type { Id } from '../model/types'
import { live, type ShownDocument } from '../world'
import OtherPages from './OtherPages.vue'
import { useRoom } from './panes'

const props = defineProps<{ id: Id; title: string; marked?: readonly string[] | undefined; /** The one on the screen, to hold it against. */ against?: ShownDocument | undefined; /** The steps through the list it stands in. */ walk?: Walk | undefined; /** Another version than the current one: what somebody decided about. */ version?: number | undefined }>()
defineSlots<{ /** What can be decided about it. */ actions?: () => unknown }>()
const open = defineModel<boolean>({ required: true })
const { t, locale } = useI18n()
const read = useLive(live.document, () => ({ id: props.id }))
const document = computed((): ShownDocument | undefined => {
  const { document: now, versions } = read.data.value ?? {}
  const older = props.version === undefined || props.version === now?.version ? undefined : versions?.find(({ number }) => number === props.version)
  return now && older ? { ...now, version: older.number, paper: older.paper, file: older.file ?? null, size: older.size, pages: older.pages } : now
})
/** Without room for two it is the one that is not on the screen already. */
const box = useTemplateRef<HTMLElement>('box')
const room = useRoom(box)
const first = computed(() => (room.value === 'narrow' ? undefined : props.against))
/** One size for both, at first as wide as there is room: whoever enlarges a line enlarges the one it is held against. */
const zoom = ref<Scale>('auto')
watch([open, () => first.value !== undefined], ([, two]) => { zoom.value = two ? 'width' : 'auto' }, { immediate: true })
/** The one somebody moves takes the other along, to the same place of the paper. Until then each shows its own mark. */
let led: Element | null = null
const lead = (event: Event): void => { led = (event.target as Element).closest('.other') }
function follow({ target }: Event): void {
  const from = target as HTMLElement
  if (led?.contains(from) !== true) return
  for (const pages of box.value?.querySelectorAll('.other [role="region"]') ?? []) if (!led.contains(pages)) Object.assign(pages, { scrollLeft: from.scrollLeft, scrollTop: from.scrollTop })
}
/** While the next one is on its way its name is there already. */
const name = computed(() => (first.value ? t('documents.parts.sideBySide') : document.value?.id === props.id ? document.value.title : props.title))

const steps = useTemplateRef<HTMLElement>('steps')
const place = computed(() => (props.walk?.at === undefined ? '' : t('ui.positionOf', { n: formatNumber(props.walk.at + 1, locale.value), total: formatNumber(props.walk.of ?? 0, locale.value) })))
useShortcuts(() => t('ui.details'), () => (open.value && props.walk ? [
  { keys: 'j', label: t('ui.recordAfter'), run: () => props.walk?.next?.(), when: props.walk.next !== undefined, repeat: true },
  { keys: 'k', label: t('ui.recordBefore'), run: () => props.walk?.previous?.(), when: props.walk.previous !== undefined, repeat: true },
] : []), { within: steps, listed: false })
</script>

<template>
  <Sheet v-model="open" :title="name" :size="against ? 'xl' : 'lg'" :class="{ both: against }">
    <template v-if="walk" #header>
      <div ref="steps" class="steps">
        <Button variant="ghost" :label="t('ui.recordBefore')" keys="k" :disabled="!walk.previous" @click="walk.previous?.()"><template #icon><Icon name="chevron-up" /></template></Button>
        <Button variant="ghost" :label="t('ui.recordAfter')" keys="j" :disabled="!walk.next" @click="walk.next?.()"><template #icon><Icon name="chevron-down" /></template></Button>
        <h2 tabindex="-1" autofocus>{{ name }}</h2>
        <p>{{ place }}</p>
        <p class="ui-visually-hidden" role="status">{{ `${name}, ${place}` }}</p>
      </div>
    </template>
    <Banner v-if="read.error.value" variant="danger">{{ errorText(read.error.value, t) }}</Banner>
    <div v-else ref="box" class="pages" :data-two="first !== undefined || undefined" @pointerdown.capture="lead" @wheel.capture.passive="lead" @keydown.capture="lead" @scroll.capture="follow">
      <OtherPages v-if="first" v-model:zoom="zoom" :document="first" :marked="marked" beside />
      <OtherPages v-if="document" :key="document.version" v-model:zoom="zoom" :document="document" :current="read.data.value!.document.version" :marked="marked" :beside="first !== undefined" />
      <Skeleton v-else shape="rect" height="60vh" />
    </div>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </Sheet>
</template>

<style scoped>
/* Two pages in a size that can be read need nearly the whole screen. */
@media (min-width: 64.0625rem) { .both.both { width: min(90rem, 94vw); } }
.pages { display: grid; block-size: 100%; gap: var(--ui-space-4); }
.pages[data-two] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.steps { display: flex; flex: 1; align-items: center; gap: var(--ui-space-1); min-inline-size: 0; }
.steps h2 { min-inline-size: 0; margin: 0; margin-inline: var(--ui-space-2) auto; border-radius: var(--ui-radius-sm); font-size: var(--ui-text-lg); line-height: var(--ui-leading-tight); text-wrap: balance; }
.steps p { flex: none; margin: 0; padding-inline: var(--ui-space-3) var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-variant-numeric: tabular-nums; white-space: nowrap; }
</style>
