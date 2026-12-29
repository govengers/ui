// The other side of the papers. All of them are invented; the test checks that every bank account has
// valid check digits, because a clerk looks at those.
import type { Partner } from './types'

export const partners: Partner[] = [
  {
    id: 'harkemper', name: 'Harkemper Kältetechnik GmbH', short: 'Harkemper', what: 'Refrigeration plants, service, overhaul',
    address: ['Werftstraße 31', '26482 Nordhafen'], phone: '+49 4931 80447-0', email: 'service@harkemper.example',
    register: 'Managing directors Uwe Harkemper, Silke Voss. Nordhafen HRB 11406. VAT DE 214 880 367',
    bank: { name: 'Deichbank Nordhafen', iban: 'DE86 2839 0177 0008 8140 12' }, customerNumber: '20418',
  },
  {
    id: 'quandel', name: 'Quandel Flurförderzeuge GmbH & Co. KG', short: 'Quandel', what: 'Forklifts, lease and workshop',
    address: ['Gewerbering 8', '26506 Brückenfeld'], phone: '+49 4938 7120', email: 'rent@quandel-lifts.example',
    register: 'Brückenfeld HRA 3391, general partner Quandel Verwaltungs GmbH. VAT DE 198 302 774',
    bank: { name: 'Bankhaus Orthmann', iban: 'DE54 2807 1200 0530 4417 60' }, customerNumber: 'V-0077',
  },
  {
    id: 'cityworks', name: 'City Works Brückenfeld', short: 'City Works', what: 'Electricity, gas, water, district heating',
    address: ['Am Umspannwerk 2', '26506 Brückenfeld'], phone: '+49 4938 600-300', email: 'business@cityworks.example',
    register: 'Municipal utility of the town of Brückenfeld. HRB 2275. VAT DE 117 640 258',
    bank: { name: 'Stadtbank Brückenfeld', iban: 'DE21 2807 5510 0000 6003 00' }, customerNumber: '4 000 187',
  },
  {
    id: 'lohrmann', name: 'Lohrmann & Sohn', short: 'Lohrmann', what: 'Electrical installation since 1958',
    address: ['Lindenhof 5', '26489 Ostertor'], phone: '04933 2168', email: 'lohrmann-sohn@ostertor.example',
    register: 'Owner Friedhelm Lohrmann, master electrician. Tax no. 60/127/03385',
    bank: { name: 'Deichbank Nordhafen', iban: 'DE73 2839 0177 0002 1680 00' },
  },
  {
    id: 'eckwardt', name: 'Prüfbüro Eckwardt', short: 'Eckwardt', what: 'Inspection of pressure equipment and lifting gear',
    address: ['Seilerbahn 17', '26482 Nordhafen'], phone: '+49 4931 91860', email: 'report@pruefbuero-eckwardt.example',
    register: 'Dipl.-Ing. Reent Eckwardt, authorised inspector, register no. ZP 0418',
    bank: { name: 'Bankhaus Orthmann', iban: 'DE40 2807 1200 0091 8600 04' },
  },
  {
    id: 'tessmer', name: 'Tessmer Property KG', short: 'Tessmer', what: 'Commercial property',
    address: ['Wallpromenade 3', '26489 Ostertor'], phone: '+49 4933 40180', email: 'kontor@tessmer-property.example',
    register: 'Ostertor HRA 1172. General partner Adelheid Tessmer',
    bank: { name: 'Bankhaus Orthmann', iban: 'DE19 2807 1200 0004 0180 55' },
  },
  {
    id: 'brunnhuber', name: 'Brunnhuber Eiskrem GmbH', short: 'Brunnhuber', what: 'Ice cream maker',
    address: ['Molkereiweg 20', '83739 Irrach'], phone: '+49 8026 7750', email: 'logistik@brunnhuber-eis.example',
    register: 'Managing director Vroni Brunnhuber. HRB 41180. VAT DE 246 019 335',
  },
  { id: 'delwick', name: 'Delwick Bakery', short: 'Delwick', what: 'Frozen dough and pastry', address: ['Mill Lane 4', '26490 Ostertor'], phone: '+49 4933 8856', email: 'office@delwick.example', register: 'Owner Ruth Delwick' },
  { id: 'halvard', name: 'Halvard Mutual', short: 'Halvard', what: 'Insurance for trade and industry', address: ['Kontorhaus 9', '20459 Hamburg'], phone: '+49 40 57704-0', email: 'policy@halvard-mutual.example', register: 'Mutual insurance society. Chair of the board Dr. Solveig Halvard. Hamburg HRB 8830' },
  { id: 'hartig', name: 'Dr. Pauline Hartig', short: 'Dr. Hartig', what: 'Tax adviser', address: ['Neuer Markt 11', '26482 Nordhafen'], phone: '+49 4931 22044', email: 'kanzlei@hartig-tax.example', register: 'Tax adviser, chamber of tax advisers Lower Saxony' },
  { id: 'deichbank', name: 'Deichbank Nordhafen', short: 'Deichbank', what: 'Cooperative bank', address: ['Fischmarkt 1', '26482 Nordhafen'], phone: '+49 4931 700-0', email: 'firmenkunden@deichbank.example', register: 'Registered cooperative, GnR 214' },
  { id: 'port', name: 'Nordhafen Port Authority', short: 'Port Authority', what: 'Quays and port land', address: ['Hafenamt, Kaiplatz 1', '26481 Nordhafen'], phone: '+49 4931 3300', email: 'land@port-nordhafen.example', register: 'Public body of the town of Nordhafen' },
  { id: 'grotjahn', name: 'Grotjahn Estate', short: 'Grotjahn', what: 'Land and halls', address: ['Hof Grotjahn', '26506 Brückenfeld'], phone: '+49 4938 214', register: 'Hinrich Grotjahn' },
  { id: 'brackmann', name: 'Brackmann Recycling', short: 'Brackmann', what: 'Waste and packaging', address: ['Deponieweg 40', '26506 Brückenfeld'], phone: '+49 4938 5511', email: 'dispo@brackmann.example', register: 'Certified waste management company' },
  { id: 'luedemann', name: 'Wachdienst Lüdemann', short: 'Lüdemann', what: 'Guards and alarm control room', address: ['Torstraße 60', '26489 Ostertor'], phone: '+49 4933 1100', email: 'leitstelle@luedemann.example', register: 'Owner Gesa Lüdemann' },
  { id: 'norvik', name: 'Norvik Pallet Pool', short: 'Norvik', what: 'Euro pallets, exchange and repair', address: ['Containerkai 3', '26481 Nordhafen'], phone: '+49 4931 6677', email: 'pool@norvik-pallets.example', register: 'HRB 15520' },
  { id: 'aldenkamp', name: 'Aldenkamp Fish', short: 'Aldenkamp', what: 'Fish wholesale', address: ['Fischmarkt 22', '26482 Nordhafen'], phone: '+49 4931 2280', email: 'disposition@aldenkamp-fish.example', register: 'HRA 2204' },
  { id: 'morvane', name: 'Morvane Berries', short: 'Morvane', what: 'Frozen fruit', address: ['Beerenhof 1', '26899 Rhede'], phone: '+49 4964 9180', email: 'sales@morvane.example', register: 'HRB 9114' },
  { id: 'stellwagen', name: 'Stellwagen Catering', short: 'Stellwagen', what: 'Meals for schools and works canteens', address: ['Kochstraße 12', '26506 Brückenfeld'], phone: '+49 4938 8080', email: 'einkauf@stellwagen.example', register: 'HRB 4712' },
  { id: 'rindorf', name: 'Rindorf Meat', short: 'Rindorf', what: 'Butchery and cutting plant', address: ['Schlachthofstraße 7', '26489 Ostertor'], phone: '+49 4933 6120', email: 'versand@rindorf.example', register: 'HRB 6675' },
  { id: 'ruhnau', name: 'Ruhnau Pharma Logistics', short: 'Ruhnau', what: 'Medicine transport', address: ['Laborallee 5', '28359 Bremen'], phone: '+49 421 55180', email: 'qa@ruhnau-pharma.example', register: 'HRB 30291' },
]

const byId = new Map(partners.map((partner) => [partner.id, partner]))
export function partnerOf(id: string): Partner {
  const partner = byId.get(id)
  if (partner === undefined) throw new Error(`no partner ${id}`)
  return partner
}
