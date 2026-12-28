<script setup lang="ts">
// Beside a channel: where its questions stand, what is kept in view, its files, who is in it, and how it is
// set up for you. The first part is why it stands open: nobody has to read back to know what was settled.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import PaneHead from '../../../../../../ui/Panes/PaneHead.vue'
import { filesIn, pinnedIn, standingIn } from '../../derive/about'
import { isMine, memberCount } from '../../derive/places'
import AddPeople from '../../parts/AddPeople.vue'
import FilesLarge from '../../parts/FilesLarge.vue'
import { state } from '../../state'
import type { Channel, Id } from '../../types'
import AboutPart from './AboutPart.vue'
import ChannelFacts from './ChannelFacts.vue'
import FileRows from './FileRows.vue'
import PeopleRows from './PeopleRows.vue'
import PinnedRows from './PinnedRows.vue'
import StandingRows from './StandingRows.vue'

const props = defineProps<{ channel: Channel }>()
const emit = defineEmits<{ left: [] }>()
const { t } = useI18n()

const standing = computed(() => standingIn(state, props.channel.id))
const pins = computed(() => pinnedIn(state, props.channel.id))
const files = computed(() => filesIn(state, props.channel.id))
/** So many stand there at first; the rest by a press. */
const few = 3
const all = ref(false)
const shownFiles = computed(() => (all.value ? files.value : files.value.slice(0, few)))
const large = ref<Id>()
const canAdd = computed(() => props.channel.archivedAt === undefined && isMine(state, props.channel.id))
const adding = ref(false)

const people = useTemplateRef<InstanceType<typeof AboutPart>>('people')
defineExpose({
  /** From the faces at the head of the channel to the part with their names. */
  toPeople: () => void nextTick(() => people.value?.show()),
})
</script>

<template>
  <PaneHead :title="t('chat.about.title')" />
  <div class="about">
    <AboutPart v-if="standing.length > 0" :title="t('chat.about.standing')"><StandingRows :channel="channel.id" :rows="standing" /></AboutPart>
    <AboutPart v-if="pins.length > 0" :title="t('chat.about.pinned')"><PinnedRows :messages="pins" /></AboutPart>
    <AboutPart v-if="files.length > 0" :title="t('chat.about.files')" :count="files.length">
      <template v-if="files.length > few" #action><Button size="sm" variant="ghost" :aria-expanded="all" @click="all = !all">{{ t(all ? 'chat.about.fewer' : 'chat.about.all') }}</Button></template>
      <FileRows :files="shownFiles" @open="large = $event" />
      <FilesLarge v-model="large" :messages="files.map(({ message }) => message)" :label="t('chat.file.all', { name: `#${channel.name}` })" />
    </AboutPart>
    <AboutPart ref="people" :title="t('chat.about.people')" :count="memberCount(channel)">
      <template v-if="canAdd" #action><Button size="sm" variant="ghost" @click="adding = true">{{ t('chat.about.addPeople') }}</Button></template>
      <PeopleRows :channel="channel" />
      <AddPeople v-model="adding" :channel="channel" />
    </AboutPart>
    <AboutPart :title="t('chat.about.settings')"><ChannelFacts :channel="channel" @left="emit('left')" /></AboutPart>
  </div>
</template>

<style scoped>
.about { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
</style>
