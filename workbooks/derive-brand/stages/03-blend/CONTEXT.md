# Stage 03: blend

## Input
The confirmed `brands/<name>/brand.json`.

## Process
1. `bun scripts/brand/derive.ts brands/<name>/brand.json`. It prints the three closest looks with
   what speaks for and against each, and notes on every colour that could not be used as it is.
2. Choose the look by what the product is for, not by the score alone (`patterns/choosing-a-look.md`,
   "Suits"); `--look=<preset>` takes another one.
3. Choose the blend:
   - `accent`: the brand's colours only. For internal tools, or a brand with a weak CI.
   - `balanced` (default): colours, faces, the middle of both shapes. For most products.
   - `brand`: the brand's faces and shape as they are. For products customers see next to the website.
4. `just demo`, open `/looks`: derived looks come first. Look at light and dark, then open the start
   page, the list and LoginPage in it. Ask: would someone from this company recognise it with the
   logo covered? Is anything loud that people look at all day? Does Delete still look like danger?
5. Fix through the sheet (a role, a shape) and derive again; never edit the preset. Two rounds are
   normal. A look no field can express is a token request (`maintain-collection`).
6. Show the human at most two candidates as screenshots, with the notes in plain words.

## Output
```
look: <preset> (<closest|chosen: why>)   blend: <accent|balanced|brand>
notes: <the ones the human must know>
picked by the human: <yes>
```

## Completion
The human picked. Proceed to `04-contract`.
