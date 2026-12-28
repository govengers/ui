# Stage 03: blend

## Input
The confirmed `brands/<name>/brand.json`.

## Process
1. `bun scripts/brand/derive.ts brands/<name>/brand.json`. It prints the three closest looks with
   what speaks for and against each, and notes on every colour that could not be used as it is.
2. Choose the look by what the product is for, not by the score alone (`patterns/choosing-a-look.md`,
   "Choose"); `--look=<preset>` takes another one.
3. Choose the blend:
   - `accent`: the brand's colours only. For internal tools, or a brand with a weak CI.
   - `balanced` (default): colours, faces, the middle of both shapes; where one of them is a pill, the brand's. For most products.
   - `brand`: the brand's faces and shape, as far as fields and tables carry them (fields up to 20 px round, cards 28, headings from 400 to
     800; the notes name what was held back). For products customers see next to the website.
   Both are said to the command, and it writes one result, over the last one:
   `bun scripts/brand/derive.ts brands/<name>/brand.json --look=<preset> --blend=<accent|balanced|brand>`.
4. `just demo`, open `/looks`: derived looks come first. Look at light and dark, then open the start
   page, the list and LoginPage in it. Ask: would someone from this company recognise it with the
   logo covered? Is anything loud that people look at all day? Does Delete still look like danger?
5. Fix through the sheet (a role, a shape) and derive again; never edit the preset. Two rounds are
   normal. A look no field can express is a token request (`maintain-collection`).
6. Show the human at most two candidates as screenshots, each with its look and blend, and the notes in plain words. After the pick run
   the command of that one again: what lies in `brands/<name>/` is the last one derived, not the one that was liked.

## Output
```
look: <preset> (<closest|chosen: why>)   blend: <accent|balanced|brand>
notes: <the ones the human must know>
picked by the human: <yes>
```

## Completion
The human picked. Proceed to `04-contract`.
