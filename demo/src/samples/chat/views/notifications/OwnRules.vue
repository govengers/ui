<script setup lang="ts">
// The channels that do not follow the general rule: what each tells you, and the way back to it.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Select from '../../../../../../ui/Select/Select.vue'
import ValuePicker from '../../../../../../ui/ValuePicker/ValuePicker.vue'
import { vWithin } from '../../../../../../ui/rows'
import { mine } from '../../derive/places'
import { placeIcon } from '../../marks'
import { state } from '../../state'
import type { Id, Level } from '../../types'
import { useWords } from '../../words'
import { useAloud } from './aloud'
import { levels, useRules } from './rules'

const { t } = useI18n()
const words = useWords()
const { rules, setLevel } = useRules()
const { own } = useAloud()

const options = computed(() => levels.map((value) => ({ value, label: t(`chat.about.level.${value}`) })))
const others = computed(() => mine(state).filter(({ id, kind }) => kind === 'channel' && rules.value.levels[id] === undefined && id !== added.value).map((channel) => ({ value: channel.id, label: words.where(channel.id), icon: placeIcon(channel) })))
/** One that was added has no rule yet: it stands there and asks for one. */
const added = ref<Id>()
const rows = computed((): [Id, Level | null][] => [...own.value, ...(added.value === undefined || rules.value.levels[added.value] !== undefined ? [] : [[added.value, null] as [Id, null]])])
const list = useTemplateRef<HTMLElement>('list')
async function add(id: unknown): Promise<void> {
  if (typeof id !== 'string') return
  added.value = id
  await nextTick()
  // The choice, native or our own, not the Button that takes the row away.
  list.value?.querySelector<HTMLElement>(`[data-channel="${id}"] :is(select, button)`)?.focus()
}
/** One that was refused is still there to be chosen for once more. */
async function choose(id: Id, level: Level): Promise<void> {
  if (await setLevel(id, level) && added.value === id) added.value = undefined
}
function takeAway(id: Id): void {
  if (id === added.value) added.value = undefined
  else void setLevel(id, null)
}
</script>

<template>
  <div ref="list" class="own">
    <p v-if="rows.length === 0" class="none">{{ t('chat.notifications.ownNone') }}</p>
    <TransitionGroup v-else v-within tag="ul" name="ui-list" class="rules" @before-leave="(row) => row.setAttribute('inert', '')">
      <li v-for="[id, level] in rows" :key="id" :data-channel="id">
        <Icon :name="placeIcon(state.conversations[id]!)" size="sm" />
        <span class="name">{{ words.where(id).replace(/^#/, '') }}</span>
        <Select class="level" size="sm" name="level" :aria-label="t('chat.notifications.levelOf', { name: words.where(id) })" :model-value="level" :placeholder="t('chat.notifications.choose')" :options="options" data-action="setChannelLevel" @update:model-value="choose(id, $event as Level)" />
        <Button size="sm" variant="ghost" data-action="setChannelLevel" :label="t('chat.notifications.remove', { name: words.where(id) })" @click="takeAway(id)"><template #icon><Icon name="x" /></template></Button>
      </li>
    </TransitionGroup>
    <ValuePicker v-if="others.length > 0" outline class="add" name="addChannel" :model-value="null" :label="t('chat.notifications.addChannel')" :placeholder="t('chat.notifications.addChannel')" :options="others" @update:model-value="add" />
  </div>
</template>

<style scoped>
.own { container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; gap: var(--ui-space-3); }
.none { margin: 0; color: var(--ui-muted); }
.rules { position: relative; width: 100%; margin: 0; padding: 0; list-style: none; }
.rules li { display: grid; grid-template: "icon name level take" auto / auto minmax(0, 1fr) 14rem auto; align-items: center; column-gap: var(--ui-space-2); width: 100%; }
.rules li + li { margin-block-start: var(--ui-space-1); }
.rules li > .ui-icon { color: var(--ui-muted); }
.name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.level { grid-area: level; }
/* On a phone what it tells stands under the name, or one of them would be cut. */
@container (width < 28rem) { .rules li { grid-template: "icon name take" auto ". level level" auto / auto minmax(0, 1fr) auto; } }
</style>
