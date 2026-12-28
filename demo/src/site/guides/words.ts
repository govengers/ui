// What the site says about each look beyond demo/src/looks.ts: its one decision, and when not to take it.
export interface Words {
  /** The structural decision no other look has, one sentence. */
  decision: string
  /** Who it is for in three words, where eight looks stand beside each other as phones. */
  short: string
  /** When another look serves better, with its name. */
  not: { why: string; take: string }
}

export const words: Record<string, Words> = {
  neutral: { short: 'Internal tools, open all day', decision: 'A printed form and a blue pen: one white sheet, its titles in a margin of their own, and blue is what you wrote, what you press and where you are.', not: { why: 'The product has to be remembered by people who see it once.', take: 'soft' } },
  soft: { short: 'Small teams, one thing at a time', decision: 'One block of ink says what is to be done, big round white cards without a line hold the rest, and because Buttons and links are ink too, any colour on the page is a message.', not: { why: 'Tables with many columns are open all day, or charts are the work: the room between things costs rows, and colour is kept for messages.', take: 'neutral' } },
  paper: { short: 'Hospitality, services, documents', decision: 'One warm sheet with a margin: the head of a page stands there and stays while the page scrolls, and teal is the only ink.', not: { why: 'Tables need every column the screen has, or many states have to be told apart at a glance.', take: 'harbour' } },
  slate: { short: 'Consoles, many rows and panes', decision: 'Panes that touch in a housing of blue-grey slate, which comes out below them where a page ends; short rows, and figures in the numerals of the mono.', not: { why: 'People come now and then, or read long texts: it is dense, and nothing in it welcomes them.', take: 'neutral' } },
  ledger: { short: 'Finance, law, administration', decision: 'An account book: what you press has a box, what you write on is a line, the rest stands between rules, and a sum stands over a double one.', not: { why: 'Nothing on it is counted or added up, or it lives from pictures and faces: the rules then part empty sheets.', take: 'orchard' } },
  signal: { short: 'Workshops, warehouses, events', decision: 'A thick line stands around whatever can be pressed and nothing else, yellow says here or press this, and a state is a solid sign.', not: { why: 'People sit in front of it for hours and read text.', take: 'neutral' } },
  harbour: { short: 'Dispatch and monitoring', decision: 'A watch: one navy at the side and along the foot frames the work by day and by night, the area you are in opens to the page, and orange means only that somebody is needed.', not: { why: 'Nothing on it is ever late or waiting: then the watch has nothing to say.', take: 'ledger' } },
  orchard: { short: 'Clubs, communities, shops', decision: 'A plum frame around a warm page with round corners: plum is what you press, leaf green what you chose, and records come with their picture.', not: { why: 'Long tables all day, money or law: the round shapes take room and weight from the figures.', take: 'ledger' } },
}
