// Aksessuarlar do'koni (bo'yoq ustaxonasining «Aksessuarlar» tabi): spoyler, naklejka (CanvasTexture), tungi neon va mayda bezaklar.
// Hammasi FAQAT vizual — fizikaga (aero, massa) ta'sir qilmaydi, chiroq qo'shilmaydi (neon — emissive panel + yerda additive dog').
// Saqlov: st.veh.acc[transport] = { sp, st, num, ne, dk } (taqilganlari), st.veh.accOwn[transport] = [sotib olingan idlar].
import * as THREE from 'three';
import { GB, MAT } from './geo.js';
import { vehById } from './vehicles.js';

export const SPOILERS = [
  { id: 'lip', name: 'Past lip', icon: '📏', cost: 900, d: "Yukxona chetida past, ozoda qanotcha" },
  { id: 'duck', name: 'Retro duck-tail', icon: '🦆', cost: 1400, d: "O'rdak dumi uslubidagi ko'tarilgan qanotcha" },
  { id: 'qanot', name: 'Baland qanot', icon: '🏁', cost: 2200, d: 'Ikki tirgakli katta poyga qanoti' },
];
export const STICKERS = [
  { id: 'olov', name: "Olov chizig'i", icon: '🔥', cost: 800, d: 'Old qanotdan eshik tomon olov tillari', dir: 1 },
  { id: 'raqam', name: 'Poyga raqami', icon: '🔢', cost: 600, d: "Eshikda doira ichida raqam — raqamni o'zingiz tanlaysiz", num: 1 },
  { id: 'qanotn', name: 'Qanot naqshi', icon: '🪽', cost: 700, d: 'Orqa qanotda patli naqsh', dir: 1 },
  { id: 'chiziq', name: 'Yon chiziqlar', icon: '〰', cost: 500, d: "Butun bo'ylama ikki sport chiziq" },
];
export const NEON_COST = 1800;
export const NEONS = [
  { id: 'kok', name: "Ko'k", hex: 0x35c8ff }, { id: 'siyoh', name: 'Binafsha', hex: 0x9a5aff },
  { id: 'yashil', name: 'Yashil', hex: 0x4aff8a }, { id: 'pushti', name: 'Pushti', hex: 0xff4ab8 },
];
export const DEKOR = [
  { id: 'ant', name: 'Qamchi antenna', icon: '📡', cost: 500, d: 'Orqa qanotda uzun egiluvchan antenna' },
  { id: 'bagaj', name: 'Tom bagaj panjarasi', icon: '🧳', cost: 1100, d: 'Tomda ikki relsli yuk panjarasi' },
  { id: 'oyinchoq', name: 'Talisman ayiqcha', icon: '🧸', cost: 400, d: "Yukxona ustida kichkina omad ayiqchasi" },
];
const SP = Object.fromEntries(SPOILERS.map((s) => [s.id, s])), ST = Object.fromEntries(STICKERS.map((s) => [s.id, s])), NE = Object.fromEntries(NEONS.map((s) => [s.id, s])), DK = Object.fromEntries(DEKOR.map((s) => [s.id, s]));
const COST = (id) => (SP[id] || ST[id] || DK[id] || {}).cost ?? (id === 'neon' ? NEON_COST : 0);
// mos kelish: spoyler faqat yengil mashinalarga; naklejka — tekis yonli kuzovlarga; neon — ikki g'ildiraklilardan boshqa hammaga
export const fitSp = (v) => v.cls === 'car';
export const fitSt = (v) => v.cls === 'car' || v.cls === 'van' || v.cls === 'jeep';
export const fitNe = (v) => !v.spec.bike;
export const fitDk = (v, id) => (id === 'oyinchoq' ? v.cls === 'car' : v.cls === 'car' || v.cls === 'van');
const hx = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
const som = (n) => Math.round(n).toLocaleString('ru-RU');

// ---------- naklejka teksturalari (hammasi kodda chiziladi, brend yo'q) ----------
const TEXC = {};
function stickerTex(id, num, dir) {
  const key = `${id}:${num | 0}:${dir}`; if (TEXC[key]) return TEXC[key];
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  if (dir < 0) { g.translate(512, 0); g.scale(-1, 1); } // o'ng tomonda naqsh orqaga qarasin (raqam oynaga solinmaydi — u dir'siz)
  if (id === 'olov') { // olov tillari: uch qatlam (qizil → to'q sariq → sariq)
    for (const [col, k] of [['#d8341f', 1], ['#ff7a1f', 0.78], ['#ffd23a', 0.52]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 230);
      for (let i = 0; i <= 6; i++) { const x = 30 + i * 72 * k, h = 95 + 60 * Math.sin(i * 2.1 + k * 5) * k; g.quadraticCurveTo(x - 30 * k, 236 - h * k, x, 232 - h * k * 0.55); g.quadraticCurveTo(x + 22 * k, 230 - h * k * 0.2, x + 40 * k, 228); }
      g.lineTo(520, 256); g.lineTo(0, 256); g.closePath(); g.fill();
    }
  } else if (id === 'raqam') { // poyga doirasi: oq doira, qora hoshiya, tanlangan raqam
    g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(256, 128, 108, 0, 7); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#17181c'; g.beginPath(); g.arc(256, 128, 103, 0, 7); g.stroke();
    g.fillStyle = '#17181c'; g.font = '800 118px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num | 0), 256, 136);
  } else if (id === 'qanotn') { // patli qanot naqshi
    g.strokeStyle = '#f4f2ea'; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) { g.lineWidth = 16 - i * 2.4; g.beginPath(); g.moveTo(470, 196 - i * 8); g.quadraticCurveTo(300 - i * 20, 150 - i * 26, 70 + i * 34, 36 + i * 24); g.stroke(); }
    g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(470, 196, 13, 0, 7); g.fill();
  } else { // 'chiziq' — ikki sport chiziq
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 92, 512, 30); g.fillRect(0, 136, 512, 14);
    g.fillStyle = 'rgba(23,24,28,.85)'; g.fillRect(0, 122, 512, 6);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return (TEXC[key] = t);
}
let NEON_TEX = null; // yerga tushadigan yumshoq dog' (radial gradient, oq — rang materialda)
function neonTex() {
  if (NEON_TEX) return NEON_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 6, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.55, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return (NEON_TEX = new THREE.CanvasTexture(c));
}

// ---------- kuzov o'lchovlari: body mesh cho'qqilaridan (har transport shakliga mos) ----------
function bodyInfo(m, v) {
  if (m._aksBB) return m._aksBB;
  const s = v.spec, by = s.clr - s.com, ty = s.hgt - s.com, P = m.body && m.body.geometry && m.body.geometry.attributes.position;
  const o = { by, ty, hw: s.wid / 2, hl: s.len / 2, deckY: ty - 0.12, deckZ: -s.len / 2 + 0.2, roofY: ty, roofZ0: -0.8, roofZ1: 0.4, P: null };
  if (P) { const a = P.array, n = P.count; let zMin = 1e9, yMax = -1e9, xMax = 0;
    for (let i = 0; i < n; i++) { const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2]; if (z < zMin) zMin = z; if (y > yMax) yMax = y; if (Math.abs(x) > xMax) xMax = Math.abs(x); }
    // orqa pastki qism (yukxona usti): orqa 18% bo'lagidagi eng baland nuqta; tom chetlari — eng baland 6 sm qatlam
    let dy = -1e9, rz0 = 1e9, rz1 = -1e9;
    for (let i = 0; i < n; i++) { const y = a[i * 3 + 1], z = a[i * 3 + 2]; if (z < zMin + (o.hl * 2) * 0.1 && y > dy) dy = y; if (y > yMax - 0.06) { if (z < rz0) rz0 = z; if (z > rz1) rz1 = z; } }
    o.by = Math.min(by, yMax - s.hgt + s.clr); o.ty = yMax; o.hw = xMax; o.deckY = dy > -1e8 ? dy : yMax - 0.12; o.deckZ = zMin; o.roofY = yMax; o.roofZ0 = rz0; o.roofZ1 = rz1; o.P = P;
  }
  return (m._aksBB = o);
}
// yon yuza kengligi z bo'yicha (naklejka kuzovga yopishsin): belgilangan balandlik oralig'ida eng chetki |x|
function sideX(bi, z, y0, y1) {
  const P = bi.P; if (!P) return bi.hw;
  const a = P.array, n = P.count; let best = 0;
  for (let w = 0.14; w < 0.75; w += 0.18) { for (let i = 0; i < n; i++) { const x = Math.abs(a[i * 3]), y = a[i * 3 + 1], zz = a[i * 3 + 2]; if (Math.abs(zz - z) < w && y > y0 && y < y1 && x > best) best = x; } if (best > 0.2) break; }
  return best || bi.hw;
}

export function initAks(game) {
  const st = game.state, V = st.veh;
  for (const k of ['acc', 'accOwn']) if (!V[k] || typeof V[k] !== 'object') V[k] = {}; // eski saqlov
  const A = (game.aks = { SPOILERS, STICKERS, NEONS, DEKOR, draft: null, tab: 0 });
  const toast = (m, k) => game.toast(m, k);
  const cfg = (id = V.cur) => { const c = V.acc[id]; return { sp: c && c.sp || null, st: c && c.st || null, num: c && c.num != null ? c.num : 7, ne: c && c.ne || null, dk: c && c.dk ? c.dk.slice() : [] }; };
  const own = (id = V.cur) => V.accOwn[id] || (V.accOwn[id] = []);
  A.cfg = cfg;

  // ---------- modelga qurish: konfiguratsiya o'zgarganda eski guruh olib tashlanib yangidan yig'iladi ----------
  function build(m, vid, c) {
    const v = vehById[vid], sig = [vid, c.sp, c.st, c.num, c.ne, c.dk.join('+')].join('|');
    if (m._aksSig === sig) return; m._aksSig = sig;
    if (m._aks) { m.tilt.remove(m._aks); m._aks.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
    if (m._aksBlob) { m.root.remove(m._aksBlob); m._aksBlob.geometry.dispose(); m._aksBlob.material.dispose(); m._aksBlob = null; }
    m._aks = null; m._aksNeon = null;
    const grp = new THREE.Group(); const bi = bodyInfo(m, v);
    const g = new GB(77); g.jit = 0;
    // spoyler (faqat vizual, fizikaga ta'siri YO'Q)
    if (c.sp && fitSp(v)) {
      const w = bi.hw * 1.9, y = bi.deckY, z = bi.deckZ + 0.14; g.color(0x202126);
      if (c.sp === 'lip') { g.push().translate(0, y + 0.015, z + 0.1).rotX(-0.1); g.box(0, 0.02, 0, w * 0.92, 0.035, 0.24); g.pop(); }
      else if (c.sp === 'duck') { g.push().translate(0, y + 0.03, z + 0.12).rotX(-0.32); g.box(0, 0.05, 0, w * 0.9, 0.04, 0.34); g.pop(); for (const sx of [-1, 1]) g.box(sx * w * 0.36, y + 0.03, z + 0.14, 0.05, 0.06, 0.2); }
      else { const h = 0.34; for (const sx of [-1, 1]) g.box(sx * w * 0.33, y + h / 2, z + 0.06, 0.05, h, 0.16); // baland qanot: tirgaklar, plank, chet plastinalar
        g.push().translate(0, y + h, z + 0.04).rotX(-0.16); g.box(0, 0.03, 0, w, 0.045, 0.3); g.color(0xd8341f); for (const sx of [-1, 1]) g.box(sx * w / 2, 0.06, 0, 0.03, 0.15, 0.32); g.pop(); }
    }
    // bezaklar
    if (c.dk.includes('ant') && fitDk(v, 'ant')) { const x = -bi.hw * 0.72, z = bi.deckZ + 0.3, y = bi.deckY; g.color(0x18191c); g.push().translate(x, y, z).rotX(0.22); g.cyl(5, 0.016, 0.004, 0, 0.95); g.pop(); g.box(x, y + 0.015, z, 0.05, 0.03, 0.05); }
    if (c.dk.includes('bagaj') && fitDk(v, 'bagaj')) { const y = bi.roofY, z0 = bi.roofZ0 + 0.12, z1 = bi.roofZ1 - 0.12, w = bi.hw * 0.72; g.color(0x26272c);
      if (z1 - z0 > 0.5) { for (const sx of [-1, 1]) { g.box(sx * w, y + 0.1, (z0 + z1) / 2, 0.035, 0.035, z1 - z0); for (const z of [z0 + 0.06, z1 - 0.06]) g.box(sx * w, y + 0.045, z, 0.03, 0.09, 0.03); }
        const N = Math.max(2, Math.round((z1 - z0) / 0.5)); for (let i = 0; i <= N; i++) g.box(0, y + 0.085, z0 + (z1 - z0) * (i / N), w * 2, 0.025, 0.03); } }
    if (c.dk.includes('oyinchoq') && fitDk(v, 'oyinchoq')) { const y = bi.deckY, z = bi.deckZ + 0.42; g.push().translate(bi.hw * 0.4, y, z).rotY(2.6); // omad ayiqchasi (yukxona ustida)
      g.color(0x9a6a3a); g.box(0, 0.07, 0, 0.1, 0.12, 0.08); g.box(0, 0.17, 0, 0.09, 0.08, 0.075); for (const sx of [-1, 1]) { g.box(sx * 0.04, 0.215, 0, 0.03, 0.03, 0.03); g.box(sx * 0.055, 0.1, 0, 0.025, 0.06, 0.025); g.box(sx * 0.03, 0.015, 0.01, 0.03, 0.03, 0.05); }
      g.color(0xd8c8a0); g.box(0, 0.155, 0.032, 0.045, 0.035, 0.015); g.color(0x17181c); g.box(0, 0.185, 0.038, 0.016, 0.014, 0.006); g.pop(); }
    const built = g.build();
    if (built.attributes.position.count) { const mesh = new THREE.Mesh(built, MAT.flat); mesh.castShadow = true; grp.add(mesh); } else built.dispose();
    // naklejka: yon yuzaga yopishgan lenta (kuzov kengligi z bo'yicha o'lchab boriladi)
    if (c.st && fitSt(v)) {
      const d = ST[c.st], H = bi.ty - bi.by, tex1 = stickerTex(c.st, c.num, 1), tex2 = d.dir ? stickerTex(c.st, c.num, -1) : tex1;
      let z0, z1, yc, h; // old +Z: z1 — oldingi chet
      if (c.st === 'raqam') { h = Math.min(0.62, H * 0.5); z0 = -h; z1 = h; yc = bi.by + H * 0.45; }
      else if (c.st === 'chiziq') { h = H * 0.2; z0 = bi.deckZ + 0.25; z1 = bi.hl - 0.3; yc = bi.by + H * 0.52; }
      else if (c.st === 'qanotn') { h = H * 0.42; z0 = bi.deckZ + 0.2; z1 = 0.4; yc = bi.by + H * 0.5; }
      else { h = H * 0.34; z0 = -0.5; z1 = bi.hl - 0.35; yc = bi.by + H * 0.4; }
      for (const side of [1, -1]) {
        const NZ = 12, pos = [], uv = [], idx = [], nrm = [];
        for (let i = 0; i <= NZ; i++) { const f = i / NZ, z = z1 + (z0 - z1) * f, x = (sideX(bi, z, yc - h, yc + h * 0.6) + 0.03) * side;
          for (const [yy, vv] of [[yc - h / 2, 0], [yc + h / 2, 1]]) { pos.push(x, yy, z); nrm.push(side, 0, 0); uv.push(side > 0 ? f : 1 - f, vv); } }
        for (let i = 0; i < NZ; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx);
        grp.add(new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ map: side > 0 ? tex1 : tex2, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));
      }
    }
    // neon: kuzov ostida emissive panel (chiroq EMAS) + yerda yumshoq rangli dog' (additive)
    if (c.ne && fitNe(v)) {
      const hex = (NE[c.ne] || NEONS[0]).hex;
      const pan = new THREE.Mesh(new THREE.BoxGeometry(bi.hw * 1.5, 0.025, bi.hl * 1.3), new THREE.MeshBasicMaterial({ color: hex, fog: false })); pan.position.y = bi.by + 0.02; grp.add(pan);
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(bi.hw * 2 + 1.6, bi.hl * 2 + 0.6).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: neonTex(), color: hex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      blob.position.y = -v.spec.com + 0.07; blob.renderOrder = 2; m.root.add(blob); m._aksBlob = blob;
      m._aksNeon = [pan, blob]; pan.visible = blob.visible = false; // kechasi ilgak yoqadi
    }
    if (grp.children.length) { m.tilt.add(grp); m._aks = grp; }
  }
  A.build = build;
  A.apply = (m = game.carModel, vid = V.cur) => build(m, vid, A.draft && vid === V.cur && game.ui && game.ui.screenName === 'boyoq' ? A.draft : cfg(vid));
  const sv0 = game.setVehicle; game.setVehicle = (id, keep) => { sv0(id, keep); A.apply(game.carModel, V.cur); };
  A.apply();
  // kechasi neon avtomatik yonadi, kunduzi o'chadi (yomg'irli qorong'u havoda ham yonadi); oyna yopilsa to'lanmagan namuna bekor
  game.hooks.push(() => {
    if (A.draft && !(game.ui && game.ui.screenName === 'boyoq')) A.revert();
    const m = game.carModel; if (!m || !m._aksNeon) return; const on = (game.sky && game.sky.night > 0.35) || game.wxDark; for (const o of m._aksNeon) o.visible = !!on;
  });

  // ---------- do'kon mantig'i: namuna (draft) mashinada jonli ko'rinadi, «To'lash» sotib oladi ----------
  const D = () => A.draft || (A.draft = cfg());
  A.revert = () => { if (!A.draft) return; A.draft = null; A.apply(); };
  A.cost = (d) => { const o = own(); let c = 0; const need = []; if (d.sp) need.push(d.sp); if (d.st) need.push(d.st); if (d.ne) need.push('neon'); for (const k of d.dk) need.push(k);
    for (const k of need) if (!o.includes(k)) c += COST(k); return c; };
  A.set = (k, val) => { const d = D(); if (k === 'dk') { const i = d.dk.indexOf(val); if (i >= 0) d.dk.splice(i, 1); else d.dk.push(val); } else d[k] = val; A.apply(); return d; };
  A.pay = () => { const d = A.draft; if (!d) return false; const c = A.cost(d); if (c > st.money) { toast('Pul yetarli emas', 'bad'); return false; }
    const o = own(); for (const k of [d.sp, d.st, d.ne ? 'neon' : null, ...d.dk]) if (k && !o.includes(k)) o.push(k);
    if (c > 0) { game.addMoney(-c, 'Aksessuarlar'); game.audio.sfx('buy'); game.banner('Yangi aksessuarlar!', vehById[V.cur].name, 'gold'); } else game.audio.sfx('repair');
    V.acc[V.cur] = { sp: d.sp, st: d.st, num: d.num | 0, ne: d.ne, dk: d.dk.slice() }; A.draft = null; A.apply(); game.save(); return true; };

  // ---------- tab HTML (boyoq.js oynasi chaqiradi) ----------
  const price = (id) => (own().includes(id) ? `<small style="color:var(--good)">✓ sizniki</small>` : `<small>${som(COST(id))} so'm</small>`);
  A.html = () => {
    const v = vehById[V.cur], d = A.draft || cfg(), c = A.cost(d);
    const row = (list, key, val, fit, extra = '') => `<div class="bq-fin ak">` + `<button data-a="a${key}:-" class="${val ? 'sec' : ''}">✕ Yo'q<small>bepul</small></button>` +
      list.map((s) => `<button data-a="a${key}:${s.id}" class="${val === s.id ? '' : 'sec'}" ${fit ? '' : 'disabled'} title="${s.d}">${s.icon} ${s.name}${price(s.id)}</button>`).join('') + `</div>${extra}`;
    let h = `<h4 class="lbl">Spoyler</h4>`;
    h += fitSp(v) ? row(SPOILERS, 'sp', d.sp, true) : `<p class="sub">⛔ ${v.name} uchun spoyler mos emas (faqat yengil mashinalarga).</p>`;
    h += `<h4 class="lbl">Naklejka <small>(ikki yonga)</small></h4>`;
    h += fitSt(v) ? row(STICKERS, 'st', d.st, true, d.st === 'raqam' ? `<div class="ak-num"><span>Poyga raqami (0–99):</span><button data-a="anum:-1" class="sec">−</button><b>${d.num | 0}</b><button data-a="anum:1" class="sec">+</button></div>` : '')
      : `<p class="sub">⛔ ${v.name} yoniga naklejka yopishtirib bo'lmaydi.</p>`;
    h += `<h4 class="lbl">Neon ost yoritgich <small>(${som(NEON_COST)} so'm · kechasi o'zi yonadi)</small></h4>`;
    h += fitNe(v) ? `<div class="bq-pal small ak-ne"><div class="bq-sw none${d.ne == null ? ' sel' : ''}" data-a="ane:-" title="Neonsiz">✕</div>${NEONS.map((n) => `<div class="bq-sw${d.ne === n.id ? ' sel' : ''}" data-a="ane:${n.id}" title="${n.name}" style="background:${hx(n.hex)}"></div>`).join('')}${own().includes('neon') ? `<small style="align-self:center;color:var(--good)">✓ sizniki — rang bepul</small>` : ''}</div>`
      : `<p class="sub">⛔ Ikki g'ildiraklida neon o'rnatilmaydi.</p>`;
    h += `<h4 class="lbl">Bezaklar</h4><div class="bq-fin ak">` + DEKOR.map((s) => `<button data-a="adk:${s.id}" class="${d.dk.includes(s.id) ? '' : 'sec'}" ${fitDk(v, s.id) ? '' : 'disabled'} title="${s.d}">${s.icon} ${s.name}${fitDk(v, s.id) ? price(s.id) : '<small>mos emas</small>'}</button>`).join('') + `</div>`;
    h += `<div class="bq-sum"><span>${v.name}: ${[d.sp && SP[d.sp].name, d.st && (ST[d.st].name + (d.st === 'raqam' ? ' №' + (d.num | 0) : '')), d.ne && 'Neon ' + NE[d.ne].name.toLowerCase(), ...d.dk.map((k) => DK[k].name)].filter(Boolean).join(' · ') || 'aksessuarsiz'}</span><span>Jami: <b>${som(c)} so'm</b></span></div>`;
    return h;
  };
  A.payLabel = () => { const c = A.cost(A.draft || cfg()); return c ? `To'lash va saqlash — ${som(c)} so'm` : 'Saqlash'; };
  A.canPay = () => !!A.draft && A.cost(A.draft) <= st.money;
  A.on = (render) => ({
    asp: (id) => { A.set('sp', id === '-' ? null : id); render(); }, ast: (id) => { A.set('st', id === '-' ? null : id); render(); },
    ane: (id) => { A.set('ne', id === '-' ? null : id); render(); }, adk: (id) => { A.set('dk', id); render(); },
    anum: (k) => { const d = D(); d.num = Math.max(0, Math.min(99, (d.num | 0) + +k)); A.apply(); render(); },
  });
  return A;
}
