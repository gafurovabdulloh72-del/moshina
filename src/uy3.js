// Uy mayda detallari: ichki eshiklar ochilib-yopiladi, ikki qavatli uyda zina va balkon, hovli darvozasi va garaj darvozasi o'zi ochiladi, ayvon va zinapoyada yurish
import * as THREE from 'three';
import * as T from './terrain.js';
import * as COL from './colliders.js';
import { clamp } from './util.js';

const sm = (k) => k * k * (3 - 2 * k);

export function initUy3(game) {
  const st = game.state, pl = game.player, IN = game.interior, L = game.live, car = game.car, home = game.site.places.uy.home, LB = IN.lib;
  const U3 = { doors: [], bal: null, patches: [], key: '' }; game.uy3 = U3;
  const toast = (m, k) => game.toast(m, k), sfx = (n, k) => game.audio.sfx(n, k);
  const lvKey = () => (home.trad() ? 1 : 0) + ':' + home.lvl;
  const curLevel = () => (home.trad() ? home.alt[home.lvl] : home.levels[home.lvl]);

  // ================= ICHKI ESHIKLAR: tabaqa yaqinlashganda ochiladi, uzoqlashganda yopiladi =================
  // xonalar orasidagi har eshik o'rniga (chiqish eshigidan tashqari) alohida tabaqa: oshig'i eshik o'rnining bir chetida, pishirilgan yorug'lik bilan
  const WOOD = 0x8a5a36, WOODD = 0x6a4228;
  IN.onBuilt = (I, lamps, gain) => {
    const o = I.o; U3.doors = [];
    const lw = lamps.map((q) => [o[0] + q[0], q[1], o[2] + q[2], q[3]]).concat(I.lampsW.map((w) => [w[0], w[1] - o[1], w[2], 0.25]));
    (I.doors || []).forEach((d, i) => {
      if (d.exit) return; const len = d.b - d.a - 0.06, z = d.ax === 'z', hx = z ? d.a + 0.03 : d.c, hz = z ? d.c : d.a + 0.03, dir = z ? [1, 0] : [0, 1];
      const g = LB.newGB(960 + i, o), wood = I.sty ? 0x1f8a86 : WOOD, dark = I.sty ? 0x14706e : WOODD;
      const B = (u, y, w, h, t, col) => { g.color(col); if (z) g.box(hx + u, y, hz, w, h, t); else g.box(hx, y, hz + u, t, h, w); };
      B(len / 2, 1.04, len, 2.06, 0.045, wood); for (const y of [0.55, 1.45]) B(len / 2, y, len - 0.24, 0.62, 0.06, dark); B(len - 0.1, 1.0, 0.04, 0.04, 0.11, 0xd8b860);
      const geo = g.build(); LB.bake(geo, lw, o[1], gain); geo.translate(-(o[0] + hx), -o[1], -(o[2] + hz));
      const m = new THREE.Mesh(geo, LB.matIn); m.frustumCulled = false; const piv = new THREE.Group(); piv.position.set(o[0] + hx, o[1], o[2] + hz); piv.add(m); I.grp.add(piv);
      // qaysi tomonga ochilsin: ochiq tabaqa o'rtasi mebel/devordan uzoqroq tomon
      const free = (sg) => { const a = sg * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), vx = dir[0] * c + dir[1] * s, vz = -dir[0] * s + dir[1] * c, mx = o[0] + hx + vx * len * 0.55, mz = o[2] + hz + vz * len * 0.55; let best = 9;
        for (const q of COL.query(mx, mz, 1.2)) { if (q.dead || q.y0 > o[1] + 1 || q.y1 < o[1] + 0.3) continue; let px = q.x, pz = q.z; if (q.t === 1) { const sx = q.x2 - q.x, sz = q.z2 - q.z, t = clamp(((mx - q.x) * sx + (mz - q.z) * sz) / (sx * sx + sz * sz || 1), 0, 1); px = q.x + sx * t; pz = q.z + sz * t; } best = Math.min(best, Math.hypot(mx - px, mz - pz) - q.r); } return best; };
      const sg = free(1) >= free(-1) ? 1 : -1;
      U3.doors.push({ piv, sg, k: 0, tgt: 0, cx: o[0] + (z ? (d.a + d.b) / 2 : d.c), cz: o[2] + (z ? d.c : (d.a + d.b) / 2) });
    });
  };
  const doorsTick = (dt) => {
    if (IN.inside !== 'home') return;
    for (const d of U3.doors) { const near = Math.hypot(pl.p[0] - d.cx, pl.p[2] - d.cz) < 1.75 && !pl.sit, tgt = near ? 1 : 0;
      if (tgt !== d.tgt) { d.tgt = tgt; if (tgt) sfx('creak', 0.8); }
      const k0 = d.k; d.k = clamp(d.k + (tgt ? 2.6 : -1.6) * dt, 0, 1); if (k0 > 0 && d.k === 0) sfx('door');
      d.piv.rotation.y = d.sg * (Math.PI / 2) * 0.95 * sm(d.k); }
  };

  // ================= ZINA (ikki qavatli uy va villa): yotoqxona burchagida aylanma zina — balkonga chiqiladi =================
  const hf0 = IN.homeFurnish;
  IN.homeFurnish = (I, g, gw, gl, lamps, lvl, Lv, rooms) => { if (hf0) hf0(I, g, gw, gl, lamps, lvl, Lv, rooms); if (lvl < 3) return;
    const o = I.o, { A, B, D, h } = Lv, Z1 = B + D, R = 0.58, cx = -A + 0.8, cz = Z1 - 0.66, n = Math.ceil(h / 0.19), wood = I.sty ? 0x7a4a2a : 0x6e4a30;
    LB.putF(I, g, gl, cx, cz, 0, (q) => {
      q.color(0x3a3c42).cyl(8, 0.055, 0.055, 0, h); // markaziy ustun
      for (let i = 0; i < n; i++) { const a = Math.PI / 2 + i * 0.5, y = (i + 1) * h / (n + 1); q.push().rotY(a); q.color(wood).box(0, y, R / 2 + 0.02, 0.34, 0.05, R); q.color(0x3a3c42).box(0, y + 0.45, R - 0.03, 0.025, 0.9, 0.025); q.color(wood).box(0.1, y + 0.9, R - 0.03, 0.3, 0.04, 0.05); q.pop(); }
      q.color(0x2a241e).box(0, h - 0.004, 0, R * 2 + 0.3, 0.01, R * 2 + 0.3); q.color(wood); for (const s of [-1, 1]) { q.box(s * (R + 0.15), h - 0.04, 0, 0.06, 0.07, R * 2 + 0.36); q.box(0, h - 0.04, s * (R + 0.15), R * 2 + 0.36, 0.07, 0.06); } // shiftdagi tuynuk (yuqori qavat)
    }, [R + 0.04, R + 0.04, h], o);
    LB.spot(I, 'stairs', cx + R + 0.55, cz, -Math.PI / 2, { r: 1.2 });
  };
  IN.rebuildHome(true);

  // ================= BALKON =================
  const balInfo = () => { if (home.lvl < 3) return null; const b = home.balc && home.balc[home.lvl]; if (!b) return null; const zf = b.hz + b.d / 2, bw = b.w - 0.4;
    return Object.assign({ zf, bw, ze: zf + b.bd, y: home.y + b.base + b.fh + 0.17 }, b); };
  const balOn = () => {
    const b = balInfo(); if (!b) return false; const Lv = curLevel(); if (!Lv) return false; const W = home.W, cols = [];
    const c = W(0, b.zf + b.bd / 2), patch = T.addPatch(c[0], c[1], home.yaw, b.bd, b.bw, b.y, b.y, T.SURF.WOOD);
    const seg = (x1, z1, x2, z2, r = 0.08) => { const p = W(x1, z1), q = W(x2, z2); cols.push(COL.addSeg(p[0], p[1], q[0], q[1], r, b.y - 0.4, b.y + 2.4)); };
    const xr = b.bw / 2 - 0.08; seg(-xr, b.ze - 0.1, xr, b.ze - 0.1); seg(-xr, b.zf, -xr, b.ze - 0.1); seg(xr, b.zf, xr, b.ze - 0.1); seg(-b.w / 2, b.zf, b.w / 2, b.zf, 0.06); // panjara (baland to'siq — yiqilib tushmasin), uy devori
    if (b.roof) { const xs = b.bw / 2 - 0.25; for (const x of [-xs, -xs / 3, xs / 3, xs]) { const p = W(x, b.ze - 0.28); cols.push(COL.addCircle(p[0], p[1], 0.12, b.y - 0.4, b.y + 2.4)); } } // soyabon ustunlari
    const front = Lv.cols[2]; if (front) front.dead = true; // uy qutisining old devori balkonni egallab olardi — balkonda vaqtincha o'chadi
    U3.bal = { b, patch, cols, front, key: lvKey(), ret: IN.ret ? IN.ret.slice() : [home.door[0], home.door[1], home.yaw] };
    return true;
  };
  const balOff = () => { const B = U3.bal; if (!B) return; U3.bal = null; const k = T.patches.indexOf(B.patch); if (k >= 0) T.patches.splice(k, 1); for (const c of B.cols) c.dead = true; if (B.front && B.key === lvKey()) B.front.dead = false; };
  U3.toBalcony = () => {
    if (IN.inside !== 'home' || !balInfo()) return false; const ret = IN.ret; IN.exit(); IN.ret = ret;
    if (!balOn()) return false; const b = U3.bal.b, p = home.W(0, b.zf + 0.95); pl.place(p[0], p[1], home.yaw); game.cam.snap(); sfx('creak');
    toast('🌇 Balkondasiz — manzaradan bahramand bo\'ling. Uyga qaytish — eshik oldida [E]', 'good'); return true;
  };
  U3.fromBalcony = () => { const B = U3.bal; if (!B) return false; const ret = B.ret; balOff(); IN.enter('home', ret); const sp = IN.cur() && IN.cur().spots.find((s) => s.k === 'stairs'); if (sp) { pl.place(sp.x, sp.z, sp.yaw + Math.PI); game.cam.snap(); IN.camP = null; } return true; };
  const balTick = () => { const B = U3.bal; if (!B) return; const b = B.b, c = home.W(0, b.zf + b.bd / 2);
    if (B.key !== lvKey() || !pl.onFoot || IN.inside || Math.abs(pl.p[1] - b.y) > 1.2 || Math.hypot(pl.p[0] - c[0], pl.p[2] - c[1]) > b.bw) balOff(); };
  // saqlov: balkonda bo'lsa — kirilgan joy yoziladi (qayta yuklanganda balkon poli bo'lmaydi)
  const save0 = game.save;
  game.save = () => { const B = U3.bal; if (!B) return save0(); const p = pl.p, bk = p.slice(), y = pl.yaw; p[0] = B.ret[0]; p[2] = B.ret[1]; pl.yaw = B.ret[2]; try { save0(); } finally { p[0] = bk[0]; p[1] = bk[1]; p[2] = bk[2]; pl.yaw = y; } };

  // [E] takliflari: zina (uy ichida), balkon eshigi
  const ex0 = L.extra;
  L.extra = (offer, px, pz, p) => { ex0(offer, px, pz, p); if (game.hayot && game.hayot.dlg) return;
    const I = IN.cur();
    if (I && IN.inside === 'home') { for (const sp of I.spots) { if (sp.k !== 'stairs') continue; const d = Math.hypot(sp.x - px, sp.z - pz); if (d < sp.r && !pl.sit) offer(d, '<kbd>E</kbd> Zinadan chiqish — balkonga 🌇', U3.toBalcony); } }
    if (U3.bal && !I) { const b = U3.bal.b, q = home.W(0, b.zf + 0.55), d = Math.hypot(q[0] - px, q[1] - pz); if (d < 1.4) offer(d, '<kbd>E</kbd> Uyga qaytish (zinadan pastga) 🏠', U3.fromBalcony); }
  };

  // ================= HOVLI DARVOZASI: yaqinlashganda o'zi ochiladi, uzoqlashganda yopiladi =================
  const gateTick = (dt) => {
    const key = lvKey(), G = home.gates; if (!G) return;
    for (const k in G) { const g = G[k]; if (k !== key) { if (g.shut) g.shut.dead = true; continue; }
      const foot = pl.onFoot, px = foot ? pl.p[0] : car.p[0], pz = foot ? pl.p[2] : car.p[2], d = Math.hypot(px - g.x, pz - g.z), R = 9 + (foot ? 0 : Math.min(30, Math.abs(car.speed) * 1.6));
      const carIn = Math.hypot(car.p[0] - g.x, car.p[2] - g.z) < 4.2; // transport darvoza ostida — yopilmaydi
      let tgt = g.tgt == null ? 1 : g.tgt; if (d < R || carIn) tgt = 1; else if (d > R + 6) tgt = 0;
      if (tgt !== g.tgt) { if (g.tgt != null && d < 40) sfx('creak', 1); g.tgt = tgt; }
      const k0 = g.k; g.k = clamp(g.k + (tgt ? 1 : -0.8) * dt, 0, 1); if (k0 > 0 && g.k === 0 && d < 40) sfx('door');
      const a = sm(g.k); for (const lf of g.leaves) { lf.hinge.rotation.y = (1 - a) * lf.sx * Math.PI / 2; if (lf.open) lf.open.dead = g.k < 0.97; }
      if (g.shut) g.shut.dead = g.k > 0.03; }
  };

  // ================= GARAJ DARVOZASI: ko'tarma, yaqinlashganda o'raladi =================
  const garTick = (dt) => {
    const U = game.uy2, D = U && U.gDoorObj && U.gDoorObj(); if (!D) return; if (!D.on) { D.seg.dead = true; return; }
    const s = U.gSite, c = Math.cos(s.a), sn = Math.sin(s.a), dw = home.W(s.lx + 3.45 * sn, s.lz + 3.45 * c); // darvoza o'rni (garaj ichki koordinatasi z = 3.45)
    const foot = pl.onFoot, px = foot ? pl.p[0] : car.p[0], pz = foot ? pl.p[2] : car.p[2], d = Math.hypot(px - dw[0], pz - dw[1]), R = 8 + (foot ? 0 : Math.min(25, Math.abs(car.speed) * 1.5));
    const carIn = Math.hypot(car.p[0] - dw[0], car.p[2] - dw[1]) < 3.4;
    let tgt = D.tgt == null ? 1 : D.tgt; if (d < R || carIn) tgt = 1; else if (d > R + 5) tgt = 0;
    if (tgt !== D.tgt) { if (D.tgt != null && d < 35) sfx('roll'); D.tgt = tgt; }
    D.k = clamp(D.k + (tgt ? 0.85 : -0.7) * dt, 0, 1); D.mesh.scale.y = Math.max(0.03, 1 - sm(D.k)); D.seg.dead = D.k > 0.03;
  };

  // ================= AYVON VA ZINAPOYA: ustida yurish mumkin (oyoq taxtaga botmaydi) =================
  const stepPatches = () => {
    for (const p of U3.patches) { const k = T.patches.indexOf(p); if (k >= 0) T.patches.splice(k, 1); } U3.patches = [];
    const s = home.stepsAt && home.stepsAt[home.lvl]; if (!s || home.lvl < 1) return; const W = home.W, add = (x, z0, z1, wd, y0, y1) => { const c = W(x, (z0 + z1) / 2); U3.patches.push(T.addPatch(c[0], c[1], home.yaw, z1 - z0, wd, home.y + y0, home.y + y1, T.SURF.WOOD)); };
    if (s.deck) { const top = s.base + 0.08; add(0, -0.6, 1.4, 4.4, top, top); // kulba ayvonchasi
      const g1 = s.g1; if (g1 < -0.3) { const n = Math.round(-g1 / 0.2), dy = -g1 / (n + 1); add(0, 1.4, 1.4 + n * 0.3 + 0.15, 1.4, top, s.base - n * dy); } else add(0, 1.4, 1.75, 1.4, top, s.base + g1); return; }
    const st2 = -s.gF / s.n, zA = s.hz + s.zf, zB = s.hz + s.zf + 0.43 + (s.n - 1) * 0.34; add(0, zA, zB, 2.2, s.base, s.base + s.gF + st2 * 0.5); // uy zinapoyasi: poldan yergacha qiya
  };

  // ================= KADR =================
  game.hooks.push((dt) => {
    const key = lvKey(); if (key !== U3.key) { U3.key = key; stepPatches(); }
    doorsTick(dt); balTick(); gateTick(dt); garTick(dt);
  });
  U3.lvKey = lvKey;
  return U3;
}
