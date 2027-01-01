/**
 * Where a trip's destination is on the world map. Nothing is looked up online: destinations are matched against the
 * list below (cities, regions, islands and countries people travel to), so what you type never leaves the device.
 * A destination that is not in the list can be placed by hand (Trip.place), see the travel map in Settings.
 * Names are matched without accents, case or punctuation, as whole words: "Weekend in Lisbon 2027" finds Lisbon;
 * the longest name wins ("New York" before "York").
 */
export interface Place { lat: number; lon: number }

// name;other name | latitude | longitude  (city center, or the middle of a region / country)
const RAW = `
Paris|48.86|2.35
London|51.51|-0.13
Rome;Roma|41.90|12.50
Madrid|40.42|-3.70
Barcelona|41.39|2.17
Lisbon;Lisboa|38.72|-9.14
Porto;Oporto|41.15|-8.61
Berlin|52.52|13.40
Munich;Muenchen;München|48.14|11.58
Hamburg|53.55|9.99
Cologne;Koeln;Köln|50.94|6.96
Frankfurt|50.11|8.68
Vienna;Wien|48.21|16.37
Salzburg|47.80|13.04
Prague;Praha|50.08|14.44
Budapest|47.50|19.04
Warsaw;Warszawa|52.23|21.01
Krakow;Kraków;Cracow|50.06|19.94
Amsterdam|52.37|4.90
Rotterdam|51.92|4.48
Brussels;Bruxelles|50.85|4.35
Bruges;Brugge|51.21|3.22
Copenhagen;Kobenhavn;København|55.68|12.57
Stockholm|59.33|18.07
Oslo|59.91|10.75
Bergen|60.39|5.32
Helsinki|60.17|24.94
Reykjavik;Reykjavík|64.15|-21.94
Dublin|53.35|-6.26
Edinburgh|55.95|-3.19
Glasgow|55.86|-4.25
Manchester|53.48|-2.24
Zurich;Zürich|47.38|8.54
Geneva;Geneve;Genève|46.20|6.14
Bern;Berne|46.95|7.45
Lucerne;Luzern|47.05|8.31
Milan;Milano|45.46|9.19
Venice;Venezia|45.44|12.32
Florence;Firenze|43.77|11.26
Naples;Napoli|40.85|14.27
Turin;Torino|45.07|7.69
Bologna|44.49|11.34
Palermo|38.12|13.36
Lyon|45.76|4.84
Marseille|43.30|5.37
Nice|43.70|7.27
Bordeaux|44.84|-0.58
Seville;Sevilla|37.39|-5.98
Valencia|39.47|-0.38
Granada|37.18|-3.60
Malaga;Málaga|36.72|-4.42
Mallorca;Majorca|39.62|2.99
Ibiza|38.91|1.43
Tenerife|28.29|-16.63
Gran Canaria|27.96|-15.60
Canary Islands;Canaries|28.30|-16.00
Madeira|32.65|-16.91
Azores|37.74|-25.67
Athens;Athina;Athína|37.98|23.73
Santorini|36.39|25.46
Crete|35.24|24.81
Mykonos|37.45|25.33
Istanbul|41.01|28.98
Dubrovnik|42.65|18.09
Split|43.51|16.44
Zagreb|45.81|15.98
Ljubljana|46.06|14.51
Belgrade;Beograd|44.79|20.45
Sarajevo|43.86|18.41
Sofia|42.70|23.32
Bucharest;Bucuresti|44.43|26.10
Tallinn|59.44|24.75
Riga|56.95|24.11
Vilnius|54.69|25.28
Kyiv;Kiev|50.45|30.52
Moscow;Moskva|55.76|37.62
Saint Petersburg;St Petersburg;Sankt Petersburg|59.93|30.34
Malta;Valletta|35.90|14.51
Cyprus|35.13|33.43
Tromso;Tromsø|69.65|18.96
Lofoten|68.21|13.60
Faroe Islands|62.01|-6.77
Cairo|30.04|31.24
Luxor|25.69|32.64
Marrakech;Marrakesh|31.63|-8.01
Casablanca|33.57|-7.59
Fes;Fez|34.03|-5.00
Tunis|36.81|10.18
Tangier|35.77|-5.80
Cape Town;Kapstadt|-33.92|18.42
Johannesburg|-26.20|28.05
Kruger|-23.99|31.55
Nairobi|-1.29|36.82
Zanzibar|-6.17|39.20
Serengeti|-2.33|34.83
Arusha|-3.39|36.68
Kilimanjaro|-3.07|37.35
Dakar|14.72|-17.47
Accra|5.60|-0.19
Lagos|6.52|3.38
Addis Ababa|9.03|38.74
Kigali|-1.95|30.06
Victoria Falls|-17.92|25.86
Windhoek|-22.56|17.08
Mauritius|-20.35|57.55
Seychelles|-4.68|55.49
Madagascar|-18.77|46.87
Dubai|25.20|55.27
Abu Dhabi|24.45|54.38
Doha|25.29|51.53
Muscat;Oman|23.59|58.41
Jerusalem|31.77|35.22
Tel Aviv|32.09|34.78
Amman;Jordan|31.95|35.93
Petra|30.33|35.44
Beirut|33.89|35.50
Tehran|35.69|51.39
Tbilisi;Georgia|41.72|44.79
Yerevan;Armenia|40.18|44.51
Baku|40.41|49.87
Delhi;New Delhi|28.61|77.21
Mumbai;Bombay|19.08|72.88
Jaipur|26.91|75.79
Agra|27.18|78.02
Goa|15.30|74.12
Kerala|10.85|76.27
Kathmandu|27.72|85.32
Colombo|6.93|79.86
Sri Lanka|7.87|80.77
Maldives|4.18|73.51
Bangkok|13.76|100.50
Phuket|7.88|98.39
Chiang Mai|18.79|98.98
Krabi|8.09|98.91
Koh Samui|9.51|100.06
Hanoi|21.03|105.85
Ho Chi Minh City;Saigon|10.82|106.63
Da Nang|16.05|108.21
Siem Reap;Angkor|13.36|103.86
Phnom Penh|11.56|104.93
Luang Prabang|19.89|102.13
Kuala Lumpur|3.14|101.69
Singapore|1.35|103.82
Bali|-8.41|115.19
Jakarta|-6.21|106.85
Yogyakarta|-7.80|110.36
Manila|14.60|120.98
Cebu|10.32|123.89
Palawan|9.84|118.74
Hong Kong|22.32|114.17
Macau;Macao|22.20|113.54
Taipei;Taiwan|25.03|121.57
Shanghai|31.23|121.47
Beijing;Peking|39.90|116.41
Xian;Xi an|34.34|108.94
Chengdu|30.57|104.07
Guangzhou|23.13|113.26
Seoul|37.57|126.98
Busan|35.18|129.08
Jeju|33.50|126.53
Tokyo|35.68|139.69
Kyoto|35.01|135.77
Osaka|34.69|135.50
Hiroshima|34.39|132.45
Nara|34.69|135.80
Hokkaido;Sapporo|43.06|141.35
Okinawa|26.21|127.68
Ulaanbaatar;Mongolia|47.89|106.91
Tashkent;Uzbekistan|41.30|69.24
Samarkand|39.65|66.96
Sydney|-33.87|151.21
Melbourne|-37.81|144.96
Brisbane|-27.47|153.03
Perth|-31.95|115.86
Cairns|-16.92|145.77
Uluru;Ayers Rock|-25.34|131.04
Tasmania;Hobart|-42.88|147.33
Auckland|-36.85|174.76
Wellington|-41.29|174.78
Queenstown|-45.03|168.66
Christchurch|-43.53|172.64
Fiji|-17.71|178.07
Tahiti;Bora Bora|-17.65|-149.43
Honolulu;Oahu|21.31|-157.86
Maui|20.80|-156.33
Hawaii|19.90|-155.58
New York;New York City;NYC|40.71|-74.01
Boston|42.36|-71.06
Washington;Washington DC|38.91|-77.04
Philadelphia|39.95|-75.17
Miami|25.76|-80.19
Orlando|28.54|-81.38
New Orleans|29.95|-90.07
Nashville|36.16|-86.78
Chicago|41.88|-87.63
Austin|30.27|-97.74
Houston|29.76|-95.37
Dallas|32.78|-96.80
Denver|39.74|-104.99
Las Vegas|36.17|-115.14
Los Angeles|34.05|-118.24
San Diego|32.72|-117.16
San Francisco|37.77|-122.42
Seattle|47.61|-122.33
Portland|45.52|-122.68
Yellowstone|44.43|-110.59
Grand Canyon|36.11|-112.11
Yosemite|37.87|-119.54
Alaska;Anchorage|61.22|-149.90
Vancouver|49.28|-123.12
Banff|51.18|-115.57
Calgary|51.05|-114.07
Toronto|43.65|-79.38
Montreal;Montréal|45.50|-73.57
Quebec;Québec|46.81|-71.21
Mexico City|19.43|-99.13
Cancun;Cancún|21.16|-86.85
Tulum|20.21|-87.47
Oaxaca|17.07|-96.73
Havana;La Habana|23.11|-82.37
Cuba|21.52|-77.78
Jamaica;Kingston|18.11|-77.30
Punta Cana;Dominican Republic|18.58|-68.40
Puerto Rico;San Juan|18.47|-66.11
Bahamas;Nassau|25.04|-77.35
Costa Rica;San Jose|9.93|-84.08
Panama City;Panama|8.98|-79.52
Guatemala;Antigua Guatemala|14.56|-90.73
Belize|17.25|-88.77
Bogota;Bogotá|4.71|-74.07
Cartagena|10.39|-75.48
Medellin;Medellín|6.24|-75.58
Quito;Ecuador|-0.18|-78.47
Galapagos;Galápagos|-0.74|-90.31
Lima;Peru|-12.05|-77.04
Cusco;Cuzco;Machu Picchu|-13.52|-71.97
La Paz;Bolivia|-16.49|-68.12
Santiago;Chile|-33.45|-70.67
Santiago de Compostela|42.88|-8.54
Patagonia|-50.34|-72.26
Buenos Aires;Argentina|-34.60|-58.38
Mendoza|-32.89|-68.84
Montevideo;Uruguay|-34.90|-56.16
Rio de Janeiro;Rio|-22.91|-43.17
Sao Paulo;São Paulo|-23.55|-46.63
Salvador;Bahia|-12.97|-38.50
Iguazu;Iguazú|-25.69|-54.44
Amazon;Manaus|-3.12|-60.02
Easter Island;Rapa Nui|-27.11|-109.35
Antarctica|-77.85|166.67
Germany;Deutschland|51.17|10.45
France;Frankreich|46.23|2.21
Italy;Italien;Italia|41.87|12.57
Spain;Spanien;España|40.46|-3.75
Portugal|39.40|-8.22
United Kingdom;UK;Great Britain;England|52.50|-1.50
Scotland;Schottland|56.49|-4.20
Wales|52.13|-3.78
Ireland;Irland|53.41|-8.24
Netherlands;Holland;Niederlande|52.13|5.29
Belgium;Belgien|50.50|4.47
Switzerland;Schweiz;Suisse|46.82|8.23
Austria;Oesterreich;Österreich|47.52|14.55
Czech Republic;Czechia;Tschechien|49.82|15.47
Poland;Polen|51.92|19.15
Hungary;Ungarn|47.16|19.50
Greece;Griechenland|39.07|21.82
Turkey;Turkiye;Türkiye;Türkei|38.96|35.24
Croatia;Kroatien|45.10|15.20
Slovenia;Slowenien|46.15|14.99
Serbia|44.02|21.01
Bulgaria;Bulgarien|42.73|25.49
Romania;Rumänien|45.94|24.97
Denmark;Dänemark|56.26|9.50
Sweden;Schweden|60.13|18.64
Norway;Norwegen|60.47|8.47
Finland;Finnland|61.92|25.75
Iceland;Island|64.96|-19.02
Estonia|58.60|25.01
Latvia|56.88|24.60
Lithuania|55.17|23.88
Ukraine|48.38|31.17
Russia|61.52|105.32
Morocco;Marokko|31.79|-7.09
Egypt;Ägypten|26.82|30.80
Tunisia|33.89|9.54
South Africa;Südafrika|-30.56|22.94
Kenya|-0.02|37.91
Tanzania|-6.37|34.89
Namibia|-22.96|18.49
Botswana|-22.33|24.68
Uganda|1.37|32.29
Rwanda|-1.94|29.87
Ethiopia|9.15|40.49
Ghana|7.95|-1.02
Senegal|14.50|-14.45
United Arab Emirates;UAE;Emirates|23.42|53.85
Saudi Arabia|23.89|45.08
Qatar|25.35|51.18
Israel|31.05|34.85
Lebanon|33.85|35.86
Iran|32.43|53.69
India;Indien|20.59|78.96
Nepal|28.39|84.12
Thailand|15.87|100.99
Vietnam|14.06|108.28
Cambodia|12.57|104.99
Laos|19.86|102.50
Malaysia|4.21|101.98
Indonesia;Indonesien|-0.79|113.92
Philippines;Philippinen|12.88|121.77
China|35.86|104.20
Japan|36.20|138.25
South Korea;Korea|35.91|127.77
Australia;Australien|-25.27|133.78
New Zealand;Neuseeland|-40.90|174.89
United States;USA|39.83|-98.58
Canada;Kanada|56.13|-106.35
Mexico;Mexiko|23.63|-102.55
Brazil;Brasilien|-14.24|-51.93
Colombia;Kolumbien|4.57|-74.30
Peru|-9.19|-75.02
Chile|-35.68|-71.54
`

export const foldName = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

interface Entry { name: string; words: string[]; place: Place }
const INDEX: Entry[] = RAW.trim().split('\n').flatMap((line) => {
  const [names, lat, lon] = line.split('|')
  return names.split(';').map((n) => ({ name: foldName(n), words: foldName(n).split(' '), place: { lat: +lat, lon: +lon } }))
}).filter((e) => e.name).sort((a, b) => b.words.length - a.words.length || b.name.length - a.name.length)

/** Every name the list knows (used to check that each has a currency). */
export const PLACE_NAMES: readonly string[] = INDEX.map((e) => e.name)

/** The place a destination text refers to, or null when it is not in the list (it can then be placed by hand). */
export function resolvePlace(destination: string): Place | null {
  const text = ` ${foldName(destination)} `
  if (text.trim() === '') return null
  for (const e of INDEX) if (text.includes(` ${e.name} `)) return { ...e.place }
  return null
}

/** The place of a trip on the travel map: the one set by hand, otherwise the one its destination name stands for. */
export const tripPlace = (t: { destination: string; place?: unknown }): Place | null => (isValidPlace(t.place) ? { lat: t.place.lat, lon: t.place.lon } : resolvePlace(t.destination))

export const isValidPlace = (p: unknown): p is Place => {
  const o = p as Partial<Place> | null
  return !!o && typeof o.lat === 'number' && typeof o.lon === 'number' && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180 && Number.isFinite(o.lat + o.lon)
}
