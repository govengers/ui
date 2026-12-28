<script setup lang="ts">
// One row of the start view, a link to the conversation: who, what they want from you, where it stands.
// New is weight, not colour.
import { computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { Entry, Following } from '../../derive/catchup'
import { placeIcon } from '../../marks'
import { state } from '../../state'
import { useLines } from './lines'

const props = defineProps<{
  entry?: Entry | undefined
  following?: Following | undefined
  /** It is the one that is open. */
  current?: boolean
  /** Its time stands elsewhere in the row. */
  timeless?: boolean
}>()
const emit = defineEmits<{ press: [event: MouseEvent] }>()
const { ofEntry, ofFollowing } = useLines()
const route = useRoute()
const row = computed(() => (props.entry ?? props.following)!)
const lines = computed(() => (props.entry !== undefined ? ofEntry(props.entry) : ofFollowing(props.following!)))
const sign = computed(() => (props.following === undefined ? undefined : props.following.place.thread !== undefined ? 'message-square' : placeIcon(state.conversations[props.following.place.conversation]!)))
</script>

<template>
  <RouterLink :to="{ query: { ...route.query, open: row.id } }" class="entry" :data-row="row.id" :data-new="row.unread > 0 || undefined" :data-quiet="sign !== undefined || undefined" :aria-current="current || undefined" @click.capture.prevent.stop="emit('press', $event)">
    <span class="sign" aria-hidden="true"><Icon v-if="sign" :name="sign" /><Avatar v-else :name="row.person.name" size="sm" /></span>
    <span class="name">{{ lines.name }}</span>
    <time v-if="!timeless" class="time" :datetime="row.message.at">{{ lines.time }}</time>
    <span class="wants">{{ lines.wants }}</span>
    <span class="about">{{ lines.about }}</span>
  </RouterLink>
</template>

<style scoped>
.entry { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr) auto; column-gap: var(--ui-space-3); align-items: baseline; min-width: 0; padding: var(--ui-space-3); border-radius: var(--ui-radius-control); color: inherit; text-align: start; text-decoration: none; line-height: var(--ui-leading-tight); }
@media (hover: hover) { .entry:hover { background: var(--ui-surface-2); } }
.entry[aria-current] { background: var(--ui-selected); color: var(--ui-on-selected); }
.entry:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.sign { display: grid; place-items: center; grid-row: 1 / span 3; align-self: start; width: 1.75rem; height: 1.75rem; color: var(--ui-muted); }
.name { overflow: hidden; color: var(--ui-ink-2); text-overflow: ellipsis; white-space: nowrap; }
.time { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; white-space: nowrap; }
.wants, .about { grid-column: 2 / -1; font-size: var(--ui-text-sm); }
.wants { display: -webkit-box; overflow: hidden; margin-block-start: var(--ui-space-1); color: var(--ui-ink); line-height: 1.4; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; text-wrap: pretty; }
.about { overflow: hidden; margin-block-start: var(--ui-space-1); color: var(--ui-muted); text-overflow: ellipsis; white-space: nowrap; }
.entry[data-new] .name { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.entry[data-quiet] .wants { color: var(--ui-ink-2); -webkit-line-clamp: 1; line-clamp: 1; }
</style>
