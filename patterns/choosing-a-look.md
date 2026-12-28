---
name: Choosing a look
tier: pattern
line: Which look for which product, and the pages and fonts that go with it
intent: [theme, brand, preset, visual style, look, different design, new project look, avoid the same look, variety between projects]
uses: [BrandPanel, LoginPage, Dashboard, FigureDashboard, MosaicDashboard, ListPage, Directory, AppShell]
livewire: false
status: ready
---

# Choosing a look

Every project keeps one look on all its pages (P3), and two projects need not share it. A look is a
preset plus the recipes that suit it. The demo's Looks page (`/looks`) shows them side by side as
live thumbnails, opens each as a whole application (`/app/<preset>/`) and copies the instruction for a
coding agent.

## The looks

| Preset | Suits | AppShell `layout` | BrandPanel pattern | Start page | Main list |
|--------|-------|-------------------|--------------------|------------|-----------|
| `neutral` | Internal tools where nothing should draw attention to itself. | bar | none | Dashboard | ListPage |
| `soft` | Modern products with a black-and-white base and little colour. | sidebar | none | MosaicDashboard | ListPage |
| `paper` | Hospitality and services that want warmth without playfulness. | bar | ruled | Dashboard | ListPage |
| `slate` | Technical products used mostly in dark mode. | bar | contours | Dashboard | ListPage |
| `ledger` | Finance, law and administration: figures first, everything ruled. | top | ruled | FigureDashboard | ListPage |
| `signal` | Workshops, logistics and events, read at arm's length. | tiles | stripes | MosaicDashboard | ListPage |
| `harbour` | Operations and monitoring, open all day. | sidebar | contours | FigureDashboard | ListPage |
| `orchard` | Clubs, communities and consumer products used now and then. | top | seeds | MosaicDashboard | Directory |

## Choose

1. Ask which looks the last projects took and set those aside.
2. From the rest take the one whose "Suits" fits the audience, not the one that looks newest.
3. Take the whole row. Swap a recipe only for a reason in the content: one leading number is a
   `FigureDashboard`, unlike figures a `MosaicDashboard`, equal ones a `Dashboard`; records known by
   name a `Directory`, records compared a `ListPage`.
4. Make it the project's own: the brand's colour into `--ui-accent` (and `--ui-primary`,
   `--ui-nav-current`, `--ui-chrome` where the preset sets them), then `scripts/contrast.ts`.
5. Write preset, pattern, recipes and overrides into `DESIGN.md`. From then on nothing changes per page.

The project has a website or a CI document: `workbooks/derive-brand/` (skill `ui-brand`) does steps 2
to 5 from it, blends the brand with the closest look and writes the `DESIGN.md`.

## What a preset may change

Colours, the sidebar (`--ui-nav*`), the primary Button (`--ui-primary*`), the heading face
(`--ui-font-display`, `--ui-weight-display`), radii (`--ui-radius-button` on its own), line width,
shadows, chart marks (`--ui-chart`), work in progress (`--ui-info*`), how a Table is drawn
(`--ui-table-*`: box or rules, header ground, stripes, row height) and the page header (`--ui-header-*`:
a band, a rule). Where the navigation stands is AppShell's `layout`, set once in `App.vue`. Never the control heights (D84).

## Fonts

The presets name system fonts, so headings differ between a Mac and a Windows machine. A project
that wants the same letters everywhere self-hosts one and overrides `--ui-font-display` (D7).

## Sign-in with a panel

```vue
<LoginPage v-bind="page">
  <template #aside><BrandPanel pattern="ruled"><p class="ui-display">One sentence about the product.</p></BrandPanel></template>
</LoginPage>
```
