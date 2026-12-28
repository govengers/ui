<script setup lang="ts">
// The sign of a result of Ctrl K: the same one the thing has everywhere else.
import { computed } from 'vue'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { personOf } from '../derive/places'
import type { Found } from '../find'
import { fileIcons } from '../marks'
import { state } from '../state'
import PlaceSign from './PlaceSign.vue'

const props = defineProps<{ pick: { group: string; id: string } }>()
const group = computed(() => props.pick.group as Found)
/** Whose face it is: the person, or who wrote the message. */
const person = computed(() => (group.value === 'people' ? props.pick.id : group.value === 'messages' ? state.messages[props.pick.id]?.from : undefined))
</script>

<template>
  <PlaceSign v-if="group === 'conversations' && state.conversations[pick.id]" :place="{ conversation: pick.id }" size="md" />
  <Avatar v-else-if="person" :name="personOf(state, person).name" size="sm" aria-hidden="true" />
  <Icon v-else :name="group === 'files' && state.files[pick.id] ? fileIcons[state.files[pick.id]!.kind] : 'search'" />
</template>
