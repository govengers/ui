---
name: SettingsPage
tier: page
group: Pages
line: Settings in parts, each saved for itself
intent: [preferences, profile page, notification settings, settings page, configuration page, account page, delete workspace, danger zone, theme setting, language setting, appearance, email preferences]
uses: [Page, PageHeader, NavList, Tabs, Card, Field, Input, Select, Combobox, RadioGroup, SegmentedControl, Switch, Button, Avatar, EmptyState, Skeleton, Disclosure, Dialog, Toast, DetailForm, LiveForm, ApiKeyManager, theme, format, now, submit, listbox, agent]
livewire: true
status: ready
laws: [chunking, law-of-common-region, millers-law, pareto-principle, serial-position-effect, von-restorff-effect]
---

# SettingsPage

The settings of a workspace and of the person in it, in five parts on `?tab=`: company, profile,
appearance, emails and API keys. The title of a part says for whom it counts ("For everybody who works
here", "Only on this device"). What a choice does is seen while it is made: the name of the
company in the email a customer gets, the theme on the page itself, the picture in the shell.

## When to use it

- The workspace, a profile, how the application looks, who gets which email, keys, and what deletes it all.
- How to split settings and when a Save is needed: [Building a settings page](../../patterns/building-a-settings-page.md).

## Use something else when

- One business record: [DetailPage](../DetailPage/DetailPage.md).
- One form on another page: [DetailForm](../../ui/blocks/DetailForm/DetailForm.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `SettingsPage.vue`, `actions.ts`, `messages.ts` | always, when you copy it | the parts, what an agent may do, every word |
| `CompanySettings.vue`, `MailPreview.vue`, `ProfileSettings.vue`, `PictureField.vue`, `AppearanceSettings.vue`, `ThemePicture.vue`, `MailSettings.vue`, `DeleteWorkspace.vue`, `choices.ts` | the part you change | one part, one file |
| the cards of `DetailForm`, `LiveForm`, `ApiKeyManager`, `theme` | when their props show up here | saving, conflicts, keys, the theme |

Do not load:

| Skip | Why |
|------|-----|
| `SettingsPage.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## What it shows

| `?tab=` | What stands there | How it is saved |
|---------|-------------------|-----------------|
| `company` (also an unknown value) | name, support email, time zone with the time there now, language of emails; beside it (on a narrow page in a Disclosure before Save) the confirmation of the newest order as the customer reads it, a made up one that says so while there is no order, and a Retry where the order did not come, with what the field one is in, or was in last, changes marked; last the way to delete the workspace, with its customers and orders as files before, for an administrator; others read who can do it | one Save for the form, only what was changed is sent |
| `profile` | picture, name, and the address one signs in with | the picture at once, the name with a Save |
| `appearance` | language, look (when `looks` is given), theme, density, motion | nothing to save: each choice is worn at once and kept on this device |
| `mails` | one Switch per event, with when the email comes | each switch by its press; a refusal puts it back and says why |
| `keys` | `ApiKeyManager` with the scopes in words | the block's own |

A part with unsaved changes carries a mark in the tabs and the list; its edits survive a look at another
part, and leaving the page asks first.

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `tab` | `company \| profile \| appearance \| mails \| keys` | `?tab=` | pins the part; leave it out in the router, so that the address decides |
| `sections` | `list \| tabs` | `list` | `list`: the parts stand in a column beside their content from 56rem of the page on, for a shell whose navigation is in the bar. `tabs`: always above it, for a shell that has a column already. In a look with the head of the page in the margin (`--ui-header-place`) the tabs stand there as a list, whatever is asked for; where the blocks of a page touch (`--ui-page-blocks`) they are tabs, and their line is the edge of the panes |
| `looks` | `readonly { value: string; label: string }[]` | - | the looks a person may choose from; without it, or with one, there is no such choice |
| `look` | `string` | - | the chosen one, with `v-model:look` |

## Events

| Event | Payload | When |
|-------|---------|------|
| `update:look` | `string` | a look was chosen; the application puts it on |
| `deleted` | - | the workspace is gone; sign out or lead to another one. Nobody is asked about unsaved edits any more |

## Slots

| Slot | What |
|------|------|
| `look` | the picture of a look in its choice, with `{ look }`; without it the choice shows names. Where there is room four stand in a row |

## Agent

`data-page="settings.general"` for every part (one route, one page). Actions in `actions.ts`:

| Action | Bound to | Notes |
|--------|----------|-------|
| `updateSettings` | the Save of the company | runs `calls.updateSettings` with the fields given |
| `updateMe` | the Save of the profile, the picture, each Switch | runs `calls.updateMe` with the fields given |
| `deleteWorkspace` | the button and the dialog's Delete | only asks; the person types the name and confirms. Whoever may not do it has neither, and the call is refused with the sentence that says who can |

Field names equal the names the server knows (`companyName`, `supportEmail`, `timezone`, `language`,
`name`, `mailOrders`, ...); on the device alone are `look`, `theme`, `density`, `motion`, `locale`.

## When copying

1. `node copy.mjs SettingsPage` writes it to `src/pages/SettingsPage/`.
2. A part you do not have: delete its file, its line in `parts` and its tag in `SettingsPage.vue`.
3. Resolve every `// REPLACE:`: the scopes of a key, the events somebody gets an email for, who may delete the
   workspace, what it holds (the sentence that says what is deleted counts it), the words of the previewed email
   and the example in it.
4. The fields of a form are in its `pick` and in its part; add one to both, with a `Field row`.
5. Keep language, theme, density and motion for the person: `useTheme({ persist })` in the shell, the locale
   next to it.
6. Route: `{ path: '/settings', name: 'settings', component: () => import('./pages/SettingsPage/SettingsPage.vue'), meta: { page: 'settings.general', title: 'Settings', intent: 'Change the company, your profile, how it looks and which emails you get' } }`.

## Gotchas

- The two forms live in the page and not in their parts: a part that is not shown is not mounted, and its
  edits would go with it.
- The last choice of a picture counts: an upload that arrives after it, also from before a look at another part, changes nothing.
  One that is dropped while another is on its way goes next, also after this part was left. A file that is no picture leaves the one on its way alone.
  What is refused after somebody has gone on says so in a toast.
- A Switch that is refused after its part was left says so in a toast.
- The preview speaks the language and the time zone of the emails, not those of the page: that is what is
  being chosen. Where the page speaks the same language, its country counts, too (`en-GB`: the day before the month). It wears the colours of the page: a white sheet in a dark theme would be the brightest thing on it.
- `useTheme()` is one state for the whole application, whoever calls it. A choice made here is worn by the
  shell in the same moment.
- `Intl.supportedValuesOf('timeZone')` lacks `UTC` in Chrome; `choices.ts` adds it, and puts the zone of
  this computer first.
- Delete is never disabled (D95): a wrong name says so under the field. While it runs Back waits.
- The counts in the danger text are live reads with `limit: 1`; until all are here the text says
  "everything" and not a number that is wrong. What there is none of is not named, and there is no file of it.
- The title of a part names whom it counts for and not the part: the tab over it has said that already.
