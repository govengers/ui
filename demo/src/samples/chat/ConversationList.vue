<script setup lang="ts">
// Your conversations beside every view: what is new stands in full weight, a number says how much of it
// is meant for you. One sign at the end of a line: a number, a draft, a huddle, or that it is muted. The
// channels stand in one's own order; the right button has what one does with one.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import ContextMenu from '../../../../ui/Menu/ContextMenu.vue'
import NavList from '../../../../ui/NavList/NavList.vue'
import type { NavGroup, NavItem, NavMark } from '../../../../ui/NavList/nav'
import { sections } from './data/channels'
import { listIcons } from './marks'
import NewMessage from './parts/NewMessage.vue'
import NewSection from './parts/NewSection.vue'
import PlaceSign from './parts/PlaceSign.vue'
import { useListOrder } from './parts/listOrder'
import { useRoomActs } from './parts/roomActs'
import { addressOf } from './places'
import { state } from './state'
import { lines, type Line } from './store'
import type { Id } from './types'
import { useWords } from './words'

const { t } = useI18n()
const words = useWords()

function signOf({ talking, draft, muted }: Line): NavMark | undefined {
  const sign = talking ? 'talking' : draft ? 'draft' : muted ? 'muted' : undefined
  return sign && { icon: listIcons[sign], label: t(`chat.list.${sign}`) }
}
const itemOf = (line: Line): NavItem => {
  const { conversation, count, unread } = line
  return { id: conversation.id, label: words.named(conversation.id), to: addressOf({ conversation: conversation.id }), count, countLabel: t('chat.list.forYou', { n: count }), unread, mark: count > 0 ? undefined : signOf(line) }
}
const groups = computed<NavGroup[]>(() => {
  const own = [...new Set(lines.value.flatMap(({ conversation }) => state.seats[conversation.id]?.section ?? []))]
  return [
    ...own.map((section) => ({ label: words.heading(section), items: lines.value.filter(({ conversation }) => state.seats[conversation.id]?.section === section).map(itemOf) })),
    { label: t('chat.nav.directs'), items: lines.value.filter(({ conversation }) => conversation.kind === 'direct').map(itemOf) },
  ].filter(({ items }) => items.length > 0)
})

/** A conversation with somebody who is not in the list yet. */
const writing = ref(false)

// ---- your order, and what one does with a channel ----
const acts = useRoomActs()
const { menuOf, moveUnder, heading, headed } = acts
const { attrsOf, Words } = useListOrder(acts)
/** What the menu is about. Where there is nothing to do the browser shows its own. */
const pointed = ref<Id>()
function point(event: Event): void {
  pointed.value = (event.target as Element).closest<HTMLElement>('[data-drag-item]')?.dataset['dragItem']
}
const unlessNone = (event: Event): void => { if (pointed.value === undefined) event.stopPropagation() }
</script>

<template>
  <div data-region="conversations">
    <ContextMenu :items="pointed ? menuOf(pointed) : []" :label="t('ui.actionsFor', { row: pointed ? words.where(pointed) : '' })">
      <NavList :entries="groups" :label="t('chat.nav.conversations')" size="sm" remember="chat.list" :row-attrs="(item) => attrsOf(item.id)" @contextmenu.capture="point" @pointerdown.capture="point" @contextmenu="unlessNone" @pointerdown="unlessNone">
        <template #lead="{ item }"><PlaceSign :place="{ conversation: item.id! }" presence /></template>
        <template #groupEnd="{ group }">
          <Button v-if="group.label === words.heading(sections.rest)" size="sm" variant="ghost" class="add" :label="t('chat.channels.create')" :to="{ name: 'channels', query: { new: '' } }"><template #icon><Icon name="plus" size="sm" /></template></Button>
          <Button v-else-if="group.label === t('chat.nav.directs')" size="sm" variant="ghost" class="add" :label="t('chat.people.write')" data-action="openDirect" @click="writing = true"><template #icon><Icon name="plus" size="sm" /></template></Button>
        </template>
      </NavList>
    </ContextMenu>
    <Words />
    <NewMessage v-model="writing" />
    <NewSection v-model="headed" :channel="heading" :move="moveUnder" />
  </div>
</template>

<style scoped>
.add { color: inherit; }
/* What is on its way steps back; a line shows where it goes. */
:deep(.ui-nav-entry[data-lifted]) { opacity: 0.5; }
:deep(.ui-nav-entry[data-place])::before {
  content: "";
  position: absolute;
  z-index: 1;
  inset-inline: 0;
  inset-block-start: -2px;
  height: 2px;
  border-radius: 1px;
  background: currentColor;
}
:deep(.ui-nav-entry[data-place="after"])::before { inset-block: auto -2px; }
</style>
