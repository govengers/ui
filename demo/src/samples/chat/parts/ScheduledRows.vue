<script setup lang="ts">
// Messages that go out later from here: when, what they say, and the way back into the field.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useAct } from '../act'
import { cancelScheduled } from '../commands/write'
import { byTime, placeId } from '../derive/places'
import { state } from '../state'
import type { Place, Scheduled } from '../types'
import { useWords } from '../words'

const props = defineProps<{ place: Place }>()
const emit = defineEmits<{ /** It goes back into the field. */ back: [message: Scheduled] }>()
const { t } = useI18n()
const { act, quietly } = useAct()
const words = useWords()

const rows = computed(() => Object.values(state.scheduled).filter(({ place }) => placeId(place) === placeId(props.place)).sort(byTime))
const textOf = ({ text, files }: Scheduled): string => text || (files ?? []).map((id) => state.files[id]?.name).filter(Boolean).join(', ')
function change(row: Scheduled): void {
  void quietly(() => cancelScheduled({ id: row.id }))
  emit('back', row)
}
</script>

<template>
  <ul v-if="rows.length > 0">
    <li v-for="row in rows" :key="row.id">
      <Icon name="clock" size="sm" />
      <p><strong>{{ t('chat.send.goesOut', { when: words.at(row.at) }) }}</strong> {{ textOf(row) }}<template v-if="row.alsoInChannel"> ({{ t('chat.send.wasAlso', { name: words.where(place.conversation) }) }})</template></p>
      <Button size="sm" variant="ghost" @click="change(row)">{{ t('chat.send.change') }}</Button>
      <Button size="sm" variant="ghost" :label="t('chat.send.cancel')" data-action="cancelScheduled" @click="act(t('chat.send.cancelled'), () => cancelScheduled({ id: row.id }))"><template #icon><Icon name="x" /></template></Button>
    </li>
  </ul>
</template>

<style scoped>
ul { display: grid; margin: 0 0 var(--ui-space-1); padding: 0; list-style: none; font-size: var(--ui-text-sm); }
li { display: flex; align-items: center; gap: var(--ui-space-2); min-width: 0; }
li > .ui-icon { flex: none; color: var(--ui-muted); }
p { flex: 1; min-width: 0; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }
strong { font-weight: var(--ui-weight-medium); color: var(--ui-ink); }
</style>
