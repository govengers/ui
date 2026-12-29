// Pictures of the starter world, files in demo/public: of a customer's place, and of the person one asks for
// there. Generated; neither the places nor the people exist.
const base = (import.meta.env as { BASE_URL?: string } | undefined)?.BASE_URL ?? '/'

/** "Bäckerei Thormählen & Söhne" to "backerei-thormahlen-sohne". */
const file = (text: string): string =>
  text.split(',')[0]!.toLowerCase().replaceAll('ß', 'ss').replaceAll('ı', 'i').normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** The contacts with a face; the others have the names the seed puts together. */
export const contacts: Readonly<Record<string, string>> = {
  'Alpenhütte Gamsblick': 'Alois Brandis', 'Anwaltskanzlei Reimers & Voß': 'Henrike Voß', 'Architekturbüro Querschnitt': 'Mina Kwon', 'Atelier Kieswerk': 'Reto Zwahlen',
  'Atelier Lumière du Nord': 'Solène Marchal', 'Bäckerei Thormählen & Söhne': 'Jörn Thormählen', 'Bakkerij Zonneveld': 'Bram Zonneveld', 'Bar Centrale': 'Davide Marchetti',
  'Bauhütte Nordost eG': 'Timo Albers', 'Birch & Barrow Provisions': 'Dana Ellison', 'Bistro Zum Anker': 'Maike Fokken', 'Boulangerie Mirabelle': 'Camille Weiss',
  'Brouwer & Zoon Koffiehuis': 'Joost Brouwer', 'Buchhandlung Nebensatz': 'Silke Uhlig', 'Café Lindgrün': 'Greta Lührs', 'Eventlocation Speicher 12': 'Daniel Owusu',
  'Fern & Fallow': 'Imogen Hargreave', 'Harrow Lane Bakehouse': 'Sanjay Mehta', 'Hotel Kranichhof': 'Katja Wessels', 'Kafé Strandvägen 9': 'Hedda Lindqvist',
  'Klinikum Auental, Cafeteria': 'Elif Aydın', 'Kontor Deichgraben Coworking': 'Hannes Petersen', 'Restaurant Zwirnerei': 'Luca Bernasconi', 'Rückenwind Radcafé': 'Lars Imhoff',
  'Taller Limonero': 'Inés Llorente',
}

/** Nobody from the house has been there with a camera: the new ones, and a few more. */
export const unseen: ReadonlySet<string> = new Set([
  'Café Lindgrün', 'Osteria Quattro Mani', 'Kletterhalle Überhang', 'The Quarterdeck', 'Steuerkanzlei Baumgarten', 'Volkshochschule Marschland',
  'Tolley Street Studios', 'Traiteur Belle Rive', 'Wren Hill School of Pottery', 'Verkstad 14',
])

export const pictureOf = (customer: string): string | null => (unseen.has(customer) ? null : `${base}places/${file(customer)}.webp`)
export const faceOf = (contact: string): string => `${base}faces/${file(contact)}.webp`
