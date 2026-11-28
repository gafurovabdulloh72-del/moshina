// Yovvoyi tabiat: kiyik podalari (hurkadi, tunda ko'zi yaltiraydi, yo'ldan sakrab o'tadi), quyonlar (inga qochadi), qishloq itlari (ergashadi, mashinaga vovullaydi), tungi tulki va suv bo'yidagi ninachilar
import * as THREE from 'three';
import * as T from './terrain.js';
import { GB, MAT } from './geo.js';
import * as COL from './colliders.js';
import { hash2, angDiff } from './util.js';

export function initTabiat(game) {
  const scene = game.scene, rnd = Math.random;
  const TB = (game.tabiat = {});
  const dummy = new THREE.Object3D(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
  const mkIM = (geoFn, cap, mat, seed = 9) => { const g = new GB(seed); g.jit = 0.03; geoFn(g); const im = new THREE.InstancedMesh(g.build(), mat || MAT.flat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; };
  const setI = (im, i, x, y, z, ry = 0, s = 1, sy = s, rx = 0, rz = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(s, sy, s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); };
  const pos = () => (game.player.onFoot ? game.player.p : game.car.p);
  const gy = T.gridHeight;
  // bo'sh joy: nishab kichik, yo'ldan nari, suvdan baland, kerakli biom, kollayder (daraxt/bino) ustida emas
  const okSpot = (x, z, bioOk, minRoad) => { const si = T.siteInfo(x, z); if (si.slope > 0.17 || si.roadD < minRoad || si.y < si.water + 1.5 || !bioOk(si.biome)) return false; for (const o of COL.query(x, z, 2.2)) if (o.t === 0 && Math.hypot(x - o.x, z - o.z) < o.r + 1.6) return false; return true; };
  const FOREST = (b) => b === 1 || b === 2 || b === 7, MEADOW = (b) => b === 0 || b === 8, ANYLAND = (b) => b <= 2 || b === 7 || b === 8;

  // ================= KIYIKLAR: 5 poda, har birida 4–6 bosh =================
  // tanasi: quti-blob uslubida zich low-poly — tana, ko'krak, bo'yin, bosh, tumshuq, quloqlar, shox (erkaklarda), oq dum
  const deerIM = mkIM((g) => { const C = 0xa8713f, Cl = 0xd8b98a, Cd = 0x6e4426;
    g.color(C).blob(0.3, 1, { cy: 0.86, sz: 1.9, sx: 0.78, sy: 0.85, shade: 0.12 }); g.color(Cl).blob(0.24, 1, { cy: 0.8, cz: 0.3, sz: 1.2, sx: 0.7, shade: 0.06 }); /* tana, ko'krak */
    g.color(C).push().translate(0, 1.08, 0.5).rotX(-0.6).blob(0.11, 1, { sy: 2.4, sx: 0.8 }).pop(); /* bo'yin */
    g.blob(0.13, 1, { cy: 1.42, cz: 0.66, sz: 1.3, sy: 0.9 }); g.color(Cd).box(0, 1.39, 0.85, 0.09, 0.08, 0.1); g.color(0x16130f).box(0, 1.42, 0.91, 0.05, 0.035, 0.02); /* bosh, tumshuq, burun */
    g.color(C); for (const sx of [-1, 1]) g.push().translate(sx * 0.09, 1.54, 0.58).rotZ(sx * 0.6).box(0, 0.05, 0, 0.05, 0.12, 0.03).pop(); /* quloqlar */
    g.color(0x8a6a48); for (const sx of [-1, 1]) { g.push().translate(sx * 0.07, 1.56, 0.6).rotZ(sx * 0.5); g.cyl(4, 0.025, 0.018, 0, 0.34); g.push().translate(sx * 0.03, 0.2, 0.02).rotZ(sx * 0.8).cyl(4, 0.016, 0.01, 0, 0.2).pop(); g.push().translate(sx * 0.05, 0.3, -0.02).rotZ(sx * 1.2).cyl(4, 0.014, 0.009, 0, 0.16).pop(); g.pop(); } /* shoxlar */
    g.color(0xf2e8d8).blob(0.09, 0, { cy: 0.92, cz: -0.56, sy: 1.3 }); /* oq dum */ }, 30);
  const DLEG = [[0.14, 0.38], [-0.14, 0.38], [0.14, -0.4], [-0.14, -0.4]], DPH = [0, Math.PI, Math.PI, 0];
  const deerLegIM = mkIM((g) => { g.color(0x8a5a34).cyl(5, 0.045, 0.028, -0.6, 0.02); g.color(0x241c14).cyl(5, 0.034, 0.032, -0.64, -0.58, { cap: true }); }, 120);
  // ko'z yaltirashi: ikki mayda yaltiroq nuqta (chiroq EMAS — fara yorug'ida ko'rinadigan emissive sprite-juft)
  const eyeIM = mkIM((g) => { for (const sx of [-1, 1]) g.blob(0.045, 0, { cx: sx * 0.09, sy: 1.15 }); }, 34, new THREE.MeshBasicMaterial({ color: 0xffeeaa, fog: false }));
  eyeIM.castShadow = false;
  const herds = [], deer = [];
  { const cand = []; for (let gx = -2800; gx <= 2800; gx += 130) for (let gz = -2800; gz <= 2800; gz += 130) { const j = hash2(gx, gz, 77), x = gx + (j - 0.5) * 90, z = gz + (hash2(gx, gz, 78) - 0.5) * 90; if (okSpot(x, z, FOREST, 26) && T.siteInfo(x, z).roadD < 300) cand.push([x, z]); }
    for (const [x, z] of cand) { if (herds.length >= 5) break; if (herds.some((h) => Math.hypot(h.cx - x, h.cz - z) < 650)) continue; herds.push({ cx: x, cz: z, n: 4 + (herds.length % 3) }); }
    // o'rmon topilmay qolsa — o'tloqqa ham ruxsat (xarita o'zgarsa ham poda bo'lsin)
    if (herds.length < 3) for (let gx = -2600; gx <= 2600 && herds.length < 4; gx += 170) for (let gz = -2600; gz <= 2600 && herds.length < 4; gz += 170) { if (okSpot(gx, gz, MEADOW, 30) && !herds.some((h) => Math.hypot(h.cx - gx, h.cz - gz) < 650)) herds.push({ cx: gx, cz: gz, n: 4 }); }
    for (let hi = 0; hi < herds.length; hi++) { const h = herds[hi]; for (let i = 0; i < h.n; i++) { const a = i * 2.1 + hi, d = 2.5 + i * 1.8; deer.push({ hi, cx: h.cx, cz: h.cz, x: h.cx + Math.cos(a) * d, z: h.cz + Math.sin(a) * d, yaw: a, tx: 0, tz: 0, wait: i * 0.9, v: 0, ph: i * 1.3, hop: 0, st: 0, fallT: 0, s: 0.86 + hash2(hi, i, 5) * 0.26 }); } } }

  // ================= QUYONLAR: o'tloqda 8 ta, har birining ini bor =================
  const rabIM = mkIM((g) => { const C = 0xb9a284, Cl = 0xe8ddc8;
    g.color(C).blob(0.13, 1, { cy: 0.15, sz: 1.5, sy: 0.95, shade: 0.1 }); g.blob(0.09, 1, { cy: 0.24, cz: 0.14, sz: 1.1 }); /* tana, bosh */
    g.color(Cl).blob(0.05, 0, { cy: 0.13, cz: 0.17, sy: 1.2 }); g.color(0x1a1512).box(0, 0.24, 0.23, 0.028, 0.022, 0.015); /* ko'krak, burun */
    g.color(C); for (const sx of [-1, 1]) g.push().translate(sx * 0.035, 0.33, 0.1).rotZ(sx * 0.22).rotX(-0.25).box(0, 0.07, 0, 0.035, 0.15, 0.02).pop(); /* uzun quloqlar */
    g.color(Cl).blob(0.045, 0, { cy: 0.16, cz: -0.17 }); /* oq dumcha */ }, 8);
  const holeIM = mkIM((g) => { g.color(0x151008).cyl(9, 0.3, 0.3, 0, 0.025, { cap: true }); g.color(0x4a3a24).cyl(9, 0.36, 0.33, 0, 0.015); }, 8);
  holeIM.castShadow = false;
  const rabbits = [];
  for (let gx = -2600; gx <= 2600 && rabbits.length < 8; gx += 150) for (let gz = -2600; gz <= 2600 && rabbits.length < 8; gz += 150) { const x = gx + (hash2(gx, gz, 31) - 0.5) * 100, z = gz + (hash2(gx, gz, 32) - 0.5) * 100; if (!okSpot(x, z, MEADOW, 14)) continue; if (rabbits.length && Math.hypot(rabbits[rabbits.length - 1].hx - x, rabbits[rabbits.length - 1].hz - z) < 240) continue; rabbits.push({ hx: x, hz: z, x: x + 1.5, z: z + 1, yaw: 0, tx: 0, tz: 0, wait: rabbits.length, v: 0, ph: 0, hid: 0 }); }
  holeIM.count = rabbits.length; rabbits.forEach((r, i) => setI(holeIM, i, r.hx, gy(r.hx, r.hz) + 0.04, r.hz, i * 1.7));
  holeIM.instanceMatrix.needsUpdate = true;

  // ================= QISHLOQ ITLARI: 3 ta (Bog'iston, Karvonsaroy, Bandargoh) =================
  const mkDog = (C, Cl) => { const grp = new THREE.Group(), g = new GB(71); g.jit = 0.02;
    g.color(C).blob(0.19, 1, { cy: 0.48, cz: -0.02, sz: 1.7, sx: 0.92, sy: 0.9, shade: 0.12 }); g.color(Cl).blob(0.16, 1, { cy: 0.44, cz: 0.18, sy: 1.1, shade: 0.06 });
    g.color(C).blob(0.11, 1, { cy: 0.64, cz: 0.28, sy: 1.1 }); g.blob(0.12, 1, { cy: 0.75, cz: 0.4, sz: 1.08 });
    g.color(Cl).blob(0.07, 1, { cy: 0.7, cz: 0.52, sz: 1.5, sy: 0.85 }); g.color(0x1d1b1a).box(0, 0.72, 0.6, 0.055, 0.045, 0.03);
    g.color(0x1d1b1a); for (const sx of [-1, 1]) g.box(sx * 0.06, 0.79, 0.5, 0.028, 0.028, 0.02);
    g.color(C); for (const sx of [-1, 1]) g.push().translate(sx * 0.085, 0.85, 0.36).rotZ(sx * 0.35).rotX(-0.2).box(0, 0.045, 0, 0.075, 0.1, 0.03, { tx: 0.45, tz: 0.8 }).pop();
    const m = new THREE.Mesh(g.build(), MAT.flat); m.castShadow = true; grp.add(m);
    const lg = new GB(72); lg.jit = 0.02; lg.color(C).cyl(6, 0.065, 0.042, -0.28, 0.04); lg.box(0, -0.33, 0.03, 0.075, 0.04, 0.09); const legs = new THREE.InstancedMesh(lg.build(), MAT.flat, 4); legs.castShadow = true; legs.frustumCulled = false; grp.add(legs);
    const tg = new GB(73); tg.color(C).blob(0.055, 1, { cy: 0.13, sy: 2.5, sx: 0.9 }); tg.color(Cl).blob(0.04, 0, { cy: 0.28, sy: 1.4 }); const tail = new THREE.Mesh(tg.build(), MAT.flat); tail.castShadow = true; tail.position.set(0, 0.55, -0.31); grp.add(tail);
    scene.add(grp); return { grp, tail, legs }; };
  const DOGC = [[0x8a6a4a, 0xd8c8a8], [0x4a4642, 0x9a948a], [0xcfae72, 0xf0e6cc]];
  const dogs = []; { const ids = ['bogiston', 'karvon', 'bandargoh']; let k = 0; for (const id of ids) { const p = game.site.places[id]; if (!p || !p.board) continue; let hx = p.board.x + 8, hz = p.board.z + 6; for (let t = 0; t < 30; t++) { const x = p.board.x + (hash2(k, t, 61) - 0.5) * 36, z = p.board.z + (hash2(k, t, 62) - 0.5) * 36; if (okSpot(x, z, ANYLAND, 3)) { hx = x; hz = z; break; } }
      const d = mkDog(...DOGC[k % 3]); d.hx = hx; d.hz = hz; d.x = hx; d.z = hz; d.yaw = k * 2; d.v = 0; d.ph = 0; d.tx = 0; d.tz = 0; d.wait = k * 2; d.folT = 0; d.barkT = 0; d.barkAnim = 0; dogs.push(d); k++; } }

  // ================= TULKI: kechasi 2 ta, uzoqdan ko'rinadi, yaqinlashsangiz qochadi =================
  const foxIM = mkIM((g) => { const C = 0xd0622a, Cl = 0xf2e4d0;
    g.color(C).blob(0.15, 1, { cy: 0.34, cz: -0.02, sz: 1.9, sx: 0.8, sy: 0.85, shade: 0.12 }); g.color(Cl).blob(0.09, 1, { cy: 0.26, cz: 0.2, sy: 1.0 });
    g.color(C).blob(0.09, 1, { cy: 0.46, cz: 0.26, sz: 1.15 }); g.push().translate(0, 0.43, 0.37).rotX(-0.25).blob(0.05, 1, { sz: 1.9, sy: 0.8 }).pop(); g.color(0x16130f).box(0, 0.42, 0.47, 0.03, 0.025, 0.015); /* bosh, cho'zinchoq tumshuq, burun */
    g.color(C); for (const sx of [-1, 1]) g.push().translate(sx * 0.055, 0.56, 0.22).rotZ(sx * 0.2).box(0, 0.05, 0, 0.045, 0.1, 0.02).pop(); /* uchli quloqlar */
    g.push().translate(0, 0.32, -0.3).rotX(0.5).blob(0.07, 1, { sy: 2.6, sx: 0.85 }).pop(); g.color(Cl).blob(0.05, 0, { cy: 0.14, cz: -0.44 }); /* dumi, oq uchi */ }, 2);
  const foxLegIM = mkIM((g) => { g.color(0x2a1d12).cyl(5, 0.035, 0.022, -0.26, 0.02); }, 8);
  const foxes = [0, 1].map((i) => ({ on: false, x: 0, z: 0, yaw: 0, tx: 0, tz: 0, wait: 0, v: 0, ph: i * 2, t: i * 7 }));

  // ================= NINACHILAR: kunduzi suv bo'yida aylanadi =================
  const ninIM = mkIM((g) => { g.color(0x3a9ad0).blob(0.045, 0, { sz: 1.4 }); g.box(0, 0, -0.2, 0.026, 0.02, 0.3); g.color(0xdce8f0); for (const sx of [-1, 1]) { g.box(sx * 0.16, 0.012, 0.03, 0.3, 0.008, 0.045); g.box(sx * 0.14, 0.016, -0.05, 0.25, 0.008, 0.04); } }, 12, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  ninIM.castShadow = false;
  const ninAnch = []; { const C = [[T.LAKE.x + T.LAKE.r + 24, T.LAKE.z], [T.POND.x, T.POND.z + T.POND.r + 16], [-1150, 2400]];
    for (const [bx, bz] of C) { for (let t = 0; t < 40; t++) { const x = bx + (hash2(bx, t, 51) - 0.5) * 120, z = bz + (hash2(bz, t, 52) - 0.5) * 120, si = T.siteInfo(x, z); if (si.y > si.water + 0.4 && si.y < si.water + 5 && si.slope < 0.3 && si.roadD > 4) { ninAnch.push([x, si.y, z]); break; } } } }

  // ================= YANGILASH =================
  const SLEEP = 300 * 300; let toastT = 0; const _f = new THREE.Vector3();
  game.hooks.push((dt) => {
    const p = pos(), px = p[0], pz = p[2], car = game.car, foot = game.player.onFoot, t = game.time, night = game.sky.night, gfx = game.state.set.gfx;
    const carFast = !foot && car.speed > 4, fwdX = car.R[2], fwdZ = car.R[8], lampOn = !foot && game.carModel.spot.intensity > 1;
    if (toastT > 0) toastT -= dt;

    // --- kiyiklar ---
    let dn = 0, ln = 0, en = 0; const hMax = gfx === 0 ? 3 : herds.length;
    for (const s of deer) {
      if (s.hi >= hMax) continue; const h = herds[s.hi];
      if ((h.cx - px) * (h.cx - px) + (h.cz - pz) * (h.cz - pz) > SLEEP) { // uzoqda — sim yo'q, turgan joyida qoladi
        if ((s.x - px) * (s.x - px) + (s.z - pz) * (s.z - pz) < 320 * 320) { setI(deerIM, dn, s.x, gy(s.x, s.z), s.z, s.yaw, s.s); for (let k = 0; k < 4; k++) { M5.makeRotationX(0); M5.setPosition(DLEG[k][0], 0.62, DLEG[k][1]); M4.multiplyMatrices(dummy.matrix, M5); deerLegIM.setMatrixAt(dn * 4 + k, M4); } dn++; } continue; }
      const dp = Math.hypot(s.x - px, s.z - pz);
      if (s.st === 3) { // urilgan: yiqilib yotadi, keyin turib qochadi (qon/o'lim yo'q — bolalar o'yini)
        s.fallT -= dt; s.v = 0; if (s.fallT <= 0) { s.st = 1; s.fleeT = 3.5; }
        setI(deerIM, dn, s.x, gy(s.x, s.z) + 0.22, s.z, s.yaw, s.s, s.s, 0, 1.35); for (let k = 0; k < 4; k++) { M5.makeRotationX(0.5); M5.setPosition(DLEG[k][0], 0.62, DLEG[k][1]); M4.multiplyMatrices(dummy.matrix, M5); deerLegIM.setMatrixAt(dn * 4 + k, M4); } dn++; continue; }
      // to'qnashuv: mashina tegib ketsa — mashina sekinlashadi, kiyik yiqiladi
      if (carFast && dp < 2.3 && Math.abs(car.p[1] - gy(s.x, s.z)) < 2.5) { s.st = 3; s.fallT = 2.2; car.v[0] *= 0.55; car.v[2] *= 0.55; game.audio.sfx('hit', 0.5); if (toastT <= 0) { toastT = 20; game.toast('Kiyikka urilib ketdingiz! U qo\'rqib qochdi 🦌', 'bad'); } continue; }
      let run = false;
      if (s.st === 1) { s.fleeT -= dt; if (s.fleeT <= 0 || dp > 65) s.st = 0; run = true; }
      // hurkish: piyoda 25 m, tez mashina 40 m dan
      if (s.st === 0 && (dp < 25 || (carFast && car.speed > 10 && dp < 40))) {
        const nr = T.nearestRoad(s.x, s.z, 1);
        if (!foot && car.speed > 14 && nr.edge >= 0 && nr.d < nr.hw + 7 && dp < 45) { // juda tez kelsa — yo'ldan sakrab o'tadi
          const sg = nr.side > 0 ? 1 : -1, w = nr.d + nr.hw * 2 + 7; s.tx = s.x - nr.tz * sg * w; s.tz = s.z + nr.tx * sg * w; s.hop = 1; }
        else { const a = Math.atan2(s.x - px, s.z - pz); s.tx = s.x + Math.sin(a) * 28; s.tz = s.z + Math.cos(a) * 28; }
        s.st = 1; s.fleeT = 2.5 + rnd(); s.wait = 0; run = true; if (dp < 14 && s.hop <= 0) s.hop = 0.8; }
      if (s.st === 0) { // o'tlash: bemalol kezadi, yo'l ustida to'xtamaydi
        if (s.wait > 0) s.wait -= dt; else if (!s.tx || Math.hypot(s.tx - s.x, s.tz - s.z) < 0.7) { s.wait = 3 + rnd() * 8; for (let q = 0; q < 6; q++) { const a = rnd() * 6.283, d = 3 + rnd() * 18, nx = h.cx + Math.cos(a) * d, nz = h.cz + Math.sin(a) * d; const nr = T.nearestRoad(nx, nz, 1); if (nr.edge < 0 || nr.d > nr.hw + 4) { s.tx = nx; s.tz = nz; break; } } } }
      let v = 0; if (s.st === 1 || (s.st === 0 && s.wait <= 0)) { const a = Math.atan2(s.tx - s.x, s.tz - s.z); s.yaw += angDiff(a, s.yaw) * Math.min(1, dt * (run ? 8 : 4)); v = run ? 10.5 : 1.1; s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; if (run && Math.hypot(s.tx - s.x, s.tz - s.z) < 1) s.st = 0; }
      s.v += (v - s.v) * Math.min(1, dt * 6); s.ph = (s.ph + dt * (2 + s.v * 1.6) * Math.min(1, s.v * 2)) % 6.2832;
      if (s.hop > 0) s.hop = Math.max(0, s.hop - dt * 1.8);
      if (Math.abs(s.x - px) < 300 && Math.abs(s.z - pz) < 300) {
        const by = Math.abs(Math.sin(s.ph)) * Math.min(0.06, s.v * 0.01), graze = s.st === 0 && s.wait > 4 ? 0.34 : 0;
        setI(deerIM, dn, s.x, gy(s.x, s.z) + Math.sin(Math.min(1, s.hop) * Math.PI) * 1.1 + by, s.z, s.yaw, s.s, s.s, graze);
        const amp = Math.min(0.7, s.v * 0.2) + (s.hop > 0 ? 0.4 * Math.sin(s.hop * Math.PI) : 0);
        for (let k = 0; k < 4; k++) { M5.makeRotationX(Math.sin(s.ph + DPH[k]) * amp); M5.setPosition(DLEG[k][0], 0.62, DLEG[k][1]); M4.multiplyMatrices(dummy.matrix, M5); deerLegIM.setMatrixAt(dn * 4 + k, M4); }
        // tunda faralar yorug'ida ko'zlar yaltiraydi: mashina oldida, 85 m gacha
        if (lampOn && night > 0.35 && en < 32) { const ddx = s.x - car.p[0], ddz = s.z - car.p[2], dd = Math.hypot(ddx, ddz); if (dd < 85 && ddx * fwdX + ddz * fwdZ > dd * 0.45) { const hy = gy(s.x, s.z) + 1.42 * s.s - graze * 0.5, k = 0.8 + 0.2 * Math.sin(t * 7 + s.ph); setI(eyeIM, en++, s.x + Math.sin(s.yaw) * 0.6 * s.s, hy, s.z + Math.cos(s.yaw) * 0.6 * s.s, Math.atan2(car.p[0] - s.x, car.p[2] - s.z), k * s.s); } }
        dn++; }
    }
    deerIM.count = dn; deerLegIM.count = dn * 4; deerIM.instanceMatrix.needsUpdate = true; deerLegIM.instanceMatrix.needsUpdate = true;

    // --- quyonlar ---
    let rn = 0; const rMax = gfx === 0 ? 5 : rabbits.length;
    for (let i = 0; i < rabbits.length && rn < rMax; i++) { const r = rabbits[i];
      if ((r.hx - px) * (r.hx - px) + (r.hz - pz) * (r.hz - pz) > SLEEP) { if (!r.hid) { setI(rabIM, rn++, r.x, gy(r.x, r.z), r.z, r.yaw); } continue; }
      const dp = Math.hypot(r.x - px, r.z - pz);
      if (r.hid) { r.hid -= dt; if (r.hid <= 0 && dp > 18) { r.hid = 0; r.x = r.hx + 1.2; r.z = r.hz + 0.8; } else { r.hid = Math.max(0.1, r.hid); continue; } }
      if (dp < 10 && !r.run) { r.run = 1; r.tx = r.hx; r.tz = r.hz; } // qochib inga kiradi
      if (r.run) { const dh = Math.hypot(r.hx - r.x, r.hz - r.z); if (dh < 0.5) { r.run = 0; r.hid = 6 + rnd() * 6; continue; } const a = Math.atan2(r.tx - r.x, r.tz - r.z); r.yaw += angDiff(a, r.yaw) * Math.min(1, dt * 9); r.v = 6; }
      else if (r.wait > 0) { r.wait -= dt; r.v = 0; }
      else if (!r.tx || Math.hypot(r.tx - r.x, r.tz - r.z) < 0.4) { r.wait = 1.5 + rnd() * 5; const a = rnd() * 6.283, d = 1 + rnd() * 7; r.tx = r.hx + Math.cos(a) * d; r.tz = r.hz + Math.sin(a) * d; r.v = 0; }
      else { const a = Math.atan2(r.tx - r.x, r.tz - r.z); r.yaw += angDiff(a, r.yaw) * Math.min(1, dt * 7); r.v = 1.8; }
      if (r.v > 0) { r.ph = (r.ph + dt * (4.5 + r.v * 1.6)) % 6.2832; r.x += Math.sin(r.yaw) * r.v * dt; r.z += Math.cos(r.yaw) * r.v * dt; } else r.ph = 0;
      setI(rabIM, rn++, r.x, gy(r.x, r.z) + Math.abs(Math.sin(r.ph)) * (r.v > 3 ? 0.3 : 0.14) * Math.min(1, r.v), r.z, r.yaw, 1, 1, r.wait > 3 ? 0.25 : 0); }
    rabIM.count = rn; rabIM.instanceMatrix.needsUpdate = true;

    // --- itlar ---
    for (const d of dogs) {
      if ((d.hx - px) * (d.hx - px) + (d.hz - pz) * (d.hz - pz) > SLEEP) { d.grp.visible = false; continue; }
      d.grp.visible = true; const dp = Math.hypot(d.x - px, d.z - pz);
      // mashina o'tsa vovullaydi (yugurmaydi — bolalarga xavfsiz namunali it)
      if (!foot && dp < 16 && car.speed > 7 && d.barkT <= 0) { d.barkT = 2.5 + rnd() * 2; d.barkAnim = 1; game.audio.sfx('bark'); }
      if (d.barkT > 0) d.barkT -= dt; if (d.barkAnim > 0) d.barkAnim -= dt * 1.4;
      let gx2 = 0, gz2 = 0, want = 0;
      if (foot && dp < 7 && d.folT <= 0 && Math.hypot(px - d.hx, pz - d.hz) < 70) d.folT = 24; // piyoda yaqin kelsa — ergashadi
      if (d.folT > 0) { d.folT -= dt; if (!foot || Math.hypot(px - d.hx, pz - d.hz) > 90) d.folT = 0; else { gx2 = px - Math.sin(game.player.yaw) * 1.5 + Math.cos(game.player.yaw) * 0.9; gz2 = pz - Math.cos(game.player.yaw) * 1.5 - Math.sin(game.player.yaw) * 0.9; want = 1; } }
      if (!want) { if (d.barkAnim > 0) { d.yaw += angDiff(Math.atan2(car.p[0] - d.x, car.p[2] - d.z), d.yaw) * Math.min(1, dt * 6); }
        if (d.wait > 0) d.wait -= dt; else if (!d.tx || Math.hypot(d.tx - d.x, d.tz - d.z) < 0.5) { d.wait = 2 + rnd() * 6; const a = rnd() * 6.283, dd = rnd() * 9; d.tx = d.hx + Math.cos(a) * dd; d.tz = d.hz + Math.sin(a) * dd; }
        if (d.wait <= 0 && d.barkAnim <= 0) { gx2 = d.tx; gz2 = d.tz; want = 2; } }
      let v = 0; if (want) { const dd = Math.hypot(gx2 - d.x, gz2 - d.z); if (dd > (want === 1 ? 0.6 : 0.4)) { const a = Math.atan2(gx2 - d.x, gz2 - d.z); d.yaw += angDiff(a, d.yaw) * Math.min(1, dt * 8); v = want === 1 ? Math.min(7.5, dd * 2.2) : 1.5; d.x += Math.sin(d.yaw) * v * dt; d.z += Math.cos(d.yaw) * v * dt; } else if (want === 1 && foot) d.yaw += angDiff(Math.atan2(px - d.x, pz - d.z), d.yaw) * Math.min(1, dt * 4); }
      d.v += (v - d.v) * Math.min(1, dt * 6); d.ph = (d.ph + dt * (3 + d.v * 2.6) * Math.min(1, d.v)) % 6.2832;
      { const amp = Math.min(0.75, d.v * 0.22); [[0.1, 0.19, 0], [-0.1, 0.19, Math.PI], [0.1, -0.23, Math.PI], [-0.1, -0.23, 0]].forEach(([lx, lz, o], k) => { M5.makeRotationX(Math.sin(d.ph + o) * amp); M5.setPosition(lx, 0.35, lz); d.legs.setMatrixAt(k, M5); }); d.legs.instanceMatrix.needsUpdate = true; }
      const hopB = d.barkAnim > 0 ? Math.abs(Math.sin(d.barkAnim * 9)) * 0.1 : 0;
      d.grp.position.set(d.x, T.ground(d.x, d.z, 1e9).y + Math.abs(Math.sin(d.ph)) * Math.min(0.07, d.v * 0.02) + hopB, d.z); d.grp.rotation.y = d.yaw;
      d.tail.rotation.z = Math.sin(t * (d.folT > 0 || (foot && dp < 10) ? 15 : 6)) * 0.6; d.tail.rotation.x = -0.6; }

    // --- tulki (kechasi) ---
    let fn = 0; const fMax = gfx === 0 ? 1 : 2;
    for (let i = 0; i < foxes.length; i++) { const f = foxes[i];
      if (night < 0.35) { f.on = false; continue; }
      if (!f.on) { if (i >= fMax) continue; f.t -= dt; if (f.t > 0) continue; f.t = 8; // tun: o'yinchidan 110–210 m narida paydo bo'ladi
        for (let q = 0; q < 24; q++) { const a = rnd() * 6.283, dd = 110 + rnd() * 100, x = px + Math.cos(a) * dd, z = pz + Math.sin(a) * dd; if (okSpot(x, z, ANYLAND, 6)) { f.on = true; f.x = x; f.z = z; f.yaw = rnd() * 6.28; f.tx = 0; f.wait = 1; break; } } if (!f.on) continue; }
      const dp = Math.hypot(f.x - px, f.z - pz);
      if (dp > 380) { f.on = false; continue; }
      if (dp < 20) { const a = Math.atan2(f.x - px, f.z - pz); f.tx = f.x + Math.sin(a) * 30; f.tz = f.z + Math.cos(a) * 30; f.wait = 0; f.run = 1; }
      if (f.wait > 0) f.wait -= dt; else if (!f.tx || Math.hypot(f.tx - f.x, f.tz - f.z) < 0.6) { f.run = 0; f.wait = 2 + rnd() * 5; const a = rnd() * 6.283, dd = 4 + rnd() * 14; f.tx = f.x + Math.cos(a) * dd; f.tz = f.z + Math.sin(a) * dd; }
      let v = 0; if (f.wait <= 0) { const a = Math.atan2(f.tx - f.x, f.tz - f.z); f.yaw += angDiff(a, f.yaw) * Math.min(1, dt * 7); v = f.run ? 8.5 : 1.6; f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; }
      f.v = (f.v || 0) + (v - (f.v || 0)) * Math.min(1, dt * 6); f.ph = (f.ph + dt * (3 + f.v * 2.2) * Math.min(1, f.v)) % 6.2832;
      setI(foxIM, fn, f.x, gy(f.x, f.z) + Math.abs(Math.sin(f.ph)) * Math.min(0.08, f.v * 0.015), f.z, f.yaw);
      const amp = Math.min(0.7, f.v * 0.2); for (let k = 0; k < 4; k++) { M5.makeRotationX(Math.sin(f.ph + DPH[k]) * amp); M5.setPosition(k < 2 ? 0.07 : -0.07, 0.27, k % 2 ? -0.2 : 0.2); M4.multiplyMatrices(dummy.matrix, M5); foxLegIM.setMatrixAt(fn * 4 + k, M4); }
      // tulki ko'zi ham faralarda yaltiraydi
      if (lampOn && en < 32) { const ddx = f.x - car.p[0], ddz = f.z - car.p[2], dd = Math.hypot(ddx, ddz); if (dd < 85 && ddx * fwdX + ddz * fwdZ > dd * 0.45) setI(eyeIM, en++, f.x + Math.sin(f.yaw) * 0.38, gy(f.x, f.z) + 0.46, f.z + Math.cos(f.yaw) * 0.38, Math.atan2(car.p[0] - f.x, car.p[2] - f.z), 0.75); }
      fn++; }
    foxIM.count = fn; foxLegIM.count = fn * 4; foxIM.instanceMatrix.needsUpdate = true; foxLegIM.instanceMatrix.needsUpdate = true;
    eyeIM.count = en; eyeIM.instanceMatrix.needsUpdate = true;

    // --- ninachilar (kunduz, suv bo'yida) ---
    let nn = 0; const per = gfx === 0 ? 2 : 4;
    if (night < 0.4) for (const [ax, ay, az] of ninAnch) { if ((ax - px) * (ax - px) + (az - pz) * (az - pz) > 260 * 260) continue;
      for (let k = 0; k < per && nn < 12; k++) { const a = t * (0.8 + k * 0.17) + k * 2.1, r2 = 3 + k * 1.6, x = ax + Math.cos(a) * r2, z = az + Math.sin(a) * r2; setI(ninIM, nn++, x, ay + 0.8 + Math.sin(t * 2.3 + k) * 0.35, z, -a + Math.PI / 2, 1); } }
    ninIM.count = nn; ninIM.instanceMatrix.needsUpdate = true;
  });
  TB._dbg = { herds, deer, rabbits, dogs, foxes, ninAnch, eyeIM, deerIM, rabIM, foxIM, ninIM };
}
