# Stage 01: sources

## Input
What the human gave: a URL, a CI manual (PDF, slides), screenshots, colour codes, a logo.

## Process
1. Name the brand with a neutral slug (`<name>`: lower case, hyphens) and make `brands/<name>/`.
2. Website: `bun scripts/brand/extract.ts <name> <url> [more urls]`. Give it the start page and one
   page people work with (a form, a shop, a portal): a start page alone is mostly pictures. It opens
   each page in Chrome, reads computed styles and writes `evidence.json`, a draft `brand.json` and
   screenshots at 1440 and 390 px.
3. The page refuses or needs a sign-in: do not work around it. Ask the human for screenshots and
   continue as with a document.
4. Document: read every page that shows colour, type, shape or usage rules. Write down hex values as
   printed; convert RGB; for CMYK, Pantone, HKS or RAL without a screen value, ask, since every
   conversion guesses. Note what it forbids ("never orange text").
5. Both: the document decides colours and faces, the website shows how they are used (corners, dark
   header, weight). Where they disagree, list it for stage 02.

## Output
```
brand: <name>   sources: <urls, files>
read: <website n pages | document pages x to y | screenshots>
conflicts: <document says, website does | none>
```

## Completion
Proceed to `02-roles`.
