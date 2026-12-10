function createSleighCam(host, opts) {
  opts = opts || {};
  const R = 6371, MAXZ = 8, GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/';
  const TILE = { n: [GIBS + 'VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/', '.png'], d: [GIBS + 'BlueMarble_NextGeneration/default/2004-08-01/GoogleMapsCompatible_Level8/', '.jpeg'] };
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const vec = (la, lo) => [Math.cos(rad(la)) * Math.cos(rad(lo)), Math.cos(rad(la)) * Math.sin(rad(lo)), Math.sin(rad(la))];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = a => scl(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const angDiff = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
  const pad = n => String(n).padStart(2, '0');
  const FONT = "Inter, Roboto, 'Helvetica Neue', Arial, sans-serif";

  const box = document.createElement('div');
  box.className = 'sc';
  box.innerHTML = `<style>
.sc{position:relative;width:100%;height:100%;min-height:180px;overflow:hidden;border-radius:inherit;background:#02040a;cursor:grab;user-select:none;touch-action:none}
.sc canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sc.drag{cursor:grabbing}
</style><canvas></canvas><canvas></canvas>`;
  host.appendChild(box);
  const [cv, c2] = box.querySelectorAll('canvas');
  const ctx = c2.getContext('2d');
  const gl = cv.getContext('webgl', { antialias: true, alpha: false });
  const ls = [];
  const fail = m => { box.remove(); throw new Error(m); };
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); ls.push(() => el.removeEventListener(ev, fn, o)); };
  if (!gl) { box.insertAdjacentHTML('beforeend', '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#93a3bf;font:14px sans-serif">Sleigh Cam needs WebGL.</div>'); return { destroy() { box.remove(); } }; }
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const maxAniso = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;
/*__RIG__*/
  const rig = createRig(gl, __MODELS__, fail);

  function prog(vs, fs) {
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) fail(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) fail(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u, a: gl.getAttribLocation(p, 'a') };
  }
  const RS = R.toFixed(1);
  const groundP = prog(`
attribute vec2 a;
uniform vec4 uB; uniform float uMerc; uniform vec4 uUv; uniform vec3 uCam; uniform mat4 uVP;
varying vec2 vUv; varying vec3 vRel; varying vec3 vW;
void main(){
  float lon = mix(uB.x, uB.y, a.x), my = mix(uB.z, uB.w, a.y);
  float lat = uMerc > 0.5 ? atan(0.5 * (exp(my) - exp(-my))) : my;
  vec3 w = ${RS} * vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
  vW = w; vRel = w - uCam; vUv = uUv.xy + a * uUv.zw;
  gl_Position = uVP * vec4(vRel, 1.0);
}`, `
precision highp float;
uniform sampler2D uTex; uniform sampler2D uTexD; uniform vec4 uUv; uniform float uUseTex; uniform float uUseD; uniform vec4 uUvD; uniform float uMode; uniform vec3 uSunW; uniform float uHaze;
varying vec2 vUv; varying vec3 vRel; varying vec3 vW;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 c;
  if (uUseTex > 1.5) c = vec3(0.02, 0.03, 0.06);
  else if (uUseTex > 0.5) { c = texture2D(uTex, vUv).rgb; c = pow(c, vec3(0.85)) * 1.05; }
  else { float k = n3(vW * 0.35) * 0.6 + n3(vW * 2.1) * 0.3 + n3(vW * 9.0) * 0.1; c = mix(vec3(0.07, 0.09, 0.13), vec3(0.16, 0.2, 0.27), k); }
  float sa = dot(normalize(vW), uSunW), dw = uMode > 1.5 ? 1.0 : uMode > 0.5 ? smoothstep(-0.08, 0.08, sa) : 0.0;
  if (dw > 0.0) {
    vec3 cd = uUseD > 0.5 ? texture2D(uTexD, uUvD.xy + (vUv - uUv.xy) / uUv.zw * uUvD.zw).rgb : vec3(0.12, 0.2, 0.3);
    if (uMode < 1.5) cd *= 0.55 + 0.45 * smoothstep(0.0, 0.35, sa);
    c = mix(c, cd, dw);
  }
  float fog = 1.0 - exp(-length(vRel) / uHaze);
  gl_FragColor = vec4(mix(c, mix(vec3(0.045, 0.08, 0.18), vec3(0.5, 0.65, 0.85), dw), fog * mix(0.8, 0.6, dw)), 1.0);
}`);
  const skyP = prog(`
attribute vec2 a; varying vec2 vP;
void main(){ vP = a; gl_Position = vec4(a, 0.0, 1.0); }`, `
precision highp float;
varying vec2 vP;
uniform vec3 uO; uniform vec3 uR; uniform vec3 uU; uniform vec3 uF; uniform vec2 uTan; uniform vec3 uSun; uniform vec3 uN; uniform vec3 uE; uniform float uAur; uniform float uT; uniform float uDay;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(vec3(i)), h(vec3(i + 1.0)), f); }
void main(){
  vec3 d = normalize(uF + uR * vP.x * uTan.x + uU * vP.y * uTan.y);
  float R = ${RS}, Ra = R + 70.0;
  float b = dot(uO, d), dA = b * b - dot(uO, uO) + Ra * Ra;
  vec3 col = vec3(0.004, 0.008, 0.02);
  vec3 q = d * 420.0, cell = floor(q); float s = h(cell);
  if (s > 0.9965) { float r = length(fract(q) - 0.5); col += vec3(0.75, 0.82, 1.0) * smoothstep(0.32, 0.0, r) * (0.35 + 0.65 * h(cell + 7.0)) * (0.75 + 0.25 * sin(uT * 2.0 + s * 300.0)); }
  float up = dot(d, uN);
  if (uAur > 0.0 && up > 0.0) {
    float az = atan(dot(d, uE), dot(d, cross(uN, uE)));
    float x = az * 6.0 + uT * 0.05;
    float fold = n1(x * 1.7 + uT * 0.08) * 0.6 + n1(x * 4.3 - uT * 0.13) * 0.4;
    float base = 0.05 + 0.16 * fold;
    float band = smoothstep(base, base + 0.03, up) * exp(-(up - base) * 5.5);
    float rays = 0.45 + 0.55 * n1(az * 160.0 + fold * 25.0 + uT * 0.6);
    float glow = n1(x * 0.9 - uT * 0.04);
    vec3 ac = mix(vec3(0.2, 1.0, 0.5), vec3(0.7, 0.3, 0.95), smoothstep(0.05, 0.35, up - base));
    col += ac * band * rays * (0.35 + 0.65 * glow) * uAur * 0.75;
  }
  if (dA > 0.0) {
    float sq = sqrt(dA), t0 = max(0.0, -b - sq), t1 = -b + sq;
    float dP = b * b - dot(uO, uO) + R * R;
    if (dP > 0.0 && -b - sqrt(dP) > 0.0) t1 = min(t1, -b - sqrt(dP));
    float L = max(0.0, t1 - t0), g = 1.0 - exp(-L / 650.0);
    float sunF = pow(max(dot(d, uSun), 0.0), 6.0);
    col += mix(vec3(0.05, 0.12, 0.32), vec3(0.95, 0.45, 0.18), sunF * 0.8) * g * 0.9;
  }
  if (uDay > 0.0) { float u2 = clamp(dot(d, uN), -0.2, 1.0); col = mix(col, mix(vec3(0.62, 0.76, 0.92), vec3(0.16, 0.38, 0.78), smoothstep(-0.05, 0.6, u2)), uDay); }
  gl_FragColor = vec4(col, 1.0);
}`);

  const SEG = 32, NC = SEG * SEG * 6;
  const gridBuf = gl.createBuffer(), idxBuf = gl.createBuffer(), quadBuf = gl.createBuffer();
  {
    const v = [], ix = [];
    for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) v.push(i / SEG, j / SEG);
    for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const k = j * (SEG + 1) + i; ix.push(k, k + 1, k + SEG + 1, k + 1, k + SEG + 2, k + SEG + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }

  const tiles = new Map(), net = { ok: 0, err: 0 };
  let loading = 0, frameNo = 0, alive = true;
  const key = (z, x, y, l) => (l || 'n') + z + '/' + x + '/' + y;
  function request(z, x, y, l) {
    l = l || 'n'; const k = key(z, x, y, l); let e = tiles.get(k);
    if (e) { e.used = frameNo; return e; }
    e = { z, x, y, l, state: 'want', used: frameNo, tex: null }; tiles.set(k, e); return e;
  }
  function pump(wanted, layers) {
    for (const e of tiles.values()) if (e.z <= 2 && e.state === 'want' && layers.includes(e.l)) wanted.push({ e, z: e.z, px: 1e9 });
    wanted.sort((a, b) => a.z - b.z || b.px - a.px);
    for (const w of wanted) {
      if (loading >= 8) break;
      const e = w.e; if (e.state !== 'want') continue;
      e.state = 'loading'; loading++;
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => {
        loading--; net.ok++; if (!alive) return;
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
        e.tex = t; e.state = 'ok';
      };
      img.onerror = () => { loading--; net.err++; e.state = 'err'; };
      img.src = TILE[e.l][0] + e.z + '/' + e.y + '/' + e.x + TILE[e.l][1];
    }
    if (tiles.size > 420) {
      const old = [...tiles.values()].filter(e => e.z > 2 && e.used < frameNo - 30 && e.state !== 'loading').sort((a, b) => a.used - b.used);
      for (const e of old.slice(0, tiles.size - 380)) { if (e.tex) gl.deleteTexture(e.tex); tiles.delete(key(e.z, e.x, e.y, e.l)); }
    }
  }
  for (const l of ['n', 'd']) for (let z = 0; z <= 2; z++) for (let x = 0; x < 1 << z; x++) for (let y = 0; y < 1 << z; y++) request(z, x, y, l);

  const mercLat = my => Math.atan(Math.sinh(my));
  const geoCache = new Map();
  function tileGeo(z, x, y) {
    const k = key(z, x, y); let g = geoCache.get(k); if (g) return g;
    const n = 1 << z, lon0 = x / n * 2 * Math.PI - Math.PI, lon1 = (x + 1) / n * 2 * Math.PI - Math.PI;
    const my0 = Math.PI * (1 - 2 * y / n), my1 = Math.PI * (1 - 2 * (y + 1) / n), lo0 = deg(lon0), lo1 = deg(lon1);
    const pts = [];
    for (const fy of [0, 0.5, 1]) for (const fx of [0, 0.5, 1]) pts.push(vec(deg(mercLat(my0 + (my1 - my0) * fy)), lo0 + (lo1 - lo0) * fx));
    const c = pts[4]; let r = 0; for (const p of pts) r = Math.max(r, Math.acos(clamp(dot(p, c), -1, 1)));
    g = { b: [lon0, lon1, my0, my1], pts, c, r };
    if (geoCache.size > 4000) geoCache.clear();
    geoCache.set(k, g); return g;
  }

  let W = 1, H = 1, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    const r = box.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    c2.width = Math.round(W * (window.devicePixelRatio || 1)); c2.height = Math.round(H * (window.devicePixelRatio || 1));
  }
  const ro = new ResizeObserver(resize); ro.observe(box); resize();

  const look = { yaw: 0, pitch: 0, drag: null };
  on(box, 'pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    look.drag = { x: e.clientX, y: e.clientY, yaw: look.yaw, pitch: look.pitch }; box.setPointerCapture(e.pointerId); box.classList.add('drag');
  });
  on(box, 'pointermove', e => { if (!look.drag) return; look.yaw = look.drag.yaw - (e.clientX - look.drag.x) * 0.25; look.pitch = clamp(look.drag.pitch + (e.clientY - look.drag.y) * 0.2, -60, 60); });
  const endDrag = () => { look.drag = null; box.classList.remove('drag'); };
  on(box, 'pointerup', endDrag); on(box, 'pointercancel', endDrag);
  const cam = { hd: 0, alt: 50, pitch: -20, lastFly: 0, init: false, parked: false };
  function target(st, d) {
    if (st.phase === 'pre' || st.phase === 'post') {
      const orbit = (performance.now() / 1000 * 2.5) % 360;
      return { lat: 89.975, lon: orbit - 180, hd: 0, alt: 0.12, pitch: 4, parked: true };
    }
    if (st.phase === 'deliver') return { lat: st.lat, lon: st.lon, hd: cam.lastFly + 100 * st.f, alt: 18, pitch: -32 };
    const L = d.legs[st.i], peak = clamp(L.km * 0.13, 4, 1300), alt = 10 + peak * Math.sin(Math.PI * st.f);
    cam.lastFly = st.heading;
    return { lat: st.lat, lon: st.lon, hd: st.heading, alt, pitch: -(22 + 22 * clamp(alt / 1300, 0, 1)) };
  }

  const flakes = Array.from({ length: 70 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), s: 0.4 + Math.random() * 0.8 }));
  let raf = 0, lastNow = performance.now();
  function frame() {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    if (document.hidden) return;
    const vr = box.getBoundingClientRect();
    if (vr.width < 2 || vr.height < 2 || vr.bottom < 0 || vr.top > window.innerHeight || vr.right < 0 || vr.left > window.innerWidth) return;
    const A = window.__santaTrackerApi;
    ctx.setTransform(c2.width / W, 0, 0, c2.height / H, 0, 0); ctx.clearRect(0, 0, W, H);
    gl.viewport(0, 0, cv.width, cv.height);
    if (!A) { gl.clearColor(0.01, 0.02, 0.05, 1); gl.clear(gl.COLOR_BUFFER_BIT); text('Waiting for the Santa Tracker panel…', W / 2, H / 2, 15, 'center'); return; }
    frameNo++;
    const t = A.nowT(), st = A.stateAt(t), d = A.data(), tg = target(st, d);
    if (!look.drag) { look.yaw *= Math.exp(-dt / 2.5); look.pitch *= Math.exp(-dt / 2.5); }
    const k = cam.init ? 1 - Math.exp(-dt / 1.1) : 1;
    if (tg.parked) { cam.hd = 0; cam.alt = tg.alt; cam.pitch = tg.pitch; }
    else {
      if (cam.parked) cam.hd = tg.hd;
      cam.hd = (cam.hd + angDiff(tg.hd, cam.hd) * k + 360) % 360;
      cam.alt = Math.exp(Math.log(cam.alt) + (Math.log(tg.alt) - Math.log(cam.alt)) * (cam.init && !cam.parked ? 1 - Math.exp(-dt / 0.7) : 1));
      cam.pitch += (tg.pitch - cam.pitch) * k;
    }
    cam.parked = !!tg.parked; cam.init = true;

    const n = vec(tg.lat, tg.lon), P = scl(n, R + cam.alt);
    const east = norm(cross([0, 0, 1], n)), north = cross(n, east);
    const hd = rad(cam.hd + look.yaw), pt = rad(clamp(cam.pitch + look.pitch, -89, 60));
    const f = norm(add(scl(add(scl(north, Math.cos(hd)), scl(east, Math.sin(hd))), Math.cos(pt)), scl(n, Math.sin(pt))));
    const rgt = norm(cross(f, n)), up = cross(rgt, f);
    const ty = Math.tan(rad(58) / 2) * Math.max(1, 1.2 * H / W), tx = ty * W / H;
    const horizon = Math.sqrt((R + cam.alt) ** 2 - R * R);
    const near = Math.max(0.02, cam.alt * 0.02), far = horizon + 3000;
    const fx = 1 / tx, fy = 1 / ty, A2 = (far + near) / (near - far), B2 = 2 * far * near / (near - far);
    const VP = new Float32Array(16);
    for (let j = 0; j < 3; j++) { VP[j * 4] = fx * rgt[j]; VP[j * 4 + 1] = fy * up[j]; VP[j * 4 + 2] = -A2 * f[j]; VP[j * 4 + 3] = f[j]; }
    VP[14] = B2;
    const proj = w => { const r = sub(w, P), z = dot(f, r); if (z <= 0) return null; return [(1 + dot(rgt, r) * fx / z) * W / 2, (1 - dot(up, r) * fy / z) * H / 2, z]; };

    const wanted = [], draw = [], hAng = Math.acos(R / (R + cam.alt)), focal = cv.height / 2 / ty;
    const select = (z, x, y) => {
      const g = tileGeo(z, x, y);
      if (Math.acos(clamp(dot(g.c, n), -1, 1)) - g.r > hAng + 0.02) return;
      if (z >= 4) {
        let outL = 0, outR = 0, outT = 0, outB = 0, behind = 0;
        for (const p of g.pts) {
          const r = sub(scl(p, R), P), zz = dot(f, r);
          if (zz <= 0) { behind++; continue; }
          const sx = dot(rgt, r) * fx / zz, sy = dot(up, r) * fy / zz;
          if (sx < -1) outL++; else if (sx > 1) outR++;
          if (sy < -1) outB++; else if (sy > 1) outT++;
        }
        const m = g.pts.length - behind;
        if (behind === g.pts.length && z >= 5) return;
        if (behind === 0 && (outL === m || outR === m || outT === m || outB === m)) return;
      }
      const dist = Math.max(cam.alt, Math.hypot(...sub(scl(g.c, R), P)) - g.r * R);
      const px = g.r * 2 * R / dist * focal;
      if (z < MAXZ && (z < 3 || px > 420)) { for (let i = 0; i < 4; i++) select(z + 1, x * 2 + (i & 1), y * 2 + (i >> 1)); return; }
      draw.push({ z, x, y, g, px });
    };
    select(0, 0, 0);

    gl.disable(gl.DEPTH_TEST);
    const sun = A.sunAt(t), sv = vec(sun.lat, sun.lon);
    gl.useProgram(skyP.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(skyP.a); gl.vertexAttribPointer(skyP.a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(skyP.u.uO, P); gl.uniform3fv(skyP.u.uR, rgt); gl.uniform3fv(skyP.u.uU, up); gl.uniform3fv(skyP.u.uF, f);
    gl.uniform2f(skyP.u.uTan, tx, ty); gl.uniform3fv(skyP.u.uSun, sv); gl.uniform3fv(skyP.u.uN, n); gl.uniform3fv(skyP.u.uE, east);
    const em = A.earth ? A.earth() : 'night', mode = em === 'day' ? 2 : em === 'both' ? 1 : 0, sunHere = dot(n, sv);
    const dayK = mode === 2 ? 1 : mode === 1 ? clamp((sunHere + 0.05) / 0.2, 0, 1) : 0;
    gl.uniform1f(skyP.u.uAur, clamp((Math.abs(tg.lat) - 55) / 15, 0, 1) * (cam.alt < 300 ? 1 : 0.4) * (1 - dayK)); gl.uniform1f(skyP.u.uT, now / 1000); gl.uniform1f(skyP.u.uDay, dayK);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(groundP.p);
    gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.cullFace(gl.BACK);
    gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.enableVertexAttribArray(groundP.a); gl.vertexAttribPointer(groundP.a, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.uniformMatrix4fv(groundP.u.uVP, false, VP); gl.uniform3fv(groundP.u.uCam, P);
    gl.uniform1f(groundP.u.uHaze, Math.max(60, horizon * 1.1));
    gl.uniform1i(groundP.u.uTex, 0); gl.uniform1i(groundP.u.uTexD, 1); gl.uniform1f(groundP.u.uMode, mode); gl.uniform3fv(groundP.u.uSunW, sv); gl.uniform1f(groundP.u.uUseD, 0);
    const layers = mode === 0 ? ['n'] : mode === 2 ? ['d'] : ['n', 'd'];
    const best = (tl, l) => {
      const e = request(tl.z, tl.x, tl.y, l);
      if (e.state === 'want') wanted.push({ e, z: tl.z, px: tl.px });
      let a = e, dz = 0;
      while (a && a.state !== 'ok' && dz < tl.z) { dz++; a = tiles.get(key(tl.z - dz, tl.x >> dz, tl.y >> dz, l)); if (a) a.used = frameNo; }
      if (dz && tl.z - dz >= 3) { const p = request(tl.z - dz + 1, tl.x >> (dz - 1), tl.y >> (dz - 1), l); if (p.state === 'want') wanted.push({ e: p, z: p.z, px: tl.px }); }
      if (!a || a.state !== 'ok') return null;
      const s = 1 / (1 << dz), m = (1 << dz) - 1;
      return { tex: a.tex, uv: [(tl.x & m) * s, (tl.y & m) * s, s, s] };
    };
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(groundP.u.uMerc, 0); gl.uniform1f(groundP.u.uUseTex, 0); gl.uniform4f(groundP.u.uUv, 0, 0, 1, 1);
    gl.uniform4f(groundP.u.uB, -Math.PI, Math.PI, Math.PI / 2, rad(85.0511)); gl.drawElements(gl.TRIANGLES, NC, gl.UNSIGNED_SHORT, 0);
    gl.uniform4f(groundP.u.uB, -Math.PI, Math.PI, -rad(85.0511), -Math.PI / 2); gl.drawElements(gl.TRIANGLES, NC, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(groundP.u.uMerc, 1);
    for (const tl of draw) {
      gl.uniform4f(groundP.u.uB, ...tl.g.b);
      const bn = layers.includes('n') ? best(tl, 'n') : null, bd = layers.includes('d') ? best(tl, 'd') : null;
      gl.activeTexture(gl.TEXTURE0);
      if (bn) { gl.bindTexture(gl.TEXTURE_2D, bn.tex); gl.uniform1f(groundP.u.uUseTex, 1); gl.uniform4f(groundP.u.uUv, ...bn.uv); }
      else { gl.uniform1f(groundP.u.uUseTex, 2); gl.uniform4f(groundP.u.uUv, 0, 0, 1, 1); }
      gl.activeTexture(gl.TEXTURE1);
      if (bd) { gl.bindTexture(gl.TEXTURE_2D, bd.tex); gl.uniform1f(groundP.u.uUseD, 1); gl.uniform4f(groundP.u.uUvD, ...bd.uv); }
      else gl.uniform1f(groundP.u.uUseD, 0);
      gl.drawElements(gl.TRIANGLES, NC, gl.UNSIGNED_SHORT, 0);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.CULL_FACE);
    pump(wanted, layers);
    const flying = st.phase === 'fly' ? 1 : st.phase === 'deliver' ? 0.3 : 0;
    const rg = rig({ W, H, time: now / 1000, gallop: flying, parked: !!tg.parked, yaw: look.yaw, pitch: look.pitch });
    overlay(A, t, st, d, tg, proj, P, now / 1000, dt, flying, rg);
  }

  function text(s, x, y, size, align, color, weight) {
    ctx.font = `${weight || 700} ${size}px ${FONT}`;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color || '#e8eef9'; ctx.fillText(s, x, y);
  }
  const glow = (x, y, r, c0, c1) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };

  function overlay(A, t, st, d, tg, proj, P, time, dt, flying, rg) {
    const route = d.route, next = st.phase === 'deliver' ? route[st.i] : route[Math.min(st.i + 1, route.length - 1)];
    const ui = clamp(Math.min(W / 900, H / 500), 0.65, 1.25), gs = clamp(Math.min(W / 900, H / 500), 0.3, 1.25);
    if (tg.parked) workshop(proj);
    const labels = [];
    for (let i = 0; i < route.length; i++) {
      const r = route[i]; if (r.kind === 'pole') continue;
      const w = scl(vec(r.lat, r.lon), R);
      if (dot(w, P) < R * R) continue;
      const s = proj(w); if (!s || s[0] < -50 || s[0] > W + 50 || s[1] < -20 || s[1] > H + 20) continue;
      const done = r.t <= t, isNext = r === next, near = clamp(1 - s[2] / 900, 0, 1);
      const rr = (done ? 5 + 16 * Math.sqrt(r.pop || 0.05) : 3) * (0.4 + 0.8 * near) * gs;
      if (done) glow(s[0], s[1], rr * 1.3, 'rgba(255,214,110,.8)', 'rgba(255,170,40,0)');
      else { ctx.strokeStyle = r.kind === 'home' ? 'rgba(61,220,132,.9)' : 'rgba(220,235,255,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(s[0], s[1], Math.max(2, rr), 0, 7); ctx.stroke(); }
      if (isNext || s[2] < 450) labels.push({ r, x: s[0], y: s[1] - rr - 10 * ui, size: (isNext ? 14 : 11) * ui, pri: isNext ? 0 : r.kind === 'home' ? 1 : 2 + s[2], c: isNext ? '#ffcf5c' : r.kind === 'home' ? '#3ddc84' : 'rgba(232,238,249,' + (0.4 + 0.6 * near) + ')', w: isNext ? 800 : 600 });
      if (isNext && st.phase === 'fly') { const y = s[1] - rr - 26 * ui; ctx.strokeStyle = '#ffcf5c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s[0] - 9 * ui, y); ctx.lineTo(s[0], y + 7 * ui); ctx.lineTo(s[0] + 9 * ui, y); ctx.stroke(); }
    }
    const taken = [];
    labels.sort((a, b) => a.pri - b.pri);
    for (const l of labels) {
      ctx.font = `${l.w} ${l.size}px ${FONT}`;
      const hw = ctx.measureText(l.r.name).width / 2 + 4, hh = l.size * 0.7;
      if (taken.some(t => Math.abs(t.x - l.x) < t.hw + hw && Math.abs(t.y - l.y) < t.hh + hh)) continue;
      taken.push({ x: l.x, y: l.y, hw, hh });
      text(l.r.name, l.x, l.y, l.size, 'center', l.c, l.w);
    }
    snow(time, dt, flying ? clamp(Math.log10(1 + st.kmh) / 5, 0.15, 1) : 0.04);
    if (rg.nose) {
      const [x, y] = rg.nose, r = rg.noseR * (1 + 0.12 * Math.sin(time * 3));
      ctx.globalCompositeOperation = 'lighter';
      glow(x, y, r, 'rgba(255,60,50,.75)', 'rgba(255,30,30,0)');
      glow(x, y, r * 0.3, 'rgba(255,170,160,.9)', 'rgba(255,60,50,0)');
      ctx.globalCompositeOperation = 'source-over';
    }
    hud(A, t, st, next, ui);
  }

  function snow(time, dt, v) {
    const cx = W / 2, cy = H * 0.42, m = Math.hypot(W, H) * 0.6;
    ctx.strokeStyle = 'rgba(230,240,255,.55)'; ctx.lineCap = 'round';
    for (const p of flakes) {
      p.r += dt * v * p.s * 1.4 * (0.3 + p.r);
      if (p.r > 1) { p.r = 0.02 + Math.random() * 0.1; p.a = Math.random() * Math.PI * 2; }
      const r0 = p.r * m, r1 = r0 + 2 + v * 40 * p.r * p.s;
      const ca = Math.cos(p.a), sa = Math.sin(p.a) * 0.75;
      ctx.lineWidth = 0.6 + 1.6 * p.r * p.s; ctx.globalAlpha = clamp(p.r * 1.5, 0, 0.8);
      ctx.beginPath(); ctx.moveTo(cx + ca * r0, cy + sa * r0); ctx.lineTo(cx + ca * r1, cy + sa * r1); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function workshop(proj) {
    for (let i = 0; i < 70; i++) {
      const a = i * 2.39996, r = 0.25 + 0.9 * Math.sqrt(i / 70), s = proj(scl(vec(90 - r / 111, deg(a)), R + 0.008)); if (!s) continue;
      const z = clamp(1 / s[2], 0, 2), fl = 0.75 + 0.25 * Math.sin(performance.now() / 333 + a);
      glow(s[0], s[1], 10 * z + 3, `rgba(255,214,140,${0.95 * fl})`, 'rgba(255,150,60,0)');
    }
    const s = proj(scl(vec(90, 0), R + 0.03));
    if (s) text('Santa’s Workshop', s[0], s[1] - H * 0.16, clamp(W / 70, 11, 18), 'center', '#ffcf5c', 800);
  }

  function hud(A, t, st, next, ui) {
    const mi = A.units && A.units() === 'mi', p = 14 * ui, compact = W < 520;
    const bw = compact ? Math.min(W - 2 * p + 12, 300) : 440 * ui, bh = (compact ? 50 : 86) * ui;
    ctx.fillStyle = 'rgba(5,8,16,.55)'; ctx.beginPath(); ctx.roundRect(p - 6, p - 6, bw, bh, 10); ctx.fill();
    const blink = Math.floor(performance.now() / 600) % 2;
    ctx.fillStyle = blink ? '#ff4d5e' : 'rgba(255,77,94,.35)'; ctx.beginPath(); ctx.arc(p + 6 * ui, p + 9 * ui, 5 * ui, 0, 7); ctx.fill();
    const replay = A.mode() === 'replay';
    text(replay ? 'SLEIGH CAM · REPLAY ×' + A.speed() : 'SLEIGH CAM · LIVE', p + 18 * ui, p + 9 * ui, 13 * ui, 'left', '#ffffff', 800);
    let line;
    if (st.phase === 'pre') line = 'Parked at Santa’s Workshop';
    else if (st.phase === 'post') line = 'Home at the North Pole';
    else if (st.phase === 'deliver') line = 'Delivering · ' + next.name + (compact ? '' : ', ' + next.country);
    else line = (compact ? '→ ' : 'En route to ') + next.name + (compact ? '' : ', ' + next.country);
    if (st.phase === 'fly' && !compact) { const s = Math.max(0, Math.round((next.t - t) / 1000)); line += ' · ' + (s >= 60 ? Math.floor(s / 60) + 'm ' + pad(s % 60) + 's' : s + 's'); }
    text(line, p, p + (compact ? 32 : 34) * ui, 14 * ui, 'left', '#ffcf5c', 700);
    if (!compact) {
      const alt = mi ? (cam.alt < 16 ? Math.round(cam.alt * 3280.84).toLocaleString() + ' ft' : Math.round(cam.alt * 0.621371).toLocaleString() + ' mi') : (cam.alt < 10 ? cam.alt.toFixed(1) : Math.round(cam.alt).toLocaleString()) + ' km';
      const spd = mi ? Math.round(st.kmh * 0.621371).toLocaleString() + ' mph' : Math.round(st.kmh).toLocaleString() + ' km/h';
      let lt = '';
      if (next && next.tz !== undefined) { const dd = new Date(t + next.tz * 3600e3); lt = ' · local ' + pad(dd.getUTCHours()) + ':' + pad(dd.getUTCMinutes()); }
      text('ALT ' + alt + ' · ' + spd + ' · HDG ' + Math.round(cam.hd) + '°' + lt, p, p + 58 * ui, 12 * ui, 'left', '#c9d6ee', 600);
    }
    if (net.err > 4 && !net.ok) text('Night imagery unavailable: gibs.earthdata.nasa.gov is blocked by the network or Grafana’s content security policy', W / 2, H * 0.3, 13 * ui, 'center', '#ff9f43', 700);
    text('Imagery: NASA ' + ({ day: 'Blue Marble', both: 'Blue Marble and Black Marble' }[A.earth ? A.earth() : ''] || 'Black Marble') + ' (GIBS)', W - 8, H - 10, 10, 'right', 'rgba(255,235,220,.6)', 500);
  }

  raf = requestAnimationFrame(frame);
  return {
    destroy() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); ls.forEach(f => f());
      for (const e of tiles.values()) if (e.tex) gl.deleteTexture(e.tex);
      tiles.clear();
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      box.remove();
    }
  };
}
