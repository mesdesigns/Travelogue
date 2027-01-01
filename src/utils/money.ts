/**
 * Prices of activities and ideas. The currency follows where the trip goes: the destination text is matched against the names
 * below (same rules as utils/places.ts: no accents or case, whole words, the longest name wins). Nothing is looked up online.
 * A price keeps the currency it was entered in, so renaming a trip never changes what something cost.
 */
import { foldName } from '@/utils/places'

// currency | countries, regions and cities that use it
const RAW = `
EUR|germany;deutschland;berlin;munich;muenchen;münchen;hamburg;cologne;koeln;köln;frankfurt;france;frankreich;paris;lyon;marseille;nice;bordeaux;italy;italien;italia;rome;roma;milan;milano;venice;venezia;florence;firenze;naples;napoli;turin;torino;bologna;palermo;spain;spanien;españa;madrid;barcelona;seville;sevilla;valencia;granada;malaga;mallorca;majorca;ibiza;tenerife;gran canaria;canary islands;canaries;santiago de compostela;portugal;lisbon;lisboa;porto;oporto;madeira;azores;netherlands;holland;niederlande;amsterdam;rotterdam;belgium;belgien;brussels;bruxelles;bruges;brugge;austria;oesterreich;österreich;vienna;wien;salzburg;ireland;irland;dublin;greece;griechenland;athens;athina;santorini;crete;mykonos;malta;valletta;cyprus;finland;finnland;helsinki;estonia;tallinn;latvia;riga;lithuania;vilnius;slovenia;slowenien;ljubljana;slovakia;bratislava;croatia;kroatien;dubrovnik;split;zagreb;bulgaria;bulgarien;sofia;luxembourg;luxemburg;monaco;montenegro;kosovo;andorra
GBP|united kingdom;uk;great britain;england;scotland;schottland;wales;northern ireland;london;edinburgh;glasgow;manchester
CHF|switzerland;schweiz;suisse;zurich;zürich;geneva;geneve;bern;berne;lucerne;luzern;liechtenstein
USD|united states;usa;new york;new york city;nyc;boston;washington;washington dc;philadelphia;miami;orlando;new orleans;nashville;chicago;austin;houston;dallas;denver;las vegas;los angeles;san diego;san francisco;seattle;portland;long island;yellowstone;grand canyon;yosemite;alaska;anchorage;hawaii;honolulu;oahu;maui;puerto rico;san juan;ecuador;quito;galapagos;panama;panama city;cambodia;siem reap;angkor;phnom penh;victoria falls;antarctica
CAD|canada;kanada;vancouver;banff;calgary;toronto;montreal;quebec
MXN|mexico;mexiko;mexico city;cancun;tulum;oaxaca
JPY|japan;tokyo;kyoto;osaka;hiroshima;nara;hokkaido;sapporo;okinawa
CNY|china;shanghai;beijing;peking;xian;xi an;chengdu;guangzhou
HKD|hong kong
MOP|macau;macao
TWD|taiwan;taipei
KRW|south korea;korea;seoul;busan;jeju
INR|india;indien;delhi;new delhi;mumbai;bombay;jaipur;agra;goa;kerala
IDR|indonesia;indonesien;bali;jakarta;yogyakarta
THB|thailand;bangkok;phuket;chiang mai;krabi;koh samui
VND|vietnam;hanoi;ho chi minh city;saigon;da nang
MYR|malaysia;kuala lumpur
SGD|singapore
PHP|philippines;philippinen;manila;cebu;palawan
LAK|laos;luang prabang
NPR|nepal;kathmandu
LKR|sri lanka;colombo
MVR|maldives
MNT|mongolia;ulaanbaatar
UZS|uzbekistan;tashkent;samarkand
AUD|australia;australien;sydney;melbourne;brisbane;perth;cairns;uluru;ayers rock;tasmania;hobart
NZD|new zealand;neuseeland;auckland;wellington;queenstown;christchurch
FJD|fiji
XPF|tahiti;bora bora
BRL|brazil;brasilien;rio;rio de janeiro;sao paulo;salvador;bahia;iguazu;amazon;manaus
ARS|argentina;buenos aires;mendoza;patagonia
CLP|chile;santiago;easter island;rapa nui
COP|colombia;kolumbien;bogota;cartagena;medellin
PEN|peru;lima;cusco;cuzco;machu picchu
BOB|bolivia;la paz
UYU|uruguay;montevideo
CRC|costa rica;san jose
GTQ|guatemala;antigua guatemala
BZD|belize
CUP|cuba;havana;la habana
JMD|jamaica;kingston
DOP|dominican republic;punta cana
BSD|bahamas;nassau
SEK|sweden;schweden;stockholm
NOK|norway;norwegen;oslo;bergen;tromso;tromsø;lofoten
DKK|denmark;dänemark;copenhagen;kobenhavn;københavn;faroe islands
ISK|iceland;island;reykjavik
PLN|poland;polen;warsaw;warszawa;krakow;cracow
CZK|czech republic;czechia;tschechien;prague;praha
HUF|hungary;ungarn;budapest
RON|romania;rumänien;bucharest;bucuresti
RSD|serbia;belgrade;beograd
BAM|bosnia;sarajevo
UAH|ukraine;kyiv;kiev
RUB|russia;moscow;moskva;saint petersburg;st petersburg;sankt petersburg
TRY|turkey;turkiye;türkei;istanbul
GEL|georgia;tbilisi
AMD|armenia;yerevan
AZN|azerbaijan;baku
AED|united arab emirates;uae;emirates;dubai;abu dhabi
SAR|saudi arabia
QAR|qatar;doha
OMR|oman;muscat
JOD|jordan;amman;petra
ILS|israel;jerusalem;tel aviv
LBP|lebanon;beirut
IRR|iran;tehran
EGP|egypt;ägypten;cairo;luxor
MAD|morocco;marokko;marrakech;marrakesh;casablanca;fes;fez;tangier
TND|tunisia;tunis
ZAR|south africa;südafrika;cape town;kapstadt;johannesburg;kruger
KES|kenya;nairobi
TZS|tanzania;zanzibar;serengeti;arusha;kilimanjaro
UGX|uganda
RWF|rwanda;kigali
ETB|ethiopia;addis ababa
GHS|ghana;accra
NGN|nigeria;lagos
XOF|senegal;dakar
NAD|namibia;windhoek
BWP|botswana
MUR|mauritius
SCR|seychelles
MGA|madagascar
`

const INDEX = RAW.trim().split('\n')
  .flatMap((line) => { const [code, names] = line.split('|'); return names.split(';').map((n) => ({ code, name: foldName(n) })) })
  .sort((a, b) => b.name.split(' ').length - a.name.split(' ').length || b.name.length - a.name.length)

/** Every currency that can be picked, most used first. */
export const CURRENCIES: readonly string[] = [...new Set(['EUR', 'USD', 'GBP', 'JPY', 'CHF', ...RAW.trim().split('\n').map((l) => l.split('|')[0])])]

/** The currency a destination text refers to, or null when the place is not known. */
export function currencyForDestination(destination: string): string | null {
  const text = ` ${foldName(destination)} `
  return INDEX.find((e) => text.includes(` ${e.name} `))?.code ?? null
}

/** What a new price starts with: the destination's currency, else the one last used on this trip, else euro. */
export function tripCurrency(trip: { destination: string; activities: { currency?: string }[] }): string {
  return currencyForDestination(trip.destination) ?? [...trip.activities].reverse().find((a) => a.currency)?.currency ?? 'EUR'
}

export const MAX_PRICE = 1e12
export const isCurrencyCode = (c: unknown): c is string => typeof c === 'string' && /^[A-Z]{3}$/.test(c)
export const isPrice = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MAX_PRICE

/** The price fields of an activity or idea, ready to spread: both or neither. */
export function priceFields(o: { price?: unknown; currency?: unknown }): { price?: number; currency?: string } {
  return isPrice(o.price) && isCurrencyCode(o.currency) ? { price: o.price, currency: o.currency } : {}
}

/**
 * Reads what someone typed: "12", "12,50", "1.200,50", "¥1,200". A single separator followed by exactly three digits
 * counts as thousands. Returns null for empty input and NaN for anything that is not an amount.
 */
export function parsePrice(input: string): number | null {
  let s = input.replace(/[\s'’\u00a0]|\p{Sc}/gu, '')
  if (!s) return input.trim() ? NaN : null
  if (!/^\d*(?:[.,]\d*)*$/.test(s) || !/\d/.test(s)) return NaN
  const seps = s.match(/[.,]/g) ?? []
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','))
  const thousandsOnly = seps.length > 0 && new Set(seps).size === 1 && (seps.length > 1 || /^[1-9]\d{0,2}[.,]\d{3}$/.test(s))
  if (thousandsOnly) s = s.replace(/[.,]/g, '')
  else if (last >= 0) s = `${s.slice(0, last).replace(/[.,]/g, '')}.${s.slice(last + 1)}`
  const n = Math.round(Number(s) * 100) / 100
  return isPrice(n) ? n : NaN
}

/** "€12.50", "¥1,200". Empty when there is no price. */
export function formatPrice(o: { price?: number; currency?: string }, locale?: string): string {
  const { price, currency } = priceFields(o)
  if (price === undefined || !currency) return ''
  const whole = Number.isInteger(price)
  return new Intl.NumberFormat(locale, { style: 'currency', currency, ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) }).format(price)
}

/** What a list of things costs together. Currencies are never converted: "¥3,200 + €10". Empty when nothing has a price. */
export function formatTotal(list: readonly { price?: number; currency?: string }[], locale?: string): string {
  const sums = new Map<string, number>()
  for (const item of list) {
    const { price, currency } = priceFields(item)
    if (price !== undefined && currency) sums.set(currency, (sums.get(currency) ?? 0) + Math.round(price * 100))
  }
  return [...sums].map(([currency, cents]) => formatPrice({ price: cents / 100, currency }, locale)).join(' + ')
}
