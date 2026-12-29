---
name: Citation
tier: primitive
group: Agents
line: A number behind a sentence that opens its source, also in an agent's text
intent: [citations, sources, references, footnotes, inline citation, source preview, grounding, where does this come from, agent answer with sources]
uses: [Button, Disclosure, focus, Icon, place, Popover]
livewire: false
status: ready
laws: [cognitive-load, law-of-proximity]
---

# Citation

A small number at the end of a sentence. A press shows the passage word for word, then what it is and where, and a way
to open it. `CitationText` makes such numbers out of `[2]` in a text somebody else wrote, while it is still being
written, and lists all sources under it. `Citation` is one number in a text of your own. The number stands behind the full stop, as in
print, and it moves there by itself when the model wrote it before.

## When to use it

- Around the answer of an agent that read documents or records: `CitationText` around a MarkdownView.
- A number, a rule or a price in a text whose origin somebody will ask for: `Citation`.

## Use something else when

- The reader only needs to go there: a plain link, or a linked fact in [PageHeader](../PageHeader/PageHeader.md).
- An explanation of a word, without a source: [Tooltip](../Tooltip/Tooltip.md).
- What was changed and by whom: [Activity](../blocks/Activity/Activity.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `citations.ts` | always: skim | the type of a source, what counts as a mark |
| `CitationText.vue`, `Citation.vue`, `CitationCard.vue` | to change it | the text, one mark, what opens |
| `mark.css` | only when changing the look | the number in the text |

Do not load:

| Skip | Why |
|------|-----|
| `Citation.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

`Citation`:

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `n` | `number` | required | the number that stands there |
| `source` | `CitationSource` | required | `{ title, place?, quote?, href?, icon?, gone? }` |

`CitationText` has:

| Prop of CitationText | Type | Default | Notes |
|------|------|---------|-------|
| `sources` | `readonly CitationSource[]` | required | in the order of their numbers, from 1 |
| `list` | `boolean` | `false` | "3 sources" under the text, which opens the list. A line with a passage shows it as the number does, one without leads to the source at once |

`CitationSource`: `title` is what it is, `place` where in it and as of when, `quote` the passage word for word, `href` where it opens,
`gone` that it is not there any more: the card says so under its `place` and offers no way to open it.

```vue
<CitationText :sources="answer.sources" list @open="(source) => show(source)"><MarkdownView :source="answer.text" /></CitationText>
```

## Events

| Event | Payload | When |
|-------|---------|------|
| `open` | `source` | Open on the card, or a line of the list without a passage. A source with an `href` opens there by itself, too. `CitationText` adds the number. When the page does not listen, a source without an `href` has no Open |

## Slots

`Citation` has none. `CitationText` takes the text in its default slot, from any renderer.

## Keys

The number is a button. Enter opens the card with the focus on it, Tab goes to a passage that is longer than its card, which the
arrows scroll, to Open, and then on in the text behind the number, Escape and Shift+Tab back to the number.

## Motion

The card stands at once; the list under the text opens like every [Disclosure](../Disclosure/Disclosure.md).

## Texts

`ui.source` (the name of a number: "Source 2: Handbook"), `ui.sources`, `ui.sourceOpen`, `ui.sourceMissing`.

## Agent

Each number is a button with the name of its source, the card a dialog with its title. The numbers are not
copied along with the text, and MessageList does not read them out (`data-unspoken`).

## Gotchas

- Ask the model for marks in brackets, `[1]`, and give the sources in that order. A number without a source stays as it was
  written: it is not hidden, because an answer that names a source nobody has is worth knowing.
- Give the passage. A list of titles proves nothing; the sentence somebody can compare does.
- Marks are made in the page after the renderer has drawn. It has to draw its blocks anew when they change
  (`v-html`), as MarkdownView does; single text nodes a template updates in place are not followed. An open card and the focus stay at
  the number in the same place.
- Sources may change under the text, also one that is pushed into the same list: a number takes the new name, and is `[2]` again when its source is gone.
- In a text of your own write it right behind the stop, without a space: `came too late.<Citation :n="1" :source="terms" />`.
- Code, links and what stands under `data-citations="off"` are left alone.
