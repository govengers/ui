// What a sample application is, and what it may ask of the ground it runs on. How to build one:
// README.md in this folder.
import type { Component, ComputedRef, Ref, ShallowRef } from 'vue'
import type { RouteRecordRaw, RouteLocationRaw } from 'vue-router'
import type { DriveTarget } from '../../../ui/agent/types'
import type { IconName } from '../../../ui/Icon/icons'
import type { Theme } from '../../../ui/theme'
import type { LivePair } from '../api/runtime'
import type { Clock } from '../fake/clock'
import type { FakeEngine, Showing } from '../fake/engine'
import type { World } from '../fake/world'
import type { Look } from '../looks'

export type { Showing, Theme }
export type Density = 'comfortable' | 'compact'

/**
 * What i18n runs in. The companies are in Europe: in English, too, the day comes before the month, the week begins on
 * Monday and the clock has 24 hours. Every piece reads that from the locale; `en` alone is the United States (ui/dates.md).
 */
export const locales = { en: 'en-GB', de: 'de' } as const

/** What the site knows of a sample before a line of it is loaded. */
export interface SampleEntry {
  /** The folder and the address: `/app/<id>/`. */
  id: string
  name: string
  /** What a person does with it, one sentence. */
  job: string
  /** The look it opens in. */
  look: string
  theme?: 'light' | 'dark'
  density?: Density
  /** The moment every visit starts at, in local time ("2027-01-14T09:40"), or a function for a moment that depends on today. */
  now: string | (() => Date)
  load: () => Promise<{ default: Sample }>
}

export interface SampleNavItem {
  /** The route's name; also the key of its count in SampleShell. */
  name: string
  label: string
  icon: IconName
  to?: RouteLocationRaw
  /** Paths inside the application that belong to it although they do not lie under its own: `/documents` to the Library. */
  match?: string | readonly string[]
}

export interface Sample {
  /** The areas of the application, for SampleShell. `t` is vue-i18n's. */
  navigation: (t: (key: string) => string) => SampleNavItem[]
  /**
   * The views. `meta.title` is the message key of the document title, or `(route) => key`; without it the title is the
   * page's first heading. `meta.bare` shows a view without the shell (a sign-in).
   */
  routes: RouteRecordRaw[]
  messages: Record<'en' | 'de', Record<string, unknown>>
  /** Behind the name in the document title: a text, or a function that reads it. */
  company: string | (() => string)
  /** Tables, reads and calls (demo/src/fake/world.ts). A sample with a store of its own leaves it out and reads `show` and `clock` from useSample(). */
  world?: World
  /** Around every view; SampleShell by default. It renders the view in its slot. */
  shell?: Component
  story?: Story
}

/** The guided minute: what to press, one thing at a time. */
export interface Story {
  /** What the visitor has done at the end, as a sentence. */
  goal: string
  steps: StoryStep[]
}

export interface StoryStep {
  target: DriveTarget
  /** What to do there and what it shows, two sentences at most; a function is asked when the step begins, for a figure of the moment. */
  say: string | (() => string)
  /** The address inside the application the step stands on; the story goes there first. */
  path?: string
  /** Only looks: Next goes on. Without it the step waits for a press on the target; Go presses it. */
  look?: boolean
  /** Asks for nothing: the target comes by itself, the answer of a colleague, and then the story goes on. */
  wait?: boolean
  /**
   * What is there afterwards. For what is done by hand and has no button, a card that is moved: the step waits for that, and Go presses
   * `keys` on the target. Without `keys`: for a press that can be done by another way, Enter in the field of a search.
   */
  until?: DriveTarget
  keys?: readonly string[]
  /** The thing where the keys begin: put elsewhere by the visitor, Undo brings it back there before Go presses them. */
  from?: DriveTarget
  /** With `keys`: what the words speak of elsewhere on the page. The card does not lie on it. */
  clear?: DriveTarget
  /** Only then it is part of the story: another way on a phone. Asked when the story begins. */
  when?: () => boolean
  /** For a field: what Go writes into it, `yes` for a tick. The step waits for a change of the field, and one that is as it says already is done. */
  value?: string
  /** Sets the clock when the step begins, in local time. Forward only. */
  clock?: string
}

/** What a running sample can read and do. One application per document, so a store may ask at once. */
export interface SampleContext<Tables = any, Shown = any> {
  entry: SampleEntry
  /** The look on screen, with the shell, the sign-in pattern and the page recipes that suit it. */
  look: ComputedRef<Look>
  /** Every look there is, for an application whose people may choose. */
  looks: readonly Look[]
  /** Puts another look on. It is on screen a moment later, when its files are here. */
  wear(preset: string): void
  /** The look whose files did not come; the one before stays on. */
  missed: Readonly<Ref<string | undefined>>
  theme: Ref<Theme>
  /** Whether it is dark on the screen now, by choice or by the system. */
  dark: Readonly<Ref<boolean>>
  density: Ref<Density>
  /** The state the visitor wants to see. `loading`, `empty` and `error` come with a fresh document, the others while it runs. */
  show: Readonly<Ref<Showing>>
  /** The application's time; Date and Date.now() follow it. Plan what others do with `clock.after`. */
  clock: Clock
  /** The engine of the sample's world. */
  engine: FakeEngine<Tables, Shown>
  pair: ShallowRef<LivePair>
  /** Somebody else is signed in: the world answers as them, over a new connection. */
  signIn(user: string): void
  /** The list of the keys that work here; `?` opens it too. For an entry in a menu. */
  shortcutsOpen: Ref<boolean>
  /** The story from its first step, in a fresh document: it counts on the first moment. For a "Show me around" in a menu. */
  showAround(): void
  /** Everything back to the first moment. */
  startOver(): void
}

let current: SampleContext | undefined

/** The sample of this document. */
export function useSample<Tables = any, Shown = any>(): SampleContext<Tables, Shown> {
  if (current === undefined) throw new Error('useSample(): no sample is running in this document')
  return current as SampleContext<Tables, Shown>
}

/** For start.ts and tests. */
export function provideSample(context: SampleContext | undefined): void {
  current = context
}

/** Local wall time as a moment. */
export function momentOf(now: SampleEntry['now']): number {
  return (typeof now === 'string' ? new Date(now) : now()).getTime()
}
