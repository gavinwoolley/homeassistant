// Sleigh Reliability Engineering: Business Text "After Content Ready". Driven by the Santa Tracker panel's simulation.
if (window.__santaOpsCleanup) { try { window.__santaOpsCleanup(); } catch (e) {} }
const root = context.element.querySelector('.santa-ops-root');
if (!root) { throw new Error('Santa Ops root element was not found.'); }

const MIN = 60e3, HOUR = 3600e3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (i, salt) => { let x = Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 1597334677); x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const NF = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const fmtN = n => NF.format(Math.round(n));
const fmtK = n => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'K' : fmtN(n);
const pad = n => String(n).padStart(2, '0');
const fmtUTC = t => { const d = new Date(t); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
const fmtClock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const ago = ms => ms < MIN ? Math.max(1, Math.round(ms / 1000)) + 's' : ms < HOUR ? Math.round(ms / MIN) + 'm' : Math.floor(ms / HOUR) + 'h ' + pad(Math.round(ms % HOUR / MIN)) + 'm';
const compass = h => h === null || h === undefined ? 'N' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((h % 360) + 360) % 360 / 45) % 8];
const LS = { get(k, d) { try { const v = localStorage.getItem('santa-tracker:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('santa-tracker:' + k, JSON.stringify(v)); } catch (e) {} } };
const O = window.__santaOpsState || (window.__santaOpsState = { pin: null });

const style = document.createElement('style');
style.textContent = `
.so{--card:rgba(255,255,255,.045);--line:rgba(255,255,255,.09);--txt:#e8eef9;--mut:#93a3bf;--red:#ff4d5e;--gold:#ffcf5c;--grn:#3ddc84;--org:#ff9f43;--blu:#5c9dff;
 position:relative;height:100%;min-height:860px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:0 4px 4px;color:var(--txt);font-family:Inter,Roboto,'Helvetica Neue',Arial,sans-serif;font-variant-numeric:tabular-nums}
.so *{box-sizing:border-box}.so [hidden]{display:none!important}
.so-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;border:1px solid var(--line);
 background:linear-gradient(90deg,rgba(255,77,94,.08),rgba(255,255,255,.02) 40%,rgba(61,220,132,.06))}
.so-t{font-size:19px;font-weight:800}.so-t small{font-size:12px;font-weight:600;color:var(--mut);margin-left:8px}
.so-pills{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.so-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid var(--line);white-space:nowrap}
.so-pill.env{color:#fff;background:rgba(255,77,94,.2);border-color:rgba(255,77,94,.5);letter-spacing:1px}
.so-pill.ok{color:var(--grn);background:rgba(61,220,132,.1);border-color:rgba(61,220,132,.4)}
.so-pill.warn{color:var(--org);background:rgba(255,159,67,.1);border-color:rgba(255,159,67,.45)}
.so-pill.crit{color:var(--red);background:rgba(255,77,94,.12);border-color:rgba(255,77,94,.5)}
.so-pill.dot:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor;animation:so-p 1.4s infinite}
@keyframes so-p{50%{opacity:.3}}
.so-tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.so-tile{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-width:0;overflow:hidden}
.so-tl{font-size:10.5px;font-weight:800;letter-spacing:.9px;color:var(--mut);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.so-tv{font-size:24px;font-weight:800;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.so-tv small{font-size:12px;font-weight:600;color:var(--mut);margin-left:3px}
.so-ts{font-size:11px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.so .g{color:var(--grn)}.so .o{color:var(--org)}.so .r{color:var(--red)}.so .y{color:var(--gold)}
.so-grid{flex:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:10px;min-height:0}
.so-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;min-height:0;overflow:hidden;position:relative}
.so-ch{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
.so-ch b{font-size:14px;white-space:nowrap}.so-ch span{font-size:11px;color:var(--mut);white-space:nowrap}
.so-btn{appearance:none;border:1px solid var(--line);background:rgba(255,255,255,.05);color:var(--txt);border-radius:7px;padding:3px 8px;font:600 11px Inter,Roboto,Arial,sans-serif;cursor:pointer}
.so-btn:hover{background:rgba(255,255,255,.1)}
.so-rt{width:100%;border-collapse:collapse;font-size:12.5px;border:0;background:transparent;margin:0}.so-rt th,.so-rt td{border:0!important;background:transparent!important}.so-rt tr{background:transparent!important}
.so-rt th{text-align:left;font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;color:var(--mut);font-weight:800;padding:0 6px 5px 0}
.so-rt td{padding:3px 6px 3px 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.05);white-space:nowrap}
.so-rt td:first-child{font-weight:700}
.so-eb{display:flex;align-items:center;gap:8px}
.so-eb i{display:block;height:7px;border-radius:4px;background:rgba(255,255,255,.08);flex:1;max-width:120px;overflow:hidden}
.so-eb span{width:34px;text-align:right}.so-eb i b{display:block;height:100%;border-radius:4px;transition:width .4s}
.so-ft{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:auto;padding-top:8px;border-top:1px solid var(--line)}
.so-ft div{font-size:10.5px;color:var(--mut)}.so-fd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.so-ft b{display:block;font-size:19px;font-weight:800;margin-top:2px}
.so-tel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px}
.so-tel div{background:rgba(255,255,255,.035);border-radius:9px;padding:8px 10px;font-size:10.5px;color:var(--mut);text-transform:uppercase;letter-spacing:.7px;font-weight:700}
.so-tel b{display:block;font-size:20px;color:var(--txt);text-transform:none;letter-spacing:0;margin-top:2px}.so-tel b small{font-size:11px;color:var(--mut);font-weight:600;margin-left:3px}
.so-bars{display:flex;flex-direction:column;gap:7px;overflow:auto;min-height:0}
.so-bars div{display:grid;grid-template-columns:1fr auto;gap:3px;font-size:12px;color:var(--mut)}
.so-bars b{color:var(--txt)}.so-bars i{grid-column:1/-1;height:6px;border-radius:3px;background:rgba(255,255,255,.07);overflow:hidden}
.so-bars em{display:block;height:100%;border-radius:3px;transition:width .4s}
.so-al{display:flex;flex-direction:column;overflow:auto;min-height:0}
.so-a{display:grid;grid-template-columns:22px 1fr auto;gap:1px 10px;padding:7px 2px;align-items:start;border-bottom:1px solid rgba(255,255,255,.06)}
.so-a .ic{font-size:15px;line-height:20px;grid-row:1/span 2}
.so-a .nm{font-size:12.5px;font-weight:700;font-family:'Roboto Mono',Consolas,monospace;overflow:hidden;text-overflow:ellipsis}
.so-a .sm{grid-column:2;font-size:11.5px;color:var(--mut);line-height:1.4}
.so-a .stt{grid-row:1/span 2;grid-column:3;text-align:right;font-size:11.5px;font-weight:800}
.so-a .stt small{display:block;font-weight:500;color:var(--mut);font-size:10.5px}
.so-chart{position:relative;flex:1;min-height:140px}
.so-chart canvas{position:absolute;inset:0;width:100%;height:100%}
.so-lg{display:flex;gap:12px;font-size:11px;color:var(--mut)}
.so-lg em{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:5px}
.so-logs{flex:1;overflow:auto;min-height:0;font-family:'Roboto Mono',Consolas,monospace;font-size:11.5px;background:rgba(0,0,0,.2);border-radius:8px;padding:4px 0}
.so-lgl{display:grid;grid-template-columns:62px 44px 1fr;gap:8px;padding:3px 10px;border-left:3px solid transparent;line-height:1.35}
.so-lgl.tr{cursor:pointer}.so-lgl.tr:hover{background:rgba(92,157,255,.1)}
.so-lgl .ts{color:#7f8ea8}.so-lgl .lv{font-weight:800}
.so-lgl.INFO{border-left-color:rgba(61,220,132,.6)}.so-lgl.INFO .lv{color:var(--grn)}
.so-lgl.WARN{border-left-color:rgba(255,159,67,.7)}.so-lgl.WARN .lv{color:var(--org)}
.so-lgl.ERROR{border-left-color:rgba(255,77,94,.8)}.so-lgl.ERROR .lv{color:var(--red)}
.so-lgl .lb{color:#8aa4d6;margin-left:6px;font-size:10.5px}.so-lgl .tk{color:var(--blu);margin-left:6px;font-size:10.5px}
.so-tr{display:flex;flex-direction:column;gap:3px;font-size:12px;overflow:auto;min-height:0}
.so-tr .so-row{display:grid;grid-template-columns:minmax(120px,44%) 1fr 48px;gap:8px;align-items:center;min-height:21px}
.so-tr .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:'Roboto Mono',Consolas,monospace;font-size:11.5px}
.so-tr .nm small{color:var(--mut);font-family:Inter,Roboto,Arial,sans-serif}
.so-tr .tk{position:relative;height:14px;border-radius:4px;background:rgba(255,255,255,.04)}
.so-tr .tk b{position:absolute;top:2px;bottom:2px;border-radius:3px;min-width:3px}
.so-tr .du{text-align:right;color:var(--mut);font-size:11.5px}
.so-tm{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:11px;color:var(--mut);margin-bottom:8px}
.so-tm b{color:var(--txt);font-family:'Roboto Mono',Consolas,monospace;font-weight:600}
.so-carrot{position:absolute;font-size:22px;pointer-events:none;animation:so-c 1.2s ease-out forwards}
@keyframes so-c{to{transform:translateY(-60px) rotate(40deg);opacity:0}}
.so-wait{display:flex;align-items:center;justify-content:center;height:100%;min-height:200px;color:#93a3bf;font:13px Inter,Roboto,Arial,sans-serif}
@media (max-width:1300px){.so-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}.so-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:380px}}
@media (max-width:820px){.so-grid{grid-template-columns:1fr}}
@media (max-width:560px){.so-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.so-tile{padding:9px 10px}.so-tl{font-size:9.5px;letter-spacing:.6px}.so-tv{font-size:19px}}
`;
root.innerHTML = '';
root.style.height = '100%';
function fitHeight(el, minH) {
  const host = el.closest('.react-grid-item');
  if (!host) return null;
  const apply = () => { const off = el.getBoundingClientRect().top - host.getBoundingClientRect().top; el.style.height = Math.max(minH, host.clientHeight - off - 10) + 'px'; };
  apply(); const o = new ResizeObserver(apply); o.observe(host); return o;
}
const fitObs = fitHeight(root, 860);
root.appendChild(style);
const wait = document.createElement('div'); wait.className = 'so-wait'; wait.textContent = 'Waiting for the Santa Tracker panel…';
root.appendChild(wait);

const SVC = { 'santa-delivery-service': '#5c9dff', 'nice-list-api': '#3ddc84', 'sleigh-sack-storage': '#b07cff', 'sleigh-nav': '#ffcf5c', 'sleep-detector': '#ff9f43', 'chimney-gateway': '#ff6fae', 'snack-processor': '#ffd27a', 'reindeer-svc': '#4fd1c5' };
let wrap = null, $ = null, canvas = null, cctx = null, A = null, cache = null, alive = true, timer = 0, ro = null, W = 0, H = 0, DPR = 1;

function build() {
  wait.remove();
  wrap = document.createElement('div'); wrap.className = 'so';
  wrap.innerHTML = `
  <div class="so-head"><div class="so-t">🛠 Sleigh Reliability Engineering<small>SRE · santa-01 · north-pole-1</small></div><div class="so-pills" data-k="pills"></div></div>
  <div class="so-tiles">${['succ', 'tput', 'lat', 'budget', 'payload', 'inc'].map(k => `<div class="so-tile" data-t="${k}"><div class="so-tl"></div><div class="so-tv"></div><div class="so-ts"></div></div>`).join('')}</div>
  <div class="so-grid">
    <div class="so-card" data-k="rcard"><div class="so-ch"><b>🦌 Reindeer fleet health</b><button class="so-btn" data-a="feed">🥕 Feed Rudolph</button></div><table class="so-rt"><thead><tr><th>Reindeer</th><th>Energy</th><th>Heart rate</th><th>Status</th></tr></thead><tbody data-k="rd"></tbody></table>
      <div class="so-ft"><div>Rudolph nose luminosity<b data-k="nose"></b></div><div>Availability SLO<b class="g">100%</b></div><div>Carrots fed by you<span class="so-fd"><b class="y" data-k="carrots"></b><button class="so-btn" data-a="feed">🥕 Feed</button></span></div></div></div>
    <div class="so-card"><div class="so-ch"><b>🛷 SANTA-01 · Sleigh telemetry</b><span data-k="tstat"></span></div><div class="so-tel" data-k="tel"></div><div class="so-bars" data-k="bars"></div></div>
    <div class="so-card"><div class="so-ch"><b>🚨 Alert rules</b><span data-k="asum"></span></div><div class="so-al" data-k="al"></div></div>
    <div class="so-card"><div class="so-ch"><b>📈 Present delivery throughput</b><div class="so-lg"><span><em style="background:#3ddc84"></em>presents/s</span><span><em style="background:#5c9dff;opacity:.6"></em>flight plan</span></div></div><div class="so-chart"><canvas></canvas></div></div>
    <div class="so-card"><div class="so-ch"><b>📜 North Pole live logs</b><span><span class="so-pill dot ok" style="padding:1px 8px;font-size:10px">LIVE</span> {app="santa"}</span></div><div class="so-logs" data-k="logs"></div></div>
    <div class="so-card"><div class="so-ch"><b>🧵 Trace: present delivery</b><span data-k="tsum"></span></div><div class="so-tm" data-k="tmeta"></div><div class="so-tr" data-k="tr"></div></div>
  </div>`;
  root.appendChild(wrap);
  $ = k => wrap.querySelector(`[data-k="${k}"]`);
  canvas = wrap.querySelector('canvas'); cctx = canvas.getContext('2d');
  ro = new ResizeObserver(() => { const r = canvas.parentElement.getBoundingClientRect(); DPR = Math.min(2, window.devicePixelRatio || 1); W = Math.max(50, r.width); H = Math.max(50, r.height); canvas.width = W * DPR; canvas.height = H * DPR; if (cache) tick(); });
  ro.observe(canvas.parentElement);
  wrap.addEventListener('click', e => {
    const f = e.target.closest('[data-a="feed"]');
    if (f) {
      LS.set('carrots', LS.get('carrots', 0) + 1);
      const card = $('rcard'), c = document.createElement('div'); c.className = 'so-carrot'; c.textContent = '🥕';
      const br = f.getBoundingClientRect(), cr = card.getBoundingClientRect(); c.style.left = (br.left - cr.left + br.width / 2 - 10) + 'px'; c.style.top = (br.top - cr.top) + 'px';
      card.appendChild(c); setTimeout(() => c.remove(), 1300); tick(); return;
    }
    const l = e.target.closest('.so-lgl.tr');
    if (l) { O.pin = { idx: +l.dataset.tr, until: Date.now() + 60e3 }; tick(); return; }
    if (e.target.closest('[data-a="unpin"]')) { O.pin = null; tick(); }
  });
}

const TP = () => A.presentsTotal ? A.presentsTotal() : A.TOTAL_PRESENTS;
function model() {
  const d = A.data();
  if (cache && cache.route === d.route) return cache;
  const P = t => TP() * A.stateAt(t).w / d.totalW;
  const step = 5 * MIN, raw = [];
  for (let t = d.start; t < d.end; t += step) raw.push({ t: t + step / 2, v: (P(t + step) - P(t)) / (step / 1000) });
  const series = raw.map((p, i) => { let s = 0, n = 0; for (let k = -6; k <= 6; k++) { const q = raw[i + k]; if (q) { s += q.v; n++; } } return { t: p.t, v: s / n }; });
  const awake = [], chimney = [], dns = [], landing = [], cookie = [];
  d.route.forEach((r, i) => {
    if (r.kind !== 'city' && r.kind !== 'home') return;
    if (r.kind === 'city' && r.pop >= 0.3 && hash(i, 1) < 0.09) awake.push({ i, name: r.name, from: r.t + 20e3, to: r.t + (3 + hash(i, 2) * 6) * MIN, retries: 2 + Math.floor(hash(i, 3) * 3) });
    if (hash(i, 5) < 0.07) chimney.push({ i, name: r.name, from: r.t - 30e3, to: r.t + (2 + hash(i, 8) * 3) * MIN });
    if (hash(i, 6) < 0.02) dns.push({ i, name: r.name, from: r.t - 60e3, to: r.t + 4 * MIN });
    if (/United Kingdom|Ireland|Australia|New Zealand/.test(r.country) && hash(i, 7) < 0.45) landing.push({ i, name: r.name, from: r.t, to: r.t + 3 * MIN });
    if (/USA|Canada/.test(r.country)) cookie.push({ i, name: r.name, from: r.t, to: r.t + r.dwell + 2 * MIN });
  });
  const crossings = [];
  for (let k = 1; k * 2.5e8 < TP(); k++) {
    let lo = d.start, hi = d.end;
    for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (P(m) < k * 2.5e8) lo = m; else hi = m; }
    crossings.push({ k, t: hi });
  }
  const avg = TP() / ((d.end - d.start) / 1000);
  cache = { route: d.route, d, P, series, max: Math.max(...series.map(s => s.v)), awake, chimney, dns, landing, cookie, crossings, avg };
  return cache;
}
const tputAt = (m, t) => { const s = m.series; if (t <= s[0].t) return t < m.d.start ? 0 : s[0].v; for (let i = 1; i < s.length; i++) if (s[i].t >= t) { const f = (t - s[i - 1].t) / (s[i].t - s[i - 1].t); return s[i - 1].v + (s[i].v - s[i - 1].v) * f; } return t > m.d.end ? 0 : s[s.length - 1].v; };
const active = (list, t) => list.find(a => t >= a.from && t < a.to);

function alertsAt(t, st, m, rd, tput) {
  const out = [], d = m.d, presents = m.P(t), cookies = presents / 2;
  const pre = st.phase === 'pre', post = st.phase === 'post', fly = !pre && !post;
  const A2 = (sev, state, name, sum, since) => out.push({ sev, state, name, sum, since: since || null });
  if (pre) {
    const daysLeft = (d.start - t) / 86400e3, ws = A.workshop(t);
    A2('warning', daysLeft < 3 ? 'firing' : 'pending', 'ElfBurnoutDetected', daysLeft < 3 ? 'Mandatory hot chocolate break initiated for all workshop shifts.' : `Elf overtime trending up - ${Math.ceil(daysLeft)} days to takeoff.`);
    const slot = Math.floor(t / (6 * HOUR));
    if (hash(slot, 11) < 0.5 && t - slot * 6 * HOUR < 25 * MIN) A2('warning', 'firing', 'WrappingPaperExhausted', 'Emergency replenishment requested from the paper mill.', slot * 6 * HOUR);
    else A2('warning', 'normal', 'WrappingPaperExhausted', 'Paper reserves nominal.');
    A2('info', 'firing', 'RudolphCertificateExpiring', `Nose illumination certificate expires 2 Jan. Auto-renewal scheduled.`);
    A2('info', ws.items[1][1] > 92 ? 'firing' : 'pending', 'SleighPayloadExceeded', 'Payload exceeds physical sack volume. Activating multidimensional sack storage.');
  }
  const aw = fly && active(m.awake, t), lastAwake = m.awake.filter(a => t >= a.to).pop();
  if (aw) A2('critical', 'firing', 'ChildAwakeDetected', `Delivery in ${aw.name} temporarily blocked. Retrying with exponential backoff (${aw.retries} retries).`, aw.from);
  else A2('critical', 'normal', 'ChildAwakeDetected', pre ? 'Children not expected to be asleep yet.' : lastAwake ? `Last fired in ${lastAwake.name} - resolved after ${lastAwake.retries} retries.` : 'No wakeful children detected.', lastAwake && !pre ? lastAwake.to : null);
  const ex = fly && m.awake.find(a => a.retries >= 4 && t >= a.to && t < a.to + 4 * MIN);
  if (ex) A2('warning', 'firing', 'PresentDeliveryRetryExhausted', `${ex.name}: retries exhausted. Falling back to manual elf intervention.`, ex.to);
  const dn = fly && active(m.dns, t);
  if (dn) A2('critical', 'firing', 'NorthPoleDNSFailure', `Unable to resolve chimney-gateway.northpole.svc near ${dn.name}. Serving from /etc/hosts.`, dn.from);
  const ch = fly && active(m.chimney, t);
  A2('warning', ch ? 'firing' : 'normal', 'ChimneyGatewayTimeout', ch ? `504 from chimney-gateway in ${ch.name}. Falling back to magic key authentication.` : 'All chimneys responding.', ch ? ch.from : null);
  const low = rd.filter(r => r.e < 80), pend = rd.filter(r => r.e < 83 && r.e >= 80);
  A2('warning', low.length ? 'firing' : pend.length ? 'pending' : 'normal', 'ReindeerEnergyLow', low.length ? `${low.map(r => r.n).join(', ')} energy below 80%. Increasing carrot allocation.` : pend.length ? `${pend.map(r => r.n).join(', ')} trending towards 80%.` : 'All reindeer above 80% energy.');
  A2('warning', cookies > 6e8 && !post ? 'firing' : cookies > 4.8e8 && !post ? 'pending' : 'normal', 'MincePieConsumptionHigh', post ? 'Santa is on a post-Christmas salad diet.' : `cookies_eaten_total = ${fmtK(cookies)} (limit 600M per tenant).`);
  const ck = fly && active(m.cookie, t);
  if (ck) A2('warning', 'firing', 'CookieIngestionRateLimited', `429 Too Many Cookies in ${ck.name}. Santa has exceeded his consumption quota.`, ck.from);
  const cr = fly && m.crossings.find(c => t >= c.t && t < c.t + 4 * MIN);
  if (cr) A2('warning', 'firing', 'NiceListCardinalityExceeded', `nice_list active series passed ${fmtK(cr.k * 2.5e8)}. Increasing tenant series limits.`, cr.t);
  const ln = fly && active(m.landing, t);
  if (ln) A2('info', 'firing', 'SleighUnexpectedLanding', `Unscheduled mince pie stop detected in ${ln.name}.`, ln.from);
  const burn = tput / m.avg;
  A2('warning', burn > 2.6 ? 'firing' : burn > 2.1 ? 'pending' : 'normal', 'ChristmasDeliverySLOBurnRate', burn > 2.1 ? `Peak demand: ${burn.toFixed(1)}x the nightly average. Scaling sleigh-sack shards.` : `Burn rate ${burn.toFixed(1)}x - within budget.`);
  const music = A.music && A.music();
  A2('warning', music ? 'normal' : fly ? 'firing' : 'pending', 'ChristmasSpiritLow', music ? `Festive music playing: ${A.musicName()}. Spirit at 100%.` : 'Christmas spirit below 90%. Increase festive music playback (press 🎵 Music above).');
  const sun = A.sunAt(t), dark = A.sunAltSin(sun, st.lat, st.lon) < 0.05;
  A2('info', 'normal', 'RudolphNoseLuminosity', pre || post ? 'Nose on standby at the North Pole.' : dark ? 'All checks passing. Nose at 100% luminosity.' : 'All checks passing. Daylight - nose in eco mode.');
  if (st.phase === 'fly' && d.legs[st.i] && d.legs[st.i].km > 2500) A2('info', 'pending', 'SleighHeadwindDetected', `Long ocean leg (${fmtN(d.legs[st.i].km)} km). Jet stream headwind, ETA padding applied.`);
  if (post) A2('info', 'firing', 'SantaOutOfOffice', 'Auto-reply: back next December. For urgent toy issues contact Mrs. Claus.', d.end);
  const rank = { firing: 0, pending: 1, normal: 2 }, srank = { critical: 0, warning: 1, info: 2 };
  return out.sort((a, b) => rank[a.state] - rank[b.state] || srank[a.sev] - srank[b.sev]);
}

const POOLS = {
  pre: [['INFO', 'workshop', 'Present wrapping batch #{n} completed ({k} presents)'], ['INFO', 'nice-list', 'Nice list synchronisation successful ({k} records)'], ['WARN', 'elf-ops', 'Hot chocolate reserves below threshold in hall {h}'],
    ['INFO', 'reindeer-svc', 'Rudolph nose calibration successful (1,000 lumens)'], ['INFO', 'sleigh-nav', 'Flight plan validated: {stops} stops'], ['INFO', 'sack-storage', 'Multidimensional storage shard {h} online'],
    ['WARN', 'elf-ops', 'Unauthorised mince pie consumption detected in hall {h}'], ['INFO', 'santa', 'Pre-flight checklist item {h}/40 passed'], ['INFO', 'workshop', 'Toy QA: {k} toys passed squeak test'], ['WARN', 'workshop', 'Glitter spill in wrapping line {h}, cleanup in progress']],
  fly: [['INFO', 'sleigh-nav', 'Position fix ok, drift {h}cm'], ['INFO', 'reindeer-svc', 'Heart rates nominal across 9/9 reindeer'], ['INFO', 'snack-processor', 'Cookie queue depth {h}'], ['INFO', 'sack-storage', 'Compaction complete, {k} presents rebalanced'],
    ['INFO', 'rudolph', 'Nose luminosity 100%'], ['WARN', 'sleigh-nav', 'Turbulence over cloud layer, altitude +{h}00 ft'], ['INFO', 'nice-list', 'Cache hit ratio 99.9{h}%']],
  post: [['INFO', 'santa', 'Santa asleep in armchair, snoring at {h}0 dB'], ['INFO', 'reindeer-svc', 'Stable lights dimmed, reindeer resting'], ['INFO', 'workshop', 'Post-incident review scheduled: "Why are there always more chimneys?"'], ['INFO', 'elf-ops', 'Elves on holiday rota, {k} on duty']]
};
function logsAt(t, st, m) {
  const out = [], R = m.d.route, from = t - 40 * MIN;
  const L = (ts, lv, svc, msg, tr) => { if (ts <= t && ts > from) out.push({ ts, lv, svc, msg, tr }); };
  if (st.phase !== 'pre') {
    R.forEach((r, i) => {
      if (r.kind !== 'city' && r.kind !== 'home') return;
      if (r.t > t + 60e3 || r.t + r.dwell + 60e3 < from) return;
      const n = R[i + 1];
      L(r.t - 12e3, 'INFO', 'chimney-gateway', `Descent approved for ${r.name}`, i);
      L(r.t + r.dwell * 0.8, 'INFO', 'santa-delivery-service', r.kind === 'home' ? `🏠 Delivered your presents to ${r.name} - stockings filled, cookies eaten` : `Delivered ${fmtK(m.P(r.t + r.dwell) - m.P(r.t))} presents across the ${r.name} region`, i);
      if (n) L(r.t + r.dwell, 'INFO', 'sleigh-nav', `Departed ${r.name} → ${n.name} (${fmtN(m.d.legs[i].km)} km)`, null);
    });
    m.awake.forEach(a => {
      L(a.from, 'WARN', 'sleep-detector', `Child awake detected in ${a.name}; backing off 2s`, a.i);
      for (let k = 1; k <= a.retries; k++) L(a.from + k * (a.to - a.from) / (a.retries + 1), k === a.retries && a.retries >= 4 ? 'ERROR' : 'WARN', 'sleep-detector', `Retry ${k}/${a.retries}: child still awake, backing off ${Math.pow(2, k + 1)}s`, a.i);
      L(a.to, 'INFO', 'sleep-detector', `Child asleep in ${a.name}, delivery resumed`, a.i);
    });
    m.chimney.forEach(c => L(c.from + 20e3, 'ERROR', 'chimney-gateway', `upstream timeout (504) for ${c.name}; falling back to magic key auth`, c.i));
    m.dns.forEach(c => L(c.from, 'ERROR', 'chimney-gateway', `lookup chimney-gateway.northpole.svc: no such host`, c.i));
    m.crossings.forEach(c => L(c.t, 'WARN', 'mimir', `nice_list active series exceeded ${fmtK(c.k * 2.5e8)}; raising tenant limits`, null));
    m.landing.forEach(c => L(c.from + 30e3, 'INFO', 'snack-processor', `Unscheduled mince pie stop in ${c.name}`, c.i));
  }
  const pool = POOLS[st.phase === 'pre' ? 'pre' : st.phase === 'post' ? 'post' : 'fly'];
  const slot = 6000 * (A.mode() === 'replay' ? A.speed() : 1), base = Math.floor(t / slot);
  for (let k = 0; k < 14; k++) {
    const s = base - k, h = hash(s, 21), e = pool[Math.floor(h * pool.length)];
    const msg = e[2].replace('{n}', fmtN(4000 + (s % 9000))).replace('{k}', fmtN(1000 + Math.floor(hash(s, 22) * 9000))).replace('{h}', 1 + Math.floor(hash(s, 23) * 9)).replace('{stops}', fmtN(R.length - 2));
    L(s * slot + hash(s, 24) * slot * 0.8, e[0], e[1], msg, st.phase === 'pre' && e[1] === 'sleigh-nav' ? 1 : null);
  }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 60);
}

function trace(m, t, st) {
  const R = m.d.route;
  let idx = st.i, pinned = false;
  if (st.phase === 'pre') idx = 1;
  if (st.phase === 'post') idx = R.length - 2;
  if (O.pin && Date.now() < O.pin.until && R[O.pin.idx]) { idx = O.pin.idx; pinned = true; } else O.pin = null;
  while (idx > 1 && R[idx].kind === 'pole') idx--;
  const r = R[idx], h = k => hash(idx, k);
  const awake = m.awake.find(a => a.i === idx), chim = m.chimney.find(a => a.i === idx);
  const snack = /USA|Canada/.test(r.country) ? 'consume-milk-and-cookies' : /United Kingdom|Ireland|Australia|New Zealand/.test(r.country) || r.kind === 'home' ? 'consume-mince-pie' : 'consume-local-snack';
  const spans = []; let c = 0;
  const add = (name, svc, dur, extra) => { const s = Object.assign({ name, svc, start: c, dur }, extra || {}); spans.push(s); c += dur; return s; };
  add('validate-nice-list', 'nice-list-api', 8 + h(11) * 8);
  add('retrieve-present', 'sleigh-sack-storage', 15 + h(12) * 15);
  add('navigate-to-property', 'sleigh-nav', 38 + h(13) * 30);
  if (awake) for (let k = 1; k <= awake.retries; k++) { add('check-child-asleep', 'sleep-detector', 6 + h(20 + k) * 4, { err: true, note: `retry ${k}` }); c += 4 * Math.pow(2, k); }
  add('check-child-asleep', 'sleep-detector', 5 + h(14) * 5);
  if (chim) add('descend-chimney', 'chimney-gateway', 60, { err: true, note: '504 timeout' });
  add(chim ? 'magic-key-auth' : 'descend-chimney', 'chimney-gateway', 12 + h(15) * 14);
  add('deliver-present', 'santa-delivery-service', 15 + h(16) * 10);
  const sn = add(snack, 'snack-processor', 3 + h(17) * 5);
  spans.push({ name: 'feed-reindeer-carrots', svc: 'reindeer-svc', start: sn.start, dur: 2 + h(18) * 3 });
  const total = c;
  spans.unshift({ name: 'POST /deliver', svc: 'santa-delivery-service', start: 0, dur: total, root: true });
  const id = Array.from({ length: 4 }, (_, k) => Math.floor(hash(idx, 40 + k) * 0xffffffff).toString(16).padStart(8, '0')).join('');
  let progress = 1;
  if (!pinned && st.phase === 'deliver' && st.i === idx) progress = clamp(st.f * 1.15, 0.05, 1);
  return { r, spans, total, id, err: !!(awake || chim), progress, pinned, test: st.phase === 'pre' && !pinned };
}

function drawChart(m, t) {
  const c = cctx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
  const L = 42, Rr = 8, T = 8, B = 20, pw = W - L - Rr, ph = H - T - B;
  const a = m.d.start, b = m.d.end, ymax = m.max * 1.12;
  const X = tt => L + (tt - a) / (b - a) * pw, Yv = v => T + ph - v / ymax * ph;
  c.font = '10.5px Inter,Roboto,Arial,sans-serif'; c.fillStyle = '#7f8ea8'; c.textBaseline = 'middle'; c.textAlign = 'right';
  for (let k = 0; k <= 4; k++) {
    const v = ymax * k / 4, y = Yv(v);
    c.strokeStyle = 'rgba(255,255,255,.06)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(L, y); c.lineTo(W - Rr, y); c.stroke(); c.setLineDash([]);
    c.fillText(fmtK(v), L - 6, y);
  }
  c.textAlign = 'center'; c.textBaseline = 'top';
  const every = pw < 420 ? 6 : 3, first = Math.ceil(a / (every * HOUR)) * every * HOUR;
  for (let tt = first; tt <= b; tt += every * HOUR) c.fillText(fmtUTC(tt), X(tt), H - B + 6);
  const s = m.series;
  c.strokeStyle = 'rgba(92,157,255,.55)'; c.lineWidth = 1.4; c.setLineDash([5, 4]); c.beginPath();
  s.forEach((p, i) => { const x = X(p.t), y = Yv(p.v); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); c.setLineDash([]);
  const upto = s.filter(p => p.t <= t);
  if (upto.length) {
    const now = { t: Math.min(t, b), v: tputAt(m, t) }, pts = upto.concat(t < b ? [now] : []);
    const g = c.createLinearGradient(0, T, 0, T + ph); g.addColorStop(0, 'rgba(61,220,132,.35)'); g.addColorStop(1, 'rgba(61,220,132,0)');
    c.beginPath(); c.moveTo(X(pts[0].t), Yv(0)); pts.forEach(p => c.lineTo(X(p.t), Yv(p.v))); c.lineTo(X(pts[pts.length - 1].t), Yv(0)); c.closePath(); c.fillStyle = g; c.fill();
    c.beginPath(); pts.forEach((p, i) => { if (i) c.lineTo(X(p.t), Yv(p.v)); else c.moveTo(X(p.t), Yv(p.v)); }); c.strokeStyle = '#3ddc84'; c.lineWidth = 2; c.stroke();
    if (t >= a && t <= b) {
      const x = X(t), y = Yv(now.v);
      c.strokeStyle = 'rgba(255,77,94,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, T); c.lineTo(x, T + ph); c.stroke();
      c.fillStyle = '#3ddc84'; c.beginPath(); c.arc(x, y, 4, 0, 6.2832); c.fill(); c.strokeStyle = '#0b1220'; c.lineWidth = 2; c.stroke();
      c.font = '700 11px Inter,Roboto,Arial,sans-serif'; c.textAlign = x > W - 110 ? 'right' : 'left'; c.textBaseline = 'bottom'; c.fillStyle = '#e8eef9';
      c.fillText(fmtK(now.v) + '/s', x + (x > W - 110 ? -8 : 8), y - 6);
    }
  } else if (t < a) {
    c.font = '600 12px Inter,Roboto,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#93a3bf';
    c.fillText('No deliveries yet - showing the flight plan', L + pw / 2, T + ph / 2);
  }
}

function setTile(k, l, v, s, cls) { const el = wrap.querySelector(`[data-t="${k}"]`); el.children[0].textContent = l; el.children[1].innerHTML = v; el.children[1].className = 'so-tv ' + (cls || ''); el.children[2].textContent = s; }
const bar = (label, v, txt, col) => `<div><span>${label}</span><b>${txt || v.toFixed(0) + '%'}</b><i><em style="width:${clamp(v, 0, 100).toFixed(1)}%;background:${col || (v >= 90 ? '#3ddc84' : v >= 70 ? '#ffcf5c' : '#ff4d5e')}"></em></i></div>`;
let lastLogKey = '';

function tick() {
  if (!alive) return;
  A = window.__santaTrackerApi;
  if (!A) return;
  if (!wrap) build();
  const m = model(), t = A.nowT(), st = A.stateAt(t), d = m.d;
  const p = clamp((t - d.start) / (d.end - d.start), 0, 1);
  const pre = st.phase === 'pre', post = st.phase === 'post';
  const presents = m.P(t), tput = pre || post ? 0 : tputAt(m, t);
  const rd = A.energies(t), avgE = rd.reduce((a, r) => a + r.e, 0) / rd.length;
  const alerts = alertsAt(t, st, m, rd, tput);
  const firing = alerts.filter(a => a.state === 'firing'), crit = firing.filter(a => a.sev === 'critical'), warn = firing.filter(a => a.sev === 'warning');
  const retried = m.awake.filter(a => t >= a.from).length;
  const ws = A.workshop(t), units = A.units ? A.units() : 'km';

  const status = crit.length ? ['crit', 'Partial outage'] : warn.length ? ['warn', 'Operational with warnings'] : ['ok', 'All systems operational'];
  const santa = pre ? 'ON STANDBY' : post ? 'LANDED' : st.phase === 'deliver' ? 'DELIVERING' : 'IN FLIGHT';
  $('pills').innerHTML = `<span class="so-pill env">PROD</span><span class="so-pill ${pre || post ? '' : 'ok'}">SANTA-01 · ${santa}</span>${A.mode() === 'live' ? '' : `<span class="so-pill warn">REPLAY ×${A.speed()}</span>`}<span class="so-pill dot ${status[0]}">${status[1]}</span>`;

  if (pre) setTile('succ', 'Delivery success', '—', 'Awaiting takeoff · SLO 99.9%');
  else setTile('succ', 'Delivery success', String(+(100 - retried * 0.0004 - (crit.length ? 0.0007 : 0)).toFixed(4)) + '%', `${fmtK(presents)} presents · ${retried} retried`, 'g');
  setTile('tput', 'Throughput', pre || post ? '0<small>/s</small>' : fmtK(tput) + '<small>/s</small>', `peak ${fmtK(m.max)}/s · avg ${fmtK(m.avg)}/s`);
  const lat = 92 + 28 * Math.sin(t / 97e3) + 17 * Math.sin(t / 23e3) + (crit.length ? 360 : 0) + (active(m.chimney, t) && !pre && !post ? 180 : 0);
  setTile('lat', 'p99 chimney latency', pre || post ? '—' : fmtN(lat) + '<small>ms</small>', pre ? 'No chimneys yet' : crit.length ? 'Retrying: child awake' : 'descend-chimney span', pre || post ? '' : lat > 250 ? 'r' : lat > 130 ? 'o' : '');
  const budget = pre ? 100 : clamp(100 - p * 19 - retried * 1.6, 0, 100);
  setTile('budget', 'Error budget left', budget.toFixed(1) + '%', A.trip && A.trip() === 'nick' ? (pre ? 'SLO window opens 5 Dec' : 'SLO window: 5 - 6 Dec') : pre ? 'SLO window opens 24 Dec' : 'SLO window: 24 - 25 Dec', budget > 50 ? 'g' : budget > 20 ? 'o' : 'r');
  if (pre) setTile('payload', 'Sleigh loading', ws.items[1][1].toFixed(1) + '%', fmtK(TP() * ws.items[1][1] / 100) + ' presents loaded', 'y');
  else { const pl = 100 - presents / TP() * 100; setTile('payload', 'Sleigh payload', pl.toFixed(1) + '%', fmtK(TP() - presents) + ' presents on board', pl > 30 ? '' : 'y'); }
  setTile('inc', 'Critical incidents', String(crit.length), crit.length ? crit[0].name : warn.length ? warn.length + ' warning' + (warn.length > 1 ? 's' : '') + ' firing' : 'Nothing on fire', crit.length ? 'r' : 'g');

  const carrots = LS.get('carrots', 0);
  $('rd').innerHTML = rd.map(r => {
    const col = r.e >= 80 ? '#3ddc84' : r.e >= 70 ? '#ffcf5c' : '#ff4d5e';
    const stt = post ? (r.e >= 99.5 ? ['Rested', 'g'] : ['Recovering', 'y']) : pre ? ['Ready', 'g'] : r.e >= 80 ? ['Healthy', 'g'] : r.e >= 70 ? ['Carrots required', 'o'] : ['Needs a nap', 'r'];
    const hr = pre || post ? 52 + r.i : 96 + Math.round(18 * Math.sin(t / 31e3 + r.i * 1.7) + (100 - r.e) * 0.6) + (st.phase === 'deliver' ? -20 : 0);
    return `<tr><td>${r.n === 'Rudolph' ? '🔴 ' : ''}${r.n}</td><td><div class="so-eb"><i><b style="width:${r.e.toFixed(1)}%;background:${col}"></b></i><span>${Math.round(r.e)}%</span></div></td><td>${hr} bpm</td><td class="${stt[1]}">${stt[0]}</td></tr>`;
  }).join('');
  const sun = A.sunAt(t), dark = A.sunAltSin(sun, st.lat, st.lon) < 0.05;
  $('nose').textContent = pre || post ? '15%' : dark ? '100%' : '40%';
  $('nose').className = pre || post ? '' : 'r';
  $('carrots').textContent = fmtN(carrots);

  const kmh = st.phase === 'fly' ? st.kmh : 0, alt = st.phase === 'fly' ? 9000 + 2600 * Math.sin(t / 47e3) + 1400 * Math.sin(st.f * Math.PI) : 0;
  const spd = units === 'mi' ? fmtN(kmh * 0.621371) + '<small>mph</small>' : fmtN(kmh) + '<small>km/h</small>';
  const altS = units === 'mi' ? fmtN(alt * 3.28084) + '<small>ft</small>' : fmtN(alt) + '<small>m</small>';
  const hd = st.heading === null || st.phase !== 'fly' ? '—' : `${Math.round(((st.heading % 360) + 360) % 360)}°<small>${compass(st.heading)}</small>`;
  $('tstat').textContent = pre ? 'Parked in hangar' : post ? 'Landed · cooling down' : st.phase === 'deliver' ? 'Hovering at rooftop' : 'Cruising';
  $('tel').innerHTML = `<div>Ground speed<b>${spd}</b></div><div>Altitude<b>${st.phase === 'deliver' ? 'Rooftop' : altS}</b></div><div>Heading<b>${hd}</b></div>`;
  const music = A.music && A.music(), spirit = music ? 100 : clamp(96 - p * 12, 0, 100);
  const chimOk = active(m.chimney, t) && !pre && !post ? 62 : 100;
  const sack = pre ? ws.items[1][1] : 100 - presents / TP() * 100;
  $('bars').innerHTML = bar('Christmas spirit reserves', spirit, null, music ? '#3ddc84' : undefined) + bar('Magic propulsion efficiency', 95 + 3 * Math.sin(t / 41e3)) +
    bar(pre ? 'Sack loading' : 'Sack capacity remaining', sack, null, '#b07cff') + bar('Chimney navigation system', chimOk) + bar('Reindeer power output', avgE) +
    bar('Cookie fuel reserve', pre ? 100 : clamp(100 - p * 55 + 10 * Math.sin(t / 300e3), 0, 100), null, '#ffd27a');

  $('asum').textContent = `${firing.length} firing · ${alerts.filter(a => a.state === 'pending').length} pending`;
  $('al').innerHTML = alerts.map(a => {
    const icon = a.state === 'normal' ? '✅' : a.sev === 'critical' ? '🔥' : a.sev === 'warning' ? '⚠️' : 'ℹ️';
    const cls = a.state === 'normal' ? 'g' : a.state === 'pending' ? 'y' : a.sev === 'critical' ? 'r' : a.sev === 'warning' ? 'o' : 'y';
    const label = a.state === 'normal' ? 'Normal' : a.state === 'pending' ? 'Pending' : 'Firing';
    const since = a.since && t >= a.since ? `<small>${a.state === 'normal' ? 'resolved ' : 'for '}${ago(t - a.since)}${a.state === 'normal' ? ' ago' : ''}</small>` : `<small>${a.sev}</small>`;
    return `<div class="so-a"><div class="ic">${icon}</div><div class="nm">${esc(a.name)}</div><div class="stt ${cls}">${label}${since}</div><div class="sm">${esc(a.sum)}</div></div>`;
  }).join('');

  const logs = logsAt(t, st, m), lk = logs.length ? logs[0].ts + ':' + logs.length : '';
  if (lk !== lastLogKey) {
    lastLogKey = lk;
    $('logs').innerHTML = logs.map(l => `<div class="so-lgl ${l.lv}${l.tr !== null && l.tr !== undefined ? ' tr' : ''}" ${l.tr !== null && l.tr !== undefined ? `data-tr="${l.tr}" title="Open trace"` : ''}><span class="ts">${fmtClock(l.ts)}</span><span class="lv">${l.lv}</span><span>${esc(l.msg)}<span class="lb">{service="${l.svc}"}</span>${l.tr !== null && l.tr !== undefined ? '<span class="tk">↗ trace</span>' : ''}</span></div>`).join('');
  }

  const tr = trace(m, t, st);
  $('tsum').innerHTML = tr.pinned ? `<span class="y">📌 pinned from logs</span> <button class="so-btn" data-a="unpin">Unpin</button>` : tr.test ? '<span class="y">status: DRY RUN</span>' : tr.err ? '<span class="o">status: ERROR (recovered)</span>' : '<span class="g">status: OK</span>';
  $('tmeta').innerHTML = `${tr.test ? '<span><b style="color:var(--gold)">Pre-flight test trace</b></span>' : ''}<span>Trace ID <b>${tr.id.slice(0, 16)}</b></span><span>Stop <b>${esc(tr.r.name)}</b></span><span>Duration <b>${Math.round(tr.total)} ms</b></span><span>Spans <b>${tr.spans.length}</b></span>`;
  const shown = tr.progress * tr.total;
  $('tr').innerHTML = tr.spans.map(sp => {
    const vis = sp.root || sp.start <= shown;
    const w = sp.root ? Math.min(shown, sp.dur) : clamp(shown - sp.start, 0, sp.dur);
    const col = sp.err ? '#ff4d5e' : SVC[sp.svc];
    return `<div class="so-row"><div class="nm" style="padding-left:${sp.root ? 0 : 12}px">${sp.err ? '⛔ ' : ''}${esc(sp.name)}${sp.note ? ` <small>(${sp.note})</small>` : ''} <small>${sp.root ? '' : sp.svc}</small></div><div class="tk"><b style="left:${(sp.start / tr.total * 100).toFixed(2)}%;width:${(w / tr.total * 100).toFixed(2)}%;background:${col};opacity:${vis ? 1 : 0}"></b></div><div class="du">${vis && w >= sp.dur - 0.01 ? sp.dur.toFixed(0) + ' ms' : vis ? '…' : ''}</div></div>`;
  }).join('');

  drawChart(m, t);
}
timer = setInterval(tick, 400);
tick();
window.__santaOpsCleanup = () => { alive = false; clearInterval(timer); if (ro) ro.disconnect(); if (fitObs) fitObs.disconnect(); };
