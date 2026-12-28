<script setup lang="ts">
// The talk that runs, on every view: who speaks, how long, mute and leave. Its name leads back to it. One
// that has ended says so for a moment.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import CallBar from '../../../../../ui/blocks/CallBar/CallBar.vue'
import { personOf } from '../derive/places'
import { state } from '../state'
import { useTalking } from '../talking'
import { useWords } from '../words'

const { t } = useI18n()
const words = useWords()
const talking = useTalking()
const { talk, ended, speaker, muted } = talking

const shown = computed(() => talk.value ?? ended.value?.talk)
const how = computed(() => {
  if (talk.value === undefined || talk.value.state === 'unanswered') return 'ended'
  return talk.value.state === 'calling' ? 'starting' : talk.value.lostAt === undefined ? 'running' : 'lost'
})
const note = computed(() => (speaker.value === undefined ? undefined : speaker.value === state.me ? t('chat.huddle.youSpeak') : t('chat.huddle.speaking', { name: words.short(speaker.value) })))
/** The face of the one other person. */
const face = computed(() => {
  const at = state.conversations[shown.value?.id ?? '']
  return at?.kind === 'direct' && at.people.length === 1 ? personOf(state, at.people[0]!).name : undefined
})
</script>

<template>
  <CallBar
    v-if="shown" v-model:muted="muted" data-region class="bar" :title="talk?.state === 'unanswered' ? talking.titleOf(shown) : talking.nameOf(shown)" :label="t('chat.huddle.bar', { name: talking.nameOf(shown) })" :state="how" :started-at="shown.startedAt" :until="ended?.at ?? talk?.lostAt"
    :note="note" :speaking="speaker !== undefined" :actions="{ mute: 'muteHuddle', end: 'leaveHuddle' }" @open="talking.show(shown.id)" @end="talking.leave"
  >
    <template #lead><Avatar v-if="face" :name="face" size="xs" /><Icon v-else name="headphones" /></template>
  </CallBar>
</template>
