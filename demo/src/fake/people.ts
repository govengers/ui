// Who the starter world is about: the roastery's articles, its people and its ninety customers.
// Written by hand, invented, and each customer is there for a reason: the regulars order in a
// rhythm, others now and then, a few are new, on hold over an unpaid order, or gone.

import type { UserRole } from './data'

/** Article number, name, net price in EUR, VAT in percent (coffee 7, everything else 19). */
export const articles = {
  HB: ['HB-1000', 'House blend, 1 kg', 17.9, 7],
  ES: ['ES-1000', 'Espresso Nero, 1 kg', 19.4, 7],
  EB: ['EB-1000', 'Espresso Bruno, 1 kg', 21.3, 7],
  GU: ['GU-1000', 'Ethiopia Guji, 1 kg', 26.8, 7],
  HU: ['HU-1000', 'Colombia Huila, 1 kg', 23.6, 7],
  DC: ['DC-1000', 'Decaf Peru, 1 kg', 22.9, 7],
  FI: ['FI-0250', 'Filter roast, 250 g', 6.35, 7],
  OT: ['OT-0601', 'Oat drink, 6 x 1 l', 11.7, 19],
  PF: ['PF-1000', 'Paper filters, pack of 1,000', 14.5, 19],
  CU: ['CU-0200', 'Cups 200 ml, pack of 1,000', 68, 19],
  CL: ['CL-0100', 'Machine cleaner, 100 tablets', 12.85, 19],
  GR: ['GR-0001', 'Grinder service on site', 145, 19],
} as const satisfies Record<string, readonly [string, string, number, 7 | 19]>
export type Article = keyof typeof articles

export const company = { name: 'Ostermoor Coffee', email: 'orders@ostermoor.example' }

/** The first one is signed in. */
export const people: readonly [name: string, role: UserRole][] = [
  ['Ada Winterfeld', 'admin'], ['Jonas Behrendt', 'admin'], ['Mirela Popescu', 'member'], ['Tom Aldous', 'member'],
  ['Linnea Dahlgren', 'member'], ['Aleksandra Wiśniewska-Kowalczyk', 'member'], ['Yusuf Demirci', 'member'], ['Bo Li', 'member'],
]

export interface Client {
  name: string
  city: string
  postalCode: string
  country: string
  tags?: readonly string[]
}
/** A regular: a basket (article, typical quantity) every so many days. */
export interface Regular extends Client {
  every: 7 | 14 | 28
  basket: readonly [Article, number][]
}
/** A customer with a story the note tells. */
export interface Noted extends Client {
  note: string
}

const regular = (name: string, country: string, postalCode: string, city: string, every: Regular['every'], basket: Regular['basket'], tags: readonly string[] = []): Regular => ({ name, country, postalCode, city, every, basket, tags })
const noted = (name: string, country: string, postalCode: string, city: string, note: string, tags: readonly string[] = []): Noted => ({ name, country, postalCode, city, note, tags })

export const regulars: readonly Regular[] = [
  regular('Hotel Kranichhof', 'DE', '21335', 'Lüneburg', 7, [['HB', 18], ['ES', 12], ['OT', 10]], ['rental machine', 'priority']),
  regular('Klinikum Auental, Cafeteria', 'DE', '97070', 'Würzburg', 7, [['HB', 26], ['DC', 8], ['CU', 1]], ['public sector', 'priority']),
  regular('Bäckerei Thormählen & Söhne', 'DE', '24103', 'Kiel', 7, [['ES', 14], ['HB', 9], ['OT', 6]], ['early delivery']),
  regular('Kaffeehaus Ringelblum', 'AT', '1070', 'Wien', 14, [['EB', 22], ['GU', 8], ['HU', 6]], ['priority']),
  regular('Brouwer & Zoon Koffiehuis', 'NL', '3512', 'Utrecht', 14, [['ES', 20], ['GU', 6], ['FI', 24]], ['reseller']),
  regular('Kontor Deichgraben Coworking', 'DE', '20459', 'Hamburg', 14, [['HB', 16], ['DC', 4], ['OT', 12]], ['rental machine']),
  regular('Rückenwind Radcafé', 'DE', '48143', 'Münster', 14, [['EB', 15], ['OT', 8], ['CL', 1]], ['rental machine', 'events']),
  regular('Fern & Fallow', 'GB', 'BS1 4QA', 'Bristol', 14, [['GU', 14], ['HU', 10], ['FI', 18]], ['reseller', 'own label']),
  regular('Boulangerie Mirabelle', 'FR', '67000', 'Strasbourg', 14, [['ES', 18], ['HB', 8]], ['early delivery']),
  regular('Restaurant Zwirnerei', 'CH', '9000', 'St. Gallen', 28, [['EB', 24], ['DC', 6]], ['priority']),
  regular('Pension Abendrot', 'DE', '96047', 'Bamberg', 28, [['HB', 12], ['OT', 4], ['PF', 1]], ['rental machine']),
  regular('Buchhandlung Nebensatz', 'DE', '50667', 'Köln', 28, [['FI', 48], ['HU', 6]], ['reseller']),
  regular('Hofladen Meierkamp', 'DE', '28195', 'Bremen', 28, [['FI', 36], ['HB', 10]], ['reseller']),
  regular('Kafé Strandvägen 9', 'SE', '413 01', 'Göteborg', 28, [['GU', 16], ['HU', 12], ['CU', 1]], ['events']),
  regular('Taller Limonero', 'ES', '46001', 'Valencia', 28, [['ES', 26], ['CL', 2]], ['rental machine']),
]

/** They order between once and five times a year. */
export const occasionals: readonly Client[] = ([
  ['Anwaltskanzlei Reimers & Voß', 'DE', '20354', 'Hamburg'], ['Architekturbüro Querschnitt', 'DE', '04109', 'Leipzig'], ['Bauhütte Nordost eG', 'DE', '18055', 'Rostock'], ['Bistro Zum Anker', 'DE', '26721', 'Emden'],
  ['Bürgerhaus Lindental', 'DE', '51149', 'Köln'], ['Druckerei Falzbein', 'DE', '34117', 'Kassel'], ['Eisdiele Pinguino', 'DE', '88045', 'Friedrichshafen'], ['Fährhaus Elsfleth', 'DE', '26931', 'Elsfleth'],
  ['Feinkost Harms', 'DE', '21682', 'Stade'], ['Filmtheater Astra-Nord', 'DE', '23552', 'Lübeck'], ['Gartencafé Holunder', 'DE', '79098', 'Freiburg'], ['Goldschmiede Tauber', 'DE', '91541', 'Rothenburg'],
  ['Jugendherberge Steinwarder', 'DE', '20457', 'Hamburg'], ['Kanuverein Obere Havel', 'DE', '16798', 'Fürstenberg'], ['Kita Wirbelwind e. V.', 'DE', '10437', 'Berlin'], ['Landgasthof Weißer Hirsch', 'DE', '72250', 'Freudenstadt'],
  ['Möbelwerkstatt Gröning', 'DE', '32756', 'Detmold'], ['Musikschule Dreiklang', 'DE', '99084', 'Erfurt'], ['Physiotherapie am Wall', 'DE', '28203', 'Bremen'], ['Reederei Holtgrefe', 'DE', '26382', 'Wilhelmshaven'],
  ['Rösterfreunde Eimsbüttel', 'DE', '20259', 'Hamburg'], ['Segelschule Fördewind', 'DE', '24937', 'Flensburg'], ['Spedition Hülsmann GmbH & Co. KG', 'DE', '49074', 'Osnabrück'], ['Stadtbibliothek Wersten', 'DE', '40589', 'Düsseldorf'],
  ['Tanzstudio Pas de Deux', 'DE', '70173', 'Stuttgart'], ['Teestube Kluntje', 'DE', '26506', 'Norden'], ['Tierarztpraxis Dr. Ellerbrock', 'DE', '48231', 'Warendorf'], ['Weingut Rebental', 'DE', '67346', 'Speyer'],
  ['Alpenhütte Gamsblick', 'AT', '6020', 'Innsbruck'], ['Buchbinderei Leimtopf', 'AT', '8010', 'Graz'], ['Gasthaus Mühlviertler Eck', 'AT', '4020', 'Linz'],
  ['Atelier Kieswerk', 'CH', '4051', 'Basel'], ['Velowerkstatt Aare', 'CH', '3011', 'Bern'],
  ['Atelier Lumière du Nord', 'FR', '59000', 'Lille'], ['Café des Tisserands', 'FR', '69001', 'Lyon'], ['Librairie Page Blanche', 'FR', '44000', 'Nantes'],
  ['Bakkerij Zonneveld', 'NL', '9712', 'Groningen'], ['Fietspunt Oost', 'NL', '1093', 'Amsterdam'], ['Hotel De Zilveren Reiger', 'NL', '4331', 'Middelburg'],
  ['Harrow Lane Bakehouse', 'GB', 'M1 2JN', 'Manchester'], ['Kittiwake Guest House', 'GB', 'YO22 4JT', 'Whitby'], ['Mabel & Finch', 'GB', 'EH1 1TF', 'Edinburgh'], ['Tolley Street Studios', 'GB', 'E8 4QN', 'London'], ['Wren Hill School of Pottery', 'GB', 'LS1 5AS', 'Leeds'],
  ['Birch & Barrow Provisions', 'US', '04101', 'Portland, ME'], ['Three Herons Inn', 'US', '05401', 'Burlington, VT'],
  ['Konditori Björken', 'SE', '753 10', 'Uppsala'], ['Verkstad 14', 'SE', '211 20', 'Malmö'],
  ['Librería Entrelíneas', 'ES', '41001', 'Sevilla'], ['Panadería Santa Eulària', 'ES', '08001', 'Barcelona'],
  ['Bottega del Ponte', 'IT', '37121', 'Verona'], ['Pensione Tre Pini', 'IT', '34121', 'Trieste'],
] as const).map(([name, country, postalCode, city]) => ({ name, country, postalCode, city }))

/** Days since they signed up, and what happens next. */
export const newcomers: readonly (Noted & { days: number })[] = [
  { ...noted('Café Lindgrün', 'DE', '04229', 'Leipzig', 'Sample box is on its way.', ['sample box']), days: 1 },
  { ...noted('Osteria Quattro Mani', 'IT', '39100', 'Bolzano', 'Sample box delivered, wants to taste with the kitchen first.', ['sample box']), days: 4 },
  { ...noted('Kletterhalle Überhang', 'DE', '01099', 'Dresden', 'Opens in three weeks, first order comes with the bar.', ['sample box']), days: 7 },
  { ...noted('The Quarterdeck', 'GB', 'PL1 2NX', 'Plymouth', 'Asked for a price list for 40 kg a month.', ['priority']), days: 9 },
  { ...noted('Steuerkanzlei Baumgarten', 'DE', '55116', 'Mainz', 'Machine from the rental pool arrives next week.', ['rental machine']), days: 13 },
  { ...noted('Volkshochschule Marschland', 'DE', '25813', 'Husum', 'Waits for the budget of the new year.', ['public sector']), days: 18 },
]

/** On hold: the last order is unpaid. Days since it was placed. */
export const onHold: readonly (Noted & { days: number })[] = [
  { ...noted('Gasthof Zur Linde', 'DE', '37073', 'Göttingen', 'Two reminders sent, pays in January.'), days: 41 },
  { ...noted('Eventlocation Speicher 12', 'DE', '39104', 'Magdeburg', 'Disputes the freight, Mirela is on it.', ['events']), days: 33 },
  { ...noted('Kombüse am Fischmarkt', 'DE', '22767', 'Hamburg', 'New owner, bank details are being checked.'), days: 58 },
  { ...noted('Bar Centrale', 'IT', '16121', 'Genova', 'Transfer came back twice.'), days: 47 },
  { ...noted('Café Sixpence', 'GB', 'CT1 2HX', 'Canterbury', 'Customs papers missing, order stands at the border.'), days: 29 },
  { ...noted('Hostel Gleis 4', 'DE', '90443', 'Nürnberg', 'Third reminder sent, no new orders until it is paid.', ['early delivery']), days: 76 },
]

/** Gone: months since the last order, and why. */
export const left: readonly (Noted & { months: number })[] = [
  { ...noted('Traiteur Belle Rive', 'FR', '74000', 'Annecy', 'Closed in the summer.'), months: 6 },
  { ...noted('Kantine Prüfstand 3', 'DE', '38100', 'Braunschweig', 'The canteen moved to a caterer.', ['rental machine']), months: 5 },
  { ...noted('Nachtcafé Morgengrauen', 'DE', '44135', 'Dortmund', 'Lease ended.'), months: 8 },
  { ...noted('Teatro Piccolo Bar', 'CH', '6900', 'Lugano', 'Buys from a roaster in town now.'), months: 7 },
  { ...noted('Lunchroom De Brug', 'NL', '3011', 'Rotterdam', 'Merged with another branch.'), months: 9 },
  { ...noted('Sporthotel Tannenblick', 'AT', '5020', 'Salzburg', 'Machine contract with another supplier.', ['rental machine']), months: 5 },
  { ...noted('Bäckerei Krume & Korn', 'DE', '99423', 'Weimar', 'Retired, no successor.'), months: 10 },
  { ...noted('Smithy Row Deli', 'GB', 'NG1 2BP', 'Nottingham', 'Stopped after the freight went up.'), months: 6 },
  { ...noted('Café Kamelie', 'DE', '01067', 'Dresden', 'Renovation, wants to come back in spring.'), months: 5 },
  { ...noted('Kiosk Seebrücke', 'DE', '18609', 'Binz', 'Seasonal, did not reopen.'), months: 4 },
  { ...noted('Granja Dos Molinos', 'ES', '28004', 'Madrid', 'Roasts its own now.'), months: 11 },
]

const german = {
  first: ['Anke', 'Birte', 'Carsten', 'Dirk', 'Elif', 'Frauke', 'Gesa', 'Hannes', 'Ilka', 'Jörn', 'Katja', 'Lars', 'Maike', 'Nils', 'Oke', 'Petra', 'Ralf', 'Silke', 'Timo', 'Wiebke'],
  last: ['Albers', 'Brandis', 'Clausen', 'Dierks', 'Ehlers', 'Fokken', 'Gerdes', 'Hinrichs', 'Imhoff', 'Janssen', 'Kruse', 'Lührs', 'Mertens', 'Nissen', 'Oltmanns', 'Petersen', 'Rademacher', 'Siebert', 'Tietjen', 'Uhlig', 'Wessels'],
  street: ['Lange Straße', 'Am Markt', 'Bahnhofstraße', 'Mühlenweg', 'Hafenstraße', 'Lindenallee', 'Kirchgasse', 'Am alten Zollhaus', 'Gartenstraße', 'Brückenstraße'],
}
/** Names and streets a contact is put together from, by country. */
export const locals: Record<string, { first: readonly string[]; last: readonly string[]; street: readonly string[] }> = {
  DE: german,
  AT: { ...german, street: ['Mariengasse', 'Neubaugasse', 'Hauptplatz', 'Bachgasse'] },
  CH: { ...german, street: ['Spisergasse', 'Kramgasse', 'Rheinweg', 'Via Nassa'] },
  FR: { first: ['Aurélie', 'Benoît', 'Camille', 'Étienne', 'Solène'], last: ['Marchal', 'Pichon', 'Rousselet', 'Vasseur', 'Weiss'], street: ['Rue des Tisserands', 'Quai des Bateliers', 'Place du Marché', 'Rue de la Fontaine'] },
  NL: { first: ['Anouk', 'Bram', 'Femke', 'Joost', 'Maartje'], last: ['Brouwer', 'de Wit', 'Kuipers', 'Verbeek', 'Zijlstra'], street: ['Oudegracht', 'Voorstraat', 'Molenweg', 'Kanaaldijk'] },
  GB: { first: ['Alice', 'Callum', 'Imogen', 'Owen', 'Priya', 'Ruth'], last: ['Ashdown', 'Birch', 'Hargreave', 'Okafor', 'Pemberton', 'Whitlock'], street: ['Harbour Road', 'King Street', 'Mill Lane', 'Station Road'] },
  US: { first: ['Dana', 'Marcus'], last: ['Ellison', 'Pruitt'], street: ['Commercial Street', 'Church Street'] },
  SE: { first: ['Astrid', 'Gustav', 'Hedda', 'Nils'], last: ['Ekman', 'Lindqvist', 'Sandberg', 'Öberg'], street: ['Strandvägen', 'Kungsgatan', 'Hamngatan'] },
  ES: { first: ['Álvaro', 'Inés', 'Marta', 'Rubén'], last: ['Cabrera', 'Ferrer', 'Llorente', 'Soler'], street: ['Calle Mayor', 'Carrer del Mar', 'Plaza Nueva'] },
  IT: { first: ['Chiara', 'Davide', 'Elisa', 'Matteo'], last: ['Bassi', 'Conti', 'Marchetti', 'Zanella'], street: ['Via Roma', 'Corso Cavour', 'Piazza Vecchia'] },
}

/**
 * Numbers nobody can be called on: the ones the regulators of these countries keep free for films and books.
 * The other countries have none, and nobody has asked those customers yet.
 */
const fictitious: Record<string, (index: number) => string> = {
  DE: (index) => `+49 171 39200 ${String(index).padStart(2, '0')}`,
  FR: (index) => `+33 6 39 98 ${String(10 + index)} ${String((index * 7) % 100).padStart(2, '0')}`,
  GB: (index) => `+44 7700 900${String(100 + index)}`,
  SE: (index) => `+46 70 174 06 ${String(5 + index).padStart(2, '0')}`,
  US: (index) => `+1 207 555 01${String(index).padStart(2, '0')}`,
}
export const phoneOf = (country: string, index: number): string => fictitious[country]?.(index) ?? ''
