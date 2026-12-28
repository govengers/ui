<script setup lang="ts">
// The first thing on the site: a whole application at full size, to be used. The tabs change the
// application, the looks beside it change everything on the screen, this page included.
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { lookColours } from 'virtual:catalog'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import type { Told } from '../../samples/bridge'
import { appAddress, apps, dressFor, dressOf, look, titleOf, wanted } from '../appearance'
import { aboutOf } from '../apps/about'
import LookChoice from '../frame/LookChoice.vue'
import LiveView from '../guides/LiveView.vue'
import { phone } from '../screen'

const route = useRoute()
const router = useRouter()
/** Kept in the address, replaced and not pushed: comparing six applications must not cost six steps back. */
const app = computed(() => apps.find((each) => each.id === route.query['app']) ?? apps[0]!)
const id = computed({
  get: () => app.value.id,
  set: (value: string) => {
    void router.replace({ query: { ...route.query, app: value === apps[0]!.id ? undefined : value } })
    dressFor(apps.find((each) => each.id === value)!)
  },
})
const tabs = apps.map((each) => ({ value: each.id, label: aboutOf(each.id).kind }))
const told = ref<Told>()
/** At full size it opens where the person is in it. */
const address = computed(() => appAddress(app.value.id, told.value?.path ?? '/'))
</script>

<template>
  <section class="stage" aria-labelledby="stage">
    <h2 id="stage" class="ui-visually-hidden">{{ app.name }}, a running application</h2>
    <a class="past" href="#after-stage">Skip the application</a>
    <Tabs v-if="tabs.length > 1" v-model="id" class="tabs" :items="tabs" label="Application" />
    <p v-else class="tabs name">{{ app.name }}</p>
    <Button class="open" size="sm" variant="ghost" :href="address"><template #icon><Icon name="maximize" /></template>{{ phone ? 'Open' : 'Open full size' }}</Button>
    <div class="window">
      <LiveView
        :key="app.id" :app="app.id" v-bind="dressOf(app)"
        :width="320" grow :still="false" :title="`${app.name}, a running application`" :ground="lookColours[look]?.ground" @told="told = $event"
      />
    </div>
    <LookChoice id="after-stage" class="looks" tabindex="-1" label="Look of this page and of the application" :rail="!phone" />
    <p class="note"><strong>{{ app.name }} in {{ titleOf(wanted) }}.</strong> {{ aboutOf(app.id).scene }} {{ aboutOf(app.id).attempt }}</p>
  </section>
</template>

<style scoped>
.stage { position: relative; display: grid; grid-template: "tabs open" auto "window looks" var(--stage-h) "note note" auto / minmax(0, 1fr) 9.5rem; gap: var(--ui-space-3) var(--ui-space-5); --stage-h: clamp(28rem, calc(100dvh - 20.25rem), 48rem); }
.tabs { grid-area: tabs; align-self: center; min-width: 0; }
.name { font-weight: var(--ui-weight-semibold); }
.open { grid-area: open; place-self: center start; }
/* The application keeps its own fade to a new look, at the same time as the page around it. */
.window { grid-area: window; display: grid; overflow: hidden; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-card); view-transition-name: application; }
.looks { grid-area: looks; }
.looks:focus { outline: none; }
.note { grid-area: note; max-width: 60rem; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.note strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.past { position: absolute; inset-block-start: 0; inset-inline-start: 0; z-index: 1; padding: var(--ui-space-2) var(--ui-space-3); background: var(--ui-chrome); color: var(--ui-on-chrome); }
.past:not(:focus) { width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 64rem) {
  .stage { grid-template: "tabs open" auto "window window" var(--stage-h) "looks looks" auto "note note" auto / minmax(0, 1fr) auto; }
}
@media (max-width: 48rem) { .stage { --stage-h: min(37.5rem, calc(100dvh - 8rem)); } }
</style>
