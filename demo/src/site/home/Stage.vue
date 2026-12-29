<script setup lang="ts">
// The first thing on the site: a whole application at full size, to be used. The tabs change the
// application, one line says what to do in it, the looks beside it change everything on the screen,
// this page included. On a phone the looks stand above it: what they change is below the finger.
// Everything around the application is as low as it can be: what it asks for has to be in sight.
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { lookColours, madeWith } from 'virtual:catalog'
import Button from '../../../../ui/Button/Button.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import type { Told } from '../../samples/bridge'
import { appAddress, apps, dressFor, dressOf, look, missedText } from '../appearance'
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
/** Where the person is in it, and in which one: the next application knows nothing of the pages of the last. */
const told = ref<{ app: string; path: string }>()
const follow = (from: string, { path }: Told): void => { told.value = { app: from, path } }
/** At full size it opens where the person is in it. */
const address = computed(() => appAddress(app.value.id, told.value?.app === app.value.id ? told.value.path : '/'))
</script>

<template>
  <section class="stage" aria-labelledby="stage">
    <h2 id="stage" class="ui-visually-hidden">{{ app.name }}, a running application</h2>
    <a class="past" :href="phone ? '#find' : '#stage-looks'">Skip the application</a>
    <Tabs v-if="tabs.length > 1" v-model="id" class="tabs" :items="tabs" label="Application" />
    <p v-else class="tabs name">{{ app.name }}</p>
    <div class="about">
      <RouterLink :to="{ path: '/apps', hash: `#${app.id}` }">Made with {{ madeWith[app.id]?.length }} pieces</RouterLink>
      <Button size="sm" variant="ghost" :href="address"><template #icon><Icon name="maximize" /></template>Open full size</Button>
    </div>
    <p class="try"><strong>Try it.</strong> {{ aboutOf(app.id).attempt }} <span role="status">{{ missedText }}</span></p>
    <LookChoice v-if="phone" class="looks" label="Look of this page and of the application" as="row" />
    <div class="window">
      <LiveView
        :key="app.id" :app="app.id" v-bind="dressOf(app)"
        :width="320" grow :still="false" :title="`${app.name}, a running application`" :ground="lookColours[look]?.ground" @told="follow(app.id, $event)"
      />
    </div>
    <LookChoice v-if="!phone" id="stage-looks" class="looks" tabindex="-1" label="Look of this page and of the application" as="rail" />
  </section>
</template>

<style scoped>
.stage { position: relative; display: grid; grid-template: "tabs tabs" auto "try try" auto "window looks" minmax(32rem, 1fr) / minmax(0, 1fr) 10.25rem; gap: var(--ui-space-2) var(--ui-space-5); }
.tabs { grid-area: tabs; min-width: 0; }
.name { font-weight: var(--ui-weight-semibold); }
.try { grid-area: try; max-width: 60rem; color: var(--ui-ink-2); text-wrap: pretty; }
/* The application keeps its own fade to a new look, at the same time as the page around it. */
.window { grid-area: window; display: grid; overflow: hidden; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-card); view-transition-name: application; }
.looks { grid-area: looks; }
/* At the end of the row of the tabs, over the edge of the application it opens. */
.about { grid-area: tabs; z-index: 1; display: flex; align-items: center; justify-self: end; gap: var(--ui-space-2); margin-inline-end: calc(-1 * var(--ui-space-3)); font-size: var(--ui-text-sm); }
.try strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.past { position: absolute; inset-block-start: 0; inset-inline-start: 0; z-index: 1; padding: var(--ui-space-2) var(--ui-space-3); background: var(--ui-chrome); color: var(--ui-on-chrome); }
.past:not(:focus) { width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 64rem) { .stage { grid-template: "tabs" auto "try" auto "window" min(48rem, calc(100dvh - 8rem)) "looks" auto / minmax(0, 1fr); } }
@media (max-width: 48rem) {
  .stage { row-gap: var(--ui-space-3); grid-template: "tabs" auto "try" auto "looks" auto "window" min(37.5rem, calc(100dvh - 8rem)) "about" auto / minmax(0, 1fr); }
  .about { grid-area: about; justify-self: stretch; justify-content: space-between; }
  .try { font-size: var(--ui-text-sm); }
}
@media (pointer: coarse) { .about a { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); } }
</style>
