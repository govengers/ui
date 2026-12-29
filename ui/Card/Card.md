---
name: Card
tier: primitive
group: Surfaces
line: One topic on one surface: title, actions, body, footer; as a whole a link when it has one
intent: [panel, box, tile, link card, clickable card, card, surface, section container, pane]
uses: [Icon]
livewire: false
status: ready
laws: [aesthetic-usability-effect, chunking, law-of-common-region, law-of-pragnanz]
---

# Card

One topic on one surface: a title with what can be done, a body, a footer. The title gives way, never
the actions. With `to` the whole card is a link and the Buttons in it still are Buttons.

## When to use it

- One topic that has to be told apart from its neighbours on the same page.
- A thing that is opened by a press anywhere on it (`to`): a project, a machine, a customer.
- A Table, an ItemList or a Tree with its own title: `flush` lets it reach the edges, and its text begins under the title.

## Use something else when

- Space and a heading are enough: [Page](../Page/Page.md) alone. Most pages need fewer cards than they have.
- One key figure: [StatusTile](../StatusTile/StatusTile.md).
- Names with their values, without a frame: [DescriptionList](../DescriptionList/DescriptionList.md).
- An edit form: [DetailForm](../blocks/DetailForm/DetailForm.md) brings its card with it.
- Content over the page: [Dialog](../Dialog/Dialog.md) or [Sheet](../Sheet/Sheet.md).

## Load

| Read | When | Why |
|------|------|-----|
| this card | always | the contract |
| `Card.vue` | to use it: skim; to change it: read | the behaviour |
| the card of `Icon` | only when changing the sign of a link card | names and sizes |
| `ui/tokens.css` | only when changing the look | the tokens it reads |

Do not load:

| Skip | Why |
|------|-----|
| `Card.demo.vue`, `*.test.ts` | demo and tests are not copied and not needed to use it |
| other pieces | one piece per need |

## Props

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `string` | none | as long as it has to be: it breaks into lines and the actions stay at the first one |
| `description` | `string` | none | under the title, muted: a count, a period, a version |
| `level` | `2 \| 3 \| 4` | `2` | the level of the title among the headings of the page. The size stays |
| `as` | `div \| article \| section` | `div` | the root element; `article` for one of many things that stand for themselves |
| `flush` | `boolean` | `false` | no padding around the body; header and footer keep theirs |
| `to` | `RouteLocationRaw` | none | the whole card is a link, named by the title. A chevron says so: at the end of the line, or behind the title where `actions` stand there |
| `label` | `string` | none | with `to` and without `title`: what the link is called. Without it the whole body is read out as its name, and of a picture alone its `alt` |

## Slots

| Slot | Content |
|------|---------|
| default | the body. `<section>`s next to each other in it get a rule between them |
| `header` | in place of the title, when it is more than words. Bring your own heading; with `to` give `label`, and an Icon `chevron-right`: the card shows none beside a header it does not know |
| `description` | in place of the description, when a part of it is a link: "8 orders are late" |
| `actions` | beside the title: one or two Buttons in `sm`, a Menu, or one Badge |
| `media` | a picture from edge to edge, above everything |
| `footer` | below a rule. Buttons stand at the end; a `<p>` before them stands at the start |

## Recipes

A Table with its sum under the figures. In a card a Table has no frame, no corners and no strong line of its own, there is nothing to switch off:

```vue
<Card title="Open invoices" description="3 open, 1 overdue" flush>
  <template #actions><Button size="sm">New invoice</Button></template>
  <Table :columns="columns" :rows="invoices" row-key="number"><template #total-total>€6,920.95</template></Table>
  <template #footer><p>€5,034.10 came in last week</p><Button size="sm" variant="ghost" to="/invoices">All invoices</Button></template>
</Card>
```

Cards side by side. The look decides whether they stand apart or touch:

```css
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: var(--ui-grid-gap); background: var(--ui-grid-line); }
```

A look decides too whether a card is a box or a section under a rule (`--ui-card-box: 0`), and whether its title stands
above the body or beside it in a margin (`--ui-card-title: beside`), where the titles of a page stand under each other.
Then leave the card the width of the page: under 35rem its title stands above again. Around a card with a height of its own,
whose body scrolls, write `--ui-card-title: above`: beside its title a body is as high as what is in it. The first section
under the tabs of a PageHeader has neither rule nor room above it: the line of the tabs is there already. A card with `to`
stays a box, or is a section as well (`--ui-card-link: section`): then its rule and its chevron take the accent under the pointer.

Panes that touch. All of them stand in one line, or under each other: a cell that stays empty would show the colour of
the line. For three, `100% / 3` and three times 17rem:

```css
.panes { --ui-card-box: 1; --ui-card-link: box; --ui-card-line: transparent; --ui-card-link-line: transparent; --ui-card-shadow: none; --ui-radius-card: 0px;
  display: grid; gap: 1px; padding: 1px; background: var(--ui-border);
  grid-template-columns: repeat(auto-fit, minmax(clamp(100% / 3 - 1px, (51rem - 100%) * 999, 100%), 1fr)); }
```

Loading and empty belong into the body, so the title stays. Around the content the
[Skeleton](../Skeleton/Skeleton.md) says "Loading" to somebody who does not see its bars; beside it nobody would know:

```vue
<Card title="Largest customers">
  <Skeleton :loading="customers.loading.value" shape="row" :count="4">
    <EmptyState v-if="rows.length === 0" kind="all-clear" title="No customers yet" />
    <CustomerRows v-else :rows="rows" />
  </Skeleton>
</Card>
```

## Keys

With `to`: <kbd>Tab</kbd> comes to the title first, then to the actions and the controls in the body,
<kbd>Enter</kbd> opens. The ring is on the whole card, inside its edge, because the whole card is pressed; around a card that is a section without
a box it stands `--ui-space-2` outside, so give it that room where something clips.

## Motion

None but colour: on hover the border gets stronger (as a section: its rule takes the accent), the shadow deeper and the title underlined, on press the ground
darker. The card stays where it is; one that lifts away from the pointer flickers at its edge.

## Agent

Without `to` a card is a region and has no role. Its actions are Buttons and carry `data-action`. With `to`
there is one link whose name is the title, and Buttons beside it: press the link, not the card.

## Gotchas

- There is no clickable card without a link. When a press opens a dialog, put a Button into `actions`;
  a click handler on a `div` cannot be reached with the keyboard.
- With `to`, text in the card cannot be selected: the link lies over it. Links, Buttons, fields and
  everything with a `tabindex` lie above the link, so they work. A card to edit something in is still better without `to`.
- With `to`, nothing around a Button in the body may have a `transform`, `isolation` or a `z-index` of its own: the Button would be
  shut in with it under the link, and a press on it would open the card.
- Below 14rem of width, or when the actions leave the title less than 10.5rem and 55 %, they go under it.
- What leaves a card with `flush` or `media` is cut at its corners. Menus, popovers and dialogs are in the top layer and are not.
  A picture with corners of its own closer to the edge than `--ui-radius-card` takes
  `calc(var(--ui-radius-card) - <distance>)`, so the two curves stay concentric.
- The Buttons in `actions` are not printed; a Badge or a date there is.
- No card in a card. Parts of one topic are `<section>`s in the body.
