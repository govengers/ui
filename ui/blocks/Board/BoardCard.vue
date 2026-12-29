<script setup lang="ts" generic="Item extends Keyed">
// BoardCard: one card of a Board. The whole card can be dragged and, with a link, pressed; its menu
// stands over the corner while the pointer or the focus is on it, and on touch screens always.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import { numbersApart, type CardFact, type Keyed } from './board'
import type { BoardContext } from './context'

const props = defineProps<{
  item: Item
  board: BoardContext<Item>
}>()
const slots = defineSlots<{ default?: (props: { item: Item }) => unknown }>()

const { t } = useI18n()
const name = computed(() => props.board.nameOf(props.item))
const called = computed(() => props.board.calledOf(props.item))
const link = computed(() => props.board.linkOf(props.item))
const stop = computed(() => props.board.stops.value.has(props.item.id))
const facts = computed(() => (slots.default ? undefined : props.board.factsOf(props.item)))
const said = (fact: CardFact | string | undefined): CardFact[] => (fact === undefined || fact === '' ? [] : [typeof fact === 'string' ? { text: fact } : fact])
const note = computed(() => said(facts.value?.note)[0])
const noted = computed(() => numbersApart(note.value?.text ?? ''))
const short = computed(() => (facts.value?.facts ?? []).flatMap(said))
/** What somebody must see comes before the number, larger: the late one is found without reading every last line. */
const urgent = computed(() => short.value.filter((fact) => fact.tone))
const plain = computed(() => short.value.filter((fact) => !fact.tone))
const person = computed(() => (typeof facts.value?.person === 'string' ? { name: facts.value.person } : facts.value?.person))

/** Its name is that of the link; what it waits for, its number and who has it are said after that. */
const id = (part: string): string => `${props.board.uid}-${props.item.id}-${part}`
const described = computed(() => [...(note.value ? [id('note')] : []), ...(facts.value?.id || short.value.length > 0 || person.value ? [id('facts')] : [])].join(' ') || undefined)

/** Hundreds of menus nobody opens are not made: only when the pointer, a finger or the focus comes to the card. */
const near = ref(false)
const items = computed(() => (near.value ? props.board.menuOf(props.item) : []))
/** A finger that rests lifts the card; the menu of the board that opens on the card itself is not told of it. */
const fingerLifts = (event: PointerEvent): void => void (event.pointerType === 'touch' && event.stopPropagation())
</script>

<template>
  <li
    class="ui-board__card"
    :data-board-card="item.id"
    :data-marked="board.marked.value === item.id || undefined"
    :data-current="board.current.value === item.id || undefined"
    v-bind="board.drag.item(item.id)"
    @pointerenter="near = true"
    @focusin="near = true"
    @click.capture="near = true"
    @pointerdown="fingerLifts"
  >
    <span class="ui-board__room" aria-hidden="true" />
    <template v-if="slots.default">
      <RouterLink v-if="link" :to="link" class="ui-board__open" :aria-label="called" :aria-current="board.current.value === item.id || undefined" :tabindex="stop ? undefined : -1" data-board-open />
      <slot :item="item" />
    </template>
    <template v-else>
      <p class="ui-board__name">
        <RouterLink v-if="link" :to="link" class="ui-board__open" :aria-label="called" :aria-describedby="described" :aria-current="board.current.value === item.id || undefined" :tabindex="stop ? undefined : -1" data-board-open>{{ name }}</RouterLink>
        <template v-else>{{ name }}</template>
      </p>
      <p v-if="note" :id="id('note')" class="ui-board__note" :data-tone="note.tone"><Icon v-if="note.icon" :name="note.icon" size="sm" /><span><template v-for="(part, at) in noted" :key="at"><span v-if="at % 2 === 1" class="ui-board__code">{{ part }}</span><template v-else>{{ part }}</template></template></span></p>
      <div v-if="facts?.id || short.length > 0 || person" :id="id('facts')" class="ui-board__foot">
        <p class="ui-board__facts">
          <span v-for="fact in urgent" :key="fact.text" class="ui-board__fact ui-board__urgent" :data-tone="fact.tone"><Icon v-if="fact.icon" :name="fact.icon" size="sm" />{{ fact.text }}</span>
          <span v-if="facts?.id" translate="no">{{ facts.id }}</span>
          <span v-for="fact in plain" :key="fact.text" class="ui-board__fact"><Icon v-if="fact.icon" :name="fact.icon" size="sm" />{{ fact.text }}</span>
        </p>
        <Avatar v-if="person" v-bind="person" size="sm" />
      </div>
    </template>
    <div class="ui-board__tools">
      <button type="button" class="ui-board__grip" data-board-grip v-bind="board.drag.grip(item.id)" :tabindex="stop ? undefined : -1"><Icon name="grip-vertical" size="sm" /></button>
      <Menu :items="items" :label="t('ui.actionsFor', { row: called })">
        <template #trigger="{ toggle, expanded }">
          <Button variant="ghost" size="sm" :label="t('ui.actionsFor', { row: called })" :tabindex="stop ? undefined : -1" v-bind="expanded" data-board-menu @click="toggle"><template #icon><Icon name="ellipsis" /></template></Button>
        </template>
      </Menu>
    </div>
  </li>
</template>

<style src="./card.css" scoped></style>
