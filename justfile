# govengers/ui - the collection's own tasks. Target projects get their tasks from templates/.

default:
    @just --list

install:
    bun install

# Everything CI runs, the build with the address of the published site.
ci: check index-check contrast lint template-check screenshots-check test
    DEMO_BASE=/ui/ bun run build

# Type-check every component, page, script and the demo.
check:
    bun run check

# Regenerate INDEX.md from the cards' front matter.
index:
    bun run index

# Fail when INDEX.md is not what the cards say.
index-check:
    bun scripts/index.ts --check

# Measure every text and surface pair of every preset in both themes.
contrast:
    bun run contrast

# The same mechanical rules a target project runs on its pages.
lint:
    bun run lint

# Scaffold templates/project into a temporary target and run its gates there (D61).
template-check:
    bun scripts/template-check.ts

# All tests in four workers, one to three minutes, here and in the remote CI: what one file changes in the document is put back
# before the next one (scripts/test/pristine.ts). While you work, name the folder: bun test ui/Table.
test:
    bun test --parallel=4 --no-isolate --timeout=30000 scripts ui pages demo/src

# The same on New Year's night, on a leap day and when the clocks change (scripts/test/clock.ts): for a change to dates.
test-hours:
    for moment in 2027-01-01T00:07 2028-02-29T23:52 2027-03-28T01:58 2027-10-31T02:30; do TZ=Europe/Berlin TEST_NOW=$moment bun test --parallel=4 --no-isolate --timeout=30000 scripts ui pages demo/src || exit 1; done

# The demonstrator on http://localhost:5173
demo:
    bun run demo

# The published site into demo/dist: the pages, then the files for agents (scripts/site.ts checks them).
build:
    bun run build

# The site as it is published, addresses and answers like GitHub Pages, on http://127.0.0.1:4173/ui/: just site 4180 for another port.
site port="4173":
    DEMO_BASE=/ui/ SITE_URL=http://127.0.0.1:{{ port }}/ui/ bun run build
    bun scripts/site/serve.ts {{ port }}

# Copy pieces from this checkout into a project, or start one: just copy ListPage --as invoice,invoices --to ../app, just copy start ledger --to ../app. Without a name it says all.
copy *args:
    @bun scripts/copy.ts {{ args }}

# Render every component, block and page in the default preset, light and dark, into screenshots/: just screenshots --only=Button for one.
screenshots *args:
    bun scripts/screenshots.ts {{ args }}

# Fail when a demo has no picture in screenshots/.
screenshots-check:
    bun scripts/screenshots.ts --check

# List every control of every demo under 44 by 44 px on a touch screen, both densities (D87). Local, not in CI.
touch-probe *args:
    bun scripts/touch-probe.ts {{args}}

# Read a website into brands/<name>/ (a draft sheet, screenshots): just brand-read acme https://acme.example. Local, uses Chrome.
brand-read name +urls:
    bun scripts/brand/extract.ts {{name}} {{urls}}

# Blend brands/<name>/brand.json with a look: preset, DESIGN.md. just brand acme --look=ledger --blend=brand
brand name *args:
    bun scripts/brand/derive.ts brands/{{name}}/brand.json {{args}}

# What a project needs for a piece: the pieces in the order to copy them, files, packages, messages, tokens: just needs SearchTable.
needs *names:
    @bun scripts/needs.ts {{ names }}

# Pictures of demo pages, with what a picture hides in one line each: just look ui/Button --widths=1280,390 --themes=light,dark --looks=neutral,ledger. Without a page it lists its flags.
look *args:
    @bun scripts/look.ts {{ args }}

# How much the looks differ in structure, not only in colour: just look-distance neutral ledger. Without looks every pair.
look-distance *args:
    @bun scripts/look-distance.ts {{ args }}

# The browser of look, look-distance, screenshots and touch-probe in a container, with the same fonts everywhere: eval "$(just browser)", then just browser stop. macOS on Apple silicon only.
browser *args:
    @bun scripts/browser.ts {{ args }}
