---
name: Changelog
tier: page
group: Pages
line: Release notes: every version, what changed in it and for whom
intent: [version history, whats new page, changelog page, release notes page, what changed, all changes, permalink]
uses: [Page, PageHeader, Banner, Button, CopyButton, EmptyState, Icon, Input, Select, address, focus, format, listbox, releases, agent]
livewire: false
status: ready
laws: [jakobs-law, law-of-common-region]
---

# Changelog

What changed, newest first: every line of versions under its name, each release with its number and day
at the side, its changes beside them, whom a change is for, and a link to where it can be tried. A search
and a choice of audience go through all of it and stand in the address, and every change has an address of its
own. Static: the notes ship with the bundle, no read (D62).

## When to use it

- Somebody asks "since when is it like this?" or "what is new since I was here?".
- Support answers with a link to the one change that matters.

## Use something else when

- The news once after an update: [WhatsNew](../../ui/blocks/WhatsNew/WhatsNew.md); its "Earlier versions" leads here.
- What happened to one record: [Activity](../../ui/blocks/Activity/Activity.md).
- The changes are shown somewhere else: [releases](../../ui/releases.md) reads the files.

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `ui/releases.md` | you write the notes | the file format: groups, audiences, links |
| `Changelog.vue`, `ReleaseNotes.vue`, `entries.ts`, `marked.ts`, `messages.ts`, `actions.ts` | to change it | the page, one release, what is found, the marks in it, every word, nothing for the agent |

Do not load:

| Skip | Why |
|------|-----|
| `Changelog.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `releases` | `readonly ReleaseLine[]` | required | `parseChangelogs(files).lines` |
| `version` | `string` | none | the running build (`v2.4.1` and `2.4.1-rc.1` count as `2.4.1`): named under the title, and what was written ahead of it is not shown. A development build shows everything |
| `seen` | `string` | none | the version the person saw last (`2.3`, `2.3.2`): a line stands under what is new to them. None when all of it is new, or nothing |

## Addresses

| Address | What |
|---------|------|
| `#v2-4` | a line of versions |
| `#v2-4-1` | a release |
| `#v2-4-1-3` | its third change, counted through New, Fixed, Changed and Security, and so the same in every language |
| `?search=` `&audience=` | what was searched for, and for whom: a change that is for them (`v2-4-1-3`), which every language and later build knows, or their name. Written without a step of its own, so that Back leaves the page, and coming back finds the search |
| `?older=open` | the older lines are open |

The address opens what is folded, clears a search that hides it (after a reload the search stays, for it was typed later), scrolls there and leaves the title, the version or
the change on a ground of its own; the keyboard goes on from there. The button at the end of a change and beside a
version copies it, without a search: with a mouse it comes with the pointer or the focus. On a touch screen it stands
beside every version, and at a change only when the address names it. Do not take bullets out of a release that is
out: the numbers behind it would move. A link to a version this build does not know yet leads to the sentence that says so, and to the version as soon
as the notes have it.

## What stands where

- Security comes first in a release, with the warning sign; then New, Fixed, Changed.
- Three lines stand open, the older ones come with a press. The search goes through all of them, word by
  word, over the change, its audience, its link, its version, the name of its line and the heading over it, and marks what
  it found. What is said under the name of a line finds all of it, where no change of it holds the words.
- From 56rem of the page on, all lines stand in a list beside the notes, those that are found while somebody
  searches. What is on the screen stands out in it. For a keyboard it comes before the notes.

## Agent

`data-page="help.changelog"`. Read only: `actions.ts` exports an empty list. The search is
`name="changes"`, the audience `name="audience"`.

## When copying

1. `node copy.mjs Changelog` writes the page and `src/ui/releases.ts`, which reads the notes.
2. Keep the notes in `changelog/<major>.<minor>.md` at the project root and parse them once in
   `src/changelog.ts` ([releases](../../ui/releases.md), "With Vite"); add the test that `changelogErrors` is empty.
3. Route: `{ path: '/changelog', name: 'help.changelog', component: Changelog, props: { releases, version: import.meta.env.VITE_APP_VERSION }, meta: { page: 'help.changelog', title: 'What has changed', intent: 'See what changed in each version' } }`.
4. Link it from the user menu, from `WhatsNew` (`:to="{ name: 'help.changelog' }"`) and from the version on the
   sign-in (`LoginPage`'s `changelog`), if it is a public route.
5. For `seen`, read `readSeen()` of WhatsNew before it writes, or keep the version on the user.

## Gotchas

- The page shows the set of notes it gets. Pick the language in `src/changelog.ts`, not here.
- An audience is a name, compared as it is written: "Admins" and "Administrators" are two.
- Dates are formatted at local noon, so `2026-11-10` never shows as the 9th west of UTC.
