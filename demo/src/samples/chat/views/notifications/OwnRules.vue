<script setup lang="ts">
// The channels that do not follow the general rule: what each tells you, and the way back to it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Select from '../../../../../../ui/Select/Select.vue'
import ValuePicker from '../../../../../../ui/ValuePicker/ValuePicker.vue'
import { mine } from '../../derive/places'
import { placeIcon } from '../../marks'
import { state } from '../../state'
import type { Level } from '../../types'
import { useWords } from '../../words'
import { useAloud } from './aloud'
import { levels, useRules } from './rules'

const { t } = useI18n()
const words = useWords()
const { rules, setLevel } = useRules()
const { own } = useAloud()

const options = computed(() => levels.map((value) => ({ value, label: t(`chat.notifications.level.${value}`) })))
const others = computed(() => mine(state).filter(({ id, kind }) => kind === 'channel' && rules.value.levels[id] === undefined).map((channel) => ({ value: channel.id, label: words.where(channel.id), icon: placeIcon(channel) })))
/** What one adds is louder than the rest, or quieter where everything is loud. */
const add = (id: unknown): void => { if (typeof id === 'string') setLevel(id, rules.value.about === 'all' ? 'addressed' : 'all') }
</script>

<template>
  <div class="own">
    <p v-if="own.length === 0" class="none">{{ t('chat.notifications.ownNone') }}</p>
    <TransitionGroup v-else tag="ul" name="ui-list" class="rules">
      <li v-for="[id, level] in own" :key="id" :data-channel="id">
        <Icon :name="placeIcon(state.conversations[id]!)" size="sm" />
        <span class="name">{{ words.where(id).replace(/^#/, '') }}</span>
        <Select class="level" size="sm" name="level" :aria-label="t('chat.notifications.levelOf', { name: words.where(id) })" :model-value="level" :options="options" data-action="setChannelLevel" @update:model-value="setLevel(id, $event as Level)" />
        <Button size="sm" variant="ghost" data-action="setChannelLevel" :label="t('chat.notifications.remove', { name: words.where(id) })" @click="setLevel(id, null)"><template #icon><Icon name="x" /></template></Button>
      </li>
    </TransitionGroup>
    <ValuePicker v-if="others.length > 0" outline class="add" name="addChannel" :model-value="null" :label="t('chat.notifications.addChannel')" :placeholder="t('chat.notifications.addChannel')" :options="others" @update:model-value="add" />
  </div>
</template>

<style scoped>
.own { container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; gap: var(--ui-space-3); }
.none { margin: 0; color: var(--ui-muted); }
.rules { position: relative; display: grid; gap: var(--ui-space-1); width: 100%; margin: 0; padding: 0; list-style: none; }
.rules li { display: grid; grid-template: "icon name level take" auto / auto minmax(0, 1fr) 14rem auto; align-items: center; column-gap: var(--ui-space-2); width: 100%; }
.rules li > .ui-icon { color: var(--ui-muted); }
.name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.level { grid-area: level; }
/* On a phone what it tells stands under the name, or one of them would be cut. */
@container (width < 28rem) { .rules li { grid-template: "icon name take" auto ". level level" auto / auto minmax(0, 1fr) auto; } }
</style>
