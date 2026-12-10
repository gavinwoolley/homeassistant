// Santa Tracker - Business Text "After Content Ready". No datasource or external libraries.
if (window.__santaTrackerCleanup) { try { window.__santaTrackerCleanup(); } catch (e) {} }
const root = context.element.querySelector('.santa-root');
if (!root) { throw new Error('Santa Tracker root element was not found.'); }

const G = (context && context.grafana) || {};
const S = window.__santaTrackerState || (window.__santaTrackerState = {
  mode: 'live', speed: 600, simT: null, follow: true, snow: true, units: null, view: null, adding: false
});
const LS = {
  get(k, d) { try { const v = localStorage.getItem('santa-tracker:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('santa-tracker:' + k, JSON.stringify(v)); } catch (e) {} }
};
try {
  const qt = new URLSearchParams(window.location.search).get('santa-time');
  if (qt && S.urlTime !== qt) { const v = Date.parse(qt); if (!isNaN(v)) { S.urlTime = qt; S.mode = 'replay'; S.simT = v; S.speed = 60; } }
} catch (e) {}
function defaultUnits() {
  const lang = navigator.language || 'en-GB';
  let region = (lang.split(/[-_]/)[1] || '').toUpperCase();
  try { if (!region && Intl.Locale) region = new Intl.Locale(lang).maximize().region || ''; } catch (e) {}
  return ['GB', 'US', 'LR', 'MM', 'PR', 'GU', 'VI', 'AS', 'MP', 'IM', 'JE', 'GG'].includes(region) ? 'mi' : 'km';
}
if (S.units === null) { S.units = LS.get('units', defaultUnits()); S.snow = LS.get('snow', true); }

const LAND_B64 = '__LAND__';
const LW = 720, LH = 360;
if (!window.__santaLand || !window.__santaLand.iceFlat) {
  const bin = atob(LAND_B64); const a = new Uint8Array(LW * LH);
  for (let i = 0; i < LW * LH; i++) a[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  const dots = {}, ice = {}, iceFlat = {};
  for (const s of [1, 2, 3, 4, 6, 8]) {
    const out = [], io = [], fo = [];
    for (let j = 0; j + s <= LH; j += s) for (let i = 0; i + s <= LW; i += s) {
      let n = 0;
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) n += a[(j + y) * LW + i + x];
      const lo = -180 + (i + s / 2) * 0.5, la = 90 - (j + s / 2) * 0.5;
      if (s <= 2 ? n > 0 : n * 2 >= s * s) out.push(lo, la);
      else if (la >= 80 + 2 * Math.sin(lo * Math.PI / 60)) {
        fo.push(lo, la);
        if ((i / s) % Math.max(1, Math.round(0.7 / Math.cos(la * Math.PI / 180))) === 0) io.push(lo, la);
      }
    }
    dots[s] = new Float32Array(out); ice[s] = new Float32Array(io); iceFlat[s] = new Float32Array(fo);
  }
  const glow = document.createElement('canvas'); glow.width = LW; glow.height = LH;
  const gx = glow.getContext('2d'); const img = gx.createImageData(LW, LH);
  for (let i = 0; i < LW * LH; i++) { if (a[i]) { img.data[i * 4] = 120; img.data[i * 4 + 1] = 170; img.data[i * 4 + 2] = 230; img.data[i * 4 + 3] = 255; } }
  gx.putImageData(img, 0, 0);
  window.__santaLand = { dots, ice, iceFlat, glow };
}
const LAND = window.__santaLand;

// [name, country, lat, lon, December UTC offset, metro population (millions)]
const CITIES = [
  ['Kiritimati', 'Kiribati', 1.87, -157.4, 14, 0.007],
  ['Chatham Islands', 'New Zealand', -43.95, -176.56, 13.75, 0.0006],
  ['Apia', 'Samoa', -13.83, -171.76, 13, 0.04], ['Nukuʻalofa', 'Tonga', -21.14, -175.2, 13, 0.03],
  ['Fakaofo', 'Tokelau', -9.38, -171.22, 13, 0.0005], ['Auckland', 'New Zealand', -36.85, 174.76, 13, 1.7],
  ['Wellington', 'New Zealand', -41.29, 174.78, 13, 0.42], ['Christchurch', 'New Zealand', -43.53, 172.64, 13, 0.4],
  ['Queenstown', 'New Zealand', -45.03, 168.66, 13, 0.03], ['McMurdo Station', 'Antarctica', -77.85, 166.67, 13, 0.001],
  ['Suva', 'Fiji', -18.14, 178.44, 12, 0.19], ['Funafuti', 'Tuvalu', -8.52, 179.2, 12, 0.007],
  ['Tarawa', 'Kiribati', 1.45, 173.0, 12, 0.06], ['Majuro', 'Marshall Islands', 7.09, 171.38, 12, 0.03],
  ['Norfolk Island', 'Australia', -29.03, 167.95, 12, 0.002], ['Petropavlovsk-Kamchatsky', 'Russia', 53.02, 158.65, 12, 0.18],
  ['Nouméa', 'New Caledonia', -22.27, 166.46, 11, 0.18], ['Port Vila', 'Vanuatu', -17.73, 168.32, 11, 0.05],
  ['Honiara', 'Solomon Islands', -9.43, 159.95, 11, 0.08], ['Magadan', 'Russia', 59.56, 150.8, 11, 0.09],
  ['Sydney', 'Australia', -33.87, 151.21, 11, 5.4], ['Canberra', 'Australia', -35.28, 149.13, 11, 0.47],
  ['Melbourne', 'Australia', -37.81, 144.96, 11, 5.2], ['Hobart', 'Australia', -42.88, 147.33, 11, 0.25],
  ['Adelaide', 'Australia', -34.93, 138.6, 10.5, 1.4],
  ['Brisbane', 'Australia', -27.47, 153.03, 10, 2.6], ['Cairns', 'Australia', -16.92, 145.77, 10, 0.16],
  ['Port Moresby', 'Papua New Guinea', -9.44, 147.18, 10, 0.4], ['Hagåtña', 'Guam', 13.48, 144.75, 10, 0.17],
  ['Vladivostok', 'Russia', 43.12, 131.89, 10, 0.6],
  ['Darwin', 'Australia', -12.46, 130.84, 9.5, 0.15],
  ['Tokyo', 'Japan', 35.68, 139.69, 9, 37.0], ['Sapporo', 'Japan', 43.06, 141.35, 9, 2.6], ['Osaka', 'Japan', 34.69, 135.5, 9, 19.0],
  ['Seoul', 'South Korea', 37.57, 126.98, 9, 25.5], ['Busan', 'South Korea', 35.18, 129.08, 9, 3.4],
  ['Pyongyang', 'North Korea', 39.04, 125.76, 9, 3.1], ['Yakutsk', 'Russia', 62.03, 129.73, 9, 0.36],
  ['Koror', 'Palau', 7.34, 134.48, 9, 0.01], ['Jayapura', 'Indonesia', -2.53, 140.72, 9, 0.4], ['Dili', 'Timor-Leste', -8.56, 125.57, 9, 0.28],
  ['Taipei', 'Taiwan', 25.03, 121.57, 8, 7.0], ['Manila', 'Philippines', 14.6, 120.98, 8, 14.0], ['Shanghai', 'China', 31.23, 121.47, 8, 29.0],
  ['Beijing', 'China', 39.9, 116.4, 8, 22.0], ['Hong Kong', 'China', 22.32, 114.17, 8, 7.5], ['Guangzhou', 'China', 23.13, 113.26, 8, 19.0],
  ['Perth', 'Australia', -31.95, 115.86, 8, 2.2], ['Denpasar', 'Indonesia', -8.65, 115.22, 8, 0.9], ['Ulaanbaatar', 'Mongolia', 47.89, 106.91, 8, 1.6],
  ['Chengdu', 'China', 30.57, 104.07, 8, 16.0], ['Singapore', 'Singapore', 1.35, 103.82, 8, 6.0], ['Kuala Lumpur', 'Malaysia', 3.14, 101.69, 8, 8.6],
  ['Lhasa', 'China', 29.65, 91.1, 8, 0.9],
  ['Jakarta', 'Indonesia', -6.21, 106.85, 7, 34.0], ['Hanoi', 'Vietnam', 21.03, 105.85, 7, 8.5], ['Ho Chi Minh City', 'Vietnam', 10.82, 106.63, 7, 9.3],
  ['Phnom Penh', 'Cambodia', 11.56, 104.93, 7, 2.3], ['Vientiane', 'Laos', 17.97, 102.63, 7, 1.0], ['Bangkok', 'Thailand', 13.76, 100.5, 7, 11.0],
  ['Novosibirsk', 'Russia', 55.01, 82.93, 7, 1.6],
  ['Yangon', 'Myanmar', 16.84, 96.17, 6.5, 5.6],
  ['Dhaka', 'Bangladesh', 23.81, 90.41, 6, 23.0], ['Thimphu', 'Bhutan', 27.47, 89.64, 6, 0.12],
  ['Kathmandu', 'Nepal', 27.72, 85.32, 5.75, 1.5],
  ['Kolkata', 'India', 22.57, 88.36, 5.5, 15.0], ['Chennai', 'India', 13.08, 80.27, 5.5, 11.5], ['Bengaluru', 'India', 12.97, 77.59, 5.5, 13.5],
  ['Delhi', 'India', 28.61, 77.21, 5.5, 33.0], ['Colombo', 'Sri Lanka', 6.93, 79.86, 5.5, 2.4], ['Mumbai', 'India', 19.08, 72.88, 5.5, 21.0],
  ['Almaty', 'Kazakhstan', 43.24, 76.89, 5, 2.2], ['Tashkent', 'Uzbekistan', 41.3, 69.24, 5, 2.9], ['Islamabad', 'Pakistan', 33.68, 73.05, 5, 1.3],
  ['Lahore', 'Pakistan', 31.55, 74.34, 5, 13.5], ['Karachi', 'Pakistan', 24.86, 67.01, 5, 17.0], ['Malé', 'Maldives', 4.18, 73.51, 5, 0.25],
  ['Kabul', 'Afghanistan', 34.56, 69.21, 4.5, 4.6],
  ['Dubai', 'UAE', 25.2, 55.27, 4, 3.6], ['Muscat', 'Oman', 23.59, 58.41, 4, 1.6], ['Baku', 'Azerbaijan', 40.41, 49.87, 4, 2.3],
  ['Tbilisi', 'Georgia', 41.72, 44.79, 4, 1.2], ['Yerevan', 'Armenia', 40.18, 44.51, 4, 1.1], ['Port Louis', 'Mauritius', -20.16, 57.5, 4, 0.15],
  ['Saint-Denis', 'Réunion', -20.88, 55.45, 4, 0.15], ['Victoria', 'Seychelles', -4.62, 55.45, 4, 0.03],
  ['Tehran', 'Iran', 35.69, 51.39, 3.5, 9.4],
  ['Moscow', 'Russia', 55.76, 37.62, 3, 12.6], ['Murmansk', 'Russia', 68.97, 33.08, 3, 0.27], ['Istanbul', 'Turkey', 41.01, 28.98, 3, 15.8],
  ['Riyadh', 'Saudi Arabia', 24.71, 46.68, 3, 7.7], ['Doha', 'Qatar', 25.29, 51.53, 3, 2.4], ['Baghdad', 'Iraq', 33.32, 44.37, 3, 7.5],
  ['Nairobi', 'Kenya', -1.29, 36.82, 3, 5.3], ['Addis Ababa', 'Ethiopia', 9.03, 38.74, 3, 5.7], ['Dar es Salaam', 'Tanzania', -6.79, 39.21, 3, 7.4],
  ['Kampala', 'Uganda', 0.35, 32.58, 3, 3.9], ['Antananarivo', 'Madagascar', -18.88, 47.51, 3, 3.9],
  ['Helsinki', 'Finland', 60.17, 24.94, 2, 1.3], ['Rovaniemi', 'Finland', 66.5, 25.73, 2, 0.06], ['Kyiv', 'Ukraine', 50.45, 30.52, 2, 3.0],
  ['Bucharest', 'Romania', 44.43, 26.1, 2, 2.1], ['Athens', 'Greece', 37.98, 23.73, 2, 3.2], ['Jerusalem', 'Israel', 31.77, 35.21, 2, 1.0],
  ['Bethlehem', 'Palestine', 31.71, 35.2, 2, 0.03], ['Cairo', 'Egypt', 30.04, 31.24, 2, 22.0], ['Khartoum', 'Sudan', 15.5, 32.56, 2, 6.0],
  ['Lusaka', 'Zambia', -15.39, 28.32, 2, 3.0], ['Johannesburg', 'South Africa', -26.2, 28.05, 2, 10.0], ['Cape Town', 'South Africa', -33.92, 18.42, 2, 4.8],
  ['Vilnius', 'Lithuania', 54.69, 25.28, 2, 0.7], ['Riga', 'Latvia', 56.95, 24.11, 2, 1.0], ['Tallinn', 'Estonia', 59.44, 24.75, 2, 0.6],
  ['Lviv', 'Ukraine', 49.84, 24.03, 2, 0.72], ['Cluj-Napoca', 'Romania', 46.77, 23.6, 2, 0.4],
  ['Warsaw', 'Poland', 52.23, 21.01, 1, 3.1], ['Stockholm', 'Sweden', 59.33, 18.07, 1, 1.7], ['Tromsø', 'Norway', 69.65, 18.96, 1, 0.08],
  ['Kraków', 'Poland', 50.06, 19.94, 1, 1.8], ['Gdańsk', 'Poland', 54.35, 18.65, 1, 1.1], ['Wrocław', 'Poland', 51.11, 17.03, 1, 1.2],
  ['Bratislava', 'Slovakia', 48.15, 17.11, 1, 0.66], ['Brno', 'Czechia', 49.2, 16.61, 1, 0.7], ['Zagreb', 'Croatia', 45.81, 15.98, 1, 1.1],
  ['Ljubljana', 'Slovenia', 46.06, 14.51, 1, 0.29], ['Salzburg', 'Austria', 47.8, 13.04, 1, 0.16], ['Munich', 'Germany', 48.14, 11.58, 1, 2.9],
  ['Hamburg', 'Germany', 53.55, 9.99, 1, 3.4], ['Frankfurt', 'Germany', 50.11, 8.68, 1, 2.7], ['Cologne', 'Germany', 50.94, 6.96, 1, 3.6],
  ['Geneva', 'Switzerland', 46.2, 6.14, 1, 0.6], ['Luxembourg', 'Luxembourg', 49.61, 6.13, 1, 0.13], ['Antwerp', 'Belgium', 51.22, 4.4, 1, 1.1],
  ['Rotterdam', 'Netherlands', 51.92, 4.48, 1, 1.0],
  ['Longyearbyen', 'Svalbard', 78.22, 15.65, 1, 0.002], ['Budapest', 'Hungary', 47.5, 19.04, 1, 3.0], ['Vienna', 'Austria', 48.21, 16.37, 1, 2.0],
  ['Berlin', 'Germany', 52.52, 13.41, 1, 4.6], ['Prague', 'Czechia', 50.08, 14.44, 1, 2.2], ['Copenhagen', 'Denmark', 55.68, 12.57, 1, 2.1],
  ['Rome', 'Italy', 41.9, 12.5, 1, 4.3], ['Oslo', 'Norway', 59.91, 10.75, 1, 1.1], ['Zürich', 'Switzerland', 47.37, 8.54, 1, 1.4],
  ['Lagos', 'Nigeria', 6.52, 3.38, 1, 16.0], ['Kinshasa', 'DR Congo', -4.44, 15.27, 1, 17.0], ['Luanda', 'Angola', -8.84, 13.23, 1, 9.0],
  ['Tunis', 'Tunisia', 36.81, 10.18, 1, 2.7], ['Amsterdam', 'Netherlands', 52.37, 4.9, 1, 2.5], ['Brussels', 'Belgium', 50.85, 4.35, 1, 2.1],
  ['Algiers', 'Algeria', 36.75, 3.06, 1, 3.9], ['Paris', 'France', 48.86, 2.35, 1, 11.2], ['Madrid', 'Spain', 40.42, -3.7, 1, 6.8],
  ['Casablanca', 'Morocco', 33.57, -7.59, 1, 4.3],
  ['London', 'United Kingdom', 51.51, -0.13, 0, 14.8], ['Edinburgh', 'United Kingdom', 55.95, -3.19, 0, 0.9], ['Dublin', 'Ireland', 53.35, -6.26, 0, 2.0],
  ['Lisbon', 'Portugal', 38.72, -9.14, 0, 2.9], ['Accra', 'Ghana', 5.6, -0.19, 0, 5.4], ['Abidjan', 'Côte d’Ivoire', 5.36, -4.01, 0, 6.0],
  ['Dakar', 'Senegal', 14.72, -17.47, 0, 3.9], ['Reykjavík', 'Iceland', 64.15, -21.94, 0, 0.24],
  ['Ponta Delgada', 'Azores', 37.74, -25.67, -1, 0.07], ['Praia', 'Cape Verde', 14.93, -23.51, -1, 0.16],
  ['Nuuk', 'Greenland', 64.18, -51.69, -2, 0.02], ['Grytviken', 'South Georgia', -54.28, -36.51, -2, 0.0003],
  ['Rio de Janeiro', 'Brazil', -22.91, -43.17, -3, 13.6], ['Brasília', 'Brazil', -15.79, -47.88, -3, 4.8], ['São Paulo', 'Brazil', -23.55, -46.63, -3, 22.6],
  ['Montevideo', 'Uruguay', -34.9, -56.16, -3, 1.8], ['Buenos Aires', 'Argentina', -34.6, -58.38, -3, 15.6], ['Asunción', 'Paraguay', -25.26, -57.58, -3, 3.4],
  ['Santiago', 'Chile', -33.45, -70.67, -3, 6.9], ['Ushuaia', 'Argentina', -54.8, -68.3, -3, 0.08],
  ['St. John’s', 'Canada', 47.56, -52.71, -3.5, 0.21],
  ['Halifax', 'Canada', 44.65, -63.58, -4, 0.48], ['Hamilton', 'Bermuda', 32.29, -64.78, -4, 0.06], ['San Juan', 'Puerto Rico', 18.47, -66.11, -4, 2.4],
  ['Caracas', 'Venezuela', 10.48, -66.9, -4, 3.0], ['Santo Domingo', 'Dominican Rep.', 18.49, -69.93, -4, 3.6], ['Manaus', 'Brazil', -3.12, -60.02, -4, 2.3],
  ['La Paz', 'Bolivia', -16.5, -68.15, -4, 1.9],
  ['Iqaluit', 'Canada', 63.75, -68.52, -5, 0.008], ['Boston', 'USA', 42.36, -71.06, -5, 4.9], ['Montréal', 'Canada', 45.5, -73.57, -5, 4.3],
  ['New York', 'USA', 40.71, -74.01, -5, 19.5], ['Washington, D.C.', 'USA', 38.9, -77.04, -5, 6.3], ['Toronto', 'Canada', 43.65, -79.38, -5, 6.7],
  ['Kingston', 'Jamaica', 17.97, -76.79, -5, 1.2], ['Nassau', 'Bahamas', 25.05, -77.35, -5, 0.3], ['Miami', 'USA', 25.76, -80.19, -5, 6.1],
  ['Havana', 'Cuba', 23.11, -82.37, -5, 2.1], ['Atlanta', 'USA', 33.75, -84.39, -5, 6.2], ['Detroit', 'USA', 42.33, -83.05, -5, 4.3],
  ['Panama City', 'Panama', 8.98, -79.52, -5, 2.0], ['Bogotá', 'Colombia', 4.71, -74.07, -5, 11.5], ['Quito', 'Ecuador', -0.18, -78.47, -5, 2.0],
  ['Lima', 'Peru', -12.05, -77.04, -5, 11.0], ['Hanga Roa', 'Easter Island', -27.15, -109.43, -5, 0.008],
  ['Chicago', 'USA', 41.88, -87.63, -6, 9.4], ['Nashville', 'USA', 36.16, -86.78, -6, 2.0], ['New Orleans', 'USA', 29.95, -90.07, -6, 1.3],
  ['Minneapolis', 'USA', 44.98, -93.27, -6, 3.7], ['Winnipeg', 'Canada', 49.9, -97.14, -6, 0.85], ['Houston', 'USA', 29.76, -95.37, -6, 7.3],
  ['Dallas', 'USA', 32.78, -96.8, -6, 7.9], ['Mexico City', 'Mexico', 19.43, -99.13, -6, 22.0], ['Guatemala City', 'Guatemala', 14.63, -90.51, -6, 3.0],
  ['San José', 'Costa Rica', 9.93, -84.08, -6, 1.4], ['Puerto Ayora', 'Galápagos', -0.74, -90.31, -6, 0.01],
  ['Denver', 'USA', 39.74, -104.99, -7, 3.0], ['Yellowknife', 'Canada', 62.45, -114.37, -7, 0.02], ['Edmonton', 'Canada', 53.55, -113.49, -7, 1.5],
  ['Calgary', 'Canada', 51.05, -114.07, -7, 1.6], ['Salt Lake City', 'USA', 40.76, -111.89, -7, 1.3], ['Phoenix', 'USA', 33.45, -112.07, -7, 5.0],
  ['Whitehorse', 'Canada', 60.72, -135.06, -7, 0.03],
  ['Las Vegas', 'USA', 36.17, -115.14, -8, 2.3], ['Tijuana', 'Mexico', 32.51, -117.04, -8, 2.2], ['Los Angeles', 'USA', 34.05, -118.24, -8, 13.0],
  ['San Francisco', 'USA', 37.77, -122.42, -8, 4.6], ['Seattle', 'USA', 47.61, -122.33, -8, 4.0], ['Vancouver', 'Canada', 49.28, -123.12, -8, 2.6],
  ['Juneau', 'USA', 58.3, -134.42, -9, 0.03], ['Anchorage', 'USA', 61.22, -149.9, -9, 0.4], ['Fairbanks', 'USA', 64.84, -147.72, -9, 0.1],
  ['Utqiaġvik', 'USA', 71.29, -156.79, -9, 0.005],
  ['Taiohae', 'Marquesas Islands', -8.91, -140.1, -9.5, 0.002],
  ['Papeete', 'French Polynesia', -17.53, -149.57, -10, 0.14], ['Honolulu', 'USA', 21.31, -157.86, -10, 1.0], ['Avarua', 'Cook Islands', -21.21, -159.78, -10, 0.005],
  ['Alofi', 'Niue', -19.06, -169.92, -11, 0.001], ['Pago Pago', 'American Samoa', -14.28, -170.7, -11, 0.04]
];

const R_EARTH = 6371;
const HOUR = 3600e3, MIN = 60e3;
const TOTAL_PRESENTS = 2.0e9;
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vec = (lat, lon) => { const a = rad(lat), b = rad(lon); return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]; };
const unvec = v => [deg(Math.atan2(v[2], Math.hypot(v[0], v[1]))), deg(Math.atan2(v[1], v[0]))];
const angBetween = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
function slerp(a, b, w, f) {
  if (w < 1e-9) return a.slice();
  const s = Math.sin(w), p = Math.sin((1 - f) * w) / s, q = Math.sin(f * w) / s;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}
const wrapLon = l => ((l + 540) % 360) - 180;

function sunAt(t) {
  const d = new Date(t);
  const doy = (t - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400e3;
  const B = 2 * Math.PI * (doy - 81) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const decl = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10));
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  return { lat: decl, lon: wrapLon(-15 * (hours - 12 + eot / 60)) };
}
const sunAltSin = (sun, lat, lon) => Math.sin(rad(lat)) * Math.sin(rad(sun.lat)) + Math.cos(rad(lat)) * Math.cos(rad(sun.lat)) * Math.cos(rad(lon - sun.lon));

// ---------- custom locations ----------
function readVar() {
  try {
    if (G.replaceVariables) {
      const v = G.replaceVariables('${locations}');
      if (v && v.indexOf('${') === -1) return v;
    }
  } catch (e) {}
  try { const p = new URLSearchParams(window.location.search).get('var-locations'); if (p) return p; } catch (e) {}
  return '';
}
function parseHomes(str) {
  const out = [];
  String(str || '').split(/[;|\n]/).forEach(part => {
    const m = part.trim().match(/^(?:([^:]+?)\s*:)?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(?:@\s*([+-]?\d+(?:\.\d+)?))?\s*(?:~\s*([056][me]))?$/i);
    if (!m) return;
    const lat = +m[2], lon = +m[3];
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return;
    out.push({ name: (m[1] || 'Location ' + (out.length + 1)).trim().slice(0, 40), lat, lon, tz: m[4] !== undefined ? +m[4] : null, tr: m[5] ? m[5].toLowerCase() : null });
  });
  return out.slice(0, 20);
}
const serializeHomes = list => list.map(h => `${h.name.replace(/[:;|,@~\n]/g, ' ').trim() || 'Location'}:${(+h.lat).toFixed(4)},${(+h.lon).toFixed(4)}${h.tz !== null && h.tz !== undefined ? '@' + (h.tz >= 0 ? '+' : '') + h.tz : ''}${h.tr ? '~' + h.tr : ''}`).join('; ');
const varStr = readVar().trim();
let homes = parseHomes(varStr || LS.get('homes', ''));
function saveHomes(list) {
  const str = serializeHomes(list);
  LS.set('homes', str);
  homes = list; rebuild();
}

function guessTz(lat, lon) {
  let best = null, bd = Infinity; const v = vec(lat, lon);
  for (const c of CITIES) { const d = angBetween(v, vec(c[2], c[3])) * R_EARTH; if (d < bd) { bd = d; best = c; } }
  return bd < 900 ? best[4] : Math.round(lon / 15);
}

// ---------- traditions ----------
// code: St Nicholas visit (0 none, 5 evening of 5 Dec, 6 night of 5-6 Dec) + Christmas visit (m night of 24-25 Dec, e evening of 24 Dec)
const TRAD = {
  '0m': ['Christmas morning', 'UK, US, Ireland, Australia and most of the world'],
  '0e': ['Christmas Eve evening', 'Scandinavia, Finland, Iceland, the Baltics'],
  '6e': ['St Nicholas (6 Dec) + Christmas Eve', 'Poland, Germany, Austria, Hungary, Switzerland'],
  '5e': ['St Nicholas Eve (5 Dec) + Christmas Eve', 'Czechia, Slovakia'],
  '6m': ['St Nicholas (6 Dec) + Christmas morning', 'Belgium, Luxembourg, Ukraine, Romania, Croatia, Slovenia'],
  '5m': ['Sinterklaas (5 Dec) + Christmas morning', 'Netherlands']
};
const COUNTRY_TRAD = {
  Poland: '6e', Germany: '6e', Austria: '6e', Hungary: '6e', Switzerland: '6e', Czechia: '5e', Slovakia: '5e',
  Belgium: '6m', Luxembourg: '6m', Ukraine: '6m', Romania: '6m', Croatia: '6m', Slovenia: '6m', Netherlands: '5m',
  Sweden: '0e', Norway: '0e', Svalbard: '0e', Denmark: '0e', Finland: '0e', Iceland: '0e', Estonia: '0e', Latvia: '0e', Lithuania: '0e'
};
const NICK_REGIONS = ['PL', 'DE', 'AT', 'HU', 'CH', 'CZ', 'SK', 'BE', 'LU', 'UA', 'RO', 'HR', 'SI', 'NL'];
const TRAD_REF = {
  Poland: [53.43, 14.55, 52.41, 16.93, 51.76, 19.46, 51.25, 22.57, 53.13, 23.16, 50.04, 22.0, 50.26, 19.02, 53.78, 20.49, 54.1, 22.93, 50.9, 15.73],
  Germany: [51.05, 13.74, 51.34, 12.37, 49.45, 11.08, 48.78, 9.18, 47.99, 7.84, 50.78, 6.08, 52.37, 9.73, 54.32, 10.13, 54.09, 12.1, 54.78, 9.44, 48.57, 13.43, 47.73, 10.31, 52.34, 14.55, 51.15, 14.99],
  Czechia: [49.82, 18.26, 49.75, 13.38, 50.77, 15.06, 48.97, 14.47], Slovakia: [48.72, 21.26, 49.22, 18.74], Hungary: [47.53, 21.63, 46.07, 18.23, 47.69, 17.63, 46.25, 20.15],
  Austria: [48.31, 14.29, 47.27, 11.39, 47.07, 15.44, 46.62, 14.31, 47.5, 9.74], Switzerland: [47.56, 7.59, 46.95, 7.45, 46.0, 8.95, 46.85, 9.53],
  Netherlands: [53.22, 6.57, 51.44, 5.48, 50.85, 5.69, 52.09, 5.12], Belgium: [50.63, 5.57, 51.05, 3.72, 50.41, 4.44], Slovenia: [46.55, 15.65],
  Croatia: [43.51, 16.44, 45.33, 14.44, 45.55, 18.69], Romania: [45.76, 21.23, 47.16, 27.59, 44.18, 28.63], Ukraine: [48.62, 22.29, 46.48, 30.72, 49.99, 36.23, 51.5, 31.29],
  France: [48.57, 7.75, 50.63, 3.06, 45.76, 4.84, 49.12, 6.18, 47.75, 7.34, 46.2, 6.6], Italy: [45.46, 9.19, 45.44, 12.32, 45.65, 13.78, 46.5, 11.35, 45.07, 7.69],
  Denmark: [56.16, 10.2, 55.4, 10.39, 57.05, 9.92, 55.47, 8.45], Sweden: [55.6, 13.0, 57.71, 11.97], Norway: [60.39, 5.32, 63.43, 10.4], Finland: [60.45, 22.27, 65.01, 25.47],
  Lithuania: [54.9, 23.9, 55.7, 21.14], Latvia: [55.87, 26.54], Russia: [54.71, 20.51, 59.93, 30.34], Belarus: [53.9, 27.56, 52.1, 23.69, 53.68, 23.83],
  Serbia: [44.79, 20.45, 45.27, 19.83], Bosnia: [43.86, 18.41, 44.77, 17.19], Moldova: [47.01, 28.86], Liechtenstein: [47.14, 9.52], Bulgaria: [42.7, 23.32]
};
const TRAD_PTS = CITIES.map(c => [vec(c[2], c[3]), c[1]]), tradMemo = {};
Object.keys(TRAD_REF).forEach(k => { const a = TRAD_REF[k]; for (let i = 0; i < a.length; i += 2) TRAD_PTS.push([vec(a[i], a[i + 1]), k]); });
function autoTrad(lat, lon) {
  const mk = lat + ',' + lon;
  if (tradMemo[mk]) return tradMemo[mk];
  let best = null, bd = Infinity; const v = vec(lat, lon);
  for (const p of TRAD_PTS) { const d = angBetween(v, p[0]) * R_EARTH; if (d < bd) { bd = d; best = p[1]; } }
  return (tradMemo[mk] = (bd < 400 && COUNTRY_TRAD[best]) || '0m');
}
const tradOf = h => (h.tr && TRAD[h.tr]) ? h.tr : autoTrad(h.lat, h.lon);
function browserRegion() {
  const lang = navigator.language || '';
  let region = (lang.split(/[-_]/)[1] || '').toUpperCase();
  try { if (!region && Intl.Locale) region = new Intl.Locale(lang).maximize().region || ''; } catch (e) {}
  return region;
}
const nickOn = () => homes.length ? homes.some(h => tradOf(h)[0] !== '0') : NICK_REGIONS.includes(browserRegion());
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtDay = (t, tz, short) => { const d = new Date(t + tz * HOUR); return d.getUTCDate() + ' ' + (short ? MONTHS[d.getUTCMonth()].slice(0, 3) : MONTHS[d.getUTCMonth()]); };
const localHour = (t, tz) => new Date(t + tz * HOUR).getUTCHours();

// ---------- route ----------
let route, legs, cumD, cumW, totalW, Y, dotTimes = {};
function landTimes(step) {
  if (dotTimes[step]) return dotTimes[step];
  const stops = route.filter(r => r.kind === 'city' || r.kind === 'home'), n = stops.length;
  const sx3 = new Float64Array(n), sy3 = new Float64Array(n), sz3 = new Float64Array(n);
  stops.forEach((r, k) => { sx3[k] = r.v[0]; sy3[k] = r.v[1]; sz3[k] = r.v[2]; });
  const d = LAND.dots[step], out = new Float64Array(d.length / 2), lim = isNick() ? Math.cos(0.09) : -2;
  for (let i = 0; i < d.length; i += 2) {
    const la = d[i + 1] * Math.PI / 180, lo = d[i] * Math.PI / 180, cl = Math.cos(la), x = cl * Math.cos(lo), y = cl * Math.sin(lo), z = Math.sin(la);
    let best = -2, bk = 0;
    for (let k = 0; k < n; k++) { const v = x * sx3[k] + y * sy3[k] + z * sz3[k]; if (v > best) { best = v; bk = k; } }
    out[i >> 1] = best < lim ? Infinity : stops[bk].t;
  }
  return (dotTimes[step] = out);
}
function journeyYear(now) {
  const y = new Date(now).getUTCFullYear();
  return now > Date.UTC(y, 11, 25, 14) ? y + 1 : y;
}
const tripKind = (t, y) => nickOn() && t < Date.UTC(y, 11, 6, 14) ? 'nick' : 'xmas';
function buildTrip(kind, y) {
  const nick = kind === 'nick', day = Date.UTC(y, 11, nick ? 6 : 25);
  const keyOf = tr => nick ? (tr[0] === '5' ? 6 : 0) : (tr[1] === 'e' ? 6 : 0);
  const pts = [];
  CITIES.forEach(c => { const tr = COUNTRY_TRAD[c[1]] || '0m'; if (!nick || tr[0] !== '0') pts.push({ name: c[0], country: c[1], lat: c[2], lon: c[3], tz: c[4], pop: c[5], kind: 'city', key: c[4] + keyOf(tr) }); });
  homes.forEach((h, i) => {
    const tr = tradOf(h), tz = h.tz !== null ? h.tz : guessTz(h.lat, h.lon);
    if (!nick || tr[0] !== '0') pts.push({ name: h.name, country: 'Your location', lat: h.lat, lon: h.lon, tz, pop: 0, kind: 'home', hi: i, tr, key: tz + keyOf(tr) });
  });
  const groups = {};
  pts.forEach(p => { p.v = vec(p.lat, p.lon); p.eve = p.key !== p.tz; (groups[p.key] = groups[p.key] || []).push(p); });
  const dist = (a, b) => angBetween(a.v, b.v);
  let prev = { v: vec(90, 0) };
  const ordered = [];
  const keys = Object.keys(groups).map(Number).sort((a, b) => b - a);
  keys.forEach((key, gi) => {
    const left = groups[key].slice(), path = [];
    let at = prev;
    while (left.length) {
      let bi = 0, bd = Infinity;
      left.forEach((p, i) => { const d = dist(at, p); if (d < bd) { bd = d; bi = i; } });
      at = left.splice(bi, 1)[0]; path.push(at);
    }
    const n = path.length, node = i => i < 0 ? prev : path[i];
    for (let improved = true, guard = 0; improved && guard < 50; guard++) {
      improved = false;
      for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) {
        const a = node(i - 1), b = path[i], c = path[j], d = j + 1 < n ? path[j + 1] : null;
        const delta = dist(a, c) + (d ? dist(b, d) : 0) - dist(a, b) - (d ? dist(c, d) : 0);
        if (delta < -1e-9) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); improved = true; }
      }
    }
    const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + dist(path[i - 1], path[i]));
    const total = cum[n - 1], base = day - key * HOUR;
    const win = gi + 1 < keys.length ? clamp((key - keys[gi + 1]) * HOUR - 8 * MIN - n * 1e3, 0, 52 * MIN) : 52 * MIN;
    path.forEach((p, i) => { p.t = base + (total > 0 ? cum[i] / total : 0) * win + i * 1e3; });
    ordered.push(...path); prev = path[n - 1];
  });
  const route = [{ name: 'North Pole', country: 'Santa’s Workshop', lat: 90, lon: ordered[0].lon, t: ordered[0].t - 55 * MIN, pop: 0, kind: 'pole' }]
    .concat(ordered, [{ name: 'North Pole', country: 'Santa’s Workshop', lat: 90, lon: ordered[ordered.length - 1].lon, t: ordered[ordered.length - 1].t + 75 * MIN, pop: 0, kind: 'pole' }]);
  const legs = [], cumD = [0], cumW = [0];
  for (let i = 0; i < route.length; i++) {
    const r = route[i];
    r.v = vec(r.lat, r.lon);
    cumW[i] = (i ? cumW[i - 1] : 0) + r.pop;
    if (i < route.length - 1) {
      const n = route[i + 1];
      r.dwell = Math.min(100e3, 0.35 * (n.t - r.t));
      if (r.kind === 'pole') r.dwell = 0;
      const w = angBetween(vec(r.lat, r.lon), vec(n.lat, n.lon));
      const samples = []; const steps = Math.max(2, Math.ceil(deg(w) / 1.5));
      let prev = null;
      for (let k = 0; k <= steps; k++) {
        let [la, lo] = unvec(slerp(vec(r.lat, r.lon), vec(n.lat, n.lon), w, k / steps));
        if (prev !== null) { while (lo - prev > 180) lo -= 360; while (lo - prev < -180) lo += 360; }
        prev = lo; samples.push(lo, la);
      }
      legs.push({ w, km: w * R_EARTH, samples });
      cumD[i + 1] = cumD[i] + w * R_EARTH;
    } else r.dwell = 0;
  }
  return { kind, y, route, legs, cumD, cumW, totalW: cumW[route.length - 1] };
}
let trip, X, N = null, offRoute = [];
const tripKey = t => { const y = journeyYear(t); return y + tripKind(t, y); };
function rebuild(t) {
  if (t === undefined) t = S.mode === 'replay' && S.simT !== null ? S.simT : Date.now();
  Y = journeyYear(t);
  X = buildTrip('xmas', Y);
  N = nickOn() ? buildTrip('nick', Y) : null;
  trip = tripKind(t, Y) === 'nick' ? N : X;
  offRoute = trip === X ? [] : X.route.filter(p => p.kind === 'city' && !trip.route.some(q => q.kind === 'city' && q.name === p.name));
  ({ route, legs, cumD, cumW, totalW } = trip);
  dotTimes = {};
  S.journeyStart = route[0].t; S.journeyEnd = route[route.length - 1].t;
  S.tripKey = Y + trip.kind;
}
const isNick = () => trip.kind === 'nick';
const homeStop = (tr, i) => tr && tr.route.find(p => p.kind === 'home' && p.hi === i);
const presentsTotal = () => isNick() ? 4.5e7 : TOTAL_PRESENTS;
rebuild();

function stateAt(t) {
  const last = route.length - 1;
  if (t < route[0].t) return { phase: 'pre', i: 0, lat: 90, lon: route[0].lon, heading: 180, kmh: 0, dist: 0, w: 0 };
  if (t >= route[last].t) return { phase: 'post', i: last, lat: 90, lon: route[last].lon, heading: 0, kmh: 0, dist: cumD[last], w: totalW };
  let lo = 0, hi = last;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (route[m].t <= t) lo = m; else hi = m; }
  const r = route[lo], n = route[lo + 1], L = legs[lo];
  if (t < r.t + r.dwell) {
    const f = (t - r.t) / r.dwell;
    return { phase: 'deliver', i: lo, lat: r.lat, lon: r.lon, heading: null, kmh: 0, dist: cumD[lo], w: cumW[lo - 1 >= 0 ? lo - 1 : 0] + r.pop * f, f };
  }
  const dur = n.t - r.t - r.dwell, f = clamp((t - r.t - r.dwell) / dur, 0, 1);
  const e = (1 - Math.cos(Math.PI * f)) / 2;
  const [lat, lon] = unvec(slerp(r.v, n.v, L.w, e));
  const [lat2, lon2] = unvec(slerp(r.v, n.v, L.w, Math.min(1, e + 0.002)));
  let dl = lon2 - lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
  const heading = deg(Math.atan2(dl * Math.cos(rad(lat)), lat2 - lat));
  const kmh = L.km / (dur / HOUR) * (Math.PI / 2) * Math.sin(Math.PI * f);
  return { phase: 'fly', i: lo, lat, lon, heading, kmh, dist: cumD[lo] + L.km * e, w: cumW[lo], f, e };
}

// ---------- DOM ----------
const LETTER_CSS = `
.sl{position:relative;background:#f8efdc;color:#2b2118;padding:6px 34px 24px;font-family:Georgia,'Times New Roman',serif;box-sizing:border-box}
.sl *{box-sizing:border-box}
.sl-head{display:flex;align-items:center;gap:10px}
.sl-holly{width:62px;height:46px;flex:none}
.sl-mid{flex:1;text-align:center;min-width:0}
.sl-oc{font-size:12px;letter-spacing:.42em;color:#9b2a2a;text-transform:uppercase}
.sl-tt{font-size:34px;line-height:1.1;color:#9b2a2a;margin-top:2px}
.sl-rule{height:2px;background:#c0393b;margin:8px 0 6px}
.sl-yr{text-align:center;font-size:14px;letter-spacing:.3em;color:#2f6b3d;text-transform:uppercase}
.sl-date{text-align:right;font-size:12.5px;color:#6b5b4b;margin:4px 0 8px;font-style:italic}
.sl p{margin:0 0 11px;font-size:15px;line-height:1.6}
.sl ul{margin:0 0 11px 22px;padding:0;font-size:15px;line-height:1.6}
.sl .dear,.sl b{font-weight:700}
.sl-foot{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-top:6px}
.sl-sig{font-family:'Brush Script MT','Segoe Script','Snell Roundhand','Apple Chancery',cursive;font-size:46px;color:#9b2a2a;line-height:1}
.sl-sub{font-size:16px;color:#6b5b4b;line-height:1.4;margin-top:6px}
.sl-stamp{flex:none;width:118px;height:118px;border-radius:50%;border:4px solid #a9272d;box-shadow:inset 0 0 0 4px #f8efdc,inset 0 0 0 6px #a9272d;color:#a9272d;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-14deg);font-family:Arial,sans-serif;font-weight:800;opacity:.85;text-align:center}
.sl-stamp small{font-size:10px;letter-spacing:.08em}
.sl-stamp b{font-size:17px;letter-spacing:.04em;margin:2px 0}
.sl-ps{margin-top:14px;font-style:italic;font-size:14px}
.sl-cert{margin-top:14px;padding:12px 14px;border:2px solid #c9a227;border-radius:8px;text-align:center;background:rgba(201,162,39,.1);font-size:14px;line-height:1.5}
.sl-cert b{display:block;font-size:17px;letter-spacing:1px;color:#8a6d0b;margin-bottom:4px}
.sl-cert em{font-style:normal;font-weight:700}
`;
const style = document.createElement('style');
style.textContent = `
.st-app{--bg:#060a14;--card:rgba(255,255,255,.045);--line:rgba(255,255,255,.09);--txt:#e8eef9;--mut:#93a3bf;--red:#ff4d5e;--gold:#ffcf5c;--grn:#3ddc84;--ice:#bfe3ff;
 position:relative;height:100%;min-height:640px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:0 4px 4px;color:var(--txt);
 font-family:Inter,Roboto,'Helvetica Neue',Arial,sans-serif;font-variant-numeric:tabular-nums;}
.st-app *{box-sizing:border-box}
.st-app [hidden]{display:none!important}
.st-lights{height:22px;display:flex;justify-content:space-between;align-items:flex-start;position:relative;margin:0 -4px;overflow:hidden}
.st-lights:before{content:'';position:absolute;left:0;right:0;top:4px;height:10px;border-top:1.5px solid rgba(180,200,220,.25);border-radius:50%}
.st-lights i{width:8px;height:12px;border-radius:50% 50% 45% 45%;margin-top:7px;animation:st-tw 1.8s infinite ease-in-out;position:relative}
.st-lights i:before{content:'';position:absolute;top:-3px;left:2px;width:4px;height:3px;background:#5b6577;border-radius:1px}
.st-lights i:nth-child(4n+1){background:#ff4d5e;color:#ff4d5e}.st-lights i:nth-child(4n+2){background:#3ddc84;color:#3ddc84;animation-delay:.45s}
.st-lights i:nth-child(4n+3){background:#ffcf5c;color:#ffcf5c;animation-delay:.9s}.st-lights i:nth-child(4n){background:#5cc8ff;color:#5cc8ff;animation-delay:1.35s}
@keyframes st-tw{0%,100%{opacity:1;box-shadow:0 0 10px 2px currentColor}50%{opacity:.35;box-shadow:none}}
.st-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.st-brand{display:flex;align-items:center;gap:12px;min-width:0}
.st-logo{font-size:34px;filter:drop-shadow(0 0 12px rgba(255,77,94,.55));animation:st-bob 3s ease-in-out infinite}
@keyframes st-bob{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-3px) rotate(4deg)}}
.st-title{font-size:22px;font-weight:800;letter-spacing:.2px;line-height:1.1}
.st-title b{background:linear-gradient(90deg,#ff4d5e,#ffcf5c);-webkit-background-clip:text;background-clip:text;color:transparent}
.st-status{font-size:12.5px;color:var(--mut);margin-top:3px;display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.st-pill{display:inline-flex;align-items:center;gap:6px;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;letter-spacing:.8px;border:1px solid var(--line)}
.st-pill.live{color:#fff;background:rgba(255,77,94,.18);border-color:rgba(255,77,94,.5)}
.st-pill.live:before{content:'';width:7px;height:7px;border-radius:50%;background:var(--red);box-shadow:0 0 8px var(--red);animation:st-pulse 1.2s infinite}
.st-pill.replay{color:var(--gold);background:rgba(255,207,92,.12);border-color:rgba(255,207,92,.45)}
@keyframes st-pulse{50%{opacity:.25}}
.st-ctrls{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.st-btn{appearance:none;border:1px solid var(--line);background:var(--card);color:var(--txt);border-radius:8px;padding:6px 10px;font:600 12px Inter,Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s}
.st-btn:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.2)}
.st-btn.on{background:rgba(255,77,94,.18);border-color:rgba(255,77,94,.55)}
.st-btn.gold.on{background:rgba(255,207,92,.15);border-color:rgba(255,207,92,.55);color:var(--gold)}
.st-seg{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.st-seg .st-btn{border:0;border-radius:0}
.santa-root.st-tv{background:#0a0e18;padding:14px 18px;box-sizing:border-box;overflow:auto}
.st-toasts{position:absolute;right:12px;top:12px;z-index:7;display:flex;flex-direction:column;gap:8px;max-width:340px;pointer-events:none}
.st-toast{background:rgba(10,15,28,.95);border:1px solid rgba(255,207,92,.55);color:#ffe9b0;border-radius:10px;padding:10px 12px;font-size:12.5px;font-weight:600;line-height:1.4;
 box-shadow:0 10px 30px rgba(0,0,0,.5);animation:st-in .3s ease-out;transition:opacity .4s,transform .4s}
.st-toast.out{opacity:0;transform:translateX(20px)}
@keyframes st-in{from{opacity:0;transform:translateY(-8px)}}
.st-fly{position:absolute;left:0;top:0;z-index:9;font-size:26px;line-height:1;pointer-events:none;filter:drop-shadow(0 0 8px rgba(255,207,92,.8))}
.st-fly-dot{position:absolute;z-index:8;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:#ffe9b0;box-shadow:0 0 6px #ffcf5c;pointer-events:none;animation:st-fade .7s forwards}
.st-fly-pop{position:absolute;z-index:9;font-size:30px;line-height:1;transform:translate(-50%,-50%);pointer-events:none;animation:st-popin 1.2s forwards}
.st-gotmail{animation:st-mail 1.2s}
@keyframes st-fade{to{opacity:0;transform:scale(.3)}}
@keyframes st-popin{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}25%{opacity:1;transform:translate(-50%,-90%) scale(1.25)}100%{opacity:0;transform:translate(-50%,-140%) scale(1)}}
@keyframes st-mail{30%{box-shadow:0 0 0 3px rgba(255,207,92,.6),0 0 30px rgba(255,207,92,.55)}}
.st-music{min-width:92px}
.st-cta{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 14px;border-radius:12px;
 background:linear-gradient(90deg,rgba(255,77,94,.16),rgba(255,207,92,.10) 55%,rgba(61,220,132,.10));border:1px solid rgba(255,207,92,.35)}
.st-cta .msg{font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.st-cta .msg small{font-size:12px;font-weight:500;color:var(--mut)}
.st-cta .acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.st-cta .or{font-size:11.5px;color:var(--mut);margin:0 2px}
.st-btn.pulse{animation:st-pb 1.4s ease-in-out infinite}
@keyframes st-pb{50%{box-shadow:0 0 0 4px rgba(255,207,92,.25),0 0 18px rgba(255,207,92,.5)}}
.st-tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.st-tile{position:relative;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.025));border:1px solid var(--line);border-radius:12px;padding:10px 12px 9px;overflow:hidden;
 box-shadow:inset 0 3px 0 -1px rgba(255,255,255,.75)}
.st-tile:after{content:attr(data-ico);position:absolute;right:8px;top:6px;font-size:20px;opacity:.85}
.st-tl{font-size:10.5px;font-weight:800;letter-spacing:.9px;color:var(--mut);text-transform:uppercase;padding-right:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-tval{font-size:22px;font-weight:800;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-ts{font-size:11px;color:var(--mut);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-main{flex:1;display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:10px;min-height:0}
.st-map{position:relative;border-radius:14px;overflow:hidden;border:1px solid var(--line);min-height:380px;background:#050912;box-shadow:inset 0 0 80px rgba(0,0,0,.6)}
.st-map canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none}
.st-map.drag canvas{cursor:grabbing}.st-map.adding canvas{cursor:crosshair}
.st-maptools{position:absolute;left:10px;top:10px;z-index:5;display:flex;gap:6px;flex-wrap:wrap}
.st-mapsw,.st-cambtn{background:rgba(6,10,20,.75);backdrop-filter:blur(6px)}.st-cambtn{font-size:12px}
.st-camf{position:absolute;z-index:6;display:flex;flex-direction:column;border-radius:12px;overflow:hidden;border:1px solid rgba(255,207,92,.35);background:#02040a;box-shadow:0 10px 40px rgba(0,0,0,.6)}
.st-camh{display:flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;font-size:12px;font-weight:700;color:var(--txt);background:rgba(10,14,26,.92);cursor:move;touch-action:none;user-select:none}
.st-camh span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-camh button{background:none;border:0;color:var(--mut);cursor:pointer;font-size:14px;padding:2px 6px;border-radius:6px}.st-camh button:hover{color:var(--txt);background:rgba(255,255,255,.1)}
.st-camb{position:relative;flex:1;min-height:0}
.st-camctl{display:none;position:absolute;z-index:2;left:50%;bottom:max(28px,env(safe-area-inset-bottom));transform:translateX(-50%);gap:8px 10px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100% - 16px);align-items:center;padding:8px 10px;border-radius:12px;background:rgba(5,8,16,.7);transition:opacity .4s}
.st-camb:fullscreen .st-camctl{display:flex}.st-camb:-webkit-full-screen .st-camctl{display:flex}
.st-camr{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;touch-action:none;z-index:3;background:linear-gradient(135deg,transparent 50%,rgba(255,207,92,.6) 50%,rgba(255,207,92,.6) 60%,transparent 60%,transparent 70%,rgba(255,207,92,.6) 70%,rgba(255,207,92,.6) 80%,transparent 80%)}
.st-mapsw .st-btn{font-size:12px}.st-mapsw .st-btn:not(.on){background:transparent}
.st-zoom{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:4px}
.st-zoom .st-btn{width:32px;height:32px;padding:0;font-size:16px;background:rgba(6,10,20,.75);backdrop-filter:blur(6px)}
.st-legend{position:absolute;left:10px;bottom:10px;display:flex;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--mut);background:rgba(6,10,20,.7);backdrop-filter:blur(6px);border:1px solid var(--line);border-radius:8px;padding:5px 9px}
.st-legend span{display:inline-flex;align-items:center;gap:5px}
.st-legend em{display:inline-block;width:8px;height:8px;border-radius:50%}
.st-banner{position:absolute;left:50%;top:12px;transform:translateX(-50%);background:rgba(6,10,20,.85);border:1px solid rgba(255,207,92,.5);color:var(--gold);padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;backdrop-filter:blur(6px);display:flex;align-items:center;gap:10px;max-width:calc(100% - 20px);z-index:6}
.st-banner .st-btn{padding:3px 9px;font-size:11.5px}.st-bn-t{display:none}
@media (pointer:coarse){.st-bn-c{display:none}.st-bn-t{display:inline}}
.st-tip{position:absolute;pointer-events:none;background:rgba(8,12,24,.92);border:1px solid var(--line);border-radius:8px;padding:7px 10px;font-size:12px;line-height:1.45;max-width:240px;backdrop-filter:blur(6px);box-shadow:0 6px 24px rgba(0,0,0,.5);z-index:3}
.st-tip b{font-size:13px}
.st-pop{position:absolute;z-index:4;width:280px;background:rgba(10,15,28,.97);border:1px solid rgba(255,207,92,.45);border-radius:12px;padding:12px;box-shadow:0 12px 40px rgba(0,0,0,.6)}
.st-pop h4{margin:0 0 8px;font-size:13px}
.st-pop label{display:block;font-size:10.5px;font-weight:800;letter-spacing:.7px;color:var(--mut);text-transform:uppercase;margin:6px 0 3px}
.st-pop input{width:100%;background:rgba(255,255,255,.06);border:1px solid var(--line);border-radius:7px;color:var(--txt);padding:6px 8px;font:13px Inter,Roboto,Arial,sans-serif;outline:none}
.st-pop input:focus{border-color:rgba(255,207,92,.6)}
.st-pop .st-r2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.st-pop .acts{display:flex;justify-content:flex-end;gap:6px;margin-top:10px}
.st-pop .err{color:var(--red);font-size:11px;margin-top:6px;min-height:14px}
.st-count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
.st-count>div{pointer-events:auto;text-align:center;background:radial-gradient(ellipse at center,rgba(6,10,20,.82),rgba(6,10,20,.55) 70%,transparent);padding:26px 40px;border-radius:24px}
.st-cl{font-size:12px;font-weight:800;letter-spacing:2px;color:var(--gold);text-transform:uppercase}
.st-cd{display:flex;gap:10px;justify-content:center;margin:10px 0 12px}
.st-cd div{min-width:68px;padding:8px 6px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid var(--line);box-shadow:inset 0 3px 0 -1px rgba(255,255,255,.8)}
.st-cd b{display:block;font-size:34px;font-weight:800;line-height:1.05}
.st-cd small{font-size:10px;letter-spacing:1px;color:var(--mut);text-transform:uppercase}
.st-cm{font-size:12.5px;color:var(--mut);margin-bottom:12px;min-height:18px}
.st-ws{width:min(560px,80vw);text-align:left;margin:0 auto 14px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--line)}
.st-wh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px}
.st-wg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 14px}
.st-wg div{display:grid;grid-template-columns:1fr auto;font-size:11.5px;color:var(--mut);gap:3px}
.st-wg b{color:var(--txt);font-size:12px}.st-wg i{grid-column:1/-1;height:4px;border-radius:2px;background:rgba(255,255,255,.08);overflow:hidden}
.st-wg em{display:block;height:100%;background:linear-gradient(90deg,#3ddc84,#ffcf5c)}
.st-wf{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;font-size:11.5px;color:var(--mut)}.st-wf b{color:var(--txt)}
.st-side{display:flex;flex-direction:column;gap:10px;min-height:0;overflow:auto}
.st-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:11px 12px}
.st-ch{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;font-weight:800;letter-spacing:.9px;color:var(--mut);text-transform:uppercase;margin-bottom:8px}
.st-now{font-size:19px;font-weight:800;line-height:1.2}
.st-now small{display:block;font-size:12px;font-weight:500;color:var(--mut);margin-top:3px}
.st-next{margin-top:9px;display:grid;grid-template-columns:1fr auto;gap:2px 8px;font-size:12px;color:var(--mut)}
.st-next b{color:var(--txt);font-weight:700}
.st-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:9px}
.st-bar i{display:block;height:100%;background:linear-gradient(90deg,#ff4d5e,#ffcf5c);border-radius:3px}
.st-hero{border-radius:12px;padding:11px 12px;margin-bottom:8px;background:linear-gradient(160deg,rgba(61,220,132,.12),rgba(255,255,255,.03));border:1px solid rgba(61,220,132,.35)}
.st-hero.here{background:linear-gradient(160deg,rgba(255,77,94,.22),rgba(255,207,92,.12));border-color:rgba(255,207,92,.6);animation:st-glow 1.2s ease-in-out infinite}
.st-hero.done{background:linear-gradient(160deg,rgba(255,207,92,.14),rgba(255,255,255,.03));border-color:rgba(255,207,92,.45)}
@keyframes st-glow{50%{box-shadow:0 0 22px rgba(255,207,92,.45)}}
.st-hh{font-size:10.5px;font-weight:800;letter-spacing:.9px;color:var(--mut);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-hbig{font-size:30px;font-weight:800;line-height:1.1;margin:3px 0 6px}.st-hbig small{font-size:11.5px;font-weight:600;color:var(--mut);margin-left:6px}
.st-hg{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}
.st-hg div{font-size:10.5px;color:var(--mut)}.st-hg b{display:block;font-size:14px;color:var(--txt);margin-top:1px}.st-hg b.ok{color:var(--grn)}
.st-hm{margin-top:8px;font-size:12.5px;font-weight:700;color:var(--gold)}
.st-hf{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-top:7px;font-size:11px;color:var(--mut)}
.st-hf .st-btn{font-size:11px;padding:4px 8px}
.st-modal{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:rgba(3,6,14,.65);backdrop-filter:blur(3px)}
.st-letter{position:relative;width:min(660px,94%);max-height:94%;overflow:auto;background:#f8efdc;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.st-ltools{position:sticky;top:0;z-index:2;display:flex;justify-content:flex-end;gap:6px;padding:8px 10px;background:linear-gradient(#f8efdc 70%,rgba(248,239,220,0))}
.st-ltools button{background:#fffaf0;border:1px solid #d9c9a6;color:#9b2a2a;border-radius:7px;padding:4px 10px;font:700 12px Arial,sans-serif;cursor:pointer}
.st-ltools button:hover{background:#fff}
.st-kids{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.st-locs{display:flex;flex-wrap:wrap;gap:5px;width:100%;margin-bottom:2px}
.st-loc{padding:3px 9px;border-radius:7px;border:1px solid var(--line);background:transparent;color:var(--mut);font:600 11.5px Inter,Roboto,Arial,sans-serif;cursor:pointer;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st-loc.on{color:#3ddc84;border-color:rgba(61,220,132,.5);background:rgba(61,220,132,.1)}
.st-kid{display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 3px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--txt);font:600 12px Inter,Roboto,Arial,sans-serif;cursor:pointer;max-width:150px}
.st-kid .av{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#b8282f;color:#fff;font-size:11px;font-weight:800;flex:none}
.st-kid .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st-kid.on{border-color:rgba(255,207,92,.7);background:rgba(255,207,92,.12)}
.st-kid.add{padding:3px 10px;color:var(--mut)}
.st-steps{display:flex;gap:4px;margin-top:6px}
.st-steps i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.1)}
.st-steps i.on{background:linear-gradient(90deg,#ff4d5e,#ffcf5c)}
.st-homes{display:flex;flex-direction:column;gap:6px}
.st-home{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;padding:7px 8px;border-radius:9px;background:rgba(255,255,255,.035);border:1px solid transparent;cursor:pointer}
.st-home:hover{border-color:var(--line)}
.st-home .ic{font-size:18px}
.st-home .nm{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-home .eta{font-size:11.5px;color:var(--mut)}
.st-home .eta b{color:var(--gold)}.st-home.done .eta b{color:var(--grn)}
.st-home .x{background:none;border:0;color:var(--mut);cursor:pointer;font-size:14px;padding:2px 4px;border-radius:5px}
.st-home .x:hover{color:var(--red);background:rgba(255,77,94,.12)}
.st-home .bt{display:flex;gap:2px}.st-home .x[data-edit]:hover{color:var(--gold);background:rgba(255,207,92,.12)}
.st-home .tr{font-size:10.5px;color:var(--mut);opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-pop select{width:100%;background:#141a2a;border:1px solid var(--line);border-radius:7px;color:var(--txt);padding:6px 6px;font:12.5px Inter,Roboto,Arial,sans-serif;outline:none}
.st-pop .hint{font-size:10.5px;color:var(--mut);margin-top:4px;line-height:1.35}
.st-empty{font-size:12px;color:var(--mut);line-height:1.5}
.st-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.st-acts .st-btn{font-size:11.5px;padding:5px 8px}
.st-log{display:flex;flex-direction:column;gap:2px;font-size:12px}
.st-log>div{display:flex;justify-content:space-between;gap:8px;padding:4px 2px;border-bottom:1px dashed rgba(255,255,255,.06)}
.st-log>div>span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-log>div>span:last-child{color:var(--mut);white-space:nowrap}
.st-log .home span:first-child{color:var(--gold);font-weight:700}
.st-time{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 12px}
.st-clock{font-size:12px;color:var(--mut);line-height:1.35;min-width:150px}
.st-clock b{color:var(--txt);font-size:14px}
.st-range{position:relative;height:26px}
.st-range input{position:absolute;inset:0;width:100%;margin:0;appearance:none;-webkit-appearance:none;background:transparent;cursor:pointer}
.st-range input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:var(--trk)}
.st-range input::-moz-range-track{height:6px;border-radius:3px;background:var(--trk)}
.st-range input::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;margin-top:-6px;background:#fff;border:3px solid var(--red);box-shadow:0 0 10px rgba(255,77,94,.8)}
.st-range input::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid var(--red)}
.st-marks{position:absolute;left:9px;right:9px;top:19px;height:8px;pointer-events:none}
.st-marks i{position:absolute;top:0;width:2px;height:6px;margin-left:-1px;background:var(--gold);border-radius:1px}
.st-spd{display:flex;gap:6px;align-items:center}
.st-wl{display:flex;flex-direction:column;gap:4px;max-height:170px;overflow:auto}
.st-wl div{display:flex;align-items:center;gap:8px;padding:5px 6px 5px 8px;border-radius:8px;background:rgba(255,255,255,.035);font-size:12.5px}
.st-wl div span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st-wl div button{background:none;border:0;color:var(--mut);cursor:pointer;font-size:13px;padding:1px 4px;border-radius:5px}
.st-wl div button:hover{color:var(--red);background:rgba(255,77,94,.12)}
.st-wrow{display:flex;gap:6px;margin-top:8px}
.st-wrow input{flex:1;min-width:0;background:rgba(255,255,255,.06);border:1px solid var(--line);border-radius:7px;color:var(--txt);padding:6px 8px;font:12.5px Inter,Roboto,Arial,sans-serif;outline:none}
.st-wrow input:focus{border-color:rgba(255,207,92,.6)}
.st-wn{font-size:11.5px;color:var(--mut);margin-top:7px}
@media (max-width:1100px){.st-app{height:auto}.st-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}.st-main{flex:none;grid-template-columns:1fr}.st-side{overflow:visible}.st-map{min-height:420px}}
@media (max-width:560px){.st-camctl .st-btn{padding:6px 8px;font-size:12px}.st-banner{top:54px}.st-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.st-tile{padding:9px 10px 8px}.st-tile:after{font-size:16px;right:6px;top:5px}.st-tl{font-size:9.5px;letter-spacing:.6px;padding-right:20px}.st-tval{font-size:18px}.st-time{grid-template-columns:1fr}.st-clock{min-width:0}.st-now{font-size:17px}}
`;
root.innerHTML = '';
style.textContent += LETTER_CSS;
root.appendChild(style);
const wrap = document.createElement('div');
wrap.className = 'st-app';
wrap.innerHTML = `
<div class="st-lights">${'<i></i>'.repeat(48)}</div>
<div class="st-head">
  <div class="st-brand"><div class="st-logo">🎅</div><div><div class="st-title"><b>Santa</b> Tracker</div><div class="st-status" data-k="status"></div></div></div>
  <div class="st-ctrls">
    <div class="st-seg"><button class="st-btn" data-a="live">● Live</button><button class="st-btn gold" data-a="replay">▶ Replay</button></div>
    <div class="st-spd" data-k="spd"><div class="st-seg"><button class="st-btn gold" data-s="1" title="Real time">×1</button><button class="st-btn gold" data-s="5">×5</button><button class="st-btn gold" data-s="60">×60</button><button class="st-btn gold" data-s="600">×600</button><button class="st-btn gold" data-s="3600">×3600</button></div></div>
    <button class="st-btn" data-a="follow">🎯 Follow Santa</button>
    <button class="st-btn st-music" data-a="music">🎵 Music</button>
    <button class="st-btn" data-a="snow">❄ Snow</button>
    <button class="st-btn" data-a="units"></button>
    <button class="st-btn" data-a="tv" title="Full-screen TV mode (Esc to exit)">📺 TV mode</button>
  </div>
</div>
<div class="st-cta" data-k="cta" hidden></div>
<div class="st-tiles">${['presents', 'cookies', 'dist', 'speed', 'alt', 'stops'].map(k => `<div class="st-tile" data-t="${k}"><div class="st-tl"></div><div class="st-tval"></div><div class="st-ts"></div></div>`).join('')}</div>
<div class="st-main">
  <div class="st-map">
    <canvas></canvas>
    <div class="st-maptools"><div class="st-seg st-mapsw"><button class="st-btn" data-a="globe" title="3D globe">🌍 Globe</button><button class="st-btn" data-a="flat" title="Dot-matrix world map">▦ Matrix</button></div><button class="st-btn st-cambtn" data-a="cam" title="The view from Santa’s sleigh">🎥 Sleigh Cam</button><button class="st-btn st-cambtn" data-a="earth" title="Night, day and night, or day imagery">🌙 Night</button></div>
    <div class="st-camf" data-k="camf" hidden><div class="st-camh"><span>🎥 Sleigh Cam</span><button data-a="camfs" title="Full screen">⛶</button><button data-a="cam" title="Close">✕</button></div><div class="st-camb"><div class="st-camctl"><div class="st-seg"><button class="st-btn" data-a="live">● Live</button><button class="st-btn gold" data-a="replay">▶ Replay</button></div><div class="st-seg st-camspd"><button class="st-btn gold" data-s="1">×1</button><button class="st-btn gold" data-s="5">×5</button><button class="st-btn gold" data-s="60">×60</button><button class="st-btn gold" data-s="600">×600</button><button class="st-btn gold" data-s="3600">×3600</button></div><button class="st-btn" data-a="earth">🌙 Night</button><button class="st-btn gold on" data-a="preview" data-k="campv">🏠 Arrive home</button><button class="st-btn" data-a="camfs" title="Exit full screen">✕</button></div></div><div class="st-camr" title="Resize"></div></div>
    <div class="st-legend"><span><em style="background:#ff4d5e;box-shadow:0 0 6px #ff4d5e"></em>Santa</span><span><em style="background:#ffcf5c"></em>Delivered</span><span><em style="background:rgba(191,227,255,.5)"></em>Still to visit</span><span><em style="background:#3ddc84"></em>Your locations</span></div>
    <div class="st-zoom"><button class="st-btn" data-z="in" title="Zoom in">+</button><button class="st-btn" data-z="out" title="Zoom out">−</button><button class="st-btn" data-z="home" title="Centre on your location">🏠</button><button class="st-btn" data-z="fit" title="Whole world">⤢</button></div>
    <div class="st-count" data-k="count" hidden><div><div class="st-cl" data-k="cl"></div><div class="st-cd" data-k="cd"></div><div class="st-cm" data-k="cm"></div><div class="st-ws" data-k="ws"></div><button class="st-btn gold on" data-a="replay">▶ Watch a replay of the whole journey</button></div></div>
    <div class="st-banner" data-k="banner" hidden><span>📍 <span class="st-bn-c">Click anywhere on the map to drop a pin · Esc to cancel</span><span class="st-bn-t">Tap the map to drop a pin</span></span><button class="st-btn" data-a="addx">Cancel</button></div>
    <div class="st-tip" data-k="tip" hidden></div>
    <div class="st-toasts" data-k="toasts"></div>
  </div>
  <div class="st-side">
    <div class="st-card"><div class="st-ch"><span>Santa right now</span><span data-k="lt"></span></div><div class="st-now" data-k="now"></div><div class="st-next" data-k="next"></div><div class="st-bar"><i data-k="bar"></i></div></div>
    <div class="st-card"><div class="st-ch"><span>🏠 Your locations</span><span data-k="hc"></span></div><div data-k="hero"></div><div class="st-homes" data-k="homes"></div>
      <div class="st-acts"><button class="st-btn" data-a="add">📍 Drop a pin</button><button class="st-btn" data-a="coords">⌨ Coordinates</button><button class="st-btn" data-a="geo">🛰 Use my location</button></div></div>
    <div class="st-card"><div class="st-ch"><span>✉ Letters to Santa</span><span data-k="wc"></span></div><div class="st-kids" data-k="kids"></div>
      <div class="st-wrow"><input data-k="kn" maxlength="30" placeholder="Child’s name (optional)" aria-label="Child's name"></div><div class="st-wl" data-k="wish" style="margin-top:6px"></div>
      <div class="st-wrow"><input data-k="wi" maxlength="60" placeholder="Add a present to the list…" aria-label="Wish list item"><button class="st-btn gold on" data-a="wadd">Add</button></div><div class="st-wn" data-k="wn"></div><div class="st-acts" data-k="wacts"></div></div>
    <div class="st-card" style="flex:1;min-height:150px"><div class="st-ch"><span>📜 Delivery log</span><span data-k="lc"></span></div><div class="st-log" data-k="log"></div></div>
  </div>
</div>
<div class="st-time">
  <div class="st-clock" data-k="clock"></div>
  <div class="st-range"><input type="range" min="0" max="10000" step="1" data-k="range" aria-label="Journey timeline"><div class="st-marks" data-k="marks"></div></div>
  <div class="st-clock" style="text-align:right" data-k="clock2"></div>
</div>`;
root.appendChild(wrap);
Object.assign(root.style, { height: '100%' });
function fitHeight(el, minH) {
  const host = el.closest('.react-grid-item');
  if (!host) return null;
  const apply = () => { if (matchMedia('(max-width:1100px)').matches && !el.classList.contains('st-tv')) { el.style.height = 'auto'; return; } const off = el.getBoundingClientRect().top - host.getBoundingClientRect().top; el.style.height = Math.max(minH, host.clientHeight - off - 10) + 'px'; };
  el.__fit = apply; apply(); const o = new ResizeObserver(() => { if (document.fullscreenElement !== el) apply(); }); o.observe(host); return o;
}
const fitObs = fitHeight(root, 640);
const $ = k => wrap.querySelector(`[data-k="${k}"]`);
const tiles = {}; wrap.querySelectorAll('.st-tile').forEach(el => { tiles[el.dataset.t] = { el, l: el.children[0], v: el.children[1], s: el.children[2] }; });
const mapEl = wrap.querySelector('.st-map'), canvas = mapEl.querySelector('canvas'), ctx = canvas.getContext('2d');
const rangeEl = $('range');

const PS = ['Rudolph says hello and hopes you’ve been practising your Christmas songs!', 'Rudolph has asked me to remind you that carrots are his favourite!',
  'One of my elves accidentally wrapped himself in Christmas paper today.', 'Mrs Claus says I mustn’t eat too many mince pies this year.',
  'The reindeer have been practising their rooftop landings.', 'An elf has just checked my flight plan. Your home is definitely on it!'];
let kidsAll = LS.get('kids', null), lastLetterUi = '', lastLetterHomes = null;
if (!kidsAll || typeof kidsAll !== 'object' || Array.isArray(kidsAll)) {
  kidsAll = {};
  const old = LS.get('wishes', []);
  if (Array.isArray(old) && old.length) kidsAll[homes[0] ? homes[0].name : ''] = [{ name: '', wishes: old.slice(0, 30), sent: null, sentList: null }];
}
const saveKids = () => LS.set('kids', kidsAll);
const letterHomes = () => X.route.filter(p => p.kind === 'home');
const blankKid = k => !k || (!String(k.name || '').trim() && !(k.wishes || []).length && !k.sent);
function letterKey() {
  const hs = letterHomes();
  if (!hs.length) return '';
  if (!hs.some(h => h.name === S.lk)) S.lk = hs[0].name;
  const loose = (kidsAll[''] || []).filter(k => !blankKid(k));
  if (loose.length) { kidsAll[S.lk] = (kidsAll[S.lk] || []).filter(k => !blankKid(k)).concat(loose).slice(0, 8); delete kidsAll['']; saveKids(); }
  return S.lk;
}
function kidList() {
  const k = letterKey();
  if (!Array.isArray(kidsAll[k]) || !kidsAll[k].length) kidsAll[k] = [{ name: '', wishes: [], sent: null, sentList: null }];
  return kidsAll[k];
}
function curKid() { const l = kidList(); S.kid = clamp(S.kid || 0, 0, l.length - 1); return l[S.kid]; }
const niceName = n => { n = String(n || '').trim(); return n && n === n.toLowerCase() ? n.replace(/(^|[\s-])(\S)/g, (m, a, c) => a + c.toUpperCase()) : n; };
const kidLabel = (k, i) => niceName(k.name) || 'Child ' + (i + 1);
const MASS = /^(money|cash|chocolate|sweets|candy|lego|slime|clothes|music|snow|time|food|makeup|make-up|jewellery|jewelry|paint|glitter|cake|toys|books)$/i;
function withArticle(w) {
  const t = String(w).trim(), first = t.split(/\s+/)[0], last = t.split(/\s+/).pop();
  if (!t || /^[A-Z0-9]/.test(t) || /^(a|an|the|some|my|any|more|lots|loads|two|three|few|several|new pair|anything|something|everything)(\s|$)/i.test(t) || MASS.test(t) || MASS.test(first) || (/s$/i.test(last) && !/(ss|us|is)$/i.test(last))) return t;
  return (/^(?:[aeio]|u(?!ni|se|sb|ku))/i.test(t) || /^hour/i.test(t) ? 'an ' : 'a ') + t;
}
function renderLetters() {
  const hs = letterHomes(), list = kidList(), kid = curKid();
  lastLetterHomes = hs.map(h => h.name).join('|');
  $('kids').innerHTML = (hs.length > 1 ? `<div class="st-locs">${hs.map(h => `<button class="st-loc ${h.name === S.lk ? 'on' : ''}" data-lk="${esc(h.name)}" title="Letters for ${esc(h.name)}">🏠 ${esc(h.name)}</button>`).join('')}</div>` : '') +
    list.map((k, i) => `<button class="st-kid ${i === S.kid ? 'on' : ''}" data-kid="${i}" title="${esc(kidLabel(k, i))}"><span class="av">${esc((k.name.trim().charAt(0) || '?').toUpperCase())}</span><span class="nm">${esc(kidLabel(k, i))}</span></button>`).join('') +
    (list.length < 8 ? '<button class="st-kid add" data-a="kadd">＋ Add child</button>' : '');
  const kn = $('kn'); if (document.activeElement !== kn) kn.value = kid.name;
  $('wi').placeholder = kid.name ? `Add a present to ${niceName(kid.name)}’s list…` : 'Add a present to the list…';
  $('wish').innerHTML = kid.wishes.map((w, i) => `<div><span>🎁 ${esc(w)}</span><button data-wdel="${i}" title="Remove">✕</button></div>`).join('');
  const n = list.reduce((a, k) => a + k.wishes.length, 0);
  $('wc').textContent = n ? n + (n === 1 ? ' wish' : ' wishes') : '';
  lastLetterUi = '';
}
function addWish() {
  const inp = $('wi'), v = inp.value.trim().slice(0, 60), kid = curKid();
  if (!v || kid.wishes.length >= 30) return;
  kid.wishes.push(v); saveKids(); inp.value = ''; renderLetters(); inp.focus();
}
const letterStage = k => { if (!k.sent) return 0; const e = Date.now() - k.sent; return e < 5e3 ? 1 : e < 14e3 ? 2 : e < 26e3 ? 3 : 4; };
renderLetters();

// ---------- music ----------
const SONGS = [
  { name: 'Jingle Bells', bpm: 150, bar: 4, pickup: 0, bass: 'G G G G C G A D G G G G C G D G',
    mel: 'B4 1 B4 1 B4 2 B4 1 B4 1 B4 2 B4 1 D5 1 G4 1.5 A4 .5 B4 4 C5 1 C5 1 C5 1.5 C5 .5 C5 1 B4 1 B4 1 B4 .5 B4 .5 B4 1 A4 1 A4 1 B4 1 A4 2 D5 2 ' +
         'B4 1 B4 1 B4 2 B4 1 B4 1 B4 2 B4 1 D5 1 G4 1.5 A4 .5 B4 4 C5 1 C5 1 C5 1 C5 1 C5 1 B4 1 B4 1 B4 .5 B4 .5 D5 1 D5 1 C5 1 A4 1 G4 4' },
  { name: 'We Wish You a Merry Christmas', bpm: 168, bar: 3, pickup: 1, bass: 'G C A D E C D G',
    mel: 'D4 1 G4 1 G4 .5 A4 .5 G4 .5 F#4 .5 E4 1 E4 1 E4 1 A4 1 A4 .5 B4 .5 A4 .5 G4 .5 F#4 1 D4 1 D4 1 B4 1 B4 .5 C5 .5 B4 .5 A4 .5 G4 1 E4 1 D4 .5 D4 .5 E4 1 A4 1 F#4 1 G4 3' },
  { name: 'Deck the Halls', bpm: 132, bar: 4, pickup: 0, bass: 'G G D G G G D G G G D G',
    mel: ('D5 1.5 C5 .5 B4 1 A4 1 G4 1 A4 1 B4 1 G4 1 A4 .5 B4 .5 C5 .5 A4 .5 B4 1.5 A4 .5 G4 1 F#4 1 G4 2 ').repeat(3).trim() }
];
const noteHz = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); const semi = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return 440 * Math.pow(2, (12 * (+m[3] + 1) + semi - 69) / 12); };
const M = window.__santaMusic || (window.__santaMusic = { on: false, ctx: null, master: null, timer: 0, watch: 0, song: 0, host: null });
M.host = root;
const RADIO = { name: 'Christmas FM', url: 'https://christmasfm.cdnstream1.com/2547_128.mp3', site: 'christmasfm.com' };
function radioStop() {
  if (M.abort) { try { M.abort.abort(); } catch (e) {} M.abort = null; }
  if (M.audio) { try { M.audio.onerror = null; M.audio.pause(); M.audio.removeAttribute('src'); M.audio.load(); } catch (e) {} }
  if (M.msUrl) { try { URL.revokeObjectURL(M.msUrl); } catch (e) {} M.msUrl = null; }
  M.now = '';
}
function radioFail() { if (M.on && M.kind === 'radio') { radioStop(); toast('📻 Christmas radio isn’t available right now - playing some carols instead.'); synthStart(); ui(); } }
function onSong(meta) {
  const m = /StreamTitle='(.*?)';/.exec(meta); const title = m && m[1].trim();
  if (!title || title === M.now || !M.on) return;
  M.now = title; toast('🎶 Now playing: ' + title.replace(' - ', ' – ')); ui();
}
function radioPlain() {
  radioStop();
  const a = M.audio || (M.audio = new Audio());
  a.src = RADIO.url; a.volume = 0.7; a.onerror = radioFail;
  const p = a.play(); if (p && p.catch) p.catch(e => { if (e && e.name !== 'AbortError') radioFail(); });
}
function radioStream() {
  radioStop();
  const a = M.audio || (M.audio = new Audio()), ms = new MediaSource(), ctrl = new AbortController();
  M.abort = ctrl; M.msUrl = URL.createObjectURL(ms); a.src = M.msUrl; a.volume = 0.7; a.onerror = null;
  const p = a.play(); if (p && p.catch) p.catch(() => {});
  setTimeout(() => { if (M.on && M.kind === 'radio' && M.abort === ctrl && a.currentTime < 0.5) { const now = M.now; radioPlain(); M.now = now; } }, 8000);
  ms.addEventListener('sourceopen', async () => {
    let sb; try { sb = ms.addSourceBuffer('audio/mpeg'); sb.mode = 'sequence'; } catch (e) { radioPlain(); return; }
    const queue = [];
    const join = parts => { let n = 0; parts.forEach(x => { n += x.length; }); const o = new Uint8Array(n); let k = 0; parts.forEach(x => { o.set(x, k); k += x.length; }); return o; };
    const pump = () => {
      if (sb.updating || !queue.length || ctrl.signal.aborted) return;
      try { if (sb.buffered.length && a.currentTime - sb.buffered.start(0) > 90) { sb.remove(sb.buffered.start(0), a.currentTime - 30); return; } } catch (e) {}
      try { sb.appendBuffer(join(queue.splice(0))); } catch (e) {}
    };
    sb.addEventListener('updateend', () => { pump(); if (a.paused && M.on && sb.buffered.length && sb.buffered.end(0) > 0.5) { const q = a.play(); if (q && q.catch) q.catch(() => {}); } });
    try {
      const res = await fetch(RADIO.url, { headers: { 'Icy-MetaData': '1' }, signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok || !res.body) throw new Error('stream ' + res.status);
      const metaint = parseInt(res.headers.get('icy-metaint') || '0', 10), reader = res.body.getReader(), dec = new TextDecoder();
      let left = metaint, metaLeft = -1, meta = [];
      for (;;) {
        const r = await reader.read(); if (r.done) break;
        const v = r.value, out = []; let i = 0;
        while (i < v.length) {
          if (!metaint) { out.push(v.subarray(i)); break; }
          if (metaLeft < 0 && left > 0) { const n = Math.min(left, v.length - i); out.push(v.subarray(i, i + n)); i += n; left -= n; }
          else if (metaLeft < 0) { metaLeft = v[i++] * 16; meta = []; if (!metaLeft) { metaLeft = -1; left = metaint; } }
          else { const n = Math.min(metaLeft, v.length - i); meta.push(v.slice(i, i + n)); i += n; metaLeft -= n; if (!metaLeft) { onSong(dec.decode(join(meta))); metaLeft = -1; left = metaint; } }
        }
        if (out.length) { queue.push(join(out)); pump(); }
      }
    } catch (e) { if (!ctrl.signal.aborted) radioPlain(); }
  }, { once: true });
}
function radioStart() {
  M.kind = 'radio';
  toast('🎄 Playing ' + RADIO.name + ' (' + RADIO.site + ') - classic Christmas hits, in aid of children’s charities.');
  if (window.MediaSource && MediaSource.isTypeSupported && MediaSource.isTypeSupported('audio/mpeg') && window.fetch && window.AbortController) radioStream();
  else radioPlain();
}
function musicStop() {
  radioStop();
  M.on = false; M.gen = (M.gen || 0) + 1; clearTimeout(M.timer); clearInterval(M.watch);
  const ac = M.ctx; M.ctx = null; M.master = null; M.noise = null;
  if (ac) { try { ac.close(); } catch (e) {} }
}
function playSong() {
  if (!M.on) return;
  const gen = M.gen, ac = M.ctx; if (!ac) return;
  const song = SONGS[M.song % SONGS.length], spb = 60 / song.bpm, t0 = ac.currentTime + 0.12;
  const master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination); M.master = master;
  if (!M.noise) { const b = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; M.noise = b; }
  const tone = (f, at, dur, vol, type, partial) => {
    const g = ac.createGain(); g.connect(master);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    [[f, type, 1], [f * 2.001, 'sine', partial], [f * 3.98, 'sine', partial * 0.35]].forEach(([fr, ty, a]) => {
      if (!a) return; const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.frequency.value = fr; og.gain.value = a;
      o.connect(og); og.connect(g); o.start(at); o.stop(at + dur + 0.05);
    });
  };
  const bells = at => {
    const src = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = M.noise; hp.type = 'highpass'; hp.frequency.value = 7000; g.gain.setValueAtTime(0.05, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    src.connect(hp); hp.connect(g); g.connect(master); src.start(at); src.stop(at + 0.12);
  };
  const ev = song.mel.split(/\s+/); let beat = 0;
  for (let i = 0; i < ev.length; i += 2) { const d = parseFloat(ev[i + 1]); tone(noteHz(ev[i]), t0 + beat * spb, Math.max(0.25, d * spb * 1.6), 0.16, 'triangle', 0.5); beat += d; }
  const roots = song.bass.split(' ');
  roots.forEach((r, bi) => {
    const bt = song.pickup + bi * song.bar, f = noteHz(r + '2'), f5 = f * 1.4983;
    for (let k = 0; k < song.bar; k++) tone(k === 0 ? f : (song.bar === 3 ? f5 : (k === 2 ? f5 : f)), t0 + (bt + k) * spb, spb * 0.9, k === 0 ? 0.13 : 0.07, 'sine', 0);
  });
  for (let b = 0; b < beat; b += 0.5) bells(t0 + b * spb);
  M.timer = setTimeout(() => { if (!M.on || gen !== M.gen || ac !== M.ctx) return; try { master.disconnect(); } catch (e) {} M.song++; playSong(); if (typeof ui === 'function') ui(); }, (beat + 1.5) * spb * 1000);
}
function musicStart() {
  M.on = true;
  clearInterval(M.watch);
  M.watch = setInterval(() => { if (!M.host || !M.host.isConnected) musicStop(); }, 1500);
  radioStart();
}
function synthStart() {
  M.kind = 'synth';
  try {
    if (!M.ctx) M.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (M.ctx.state === 'suspended') M.ctx.resume();
  } catch (e) { return; }
  clearTimeout(M.timer); M.gen = (M.gen || 0) + 1; M.on = true; playSong();
}

// ---------- shared models ----------
const REINDEER = [['Dasher', .10], ['Dancer', .14], ['Prancer', .17], ['Vixen', .12], ['Comet', .16], ['Cupid', .13], ['Donner', .42], ['Blitzen', .20], ['Rudolph', 0]];
function energies(t) {
  const st = stateAt(t), p = clamp((t - S.journeyStart) / (S.journeyEnd - S.journeyStart), 0, 1);
  const hoursHome = st.phase === 'post' ? (t - S.journeyEnd) / HOUR : 0;
  return REINDEER.map(([n, rate], i) => {
    let e = 100 - rate * 100 * p;
    if (n === 'Donner' && p > 0.55) e += 28;
    e = clamp(e, 0, 100);
    if (st.phase === 'post') e = Math.min(100, e + hoursHome * 6);
    return { n, e, i };
  });
}
function workshop(t) {
  const dec1 = Date.UTC(Y, 11, 1), d = clamp((t - dec1) / (S.journeyStart - dec1), 0, 1), j = k => Math.sin(t / 7e3 + k) * 0.15;
  return {
    d,
    items: [
      ['Toy manufacturing', clamp(95 + 5 * Math.pow(d, 0.6) + j(1), 0, 100)],
      ['Present wrapping', clamp(80 + 20 * d + j(2), 0, 100)],
      ['Nice list verification', clamp(90 + 10 * Math.pow(d, 0.8) + j(3), 0, 100)],
      ['Sleigh maintenance', d > 0.6 ? 100 : clamp(90 + 16 * d, 0, 100)],
      ['Navigation systems', 100],
      ['Carrot stockpiling', clamp(70 + 30 * d + j(4), 0, 100)]
    ],
    elves: 12000 + Math.round(482 * d + 37 * Math.sin(t / 61e3)),
    rate: 8412 + Math.round(640 * Math.sin(t / 9e3) + 210 * Math.sin(t / 2.3e3))
  };
}
const countriesVisited = t => new Set(route.filter(r => r.kind === 'city' && t >= r.t).map(r => r.country)).size;

// ---------- formatting ----------
const NF = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const fmtN = n => NF.format(Math.round(n));
const fmtBig = n => n >= 1e9 ? (n / 1e9).toFixed(3) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : fmtN(n);
const dU = km => S.units === 'mi' ? km * 0.621371 : km;
const fmtDist = km => fmtN(dU(km)) + ' ' + S.units;
const fmtTimeLocal = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const fmtDateLocal = t => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const pad = n => String(n).padStart(2, '0');
const fmtUTC = t => { const d = new Date(t); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
const fmtAt = (t, tz) => { const d = new Date(t + tz * HOUR); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
function fmtDur(ms) {
  ms = Math.max(0, ms); const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  if (d) return `${d}d ${h}h`; if (h) return `${h}h ${pad(m)}m`; if (m) return `${m}m ${pad(s % 60)}s`; return `${s % 60}s`;
}
const placeName = r => r.kind === 'home' ? r.name : `${r.name}, ${r.country}`;
const atName = n => /^\s*(my\s+)?(home|house)\s*$/i.test(n) ? 'your home' : n;
const PREP = ['Elves wrapping the last few billion presents', 'Reindeer carb-loading on carrots', 'Checking the Nice list (twice)', 'Polishing Rudolph’s nose', 'Waxing the sleigh runners', 'Mrs. Claus reviewing the flight plan', 'Loading the sleigh, very carefully', 'Calibrating the chimney-descent system'];

// ---------- view ----------
let W = 0, H = 0, DPR = 1;
const V = S.view || (S.view = { cx: 0, cy: 22, k: 0 });
const kMin = () => Math.max(W / 360, H / 180);
function clampView() {
  V.k = clamp(V.k || kMin(), kMin(), 90);
  const half = H / 2 / V.k; V.cy = clamp(V.cy, -90 + half, 90 - half);
  V.cx = wrapLon(V.cx);
}
function fitView() { V.k = Math.max(kMin(), H / 155); V.cy = 18; V.cx = 10; clampView(); }
if (S.globe === undefined) S.globe = LS.get('globe', true);
const EARTH = { night: '🌙 Night', both: '🌓 Day & night', day: '☀ Day' };
if (!EARTH[S.earth]) S.earth = EARTH[LS.get('earth', 'night')] ? LS.get('earth', 'night') : 'night';
const DAY = { img: null, cols: {}, state: 0 };
function dayCols(step) {
  if (DAY.state === 0) {
    DAY.state = 1;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try { const cv = document.createElement('canvas'); cv.width = 720; cv.height = 360; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 720, 360); DAY.img = x.getImageData(0, 0, 720, 360).data; DAY.state = 2; } catch (e) { DAY.state = 3; } };
    im.onerror = () => { DAY.state = 3; };
    im.src = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=BlueMarble_NextGeneration&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=720&HEIGHT=360&FORMAT=image/jpeg';
  }
  if (DAY.state !== 2) return null;
  if (DAY.cols[step]) return DAY.cols[step];
  const d = LAND.dots[step], out = new Uint8Array(d.length / 2), q = v => Math.min(5, Math.round(v / 51));
  for (let i = 0; i < d.length; i += 2) {
    const px = Math.min(719, Math.max(0, Math.floor((d[i] + 180) * 2))), py = Math.min(359, Math.max(0, Math.floor((90 - d[i + 1]) * 2))), o = (py * 720 + px) * 4;
    out[i >> 1] = q(DAY.img[o] * 1.35) * 36 + q(DAY.img[o + 1] * 1.35) * 6 + q(DAY.img[o + 2] * 1.35);
  }
  return (DAY.cols[step] = out);
}
const dayPaths = () => Array.from({ length: 216 }, () => null);
function fillDay(c, paths) {
  for (let k = 0; k < 216; k++) if (paths[k]) { c.fillStyle = `rgb(${Math.floor(k / 36) * 51},${Math.floor(k / 6) % 6 * 51},${k % 6 * 51})`; c.fill(paths[k]); }
}
const GV = S.gv || (S.gv = { lon: 10, lat: 20, z: 1 });
const gR = () => Math.min(W, H) * 0.44 * GV.z;
const gPx = () => gR() * Math.PI / 180;
let gs0 = 0, gc0 = 1;
function gSetup() { gs0 = Math.sin(rad(GV.lat)); gc0 = Math.cos(rad(GV.lat)); }
function gp(lon, lat) {
  const p = rad(lat), l = rad(lon - GV.lon), cp = Math.cos(p), sp = Math.sin(p), cl = Math.cos(l);
  const z = gs0 * sp + gc0 * cp * cl; if (z < 0) return null;
  const R = gR(); return [W / 2 + R * cp * Math.sin(l), H / 2 - R * (gc0 * sp - gs0 * cp * cl), z];
}
function gInv(px, py) {
  const R = gR(), x = (px - W / 2) / R, y = (H / 2 - py) / R, rho = Math.hypot(x, y);
  if (rho > 1) return null; if (rho < 1e-9) return { lat: GV.lat, lon: GV.lon };
  const cc = Math.asin(rho), sc = Math.sin(cc), co = Math.cos(cc);
  return { lat: deg(Math.asin(co * gs0 + y * sc * gc0 / rho)), lon: wrapLon(GV.lon + deg(Math.atan2(x * sc, rho * gc0 * co - y * gs0 * sc))) };
}
function gClamp() { GV.z = clamp(GV.z, 0.6, 12); GV.lat = clamp(GV.lat, -80, 80); GV.lon = wrapLon(GV.lon); gSetup(); }
function toScreen(lon, lat) {
  if (S.globe) return gp(lon, lat);
  return [sx(nearCopy(lon)), sy(lat), 1];
}
function focusOn(lat, lon, k) { S.follow = false; V.cx = lon; V.cy = lat; V.k = Math.max(V.k, k); clampView(); GV.lon = lon; GV.lat = lat; GV.z = Math.max(GV.z, k / 4); gClamp(); }
function resize() {
  const r = mapEl.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(50, r.width); H = Math.max(50, r.height);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  if (!V.k) fitView(); clampView(); gClamp();
}
const sx = lon => W / 2 + (lon - V.cx) * V.k;
const sy = lat => H / 2 - (lat - V.cy) * V.k;
function copies() {
  const lo = V.cx - W / 2 / V.k, hi = V.cx + W / 2 / V.k, out = [];
  for (let o = -720; o <= 720; o += 360) if (o + 180 >= lo - 5 && o - 180 <= hi + 5) out.push(o);
  return out;
}
const nearCopy = lon => { let best = lon, bd = Infinity; for (let o = -720; o <= 720; o += 360) { const d = Math.abs(lon + o - V.cx); if (d < bd) { bd = d; best = lon + o; } } return best; };

// ---------- night ----------
const night = document.createElement('canvas'); night.width = 360; night.height = 180;
const nctx = night.getContext('2d'); const nimg = nctx.createImageData(360, 180);
let nightT = -Infinity;
function updateNight(t) {
  if (Math.abs(t - nightT) < 60e3) return; nightT = t;
  const sun = sunAt(t), sl = Math.sin(rad(sun.lat)), cl = Math.cos(rad(sun.lat));
  for (let j = 0; j < 180; j++) {
    const lat = rad(89.5 - j), a = Math.sin(lat) * sl, b = Math.cos(lat) * cl;
    for (let i = 0; i < 360; i++) {
      const alt = a + b * Math.cos(rad(-179.5 + i - sun.lon));
      const n = clamp((0.08 - alt) / 0.28, 0, 1), p = (j * 360 + i) * 4;
      nimg.data[p] = 2; nimg.data[p + 1] = 5; nimg.data[p + 2] = 18; nimg.data[p + 3] = Math.round(n * 200);
    }
  }
  nctx.putImageData(nimg, 0, 0);
}

// ---------- particles ----------
const flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, s: 0.02 + Math.random() * 0.05, d: Math.random() * 6 }));
const sparks = [], confetti = [];
const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.1 + 0.2, p: Math.random() * 6 }));

// ---------- clock ----------
let lastWall = performance.now();
function nowT() {
  if (S.mode === 'replay') return S.simT;
  return Date.now();
}
function startReplay() {
  S.mode = 'replay';
  if (S.simT === null || S.simT < S.journeyStart - 20 * MIN || S.simT > S.journeyEnd) S.simT = S.journeyStart - 2 * MIN;
  S.follow = true; ui();
}

// ---------- drawing ----------
let hover = null, frame = 0;
function draw(t, st) {
  const c = ctx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = c.createRadialGradient(W * 0.5, H * 0.45, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
  g.addColorStop(0, '#0c1a36'); g.addColorStop(0.6, '#081127'); g.addColorStop(1, '#040810');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const time = performance.now() / 1000;
  for (const s of stars) { c.globalAlpha = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(time * 1.3 + s.p)); c.fillStyle = '#cfe3ff'; c.fillRect(s.x * W, s.y * H, s.r, s.r); }
  c.globalAlpha = 1;
  if (S.globe) drawGlobe(c, t, st, time); else drawFlat(c, t, st, time);
  drawSanta(c, t, st, time);
}
function drawFlat(c, t, st, time) {
  const cps = copies();
  // graticule
  c.strokeStyle = 'rgba(140,170,220,.07)'; c.lineWidth = 1; c.beginPath();
  for (const o of cps) {
    for (let lo = -180; lo <= 180; lo += 30) { const x = sx(lo + o); c.moveTo(x, sy(90)); c.lineTo(x, sy(-90)); }
    for (let la = -60; la <= 60; la += 30) { c.moveTo(sx(-180 + o), sy(la)); c.lineTo(sx(180 + o), sy(la)); }
  }
  c.stroke();
  // land glow + dots
  c.imageSmoothingEnabled = true;
  for (const o of cps) { c.globalAlpha = 0.13; c.drawImage(LAND.glow, sx(-180 + o), sy(90), 360 * V.k, 180 * V.k); }
  c.globalAlpha = 1;
  const cell = 0.5 * V.k; let step = 8;
  for (const s of [1, 2, 3, 4, 6, 8]) { if (s * cell >= 3.4) { step = s; break; } }
  const dots = LAND.dots[step], sz = clamp(step * cell * 0.5, 1.1, 6), hs = sz / 2;
  const lonLo = V.cx - W / 2 / V.k - 1, lonHi = V.cx + W / 2 / V.k + 1, latLo = V.cy - H / 2 / V.k - 1, latHi = V.cy + H / 2 / V.k + 1;
  const round = sz >= 3.5;
  const lit = st.phase === 'pre' ? null : landTimes(step);
  const pBlue = new Path2D(), pGold = new Path2D(), dc = S.earth === 'night' ? null : dayCols(step), dp = dc && dayPaths();
  for (const o of cps) {
    for (let i = 0; i < dots.length; i += 2) {
      const lon = dots[i] + o, lat = dots[i + 1];
      if (lon < lonLo || lon > lonHi || lat < latLo || lat > latHi) continue;
      const x = sx(lon), y = sy(lat), g = lit && lat > -62 && t >= lit[i >> 1];
      const p = g ? pGold : dc ? (dp[dc[i >> 1]] || (dp[dc[i >> 1]] = new Path2D())) : pBlue;
      if (round) { p.moveTo(x + hs, y); p.arc(x, y, hs, 0, 6.2832); } else p.rect(x - hs, y - hs, sz, sz);
    }
  }
  const pIce = new Path2D(), ice = LAND.iceFlat[step];
  for (const o of cps) for (let i = 0; i < ice.length; i += 2) {
    const lon = ice[i] + o, lat = ice[i + 1];
    if (lon < lonLo || lon > lonHi || lat < latLo || lat > latHi) continue;
    const x = sx(lon), y = sy(lat);
    if (round) { pIce.moveTo(x + hs, y); pIce.arc(x, y, hs * 0.8, 0, 6.2832); } else pIce.rect(x - hs * 0.8, y - hs * 0.8, sz * 0.8, sz * 0.8);
  }
  c.fillStyle = 'rgba(165,205,245,.8)'; c.fill(pBlue); c.fill(pGold); if (dp) fillDay(c, dp);
  if (S.earth !== 'day') {
    updateNight(t);
    for (const o of cps) c.drawImage(night, sx(-180 + o), sy(90), 360 * V.k, 180 * V.k);
  }
  c.fillStyle = 'rgba(214,236,255,.42)'; c.fill(pIce);
  c.save(); c.globalAlpha = 0.6; c.fillStyle = '#ffcc66'; c.shadowColor = 'rgba(255,190,80,.8)'; c.shadowBlur = sz > 2 ? 4 : 0; c.fill(pGold); c.restore();
  const sunP = sunAt(t);
  for (const o of cps) {
    const x = sx(sunP.lon + o), y = sy(sunP.lat); if (x < -120 || x > W + 120) continue;
    const sg = c.createRadialGradient(x, y, 0, x, y, 110);
    sg.addColorStop(0, 'rgba(255,214,120,.22)'); sg.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = sg; c.beginPath(); c.arc(x, y, 110, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(255,220,140,.9)'; c.beginPath(); c.arc(x, y, 3.5, 0, 6.2832); c.fill();
  }
  // route: travelled
  const cur = st.i;
  const legPath = (i, upto) => {
    const s = legs[i].samples, n = s.length / 2, m = upto === undefined ? n : Math.max(1, Math.ceil(upto * (n - 1)) + 1);
    for (const o of cps) { c.moveTo(sx(s[0] + o), sy(s[1])); for (let k = 1; k < m; k++) c.lineTo(sx(s[k * 2] + o), sy(s[k * 2 + 1])); }
  };
  if (st.phase !== 'pre') {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(255,207,92,.16)'; c.lineWidth = 5; c.beginPath();
    const recent = Math.max(0, cur - 8);
    for (let i = 0; i < Math.min(recent, legs.length); i++) legPath(i);
    c.strokeStyle = 'rgba(255,207,92,.13)'; c.lineWidth = 1; c.stroke();
    c.beginPath();
    for (let i = recent; i < Math.min(cur, legs.length); i++) legPath(i);
    c.strokeStyle = 'rgba(255,207,92,.16)'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = 'rgba(255,207,92,.6)'; c.lineWidth = 1.4; c.stroke();
    if (st.phase === 'fly') {
      c.beginPath(); c.strokeStyle = 'rgba(255,220,140,.95)'; c.lineWidth = 2; c.shadowColor = '#ffcf5c'; c.shadowBlur = 10;
      const s = legs[cur].samples, n = s.length / 2, m = st.e * (n - 1);
      for (const o of cps) {
        c.moveTo(sx(s[0] + o), sy(s[1]));
        for (let k = 1; k <= Math.floor(m); k++) c.lineTo(sx(s[k * 2] + o), sy(s[k * 2 + 1]));
        c.lineTo(sx(nearLon(st.lon, s[Math.floor(m) * 2]) + o), sy(st.lat));
      }
      c.stroke();
    }
    c.restore();
  }
  // upcoming legs
  if (st.phase !== 'post') {
    c.save(); c.setLineDash([3, 6]); c.lineDashOffset = -time * 12; c.strokeStyle = 'rgba(191,227,255,.35)'; c.lineWidth = 1.2; c.beginPath();
    for (let i = Math.max(0, cur); i < Math.min(legs.length, cur + 4); i++) legPath(i);
    c.stroke(); c.restore();
  }
  // stops
  const sun = sunAt(t);
  for (const r of offRoute) {
    const dark = sunAltSin(sun, r.lat, r.lon) < 0;
    c.fillStyle = dark ? 'rgba(255,236,190,.45)' : 'rgba(191,227,255,.38)';
    for (const o of cps) {
      const x = sx(r.lon + o), y = sy(r.lat);
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      c.beginPath(); c.arc(x, y, 1.6, 0, 6.2832); c.fill();
    }
  }
  for (let i = 1; i < route.length - 1; i++) {
    const r = route[i]; if (r.kind === 'home') continue;
    const done = t >= r.t + r.dwell * 0.5;
    const dark = sunAltSin(sun, r.lat, r.lon) < 0;
    for (const o of cps) {
      const x = sx(r.lon + o), y = sy(r.lat);
      if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      if (done) {
        const tw = 0.65 + 0.35 * Math.sin(time * 2 + i);
        c.fillStyle = `rgba(255,207,92,${0.18 * tw})`; c.beginPath(); c.arc(x, y, 7, 0, 6.2832); c.fill();
        c.fillStyle = `rgba(255,215,120,${tw})`; c.beginPath(); c.arc(x, y, 2.4, 0, 6.2832); c.fill();
      } else {
        c.fillStyle = dark ? 'rgba(255,236,190,.55)' : 'rgba(191,227,255,.45)';
        c.beginPath(); c.arc(x, y, dark ? 1.9 : 1.6, 0, 6.2832); c.fill();
      }
    }
  }
  // labels near santa when zoomed
  if (V.k > 9) {
    c.font = '600 11px Inter,Roboto,Arial,sans-serif'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(200,220,245,.45)';
    for (const r of offRoute) for (const o of cps) { const x = sx(r.lon + o), y = sy(r.lat); if (x >= 0 && x <= W && y >= 0 && y <= H) c.fillText(r.name, x + 6, y); }
    for (let i = 1; i < route.length - 1; i++) {
      const r = route[i]; if (r.kind === 'home') continue;
      for (const o of cps) {
        const x = sx(r.lon + o), y = sy(r.lat); if (x < 0 || x > W || y < 0 || y > H) continue;
        c.fillStyle = t >= r.t ? 'rgba(255,225,150,.9)' : 'rgba(200,220,245,.6)'; c.fillText(r.name, x + 6, y);
      }
    }
  }
  // homes
  c.textBaseline = 'middle';
  route.forEach(r => {
    if (r.kind !== 'home') return;
    const done = t >= r.t;
    for (const o of cps) {
      const x = sx(r.lon + o), y = sy(r.lat);
      if (x < -60 || x > W + 60 || y < -40 || y > H + 40) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3);
      c.fillStyle = done ? 'rgba(255,207,92,.22)' : `rgba(61,220,132,${0.15 + 0.15 * pulse})`;
      c.beginPath(); c.arc(x, y, 12 + 3 * pulse, 0, 6.2832); c.fill();
      c.font = '17px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff';
      c.fillText(done ? '🎁' : '🏠', x, y);
      c.font = '700 11px Inter,Roboto,Arial,sans-serif'; c.textAlign = 'left';
      const label = r.name, tw = c.measureText(label).width;
      c.fillStyle = 'rgba(6,10,20,.8)'; roundRect(c, x + 13, y - 9, tw + 12, 18, 9); c.fill();
      c.strokeStyle = done ? 'rgba(255,207,92,.6)' : 'rgba(61,220,132,.6)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = done ? '#ffcf5c' : '#3ddc84'; c.fillText(label, x + 19, y + 0.5);
    }
  });
}
function drawPole(c, x, y) {
  const top = y - 16, bot = y + 10;
  c.save();
  c.fillStyle = 'rgba(220,238,255,.3)'; c.beginPath(); c.ellipse(x, bot, 9, 3, 0, 0, 6.2832); c.fill();
  c.fillStyle = '#f4f4f4'; c.fillRect(x - 2, top, 4, bot - top);
  c.fillStyle = '#d6303a'; for (let yy = top; yy < bot; yy += 6) c.fillRect(x - 2, yy, 4, 3);
  const g = c.createRadialGradient(x - 1, top - 4, 0.5, x, top - 3, 4.5);
  g.addColorStop(0, '#fff6c8'); g.addColorStop(1, '#d4a017');
  c.fillStyle = g; c.beginPath(); c.arc(x, top - 3, 4, 0, 6.2832); c.fill();
  c.font = '700 10px Inter,Roboto,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const tw = c.measureText('North Pole').width;
  c.fillStyle = 'rgba(6,10,20,.75)'; roundRect(c, x - tw / 2 - 5, bot + 4, tw + 10, 14, 7); c.fill();
  c.fillStyle = '#e8f2ff'; c.fillText('North Pole', x, bot + 11.5);
  c.restore();
}
function drawSanta(c, t, st, time) {
  const sp = toScreen(st.lon, st.lat);
  const x = sp ? sp[0] : -999, y = sp ? (S.globe ? sp[1] : clamp(sp[1], 24, H - 24)) : -999;
  const pp = toScreen(route[st.phase === 'post' ? route.length - 1 : 0].lon, 90);
  if (pp && (S.globe || pp[1] > -6 || st.phase === 'pre' || st.phase === 'post')) {
    let px = pp[0]; const py = S.globe ? pp[1] : Math.max(pp[1], 24);
    if (Math.hypot(px - x, py - y) < 30) px -= 32;
    drawPole(c, px, py);
  }
  if (st.phase === 'fly' && frame % 2 === 0) sparks.push({ lon: st.lon, lat: st.lat, a: 1, dx: (Math.random() - 0.5) * 0.6, dy: (Math.random() - 0.5) * 0.6, r: 1 + Math.random() * 1.8 });
  if (st.phase === 'deliver' && frame % 4 === 0) sparks.push({ lon: st.lon, lat: st.lat, a: 1, dx: (Math.random() - 0.5) * 3, dy: (Math.random() - 0.5) * 3, r: 1.5 + Math.random() * 2, gift: true });
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i]; p.a -= 0.012; if (p.a <= 0 || sparks.length > 220) { sparks.splice(i, 1); continue; }
    const q = toScreen(p.lon, p.lat); if (!q) continue;
    const px = q[0] + p.dx * (1 - p.a) * 18, py = q[1] + p.dy * (1 - p.a) * 18 + (p.gift ? (1 - p.a) * 10 : 0);
    c.fillStyle = p.gift ? `rgba(255,${120 + Math.round(100 * p.a)},120,${p.a})` : `rgba(255,225,150,${p.a * 0.9})`;
    c.beginPath(); c.arc(px, py, p.r * p.a + 0.3, 0, 6.2832); c.fill();
  }
  const pul = 0.5 + 0.5 * Math.sin(time * 4);
  const halo = c.createRadialGradient(x, y, 2, x, y, 34 + 6 * pul);
  halo.addColorStop(0, 'rgba(255,77,94,.55)'); halo.addColorStop(0.5, 'rgba(255,77,94,.15)'); halo.addColorStop(1, 'rgba(255,77,94,0)');
  c.fillStyle = halo; c.beginPath(); c.arc(x, y, 40, 0, 6.2832); c.fill();
  c.strokeStyle = `rgba(255,77,94,${0.6 - 0.5 * ((time % 1.6) / 1.6)})`; c.lineWidth = 1.5;
  c.beginPath(); c.arc(x, y, 12 + 26 * ((time % 1.6) / 1.6), 0, 6.2832); c.stroke();
  if (st.heading !== null && st.phase === 'fly') {
    const h = rad(st.heading); let hx = Math.sin(h), hy = -Math.cos(h);
    if (S.globe) { const a = gp(st.lon + Math.sin(h) / Math.max(0.2, Math.cos(rad(st.lat))), st.lat + Math.cos(h)); if (a) { const d = Math.hypot(a[0] - x, a[1] - y) || 1; hx = (a[0] - x) / d; hy = (a[1] - y) / d; } }
    const nx = x + hx * 22, ny = y + hy * 22;
    const nose = c.createRadialGradient(nx, ny, 0, nx, ny, 7);
    nose.addColorStop(0, 'rgba(255,60,60,1)'); nose.addColorStop(1, 'rgba(255,60,60,0)');
    c.fillStyle = nose; c.beginPath(); c.arc(nx, ny, 7, 0, 6.2832); c.fill();
  }
  c.fillStyle = 'rgba(10,14,28,.9)'; c.beginPath(); c.arc(x, y, 14, 0, 6.2832); c.fill();
  c.strokeStyle = '#ff4d5e'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#fff'; c.font = '18px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('🎅', x, y + 1 + (st.phase === 'fly' ? Math.sin(time * 5) : 0));
  c.textAlign = 'left';
  if (st.phase === 'deliver' && route[st.i].kind === 'home') {
    if (frame % 2 === 0) for (let k = 0; k < 3; k++) confetti.push({ x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, r: Math.random() * 6.28, c: ['#ff4d5e', '#ffcf5c', '#3ddc84', '#5cc8ff', '#fff'][k + (frame % 3)] });
  }
  for (let i = confetti.length - 1; i >= 0; i--) {
    const p = confetti[i]; p.x += p.vx; p.y += p.vy; p.r += 0.15;
    if (p.y > H + 10) { confetti.splice(i, 1); continue; }
    c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-4, -2, 8, 4); c.restore();
  }
  // snow
  if (S.snow) {
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (const f of flakes) {
      f.y += f.s * 0.016 * 3; f.x += Math.sin(time + f.d) * 0.0003;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      c.globalAlpha = 0.35 + f.r / 4; c.beginPath(); c.arc(f.x * W, f.y * H, f.r, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;
  }
  // vignette
  const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
}
const gNight = document.createElement('canvas'); gNight.width = gNight.height = 160;
const gnctx = gNight.getContext('2d'), gnimg = gnctx.createImageData(160, 160);
function gLine(c, s, from, to) {
  let pen = false;
  for (let k = from; k < to; k++) {
    const p = gp(s[k * 2], s[k * 2 + 1]);
    if (!p) { pen = false; continue; }
    if (pen) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]);
    pen = true;
  }
}
function drawGlobe(c, t, st, time) {
  gSetup();
  const R = gR(), cx = W / 2, cy = H / 2, ppd = gPx();
  const atm = c.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.16);
  atm.addColorStop(0, 'rgba(90,160,255,.32)'); atm.addColorStop(0.35, 'rgba(70,130,230,.12)'); atm.addColorStop(1, 'rgba(60,120,220,0)');
  c.fillStyle = atm; c.beginPath(); c.arc(cx, cy, R * 1.16, 0, 6.2832); c.fill();
  const ocean = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
  if (S.earth === 'night') { ocean.addColorStop(0, '#12264a'); ocean.addColorStop(0.7, '#0a1630'); ocean.addColorStop(1, '#060d1e'); }
  else { ocean.addColorStop(0, '#1f5a9a'); ocean.addColorStop(0.7, '#123f75'); ocean.addColorStop(1, '#0a2850'); }
  c.fillStyle = ocean; c.beginPath(); c.arc(cx, cy, R, 0, 6.2832); c.fill();
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 6.2832); c.clip();
  c.strokeStyle = 'rgba(140,170,220,.09)'; c.lineWidth = 1; c.beginPath();
  const tmp = new Float32Array(2 * 61);
  for (let lo = -180; lo < 180; lo += 30) { for (let k = 0; k <= 60; k++) { tmp[k * 2] = lo; tmp[k * 2 + 1] = -90 + k * 3; } gLine(c, tmp, 0, 61); }
  for (let la = -60; la <= 60; la += 30) { for (let k = 0; k <= 60; k++) { tmp[k * 2] = -180 + k * 6; tmp[k * 2 + 1] = la; } gLine(c, tmp, 0, 61); }
  c.stroke();
  const cell = 0.5 * ppd; let step = 8;
  for (const s of [1, 2, 3, 4, 6, 8]) { if (s * cell >= 3.2) { step = s; break; } }
  const dots = LAND.dots[step], base = clamp(step * cell * 0.55, 1.1, 6), round = base >= 3.5;
  const lit = st.phase === 'pre' ? null : landTimes(step);
  const pBlue = new Path2D(), pGold = new Path2D(), dc = S.earth === 'night' ? null : dayCols(step), dp = dc && dayPaths();
  const l0 = rad(GV.lon);
  for (let i = 0; i < dots.length; i += 2) {
    const la = dots[i + 1] * 0.017453292519943295, lo = dots[i] * 0.017453292519943295 - l0;
    const cp = Math.cos(la), sp = Math.sin(la), cl = Math.cos(lo), z = gs0 * sp + gc0 * cp * cl;
    if (z <= 0.02) continue;
    const x = cx + R * cp * Math.sin(lo), y = cy - R * (gc0 * sp - gs0 * cp * cl);
    if (x < -6 || x > W + 6 || y < -6 || y > H + 6) continue;
    const sz = base * (0.45 + 0.55 * z), hs = sz / 2, g = lit && dots[i + 1] > -62 && t >= lit[i >> 1];
    const p = g ? pGold : dc ? (dp[dc[i >> 1]] || (dp[dc[i >> 1]] = new Path2D())) : pBlue;
    if (round) { p.moveTo(x + hs, y); p.arc(x, y, hs, 0, 6.2832); } else p.rect(x - hs, y - hs, sz, sz);
  }
  const pIce = new Path2D(), ice = LAND.ice[step];
  for (let i = 0; i < ice.length; i += 2) {
    const la = ice[i + 1] * 0.017453292519943295, lo = ice[i] * 0.017453292519943295 - l0;
    const cp = Math.cos(la), sp = Math.sin(la), cl = Math.cos(lo), z = gs0 * sp + gc0 * cp * cl;
    if (z <= 0.02) continue;
    const x = cx + R * cp * Math.sin(lo), y = cy - R * (gc0 * sp - gs0 * cp * cl), hs = base * (0.45 + 0.55 * z) * 0.32;
    if (round) { pIce.moveTo(x + hs, y); pIce.arc(x, y, hs, 0, 6.2832); } else pIce.rect(x - hs, y - hs, hs * 2, hs * 2);
  }
  c.fillStyle = 'rgba(165,205,245,.85)'; c.fill(pBlue); c.fill(pGold); if (dp) fillDay(c, dp);
  const sun = sunAt(t), sp0 = rad(sun.lat), sl0 = rad(sun.lon - GV.lon);
  const SX = Math.cos(sp0) * Math.sin(sl0), SY = gc0 * Math.sin(sp0) - gs0 * Math.cos(sp0) * Math.cos(sl0), SZ = gs0 * Math.sin(sp0) + gc0 * Math.cos(sp0) * Math.cos(sl0);
  const N = 160, d = gnimg.data;
  for (let j = 0; j < N; j++) {
    const y = 1 - (j + 0.5) * 2 / N;
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * 2 / N - 1, r2 = x * x + y * y, p = (j * N + i) * 4;
      if (r2 > 1) { d[p + 3] = 0; continue; }
      const alt = x * SX + y * SY + Math.sqrt(1 - r2) * SZ;
      d[p] = 2; d[p + 1] = 5; d[p + 2] = 18; d[p + 3] = Math.round(clamp((0.08 - alt) / 0.28, 0, 1) * 200);
    }
  }
  gnctx.putImageData(gnimg, 0, 0);
  c.imageSmoothingEnabled = true; if (S.earth !== 'day') c.drawImage(gNight, cx - R, cy - R, R * 2, R * 2);
  c.fillStyle = 'rgba(214,236,255,.45)'; c.fill(pIce);
  c.save(); c.globalAlpha = 0.6; c.fillStyle = '#ffcc66'; c.shadowColor = 'rgba(255,190,80,.8)'; c.shadowBlur = base > 2 ? 4 : 0; c.fill(pGold); c.restore();
  const sunS = gp(sun.lon, sun.lat);
  if (sunS) {
    const sg = c.createRadialGradient(sunS[0], sunS[1], 0, sunS[0], sunS[1], 110);
    sg.addColorStop(0, 'rgba(255,214,120,.22)'); sg.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = sg; c.beginPath(); c.arc(sunS[0], sunS[1], 110, 0, 6.2832); c.fill();
  }
  const limb = c.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
  limb.addColorStop(0, 'rgba(3,6,14,0)'); limb.addColorStop(1, 'rgba(3,6,14,.55)');
  c.fillStyle = limb; c.fillRect(cx - R, cy - R, R * 2, R * 2);
  const cur = st.i;
  const legLine = (i, upto) => { const s = legs[i].samples, n = s.length / 2; gLine(c, s, 0, upto === undefined ? n : Math.max(1, Math.ceil(upto * (n - 1)) + 1)); };
  if (st.phase !== 'pre') {
    c.lineCap = 'round'; c.lineJoin = 'round';
    const recent = Math.max(0, cur - 8);
    c.beginPath(); for (let i = 0; i < Math.min(recent, legs.length); i++) legLine(i);
    c.strokeStyle = 'rgba(255,207,92,.13)'; c.lineWidth = 1; c.stroke();
    c.beginPath(); for (let i = recent; i < Math.min(cur, legs.length); i++) legLine(i);
    c.strokeStyle = 'rgba(255,207,92,.16)'; c.lineWidth = 5; c.stroke();
    c.strokeStyle = 'rgba(255,207,92,.6)'; c.lineWidth = 1.4; c.stroke();
    if (st.phase === 'fly') {
      const s = legs[cur].samples, n = s.length / 2, m = Math.floor(st.e * (n - 1));
      c.save(); c.beginPath(); gLine(c, s, 0, m + 1);
      const a = gp(s[m * 2], s[m * 2 + 1]), b = gp(st.lon, st.lat);
      if (a && b) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
      c.strokeStyle = 'rgba(255,220,140,.95)'; c.lineWidth = 2; c.shadowColor = '#ffcf5c'; c.shadowBlur = 10; c.stroke(); c.restore();
    }
  }
  if (st.phase !== 'post') {
    c.save(); c.setLineDash([3, 6]); c.lineDashOffset = -time * 12; c.strokeStyle = 'rgba(191,227,255,.35)'; c.lineWidth = 1.2; c.beginPath();
    for (let i = Math.max(0, cur); i < Math.min(legs.length, cur + 4); i++) legLine(i);
    c.stroke(); c.restore();
  }
  const labels = ppd > 9;
  c.font = '600 11px Inter,Roboto,Arial,sans-serif'; c.textBaseline = 'middle';
  for (const r of offRoute) {
    const p = gp(r.lon, r.lat); if (!p) continue;
    const a = clamp(p[2] * 3, 0, 1), dark = sunAltSin(sun, r.lat, r.lon) < 0;
    c.fillStyle = dark ? `rgba(255,236,190,${0.45 * a})` : `rgba(191,227,255,${0.38 * a})`;
    c.beginPath(); c.arc(p[0], p[1], 1.6, 0, 6.2832); c.fill();
    if (labels && p[2] > 0.3) { c.fillStyle = 'rgba(200,220,245,.45)'; c.fillText(r.name, p[0] + 6, p[1]); }
  }
  for (let i = 1; i < route.length - 1; i++) {
    const r = route[i]; if (r.kind === 'home') continue;
    const p = gp(r.lon, r.lat); if (!p) continue;
    const a = clamp(p[2] * 3, 0, 1), done = t >= r.t + r.dwell * 0.5;
    if (done) {
      const tw = (0.65 + 0.35 * Math.sin(time * 2 + i)) * a;
      c.fillStyle = `rgba(255,207,92,${0.18 * tw})`; c.beginPath(); c.arc(p[0], p[1], 7, 0, 6.2832); c.fill();
      c.fillStyle = `rgba(255,215,120,${tw})`; c.beginPath(); c.arc(p[0], p[1], 2.4, 0, 6.2832); c.fill();
    } else {
      const dark = sunAltSin(sun, r.lat, r.lon) < 0;
      c.fillStyle = dark ? `rgba(255,236,190,${0.55 * a})` : `rgba(191,227,255,${0.45 * a})`;
      c.beginPath(); c.arc(p[0], p[1], dark ? 1.9 : 1.6, 0, 6.2832); c.fill();
    }
    if (labels && p[2] > 0.3) { c.fillStyle = t >= r.t ? 'rgba(255,225,150,.9)' : 'rgba(200,220,245,.6)'; c.fillText(r.name, p[0] + 6, p[1]); }
  }
  c.restore();
  route.forEach(r => {
    if (r.kind !== 'home') return;
    const p = gp(r.lon, r.lat); if (!p) return;
    const x = p[0], y = p[1], done = t >= r.t, pulse = 0.5 + 0.5 * Math.sin(time * 3);
    c.fillStyle = done ? 'rgba(255,207,92,.22)' : `rgba(61,220,132,${0.15 + 0.15 * pulse})`;
    c.beginPath(); c.arc(x, y, 12 + 3 * pulse, 0, 6.2832); c.fill();
    c.font = '17px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    c.fillText(done ? '🎁' : '🏠', x, y);
    c.font = '700 11px Inter,Roboto,Arial,sans-serif'; c.textAlign = 'left';
    const tw = c.measureText(r.name).width;
    c.fillStyle = 'rgba(6,10,20,.8)'; roundRect(c, x + 13, y - 9, tw + 12, 18, 9); c.fill();
    c.strokeStyle = done ? 'rgba(255,207,92,.6)' : 'rgba(61,220,132,.6)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = done ? '#ffcf5c' : '#3ddc84'; c.fillText(r.name, x + 19, y + 0.5);
  });
}
function nearLon(lon, ref) { while (lon - ref > 180) lon -= 360; while (lon - ref < -180) lon += 360; return lon; }
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ---------- UI text ----------
function setTile(k, ico, l, v, s) { const T = tiles[k]; T.el.dataset.ico = ico; T.l.textContent = l; T.v.textContent = v; T.s.textContent = s; }
let lastHomesKey = '', lastCtaKey = '';
function ui() {
  const t = nowT(), st = stateAt(t), live = S.mode === 'live';
  wrap.querySelectorAll('[data-a="live"]').forEach(b => b.classList.toggle('on', live));
  wrap.querySelectorAll('[data-a="replay"]').forEach(b => b.classList.toggle('on', !live));
  wrap.querySelector('.st-camspd').style.display = live ? 'none' : '';
  $('campv').hidden = !route.some(p => p.kind === 'home');
  wrap.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', +b.dataset.s === S.speed));
  $('spd').style.display = live ? 'none' : '';
  wrap.querySelector('[data-a="follow"]').classList.toggle('on', S.follow);
  wrap.querySelector('[data-a="snow"]').classList.toggle('on', S.snow);
  wrap.querySelector('[data-a="globe"]').classList.toggle('on', !!S.globe);
  wrap.querySelectorAll('[data-a="earth"]').forEach(b => { b.textContent = EARTH[S.earth]; });
  wrap.querySelector('[data-a="flat"]').classList.toggle('on', !S.globe);
  wrap.querySelector('.st-cambtn').classList.toggle('on', !!S.cam);
  const mb = wrap.querySelector('[data-a="music"]');
  mb.classList.toggle('on', M.on); mb.textContent = M.on ? '🔊 Music' : '🎵 Music';
  mb.title = !M.on ? 'Play Christmas music' : M.kind === 'radio' ? (M.now ? 'Now playing: ' + M.now + ' · ' : '') + RADIO.name + ' (' + RADIO.site + '). Click to stop.' : 'Playing carols: ' + SONGS[M.song % SONGS.length].name + '. Click to stop.';
  wrap.querySelector('[data-a="tv"]').textContent = document.fullscreenElement === root ? '✕ Exit TV' : '📺 TV mode';
  wrap.querySelector('[data-a="units"]').textContent = S.units === 'km' ? '📏 km' : '📏 miles';
  mapEl.classList.toggle('adding', S.adding); $('banner').hidden = !S.adding;

  const r = route[st.i], n = route[Math.min(st.i + 1, route.length - 1)];
  const presents = presentsTotal() * st.w / totalW, nk = isNick();
  const stopsDone = route.filter((p, i) => i > 0 && i < route.length - 1 && t >= p.t).length, stopsAll = route.length - 2;
  const pill = live ? '<span class="st-pill live">LIVE</span>' : `<span class="st-pill replay">REPLAY ×${S.speed}</span>`;
  let status;
  if (st.phase === 'pre') status = nk ? `St Nicholas Night · takeoff ${fmtDateLocal(route[0].t)}` : `At the North Pole · takeoff ${fmtDateLocal(route[0].t)}`;
  else if (st.phase === 'post') status = nk ? 'St Nicholas Night complete · next stop Christmas 🎄' : 'Home at the North Pole · mission complete 🎄';
  else if (nk) status = 'St Nicholas Night · ' + (st.phase === 'deliver' ? `filling shoes in ${esc(placeName(r))}` : `flying to ${esc(placeName(n))}`);
  else if (st.phase === 'deliver') status = `Delivering presents in ${esc(placeName(r))}`;
  else status = `Flying to ${esc(placeName(n))}`;
  $('status').innerHTML = pill + '<span>' + status + '</span>';

  const sun = sunAt(t), santaDark = sunAltSin(sun, st.lat, st.lon) < 0.05;
  const alt = st.phase === 'fly' ? 9000 + 2600 * Math.sin(t / 47e3) + 1400 * Math.sin(st.f * Math.PI) : 0;
  const altS = S.units === 'mi' ? fmtN(alt * 3.28084) + ' ft' : fmtN(alt) + ' m';
  const rd = energies(t), avgE = rd.reduce((a, r) => a + r.e, 0) / rd.length;
  if (st.phase === 'pre') {
    const ws = workshop(t), wrapPct = ws.items[1][1], ready = ws.items.reduce((a, x) => a + x[1], 0) / ws.items.length;
    setTile('presents', '🎁', 'Presents wrapped', wrapPct.toFixed(1) + '%', fmtBig(presentsTotal() * wrapPct / 100) + ' of ' + fmtBig(presentsTotal()));
    setTile('cookies', '🏭', 'Workshop readiness', ready.toFixed(1) + '%', fmtN(ws.elves) + ' elves on duty');
    setTile('dist', '🧭', 'Flight plan', fmtDist(cumD[route.length - 1]), 'Planned route length');
    setTile('speed', '🎀', 'Wrapping rate', fmtN(ws.rate) + '/s', 'Presents per second');
    setTile('alt', '🦌', 'Reindeer readiness', '9 / 9', 'Fed, rested & ready');
    setTile('stops', '📍', 'Cities planned', fmtN(stopsAll), route.some(p => p.kind === 'home') ? `incl. ${route.filter(p => p.kind === 'home').length} of yours` : nk ? 'St Nicholas Night' : 'each covers its whole region');
  } else if (st.phase === 'post') {
    const dur = S.journeyEnd - S.journeyStart;
    setTile('presents', '🎁', 'Total presents', fmtN(presents), nk ? 'every shoe on the route' : 'every child in the world');
    setTile('cookies', '🍪', 'Total cookies eaten', fmtN(presents / 2), fmtN(presents / 2) + ' carrots for the reindeer');
    setTile('dist', '🧭', 'Total distance', fmtDist(cumD[route.length - 1]), 'North Pole to North Pole');
    setTile('speed', '⏱', 'Flight duration', Math.floor(dur / HOUR) + 'h ' + pad(Math.round(dur % HOUR / MIN)) + 'm', 'Takeoff to landing');
    setTile('alt', '🦌', 'Reindeer recovery', avgE.toFixed(0) + '%', avgE >= 99.5 ? 'Fully rested' : 'Napping in the stables');
    setTile('stops', '🌍', 'Countries visited', fmtN(countriesVisited(t)), fmtN(stopsAll) + (nk ? ' St Nicholas cities' : ' cities, every region'));
  } else {
    setTile('presents', '🎁', 'Presents delivered', fmtN(presents), ((st.w / totalW) * 100).toFixed(2) + (nk ? '% of tonight’s route' : '% of the world’s children'));
    setTile('cookies', '🍪', 'Cookies eaten', fmtN(presents / 2), fmtN(presents / 2) + ' carrots for the reindeer');
    setTile('dist', '🧭', 'Distance flown', fmtDist(st.dist), 'of ' + fmtDist(cumD[route.length - 1]));
    setTile('speed', '⚡', 'Speed', st.phase === 'fly' ? fmtN(dU(st.kmh)) + (S.units === 'mi' ? ' mph' : ' km/h') : 'Hovering',
      st.phase === 'fly' ? altS + ' · Mach ' + (st.kmh / (72.18 * Math.sqrt(Math.max(216.65, 288.15 - 0.0065 * alt)))).toFixed(1) : 'Rooftop level · down the chimney');
    setTile('alt', '🦌', 'Reindeer energy', avgE.toFixed(0) + '%', rd.filter(r => r.e < 80).length ? rd.filter(r => r.e < 80).map(r => r.n).join(', ') + ' needs carrots' : (santaDark ? 'Rudolph’s nose: ON' : 'Daylight - nose on standby'));
    setTile('stops', '📍', 'Cities to go', fmtN(stopsAll - stopsDone), `${fmtN(stopsDone)} of ${fmtN(stopsAll)} visited · each covers its region`);
  }

  // now card
  if (st.phase === 'pre') {
    $('now').innerHTML = `North Pole<small>${PREP[Math.floor(Date.now() / 6000) % PREP.length]}…</small>`;
    $('next').innerHTML = `<span>First stop</span><b>${esc(placeName(route[1]))}</b><span>Takeoff</span><b>${fmtDateLocal(route[0].t)}</b>`;
    $('lt').textContent = '';
    $('bar').style.width = '0%';
  } else if (st.phase === 'post') {
    $('now').innerHTML = `North Pole<small>${nk ? 'Shoes filled! Back to Christmas preparations.' : 'Feet up, cocoa in hand. See you next year!'}</small>`;
    $('next').innerHTML = `<span>Next takeoff</span><b>${fmtDateLocal(nextTakeoff())}</b>`;
    $('lt').textContent = ''; $('bar').style.width = '100%';
  } else {
    const here = st.phase === 'deliver' ? r : n;
    $('now').innerHTML = st.phase === 'deliver'
      ? `${esc(r.name)}<small>${esc(r.country)} · ${r.kind === 'home' ? (nk ? 'your shoes are being filled! 👞' : 'your stocking is being filled! 🧦') : nk ? 'treats going into shoes' : 'presents going down chimneys'}</small>`
      : `Over ${st.lat >= 0 ? st.lat.toFixed(1) + '°N' : (-st.lat).toFixed(1) + '°S'}, ${Math.abs(wrapLon(st.lon)).toFixed(1)}°${wrapLon(st.lon) >= 0 ? 'E' : 'W'}<small>Leaving ${esc(r.name)} · heading ${compass(st.heading)}</small>`;
    $('lt').textContent = here.kind === 'pole' ? '' : `${fmtAt(t, here.tz)} in ${here.name.length > 14 ? here.name.slice(0, 13) + '…' : here.name}`;
    const nn = st.phase === 'deliver' ? n : route[Math.min(st.i + 2, route.length - 1)];
    $('next').innerHTML = st.phase === 'deliver'
      ? `<span>Next stop</span><b>${esc(placeName(n))}</b><span>Arriving in</span><b>${fmtDur(n.t - t)}</b>`
      : `<span>Arriving in</span><b>${fmtDur(n.t - t)}</b><span>Distance left</span><b>${fmtDist(legs[st.i].km * (1 - st.e))}</b><span>Then</span><b>${esc(nn.name)}</b>`;
    $('bar').style.width = ((t - route[0].t) / (route[route.length - 1].t - route[0].t) * 100).toFixed(2) + '%';
  }

  // homes card
  $('hc').textContent = homes.length ? String(homes.length) : '';
  const sv = vec(st.lat, st.lon);
  const hk = S.tripKey + homes.map(h => h.name + h.lat + h.lon + h.tr).join('|') + Math.floor(t / 1000);
  if (hk !== lastHomesKey) {
    lastHomesKey = hk;
    $('homes').innerHTML = homes.length ? homes.map((hm, i) => {
      const h = homeStop(trip, i), x = homeStop(X, i), tr = tradOf(hm);
      let done = false, eta;
      if (!h) eta = `Christmas: <b>~${fmtAt(x.t, x.tz)}</b> local, ${fmtDay(x.t, x.tz, true)}`;
      else {
        done = t >= h.t;
        const km = angBetween(sv, h.v) * R_EARTH, what = nk ? 'St Nicholas' : 'Expected';
        eta = st.phase === 'pre' ? `${what} <b>~${fmtAt(h.t, h.tz)}</b> local, ${fmtDay(h.t, h.tz, true)}`
          : done ? `<b>${nk ? '👞' : '🎁'} Delivered</b> at ${fmtAt(h.t, h.tz)} local` : `Arrives in <b>${fmtDur(h.t - t)}</b> · ${fmtDist(km)} away`;
      }
      return `<div class="st-home ${done ? 'done' : ''}" data-h="${i}"><div class="ic">${done ? '🎁' : '🏠'}</div><div style="min-width:0"><div class="nm">${esc(hm.name)}</div><div class="eta">${eta}</div><div class="tr" title="${esc(TRAD[tr][1])}">${tr[0] !== '0' ? '👞' : '🎄'} ${esc(TRAD[tr][0])}${hm.tr ? '' : ' (auto)'}</div></div><div class="bt"><button class="x" data-edit="${i}" title="Edit location and tradition">✎</button><button class="x" data-del="${i}" title="Remove">✕</button></div></div>`;
    }).join('') : `<div class="st-empty">Add your home to see exactly when Santa arrives.</div>`;
  }

  // call to action
  const ctaH = route.find(p => p.kind === 'home'), inFlightLive = live && (st.phase === 'fly' || st.phase === 'deliver');
  $('cta').hidden = inFlightLive || S.adding || !!pop;
  if (!$('cta').hidden) {
    const key = (ctaH ? ctaH.name + ':' + ctaH.t : 'none') + ':' + live + ':' + !!S.justAdded + ':' + Math.floor(t / 60000);
    if (key !== lastCtaKey) {
      lastCtaKey = key;
      $('cta').innerHTML = ctaH
        ? `<div class="msg">🏠 ${nk ? 'St Nicholas visits' : 'Santa arrives at'} ${esc(atName(ctaH.name))} at ~${fmtAt(ctaH.t, ctaH.tz)} local, ${fmtDay(ctaH.t, ctaH.tz)}<small>${t < ctaH.t ? 'in ' + fmtDur(ctaH.t - t) : 'delivered ' + fmtDateLocal(ctaH.t)}</small></div>
           <div class="acts"><button class="st-btn gold on ${S.justAdded ? 'pulse' : ''}" data-a="preview">▶ Watch Santa arrive at ${esc(atName(ctaH.name).length > 16 ? atName(ctaH.name).slice(0, 15) + '…' : atName(ctaH.name))}</button><button class="st-btn" data-a="add">＋ Add another</button>${live ? '' : '<button class="st-btn" data-a="live">● Back to live</button>'}</div>`
        : `<div class="msg">🎅 Where should Santa stop?<small>Add your home to see exactly when Santa will arrive.</small></div>
           <div class="acts"><button class="st-btn gold on" data-a="geo">🛰 Use my location</button><button class="st-btn" data-a="add">📍 Drop a pin</button><button class="st-btn" data-a="coords">⌨ Coordinates</button><span class="or">or</span><button class="st-btn" data-a="demo">▶ Try a demo</button></div>`;
    }
  }

  // featured home
  const fh = featuredHome(t);
  if (!fh) $('hero').innerHTML = '';
  else {
    const idx = route.indexOf(fh), delivering = st.phase === 'deliver' && route[st.i] === fh, done = t >= fh.t + fh.dwell;
    const km = angBetween(sv, fh.v) * R_EARTH, before = route.slice(1, idx).filter(p => t < p.t).length;
    const msg = st.phase === 'pre' ? `Santa takes off in ${fmtDur(route[0].t - t)}.` : done ? '🎁 Delivery successfully completed!' : delivering ? '🎉 Santa has arrived!'
      : before <= 1 ? '🦌 Rudolph is approaching your neighbourhood!' : km < 1000 ? `Santa is less than ${fmtDist(1000)} away!`
      : km < 3500 ? 'Santa is approaching your part of the world.' : 'Santa is working his way across the world.';
    $('hero').innerHTML = `<div class="st-hero ${done ? 'done' : delivering ? 'here' : ''}"><div class="st-hh">${nk ? 'St Nicholas visit to' : 'Santa’s arrival at'} ${esc(atName(fh.name))}</div>
      <div class="st-hbig">${fmtAt(fh.t, fh.tz)}<small>local · ${fmtDay(fh.t, fh.tz)}</small></div>
      <div class="st-hg"><div>Time until arrival<b>${done ? 'Delivered' : delivering ? 'Right now!' : fmtDur(fh.t - t)}</b></div><div>Distance from Santa<b>${done || delivering ? '—' : fmtDist(km)}</b></div>
      <div>Stops before you<b>${done ? '0' : fmtN(before)}</b></div><div>Delivery status<b class="ok">${done ? 'Delivered' : delivering ? 'Delivering' : 'On schedule'}</b></div></div>
      <div class="st-hm">${msg}</div>
      <div class="st-hf"><span>${tipFor(fh)}</span>${done && !nk ? `<button class="st-btn gold on" data-a="letter" data-lh="${esc(fh.name)}">📜 Certificate</button>` : `<button class="st-btn ${S.notify ? 'on' : ''}" data-a="notify">${S.notify ? '🔔 Alerts on' : '🔔 Notify me'}</button>`}</div></div>`;
    if (S.notify && !done) {
      const key = S.tripKey + ':' + fh.name; S.notified = S.notified || {};
      const fire = (k, body) => { if (S.notified[key + k]) return; S.notified[key + k] = 1; alertUser(body); };
      if (delivering) fire('here', `Santa has arrived at ${atName(fh.name)}! Time to be asleep 😴`);
      else if (km < 1000 && st.phase !== 'pre') fire('near', `Santa is less than ${fmtDist(1000)} from ${atName(fh.name)}!`);
    }
  }

  // letters
  if (lastLetterHomes !== letterHomes().map(h => h.name).join('|')) renderLetters();
  {
    const kid = curKid(), stg = letterStage(kid), changed = !!kid.sent && kid.sentList !== JSON.stringify(kid.wishes), lh = letterHomes().find(h => h.name === S.lk);
    const STG = ['', '✉ Letter sent - flying north…', '📬 Received at the North Pole', '🔍 Santa is reading it (and checking his list twice)', '📜 Santa has replied!'];
    const who = kid.name ? esc(kid.name) + '’s' : 'your';
    const wnHtml = !kid.sent
      ? (kid.wishes.length ? `Ready to post ${who} letter to the North Pole.` : `Add ${who} wishes, then send the letter to Santa.`)
      : STG[stg] + (stg === 4 && lh ? (t >= lh.t ? ` 🎄 Delivered to ${esc(atName(lh.name))}.` : st.phase === 'pre' || nk ? '' : ` 🛷 Arriving at ${esc(atName(lh.name))} in ${fmtDur(lh.t - t)}.`) : '')
        + (changed ? ' The list has changed since it was sent.' : '') + `<div class="st-steps">${[1, 2, 3, 4].map(i => `<i class="${stg >= i ? 'on' : ''}"></i>`).join('')}</div>`;
    const actsHtml = (kid.wishes.length && (!kid.sent || changed) ? `<button class="st-btn gold on" data-a="lsend">✉ ${kid.sent ? 'Send updated letter' : 'Send letter to Santa'}</button>` : '')
      + (stg === 4 ? '<button class="st-btn" data-a="letter">📜 Read Santa’s reply</button><button class="st-btn" data-a="lprint">🖨 Print</button>' : '')
      + (kidList().length > 1 ? `<button class="st-btn" data-a="kdel" title="Remove ${esc(kidLabel(kid, S.kid))}">✕ Remove child</button>` : '');
    if (stg === 4 && flying[kid.sent] === 1) { flying[kid.sent] = 2; flyBack(); }
    if (wnHtml + actsHtml !== lastLetterUi) { lastLetterUi = wnHtml + actsHtml; $('wn').innerHTML = wnHtml; $('wacts').innerHTML = actsHtml; }
  }

  // log
  const visited = [];
  for (let i = st.phase === 'post' ? route.length - 2 : st.i; i >= 1 && visited.length < 14; i--) if (t >= route[i].t) visited.push(route[i]);
  $('lc').textContent = st.phase === 'pre' ? '' : fmtN(stopsDone) + ' stops';
  $('log').innerHTML = visited.length ? visited.map(v => `<div class="${v.kind === 'home' ? 'home' : ''}"><span>${v.kind === 'home' ? '🏠 ' : ''}${esc(v.name)}${v.kind === 'home' ? '' : ' <span style="color:var(--mut)">· ' + esc(v.country) + '</span>'}</span><span>${fmtTimeLocal(v.t)}</span></div>`).join('')
    : `<p class="st-empty" style="margin:0">No deliveries yet. Santa's first stop is <b>${esc(route[1].name)}</b>${nk ? '' : ', where it will be midnight first'}.</p>`;

  // countdown overlay
  const showCount = st.phase === 'pre' || (st.phase === 'post' && live);
  $('count').hidden = !showCount;
  if (showCount) {
    const target = st.phase === 'pre' ? route[0].t : nextTakeoff();
    const ms = Math.max(0, target - t), s = Math.floor(ms / 1000);
    $('cl').textContent = st.phase === 'pre' ? (nk ? '👞 St Nicholas Night · Santa takes off in' : '🛷 Santa takes off in') : nk ? '🎄 Shoes filled! Christmas takeoff in' : '🎄 Santa is home! Next takeoff in';
    $('cd').innerHTML = [[Math.floor(s / 86400), 'days'], [Math.floor(s % 86400 / 3600), 'hours'], [Math.floor(s % 3600 / 60), 'mins'], [s % 60, 'secs']].map(([v, l]) => `<div><b>${pad(v)}</b><small>${l}</small></div>`).join('');
    $('cm').textContent = st.phase === 'pre' ? PREP[Math.floor(Date.now() / 6000) % PREP.length] + '…' : 'Mission complete: ' + fmtBig(presentsTotal()) + ' presents delivered.';
    const ws = workshop(t);
    $('ws').hidden = st.phase !== 'pre' || H < 480;
    if (st.phase === 'pre') $('ws').innerHTML = `<div class="st-wh"><b>🏭 North Pole Workshop</b><span class="st-pill" style="color:var(--grn);border-color:rgba(61,220,132,.4)">${ws.d < 0.999 ? 'Operational' : 'Ready for takeoff'}</span></div>` +
      `<div class="st-wg">${ws.items.map(([l, v]) => `<div><span>${l}</span><b>${v.toFixed(1)}%</b><i><em style="width:${v}%"></em></i></div>`).join('')}</div>` +
      `<div class="st-wf"><span>Elves on duty <b>${fmtN(ws.elves)}</b></span><span>Wrapping rate <b>${fmtN(ws.rate)}/s</b></span><span>Status <b style="color:var(--grn)">On schedule</b></span></div>`;
  }

  // clock + range
  const a = S.journeyStart - 30 * MIN, b = S.journeyEnd + 30 * MIN;
  $('clock').innerHTML = `<b>${fmtTimeLocal(t)}</b> your time<br>${fmtUTC(t)} UTC · ${new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`;
  $('clock2').innerHTML = live
    ? (st.phase === 'pre' ? `Journey: ${fmtDateLocal(S.journeyStart)}<br>to ${fmtDateLocal(S.journeyEnd)}` : `Journey ${clamp((t - S.journeyStart) / (S.journeyEnd - S.journeyStart) * 100, 0, 100).toFixed(1)}% complete<br>Drag to scrub`)
    : `Replaying ${nk ? 'St Nicholas Night ' + Y : Y + ' route'}<br>Drag to scrub · ● Live to return`;
  if (!dragRange) rangeEl.value = String(Math.round(clamp((t - a) / (b - a), 0, 1) * 10000));
  const pct = clamp((t - a) / (b - a), 0, 1) * 100;
  rangeEl.style.setProperty('--trk', `linear-gradient(90deg,#ff4d5e,#ffcf5c ${pct}%,rgba(255,255,255,.1) ${pct}%)`);
}
const nextTakeoff = () => isNick() ? X.route[0].t : Date.UTC(Y + 1, 11, 24, 9);
function tipFor(h) {
  if (isNick()) return h.eve ? '🔔 Listen for St Nicholas at teatime' : '👞 Shoes out by the door at bedtime';
  if (h.eve) return '🌟 Watch for the first star after dark';
  return `🛏 Bedtime tip: asleep by ${pad((localHour(h.t, h.tz) + 21) % 24)}:00`;
}
function featuredHome(t) {
  const hs = route.filter(p => p.kind === 'home');
  return hs.find(h => t < h.t + h.dwell) || hs[hs.length - 1] || null;
}
const fmtKidTime = (t, tz) => { const d = new Date(t + tz * HOUR), h = d.getUTCHours(); return (h % 12 || 12) + ':' + pad(d.getUTCMinutes()) + (h < 12 ? ' am' : ' pm'); };
const HOLLY = '<svg class="sl-holly" viewBox="0 0 64 48" aria-hidden="true"><path d="M32 30C22 6 6 4 2 12c9 1 12 13 30 18z" fill="#2f6b3d"/><path d="M32 30C42 6 58 4 62 12c-9 1-12 13-30 18z" fill="#2f6b3d"/><path d="M32 29C26 14 14 10 8 13" stroke="#1f4d2b" stroke-width="1.2" fill="none"/><path d="M32 29C38 14 50 10 56 13" stroke="#1f4d2b" stroke-width="1.2" fill="none"/><circle cx="26" cy="33" r="6" fill="#c0262d"/><circle cx="38" cy="33" r="6" fill="#c0262d"/><circle cx="32" cy="41" r="6" fill="#c0262d"/><circle cx="24" cy="31" r="1.6" fill="#fff" opacity=".6"/><circle cx="36" cy="31" r="1.6" fill="#fff" opacity=".6"/></svg>';
function letterHTML(kid) {
  const t = nowT(), st = isNick() ? { phase: 'pre' } : stateAt(t), h = letterHomes().find(x => x.name === S.lk) || null;
  const nh = h && homeStop(N, h.hi), when = h && h.eve ? 'on Christmas Eve' : 'on Christmas morning';
  const delivered = !!h && t >= h.t + h.dwell, d = new Date(t), mo = d.getUTCMonth(), day = d.getUTCDate();
  let scene;
  if (delivered) scene = 'Thank you for the delicious snacks! The reindeer munched every last carrot, and I hope you love what we left for you.';
  else if (st.phase === 'deliver') scene = `I’m writing this from my sleigh while the elves unload presents in ${esc(placeName(route[st.i]))}!`;
  else if (st.phase === 'fly') scene = `I’m writing this from my sleigh, somewhere on the way to ${esc(placeName(route[st.i + 1]))}! The stars are twinkling and Rudolph’s nose is lighting the way.`;
  else if (st.phase === 'post' || (mo === 11 && day >= 26) || mo === 0) scene = 'The reindeer and I are resting after our long journey, and the elves are having a well-earned hot chocolate party.';
  else if (mo === 11 && (day === 5 || day === 6) && N) scene = 'It’s St Nicholas time! The elves have been polishing boots and filling shoes with treats all over Europe, and the reindeer loved their practice flight.';
  else if (mo === 11 && day === 24) scene = 'It’s Christmas Eve and we’re getting ready for take-off! The sleigh is packed, the runners are waxed, and Rudolph’s nose is shining extra brightly.';
  else if (mo === 11 && day >= 21) scene = 'The reindeer are doing their final training flights, and the elves are running the last safety checks on my sleigh.';
  else if (mo === 11 && day >= 11) scene = 'The workshop is buzzing! The elves are wrapping presents and checking every bow twice, and Rudolph has been making sure his nose is shining extra brightly for our big adventure.';
  else scene = 'The workshop is buzzing with excitement. The elves are hard at work making toys, and Rudolph has been practising his take-offs and landings.';
  const ws = kid.wishes.map(w => `<b>${esc(withArticle(w))}</b>`), n = ws.length;
  const intro = !n ? '<p>Thank you for writing to me! Mrs Claus and I loved reading your letter over a lovely cup of hot chocolate.</p>'
    : `<p>Thank you for sending me your Christmas ${n === 1 ? 'wish' : 'wishes'}. Mrs Claus and I have been reading your letter over a lovely cup of hot chocolate, and I’ve passed your wish list on to my busiest elves.</p>`
      + (n === 1 ? `<p>Right at the top of your list is ${ws[0]}. The elves have made a special note of it.</p>`
        : n === 2 ? `<p>I see you’ve been wishing for ${ws[0]} and ${ws[1]}.</p>`
        : `<p>I see you’ve been wishing for:</p><ul>${kid.wishes.map(w => `<li>${esc(w)}</li>`).join('')}</ul>`);
  const bedH = h ? (localHour(h.t, h.tz) + 21) % 24 : 21;
  const arrive = delivered ? '' : h ? `I’ve checked my flight plan, and I’m hoping to visit your home at around <b>${fmtKidTime(h.t, h.tz)} ${when}!</b>`
    : 'Ask a grown-up to add your home on the tracker, and I’ll show you exactly when I’m hoping to arrive.';
  const bed = delivered ? '' : (h && h.eve ? 'Keep watch for the first star in the sky on Christmas Eve. That’s the sign I’m on my way!' : `Remember to be tucked up in bed by ${bedH % 12 || 12} ${bedH < 12 ? 'am' : 'pm'} on Christmas Eve.`)
    + ' A little snack for me and a carrot for the reindeer would be very much appreciated after our long journey.';
  const nickLine = nh && t < nh.t + nh.dwell ? (nh.tr === '5m' ? '<p>And on the evening of 5 December, put your shoe by the fireplace with a carrot for Sinterklaas’s horse. He’ll be stopping by first!</p>'
    : nh.eve ? '<p>And on the evening of 5 December, listen out for St Nicholas. He’ll be stopping by first!</p>'
    : '<p>And on the night of 5 December, don’t forget to leave your polished shoes out. St Nicholas will be stopping by first!</p>') : '';
  const cert = delivered ? `<div class="sl-cert"><b>CERTIFICATE OF DELIVERY</b>This certifies that Santa Claus delivered presents to <em>${kid.name ? esc(niceName(kid.name)) : 'your home'}</em><br>on ${fmtDay(h.t, h.tz)} ${Y} at ${fmtKidTime(h.t, h.tz)} local time.<br><span style="font-size:12px">Signed: S. Claus, Chief Delivery Officer · Rudolph, Head of Navigation</span></div>` : '';
  const ps = PS[(kid.ps === undefined || kid.ps === null ? (kid.name || '').length : kid.ps) % PS.length];
  const date = new Date(kid.sent || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<div class="sl-head">${HOLLY}<div class="sl-mid"><div class="sl-oc">Official correspondence</div><div class="sl-tt">Santa Claus • North Pole</div></div>${HOLLY}</div>
    <div class="sl-rule"></div><div class="sl-yr">Christmas ${Y}</div><div class="sl-date">${date}</div>
    <p class="dear">Dear ${kid.name ? esc(niceName(kid.name)) : 'Christmas friend'},</p><p>Ho, ho, ho! Greetings from the snowy North Pole!</p>${intro}<p>${scene}</p>
    ${arrive ? `<p>${arrive}</p>` : ''}${bed ? `<p>${bed}</p>` : ''}${nickLine}
    <p>Keep being kind, helping others and spreading Christmas cheer. Those are some of the most wonderful gifts of all.</p><p>Merry Christmas from everyone here at the North Pole!</p>
    <div class="sl-foot"><div><div class="sl-sig">Santa Claus</div><div class="sl-sub">Father Christmas<br>North Pole, Arctic Circle</div></div><div class="sl-stamp"><small>NORTH POLE</small><b>APPROVED</b><small>EST. 1823</small></div></div>
    ${cert}<div class="sl-ps">P.S. ${ps}</div>`;
}
function openLetter() {
  const m = document.createElement('div'); m.className = 'st-modal';
  m.innerHTML = `<div class="st-letter"><div class="st-ltools"><button data-l="print">🖨 Print letter</button><button data-l="close" title="Close">✕</button></div><div class="sl">${letterHTML(curKid())}</div></div>`;
  m.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (e.target === m || (b && b.dataset.l === 'close')) m.remove(); else if (b) printLetter(); });
  m.addEventListener('pointerdown', e => e.stopPropagation());
  mapEl.appendChild(m);
}
function printLetter() {
  const f = document.createElement('iframe'), kid = curKid();
  Object.assign(f.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('Printing is blocked here - try your browser’s print menu.'); } setTimeout(() => f.remove(), 60e3); };
  f.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>A letter from Santa${kid.name ? ' to ' + esc(niceName(kid.name)) : ''}</title><style>${LETTER_CSS}@page{size:A4;margin:12mm}html,body{margin:0;background:#f8efdc;-webkit-print-color-adjust:exact;print-color-adjust:exact}.sl{padding:6mm 8mm}</style></head><body><div class="sl">${letterHTML(kid)}</div></body></html>`;
  document.body.appendChild(f);
}
function compass(h) { if (h === null) return ''; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((h % 360) + 360) % 360 / 45) % 8]; }
function marks() {
  const a = S.journeyStart - 30 * MIN, b = S.journeyEnd + 30 * MIN;
  $('marks').innerHTML = route.filter(p => p.kind === 'home').map(h => `<i style="left:${((h.t - a) / (b - a) * 100).toFixed(2)}%;background:#3ddc84" title="${esc(h.name)}"></i>`).join('');
}
marks();

// ---------- interaction ----------
const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); cleanups.push(() => el.removeEventListener(ev, fn, opt)); };
const cleanups = [];
let drag = null, dragRange = false, pop = null;
function act(b, e) {
  const a = b.dataset.a;
  if (a === 'live') { S.mode = 'live'; S.follow = true; }
  else if (a === 'replay') startReplay();
  else if (a === 'follow') S.follow = !S.follow;
  else if (a === 'snow') { S.snow = !S.snow; LS.set('snow', S.snow); }
  else if (a === 'units') { S.units = S.units === 'km' ? 'mi' : 'km'; LS.set('units', S.units); lastHomesKey = ''; }
  else if (a === 'add') { S.adding = !S.adding; closePop(); }
  else if (a === 'coords') openPop(W / 2 - 125, 40, null, null);
  else if (a === 'geo') geo(b);
  else if (a === 'wadd') addWish();
  else if (a === 'music') { if (M.on) musicStop(); else musicStart(); }
  else if (a === 'tv') toggleTv();
  else if (a === 'cam') { S.cam = !S.cam; LS.set('cam', S.cam); syncCam(); }
  else if (a === 'camfs') camFullscreen();
  else if (a === 'earth') { const k = Object.keys(EARTH); S.earth = k[(k.indexOf(S.earth) + 1) % k.length]; LS.set('earth', S.earth); }
  else if (a === 'flat' || a === 'globe') { S.globe = a === 'globe'; LS.set('globe', S.globe); hover = null; }
  else if (a === 'notify') toggleNotify();
  else if (a === 'letter') { if (b.dataset.lh) { S.lk = b.dataset.lh; S.kid = 0; renderLetters(); } openLetter(); }
  else if (a === 'lprint') printLetter();
  else if (a === 'lsend') { const k = curKid(); k.sent = Date.now(); k.sentList = JSON.stringify(k.wishes); k.ps = Math.floor(Math.random() * PS.length); saveKids(); flyLetter(b, k.sent); toast('✉ ' + (k.name ? niceName(k.name) + '’s letter' : 'Your letter') + ' is on its way to the North Pole!'); }
  else if (a === 'kadd') { const l = kidList(); if (l.length < 8) { l.push({ name: '', wishes: [], sent: null, sentList: null }); S.kid = l.length - 1; saveKids(); renderLetters(); setTimeout(() => $('kn').focus(), 0); } }
  else if (a === 'kdel') { const l = kidList(); if (l.length > 1) { l.splice(S.kid, 1); S.kid = Math.max(0, S.kid - 1); saveKids(); renderLetters(); } }
  else if (a === 'addx') { S.adding = false; }
  else if (a === 'preview') { const h = route.find(p => p.kind === 'home'); if (h) { S.justAdded = false; S.notified = {}; S.mode = 'replay'; S.speed = 5; S.simT = h.t - 2 * MIN; S.follow = true; V.k = Math.max(V.k, kMin() * 5); GV.z = Math.max(GV.z, 2.5); lastCtaKey = ''; } }
  else if (a === 'demo') { S.mode = 'replay'; S.speed = 60; S.simT = Date.UTC(Y, 11, 24, 23, 52); S.follow = true; V.k = Math.max(V.k, kMin() * 3); GV.z = Math.max(GV.z, 1.8); }
  if (b.dataset.wdel !== undefined) { curKid().wishes.splice(+b.dataset.wdel, 1); saveKids(); renderLetters(); }
  if (b.dataset.kid !== undefined) { S.kid = +b.dataset.kid; renderLetters(); }
  if (b.dataset.lk !== undefined) { S.lk = b.dataset.lk; S.kid = 0; renderLetters(); }
  if (b.dataset.s) { S.speed = +b.dataset.s; }
  if (b.dataset.z) {
    if (b.dataset.z === 'fit') { fitView(); GV.z = 1; GV.lat = 20; gClamp(); S.follow = false; }
    else if (b.dataset.z === 'home') { const h = featuredHome(nowT()) || route.find(p => p.kind === 'home'); if (h) focusOn(h.lat, h.lon, 12); else { S.adding = true; } }
    else zoomAt(W / 2, H / 2, b.dataset.z === 'in' ? 1.6 : 1 / 1.6);
  }
  if (b.dataset.edit !== undefined) openPop(W / 2 - 125, 40, null, null, undefined, +b.dataset.edit);
  if (b.dataset.del !== undefined) {
    const gone = homes[+b.dataset.del], rest = homes.filter((h, i) => i !== +b.dataset.del);
    if (gone && !rest.length && (kidsAll[gone.name] || []).some(k => !blankKid(k))) { kidsAll[''] = kidsAll[gone.name]; delete kidsAll[gone.name]; saveKids(); }
    saveHomes(rest); marks(); lastHomesKey = ''; lastCtaKey = ''; }
  ui();
}
const actionTarget = e => { const b = e.target.closest('button'); return b && wrap.contains(b) && !b.closest('.st-pop') && !b.closest('.st-modal') ? b : null; };
on(wrap, 'pointerdown', e => {
  if (e.button !== 0) return;
  const b = actionTarget(e);
  if (b) { act(b, e); return; }
  const h = e.target.closest('.st-home'); if (!h) return;
  const r = homes[+h.dataset.h]; if (!r) return;
  focusOn(r.lat, r.lon, 14);
});
on(wrap, 'click', e => { if (e.detail !== 0) return; const b = actionTarget(e); if (b) act(b, e); });
function toggleTv() {
  try {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!req) { toast('Full screen is not available in this browser.'); return; }
    const p = req.call(root); if (p && p.catch) p.catch(() => toast('Full screen was blocked by the browser.'));
  } catch (e) { toast('Full screen was blocked by the browser.'); }
}
let wakeLock = null;
function onFullscreen() {
  const fe = document.fullscreenElement, fs = fe === root || (!!fe && root.classList.contains('st-tv') && root.contains(fe));
  root.classList.toggle('st-tv', fs);
  if (fs) { root.style.height = '100vh'; try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { wakeLock = l; }).catch(() => {}); } catch (e) {} }
  else { if (root.__fit) root.__fit(); else root.style.height = '100%'; try { wakeLock && wakeLock.release(); } catch (e) {} wakeLock = null; }
  setTimeout(() => { resize(); ui(); }, 50);
}
on(document, 'fullscreenchange', onFullscreen);
const flying = {};
function polePt() {
  const m = mapEl.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  const pp = route && toScreen(route[stateAt(nowT()).phase === 'post' ? route.length - 1 : 0].lon, 90);
  let x = W / 2, y = 26;
  if (pp && pp[0] > 0 && pp[0] < W && pp[1] < H) { x = pp[0]; y = S.globe ? pp[1] : Math.max(pp[1], 24); }
  return [m.left - w.left + x, m.top - w.top + clamp(y, 18, H - 18)];
}
function homePt(fallback) {
  const h = letterHomes().find(x => x.name === S.lk), sp = h && toScreen(h.lon, h.lat);
  if (!sp || sp[0] < 8 || sp[0] > W - 8 || sp[1] < 8 || sp[1] > H - 8) return fallback ? ptOf(fallback) : null;
  const m = mapEl.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  return [m.left - w.left + sp[0], m.top - w.top + sp[1]];
}
function ptOf(el) {
  const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect(), col = el.closest('.st-card') && el.closest('.st-card').parentElement, cr = col ? col.getBoundingClientRect() : w;
  return [r.left - w.left + r.width / 2, clamp(r.top + r.height / 2, cr.top + 16, cr.bottom - 16) - w.top];
}
function arc(el, a, b, ms, s0, s1, done) {
  const lift = Math.min(160, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.35), kf = [];
  for (let i = 0; i <= 24; i++) {
    const f = i / 24, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * lift;
    kf.push({ transform: `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${Math.sin(f * Math.PI * 3) * 14}deg) scale(${s0 + (s1 - s0) * f})`, opacity: f > 0.92 ? (1 - f) / 0.08 : 1 });
  }
  const an = el.animate(kf, { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
  let trail = setInterval(() => { const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect(), d = document.createElement('i');
    d.className = 'st-fly-dot'; d.style.left = (r.left - w.left + r.width / 2) + 'px'; d.style.top = (r.top - w.top + r.height / 2) + 'px'; wrap.appendChild(d); setTimeout(() => d.remove(), 700); }, 45);
  an.onfinish = () => { clearInterval(trail); el.remove(); done && done(); };
}
function burst(p, txt) {
  const el = document.createElement('div'); el.className = 'st-fly-pop'; el.textContent = txt;
  el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; wrap.appendChild(el); setTimeout(() => el.remove(), 1200);
}
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function flyLetter(btn, id) {
  if (calm() || !btn || !btn.isConnected) return;
  flying[id] = 1;
  const el = document.createElement('div'); el.className = 'st-fly'; el.textContent = '✉️'; wrap.appendChild(el);
  const a = homePt(btn); burst(a, '✨');
  arc(el, a, polePt(), 2400, 1.1, 0.8, () => burst(polePt(), '📬'));
}
function flyBack() {
  if (calm()) return;
  const el = document.createElement('div'); el.className = 'st-fly'; el.textContent = '📜'; wrap.appendChild(el);
  const p = polePt(); burst(p, '✨');
  arc(el, p, homePt($('wacts')), 2400, 0.8, 1.2, () => { burst(homePt($('wacts')), '🏠'); const c = $('wacts').closest('.st-card') || $('wacts'); c.classList.remove('st-gotmail'); void c.offsetWidth; c.classList.add('st-gotmail'); });
}
function toast(msg) {
  const box = $('toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'st-toast'; el.textContent = msg; box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 7000);
}
let chimeCtx = null;
function chime() {
  try {
    const ac = M.ctx || chimeCtx || (chimeCtx = new (window.AudioContext || window.webkitAudioContext)());
    if (ac.state === 'suspended') ac.resume();
    [1318.5, 1568, 2093].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + i * 0.12;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.18, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      o.connect(g); g.connect(ac.destination); o.start(at); o.stop(at + 1);
    });
  } catch (e) {}
}
function alertUser(body) {
  toast('🎅 ' + body); chime();
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('🎅 Santa Tracker', { body }); } catch (e) {}
}
function toggleNotify() {
  if (S.notify) { S.notify = false; toast('🔕 Santa alerts are off.'); return; }
  S.notify = true; S.notified = {};
  try { if (!chimeCtx && !M.ctx) chimeCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  toast('🔔 Alerts on: you\'ll hear a chime when Santa is within ' + fmtDist(1000) + ' and when he arrives.');
  chime();
  try {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') return;
    if (Notification.permission === 'denied') { toast('🔔 Alerts will pop up here on the dashboard.'); return; }
    const p = Notification.requestPermission();
    if (p && p.then) p.then(r => { if (r !== 'granted') toast('🔔 Alerts will pop up here on the dashboard.'); });
  } catch (e) {}
}
function geo(btn) {
  if (!navigator.geolocation) { btn.textContent = '🛰 Not available'; return; }
  btn.textContent = '🛰 Locating…';
  navigator.geolocation.getCurrentPosition(p => {
    btn.textContent = '🛰 Use my location';
    const tz = -new Date(Date.UTC(Y, 11, 24, 12)).getTimezoneOffset() / 60;
    openPop(W / 2 - 125, 40, p.coords.latitude, p.coords.longitude, tz);
  }, () => { btn.textContent = '🛰 Location blocked'; setTimeout(() => { btn.textContent = '🛰 Use my location'; }, 2500); }, { timeout: 10000 });
}
function closePop() { if (pop) { pop.remove(); pop = null; } }
function openPop(x, y, lat, lon, tz, ei) {
  closePop(); S.adding = false;
  const ed = ei === undefined ? null : homes[ei];
  if (ed) { lat = ed.lat; lon = ed.lon; tz = ed.tz; }
  pop = document.createElement('div'); pop.className = 'st-pop';
  pop.style.left = clamp(x, 8, W - 288) + 'px'; pop.style.top = clamp(y, 8, H - 330) + 'px';
  pop.innerHTML = `<h4>🏠 ${ed ? 'Edit location' : 'Add a location for Santa'}</h4><label>Name</label><input data-f="name" maxlength="40" value="${ed ? esc(ed.name) : homes.length ? 'Location ' + (homes.length + 1) : 'Home'}">
    <div class="st-r2"><div><label>Latitude</label><input data-f="lat" value="${lat === null ? '' : (+lat).toFixed(4)}" placeholder="51.5074"></div><div><label>Longitude</label><input data-f="lon" value="${lon === null ? '' : (+lon).toFixed(4)}" placeholder="-0.1278"></div></div>
    <label>Tradition</label><select data-f="tr"><option value="">Auto (from location)</option>${Object.keys(TRAD).map(k => `<option value="${k}" ${ed && ed.tr === k ? 'selected' : ''}>${esc(TRAD[k][0])}</option>`).join('')}</select><div class="hint" data-f="hint"></div>
    <div class="err"></div><div class="acts"><button class="st-btn" data-p="cancel">Cancel</button><button class="st-btn gold on" data-p="save">${ed ? 'Save' : 'Add pin'}</button></div>`;
  mapEl.appendChild(pop);
  const f = k => pop.querySelector(`[data-f="${k}"]`);
  const hint = () => {
    const la = parseFloat(f('lat').value), lo = parseFloat(f('lon').value), v = f('tr').value;
    const k = v || (Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? autoTrad(la, lo) : '');
    f('hint').textContent = !k ? '' : (v ? '' : 'Detected: ' + TRAD[k][0] + '. ') + 'Usual in ' + TRAD[k][1] + '.';
  };
  ['lat', 'lon', 'tr'].forEach(k => f(k).addEventListener(k === 'tr' ? 'change' : 'input', hint)); hint();
  const save = () => {
    const name = f('name').value.trim() || 'Home', la = parseFloat(f('lat').value), lo = parseFloat(f('lon').value), tr = f('tr').value || null;
    if (!(Math.abs(la) <= 90) || !(Math.abs(lo) <= 180)) { pop.querySelector('.err').textContent = 'Latitude must be −90…90 and longitude −180…180.'; return; }
    if (ed) {
      if (name !== ed.name && kidsAll[ed.name] && !kidsAll[name]) { kidsAll[name] = kidsAll[ed.name]; delete kidsAll[ed.name]; if (S.lk === ed.name) S.lk = name; saveKids(); }
      const moved = la !== ed.lat || lo !== ed.lon;
      saveHomes(homes.map((h, i) => i === ei ? { name, lat: la, lon: lo, tz: moved ? null : ed.tz, tr } : h));
    } else { saveHomes(homes.concat([{ name, lat: la, lon: lo, tz: tz === undefined ? null : tz, tr }])); S.justAdded = true; }
    marks(); lastHomesKey = ''; lastCtaKey = ''; lastLetterHomes = null; closePop(); ui();
  };
  pop.addEventListener('click', e => { e.stopPropagation(); const p = e.target.closest('[data-p]'); if (!p) return; if (p.dataset.p === 'save') save(); else closePop(); ui(); });
  pop.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.tagName !== 'SELECT') save(); if (e.key === 'Escape') { closePop(); ui(); } });
  pop.addEventListener('pointerdown', e => e.stopPropagation());
  setTimeout(() => { const n = f('name'); n.focus(); n.select(); }, 0);
}
function zoomAt(px, py, f) {
  if (S.globe) { GV.z *= f; gClamp(); return; }
  const lon = V.cx + (px - W / 2) / V.k, lat = V.cy - (py - H / 2) / V.k;
  V.k = clamp(V.k * f, kMin(), 90);
  V.cx = lon - (px - W / 2) / V.k; V.cy = lat + (py - H / 2) / V.k; clampView();
}
on(canvas, 'wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
on(canvas, 'pointerdown', e => {
  if (pop) { closePop(); ui(); }
  drag = { x: e.clientX, y: e.clientY, cx: V.cx, cy: V.cy, glon: GV.lon, glat: GV.lat, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
on(canvas, 'pointermove', e => {
  const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; S.follow = false; mapEl.classList.add('drag'); }
    if (drag.moved && S.globe) { GV.lon = drag.glon - deg(dx / gR()); GV.lat = drag.glat + deg(dy / gR()); gClamp(); }
    else if (drag.moved) { V.cx = drag.cx - dx / V.k; V.cy = drag.cy + dy / V.k; clampView(); }
    hover = null; return;
  }
  hover = { px, py };
});
on(canvas, 'pointerleave', () => { hover = null; });
on(canvas, 'pointerup', e => {
  const d = drag; drag = null; mapEl.classList.remove('drag');
  if (d && !d.moved && S.adding) {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const q = S.globe ? gInv(px, py) : { lat: clamp(V.cy - (py - H / 2) / V.k, -90, 90), lon: wrapLon(V.cx + (px - W / 2) / V.k) };
    if (q) openPop(px + 14, py - 20, q.lat, q.lon);
    ui();
  }
});
on(window, 'keydown', e => { if (e.key === 'Escape' && S.adding) { S.adding = false; ui(); } });
on($('wi'), 'keydown', e => { e.stopPropagation(); if (e.key === 'Enter') addWish(); });
on($('kn'), 'keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('wi').focus(); });
on($('kn'), 'input', () => { curKid().name = $('kn').value.slice(0, 30); saveKids(); renderLetters(); });
on(rangeEl, 'input', () => {
  dragRange = true;
  const a = S.journeyStart - 30 * MIN, b = S.journeyEnd + 30 * MIN;
  S.mode = 'replay'; S.simT = a + (b - a) * (+rangeEl.value / 10000); ui();
});
on(rangeEl, 'change', () => { dragRange = false; });

function tooltip(t) {
  const tip = $('tip');
  if (!hover || pop) { tip.hidden = true; return; }
  let best = null, bd = 14 * 14;
  for (let i = 1; i < route.length - 1; i++) {
    const r = route[i], q = toScreen(r.lon, r.lat); if (!q) continue;
    const d = (q[0] - hover.px) ** 2 + (q[1] - hover.py) ** 2;
    if (d < bd) { bd = d; best = r; }
  }
  for (const r of offRoute) {
    const q = toScreen(r.lon, r.lat); if (!q) continue;
    const d = (q[0] - hover.px) ** 2 + (q[1] - hover.py) ** 2;
    if (d < bd) { bd = d; best = r; }
  }
  if (!best) { tip.hidden = true; return; }
  if (offRoute.includes(best)) {
    tip.innerHTML = `<b>${esc(best.name)}</b><br><span style="color:var(--mut)">${esc(best.country)}</span><br>🎄 No St Nicholas visit here. Santa comes ${best.eve ? 'on Christmas Eve' : 'at Christmas'}, ${fmtAt(best.t, best.tz)} local, ${fmtDay(best.t, best.tz, true)}`;
    tip.hidden = false; tip.style.left = clamp(hover.px + 14, 4, W - 250) + 'px'; tip.style.top = clamp(hover.py + 14, 4, H - 110) + 'px'; return;
  }
  const done = t >= best.t;
  tip.innerHTML = `<b>${best.kind === 'home' ? '🏠 ' : ''}${esc(best.name)}</b><br><span style="color:var(--mut)">${esc(best.country)}</span><br>${done ? '🎁 Delivered' : '⏳ Santa arrives'} ${fmtAt(best.t, best.tz)} local<br><span style="color:var(--mut)">Local time now ${fmtAt(t, best.tz)} · ${fmtDateLocal(best.t)} your time${done ? '' : ' · in ' + fmtDur(best.t - t)}</span>`;
  tip.hidden = false;
  tip.style.left = clamp(hover.px + 14, 4, W - 250) + 'px'; tip.style.top = clamp(hover.py + 14, 4, H - 110) + 'px';
}

// ---------- loop ----------
let raf = 0, lastUi = 0, lastFrame = 0, alive = true;
const ro = new ResizeObserver(() => { resize(); const t = nowT(); draw(t, stateAt(t)); }); ro.observe(mapEl); resize();
function loop(ts) {
  if (!alive) return;
  raf = requestAnimationFrame(loop);
  if (ts - lastFrame < 30) return;
  const dt = Math.min(0.25, (ts - lastWall) / 1000); lastWall = ts; lastFrame = ts;
  if (S.mode === 'replay' && !dragRange) {
    S.simT += dt * S.speed * 1000;
    if (S.simT > S.journeyEnd + 30 * MIN) S.simT = S.journeyStart - 2 * MIN;
  }
  if (tripKey(nowT()) !== S.tripKey) { rebuild(nowT()); marks(); lastHomesKey = ''; lastCtaKey = ''; }
  const t = nowT(), st = stateAt(t);
  if (S.follow && !drag && S.globe) {
    if (st.phase === 'pre' || st.phase === 'post') { GV.lon -= 0.04; GV.lat += (20 - GV.lat) * 0.04; GV.z += (1 - GV.z) * 0.04; }
    else { GV.lon += (nearLon(st.lon, GV.lon) - GV.lon) * 0.08; GV.lat += (clamp(st.lat, -50, 60) - GV.lat) * 0.08; if (GV.z < 1.4) GV.z += (1.4 - GV.z) * 0.05; }
    gClamp();
  } else if (S.follow && !drag) {
    if (st.phase === 'pre' || st.phase === 'post') { const tk = Math.max(kMin(), H / 155); V.k += (tk - V.k) * 0.06; V.cy += (18 - V.cy) * 0.06; }
    else {
      if (V.k < kMin() * 2.2) V.k += (kMin() * 2.2 - V.k) * 0.05;
      const tl = nearCopy(st.lon); V.cx += (tl - V.cx) * 0.08; V.cy += (st.lat - V.cy) * 0.08;
    }
    clampView();
  }
  frame++;
  draw(t, st);
  tooltip(t);
  if (ts - lastUi > 250) { lastUi = ts; ui(); }
}
raf = requestAnimationFrame(loop);
ui();

/*__CAM__*/
const camF = wrap.querySelector('.st-camf'), camB = camF.querySelector('.st-camb');
let sleighCam = null;
if (S.cam === undefined) S.cam = LS.get('cam', mapEl.clientWidth >= 700);
function camRect() {
  const mw = mapEl.clientWidth, mh = mapEl.clientHeight, b = S.camBox || LS.get('camWin', null);
  const tile = wrap.querySelector('.st-tile');
  const tools = mapEl.querySelector('.st-maptools'), top = tools ? tools.offsetTop + tools.offsetHeight + 8 : 54, mn = mw < 600 ? 160 : 220;
  let w = b ? b.w * mw : Math.max(mn, tile ? tile.offsetWidth : mw * 0.22), h = b ? b.h * mh : w * 9 / 16 + 30;
  w = clamp(w, Math.min(mn, mw - 8), Math.max(mn, mw - 8)); h = clamp(h, Math.min(110, mh - 8), Math.max(110, mh - 8));
  const x = clamp(b ? b.x * mw : mw - w - 10, 0, Math.max(0, mw - w)), y = clamp(b ? b.y * mh : top, b ? 0 : top, Math.max(0, mh - h));
  return { x, y, w, h, mw, mh };
}
function placeCam(r) {
  r = r || camRect();
  Object.assign(camF.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
}
function saveCamBox(r) { S.camBox = { x: r.x / r.mw, y: r.y / r.mh, w: r.w / r.mw, h: r.h / r.mh }; LS.set('camWin', S.camBox); }
function syncCam() {
  camF.hidden = !S.cam;
  if (S.cam && !sleighCam) { placeCam(); try { sleighCam = createSleighCam(camB, {}); } catch (e) { camB.innerHTML = '<div style="padding:16px;color:#93a3bf;font-size:12px">The Sleigh Cam could not start in this browser.</div>'; sleighCam = { destroy() { camB.innerHTML = ''; } }; } }
  else if (!S.cam && sleighCam) { if (document.fullscreenElement === camB) document.exitFullscreen(); sleighCam.destroy(); sleighCam = null; }
}
function camFullscreen() {
  try {
    if (document.fullscreenElement === camB) { document.exitFullscreen(); return; }
    const req = camB.requestFullscreen || camB.webkitRequestFullscreen; if (req) { const p = req.call(camB); if (p && p.catch) p.catch(() => {}); }
  } catch (e) {}
}
function camDrag(e, resize) {
  if (e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  const el = e.currentTarget, r0 = camRect(), x0 = e.clientX, y0 = e.clientY;
  el.setPointerCapture(e.pointerId);
  const move = ev => {
    const dx = ev.clientX - x0, dy = ev.clientY - y0, r = Object.assign({}, r0);
    if (resize) { r.w = clamp(r0.w + dx, 160, r0.mw - r0.x); r.h = clamp(r0.h + dy, 110, r0.mh - r0.y); }
    else { r.x = clamp(r0.x + dx, 0, r0.mw - r0.w); r.y = clamp(r0.y + dy, 0, r0.mh - r0.h); }
    placeCam(r); saveCamBox(r);
  };
  const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
on(camF.querySelector('.st-camh'), 'pointerdown', e => { if (!e.target.closest('button')) camDrag(e, false); });
on(camF.querySelector('.st-camr'), 'pointerdown', e => camDrag(e, true));
const camRo = new ResizeObserver(() => { if (S.cam) placeCam(); });
camRo.observe(mapEl); cleanups.push(() => camRo.disconnect());
syncCam();

window.__santaTrackerApi = {
  nowT, stateAt, sunAt, sunAltSin, TOTAL_PRESENTS, energies, workshop, units: () => S.units, music: () => M.on, musicName: () => M.kind === 'radio' ? (M.now ? M.now.replace(' - ', ' – ') + ' on ' : '') + RADIO.name : SONGS[M.song % SONGS.length].name,
  data: () => ({ route, legs, cumD, cumW, totalW, Y, start: S.journeyStart, end: S.journeyEnd }), trip: () => trip.kind, presentsTotal,
  mode: () => S.mode, speed: () => S.speed, earth: () => S.earth
};
window.__santaTrackerCleanup = () => {
  alive = false; cancelAnimationFrame(raf); ro.disconnect(); if (sleighCam) { sleighCam.destroy(); sleighCam = null; } if (fitObs) fitObs.disconnect(); try { wakeLock && wakeLock.release(); } catch (e) {} cleanups.forEach(f => f()); closePop();
};
