// Avtomaktab: aerodrom yonidagi imtihon maydonchasi — 5 imtihon, yulduzlar va «Haydovchilik guvohnomasi»
import { clamp, angDiff } from './util.js';
import { fmtTime } from './game.js';

// Maydon rejasi (jahon koordinatalari) — places.js statik qurilish uchun ham, imtihon mantig'i uchun ham yagona manba
export const MAKTAB = {
  x: -1446, z: 55, hx: 114, hz: 19, // asfalt maydon markazi va yarim o'lchamlari (aerodrom tekisligi ichida, yo'ldan nari)
  point: [-1350, 61], // [E] nuqtasi (ofis oldi)
  office: [98, 14], // ofis kulbasi (Site mahalliy koordinatasi)
  rows: { r1: 60, r2: 51, r3: 42, r4: 69 }, // qator chiziqlari (z)
};
// Imtihonlar: slalom, aniq to'xtash, parallel to'xtash, tez tormozlash, orqaga ilonizi
const R = MAKTAB.rows;
export const EXAMS = [
  { id: 'mk1', type: 'slalom', name: 'Slalom', desc: "Konuslar orasidan navbat bilan aylanib o'ting: birinchisidan chap tomondan. Konusga tegish va noto'g'ri tomondan o'tish — jarima soniyalar.", reward: 500, sx: -1548, sz: R.r1, yaw: Math.PI / 2, fin: -1444, limit: 90, thr: [34, 26, 20], cones: Array.from({ length: 7 }, (q, i) => ({ x: -1532 + i * 12, z: R.r1, side: i % 2 ? -1 : 1 })) },
  { id: 'mk2', type: 'stop', name: "Aniq to'xtash", desc: "Oldinga haydab, belgilangan to'rtburchak ichida iloji boricha markazga to'g'rilab to'xtang.", reward: 400, sx: -1548, sz: R.r2, yaw: Math.PI / 2, box: { x: -1490, z: R.r2, hx: 2.8, hz: 1.4 }, limit: 60 },
  { id: 'mk3', type: 'park', name: "Parallel to'xtash", desc: "Ikki turgan mashina orasiga ORQAGA yurib kiring va tekis to'xtang. Mashinalarga urilmang!", reward: 700, sx: -1446, sz: 64, yaw: Math.PI / 2, cars: [[-1420, R.r4], [-1407, R.r4]], slot: { x: -1413.5, z: R.r4, hx: 4.2, hz: 1.3 }, limit: 150 },
  { id: 'mk4', type: 'brake', name: 'Tez tormozlash', desc: "Sariq belgigacha kamida 60 km/soat tezlik oling, so'ng qizil chiziqdan O'TMASDAN to'xtang.", reward: 450, sx: -1548, sz: R.r3, yaw: Math.PI / 2, mark: -1472, line: -1440, limit: 90 },
  { id: 'mk5', type: 'rslalom', name: 'Orqaga ilonizi', desc: "Konuslar orasidan ORQAGA yurib, navbat bilan aylanib o'ting. Oldinga yurib o'tilgan darvoza hisobga olinmaydi.", reward: 600, sx: -1352, sz: R.r2, yaw: Math.PI / 2, fin: -1420, limit: 150, thr: [55, 38, 27], cones: Array.from({ length: 5 }, (q, i) => ({ x: -1368 - i * 11, z: R.r2, side: i % 2 ? -1 : 1 })) },
];
export const LIC_BONUS = 5000;

export function initMaktab(game) {
  const st = game.state, car = game.car, A = game.acts, MK = game.site.maktab;
  // imtihonlar umumiy chellenj ro'yxatiga kiradi (pasport, yulduz hisobi, rekordlar o'zi ishlaydi)
  for (const e of EXAMS) { e.cat = 'maktab'; e.opt = {}; A.acts.push(e); A.byId[e.id] = e; }
  game.maxStars = A.acts.length * 3;
  const byType = { mk1: EXAMS[0], mk3: EXAMS[2] };
  // [E] nuqtasi va xarita belgisi
  game.points.push({ x: MAKTAB.point[0], z: MAKTAB.point[1], kind: 'maktab', r: 7 });
  (game.mapExtra = game.mapExtra || []).push((c, P) => {
    const px = P(MAKTAB.x), pz = P(MAKTAB.z);
    c.font = '800 15px system-ui'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,14,24,.85)'; c.strokeText('Avtomaktab', px, pz - 10); c.fillStyle = '#58d6b0'; c.fillText('Avtomaktab', px, pz - 10);
  });

  const M = (game.maktab = {});
  M.exams = EXAMS;
  M.licensed = () => !!(st.maktab && st.maktab.lic);
  M.passed = () => EXAMS.filter((e) => (st.stars[e.id] || 0) > 0).length;
  // imtihon konuslarini qayta tiklash (faqat shu imtihonniki — butun dunyoni emas)
  const SM = game.site.smash;
  const restoreRefs = (refs) => { if (!refs) return; for (const r of refs) if (r) SM.show(r); };
  const conesOf = (e) => (MK && MK.cones && MK.cones[e.id]) || null;

  // --- imtihonni boshlash ---
  M.start = (e) => { if (typeof e === 'string') e = A.byId[e]; if (!e || e.cat !== 'maktab') return; game.startAct(e); if (game.act && game.act.def === e) setup(game.act); };
  function setup(a) {
    const e = a.def, mk = (a.mk = { pen: 0, hits: new Set(), gate: 0, rev: 0, stopT: 0, phase: 0, touched: 0 });
    restoreRefs(conesOf(e));
    car.place(e.sx, e.sz, e.yaw); game.prevP = car.p.slice(); game.cam.snap();
    a.limit = e.limit; a.state = 'count'; a.count3 = 2.2; a.t = 0;
  }
  const fail = (why) => game.endAct(false, why);
  const finish = (s, info) => { game.endAct(s > 0, s > 0 ? 'done' : 'low', s, info); checkLicense(); };
  const starsByTime = (t, thr) => (t <= thr[2] ? 3 : t <= thr[1] ? 2 : t <= thr[0] ? 1 : 0);

  // --- har kadr: imtihon mantig'i ---
  let firstT = 0;
  game.hooks.push((dt) => {
    if (game.mode !== 'play' && game.mode !== 'ui') return;
    // birinchi kelganda qisqa yo'l-yo'riq
    firstT += dt;
    if (st.maktab && !st.maktab.seen && firstT > 4 && game.mode === 'play') {
      const p = game.player.onFoot ? game.player.p : car.p;
      if (Math.abs(p[0] - MAKTAB.x) < MAKTAB.hx + 30 && Math.abs(p[2] - MAKTAB.z) < MAKTAB.hz + 40) { st.maktab.seen = 1; game.banner('Avtomaktab', "Ofis yonidagi [E] orqali 5 imtihonni topshiring — guvohnoma va mukofot sizniki!", 'start'); game.audio.sfx('check'); game.save(); }
    }
    const a = game.act;
    if (!a || a.def.cat !== 'maktab') return;
    if (!a.mk) setup(a); // ⌫ / «Qayta urinish» orqali kelganda ham joylashtiriladi
    if (a.state === 'count') return;
    const e = a.def, mk = a.mk, p = car.p, kmh = car.speed * 3.6;
    // maydondan chiqib ketish
    if (Math.abs(p[0] - MAKTAB.x) > MAKTAB.hx + 8 || Math.abs(p[2] - MAKTAB.z) > MAKTAB.hz + 6) { fail('left'); return; }
    // konusga tegish — jarima
    const refs = conesOf(e);
    if (refs) for (const r of refs) if (r && !r.alive && !mk.hits.has(r)) { mk.hits.add(r); mk.pen += 3; game.toast('Konusga tegdingiz! +3 soniya jarima', 'bad'); }
    const penLn = `Jarima: +${mk.pen} s`;
    if (e.type === 'slalom' || e.type === 'rslalom') {
      const back = e.type === 'rslalom', dir = back ? -1 : 1;
      const cn = e.cones[mk.gate];
      if (cn && (p[0] - cn.x) * dir > 0) {
        const okSide = (p[2] - cn.z) * cn.side > 0.3, okDir = back ? car.fwd < -0.3 : true;
        if (!okSide) { mk.pen += 4; game.toast("Noto'g'ri tomondan o'tdingiz! +4 s", 'bad'); }
        else if (!okDir) { mk.pen += 4; game.toast("Orqaga yurib o'tish kerak! +4 s", 'bad'); }
        else game.audio.sfx('check');
        mk.gate++;
      }
      if (mk.gate >= e.cones.length && (p[0] - e.fin) * dir > 0 && Math.abs(car.speed) < 14) {
        const total = a.t + mk.pen, s = starsByTime(total, e.thr); if (!st.best[e.id] || total < st.best[e.id]) st.best[e.id] = +total.toFixed(2);
        finish(s, `Vaqt: ${fmtTime(total)} (jarima +${mk.pen} s)`); return;
      }
      a.lines = [`Darvoza: ${Math.min(mk.gate, e.cones.length)}/${e.cones.length}`, penLn, `★ ${e.thr[0]} s · ★★ ${e.thr[1]} s · ★★★ ${e.thr[2]} s`];
    } else if (e.type === 'stop') {
      const b = e.box, dx = p[0] - b.x, dz = p[2] - b.z;
      if (p[0] > e.sx + 15) { if (Math.abs(car.speed) < 0.4) mk.stopT += dt; else mk.stopT = 0; }
      if (mk.stopT > 0.8) {
        if (Math.abs(dx) < 2.2 && Math.abs(dz) < 1.0) { const s = Math.max(1, (Math.abs(dx) < 0.7 && Math.abs(dz) < 0.45 ? 3 : Math.abs(dx) < 1.4 && Math.abs(dz) < 0.8 ? 2 : 1) - (mk.pen > 0 ? 1 : 0)); const err = Math.hypot(dx, dz); if (!st.best[e.id] || err < st.best[e.id]) st.best[e.id] = +err.toFixed(2); finish(s, `Markazdan chetlanish: ${err.toFixed(2)} m`); } else fail('park');
        return;
      }
      a.lines = [`Belgigacha: ${Math.max(0, b.x - p[0]).toFixed(0)} m`, penLn];
    } else if (e.type === 'park') {
      const sl = e.slot, dx = p[0] - sl.x, dz = p[2] - sl.z;
      const dmg = game.damage.total - a.dmg0;
      if (dmg > 12) { fail('urilish'); return; }
      if (dmg > 0.5 && !mk.touched) { mk.touched = 1; game.toast('Turgan mashinaga tegib ketdingiz!', 'bad'); }
      if (car.fwd < -0.5 && Math.abs(dx) < 30) mk.rev = 1;
      const inSlot = Math.abs(dx) < 2.0 && Math.abs(dz) < 0.9;
      const align = Math.min(Math.abs(angDiff(car.yaw, Math.PI / 2)), Math.abs(angDiff(car.yaw, -Math.PI / 2)));
      if (inSlot && Math.abs(car.speed) < 0.4) mk.stopT += dt; else mk.stopT = 0;
      if (mk.stopT > 0.8) {
        if (!mk.rev) { game.toast('Joyga ORQAGA yurib kirish kerak — qayta urinib ko\'ring', 'bad'); mk.stopT = -3; }
        else if (align > 0.4) { game.toast('Qiyshiq turibsiz — tekislang', 'bad'); mk.stopT = -3; }
        else { let s = 3; if (mk.touched || mk.pen > 0) s--; if (align > 0.18 || Math.abs(dz) > 0.55) s--; s = Math.max(1, s); const err = Math.abs(dx); if (!st.best[e.id] || err < st.best[e.id]) st.best[e.id] = +err.toFixed(2); finish(s, `Og'ish: ${err.toFixed(2)} m · ${mk.touched ? 'tegib ketildi' : 'toza'}`); return; }
      }
      a.lines = [`Joygacha: ${Math.hypot(dx, dz).toFixed(1)} m`, mk.rev ? "Orqaga yurildi ✓" : 'Oldin o\'tib, ORQAGA kiring', penLn];
    } else if (e.type === 'brake') {
      const front = p[0] + Math.sin(car.yaw) * car.spec.len / 2;
      if (mk.phase === 0) {
        if (p[0] >= e.mark) { if (kmh < 60) { fail('tezlik'); } else { mk.phase = 1; game.audio.sfx('check'); game.toast('TORMOZ! Chiziqdan o\'tmang!', 'gold'); } return; }
        a.lines = [`Tezlik: ${Math.round(kmh)} km/soat (kamida 60)`, `Belgigacha: ${Math.max(0, e.mark - p[0]).toFixed(0)} m`];
      } else {
        if (front > e.line) { fail('chiziq'); return; }
        if (Math.abs(car.speed) < 0.4) mk.stopT += dt; else mk.stopT = 0;
        if (mk.stopT > 0.6) { const d = e.line - front; const s = d <= 2 ? 3 : d <= 5 ? 2 : 1; if (!st.best[e.id] || d < st.best[e.id]) st.best[e.id] = +d.toFixed(2); finish(s, `Chiziqqacha ${d.toFixed(2)} m qoldi`); return; }
        a.lines = [`Chiziqqacha: ${Math.max(0, e.line - front).toFixed(1)} m`, '★★★ — 2 m ichida to\'xtash'];
      }
    }
  });

  function checkLicense() {
    if (!st.maktab || st.maktab.lic || !EXAMS.every((e) => (st.stars[e.id] || 0) > 0)) return;
    st.maktab.lic = 1; game.addMoney(LIC_BONUS, 'Haydovchilik guvohnomasi'); st.xp += 150;
    game.banner('Haydovchilik guvohnomasi!', `Barcha imtihonlar topshirildi · +${LIC_BONUS} so'm. Guvohnoma pasportda ko'rinadi.`, 'gold');
    game.audio.sfx('win'); game.save();
  }

  // --- «Avtomaktab» oynasi ---
  const attach = (ui) => {
    ui.s_maktab = function (w, d, btn, x) {
      x();
      const lic = M.licensed(), n = M.passed();
      const el2 = (cls, html) => { const q = document.createElement('div'); q.className = cls; q.innerHTML = html; return q; };
      w.innerHTML = `<h1>Avtomaktab <small>haydash imtihonlari</small></h1>
        <p class="sub">${lic ? "🪪 Guvohnoma olingan! Rekordlarni yangilashda davom eting." : `5 imtihonning har birini kamida 1 yulduzga topshiring — «Haydovchilik guvohnomasi» va +${LIC_BONUS} so'm. Hozircha: ${n}/5.`} Konusga tegish — jarima.</p>`;
      const cards = el2('cards', '');
      for (const e of EXAMS) {
        const s = st.stars[e.id] || 0, b = st.best[e.id];
        const unit = e.type === 'slalom' || e.type === 'rslalom' ? ' s' : ' m';
        const c = el2('card', `<h4><span class="tag maktab">Imtihon</span>${e.name}</h4><p>${e.desc}</p><div class="meta"><span>💰 ${e.reward} so'm</span><span class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span></div>${b != null ? `<div class="meta"><span>Rekord: ${(+b).toFixed(e.type === 'slalom' || e.type === 'rslalom' ? 1 : 2)}${unit}</span></div>` : ''}`);
        const bb = document.createElement('button'); bb.textContent = s ? 'Qayta topshirish' : 'Boshlash'; bb.onclick = () => { game.audio.sfx('click'); this.close(); M.start(e); }; c.appendChild(bb);
        cards.appendChild(c);
      }
      w.appendChild(cards);
    };
  };
  let uiOk = false;
  game.hooks.push(() => { if (!uiOk && game.ui) { uiOk = true; attach(game.ui); } });
}
