import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { writeFileSync } from 'fs';

const [stagPath, sleighPath, outPath] = process.argv.slice(2);
if (!outPath) { console.error('usage: node bake-models.mjs stag.glb sleigh.glb models.dat'); process.exit(1); }
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const m4 = {
  ident: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; },
  trs(t, q, s) {
    const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return [(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1];
  },
  inv(m) {
    const a = m, o = new Array(16);
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  },
  pt: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]],
  dir: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]],
};
const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], scl: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const hex = h => [(h >> 16 & 255), (h >> 8 & 255), (h & 255)];
const b64 = ta => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');
const round = (a, n = 5) => a.map(v => +v.toFixed(n));

async function bakeStag(path) {
  const root = (await io.read(path)).getRoot();
  const all = root.listNodes(), parent = new Map();
  for (const n of all) for (const c of n.listChildren()) parent.set(c, n);
  const nodes = all.filter(n => !n.getMesh()), idx = new Map(nodes.map((n, i) => [n, i]));
  const skin = root.listSkins()[0], joints = skin.listJoints();
  const ibmAcc = skin.getInverseBindMatrices(), ibm = joints.map((_, i) => ibmAcc.getElement(i, []));
  const local = n => m4.trs(n.getTranslation(), n.getRotation(), n.getScale());
  const world = new Map(); const W = n => { if (world.has(n)) return world.get(n); const p = parent.get(n); const w = p ? m4.mul(W(p), local(n)) : local(n); world.set(n, w); return w; };
  const A = joints.map((j, i) => m4.mul(W(j), ibm[i]));
  const used = new Set();
  const P = [], N = [], C = [], J = [], Wt = [], I = [];
  const srgb = m => { const f = m.getBaseColorFactor(); return f.slice(0, 3).reduce((h, v) => h * 256 + Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)), 0); };
  const addPrim = (prim, nodeXf, jointOf, colour) => {
    const base = P.length / 3, pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL'), jt = prim.getAttribute('JOINTS_0'), wt = prim.getAttribute('WEIGHTS_0');
    const a = [], b = [], c = [], d = [];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, a); nrm.getElement(i, b);
      let p = a, n = b;
      if (nodeXf) { p = m4.pt(nodeXf, a); n = v3.norm(m4.dir(nodeXf, b)); }
      P.push(...p); N.push(...n); C.push(...hex(colour));
      if (jt) { jt.getElement(i, c); wt.getElement(i, d); for (let k = 0; k < 4; k++) if (d[k] > 0) used.add(c[k]); J.push(...c); Wt.push(...d); }
      else { J.push(jointOf, 0, 0, 0); Wt.push(1, 0, 0, 0); used.add(jointOf); }
    }
    const ix = prim.getIndices(); if (ix) for (let i = 0; i < ix.getCount(); i++) I.push(base + ix.getScalar(i)); else for (let i = 0; i < pos.getCount(); i++) I.push(base + i);
  };
  const head = joints.findIndex(j => j.getName() === 'Head');
  for (const n of all) {
    const mesh = n.getMesh(); if (!mesh) continue;
    if (n.getSkin()) for (const p of mesh.listPrimitives()) addPrim(p, null, 0, srgb(p.getMaterial()));
    else {
      const ji = joints.indexOf(parent.get(n));
      const xf = m4.mul(m4.inv(ibm[ji]), local(n));
      for (const p of mesh.listPrimitives()) addPrim(p, xf, ji, srgb(p.getMaterial()));
    }
  }
  const nv = P.length / 3;
  const restPos = i => { let o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = Wt[i * 4 + k]; if (w > 0) o = v3.add(o, v3.scl(m4.pt(A[J[i * 4 + k]], [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), w)); } return o; };
  const rest = Array.from({ length: nv }, (_, i) => restPos(i));
  const dom = i => { let b = 0; for (let k = 1; k < 4; k++) if (Wt[i * 4 + k] > Wt[i * 4 + b]) b = k; return J[i * 4 + b]; };
  const jpos = ji => m4.pt(W(joints[ji]), [0, 0, 0]);
  const jn = name => joints.findIndex(j => j.getName() === name);
  function ringRadius(ji, centre, axis, near) {
    const ds = [];
    for (let i = 0; i < nv; i++) if (dom(i) === ji || (near && near.includes(dom(i)))) { const r = v3.sub(rest[i], centre), along = v3.dot(r, axis); if (Math.abs(along) < near.span) ds.push(v3.len(v3.sub(r, v3.scl(axis, along)))); }
    ds.sort((a, b) => a - b); return ds[Math.floor(ds.length * 0.9)] || 0.1;
  }
  const extra = { P: [], N: [], C: [], J: [], I: [] };
  const addVert = (ji, wp, wn, col) => { const inv = m4.inv(A[ji]); const p = m4.pt(inv, wp), n = v3.norm(m4.dir(inv, wn)); extra.P.push(...p); extra.N.push(...n); extra.C.push(...hex(col)); extra.J.push(ji); used.add(ji); return nv + extra.P.length / 3 - 1; };
  function frame(axis) { const up = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const u = v3.norm(v3.cross(axis, up)), w = v3.cross(axis, u); return [u, w]; }
  function torus(ji, centre, axis, R, r, col, segs = 28, sides = 8) {
    const [u, w] = frame(axis), base = [];
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * Math.PI * 2, d = v3.add(v3.scl(u, Math.cos(a)), v3.scl(w, Math.sin(a)));
      for (let j = 0; j <= sides; j++) {
        const b = j / sides * Math.PI * 2, n = v3.add(v3.scl(d, Math.cos(b)), v3.scl(axis, Math.sin(b)));
        base.push(addVert(ji, v3.add(centre, v3.add(v3.scl(d, R), v3.scl(n, r))), n, col));
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; extra.I.push(base[a], base[b], base[a + 1], base[a + 1], base[b], base[b + 1]); }
  }
  function sphere(ji, centre, r, col, seg = 10) {
    const base = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI; for (let j = 0; j <= seg; j++) { const p = j / seg * Math.PI * 2, n = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]; base.push(addVert(ji, v3.add(centre, v3.scl(n, r)), n, col)); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; extra.I.push(base[a], base[b], base[a + 1], base[a + 1], base[b], base[b + 1]); }
  }
  const RED = 0xb3121e, GOLD = 0xe8b64c, LEATHER = 0x5a3418;
  const n1 = jn('Neck1'), n2 = jn('Neck2'), t1 = jn('Torso'), t2 = jn('Torso2'), hd = jn('Head');
  const neckAxis = v3.norm(v3.sub(jpos(n2), jpos(n1))), collarC = v3.add(jpos(n1), v3.scl(v3.sub(jpos(n2), jpos(n1)), 0.15));
  const span = v3.len(v3.sub(jpos(n2), jpos(n1)));
  const collarR = ringRadius(n1, collarC, neckAxis, Object.assign([n1, jn('Torso3')], { span: span * 0.2 })) * 0.98;
  torus(n1, collarC, neckAxis, collarR, collarR * 0.09, RED, 32, 8);
  const [cu, cw] = frame(neckAxis);
  const down = v3.norm(v3.sub([0, -1, 0], v3.scl(neckAxis, v3.dot([0, -1, 0], neckAxis))));
  const side = v3.norm(v3.cross(neckAxis, down));
  for (let i = -2; i <= 2; i++) { const a = i * 0.42, d = v3.add(v3.scl(down, Math.cos(a)), v3.scl(side, Math.sin(a))); sphere(n1, v3.add(collarC, v3.scl(d, collarR * 1.1)), collarR * 0.12, GOLD); }
  const bodyAxis = v3.norm(v3.sub(jpos(t2), jpos(t1))), girthC = v3.add(jpos(t1), v3.scl(v3.sub(jpos(t2), jpos(t1)), 0.55));
  const bspan = v3.len(v3.sub(jpos(t2), jpos(t1)));
  const girthR = ringRadius(t1, girthC, bodyAxis, Object.assign([t1, t2, jn('Back')], { span: bspan * 0.2 })) * 1.03;
  torus(t1, girthC, bodyAxis, girthR, girthR * 0.07, RED, 36, 6);
  const bdown = v3.norm(v3.sub([0, -1, 0], v3.scl(bodyAxis, v3.dot([0, -1, 0], bodyAxis)))), bside = v3.norm(v3.cross(bodyAxis, bdown));
  for (const sd of [-1, 1]) { sphere(t1, v3.add(girthC, v3.scl(bside, sd * girthR * 1.08)), girthR * 0.1, GOLD); }
  sphere(t1, v3.add(girthC, v3.scl(bdown, -girthR * 1.02)), girthR * 0.09, GOLD);
  let nose = null, best = -Infinity;
  for (let i = 0; i < nv; i++) if (dom(i) === hd && rest[i][2] > best) { best = rest[i][2]; nose = rest[i]; }
  const noseV = m4.pt(m4.inv(A[hd]), nose);
  const attach = (ji, wp) => ({ j: ji, p: round(m4.pt(m4.inv(A[ji]), wp)) });
  const traces = [-1, 1].map(sd => attach(t1, v3.add(girthC, v3.scl(bside, sd * girthR * 1.02))));
  const collarPts = [-1, 1].map(sd => attach(n1, v3.add(collarC, v3.scl(side, sd * collarR))));

  const usedList = [...used].sort((a, b) => a - b), remap = new Map(usedList.map((j, i) => [j, i]));
  const allP = P.concat(extra.P), allN = N.concat(extra.N), allC = C.concat(extra.C);
  const total = allP.length / 3, jj = new Uint8Array(total * 4), ww = new Uint8Array(total * 4);
  for (let i = 0; i < nv; i++) {
    let s = 0; for (let k = 0; k < 4; k++) s += Wt[i * 4 + k];
    let acc = 0; for (let k = 0; k < 4; k++) { jj[i * 4 + k] = Wt[i * 4 + k] > 0 ? remap.get(J[i * 4 + k]) : 0; const q = k < 3 ? Math.round(Wt[i * 4 + k] / s * 255) : 255 - acc; ww[i * 4 + k] = Math.max(0, q); acc += k < 3 ? Math.round(Wt[i * 4 + k] / s * 255) : 0; }
  }
  for (let i = 0; i < extra.J.length; i++) { jj[(nv + i) * 4] = remap.get(extra.J[i]); ww[(nv + i) * 4] = 255; }
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < total; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], allP[i * 3 + k]); mx[k] = Math.max(mx[k], allP[i * 3 + k]); }
  const q16 = new Uint16Array(total * 3); for (let i = 0; i < total * 3; i++) { const k = i % 3; q16[i] = Math.round((allP[i] - mn[k]) / (mx[k] - mn[k]) * 65535); }
  const n8 = Int8Array.from(allN.map(v => Math.round(v * 127)));
  const rb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of rest) for (let k = 0; k < 3; k++) { rb[k] = Math.min(rb[k], p[k]); rb[k + 3] = Math.max(rb[k + 3], p[k]); }
  const anims = {};
  for (const a of root.listAnimations()) {
    if (!['Gallop', 'Idle'].includes(a.getName())) continue;
    let dur = 0;
    const ch = a.listChannels().map(c => {
      const s = c.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(); dur = Math.max(dur, t[t.length - 1]);
      return { n: idx.get(c.getTargetNode()), p: c.getTargetPath()[0], t: b64(new Float32Array(t)), v: b64(new Float32Array(v)) };
    });
    anims[a.getName()] = { d: +dur.toFixed(4), c: ch };
  }
  return {
    nodes: nodes.map(n => ({ p: parent.has(n) ? idx.get(parent.get(n)) : -1, t: round(n.getTranslation()), r: round(n.getRotation(), 6), s: round(n.getScale()) })),
    joints: usedList.map(j => idx.get(joints[j])), ibm: b64(new Float32Array(usedList.flatMap(j => ibm[j]))),
    pmin: round(mn), pmax: round(mx), pos: b64(q16), nrm: b64(n8), col: b64(Uint8Array.from(allC)), jnt: b64(jj), wgt: b64(ww), idx: b64(Uint16Array.from(I.concat(extra.I))),
    rest: round(rb), anims,
    nose: { j: remap.get(hd), p: round(noseV) }, traces: traces.map(a => ({ j: remap.get(a.j), p: a.p })), collar: collarPts.map(a => ({ j: remap.get(a.j), p: a.p })),
  };
}

async function bakeSleigh(path) {
  const root = (await io.read(path)).getRoot();
  const node = root.listNodes().find(n => n.getMesh() && n.getMesh().listPrimitives()[0].getMaterial().getName() === 'sledge');
  const parent = new Map(); for (const p of root.listNodes()) for (const ch of p.listChildren()) parent.set(ch, p);
  let xf = m4.ident(); for (let q = node; q; q = parent.get(q)) xf = m4.mul(m4.trs(q.getTranslation(), q.getRotation(), q.getScale()), xf);
  const prim = node.getMesh().listPrimitives()[0], mat = prim.getMaterial();
  const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), ix = prim.getIndices();
  const n = pos.getCount(), a = [], b = [], c = [];
  const P = [], N = [], U = [];
  for (let i = 0; i < n; i++) {
    pos.getElement(i, a); nrm.getElement(i, b); uv.getElement(i, c);
    const p = m4.pt(xf, a), q = v3.norm(m4.dir(xf, b));
    P.push([p[2], p[1], -p[0]]); N.push([q[2], q[1], -q[0]]); U.push([c[0], c[1]]);
  }
  const mn = [0, 1, 2].map(k => Math.min(...P.map(p => p[k]))), mx = [0, 1, 2].map(k => Math.max(...P.map(p => p[k])));
  const len = mx[2] - mn[2], s = 3.4 / len, cx = (mn[0] + mx[0]) / 2;
  const T = P.map(p => [(p[0] - cx) * s, (p[1] - mn[1]) * s, (p[2] - mn[2]) * s - 3.4 / 2]);
  const front = -1.7, keepZ = front + 3.4 * 0.5;
  const tris = []; for (let i = 0; i < ix.getCount(); i += 3) { const t = [ix.getScalar(i), ix.getScalar(i + 1), ix.getScalar(i + 2)]; if ((T[t[0]][2] + T[t[1]][2] + T[t[2]][2]) / 3 < keepZ) tris.push(t); }
  const map = new Map(), oP = [], oN = [], oU = [], oI = [];
  for (const t of tris) for (const v of t) { if (!map.has(v)) { map.set(v, oP.length / 3); oP.push(...T[v]); oN.push(...N[v]); oU.push(...U[v]); } oI.push(map.get(v)); }
  const mr = await sharp(Buffer.from(mat.getMetallicRoughnessTexture().getImage())).resize(512, 512).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = mr.data, ch = mr.info.channels, aux = Buffer.alloc(512 * 512 * 3);
  for (let i = 0; i < 512 * 512; i++) { aux[i * 3] = px[i * ch + 2]; aux[i * 3 + 1] = px[i * ch + 1]; }
  const pmn = [0, 1, 2].map(k => Math.min(...oP.filter((_, i) => i % 3 === k))), pmx = [0, 1, 2].map(k => Math.max(...oP.filter((_, i) => i % 3 === k)));
  const q16 = Uint16Array.from(oP.map((v, i) => Math.round((v - pmn[i % 3]) / (pmx[i % 3] - pmn[i % 3]) * 65535)));
  const umn = [Math.min(...oU.filter((_, i) => i % 2 === 0)), Math.min(...oU.filter((_, i) => i % 2 === 1))], umx = [Math.max(...oU.filter((_, i) => i % 2 === 0)), Math.max(...oU.filter((_, i) => i % 2 === 1))];
  const u16 = Uint16Array.from(oU.map((v, i) => Math.round((v - umn[i % 2]) / ((umx[i % 2] - umn[i % 2]) || 1) * 65535)));
  const img = mat.getBaseColorTexture().getImage();
  const jpg = await sharp(Buffer.from(img)).resize(512, 512).jpeg({ quality: 80 }).toBuffer();
  const auxJpg = await sharp(aux, { raw: { width: 512, height: 512, channels: 3 } }).jpeg({ quality: 85 }).toBuffer();
  return { aux: auxJpg.toString('base64'), pmin: round(pmn), pmax: round(pmx), umin: round(umn, 6), umax: round(umx, 6), pos: b64(q16), nrm: b64(Int8Array.from(oN.map(v => Math.round(v * 127)))), uv: b64(u16), idx: b64(Uint16Array.from(oI)), tex: jpg.toString('base64'), height: +((mx[1] - mn[1]) * s).toFixed(4), width: +((mx[0] - mn[0]) * s).toFixed(4), front };
}

const out = { stag: await bakeStag(stagPath), sleigh: await bakeSleigh(sleighPath) };
writeFileSync(outPath, JSON.stringify(out));
console.log('wrote', outPath, (JSON.stringify(out).length / 1024).toFixed(0) + ' KB', 'stag verts', Buffer.from(out.stag.pos, 'base64').length / 6, 'sleigh verts', Buffer.from(out.sleigh.pos, 'base64').length / 6, 'sleigh tris', Buffer.from(out.sleigh.idx, 'base64').length / 6);
