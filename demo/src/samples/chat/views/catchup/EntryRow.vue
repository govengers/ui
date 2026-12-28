<script setup lang="ts">
// One row of the start view: who, what they want from you, where it stands. New is weight, not colour.
import { computed } from 'vue'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { Entry, Following } from '../../derive/catchup'
import { placeIcon } from '../../marks'
import { state } from '../../state'
import { useLines } from './lines'

const props = defineProps<{ entry?: Entry | undefined; following?: Following | undefined }>()
const { ofEntry, ofFollowing } = useLines()
const lines = computed(() => (props.entry !== undefined ? ofEntry(props.entry) : ofFollowing(props.following!)))
const row = computed(() => (props.entry ?? props.following)!)
const sign = computed(() => (props.following === undefined ? undefined : props.following.place.thread !== undefined ? 'message-square' : placeIcon(state.conversations[props.following.place.conversation]!)))
</script>

<template>
  <span class="entry" :data-new="row.unread > 0 || undefined" :data-quiet="sign !== undefined || undefined">
    <span class="sign" aria-hidden="true"><Icon v-if="sign" :name="sign" /><Avatar v-else :name="row.person.name" size="sm" /></span>
    <span class="name">{{ lines.name }}</span>
    <time class="time" :datetime="row.message.at">{{ lines.time }}</time>
    <span class="wants">{{ lines.wants }}</span>
    <span class="about">{{ lines.about }}</span>
  </span>
</template>

<style scoped>
.entry { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr) auto; column-gap: var(--ui-space-3); align-items: baseline; min-width: 0; text-align: start; line-height: var(--ui-leading-tight); }
.sign { display: grid; place-items: center; grid-row: 1 / span 3; align-self: start; width: 1.75rem; height: 1.75rem; color: var(--ui-muted); }
.name { overflow: hidden; color: var(--ui-ink-2); text-overflow: ellipsis; white-space: nowrap; }
.time { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; white-space: nowrap; }
.wants, .about { grid-column: 2 / -1; font-size: var(--ui-text-sm); }
.wants { display: -webkit-box; overflow: hidden; margin-block-start: var(--ui-space-1); color: var(--ui-ink); line-height: 1.4; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
.about { overflow: hidden; margin-block-start: var(--ui-space-1); color: var(--ui-muted); text-overflow: ellipsis; white-space: nowrap; }
.entry[data-new] .name { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.entry[data-quiet] .wants { color: var(--ui-ink-2); -webkit-line-clamp: 1; line-clamp: 1; }
</style>
