<script setup lang="ts">
// FileTile: one file as something to see and to press: its picture or its type, its name, its size, and
// what happens to it, on its way up, being checked, refused. A row in a list or a message, a tile in a
// grid. The whole of it opens the file; what else can be done with it lies on top.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Icon from '../Icon/Icon.vue'
import ProgressBar from '../ProgressBar/ProgressBar.vue'
import { formatBytes, formatPercent } from '../format'
import { drawable, extensionOf, kindIcon, kindOf, splitName } from './file'

const props = withDefaults(defineProps<{
  /** With its extension. A long one is cut in the middle, where nothing tells two files apart. */
  name: string
  /** Bytes. */
  size?: number | undefined
  /** The MIME type, for a name without an extension. */
  type?: string | undefined
  /** A small picture of it. Without one the type stands there. */
  src?: string | undefined
  /** The second line, in place of the size: who sent it and when. */
  detail?: string | undefined
  shape?: 'row' | 'tile' | undefined
  /** The proportions of the picture in a tile, `16 / 9`; `auto` leaves a picture its own. */
  ratio?: string | undefined
  /** Without a box of its own: in a list that has one. */
  bare?: boolean | undefined
  /** On its way: waiting for its turn, going up, looked at by the server; `done` for the moment after. */
  state?: 'waiting' | 'sending' | 'checking' | 'done' | undefined
  /** 0 to 1 while `sending`; undefined where nobody can tell. */
  progress?: number | undefined
  /** Why it is not there, in a sentence. */
  error?: string | undefined
  /** It is the one that is shown beside the list. */
  current?: boolean | undefined
  to?: RouteLocationRaw | undefined
  href?: string | undefined
  /** With `href`: saves it instead of opening it in a new tab. */
  download?: boolean | undefined
  /** `@open`: a press on it, for a Lightbox. Without it, `to` and `href` it is only shown. */
  onOpen?: ((event: MouseEvent) => void) | undefined
}>(), { shape: 'row', ratio: '4 / 3' })
defineSlots<{
  /** In place of `src`: a page drawn small. */
  picture?: () => unknown
  /** In place of `detail`. */
  detail?: () => unknown
  /** Small ghost Buttons and Menus, at the end of a row, over the picture of a tile. */
  actions?: () => unknown
}>()

const { t, locale } = useI18n()
const kind = computed(() => kindOf(props.name, props.type))
const parts = computed(() => splitName(props.name))
const extension = computed(() => extensionOf(props.name).toUpperCase())

/** A picture that does not load, or that no browser draws, gives way to the type. */
const broken = ref(false)
watch(() => props.src, () => { broken.value = false })
const picture = computed(() => (broken.value || (props.type && kind.value === 'image' && !drawable(props.type)) ? undefined : props.src))

const share = computed(() => (props.progress === undefined ? undefined : Math.min(1, Math.max(0, props.progress))))
/** Everything has left this computer, and the server has not answered yet: no "100%" that goes on. */
const arrived = computed(() => props.state === 'sending' && share.value !== undefined && share.value >= 1)
const running = computed(() => !props.error && (props.state === 'sending' || props.state === 'checking'))
const bytes = (count: number): string => formatBytes(count, locale.value)
const words = computed(() => {
  if (props.state === 'waiting') return t('ui.fileWaiting')
  if (props.state === 'checking') return t('ui.fileChecking')
  if (props.state !== 'sending') return props.detail ?? (props.size === undefined ? (extension.value || undefined) : bytes(props.size))
  if (arrived.value) return t('ui.fileArriving')
  return share.value === undefined || props.size === undefined ? t('ui.uploading') : t('ui.fileSent', { sent: bytes(share.value * props.size), size: bytes(props.size) })
})

const tag = computed(() => (props.to ? RouterLink : props.href ? 'a' : props.onOpen ? 'button' : 'span'))
const press = computed(() => (props.to ? { to: props.to } : props.href ? { href: props.href, ...(props.download ? { download: props.name } : { target: '_blank', rel: 'noopener' }) } : props.onOpen ? { type: 'button' } : {}))
</script>

<template>
  <div class="ui-file" :data-shape="shape" :data-kind="kind" :data-bare="bare || undefined" :data-state="error ? 'failed' : state" :aria-current="current || undefined">
    <span class="ui-file__picture" :data-shows="$slots.picture || picture ? 'picture' : 'type'" :style="shape === 'tile' && ratio !== 'auto' ? { aspectRatio: ratio } : undefined">
      <slot v-if="$slots.picture" name="picture" />
      <img v-else-if="picture" :src="picture" alt="" loading="lazy" decoding="async" draggable="false" @error="broken = true">
      <span v-else-if="shape === 'tile' && extension" class="ui-file__sheet" aria-hidden="true">{{ extension }}</span>
      <Icon v-else :name="kindIcon[kind]" />
    </span>
    <span class="ui-file__words">
      <component :is="tag" class="ui-file__name" dir="auto" v-bind="press" :title="parts[1] ? name : undefined" @click="(event: MouseEvent) => onOpen?.(event)">
        <template v-if="parts[1]"><span class="ui-visually-hidden">{{ name }}</span><span class="ui-file__start" aria-hidden="true">{{ parts[0] }}</span><span class="ui-file__end" aria-hidden="true">{{ parts[1] }}</span></template>
        <template v-else>{{ name }}</template>
      </component>
      <span v-if="error" class="ui-file__detail" data-kind="error"><Icon name="circle-exclamation-point" size="sm" /><span>{{ error }}</span></span>
      <span v-else-if="$slots.detail || words" class="ui-file__detail">
        <slot v-if="!state" name="detail">{{ words }}</slot>
        <template v-else-if="state !== 'done'">{{ words }}</template>
        <template v-else><Icon name="check" size="sm" class="ui-file__tick" /><span>{{ t('ui.fileThere') }}</span></template>
        <span v-if="state === 'sending' && share !== undefined && !arrived" class="ui-file__percent">{{ formatPercent(Math.floor(share * 100) / 100, locale) }}</span>
      </span>
      <Transition name="ui-swap"><span v-if="running" class="ui-file__lane"><ProgressBar class="ui-file__bar" :label="name" :value="state === 'checking' || arrived ? undefined : share" /></span></Transition>
    </span>
    <span v-if="$slots.actions" class="ui-file__actions"><slot name="actions" /></span>
  </div>
</template>

<style scoped>
.ui-file { position: relative; color: var(--ui-ink); font-size: var(--ui-text-sm); line-height: var(--ui-leading-tight); }
.ui-file__picture { display: grid; place-items: center; overflow: clip; color: var(--ui-muted); }
.ui-file__picture > :deep(img) { width: 100%; height: 100%; object-fit: cover; }
.ui-file__words { --_gap: calc(var(--ui-space-1) * 0.75); display: flex; flex-direction: column; justify-content: center; gap: var(--_gap); min-width: 0; }
/* Takes no room, so nothing moves when the bar comes. Not the words themselves are its frame: the press goes past them, over the whole box. */
.ui-file__lane { position: relative; display: block; height: 0; margin-block-start: calc(-1 * var(--_gap)); }

/* The name carries the press for the whole box; the actions lie over it. It reads in its own direction: in a page from right to left its two parts changed places. */
.ui-file__name {
  display: flex;
  align-self: start;
  max-width: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-weight: var(--ui-weight-medium);
  text-align: start;
  text-decoration: none;
  white-space: pre;
}
.ui-file__name:not(:has(> .ui-file__start)) { display: block; overflow: clip; overflow-clip-margin: 0.2em; text-overflow: ellipsis; }
.ui-file__start { overflow: hidden; min-width: 0; text-overflow: ellipsis; }
.ui-file__end { flex: none; }
:is(a, button).ui-file__name::after { content: ''; position: absolute; inset: 0; border-radius: var(--_round); }
:is(a, button).ui-file__name:focus-visible { outline: none; }
:is(a, button).ui-file__name:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: var(--_ring, 2px); }

.ui-file__detail { display: flex; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); min-width: 0; color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums lining-nums; }
.ui-file__detail[data-kind="error"] { align-items: start; color: var(--ui-danger); line-height: 1.4; overflow-wrap: anywhere; }
.ui-file__tick { color: var(--ui-success-ink); }
.ui-file__percent { margin-inline-start: auto; color: var(--ui-ink); }
.ui-file__actions { position: relative; display: flex; align-items: center; gap: var(--ui-space-1); }

/* ---- a row: as high with a bar as without, so nothing moves when it is there ---- */
.ui-file[data-shape="row"] {
  --_round: var(--ui-radius-control);
  display: grid;
  grid-template-columns: 2.5rem minmax(0, 1fr) auto;
  align-items: center;
  column-gap: var(--ui-space-3);
  min-height: 3.5rem;
  padding: var(--ui-space-2);
  border: var(--ui-border-width) solid var(--ui-border);
  border-radius: var(--ui-radius-control);
  background: var(--ui-surface);
}
.ui-file[data-shape="row"] > .ui-file__picture { width: 2.5rem; height: 2.5rem; }
.ui-file[data-shape="row"] > .ui-file__picture[data-shows="picture"] { border-radius: max(0px, calc(var(--ui-radius-control) - var(--ui-space-1))); }
.ui-file[data-shape="row"] .ui-file__bar { position: absolute; inset-inline: 0; inset-block-end: calc(-1.25 * var(--ui-space-1)); }
.ui-file[data-shape="row"][data-bare] { --_ring: -2px; padding-inline: 0; border: 0; border-radius: 0; background: none; }

/* ---- a tile: the picture, and its words under it without a box around both ---- */
.ui-file[data-shape="tile"] { --_round: var(--ui-radius-control); display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--ui-space-2); }
.ui-file[data-shape="tile"] > .ui-file__picture { position: relative; min-height: 0; border-radius: var(--ui-radius-control); background: var(--ui-sunk); }
.ui-file[data-shape="tile"] > .ui-file__picture[style] > :deep(img) { position: absolute; inset: 0; }
/* The edge lies over the picture: a white one would have none. */
.ui-file[data-shape="tile"] > .ui-file__picture::after { content: ''; position: absolute; inset: 0; border: var(--ui-border-width) solid color-mix(in srgb, var(--ui-ink) 14%, transparent); border-radius: inherit; }
.ui-file[data-shape="tile"] .ui-file__lane { order: -1; margin-block: 0 calc(-1 * var(--_gap)); }
.ui-file[data-shape="tile"] .ui-file__bar { position: absolute; inset-inline: var(--ui-space-2); inset-block-end: calc(2 * var(--ui-space-2)); box-shadow: 0 0 0 0.1875rem var(--ui-surface); background: linear-gradient(var(--ui-track), var(--ui-track)), var(--ui-surface); }
.ui-file[data-shape="tile"] > .ui-file__actions { position: absolute; inset-block-start: var(--ui-space-1); inset-inline-end: var(--ui-space-1); }
/* The type of a file that has no picture, on a small sheet of paper. */
.ui-file__sheet {
  display: grid;
  place-items: center;
  width: 3.5rem;
  aspect-ratio: 210 / 297;
  background: var(--ui-paper);
  box-shadow: 0 0 0 1px var(--ui-paper-line);
  color: var(--ui-on-paper);
  font-size: var(--ui-text-xs);
  font-weight: var(--ui-weight-semibold);
}

.ui-file[data-state="waiting"] > .ui-file__picture, .ui-file[data-state="failed"] > .ui-file__picture { opacity: 0.6; }
.ui-file[aria-current][data-shape="row"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ui-file[aria-current][data-shape="tile"] > .ui-file__picture { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
@media (hover: hover) {
  .ui-file:has(> .ui-file__words > :is(a, button).ui-file__name):hover .ui-file__name { text-decoration: underline; }
}
@media (pointer: coarse) { .ui-file[data-shape="row"] { min-height: 3.75rem; } }
@media (forced-colors: active) { .ui-file[aria-current] { outline: 2px solid Highlight; } }
</style>
