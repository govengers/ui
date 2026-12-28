<script setup lang="ts">
// Who is in a channel, as a few faces and a number at its head; a press leads to all of them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AvatarGroup from '../../../../../ui/AvatarGroup/AvatarGroup.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { memberCount, personOf } from '../derive/places'
import { state } from '../state'
import type { Channel } from '../types'

const props = defineProps<{ channel: Channel }>()
const { t } = useI18n()
const count = computed(() => memberCount(props.channel))
/** The others; your own only where you are alone. */
const faces = computed(() => {
  const others = props.channel.members.filter((id) => id !== state.me)
  return (others.length > 0 ? others : props.channel.members).slice(0, 3).map((id) => ({ id, name: personOf(state, id).name }))
})
</script>

<template>
  <Button variant="ghost" class="people" :aria-label="t('chat.talk.channel', count)"><span class="faces"><AvatarGroup :people="faces" :label="t('chat.about.people')" size="xs" static aria-hidden="true" />{{ count }}</span></Button>
</template>

<style scoped>
.people { padding-inline: var(--ui-space-2); }
.faces { display: flex; align-items: center; gap: var(--ui-space-2); font-weight: var(--ui-weight-normal); font-variant-numeric: tabular-nums; }
</style>
