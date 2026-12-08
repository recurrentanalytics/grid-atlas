// Chapter 7 data: market roles and their flows, German control areas on a state tile map, European synchronous areas over time.

export type Flow = 'power' | 'money' | 'data';
export interface Actor { id: string; name: string; de: string; x: number; y: number; text: string }
export const ACTORS: Actor[] = [
  { id: 'gen', name: 'Generator', de: 'Erzeuger / Kraftwerksbetreiber', x: 100, y: 280, text: 'Owns and runs power plants, wind farms or solar parks. Sells its output on the exchange or directly to suppliers. Large plants feed into the transmission grid, small ones into distribution grids. Under unbundling rules a generator may not control a transmission operator.' },
  { id: 'tso', name: 'Transmission operator', de: 'Übertragungsnetzbetreiber (ÜNB)', x: 330, y: 280, text: 'Owns and runs the extra-high-voltage grid in its control area and keeps the frequency, buying balancing reserves (chapter 3). Settles the balancing groups in its area. Four in Germany: 50Hertz, Amprion, TenneT and TransnetBW. A natural monopoly, regulated by the Bundesnetzagentur.' },
  { id: 'dso', name: 'Distribution operator', de: 'Verteilnetzbetreiber (VNB)', x: 560, y: 280, text: 'Owns and runs the high-, medium- and low-voltage grid in a region, down to your house connection. Often a subsidiary of a Stadtwerk or of a large utility, legally separated from its supply business. Charges network fees to the supplier, approved by the regulator.' },
  { id: 'cust', name: 'Customer', de: 'Letztverbraucher', x: 790, y: 280, text: 'You. You choose a supplier freely and pay one bill, which contains energy, network charges, metering, taxes and levies. You cannot choose your grid operator: the cable in your street belongs to the local DSO whoever your supplier is.' },
  { id: 'exch', name: 'Power exchange', de: 'Strombörse', x: 215, y: 80, text: 'Matches bids to buy and sell electricity for the next day and within the day. The day-ahead price is set for the whole bidding zone, which for Germany also includes Luxembourg. Much electricity is also traded bilaterally, outside the exchange.' },
  { id: 'brp', name: 'Balance responsible party', de: 'Bilanzkreisverantwortlicher (BKV)', x: 445, y: 80, text: 'Every feed-in and every withdrawal belongs to a balancing group. Its manager must keep it in balance for each quarter hour, by forecasting and trading, and submits schedules to the TSO. Deviations are settled with balancing energy, at a price that can be very high. Suppliers and traders usually act as their own BRP.' },
  { id: 'sup', name: 'Supplier', de: 'Lieferant / Energieversorger', x: 675, y: 80, text: 'Sells you electricity and sends the bill. It buys the energy, pays the DSO\'s network charges and passes on taxes and levies. It owns no wires. Since liberalisation, anyone meeting the legal requirements can supply customers anywhere in Germany.' },
  { id: 'entsoe', name: 'ENTSO-E', de: 'Verband der ÜNB', x: 100, y: 470, text: 'The association of European transmission operators. Drafts the network codes, coordinates operation of the synchronous areas, and publishes the ten-year network development plan and the transparency platform data used by PyPSA-Eur.' },
  { id: 'acer', name: 'ACER', de: 'EU-Regulierungsagentur', x: 330, y: 470, text: 'The EU agency that coordinates the national regulators. Decides on cross-border questions that national regulators cannot settle alone and monitors the internal electricity market.' },
  { id: 'reg', name: 'Regulator', de: 'Bundesnetzagentur (BNetzA)', x: 560, y: 470, text: 'Regulates the monopoly parts of the system. Sets each network operator\'s allowed revenue, approves grid expansion plans, certifies TSO unbundling and supervises the market. Small DSOs operating in one state are regulated by state regulators.' },
  { id: 'mso', name: 'Metering operator', de: 'Messstellenbetreiber (MSB)', x: 790, y: 470, text: 'Installs and reads your meter and sends the values to the DSO and supplier. By default this is the local DSO, but customers may choose another. Smart meter systems are rolled out under the Messstellenbetriebsgesetz.' },
];

export interface Edge { from: string; to: string; flow: Flow; label: string }
export const EDGES: Edge[] = [
  { from: 'gen', to: 'tso', flow: 'power', label: 'feeds in' },
  { from: 'tso', to: 'dso', flow: 'power', label: 'via substations' },
  { from: 'dso', to: 'cust', flow: 'power', label: 'delivers' },
  { from: 'cust', to: 'sup', flow: 'money', label: 'one bill' },
  { from: 'sup', to: 'dso', flow: 'money', label: 'network charges' },
  { from: 'dso', to: 'tso', flow: 'money', label: 'upstream charges' },
  { from: 'sup', to: 'exch', flow: 'money', label: 'buys energy' },
  { from: 'exch', to: 'gen', flow: 'money', label: 'pays generators' },
  { from: 'brp', to: 'tso', flow: 'money', label: 'balancing energy' },
  { from: 'brp', to: 'tso', flow: 'data', label: 'schedules' },
  { from: 'sup', to: 'brp', flow: 'data', label: 'belongs to' },
  { from: 'mso', to: 'dso', flow: 'data', label: 'meter values' },
  { from: 'mso', to: 'sup', flow: 'data', label: 'meter values' },
  { from: 'reg', to: 'dso', flow: 'data', label: 'revenue cap' },
  { from: 'reg', to: 'tso', flow: 'data', label: 'revenue cap' },
  { from: 'acer', to: 'reg', flow: 'data', label: 'coordinates' },
  { from: 'entsoe', to: 'tso', flow: 'data', label: 'network codes' },
];

// ------------------------------------------------------------------ Germany: TSO by state (tile map, simplified)
export type Tso = '50hertz' | 'amprion' | 'tennet' | 'transnetbw';
export const TSOS: Record<Tso, { name: string; color: string; text: string }> = {
  '50hertz': { name: '50Hertz', color: '#4cc38a', text: 'North and east: the former East German states plus Berlin and Hamburg. Belongs mainly to the Belgian grid group Elia; the federal government holds a stake through KfW.' },
  amprion: { name: 'Amprion', color: '#5b9dff', text: 'The west, from Lower Saxony down to the Swiss and Austrian borders, across seven states. Mostly owned by a consortium of institutional investors. Coordinates load and frequency control between the four German control areas.' },
  tennet: { name: 'TenneT', color: '#f0c94a', text: 'A band from the Danish border to the Alps. TenneT Germany belongs to the Dutch state-owned TenneT group, with stakes sold to investors and to the German federal government.' },
  transnetbw: { name: 'TransnetBW', color: '#ff8a5c', text: 'Most of Baden-Württemberg. Majority-owned by the utility EnBW, with stakes held by KfW for the federal government and by a group of investors.' },
};
export interface State { id: string; name: string; c: number; r: number; tso: Tso[] }
export const STATES: State[] = [
  { id: 'SH', name: 'Schleswig-Holstein', c: 2, r: 0, tso: ['tennet'] },
  { id: 'HB', name: 'Bremen', c: 1, r: 1, tso: ['tennet'] },
  { id: 'HH', name: 'Hamburg', c: 2, r: 1, tso: ['50hertz'] },
  { id: 'MV', name: 'Mecklenburg-Vorpommern', c: 3, r: 1, tso: ['50hertz'] },
  { id: 'NW', name: 'North Rhine-Westphalia', c: 0, r: 2, tso: ['amprion', 'tennet'] },
  { id: 'NI', name: 'Lower Saxony', c: 1, r: 2, tso: ['tennet', 'amprion'] },
  { id: 'ST', name: 'Saxony-Anhalt', c: 2, r: 2, tso: ['50hertz'] },
  { id: 'BB', name: 'Brandenburg', c: 3, r: 2, tso: ['50hertz'] },
  { id: 'BE', name: 'Berlin', c: 4, r: 2, tso: ['50hertz'] },
  { id: 'RP', name: 'Rhineland-Palatinate', c: 0, r: 3, tso: ['amprion'] },
  { id: 'HE', name: 'Hesse', c: 1, r: 3, tso: ['tennet', 'amprion'] },
  { id: 'TH', name: 'Thuringia', c: 2, r: 3, tso: ['50hertz'] },
  { id: 'SN', name: 'Saxony', c: 3, r: 3, tso: ['50hertz'] },
  { id: 'SL', name: 'Saarland', c: 0, r: 4, tso: ['amprion'] },
  { id: 'BW', name: 'Baden-Württemberg', c: 1, r: 4, tso: ['transnetbw', 'amprion'] },
  { id: 'BY', name: 'Bavaria', c: 2, r: 4, tso: ['tennet', 'amprion'] },
];

// ------------------------------------------------------------------ Europe: synchronous areas over time (tile map)
export type Area = 'ce' | 'nordic' | 'gb' | 'irl' | 'ips' | 'iso';
export const AREAS: Record<Area, { name: string; color: string }> = {
  ce: { name: 'Continental Europe', color: '#5b9dff' },
  nordic: { name: 'Nordic', color: '#4cc38a' },
  gb: { name: 'Great Britain', color: '#b48cf2' },
  irl: { name: 'Ireland and Northern Ireland', color: '#f0c94a' },
  ips: { name: 'IPS/UPS (Russia and neighbours)', color: '#ff8a5c' },
  iso: { name: 'Isolated system', color: '#6b7a8e' },
};
export const ERAS = ['until March 2022', 'March 2022 to February 2025', 'since February 2025'];
export interface Country { id: string; name: string; c: number; r: number; area: Area | Area[]; model: boolean }
const CE: Area = 'ce';
export const COUNTRIES: Country[] = [
  { id: 'IS', name: 'Iceland', c: 0, r: 0, area: 'iso', model: false },
  { id: 'NO', name: 'Norway', c: 5, r: 0, area: 'nordic', model: true },
  { id: 'SE', name: 'Sweden', c: 6, r: 0, area: 'nordic', model: true },
  { id: 'FI', name: 'Finland', c: 7, r: 0, area: 'nordic', model: true },
  { id: 'NI', name: 'Northern Ireland', c: 1, r: 1, area: 'irl', model: true },
  { id: 'GB', name: 'Great Britain', c: 2, r: 1, area: 'gb', model: true },
  { id: 'DK1', name: 'Denmark West (Jutland, Funen)', c: 4, r: 1, area: CE, model: true },
  { id: 'DK2', name: 'Denmark East (Zealand)', c: 5, r: 1, area: 'nordic', model: true },
  { id: 'EE', name: 'Estonia', c: 7, r: 1, area: ['ips', 'ips', CE], model: true },
  { id: 'RU', name: 'Russia', c: 8, r: 1, area: 'ips', model: false },
  { id: 'IE', name: 'Ireland', c: 1, r: 2, area: 'irl', model: true },
  { id: 'NL', name: 'Netherlands', c: 3, r: 2, area: CE, model: true },
  { id: 'DE', name: 'Germany', c: 4, r: 2, area: CE, model: true },
  { id: 'PL', name: 'Poland', c: 5, r: 2, area: CE, model: true },
  { id: 'LT', name: 'Lithuania', c: 6, r: 2, area: ['ips', 'ips', CE], model: true },
  { id: 'LV', name: 'Latvia', c: 7, r: 2, area: ['ips', 'ips', CE], model: true },
  { id: 'BE', name: 'Belgium', c: 2, r: 3, area: CE, model: true },
  { id: 'LU', name: 'Luxembourg', c: 3, r: 3, area: CE, model: true },
  { id: 'CZ', name: 'Czechia', c: 4, r: 3, area: CE, model: true },
  { id: 'SK', name: 'Slovakia', c: 5, r: 3, area: CE, model: true },
  { id: 'UA', name: 'Ukraine', c: 6, r: 3, area: ['ips', CE, CE], model: false },
  { id: 'BY', name: 'Belarus', c: 7, r: 3, area: 'ips', model: false },
  { id: 'FR', name: 'France', c: 2, r: 4, area: CE, model: true },
  { id: 'CH', name: 'Switzerland', c: 3, r: 4, area: CE, model: true },
  { id: 'AT', name: 'Austria', c: 4, r: 4, area: CE, model: true },
  { id: 'HU', name: 'Hungary', c: 5, r: 4, area: CE, model: true },
  { id: 'RO', name: 'Romania', c: 6, r: 4, area: CE, model: true },
  { id: 'MD', name: 'Moldova', c: 7, r: 4, area: ['ips', CE, CE], model: false },
  { id: 'PT', name: 'Portugal', c: 0, r: 5, area: CE, model: true },
  { id: 'ES', name: 'Spain', c: 1, r: 5, area: CE, model: true },
  { id: 'IT', name: 'Italy', c: 3, r: 5, area: CE, model: true },
  { id: 'SI', name: 'Slovenia', c: 4, r: 5, area: CE, model: true },
  { id: 'HR', name: 'Croatia', c: 5, r: 5, area: CE, model: true },
  { id: 'RS', name: 'Serbia', c: 6, r: 5, area: CE, model: true },
  { id: 'BG', name: 'Bulgaria', c: 7, r: 5, area: CE, model: true },
  { id: 'BA', name: 'Bosnia and Herzegovina', c: 4, r: 6, area: CE, model: true },
  { id: 'ME', name: 'Montenegro', c: 5, r: 6, area: CE, model: true },
  { id: 'XK', name: 'Kosovo', c: 6, r: 6, area: CE, model: true },
  { id: 'MK', name: 'North Macedonia', c: 7, r: 6, area: CE, model: true },
  { id: 'TR', name: 'Türkiye', c: 8, r: 6, area: CE, model: false },
  { id: 'AL', name: 'Albania', c: 5, r: 7, area: CE, model: true },
  { id: 'GR', name: 'Greece', c: 6, r: 7, area: CE, model: true },
  { id: 'CY', name: 'Cyprus', c: 8, r: 7, area: 'iso', model: false },
];
export const areaOf = (c: Country, era: number): Area => (Array.isArray(c.area) ? c.area[era] : c.area);

/** HVDC links between tiles: well-known interconnectors, named, no capacities. */
export const DC_LINKS: [string, string, string][] = [
  ['NO', 'DE', 'NordLink'], ['NO', 'NL', 'NorNed'], ['NO', 'GB', 'North Sea Link'], ['NO', 'DK1', 'Skagerrak'],
  ['SE', 'DE', 'Baltic Cable'], ['SE', 'LT', 'NordBalt'], ['SE', 'PL', 'SwePol'], ['SE', 'DK1', 'Konti-Skan'],
  ['FI', 'EE', 'EstLink'], ['DK2', 'DE', 'Kontek'], ['DK1', 'DK2', 'Great Belt link'],
  ['GB', 'FR', 'IFA'], ['GB', 'NL', 'BritNed'], ['GB', 'BE', 'Nemo Link'], ['GB', 'DK1', 'Viking Link'],
  ['GB', 'NI', 'Moyle'], ['GB', 'IE', 'East-West'],
];

// ------------------------------------------------------------------ explorer state
export type WhoMode = 'roles' | 'germany' | 'europe';
export interface WhoState { mode: WhoMode; flow: Flow; actor: string | null; state: string | null; era: number; country: string | null; dc: boolean }
export const WHO_DEFAULTS: WhoState = { mode: 'roles', flow: 'power', actor: null, state: null, era: 2, country: null, dc: true };
export const WHO_PRESETS: Record<string, (s: WhoState) => WhoState> = {
  roles: (s) => ({ ...s, mode: 'roles', flow: 'power', actor: null }),
  unbundling: (s) => ({ ...s, mode: 'roles', flow: 'power', actor: 'tso' }),
  germany: (s) => ({ ...s, mode: 'germany', state: null }),
  dso: (s) => ({ ...s, mode: 'roles', flow: 'money', actor: 'dso' }),
  balance: (s) => ({ ...s, mode: 'roles', flow: 'data', actor: 'brp' }),
  money: (s) => ({ ...s, mode: 'roles', flow: 'money', actor: 'cust' }),
  regulator: (s) => ({ ...s, mode: 'roles', flow: 'data', actor: 'reg' }),
  europe: (s) => ({ ...s, mode: 'europe', era: 2, country: null, dc: true }),
  before: (s) => ({ ...s, mode: 'europe', era: 0, country: null }),
};
