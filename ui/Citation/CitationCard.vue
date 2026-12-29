<script setup lang="ts">
// CitationCard: one source: the passage as it stands there, then what it is and where. The passage
// leads, because it answers the question somebody had when they pressed the number.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import { useKeptFocus } from '../focus'
import type { CitationSource } from './citations'

const props = defineProps<{ source: CitationSource; canOpen: boolean }>()
const emit = defineEmits<{ open: [] }>()
const { t } = useI18n()

/** Open goes when the source does: the focus stays at the card that says so. */
const card = ref<HTMLElement | null>(null)
useKeptFocus(card, () => card.value?.closest<HTMLElement>('[popover]'))

/** A long passage scrolls, and is a stop of the Tab key then: without one the keys never come to its end. */
const quote = ref<HTMLElement | null>(null)
const long = ref(false)
const measure = (): void => { long.value = quote.value !== null && quote.value.scrollHeight > quote.value.clientHeight + 1 }
const observer = new ResizeObserver(measure)
onMounted(() => { if (quote.value) observer.observe(quote.value) })
watch(quote, (now) => {
  observer.disconnect()
  if (now) observer.observe(now)
})
watch(() => props.source.quote, () => nextTick(measure))
onBeforeUnmount(() => observer.disconnect())
</script>

<template>
  <!-- Off: a number in brackets in the passage belongs to the passage. Unspoken: read by whoever opens it, not with every message. -->
  <div ref="card" class="ui-citation-card" data-citations="off" data-unspoken>
    <blockquote v-if="source.quote" ref="quote" class="ui-citation-card__quote" :tabindex="long ? 0 : undefined">{{ source.quote }}</blockquote>
    <div class="ui-citation-card__foot">
      <Icon :name="source.icon ?? 'file-text'" size="sm" />
      <p class="ui-citation-card__what">
        <span class="ui-citation-card__title">{{ source.title }}</span>
        <span v-if="source.place" class="ui-citation-card__place">{{ source.place }}</span>
        <span v-if="source.gone" class="ui-citation-card__place">{{ t('ui.sourceMissing') }}</span>
      </p>
      <Button v-if="!source.gone && (source.href || canOpen)" size="sm" :href="source.href" @click="emit('open')">{{ t('ui.sourceOpen') }}</Button>
    </div>
  </div>
</template>

<style scoped>
.ui-citation-card { width: min(22rem, calc(100vw - 2 * var(--ui-space-4))); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); line-height: var(--ui-leading); text-align: start; }
.ui-citation-card__quote { max-height: 12rem; margin: 0; padding: var(--ui-space-3) var(--ui-space-4); overflow-y: auto; overscroll-behavior: contain; color: var(--ui-ink); white-space: pre-line; overflow-wrap: anywhere; }
.ui-citation-card__quote:focus-visible { outline-offset: -2px; }
.ui-citation-card__quote::before { content: open-quote; }
.ui-citation-card__quote::after { content: close-quote; }
.ui-citation-card__foot { display: flex; align-items: center; gap: var(--ui-space-2); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); }
.ui-citation-card__quote + .ui-citation-card__foot { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.ui-citation-card__foot > .ui-icon { color: var(--ui-muted); }
.ui-citation-card__what { flex: 1; min-width: 0; display: flex; flex-direction: column; min-height: var(--ui-control-h-sm); justify-content: center; line-height: var(--ui-leading-tight); overflow-wrap: anywhere; }
.ui-citation-card__title { font-weight: var(--ui-weight-medium); }
.ui-citation-card__place { color: var(--ui-muted); font-size: var(--ui-text-xs); }
</style>
