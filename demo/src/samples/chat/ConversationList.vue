<script setup lang="ts">
// Your conversations beside every view: what is new stands in full weight, a number says how much of it
// is meant for you. One sign at the end of a line: a number, a draft, a huddle, or that it is muted.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../ui/Avatar/Avatar.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import NavList from '../../../../ui/NavList/NavList.vue'
import type { NavGroup, NavItem, NavMark } from '../../../../ui/NavList/nav'
import { personOf } from './derive/places'
import { listIcons, placeIcon } from './marks'
import { addressOf } from './places'
import { state } from './state'
import { lines, type Line } from './store'
import type { Id, Person } from './types'
import { useWords } from './words'

const { t } = useI18n()
const words = useWords()

function signOf({ talking, draft, muted }: Line): NavMark | undefined {
  const sign = talking ? 'talking' : draft ? 'draft' : muted ? 'muted' : undefined
  return sign && { icon: listIcons[sign], label: t(`chat.list.${sign}`) }
}
const itemOf = (line: Line): NavItem => {
  const { conversation, count, unread } = line
  return { id: conversation.id, label: conversation.kind === 'channel' ? conversation.name : words.where(conversation.id), icon: placeIcon(conversation), to: addressOf({ conversation: conversation.id }), count, unread, mark: count > 0 ? undefined : signOf(line) }
}
const groups = computed<NavGroup[]>(() => {
  const sections = [...new Set(lines.value.flatMap(({ conversation }) => state.seats[conversation.id]?.section ?? []))]
  return [
    ...sections.map((label) => ({ label, items: lines.value.filter(({ conversation }) => state.seats[conversation.id]?.section === label).map(itemOf) })),
    { label: t('chat.nav.directs'), items: lines.value.filter(({ conversation }) => conversation.kind === 'direct').map(itemOf) },
  ].filter(({ items }) => items.length > 0)
})
/** The one person of a direct conversation: their face stands in place of the sign. */
function faceOf(id: Id | undefined): Person | undefined {
  const conversation = id === undefined ? undefined : state.conversations[id]
  return conversation?.kind === 'direct' && conversation.people.length === 1 ? personOf(state, conversation.people[0]!) : undefined
}
</script>

<template>
  <NavList :entries="groups" :label="t('chat.nav.conversations')" size="sm" remember="chat.list">
    <template #lead="{ item }">
      <Avatar v-if="faceOf(item.id)" :name="faceOf(item.id)!.name" :status="faceOf(item.id)!.presence" size="sm" />
      <Icon v-else :name="item.icon!" size="sm" />
    </template>
  </NavList>
</template>
