<script lang="ts">
export type { NavEntry, NavGroup, NavItem, NavMark } from '../NavList/nav'
export type { Account } from './ShellAccount.vue'
</script>

<script setup lang="ts">
// AppShell: the frame around every page (D25, D92, D128): brand, areas, the application's own list,
// the person, banners, the page and a dock. Its own width decides the form: a column of areas, names
// under icons, tabs at the bottom. The grounds are those of the layout at every width.
import { computed, nextTick, onUpdated, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { goOnAt, rememberFocus } from '../focus'
import NavList from '../NavList/NavList.vue'
import { itemsOf, type NavEntry } from '../NavList/nav'
import { ariaKeys, useShortcuts } from '../shortcuts'
import { tempoOf } from '../tempo'
import Tooltip from '../Tooltip/Tooltip.vue'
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
  /** `top`: the bar reaches both edges on every page. For an application in which some pages do and some do not, or its areas would jump. */
  wide?: boolean | undefined
  /** Something is new in the `navList`: on a phone, where that list is in More, More says so. */
  listUnread?: boolean | undefined
  /** `false` takes the phone's tabs away: a conversation or a form that was opened over them. */
  tabs?: boolean | undefined
  /** On tablets and phones the dock shrinks to a strip so a guide or drive plan can reach the page. */
  dockCollapsed?: boolean | undefined
  /** Remembers in this browser, under this key, which groups are folded, in each of its forms; whether the column is, it always does. */
  remember?: string | undefined
}>(), { nav: () => [], layout: 'bar', tabs: true })

const slots = defineSlots<{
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
const main = ref<HTMLElement | null>(null)
const { onFocusin, size, room, margin, most, page, banner, foot, canFold, folded, fold } = useShellSize(shell, () => !props.bare && props.nav.length > 0 && (props.layout === 'bar' || props.layout === 'sidebar'), `${props.remember ?? 'ui.nav'}.column`)
const foldWord = computed(() => t(folded.value ? 'ui.navUnfold' : 'ui.navFold'))
useShortcuts(() => t('ui.shortcutsEverywhere'), () => canFold.value ? [{ keys: 'mod+b', label: foldWord.value, run: foldColumn }] : [])

const phone = computed(() => size.value === 'phone')
/** One area and nothing else is no choice: it needs no tabs. */
const hasTabs = computed(() => phone.value && !props.bare && props.tabs && (itemsOf(props.nav).length > 1 || !!slots.navList || !!slots.navFooter))
/** The areas stand in the top bar. */
const inBar = computed(() => props.layout === 'top' && !phone.value)
const shape = computed(() => props.layout === 'tiles' ? 'tiles' : size.value === 'rail' ? 'rail' : 'list')
/** The person stands at the foot of the column where there is one, else at the end of the bar. */
const atFoot = computed(() => !props.bare && !phone.value && !inBar.value)

/** The dock stands beside the page, and lies over it on a phone, or as a strip. */
const over = computed(() => room.value === 'phone' || (room.value === 'rail' && !!props.dockCollapsed))
/** The application's list gives its column to who wants the room: who folds the areas, and a dock where the page would have less than a phone. */
const listAway = (): boolean => (canFold.value && folded.value)
  || (!!slots.dock && !props.dockCollapsed && (room.value === 'rail' || (props.layout === 'tiles' && !margin.value)))
/** On a phone an open dock lies over all but the top bar: what it covers is out of the keyboard's way, too. */
const covered = (): boolean => phone.value && !props.dockCollapsed && !props.bare && !!slots.dock
onUpdated(() => {
  const held = document.activeElement
  if (held?.closest('.ui-app-shell__main[inert], .ui-app-shell__tabs[inert], [data-covered] > .ui-app-shell__body > .ui-app-shell__banners > :not([data-stays], [data-sticks])')) goOnAt(shell.value?.querySelector('.ui-app-shell__dock'))
  else if (held?.closest('.ui-app-shell__side [hidden], .ui-app-shell__side[hidden]')) (shell.value?.querySelector<HTMLElement>('.ui-app-shell__fold') ?? main.value)?.focus({ preventScroll: true })
})

/** Closed, it gives the keyboard back to what opened it. A dock that sees to that itself has let go of it by then. */
let back = (): void => undefined
const onDockEnter = (): void => { back = rememberFocus() }
function onDockLeave(dock: Element): void {
  const held = document.activeElement
  if (!(held instanceof HTMLElement) || !dock.contains(held)) return
  held.blur()
  void nextTick(() => {
    back()
    if (document.activeElement === document.body) main.value?.focus({ preventScroll: true })
  })
}

/**
 * The page takes its new place at once and slides there from the old one, down as well where a bar comes over it. It sets off
 * before the pieces on it are told of the change: rows that measure where they stand now would slide there by themselves, too.
 */
let stood: DOMRect | undefined
function foldColumn(): void {
  stood = main.value?.firstElementChild?.getBoundingClientRect()
  fold()
}
watch(folded, () => {
  const content = main.value?.firstElementChild
  const tempo = content && stood && tempoOf(content)
  if (!tempo) return
  const { left, top } = content.getBoundingClientRect()
  content.animate([{ translate: `${stood!.left - left}px ${stood!.top - top}px` }, { translate: '0px 0px' }], tempo)
}, { flush: 'post' })

/** Not by the address: that leaves a step in the history that goes nowhere, and in a hash router it is a route. */
function skip(): void {
  main.value?.scrollIntoView?.()
  main.value?.focus({ preventScroll: true })
}
</script>

<template>
  <div
    ref="shell"
    class="ui-app-shell"
    :data-layout="bare ? undefined : layout"
    :data-size="size"
    :data-bare="bare || undefined"
    :data-whole="page || undefined"
    :data-wide-bar="wide || undefined"
    :data-margin="(margin && inBar && !bare && !$slots.navList && !$slots.dock) || undefined"
    :data-dock-over="over || undefined"
    :data-dock-collapsed="dockCollapsed || undefined"
    :data-covered="covered() || undefined"
    :style="{ '--ui-shell-banner': `${banner}px`, '--ui-shell-foot': `${foot}px` }"
    @focusin="onFocusin"
  >
    <a href="#ui-main" class="ui-app-shell__skip" @click.prevent="skip">{{ t('ui.skipToContent') }}</a>
    <div class="ui-app-shell__frame">
      <header class="ui-app-shell__top" data-sticks>
        <div class="ui-app-shell__line">
          <div class="ui-app-shell__brand"><slot name="brand"><span class="ui-app-shell__title ui-display">{{ title }}</span></slot></div>
          <nav v-if="inBar && !bare && nav.length > 0" class="ui-app-shell__nav" :aria-label="t('ui.mainNav')"><ShellAreas :nav="nav" :remember="remember" /></nav>
          <div v-if="inBar && !bare && $slots.navFooter" class="ui-app-shell__nav-footer"><slot name="navFooter" /></div>
          <div v-if="$slots.actions || (account && !atFoot)" class="ui-app-shell__actions">
            <slot name="actions" />
            <ShellAccount v-if="account && !atFoot" :account="account" compact at-end />
          </div>
        </div>
      </header>
      <div v-if="!bare && !phone && (!inBar || $slots.navList)" class="ui-app-shell__side" data-sticks :hidden="(inBar && listAway()) || undefined">
        <div class="ui-app-shell__scroll">
          <nav v-if="!inBar && nav.length > 0" class="ui-app-shell__nav" :aria-label="t('ui.mainNav')"><NavList :entries="nav" :shape="shape" :remember="remember" /></nav>
          <!-- Away it is hidden, not gone: which groups are folded and where it was scrolled to stays. -->
          <div v-if="$slots.navList" class="ui-app-shell__list" :hidden="listAway() || undefined"><slot name="navList" /></div>
        </div>
        <div v-if="!inBar && ($slots.navFooter || account)" class="ui-app-shell__foot">
          <div v-if="$slots.navFooter" class="ui-app-shell__nav-footer"><slot name="navFooter" /></div>
          <ShellAccount v-if="account" :account="account" :compact="shape !== 'list'" />
        </div>
        <button v-if="canFold" type="button" class="ui-app-shell__fold" :aria-label="foldWord" :aria-keyshortcuts="ariaKeys('mod+b')" @click="foldColumn">
          <Icon :name="folded ? 'chevron-right' : 'chevron-left'" size="sm" />
          <Tooltip :text="foldWord" kind="label" keys="mod+b" placement="end" />
        </button>
      </div>
    </div>
    <div class="ui-app-shell__body">
      <div v-if="$slots.banners" class="ui-app-shell__banners"><slot name="banners" /></div>
      <main id="ui-main" ref="main" class="ui-app-shell__main" tabindex="-1" :inert="covered() || undefined"><slot /></main>
    </div>
    <Transition name="ui-app-shell-dock" @before-enter="onDockEnter" @before-leave="onDockLeave"><aside v-if="$slots.dock" class="ui-app-shell__dock" data-sticks><slot name="dock" /></aside></Transition>
    <Transition name="ui-app-shell-tabs">
      <div v-if="hasTabs" class="ui-app-shell__tabs" data-sticks :inert="covered() || undefined">
        <ShellTabs :nav="nav" :most="most" :remember="remember" :list-unread="listUnread">
          <template v-if="$slots.navList" #list><slot name="navList" /></template>
          <template v-if="$slots.navFooter" #footer><slot name="navFooter" /></template>
        </ShellTabs>
      </div>
    </Transition>
  </div>
</template>

<style scoped src="./AppShell.css"></style>
