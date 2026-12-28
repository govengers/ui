---
name: ui-brand
description: Derive a project's look from an existing website or a corporate identity document (CI manual, brand guide, style sheet, colour codes) - a preset blended from the brand and the closest govengers/ui look, contrast measured in light and dark, plus a filled DESIGN.md with an implementation plan. Use on "match our website", "use our CI", "brand this app", "derive the design from <url>", "here is the brand guide", "ui-brand".
---

# ui-brand

Entry point for the `derive-brand` workbook (ICM). Do not improvise the procedure here.

1. Locate the collection: `$GOVENGERS_UI`, else `~/github.com/govengers/ui`, else
   `git clone --depth 1 https://github.com/govengers/ui` into a temporary directory. `bun install`
   there once; reading a website needs Chrome.
2. Read `<source>/CLAUDE.md` (the rules), then `<source>/workbooks/derive-brand/CONTEXT.md`.
3. Run its stages in order from `01-sources`. The human confirms the roles (02) and picks the look
   (03); do not skip either because the script printed a result.
4. The run is not done before stage `05-learn` has written its report.
