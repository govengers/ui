<script setup lang="ts">
// AgentRunning: the one line for something that runs: a mark that turns, what is being done and, from
// the third second on, for how long.
import { computed } from 'vue'
import Icon from '../../Icon/Icon.vue'
import { formatSpan } from '../../format'
import { useNow } from '../../now'

const props = defineProps<{
  text: string
  /** It stands still until the person did something: a hand in place of the mark that turns. */
  waits?: boolean | undefined
  /** Since when, as ISO: by the server's clock, so a reload keeps it. */
  since?: string | undefined
}>()

const now = useNow('second', () => props.since !== undefined)
/** Before that nobody wonders. */
const shown = 3
const seconds = computed(() => (props.since === undefined ? 0 : Math.floor((now.value.getTime() - Date.parse(props.since)) / 1000)))
</script>

<template>
  <span class="ui-agent-running">
    <Icon :name="waits ? 'hand' : 'loader-circle'" size="sm" :busy="!waits" />
    <span class="ui-swap"><Transition name="ui-swap"><span :key="text" class="ui-agent-running__text">{{ text }}</span></Transition></span>
    <!-- Not said: it changes every second. -->
    <span v-if="seconds >= shown" class="ui-agent-running__time" aria-hidden="true">{{ formatSpan(seconds) }}</span>
  </span>
</template>

<style scoped>
.ui-agent-running { display: flex; align-items: baseline; gap: var(--ui-space-2); min-width: 0; }
.ui-agent-running > .ui-icon { align-self: flex-start; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.ui-agent-running > .ui-swap { min-width: 0; place-items: start; }
.ui-agent-running__text { min-width: 0; overflow-wrap: break-word; }
.ui-agent-running__time { flex: none; color: var(--ui-muted); }
</style>
