// Manzara qatlami: ufqdagi uzoq tog' siluetlari, dashtdagi yo'nalish beruvchi landmarklar va uzoqda uchayotgan qushlar galasi — dunyo katta his qilinadi
import * as THREE from 'three';
import * as T from './terrain.js';
import { GB, MAT } from './geo.js';
import * as COL from './colliders.js';
import { noise, clamp, lerp, smoothstep } from './util.js';

export function initManzara(game) {
  const { scene } = game, out = (game.manzara = { layers: [], landmarks: [], birds: null });

  // ---------- 1) UFQ TOG'LARI: kamera bilan yuradigan 3 halqa. Profil faqat azimutga bog'liq (cheksiz uzoqdagi tizma kabi, parallakssiz),
  // ba'zi sektorlarda nolga tushadi — ochiq dengiz ufqi ham qoladi. Tuman (safarFog) ularni osmon rangiga o'zi singdiradi.
  const mGrp = new THREE.Group(); mGrp.renderOrder = -1; // (panjara shartlari details.js da)
  const LAY = [
    { r: 6700, amp: 540, col: 0x46566a, seed: 11, lo: 0.1 },
    { r: 9400, amp: 820, col: 0x3f506a, seed: 47, lo: 0.04 },
    { r: 12600, amp: 1150, col: 0x3a4a66, seed: 83, lo: 0.0 },
  ];
  for (let li = 0; li < LAY.length; li++) {
    const L = LAY[li], NSEG = 360, pos = [], idx = [], hs = new Float32Array(NSEG);
    for (let k = 0; k < NSEG; k++) {
      const a = (k / NSEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const n1 = noise(ca * 1.25 + L.seed, sa * 1.25 - L.seed), n2 = noise(ca * 3.3 + L.seed * 2, sa * 3.3 + 3), n3 = noise(ca * 8 + L.seed, sa * 8 - 7);
      const sek = smoothstep(-0.45, 0.25, n1); // keng sektor niqobi: ba'zi tomonlarda tizma umuman yo'q (ochiq dengiz ufqi)
      hs[k] = sek * L.amp * (0.42 + 0.34 * (0.5 + 0.5 * n2) + 0.14 * (0.5 + 0.5 * n3));
    }
    // silliqlash (aylana bo'ylab) — tizma uzluksiz, tik «parcha» uchlar qolmasin
    const tmp = new Float32Array(NSEG);
    for (let it = 0; it < 4; it++) { for (let k = 0; k < NSEG; k++) tmp[k] = (hs[(k + NSEG - 1) % NSEG] + hs[k] * 2 + hs[(k + 1) % NSEG]) * 0.25; hs.set(tmp); }
    for (let k = 0; k <= NSEG; k++) {
      const a = (k / NSEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const top = -60 + hs[k % NSEG];
      pos.push(ca * L.r, 0.45, sa * L.r, ca * L.r, Math.max(top, 2), sa * L.r); // pastki chet suvdan yuqorida — shaffof suv orqali qora bo'lib ko'rinmasin
      if (k < NSEG) { const b = k * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i2) => (i2 % 3 === 1 ? 0 : -v / L.r)), 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: L.col, fog: true }));
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.base = new THREE.Color(L.col);
    mGrp.add(m); out.layers.push(m);
  }
  scene.add(mGrp); out.group = mGrp;

  // ---------- 2) DASHT LANDMARKLARI: katta bo'sh maydonlarda yakka ulkan inshootlar — xaritada yo'nalish topish oson
  const gy = (x, z) => T.gridHeight(x, z);
  // tekis, quruq, yo'ldan va boshqa narsalardan uzoq joy qidirish (markaz atrofida spiral)
  const findSpot = (x0, z0) => {
    for (let t = 0; t < 60; t++) {
      const a = t * 2.4, r = t * 6, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
      const si = T.siteInfo(x, z);
      if (si.slope > 0.14 || si.roadD < 13 || si.y < si.water + 1.2 || si.y < 2.2) continue;
      let bad = false;
      for (const p of T.PLACES) { let d; if (p.rect) { const c = Math.cos(p.rect.yaw), s2 = Math.sin(p.rect.yaw), dx = x - p.x, dz = z - p.z; d = Math.max(Math.abs(dx * c + dz * s2) - p.rect.hl, Math.abs(-dx * s2 + dz * c) - p.rect.hw); } else d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < 26) { bad = true; break; } }
      if (!bad && COL.query(x, z, 12).length === 0) return [x, z, si.y];
    }
    return null;
  };
  const lmGroup = [];
  const addLm = (id, x0, z0, build, colR, colH) => {
    const s = findSpot(x0, z0); if (!s) return;
    const [x, z, y] = s, gb = new GB((x * 7 + z * 3) | 0), yaw = ((x * 12.9898 + z * 78.233) % 6.283);
    gb.jit = 0.04; gb.push().translate(x, y, z).rotY(yaw);
    const extra = build(gb) || {};
    gb.pop();
    const mesh = new THREE.Mesh(gb.build(), MAT.flat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    scene.add(mesh);
    COL.addCircle(x, z, colR, y - 2, y + colH);
    T.exclusions.push({ x, z, r: colR + 5 });
    const lm = { id, x, y, z, yaw, mesh, ...extra };
    out.landmarks.push(lm); lmGroup.push(lm);
    return lm;
  };
  // 2a. Yolg'iz ulkan chinor (o'tloq markazi)
  addLm('chinor', 420, 1270, (g) => {
    g.color(0x6a5440).cyl(8, 1.25, 0.72, -0.5, 7.5, { shade: 0.08 });
    g.color(0x5e4a38); for (const [bx, by, bz, l] of [[2.6, 9.2, 0.6, 4.4], [-2.4, 10, -1.2, 4], [0.6, 11, 2.6, 3.6]]) { g.push().translate(bx * 0.25, by - l * 0.4, bz * 0.25); g.box(bx * 0.3, 0, bz * 0.3, 0.5, l, 0.5); g.pop(); }
    g.color(0x4f7a38).blob(6.2, 1, { cy: 11.5, sy: 0.74, jitter: 0.3, shade: 0.16 });
    g.color(0x5a883e).blob(4.6, 1, { cx: 4.2, cy: 10.2, cz: 1.4, sy: 0.7, jitter: 0.3, shade: 0.16 });
    g.blob(4.2, 1, { cx: -3.8, cy: 10.6, cz: -1.8, sy: 0.72, jitter: 0.3, shade: 0.16 });
    g.color(0x476f33).blob(3.6, 1, { cx: 0.4, cy: 13.6, cz: 2.4, sy: 0.7, jitter: 0.25, shade: 0.16 });
  }, 1.6, 9);
  // 2b. Suv minorasi (savanna, aerodrom yaqinida)
  addLm('suvminora', -980, 330, (g) => {
    g.color(0x8c9096); for (const [lx, lz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { g.push().translate(lx, 0, lz).rotX(lz * -0.055).rotZ(lx * 0.055); g.cyl(5, 0.16, 0.13, -0.5, 12.2); g.pop(); }
    g.box(0, 4.2, 0, 4.6, 0.18, 0.18); g.box(0, 4.2, 0, 0.18, 0.18, 4.6); g.box(0, 8.4, 0, 3.6, 0.16, 0.16); g.box(0, 8.4, 0, 0.16, 0.16, 3.6);
    g.color(0x5f8aa8).cyl(10, 3.0, 3.0, 12, 16.6, { shade: 0.07 });
    g.color(0x4e7390).cyl(10, 3.15, 3.15, 15.9, 16.4);
    g.color(0x6f99b5).prism(10, 3.15, 0.25, 16.6, 18.6);
    g.color(0x8c9096).box(2.1, 6.5, 0, 0.1, 13, 0.4); // narvon
  }, 3.4, 17);
  // 2c. Qizil molxona (yaylov)
  addLm('molxona', -520, 260, (g) => {
    g.color(0xb8b2a4).box(0, 0.3, 0, 9.2, 0.8, 13.2); // tosh poydevor
    g.color(0x9a3126).box(0, 2.6, 0, 8.8, 4.4, 12.8, { tx: 0.96, tz: 1 });
    g.color(0x8a4438).box(0, 5.9, 0, 7.0, 2.2, 13.1, { tx: 0.52, tz: 1 }); // gambrel pastki qiyaligi
    g.color(0x6e3a30).box(0, 7.5, 0, 3.9, 1.3, 13.2, { tx: 0.28, tz: 1 }); // yuqori qiyalik
    g.color(0xe8e2d2).box(0, 8.18, 0, 1.3, 0.24, 13.35); // oq tepa qirra
    g.color(0xe8e2d2).box(0, 2.3, 6.42, 3.4, 4.0, 0.12); g.box(0, 2.3, -6.42, 3.4, 4.0, 0.12); // oq darvoza hoshiyalari
    g.color(0x5e3b2a).box(0, 2.2, 6.5, 2.8, 3.6, 0.06); g.box(0, 2.2, -6.5, 2.8, 3.6, 0.06);
    g.color(0xe8e2d2).box(0, 6.6, 6.44, 1.2, 1.2, 0.1); // chordoq tuynugi
    g.color(0xe8e2d2); for (const wz of [-3.6, 0, 3.6]) { g.box(-4.46, 2.9, wz, 0.08, 1.0, 1.0); g.box(4.46, 2.9, wz, 0.08, 1.0, 1.0); } // derazalar
    g.color(0xd4a848); for (const [bx, bz] of [[7.2, 3.4], [7.9, 1.4]]) { g.push().translate(bx, 0, bz).rotZ(Math.PI / 2); g.cyl(9, 1.05, 1.05, -1.05, 1.05, { cap: true }); g.pop(); } // pichan g'aramlari
  }, 7.4, 9);
  // 2d. Don omborlari — ikki po'lat silos (Bog'iston dalalari chetida)
  addLm('silos', 260, 1650, (g) => {
    for (const sx of [-3, 3]) { g.push().translate(sx, 0, 0); g.color(0xb9bec6).cyl(12, 2.3, 2.3, 0, 10.5, { shade: 0.06 }); g.color(0x9aa0aa).prism(12, 2.35, 0.3, 10.5, 12.6); g.pop(); }
    g.color(0x8c9096).box(0, 11.1, 0, 6.2, 0.22, 0.8); g.box(0, 5.4, 2.2, 0.12, 10.8, 0.4); // ko'prikcha va narvon
  }, 6, 13);
  // 2e. Qadimiy qorovul minorasi (savanna tepaligi, burgut yo'li oxirida)
  addLm('minora', 1390, 20, (g) => {
    g.color(0xb49a72).cyl(9, 3.0, 2.3, -0.8, 10.2, { shade: 0.1 });
    g.color(0xa88e68).cyl(9, 2.6, 2.6, 10.2, 11.1);
    g.color(0xb49a72); for (let q = 0; q < 8; q++) { const a = (q / 8) * 6.283; g.push().translate(Math.sin(a) * 2.3, 0, Math.cos(a) * 2.3).rotY(a); g.box(0, 11.5, 0, 0.9, 0.8, 0.5); g.pop(); }
    g.color(0x2c2620).box(0, 7.8, 2.45, 0.7, 1.1, 0.3); g.box(2.45, 5.6, 0, 0.3, 1.1, 0.7); g.box(0, 3.2, -2.6, 0.7, 1.1, 0.3); // tuynuklar
    g.color(0x6b4a34).box(0, 1.3, 2.75, 1.3, 2.6, 0.2); // eshik
  }, 3.2, 11);
  // 2f. Eski yog'och shamol tegirmoni (kuzgi o'rmon yoqasidagi yalanglik)
  const teg = addLm('eskitegirmon', 1620, 860, (g) => {
    g.color(0x7a5a40).cyl(8, 3.2, 2.1, -0.6, 8.6, { shade: 0.09 });
    g.color(0x9a7a56).cyl(8, 2.95, 2.85, 2.6, 3.0); g.cyl(8, 2.6, 2.5, 5.8, 6.2); // yog'och halqa tasmalar
    g.color(0x5f4532).cyl(8, 2.3, 0.4, 8.6, 11);
    g.color(0x6b4a34).box(0, 1.5, 3.0, 1.4, 3.0, 0.2);
    g.color(0xd9d4c4).box(0, 6.4, 2.6, 0.9, 0.9, 0.08);
  }, 3.6, 10);
  if (teg) { // qanotlar alohida mesh — sekin aylanadi
    const wg = new GB(771); wg.jit = 0; wg.color(0x8a6a4c);
    for (let q = 0; q < 4; q++) { wg.push().rotZ(q * Math.PI / 2); wg.box(0, 3.4, 0, 0.26, 4.6, 0.1); wg.color(0xd9d4c4).box(0.62, 3.6, 0.02, 0.95, 3.6, 0.05); wg.color(0x8a6a4c); wg.pop(); }
    wg.color(0x5f4532).blob(0.5, 0, { sz: 1.4 });
    const wm = new THREE.Mesh(wg.build(), MAT.flat); wm.castShadow = true;
    const c = Math.cos(teg.yaw), s = Math.sin(teg.yaw);
    wm.position.set(teg.x + s * 3.0, teg.y + 8.9, teg.z + c * 3.0); wm.rotation.y = teg.yaw;
    scene.add(wm); out.wings = wm;
  }

  // ---------- 3) UZOQ QUSHLAR GALASI: baland osmonda V saf bo'lib orolni aylanadi (holatsiz — vaqtdan hisoblanadi, juda arzon)
  const bg = new GB(871); bg.jit = 0; bg.color(0x23262c);
  bg.tri([0, 0.02, 0.3], [-1.15, 0.2, -0.15], [0, 0, -0.25]); bg.tri([0, 0.02, 0.3], [0, 0, -0.25], [1.15, 0.2, -0.15]);
  const FLOCKS = [
    { cx: 300, cz: 500, r: 900, alt: 210, sp: 0.016, n: 11, ph: 0 },
    { cx: -900, cz: 1400, r: 700, alt: 170, sp: -0.02, n: 9, ph: 2.4 },
  ];
  const NB = FLOCKS.reduce((s2, f) => s2 + f.n, 0);
  const birdGeo = bg.build(), birdMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, NB);
  birds.frustumCulled = false; scene.add(birds); out.birds = birds;
  const dum = new THREE.Object3D();
  const birdStep = (t) => {
    let bi = 0;
    for (const f of FLOCKS) {
      const a = f.ph + t * f.sp, dir = Math.sign(f.sp);
      const lx = f.cx + Math.cos(a) * f.r, lz = f.cz + Math.sin(a) * f.r;
      const hx = -Math.sin(a) * dir, hz = Math.cos(a) * dir; // harakat yo'nalishi
      const yaw = Math.atan2(hx, hz);
      for (let k = 0; k < f.n; k++) {
        const row = (k + 1) >> 1, side = k === 0 ? 0 : k % 2 ? 1 : -1; // V saf
        const back = row * 2.6, lat = side * row * 2.2;
        const x = lx - hx * back + hz * lat, z = lz - hz * back - hx * lat;
        const y = f.alt + Math.sin(t * 0.9 + k * 1.7) * 1.2 + row * 0.4;
        dum.position.set(x, y, z); dum.rotation.set(Math.sin(t * 7 + k * 2.1) * 0.45, yaw, 0); // qanot qoqish — oldinga o'q atrofida tebranish
        dum.scale.setScalar(1.35); dum.updateMatrix(); birds.setMatrixAt(bi++, dum.matrix);
      }
    }
    birds.instanceMatrix.needsUpdate = true;
  };
  birdStep(0);

  // ---------- har kadr: halqalar kamera ortidan, qushlar parvozi, tegirmon qanoti; gfx=0 da uzoq qatlam va qushlar o'chadi
  const prevBR = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, rt) {
    if (prevBR) prevBR.call(this, renderer, sc, camera, rt);
    if (!camera || !camera.isPerspectiveCamera) return;
    const q = game.state && game.state.set ? game.state.set.gfx : 2;
    mGrp.position.set(camera.position.x, 0, camera.position.z);
    out.layers[2].visible = q > 0;
    const nk = 1 - 0.85 * (game.sky ? game.sky.night : 0); // tunda tizmalar qorayadi (oydin siluet)
    if (nk !== out._nk) { out._nk = nk; for (const l of out.layers) l.material.color.copy(l.userData.base).multiplyScalar(nk); }
    const t = game.time || 0;
    if (out.wings) out.wings.rotation.z = t * 0.5;
    const bVis = q > 0;
    if (birds.visible !== bVis) birds.visible = bVis;
    if (bVis && t !== out._bt) { out._bt = t; birdStep(t); }
  };
  return out;
}
