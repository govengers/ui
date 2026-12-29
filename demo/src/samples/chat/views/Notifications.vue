<script setup lang="ts">
// What may tell you something, and beside it what that would have meant for the messages since yesterday. Where
// both have no room the result stays at the foot as one line and opens as a sheet.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useLift } from '../parts/lift'
import { usePause } from '../pause'
import { useNarrower } from '../room'
import { useLoading } from '../server'
import { state } from '../state'
import { useWords } from '../words'
import RulesForm from './notifications/RulesForm.vue'
import { useRules } from './notifications/rules'
import WouldHave from './notifications/WouldHave.vue'

const { t } = useI18n()
const words = useWords()
const { state: read, retry } = useLoading()
const { until, items: pauses, resume } = usePause()
const { shown, told } = useRules()

/** In rem: the form, and beside it the messages. */
const main = 30, side = 26
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const alone = useNarrower(() => panes.value?.$el as Element | undefined, main + side)
const since = computed(() => t('chat.notifications.since', { when: words.at(state.lastVisit) }))
/** The rules hold wherever one is, the messages are those of one workspace. */
const workspace = computed(() => (Object.keys(state.workspaces).length < 2 ? undefined : state.workspaces[state.workspace]!.name))
/** Without the settings there is nothing to show an effect of. */
const beside = computed(() => !alone.value && read.value !== 'failed')
const open = ref(false)
// What a choice did stays in sight under its toast.
const foot = useTemplateRef<InstanceType<typeof PaneFoot>>('foot')
useLift(computed(() => (foot.value?.$el as HTMLElement | undefined) ?? null))
</script>

<template>
  <Page width="fill" data-page="chat.notifications">
    <Panes ref="panes" remember="chat.notifications" :main="{ label: t('chat.notifications.title'), min: alone ? undefined : main }" :side="!beside ? undefined : { label: since, size: side, min: 18, max: 36 }">
      <template #main>
        <PaneHead :title="t('chat.notifications.title')" :level="1">
          <template v-if="until === undefined && read === 'ready'" #actions>
            <Menu :items="pauses" :label="t('chat.notifications.pause')"><template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" @click="toggle"><template #icon><Icon name="bell-off" /></template>{{ t('chat.notifications.pause') }}</Button></template></Menu>
          </template>
        </PaneHead>
        <div class="page">
          <Banner v-if="until !== undefined" live="off" icon="bell-off">{{ t('chat.notifications.paused', { time: words.by(until) }) }}<template #action><Button size="sm" data-action="pauseNotifications" @click="resume">{{ t('chat.notifications.resume') }}</Button></template></Banner>
          <div v-if="read === 'loading'" class="coming"><Skeleton :lines="2" /><div v-for="field in 4" :key="field" class="field"><Skeleton width="8rem" /><Skeleton shape="rect" height="var(--ui-control-h)" /></div></div>
          <EmptyState v-else-if="read === 'failed'" kind="failed" :title="t('chat.notifications.failed')"><template #action><Button @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
          <template v-else><RulesForm /><p class="sample">{{ t('chat.notifications.sample') }}</p></template>
        </div>
        <PaneFoot v-if="alone && read === 'ready' && shown.all > 0" ref="foot"><Button block aria-haspopup="dialog" @click="open = true"><template #icon><Icon name="chevron-up" /></template>{{ t('chat.notifications.wouldShort', { n: told, all: shown.all }) }}</Button></PaneFoot>
        <!-- Who does not see the foot hears what a choice did; the sheet says it itself. -->
        <p v-if="alone && !open" class="ui-visually-hidden" role="status">{{ read === 'ready' && shown.all > 0 ? t('chat.notifications.wouldShort', { n: told, all: shown.all }) : '' }}</p>
        <Sheet v-if="alone" v-model="open" :title="since" :description="workspace"><WouldHave class="in-sheet" /></Sheet>
      </template>
      <template v-if="beside" #side>
        <PaneHead :title="since" :subtitle="workspace" />
        <Skeleton v-if="read === 'loading'" shape="row" :count="5" />
        <WouldHave v-else-if="read === 'ready'" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.in-sheet { --would-p: var(--ui-card-p); }
.page { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); padding-block-end: var(--ui-space-8); }
.sample { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.coming { display: grid; gap: var(--ui-space-6); max-width: 40rem; }
.field { display: grid; gap: var(--ui-space-2); }
</style>
