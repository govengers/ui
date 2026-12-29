# Stage 02: roles

## Input
The sources block; `brands/<name>/brand.json` (a draft, or yours to write from a document);
`page*.png`.

## Process
1. Look at the screenshots, then at the draft, and correct it. The usual mistakes of a count:
   - a consent layer, chat widget, partner badge or campaign colour taken for the brand;
   - the call-to-action colour taken for the primary while the brand is the colour of the logo;
   - `nav` from a header that is transparent over a picture;
   - a heading size or weight made for one hero.
2. Fill the sheet. Only `name`, `sources` and `colours.primary` are required; leave out what the
   sources do not say, the look then decides.

   ```json
   {
     "name": "example",
     "sources": ["CI manual 2025, pages 4 to 9", "https://example.com (28.12.2026)"],
     "colours": { "primary": "#f07d00", "secondary": "#00525e", "ink": "#12303a", "ground": "#eef4f4", "nav": "#00525e" },
     "type": { "display": { "family": "Barlow Condensed", "category": "condensed", "weight": 700 }, "body": { "family": "Source Sans 3", "category": "sans" } },
     "shape": { "button": 4, "control": 4, "card": 6, "line": 1, "shadow": "none" },
     "words": ["direct", "dependable", "quick"],
     "product": "Dispatchers plan the day's tours."
   }
   ```
   `category` is `sans`, `serif`, `rounded`, `condensed` or `mono`; a radius of 999 is a pill;
   `shadow` is `none`, `soft` or `strong`; `ground` is light, a dark header is `nav`.
3. Show the human the roles in one message, each with where it was seen, and ask only: is the
   primary right, is the secondary a brand colour, may the faces be used in an application, and what
   stage 01 found in conflict. `product` and `words` too when no source has them.

## Output
```
primary <hex> (<where>), secondary <hex|none>, ink, ground, nav
faces: <display>, <body>, licence: <yes|to check>
confirmed by the human: <yes|open points>
```

## Completion
The human confirmed or named corrections. Proceed to `03-blend`.
