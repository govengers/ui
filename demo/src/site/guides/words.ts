// What the site says about each look beyond demo/src/looks.ts: its one decision, and when not to take it.
export interface Words {
  /** The structural decision no other look has, one sentence. */
  decision: string
  /** When another look serves better, with its name. */
  not: { why: string; take: string }
}

export const words: Record<string, Words> = {
  neutral: { decision: 'No boxes: a white page held together by rules and space, one figure that leads.', not: { why: 'The product has to be remembered by people who see it once.', take: 'soft' } },
  soft: { decision: 'Large round cards without lines on a grey ground, ink instead of colour, and the current page as a white pill.', not: { why: 'Long tables with many columns are open all day: the round cards cost rows.', take: 'slate' } },
  paper: { decision: 'One sheet: everything lies on the same warm ground, and teal is the only ink beside black.', not: { why: 'Many states have to be told apart at a glance.', take: 'harbour' } },
  slate: { decision: 'Panes that touch with one hairline between them, short rows, figures in the mono face.', not: { why: 'People use it now and then, or on paper: it is dense, and drawn for the dark.', take: 'neutral' } },
  ledger: { decision: 'Ruled paper: lines instead of boxes, square corners, figures and headings in a serif.', not: { why: 'The page lives from pictures and faces, or has to feel quick and playful.', take: 'orchard' } },
  signal: { decision: 'Read from a step away: thick lines around whatever can be pressed, solid heads, condensed bold headings.', not: { why: 'People sit in front of it for hours and read text.', take: 'neutral' } },
  harbour: { decision: 'A watch: the navigation stands in navy, and orange means only that somebody is needed.', not: { why: 'Nothing on it is ever late or waiting: then the watch has nothing to say.', take: 'ledger' } },
  orchard: { decision: 'Warm off-white under round cards, and leaf green for what was chosen.', not: { why: 'Money, law or safety: the roundness takes weight from the figures.', take: 'ledger' } },
}

/** "ledger" is a file name; people read "Ledger". */
export const nameOf = (look: string): string => look.charAt(0).toUpperCase() + look.slice(1)
