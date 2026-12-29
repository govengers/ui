<script lang="ts">
/** Pictures that stood on this page before: the browser has them, and they are asked for at once, not when they come into sight. */
const seen = new Set<string>()
</script>

<script setup lang="ts">
// Avatar: who is meant, small. A person is round, a company or an agent square. Its initials always
// stand there and the picture comes in over them, so a slow or a broken one leaves no hole. The ground
// comes from the name (initials.ts), the mark of presence is told apart by its shape. The root is one
// image to assistive technology: name and status.
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import type { IconName } from '../Icon/icons'
import { initialsOf, toneOf } from './initials'

const props = withDefaults(defineProps<{
  /** Initials, ground and accessible name come from it. */
  name: string
  src?: string | undefined
  /** The accessible name, where it is another one than `name`. */
  alt?: string | undefined
  kind?: 'person' | 'company' | 'agent' | undefined
  /** The picture of a company is a photograph of it, not its logo: it fills the square. */
  photo?: boolean | undefined
  /** Stands there instead of the initials: the job of an agent, a mailbox. */
  icon?: IconName | undefined
  size?: 'xs' | 'sm' | 'md' | 'lg' | undefined
  status?: 'online' | 'offline' | 'busy' | 'none' | undefined
}>(), { kind: 'person', size: 'md', status: 'none' })

const { t } = useI18n()

const image = useTemplateRef<HTMLImageElement>('image')
const known = computed(() => props.src !== undefined && seen.has(props.src))
const picture = ref<'loading' | 'shown' | 'failed'>(known.value ? 'shown' : 'loading')
function shown(): void {
  picture.value = 'shown'
  if (props.src !== undefined) seen.add(props.src)
}
// One from the cache is there at once and does not fade in.
const look = (): void => { picture.value = image.value?.complete && image.value.naturalWidth > 0 ? 'shown' : 'loading' }
watch(() => props.src, look, { flush: 'post' })
onMounted(look)

const letters = computed(() => { const both = initialsOf(props.name); return props.size === 'xs' ? [...both].slice(0, 1).join('') : both })
const sign = computed<IconName | undefined>(() =>
  props.icon ?? (props.kind === 'agent' ? 'bot' : letters.value ? undefined : props.kind === 'company' ? 'building-complex' : 'user'))
const statusLabel = computed(() => ({ online: t('ui.online'), offline: t('ui.offline'), busy: t('ui.busy'), none: '' })[props.status])
const unknown = computed(() => ({ person: t('ui.unknownPerson'), company: t('ui.unknownCompany'), agent: t('ui.unknownAgent') })[props.kind])
const label = computed(() => [props.alt?.trim() || props.name.trim() || unknown.value, statusLabel.value].filter(Boolean).join(', '))
</script>

<template>
  <span class="ui-avatar" :data-size="size" :data-kind="kind" :data-photo="photo || undefined" :data-status="status === 'none' ? undefined : status" role="img" :aria-label="label">
    <span class="ui-avatar__disc" :data-tone="sign ? undefined : toneOf(name)" :data-picture="src ? picture : undefined">
      <span class="ui-avatar__initials"><Icon v-if="sign" :name="sign" /><template v-else>{{ letters }}</template></span>
      <img v-if="src && picture !== 'failed'" ref="image" :key="src" class="ui-avatar__image" :src="src" alt="" :loading="known ? 'eager' : 'lazy'" :decoding="known ? 'sync' : 'async'" @load="shown" @error="picture = 'failed'">
    </span>
    <Transition name="ui-swap"><span v-if="status !== 'none'" :key="status" class="ui-avatar__status" :data-status="status" /></Transition>
  </span>
</template>

<style scoped>
.ui-avatar {
  --_size: 2.5rem;
  --_mark: 0.625rem;
  /* How far the mark stands out of the box: it sits on the edge of a circle, on the corner of a square. */
  --_out: 0px;
  position: relative;
  display: inline-flex;
  flex: none;
  width: var(--_size);
  height: var(--_size);
  font-size: var(--ui-text-sm);
  vertical-align: middle;
}
/* No smaller mark: a ring and a dot with a bar would be the same few pixels. */
.ui-avatar[data-size="xs"] { --_size: 1.25rem; --_mark: 0.5rem; --_out: 1px; font-size: var(--ui-text-xs); }
.ui-avatar[data-size="sm"] { --_size: 1.75rem; --_mark: 0.5rem; font-size: var(--ui-text-xs); }
.ui-avatar[data-size="lg"] { --_size: 3.5rem; --_mark: 0.875rem; --_out: -1px; font-size: var(--ui-text-lg); }
.ui-avatar:not([data-kind="person"]) { --_out: 2px; }

.ui-avatar__disc {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: var(--ui-radius-pill);
  /* From the text around it, so that it stands on a dark bar too. */
  background: color-mix(in srgb, currentColor 8%, transparent);
}
/* Square in every size, also in a look whose corners are half as wide as the small ones. */
.ui-avatar:not([data-kind="person"]) .ui-avatar__disc { border-radius: min(var(--ui-radius-control), 26%); }

/* Six grounds from the colours of the charts, as much of them as the look wants (--ui-avatar-tint); the ink on
   them is measured in the test. None of them means anything: that is what the accent and the states are for. */
.ui-avatar__disc[data-tone] { background: color-mix(in srgb, var(--_tone) var(--ui-avatar-tint), var(--ui-avatar-ground)); color: var(--ui-ink); }
.ui-avatar__disc[data-tone="1"] { --_tone: var(--ui-chart-1); }
.ui-avatar__disc[data-tone="2"] { --_tone: var(--ui-chart-2); }
.ui-avatar__disc[data-tone="3"] { --_tone: var(--ui-chart-3); }
.ui-avatar__disc[data-tone="4"] { --_tone: var(--ui-chart-4); }
.ui-avatar__disc[data-tone="5"] { --_tone: var(--ui-chart-5); }
.ui-avatar__disc[data-tone="6"] { --_tone: var(--ui-chart-6); }

.ui-avatar__initials {
  --ui-icon-md: calc(var(--_size) * 0.56);
  display: grid;
  place-content: center;
  place-items: center;
  width: 100%;
  height: 100%;
  /* In the middle of what is seen of the disc: AvatarGroup lays the next one over its end. */
  padding-inline-end: var(--ui-avatar-covered, 0px);
  border-radius: inherit;
  font-weight: var(--ui-weight-medium);
  line-height: 1;
  user-select: none;
}

/* The picture comes in over the letters, and they go before it is half there: two at once are neither. */
.ui-avatar__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
  opacity: 0;
  transition: opacity var(--ui-duration) var(--ui-ease-out);
}
.ui-avatar[data-kind="company"]:not([data-photo]) .ui-avatar__image { object-fit: contain; background: var(--ui-paper); }
.ui-avatar__disc[data-picture="shown"] { background: none; transition: background 0s var(--ui-duration); }
.ui-avatar__disc[data-picture="shown"] .ui-avatar__image { opacity: 1; }
.ui-avatar__disc[data-picture="shown"] .ui-avatar__initials { opacity: 0; transition: opacity calc(var(--ui-duration) / 4) var(--ui-ease-out); }
/* A bright picture on a bright ground has an edge all the same, and so has a tone that is no other than
   the page, the chosen row or the bar it stands on. */
.ui-avatar__disc:is([data-tone], [data-picture="shown"])::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-ink) 12%, transparent);
}

/* The mark stands in a notch cut out of the disc, so it needs no ring in the colour of the ground and
   is right on a hovered row, a chosen one, a bar and a photo. */
.ui-avatar[data-status] .ui-avatar__disc {
  --_at: calc(var(--_mark) / 2 - var(--_out));
  --_cut: calc(var(--_mark) / 2 + 2px);
  mask-image: radial-gradient(circle at calc(100% - var(--_at)) calc(100% - var(--_at)), transparent var(--_cut), black calc(var(--_cut) + 0.03rem));
}
[dir="rtl"] .ui-avatar[data-status] .ui-avatar__disc { mask-image: radial-gradient(circle at var(--_at) calc(100% - var(--_at)), transparent var(--_cut), black calc(var(--_cut) + 0.03rem)); }

/* Shape carries the status, colour only adds to it (WCAG 2.2 SC 1.4.1): a dot, a ring, a dot with a bar. */
.ui-avatar__status {
  position: absolute;
  inset-inline-end: calc(var(--_out) * -1);
  bottom: calc(var(--_out) * -1);
  width: var(--_mark);
  height: var(--_mark);
  border-radius: var(--ui-radius-pill);
  background: var(--_color);
  /* The surrounding says so where its ground is dark by day (AppShell's navigation). */
  color-scheme: var(--ui-avatar-scheme, inherit);
}
.ui-avatar__status[data-status="online"] { --_color: var(--ui-success); }
.ui-avatar__status[data-status="busy"] {
  --_color: var(--ui-danger);
  mask: linear-gradient(black, black) center / 56% max(2px, 20%) no-repeat, linear-gradient(black, black);
  mask-composite: exclude;
}
.ui-avatar__status[data-status="offline"] { background: none; border: 2px solid var(--ui-muted); }

@media (forced-colors: active) {
  .ui-avatar__disc { border: var(--ui-border-width) solid CanvasText; }
  .ui-avatar__status { forced-color-adjust: none; --_color: CanvasText !important; border-color: CanvasText !important; }
}
</style>
