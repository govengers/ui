---
name: Building a settings page
tier: pattern
line: What belongs to the person and what to the company, and which setting saves at once
intent: [preferences, profile page, settings, configuration page, account page, danger zone]
uses: [SettingsPage, Card, DetailForm, LiveForm, NavList, Tabs, Switch, SegmentedControl, RadioGroup, Dialog]
livewire: true
status: ready
---

# Building a settings page

A person comes with one thing to change, sees it work, and leaves. [SettingsPage](../pages/SettingsPage/SettingsPage.md)
is the recipe; this is how to fill it.

## The parts

- Split by whom a setting counts for: the company (everybody), the profile (the person, as others see them),
  the appearance (the person on this device), what comes by email, keys. The title of the part says it ("Only for you,
  on this device"); the name of the part stands in the tab already.
- Three to seven parts, each named with one or two words, on `?tab=`, so that a link leads to it. A `NavList`
  beside the content where the shell has no column of its own, `Tabs` above it otherwise and on a phone.
- A part has at most about seven settings. More: a second Card, or a part of its own.

## When it is saved

| What | How | Why |
|------|-----|-----|
| Text, and what belongs together (company, address) | `DetailForm` with one Save, only the changed fields go out | half a name must not reach the server |
| One yes or no | `Switch` with `save`: the press is the save | it says so itself, and goes back when the server refuses |
| How the application looks | nothing to save, worn at once | the page is the preview |
| A picture | the choice of the file | it is seen in place |

Never one Save for the whole page, and no "Saved" toast: the bar of the form says when it was saved, a
switch stands where it was put. A mark on the part says that something in it is not saved.

## Show what it does

- The effect stands beside the setting: the email that carries the name, the time in the chosen zone, the
  colours of the theme. Mark what the focused field changes.
- A hint says what follows, not what the field is ("Customers reply to this address").

## Deleting it all

- Last in the part it belongs to, a title that names it ("Delete the workspace") and red only on its button.
- Say what goes, by name and number, who is affected, and that it does not come back. Offer the export
  next to it.
- Whoever may not do it reads who can, and has no button to be refused by.
- The question repeats it and wants the name typed. Delete stays enabled: a wrong name gets a
  sentence under the field (D95).
- Afterwards nobody is asked about unsaved edits; the application leads to a page that still exists.
