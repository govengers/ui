<script setup lang="ts">
// The talk that runs, on every view: who speaks, how long, mute and leave. Its name leads back to it. One
// that has ended says so for a moment.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import CallBar from '../../../../../ui/blocks/CallBar/CallBar.vue'
import { personIn } from '../derive/places'
import { state } from '../state'
import { useTalking } from '../talking'
import { useWords } from '../words'

defineProps<{ /** In the pane of the talk: who speaks stands with the people there. */ here?: boolean }>()
const { t } = useI18n()
const words = useWords()
const talking = useTalking()
const { talk, ended, speaker, muted } = talking

/** A call that nobody took is said in its pane, or in a toast. */
const shown = computed(() => (talk.value?.state === 'unanswered' ? undefined : talk.value) ?? ended.value?.talk)
const how = computed(() => {
  if (talk.value === undefined) return 'ended'
  return talk.value.lostAt !== undefined ? 'lost' : talk.value.state === 'calling' ? 'starting' : 'running'
})
/** Somebody shows something: that matters more to who looks elsewhere than who speaks. */
const note = computed(() => (talk.value?.file !== undefined && talk.value.fileBy !== state.me ? t('chat.huddle.showing', { name: words.short(talk.value.fileBy!) }) : speaker.value === undefined ? undefined : speaker.value === state.me ? t('chat.huddle.youSpeak') : t('chat.huddle.speaking', { name: words.short(speaker.value) })))
/** The face of the one other person. */
const face = computed(() => (shown.value === undefined ? undefined : personIn(state, shown.value.id)?.name))
</script>

<template>
  <CallBar
    v-if="shown" v-model:muted="muted" data-region class="bar" :title="talking.nameOf(shown)" :label="t('chat.huddle.bar', { name: talking.nameOf(shown) })" :state="how" :started-at="shown.startedAt" :until="ended?.at ?? talk?.lostAt"
    :note="here ? undefined : note" :speaking="!here && speaker !== undefined" :actions="{ mute: 'muteHuddle', end: 'leaveHuddle' }" v-on="here ? {} : { open: () => talking.show(shown!.id) }" @end="talking.leave"
  >
    <template #lead><Avatar v-if="face" :name="face" size="xs" /><Icon v-else name="headphones" /></template>
  </CallBar>
</template>
