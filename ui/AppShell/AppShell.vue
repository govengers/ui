<script lang="ts">
export type { NavEntry, NavGroup, NavItem, NavMark } from '../NavList/nav'
export type { Account } from './ShellAccount.vue'
</script>

<script setup lang="ts">
// AppShell: the frame around every page (D25, D92, D128): brand, areas, the application's own list,
// the person, banners, the page and a dock. Its own width decides the form: a column of areas, names
// under icons, tabs at the bottom. The grounds are those of the layout at every width.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import NavList from '../NavList/NavList.vue'
import type { NavEntry } from '../NavList/nav'
import ShellAccount, { type Account } from './ShellAccount.vue'
import ShellAreas from './ShellAreas.vue'
import ShellTabs from './ShellTabs.vue'
import { useShellSize } from './size'

const props = withDefaults(defineProps<{
  title: string
  /** The areas, and groups of entries that fold. The first four areas are the phone's tabs. */
  nav?: readonly NavEntry[] | undefined
  /** Who is signed in, with the menu for theme, language, sign out. */
  account?: Account | undefined
  /** No navigation: login, full-screen flows. */
  bare?: boolean | undefined
  /**
   * bar: a top bar over a column of areas. sidebar: one column with brand, areas and account, no top
   * bar. top: brand and areas in one bar. tiles: a column of large icons over their names.
   */
  layout?: 'bar' | 'sidebar' | 'top' | 'tiles' | undefined
  /** `false` takes the phone's tabs away: a conversation or a form that was opened over them. */
  tabs?: boolean | undefined
  /** On tablets and phones the dock shrinks to a strip so a guide or drive plan can reach the page. */
  dockCollapsed?: boolean | undefined
  /** Remembers in this browser, under this key, which groups are folded. */
  remember?: string | undefined
}>(), { nav: () => [], layout: 'bar', tabs: true })

defineSlots<{
  brand?: () => unknown
  actions?: () => unknown
  navList?: () => unknown
  navFooter?: () => unknown
  banners?: () => unknown
  dock?: () => unknown
  default?: () => unknown
}>()

const { t } = useI18n()
const shell = ref<HTMLElement | null>(null)
const { size, page, banner } = useShellSize(shell)

const phone = computed(() => size.value === 'phone')
/** The areas stand in the top bar. */
const inBar = computed(() => props.layout === 'top' && !phone.value)
const shape = computed(() => props.layout === 'tiles' ? 'tiles' : size.value === 'rail' ? 'rail' : 'list')
/** The person stands at the foot of the column where there is one, else at the end of the bar. */
const atFoot = computed(() => !props.bare && !phone.value && !inBar.value)
</script>

<template>
  <div
    ref="shell"
    class="ui-app-shell"
    :data-layout="bare ? undefined : layout"
    :data-size="size"
    :data-bare="bare || undefined"
    :data-whole="page || undefined"
    :data-dock-collapsed="dockCollapsed || undefined"
    :style="{ '--ui-shell-banner': `${banner}px` }"
  >
    <a href="#ui-main" class="ui-app-shell__skip">{{ t('ui.skipToContent') }}</a>
    <div class="ui-app-shell__frame">
      <header class="ui-app-shell__top">
        <div class="ui-app-shell__line">
          <div class="ui-app-shell__brand"><slot name="brand"><span class="ui-app-shell__title ui-display">{{ title }}</span></slot></div>
          <nav v-if="inBar && !bare && nav.length > 0" class="ui-app-shell__nav" :aria-label="t('ui.mainNav')"><ShellAreas :nav="nav" /></nav>
          <div v-if="inBar && !bare && $slots.navFooter" class="ui-app-shell__nav-footer"><slot name="navFooter" /></div>
          <div v-if="$slots.actions || (account && !atFoot)" class="ui-app-shell__actions">
            <slot name="actions" />
            <ShellAccount v-if="account && !atFoot" :account="account" compact />
          </div>
        </div>
      </header>
      <div v-if="!bare && !phone && (!inBar || $slots.navList)" class="ui-app-shell__side">
        <div class="ui-app-shell__scroll">
          <nav v-if="!inBar && nav.length > 0" class="ui-app-shell__nav" :aria-label="t('ui.mainNav')"><NavList :entries="nav" :shape="shape" :remember="remember" /></nav>
          <div v-if="$slots.navList" class="ui-app-shell__list"><slot name="navList" /></div>
        </div>
        <div v-if="!inBar && ($slots.navFooter || account)" class="ui-app-shell__foot">
          <div v-if="$slots.navFooter" class="ui-app-shell__nav-footer"><slot name="navFooter" /></div>
          <ShellAccount v-if="account" :account="account" :compact="shape !== 'list'" />
        </div>
      </div>
    </div>
    <div class="ui-app-shell__body">
      <div v-if="$slots.banners" class="ui-app-shell__banners"><slot name="banners" /></div>
      <main id="ui-main" class="ui-app-shell__main" tabindex="-1"><slot /></main>
    </div>
    <Transition name="ui-app-shell-dock"><aside v-if="$slots.dock" class="ui-app-shell__dock"><slot name="dock" /></aside></Transition>
    <Transition name="ui-app-shell-tabs">
      <div v-if="phone && !bare && tabs && nav.length > 0" class="ui-app-shell__tabs">
        <ShellTabs :nav="nav">
          <template v-if="$slots.navList" #list><slot name="navList" /></template>
          <template v-if="$slots.navFooter" #footer><slot name="navFooter" /></template>
        </ShellTabs>
      </div>
    </Transition>
  </div>
</template>

<style scoped src="./AppShell.css"></style>
