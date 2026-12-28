<script setup lang="ts">
// What stands beside the pages under the tab that is open: what the document is, how it came to be,
// who decides, what happened.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import DescriptionList from '../../../../../ui/DescriptionList/DescriptionList.vue'
import TabPanel from '../../../../../ui/Tabs/TabPanel.vue'
import ActivityTab from './ActivityTab.vue'
import type { DocumentTab } from './address'
import ApprovalTab from './ApprovalTab.vue'
import DetailsTab from './DetailsTab.vue'
import type { DraftNote, OpenDocument } from './useDocument'
import VersionsTab from './VersionsTab.vue'

const props = defineProps<{ of: OpenDocument; link: MarkLink; tab: DocumentTab }>()
defineEmits<{ /** Something was asked for on the page. */ shown: []; /** Somebody has to be asked for approval. */ ask: [] }>()
const { t } = useI18n()
const data = computed(() => props.of.data.value)
const version = computed(() => props.of.version.value)
const since = computed(() => props.of.since.value)
const draft = computed({ get: () => props.of.draft.value, set: (now: DraftNote | undefined) => { props.of.draft.value = now } })
const waiting = computed(() => ['type', 'date', 'folder', 'owner', 'kept', 'came'].map((key) => ({ key, label: t(`documents.document.${key}`) })))
</script>

<template>
  <TabPanel tabs="document" :value="tab" class="panel">
    <DescriptionList v-if="!data || !version" :items="waiting" beside :columns="1" loading />
    <DetailsTab v-else-if="tab === 'details'" :data="data" :version="version.number" :since="since" :link="link" @shown="$emit('shown')" />
    <VersionsTab v-else-if="tab === 'versions'" :data="data" :version="version" @show="of.show" @shown="$emit('shown')" />
    <ApprovalTab v-else-if="tab === 'approval'" :data="data" @ask="$emit('ask')" @shown="$emit('shown')" />
    <ActivityTab v-else v-model:draft="draft" :data="data" :version="version" :link="link" @shown="$emit('shown')" />
  </TabPanel>
</template>

<style scoped>
.panel { font-size: var(--ui-text-sm); }
.panel:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
</style>
