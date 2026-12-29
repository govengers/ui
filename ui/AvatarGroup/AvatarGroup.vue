<script lang="ts">
export type { AvatarPerson } from './people'
</script>

<script setup lang="ts">
// AvatarGroup: who belongs to one thing, in the width of a few discs. It is one control: hover and focus
// say all names, a press (and so a finger) opens the list of them. `static` is the same as one image,
// for inside a link, a Button or a row that is pressed as a whole.
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../Avatar/Avatar.vue'
import Popover from '../Popover/Popover.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { rememberFocus } from '../focus'
import { formatNumber } from '../format'
import AvatarStack from './AvatarStack.vue'
import { firstOf, type AvatarPerson, type AvatarSize } from './people'

const props = withDefaults(defineProps<{
  people: readonly AvatarPerson[]
  /** What they are here: "Crew", "Has read it". It names the group and heads the list. */
  label: string
  /** Discs at most, the one with the number among them. */
  max?: number | undefined
  size?: AvatarSize | undefined
  /** Nothing to press. */
  static?: boolean | undefined
}>(), { max: 4, size: 'sm' })

const { t, locale } = useI18n()
const shown = computed(() => firstOf(props.people, props.max))
/** Somebody whose name did not come is said and listed all the same, as at Avatar. */
const nameOf = ({ name, kind = 'person' }: AvatarPerson): string => name.trim() || { person: t('ui.unknownPerson'), company: t('ui.unknownCompany'), agent: t('ui.unknownAgent') }[kind]
const names = (people: readonly AvatarPerson[], type: 'conjunction' | 'unit'): string =>
  new Intl.ListFormat(locale.value, { type, style: type === 'unit' ? 'short' : 'long' }).format(people.map(nameOf))
/** The first `count` by name, and how many more. */
const say = (count: number): string => (props.people.length <= count ? names(props.people, 'conjunction') : t('ui.namesMore', { names: names(props.people.slice(0, count), 'unit'), n: formatNumber(props.people.length - count, locale.value) }))
/** Everybody at once, as far as one can read that in passing; the whole staff stands in the list. */
const all = computed(() => say(12))
/** The last one went while the focus was here, on the control or in its list: it goes on to the next one of the page. */
const control = useTemplateRef<HTMLElement>('control')
watch(() => props.people.length === 0, (none) => {
  const popover = control.value?.closest('.ui-avatar-group__popover')
  if (none && popover?.contains(document.activeElement)) void nextTick(rememberFocus(control.value))
})
const words = computed(() => ({ online: t('ui.online'), offline: t('ui.offline'), busy: t('ui.busy'), none: '' }))
</script>

<template>
  <span v-if="people.length === 0" class="ui-avatar-group__nobody"><slot name="empty">{{ t('ui.nobody') }}</slot></span>
  <Tooltip v-else-if="props.static" :text="all" kind="label">
    <span class="ui-avatar-group" role="img" :aria-label="`${label}: ${all}`"><AvatarStack :people="shown" :more="people.length - shown.length" :size /></span>
  </Tooltip>
  <Tooltip v-else :text="all" kind="label">
    <Popover class="ui-avatar-group__popover" :title="label">
      <template #trigger="{ toggle, expanded }">
        <button ref="control" type="button" class="ui-avatar-group" :data-size="size" :data-one="people.length === 1 || undefined" v-bind="expanded" :aria-label="`${label}: ${say(shown.length)}`" @click="toggle"><AvatarStack :people="shown" :more="people.length - shown.length" :size /></button>
      </template>
      <ul class="ui-avatar-group__list">
        <li v-for="(person, index) in people" :key="person.id ?? `${person.name}-${index}`">
          <Avatar :name="person.name" :src="person.src" :kind="person.kind" :icon="person.icon" :status="person.status" size="sm" aria-hidden="true" />
          <span class="ui-avatar-group__name">{{ nameOf(person) }}<small v-if="person.detail">{{ person.detail }}</small></span>
          <span v-if="person.status && words[person.status]" class="ui-visually-hidden">{{ words[person.status] }}</span>
        </li>
      </ul>
    </Popover>
  </Tooltip>
</template>

<style scoped>
.ui-avatar-group { display: inline-flex; flex: none; align-items: center; vertical-align: middle; }
button.ui-avatar-group {
  position: relative;
  isolation: isolate;
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-pill);
  background: none;
  color: inherit;
  font: inherit;
}
/* The ground stands out around the discs and takes the press there too; the room it needs is not the page's. */
button.ui-avatar-group::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: calc(var(--ui-space-1) * -1);
  border-radius: inherit;
  background: color-mix(in srgb, var(--ui-ink) 9%, transparent);
  opacity: 0;
  transition: opacity var(--ui-duration-fast) var(--ui-ease);
}
@media (hover: hover) { button.ui-avatar-group:hover::before { opacity: 1; } }
button.ui-avatar-group[aria-expanded="true"]::before { opacity: 1; }
button.ui-avatar-group:active:enabled { background: none; }
button.ui-avatar-group:active::before { background: color-mix(in srgb, var(--ui-ink) 16%, transparent); opacity: 1; transition: none; }
@media (pointer: coarse) {
  /* On the discs: a width of its own on the button would let a narrow row make it smaller than they are. */
  button.ui-avatar-group > .ui-avatar-stack { justify-content: center; min-width: var(--ui-touch-min); }
  button.ui-avatar-group { --_h: 1.75rem; min-height: var(--ui-touch-min); margin-block: min(0px, calc((var(--_h) - var(--ui-touch-min)) / 2)); }
  button.ui-avatar-group[data-one] { margin-inline: min(0px, calc((var(--_h) - var(--ui-touch-min)) / 2)); }
  /* The finger has 44px, the ground stays with the discs. */
  button.ui-avatar-group::before { --_near: max(var(--ui-space-1) * -1, (var(--ui-touch-min) - var(--_h)) / 2 - var(--ui-space-1)); inset-block: var(--_near); }
  button.ui-avatar-group[data-one]::before { inset-inline: var(--_near); }
  button.ui-avatar-group[data-size="xs"] { --_h: 1.25rem; }
  button.ui-avatar-group[data-size="md"] { --_h: 2.5rem; }
  button.ui-avatar-group[data-size="lg"] { --_h: 3.5rem; }
}

.ui-avatar-group__nobody { color: var(--ui-muted); }

/* A long list scrolls before it hides the page it belongs to. */
.ui-avatar-group__popover { --ui-popover-h: 22rem; }
.ui-avatar-group__list { display: grid; gap: var(--ui-space-3); min-width: min(14rem, 100vw - 5rem); margin: var(--ui-space-2) 0 0; padding: 0; list-style: none; }
.ui-avatar-group__list > li { display: flex; align-items: center; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.ui-avatar-group__name { display: grid; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ui-avatar-group__name > small { color: var(--ui-muted); font-size: var(--ui-text-xs); }
</style>
