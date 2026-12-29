// How the letters of the suppliers look: each writes on paper of its own, so a person knows whose bill
// it is before reading a word. Names and addresses are invented, numbers of registers are zeros.
export interface Letterhead {
  /** `letter`: a letter with lines. `form`: boxes with a name in each, as carriers and utilities print them. */
  layout: 'letter' | 'form'
  /** Where the name stands on it. */
  head: 'start' | 'middle' | 'end'
  face: 'serif' | 'sans' | 'grotesk'
  /** The colour it is printed in: the one place in the application where a colour is not a token. */
  ink: string
  name: string
  trade: string
  address: readonly [string, string]
  lang: 'de' | 'en'
  /** What the supplier calls the company. */
  customer: string
  vatId: string
  bank: string
  /** Under the head, above the lines. */
  opens: string
}

const de = { lang: 'de', vatId: 'USt-IdNr. DE 000 000 000', bank: 'IBAN DE00 0000 0000 0000 0000 00' } as const

export const letterheads: Record<string, Letterhead> = {
  eider: { ...de, layout: 'letter', head: 'start', face: 'serif', ink: 'oklch(38% 0.06 245)', name: 'Papierkontor Eider', trade: 'Feine Papiere und Kartons seit 1911', address: ['Am Treidelweg 8', '24768 Rendsburg'], customer: '20418', opens: 'wir haben Ihnen geliefert und berechnen:' },
  varmsund: { layout: 'letter', head: 'middle', face: 'sans', ink: 'oklch(42% 0.07 150)', name: 'Värmsund Bruk', trade: 'Paper mill, est. 1874', address: ['Bruksvägen 1', '680 90 Värmsund, Sweden'], lang: 'en', customer: 'DE-1184', vatId: 'VAT no. SE 0000 0000 0001', bank: 'IBAN SE00 0000 0000 0000 0000 0000', opens: 'Delivered free Kiel, 2 pallets.' },
  lorenz: { ...de, layout: 'letter', head: 'end', face: 'grotesk', ink: 'oklch(25% 0.01 260)', name: 'Farbwerk Lorenz', trade: 'Druckfarben für Buch- und Offsetdruck', address: ['Kesselweg 40', '21031 Hamburg'], customer: 'K 7730', opens: 'für unsere Lieferung berechnen wir Ihnen:' },
  clausen: { ...de, layout: 'letter', head: 'middle', face: 'serif', ink: 'oklch(38% 0.09 30)', name: 'Buchbinderei Clausen', trade: 'Inhaberin Wiebke Clausen', address: ['Mühlenhof 3', '24211 Preetz'], customer: 'Ohlendiek', opens: 'für unsere Arbeiten erlauben wir uns zu berechnen:' },
  packhof: { ...de, layout: 'letter', head: 'start', face: 'sans', ink: 'oklch(35% 0 0)', name: 'Packhof Verwaltungs GmbH', trade: 'Vermietung von Gewerbeflächen', address: ['Am Packhof 1', '24103 Kiel'], customer: 'Einheit 14', opens: 'für die von Ihnen gemieteten Räume berechnen wir:' },
  petersen: { ...de, layout: 'letter', head: 'end', face: 'serif', ink: 'oklch(35% 0.05 280)', name: 'Ines Petersen', trade: 'Steuerberaterin', address: ['Lornsenhof 6', '24105 Kiel'], customer: '318', opens: 'für meine Tätigkeit erlaube ich mir zu berechnen:' },
  setzkasten: { layout: 'letter', head: 'start', face: 'grotesk', ink: 'oklch(45% 0.14 285)', name: 'Setzkasten', trade: 'Layout software for printers', address: ['12 Lower Quay', 'Cork, Ireland'], lang: 'en', customer: 'ohlendiek-druck', vatId: 'VAT no. IE 0000000AA', bank: 'support@setzkasten.example', opens: 'Your subscription:' },
  energie: { ...de, layout: 'form', head: 'start', face: 'sans', ink: 'oklch(42% 0.08 200)', name: 'Energiewerk Holtenau', trade: 'Strom, Gas, Fernwärme', address: ['Schleusenstraße 60', '24159 Kiel'], customer: '7731', opens: 'Abschlagsrechnung, Lieferstelle Färbergasse 14' },
  moewe: { ...de, layout: 'form', head: 'end', face: 'grotesk', ink: 'oklch(48% 0.13 240)', name: 'Kurierdienst Möwe', trade: 'Stadt und Umland, Inhaberin Telse Brodersen', address: ['Werftstraße 19', '24143 Kiel'], customer: '88', opens: 'Fahrten laut Fahrtenbuch' },
  fernspeed: { ...de, layout: 'form', head: 'start', face: 'grotesk', ink: 'oklch(45% 0.16 350)', name: 'fernspeed', trade: 'Internet und Telefon für Betriebe', address: ['Kabelstraße 5', '20539 Hamburg'], customer: '2210', opens: 'Ihre Verbindungen im Abrechnungszeitraum' },
}
