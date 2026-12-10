function createRig(gl, M, fail) {
  const u8 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  const typed = (s, T) => { const b = u8(s); return new T(b.buffer, 0, b.byteLength / T.BYTES_PER_ELEMENT); };
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) fail(gl.getShaderInfoLog(o)); return o; };
  function program(vs, fs) {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) fail(gl.getProgramInfoLog(p));
    const u = {}, a = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const x = gl.getActiveUniform(p, i); u[x.name.replace('[0]', '')] = gl.getUniformLocation(p, x.name); }
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i--;) { const x = gl.getActiveAttrib(p, i); a[x.name] = gl.getAttribLocation(p, x.name); }
    return { p, u, a };
  }
  const LIGHT = `
uniform vec3 uMoon, uRud, uEye; uniform float uRudI;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 diffuse(vec3 base, vec3 n, vec3 w){
  vec3 c = base * (mix(vec3(0.36, 0.26, 0.17), vec3(0.2, 0.26, 0.42), n.y * 0.5 + 0.5) * 0.9 + vec3(0.62, 0.7, 0.95) * max(dot(n, uMoon), 0.0) * 1.1 + vec3(1.0, 0.55, 0.25) * max(-n.y, 0.0) * 0.35);
  vec3 l = uRud - w; float d = length(l); l /= d;
  return c + base * vec3(1.0, 0.12, 0.08) * uRudI * max(dot(n, l), 0.0) / (1.0 + d * d * 0.35);
}
vec3 tone(vec3 c){ c *= 1.25; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 shade(vec3 base, vec3 n, vec3 w, float spec){
  vec3 h = normalize(uMoon + normalize(uEye - w));
  return tone(diffuse(base, n, w) + vec3(0.5, 0.58, 0.8) * spec * pow(max(dot(n, h), 0.0), 40.0));
}`;
  const skinP = program(`
attribute vec3 aP, aN, aC; attribute vec4 aJ, aW;
uniform vec4 uB[99]; uniform mat4 uVP, uM; uniform vec3 uQ0, uQ1;
varying vec3 vN, vC, vW;
vec3 bone(float j, vec4 p){ int i = int(j) * 3; return vec3(dot(uB[i], p), dot(uB[i + 1], p), dot(uB[i + 2], p)); }
void main(){
  vec4 p = vec4(uQ0 + aP * uQ1, 1.0), n = vec4(aN, 0.0);
  vec3 sp = bone(aJ.x, p) * aW.x + bone(aJ.y, p) * aW.y + bone(aJ.z, p) * aW.z + bone(aJ.w, p) * aW.w;
  vec3 sn = bone(aJ.x, n) * aW.x + bone(aJ.y, n) * aW.y + bone(aJ.z, n) * aW.z + bone(aJ.w, n) * aW.w;
  vec4 w = uM * vec4(sp, 1.0); vW = w.xyz; vN = (uM * vec4(sn, 0.0)).xyz; vC = aC;
  gl_Position = uVP * w;
}`, `precision mediump float;${LIGHT}
varying vec3 vN, vC, vW;
void main(){ vec3 b = lin(vC); float gold = step(0.5, vC.r - vC.b) * step(0.6, vC.r); gl_FragColor = vec4(shade(b, normalize(vN), vW, 0.15 + gold * 1.6), 1.0); }`);
  const statP = program(`
attribute vec3 aP, aN; attribute vec2 aU;
uniform mat4 uVP; uniform vec3 uQ0, uQ1; uniform vec4 uUv;
varying vec3 vN, vW; varying vec2 vU;
void main(){ vec3 p = uQ0 + aP * uQ1; vW = p; vN = aN; vU = uUv.xy + aU * uUv.zw; gl_Position = uVP * vec4(p, 1.0); }`, `precision mediump float;${LIGHT}
uniform sampler2D uTex, uAux; varying vec3 vN, vW; varying vec2 vU;
vec3 env(vec3 r, float rough){
  vec3 c = mix(vec3(0.3, 0.2, 0.11), vec3(0.07, 0.1, 0.24), smoothstep(-0.35, 0.45, r.y));
  c += vec3(0.75, 0.82, 1.0) * pow(max(dot(r, uMoon), 0.0), mix(300.0, 12.0, rough)) * mix(3.0, 0.6, rough);
  return c;
}
void main(){
  vec3 base = lin(texture2D(uTex, vU).rgb); vec2 mr = texture2D(uAux, vU).rg;
  float rough = clamp(mr.g * 0.8, 0.12, 1.0);
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float metal = smoothstep(0.3, 0.7, mr.r);
  vec3 albedo = mix(base, vec3(1.0, 0.62, 0.18) * (0.6 + 0.6 * dot(base, vec3(0.33))), metal);
  vec3 v = normalize(uEye - vW), r = reflect(-v, n);
  vec3 F0 = mix(vec3(0.05), albedo, metal), F = F0 + (1.0 - F0) * pow(1.0 - max(dot(n, v), 0.0), 5.0) * (1.0 - rough) * mix(0.2, 1.0, metal);
  vec3 l = normalize(uRud - vW);
  vec3 spec = env(r, rough) * F * mix(0.8, 2.2, metal) + F * vec3(1.0, 0.15, 0.1) * uRudI * pow(max(dot(r, l), 0.0), 30.0) * 0.6;
  gl_FragColor = vec4(tone(diffuse(albedo, n, vW) * (1.0 - metal) + spec), 1.0);
}`);
  const flatP = program(`
attribute vec3 aP, aC; uniform mat4 uVP; varying vec3 vC;
void main(){ vC = aC; gl_Position = uVP * vec4(aP, 1.0); }`, `precision mediump float; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }`);

  const buf = (data, el) => { const b = gl.createBuffer(), t = el ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER; gl.bindBuffer(t, b); gl.bufferData(t, data, gl.STATIC_DRAW); return b; };
  const S = M.stag, SL = M.sleigh;
  const stag = { pos: buf(typed(S.pos, Uint16Array)), nrm: buf(typed(S.nrm, Int8Array)), col: buf(u8(S.col)), jnt: buf(u8(S.jnt)), wgt: buf(u8(S.wgt)), idx: buf(typed(S.idx, Uint16Array), true), n: typed(S.idx, Uint16Array).length };
  const sleigh = { pos: buf(typed(SL.pos, Uint16Array)), nrm: buf(typed(SL.nrm, Int8Array)), uv: buf(typed(SL.uv, Uint16Array)), idx: buf(typed(SL.idx, Uint16Array), true), n: typed(SL.idx, Uint16Array).length };
  const texture = (b64, fill) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(fill));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const img = new Image();
    img.onload = () => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
    img.src = 'data:image/jpeg;base64,' + b64;
    return t;
  };
  const tex = [texture(SL.tex, [120, 20, 24, 255]), texture(SL.aux, [0, 90, 0, 255])];
  const dyn = gl.createBuffer();

  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const trs = (t, q, s) => {
    const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return new Float32Array([(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]);
  };
  const pt = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
  const ibm = typed(S.ibm, Float32Array), NJ = S.joints.length;
  const anims = {};
  for (const k in S.anims) anims[k] = { d: S.anims[k].d, c: S.anims[k].c.map(c => ({ n: c.n, p: c.p, t: typed(c.t, Float32Array), v: typed(c.v, Float32Array) })) };
  function sample(c, time, out) {
    const t = c.t, k = c.p === 'r' ? 4 : 3; let i = 0;
    while (i < t.length - 2 && t[i + 1] < time) i++;
    const f = Math.max(0, Math.min(1, (time - t[i]) / ((t[i + 1] - t[i]) || 1))), a = i * k, b = (i + 1) * k;
    if (k === 4) {
      const s = c.v[a] * c.v[b] + c.v[a + 1] * c.v[b + 1] + c.v[a + 2] * c.v[b + 2] + c.v[a + 3] * c.v[b + 3] < 0 ? -1 : 1;
      let l = 0; for (let j = 0; j < 4; j++) { out[j] = c.v[a + j] * (1 - f) + c.v[b + j] * f * s; l += out[j] * out[j]; }
      l = Math.sqrt(l); for (let j = 0; j < 4; j++) out[j] /= l;
    } else for (let j = 0; j < 3; j++) out[j] = c.v[a + j] * (1 - f) + c.v[b + j] * f;
  }
  function pose(name, time) {
    const an = anims[name], tt = ((time % an.d) + an.d) % an.d;
    const L = S.nodes.map(n => ({ t: n.t.slice(), r: n.r.slice(), s: n.s.slice() }));
    for (const c of an.c) sample(c, tt, L[c.n][c.p === 't' ? 't' : c.p === 'r' ? 'r' : 's']);
    const G = [];
    for (let i = 0; i < S.nodes.length; i++) { const m = trs(L[i].t, L[i].r, L[i].s), p = S.nodes[i].p; G[i] = p < 0 ? m : mul(G[p], m); }
    const J = [], B = new Float32Array(NJ * 12);
    for (let j = 0; j < NJ; j++) {
      const m = mul(G[S.joints[j]], ibm.subarray(j * 16, j * 16 + 16)); J.push(m);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) B[j * 12 + r * 4 + c] = m[c * 4 + r];
    }
    return { J, B };
  }

  const front = SL.front, k = 1.45 / (S.rest[4] - S.rest[1]);
  const team = [];
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) team.push({ x: sd * 0.7, z: front - 2.2 - i * 2.4, ph: i * 0.13 + (sd > 0 ? 0.21 : 0), row: i, sd });
  team.push({ x: 0, z: front - 2.2 - 4 * 2.4, ph: 0.37, row: 4, sd: 0, rudolph: true });
  const sphere = (() => { const v = []; const s = 10; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const q = (a, b) => { const t = a / s * Math.PI, p = b / s * Math.PI * 2; return [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]; }; v.push(q(i, j), q(i + 1, j), q(i, j + 1), q(i, j + 1), q(i + 1, j), q(i + 1, j + 1)); } return v; })();

  function bindAttr(P, name, b, size, type, normalized) { const l = P.a[name]; if (l === undefined || l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, normalized, 0, 0); }
  function disable(P) { for (const n in P.a) gl.disableVertexAttribArray(P.a[n]); }
  function lights(P, eye, rud, ri) { gl.uniform3fv(P.u.uMoon, [-0.32, 0.82, -0.47]); gl.uniform3fv(P.u.uRud, rud); gl.uniform1f(P.u.uRudI, ri); gl.uniform3fv(P.u.uEye, eye); }

  return function draw(o) {
    const { W, H, time, gallop, parked, yaw, pitch } = o;
    const eye = [0, SL.height * 0.8, front + 3.4 * 0.3], lift = parked ? 0 : 0.25;
    const tgt = [0, parked ? 0.6 : -0.6, front - 14];
    let f = [tgt[0] - eye[0], tgt[1] - eye[1], tgt[2] - eye[2]];
    const fl = Math.hypot(...f); f = f.map(v => v / fl);
    const p0 = Math.asin(f[1]) + pitch * Math.PI / 180, y0 = yaw * Math.PI / 180;
    f = [Math.cos(p0) * Math.sin(y0), Math.sin(p0), -Math.cos(p0) * Math.cos(y0)];
    const r = (() => { const x = [-f[2], 0, f[0]], l = Math.hypot(...x); return x.map(v => v / l); })();
    const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const ty = Math.tan(29 * Math.PI / 180) * Math.max(1, 1.2 * H / W), tx = ty * W / H, n = 0.05, fa = 80, A = (fa + n) / (n - fa), Bv = 2 * fa * n / (n - fa);
    const V = new Float32Array(16);
    for (let j = 0; j < 3; j++) { V[j * 4] = r[j] / tx; V[j * 4 + 1] = up[j] / ty; V[j * 4 + 2] = -A * f[j]; V[j * 4 + 3] = f[j]; }
    const d = e => -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
    V[12] = d(eye) / tx; V[13] = -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]) / ty;
    const fz = -(f[0] * eye[0] + f[1] * eye[1] + f[2] * eye[2]); V[14] = -A * fz + Bv; V[15] = fz;
    const proj = w => { const c = [0, 1, 2, 3].map(i => V[i] * w[0] + V[4 + i] * w[1] + V[8 + i] * w[2] + V[12 + i]); return c[3] > 0 ? [(1 + c[0] / c[3]) * W / 2, (1 - c[1] / c[3]) * H / 2, c[3]] : null; };

    const anim = parked ? 'Idle' : 'Gallop', rate = parked ? 1 : gallop >= 1 ? 1 : 0.55;
    const poses = team.map(m => {
      const tt = time * rate + m.ph * anims[anim].d * 4.3;
      const ps = pose(anim, tt), bob = parked ? 0 : Math.sin((tt / anims.Gallop.d) * Math.PI * 2) * 0.04;
      const sway = parked ? 0 : Math.sin(time * 0.6 + m.row) * 0.06;
      const c = Math.cos(Math.PI), s = Math.sin(Math.PI);
      const Mm = new Float32Array([c * k, 0, -s * k, 0, 0, k, 0, 0, s * k, 0, c * k, 0, m.x + sway, lift + bob - S.rest[1] * k, m.z, 1]);
      const at = (a, sd) => pt(Mm, pt(ps.J[a.j], a.p));
      return { m, Mm, ps, at };
    });
    const lead = poses[poses.length - 1], nose = lead.at(S.nose);
    const ri = parked ? 2.2 : 2.6 + 0.4 * Math.sin(time * 3);

    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(skinP.p);
    lights(skinP, eye, nose, ri);
    gl.uniformMatrix4fv(skinP.u.uVP, false, V); gl.uniform3fv(skinP.u.uQ0, S.pmin); gl.uniform3fv(skinP.u.uQ1, S.pmax.map((v, i) => v - S.pmin[i]));
    bindAttr(skinP, 'aP', stag.pos, 3, gl.UNSIGNED_SHORT, true); bindAttr(skinP, 'aN', stag.nrm, 3, gl.BYTE, true); bindAttr(skinP, 'aC', stag.col, 3, gl.UNSIGNED_BYTE, true);
    bindAttr(skinP, 'aJ', stag.jnt, 4, gl.UNSIGNED_BYTE, false); bindAttr(skinP, 'aW', stag.wgt, 4, gl.UNSIGNED_BYTE, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, stag.idx);
    for (const p of poses) { gl.uniformMatrix4fv(skinP.u.uM, false, p.Mm); gl.uniform4fv(skinP.u.uB, p.ps.B); gl.drawElements(gl.TRIANGLES, stag.n, gl.UNSIGNED_SHORT, 0); }
    disable(skinP);

    gl.useProgram(statP.p);
    lights(statP, eye, nose, ri);
    gl.uniformMatrix4fv(statP.u.uVP, false, V); gl.uniform3fv(statP.u.uQ0, SL.pmin); gl.uniform3fv(statP.u.uQ1, SL.pmax.map((v, i) => v - SL.pmin[i]));
    gl.uniform4f(statP.u.uUv, SL.umin[0], SL.umin[1], SL.umax[0] - SL.umin[0], SL.umax[1] - SL.umin[1]);
    ['uTex', 'uAux'].forEach((u, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform1i(statP.u[u], i); });
    gl.activeTexture(gl.TEXTURE0);
    bindAttr(statP, 'aP', sleigh.pos, 3, gl.UNSIGNED_SHORT, true); bindAttr(statP, 'aN', sleigh.nrm, 3, gl.BYTE, true); bindAttr(statP, 'aU', sleigh.uv, 2, gl.UNSIGNED_SHORT, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sleigh.idx); gl.drawElements(gl.TRIANGLES, sleigh.n, gl.UNSIGNED_SHORT, 0);
    disable(statP);

    const tri = [];
    const strap = (pts, w, col) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]];
        let s = [t[1] * v[2] - t[2] * v[1], t[2] * v[0] - t[0] * v[2], t[0] * v[1] - t[1] * v[0]]; const l = Math.hypot(...s) || 1; s = s.map(x => x / l * w);
        const q = [[a[0] - s[0], a[1] - s[1], a[2] - s[2]], [a[0] + s[0], a[1] + s[1], a[2] + s[2]], [b[0] - s[0], b[1] - s[1], b[2] - s[2]], [b[0] + s[0], b[1] + s[1], b[2] + s[2]]];
        for (const j of [0, 1, 2, 2, 1, 3]) tri.push(...q[j], ...col);
      }
    };
    const curve = (a, b, sag, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
    const TRACE = [0.42, 0.06, 0.05], REIN = [0.3, 0.18, 0.09];
    const byRow = (row, sd) => poses.find(p => p.m.row === row && p.m.sd === sd);
    const sag = parked ? 0.18 : 0.05;
    for (const p of poses) for (const s of [0, 1]) {
      const ws = s === 0 ? 1 : -1, c = p.at(S.collar[s]), g = p.at(S.traces[s]);
      strap(curve(c, g, 0.01, 4), 0.018, TRACE);
      const back = p.m.rudolph ? byRow(3, ws).at(S.collar[s]) : p.m.row === 0 ? [p.m.x + ws * 0.18, 0.55, front + 0.05] : byRow(p.m.row - 1, p.m.sd).at(S.collar[s]);
      strap(curve(g, back, sag), 0.018, TRACE);
    }
    for (const sd of [-1, 1]) strap(curve([sd * 0.2, SL.height * 0.62, front + 0.75], byRow(0, sd).at(S.collar[sd < 0 ? 1 : 0]), parked ? 0.4 : 0.12, 14), 0.011, REIN);
    for (const v of sphere) tri.push(nose[0] + v[0] * 0.05, nose[1] + v[1] * 0.05, nose[2] + v[2] * 0.05, 1, 0.25 + 0.15 * v[1], 0.2);
    gl.useProgram(flatP.p); gl.uniformMatrix4fv(flatP.u.uVP, false, V);
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tri), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(flatP.a.aP); gl.vertexAttribPointer(flatP.a.aP, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(flatP.a.aC); gl.vertexAttribPointer(flatP.a.aC, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, tri.length / 6);
    disable(flatP);
    gl.disable(gl.DEPTH_TEST);
    return { nose: proj(nose), noseR: H * 0.06 };
  };
}
