<script setup lang="ts">
// Who is in a channel: those one meets here with what they do and whether they are there, the first few at
// once. A name has the person behind it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import { personOf } from '../../derive/places'
import PersonName from '../../parts/PersonName.vue'
import { state } from '../../state'
import type { Channel, Person } from '../../types'

const props = defineProps<{ channel: Channel }>()
const { t } = useI18n()

const few = 5
const all = ref(false)
const order: Record<Person['presence'], number> = { online: 0, busy: 1, offline: 2 }
/** Who can be asked now stands first, you last. */
const people = computed(() => props.channel.members.map((id) => personOf(state, id)).sort((one, other) => Number(one.id === state.me) - Number(other.id === state.me) || order[one.presence] - order[other.presence]))
const shown = computed(() => (all.value ? people.value : people.value.slice(0, few)))
const hidden = computed(() => people.value.length - shown.value.length)
</script>

<template>
  <ul>
    <li v-for="person in shown" :key="person.id">
      <Avatar :name="person.name" :status="person.presence" size="sm" aria-hidden="true" />
      <span class="lines"><strong><PersonName :id="person.id" /></strong><span class="under">{{ person.status ?? person.role }}</span></span>
    </li>
  </ul>
  <p v-if="hidden === 0 && channel.others > 0">{{ t('chat.about.others', channel.others) }}</p>
  <Button v-if="hidden > 0 || all" size="sm" class="more" variant="ghost" :aria-expanded="all" @click="all = !all">{{ all ? t('chat.about.fewer') : t('chat.about.morePeople', { n: hidden + channel.others }) }}</Button>
</template>

<style scoped>
ul { display: grid; gap: var(--ui-space-2); margin: 0 0 var(--ui-space-1); padding: 0; list-style: none; }
li { display: flex; align-items: center; gap: var(--ui-space-3); min-width: 0; }
.lines { display: grid; min-width: 0; line-height: var(--ui-leading-tight); }
strong { font-weight: var(--ui-weight-medium); }
.under { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); font-size: var(--ui-text-sm); }
p { margin: 0 0 var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.more { margin-inline-start: calc(var(--ui-space-2) * -1); }
</style>
