<script setup lang="ts">
// Begins a talk in the conversation on the screen, or opens the one that runs here.
import { computed, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { ariaKeys } from '../../../../../ui/shortcuts'
import { mayWrite } from '../derive/places'
import { state } from '../state'
import { callable, useTalking } from '../talking'
import type { Id } from '../types'

const props = defineProps<{ conversation: Id; /** Its sign alone. */ short?: boolean; /** The talk stands beside it already. */ open?: boolean }>()
const { t } = useI18n()
const talking = useTalking()
/** Where you may write you may talk. */
const may = computed(() => mayWrite(state, props.conversation))
// The next view is there before this one has gone.
watchEffect((clean) => {
  if (!may.value) return
  const offer = { id: props.conversation }
  callable.value = offer
  clean(() => { if (callable.value === offer) callable.value = undefined })
})
const runsHere = computed(() => talking.talk.value?.id === props.conversation && talking.talk.value.state !== 'unanswered')
</script>

<template>
  <Button v-if="may && !open" :variant="short ? 'ghost' : 'secondary'" :label="short ? t(runsHere ? 'chat.huddle.go' : 'chat.huddle.start') : undefined" data-action="startHuddle" :aria-keyshortcuts="runsHere ? undefined : ariaKeys('ctrl+shift+h')" @click="talking.start(conversation)"><template #icon><Icon name="headphones" /></template><template v-if="!short" #default>{{ t('chat.huddle.start') }}</template></Button>
</template>
