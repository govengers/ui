<script setup lang="ts">
// SettingsPage recipe (D8, building-a-settings-page): the parts of the settings, one at a time on ?tab=,
// chosen in a list beside them or in tabs above them. This file is the frame and the two forms, whose
// edits outlive a look at another part; each part is a file of its own next to it. A part the
// application does not have: delete its file, its line in `parts` and its tag.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLiveConnection } from '@/api/vue'
// In a project: import { calls, live, type Settings, type UpdateMe, type UpdateSettings, type User } from '@/api/api'
import { calls, live, type Settings, type UpdateMe, type UpdateSettings, type User } from '@/fake/api'
import NavList from '../../ui/NavList/NavList.vue'
import type { NavItem } from '../../ui/NavList/nav'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Tabs from '../../ui/Tabs/Tabs.vue'
import { useAgentAction } from '../../ui/agent/registry'
import ApiKeyManager from '../../ui/blocks/ApiKeyManager/ApiKeyManager.vue'
import { useLiveForm } from '../../ui/blocks/LiveForm/liveForm'
import AppearanceSettings, { type LookOption } from './AppearanceSettings.vue'
import CompanySettings from './CompanySettings.vue'
import MailSettings from './MailSettings.vue'
import ProfileSettings from './ProfileSettings.vue'
import { updateMe, updateSettings } from './actions'
import { messages } from './messages'

const props = withDefaults(defineProps<{
  /** Pins the part instead of reading ?tab= (demo, tests). */
  tab?: 'company' | 'profile' | 'appearance' | 'mails' | 'keys' | undefined
  /** `list`: the parts beside their content, for a shell without a column of its own. `tabs`: above it. A narrow page always has tabs. */
  sections?: 'list' | 'tabs' | undefined
  /** The looks a person may choose from; none: the application has one look and no such choice. */
  looks?: readonly LookOption[] | undefined
  look?: string | undefined
}>(), { sections: 'list' })
const emit = defineEmits<{
  'update:look': [look: string]
  /** The workspace is gone: sign out, or lead to another one. */
  deleted: []
}>()
defineSlots<{
  /** The picture of a look, in its choice. */
  look?(scope: { look: string }): unknown
}>()

const { t } = useI18n({ useScope: 'global', messages })
const route = useRoute()
const connection = useLiveConnection()

// Save sends only the fields that were touched.
const company = useLiveForm({
  target: live.settings, params: {}, call: calls.updateSettings,
  pick: ({ companyName, supportEmail, timezone, language }: Settings): UpdateSettings => ({ companyName, supportEmail, timezone, language }),
})
const profile = useLiveForm({ target: live.me, params: {}, call: calls.updateMe, pick: ({ name }: User): UpdateMe => ({ name }) })

const parts = computed(() => [
  { value: 'company', label: t('settings.parts.company'), edited: company.dirty.value },
  { value: 'profile', label: t('settings.parts.profile'), edited: profile.dirty.value },
  { value: 'appearance', label: t('settings.parts.appearance'), edited: false },
  { value: 'mails', label: t('settings.parts.mails'), edited: false },
  { value: 'keys', label: t('settings.parts.keys'), edited: false },
] as const)
const active = computed(() => props.tab ?? parts.value.find(({ value }) => value === route.query['tab'])?.value ?? 'company')
const to = (part: string) => ({ query: { tab: part } })
const tabs = computed(() => parts.value.map(({ value, label, edited }) => ({ value, label, to: to(value), mark: edited ? t('ui.unsavedChanges') : undefined })))
const entries = computed(() => parts.value.map(({ value, label, edited }): NavItem => ({ id: value, label, to: to(value), mark: edited ? { icon: 'pencil', label: t('ui.unsavedChanges') } : undefined })))

/** What was typed here goes with the workspace: nobody is asked about it on the way out. */
function gone(): void {
  company.reset()
  profile.reset()
  emit('deleted')
}

// REPLACE: what a key of your API may do.
const scopes = computed(() => ['customers:read', 'customers:write', 'orders:read', 'orders:write'].map((value) => ({ value, label: t(`settings.keys.${value.replace(':', '_')}`) })))

useAgentAction(updateSettings, (params) => connection.value.call(calls.updateSettings, {}, params as UpdateSettings))
useAgentAction(updateMe, (params) => connection.value.call(calls.updateMe, {}, params as UpdateMe))
</script>

<template>
  <Page data-page="settings.general" class="settings-page" :data-sections="sections">
    <PageHeader :title="t('settings.title')">
      <template #tabs><Tabs :items="tabs" :model-value="active" :label="t('settings.title')" /></template>
    </PageHeader>
    <div class="settings-page__body" data-panes>
      <div v-if="sections === 'list'" class="settings-page__list"><NavList :entries="entries" :current="entries.find(({ id }) => id === active) ?? null" :label="t('settings.title')" /></div>
      <CompanySettings v-if="active === 'company'" :form="company" @deleted="gone" />
      <ProfileSettings v-else-if="active === 'profile'" :form="profile" />
      <AppearanceSettings v-else-if="active === 'appearance'" :looks="looks" :look="look" :nav="sections === 'list' ? 'bar' : 'column'" @update:look="emit('update:look', $event)">
        <template v-if="$slots.look" #look="scope"><slot name="look" v-bind="scope" /></template>
      </AppearanceSettings>
      <MailSettings v-else-if="active === 'mails'" />
      <ApiKeyManager v-else class="settings-page__keys" :title="t('settings.keys.title')" :target="live.apiKeys" :create="calls.createApiKey" :revoke="calls.revokeApiKey" :scopes="scopes" />
    </div>
  </Page>
</template>

<style scoped>
.settings-page { container-type: inline-size; }
.settings-page__body { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; }
.settings-page__list { display: none; }
.settings-page__keys { max-width: var(--ui-content-max); }
/* As wide beside its title as below it elsewhere: the keys keep their columns. */
@container style(--ui-card-title: beside) { .settings-page__keys { max-width: calc(var(--ui-content-max) + var(--ui-card-title-w) + var(--ui-space-8)); } }

/* Room for a column of names: the list stays while the part scrolls, and the tabs go. */
@container (min-width: 56rem) {
  .settings-page[data-sections="list"] .settings-page__body { grid-template-columns: 12rem minmax(0, 1fr); column-gap: var(--ui-space-10); }
  .settings-page[data-sections="list"] .settings-page__list { display: block; position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-page-p)); }
  .settings-page[data-sections="list"] :deep(.ui-page-header__tabs) { display: none; }
}
/* Under the tabs their line is the rule of the first section (Card.vue); the list, hidden here, stands between the two. */
@container (max-width: 55.99rem) {
  .settings-page__list + :deep(.ui-card), .settings-page__list + :deep(* .ui-card:first-child:not(.settings-page__list + * :not(:first-child) *)) {
    --ui-card-rule: transparent;
    /* Forced colours draw it all the same: there it keeps its distance. */
    @media (forced-colors: none) { --ui-card-lead: 0px; }
  }
}
/* A look with the head of the page in the margin has the tabs under the title there, one below the other: that is the list.
   Where blocks touch, the line under the tabs is the upper edge of the panes. */
@container style(--ui-page-head: beside) or style(--ui-page-blocks: touch) {
  .settings-page[data-sections="list"] .settings-page__body { grid-template-columns: minmax(0, 1fr); }
  .settings-page[data-sections="list"] .settings-page__list { display: none; }
  .settings-page[data-sections="list"] :deep(.ui-page-header__tabs) { display: block; }
}
/* A part of one pane fills the row: at the end of its text there is no other pane, so no line either. */
@container style(--ui-page-blocks: touch) {
  .settings-page__body > :deep(:not(.company)) { --_pane-ring: none; }
}
</style>
