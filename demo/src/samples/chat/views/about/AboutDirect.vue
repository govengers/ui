<script setup lang="ts">
// Beside a direct conversation: who that is, when they can be reached, and the files that went back and
// forth. With several people each has a line.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import PaneHead from '../../../../../../ui/Panes/PaneHead.vue'
import { filesIn } from '../../derive/about'
import { personOf } from '../../derive/places'
import FilesLarge from '../../parts/FilesLarge.vue'
import PersonDetails from '../../parts/PersonDetails.vue'
import PersonName from '../../parts/PersonName.vue'
import SearchWithin from '../../parts/SearchWithin.vue'
import { state } from '../../state'
import type { Direct, Id } from '../../types'
import { useWords } from '../../words'
import AboutPart from './AboutPart.vue'
import ChannelFiles from './ChannelFiles.vue'

const props = defineProps<{ conversation: Direct }>()
const { t } = useI18n()
const words = useWords()
const people = computed(() => props.conversation.people.map((id) => personOf(state, id)))
const one = computed(() => (people.value.length === 1 ? people.value[0] : undefined))
const files = computed(() => filesIn(state, props.conversation.id))
const large = ref<Id>()
</script>

<template>
  <PaneHead :title="one ? t('chat.person.about', { name: words.short(one.id) }) : t('chat.about.people')"><template #actions><SearchWithin :conversation="conversation.id" /></template></PaneHead>
  <div class="about">
    <PersonDetails v-if="one" :person="one" here />
    <ul v-else>
      <li v-for="person in people" :key="person.id"><Avatar :name="person.name" :status="person.presence" size="sm" aria-hidden="true" /><p><span class="name"><PersonName :id="person.id" /></span><span class="role">{{ [person.role, person.status].filter(Boolean).join('. ') }}</span></p></li>
    </ul>
    <AboutPart v-if="files.length > 0" :title="t('chat.person.filesHere')" :count="files.length">
      <ChannelFiles :files="files" @open="large = $event" />
      <FilesLarge v-model="large" :files="files.map(({ file }) => file.id)" :label="t('chat.file.all', { name: words.where(conversation.id) })" />
    </AboutPart>
  </div>
</template>

<style scoped>
.about { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
ul { display: grid; gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
li { display: flex; gap: var(--ui-space-3); }
p { display: grid; margin: 0; font-size: var(--ui-text-sm); }
.name { font-weight: var(--ui-weight-medium); }
.role { color: var(--ui-muted); }
</style>
