// Poyga poligoni: 1,8 km ulkan asfalt maydon — reja (places.js quradi) va 4 chellenj: drag, radar tezligi, skidpad drift, katta slalom
import { fmtTime } from './game.js';
import { Autopilot } from './physics.js';

// Maydon rejasi — terrain.js PLACES['poligon'] bilan bir markaz; mahalliy o'q: x — uzun tomon (g'arb→sharq), z — eni (musbat shimol)
export const POLIGON = {
  x: -400, z: -1940, yaw: 0.26, hl: 900, hw: 200, PY: 0.12, // pad markazi, Site burilishi, yarim o'lchamlar va asfalt qalinligi
  point: [800, -136], // [E] nuqtasi (ofis oldi, mahalliy)
  office: [824, -160], // ofis kulbasi
  drag: { z: -120, hw: 28, x0: -850, len: 1000, wall: 720 }, // drag-trassa: o'q chizig'i, yarim eni, start, masofa, oxirgi to'siq
  skid: { x: -420, z: 70, gap: 85, r: 30 }, // skidpad: ikki doira markazi x±gap, chizilgan halqa radiusi
  konus: { x: 340, z: 80, h: 100 }, // konus maydoni: 200×200 kvadrat markazi va yarim o'lchami
  slalom: { x0: 225, fin: 470, z: 80 }, // katta slalom: start, marra, o'q chizig'i
};
// Slalom konuslari (mahalliy): 9 ta, navbat bilan ikki tomondan o'tiladi
export const PG_CONES = Array.from({ length: 9 }, (q, i) => ({ x: 255 + i * 24, z: POLIGON.slalom.z, side: i % 2 ? -1 : 1 }));
const C0 = Math.cos(POLIGON.yaw), S0 = Math.sin(POLIGON.yaw);
export const pgWorld = (lx, lz) => [POLIGON.x + lx * C0 + lz * S0, POLIGON.z - lx * S0 + lz * C0];
export const pgLocal = (x, z) => { const dx = x - POLIGON.x, dz = z - POLIGON.z; return [dx * C0 - dz * S0, dx * S0 + dz * C0]; };
export const PG_AX = Math.PI / 2 + POLIGON.yaw; // mahalliy +x yo'nalishi (jahon yaw)

export function initPoligon(game) {
  const st = game.state, car = game.car, A = game.acts, L = POLIGON, PK = game.site.poligon;
  const D = { seen: 0, drag: {}, tops: {}, runs: 0 }; // drag — transport bo'yicha eng tez 1000 m (s), tops — transport bo'yicha radar rekordi (km/soat)
  if (!st.poligon || typeof st.poligon !== 'object') st.poligon = { ...D };
  for (const k in D) if (st.poligon[k] == null) st.poligon[k] = D[k];
  const S = st.poligon;
  const defs = [
    { id: 'pg1', type: 'drag', name: 'Drag: 1000 m', desc: "Start chizig'idan 1000 metrni eng qisqa vaqtda bosib o'ting — trassadan chiqmang. Yulduz chegaralari transportga qarab, har transportda o'z rekordingiz saqlanadi.", reward: 900, thr: [40, 32, 26] },
    { id: 'pg2', type: 'top', name: 'Eng yuqori tezlik', desc: "60 soniyada poligon radarida eng katta tezlikni qayd eting. Razgon uchun 1,8 km maydon sizniki — nitro ham hisobga o'tadi!", reward: 800, thr: [70, 95, 115] },
    { id: 'pg3', type: 'pdrift', name: 'Skidpad drift', desc: "30 soniyada skidpad doiralari atrofida imkon qadar ko'p drift ochkosi to'plang. Doiralardan uzoqlashsangiz ochko to'xtaydi.", thr: [500, 1300, 2400], secs: 30, reward: 700 },
    { id: 'pg4', type: 'slalom2', name: 'Katta slalom', desc: "9 konus orasidan navbat bilan (birinchisidan chap tomondan) o'tib, marragacha yetib boring. Konusga tegish va noto'g'ri tomondan o'tish — jarima soniyalar.", thr: [48, 38, 29], reward: 750 },
  ];
  for (const d of defs) { d.cat = 'poligon'; d.opt = {}; A.acts.push(d); A.byId[d.id] = d; }
  game.maxStars = A.acts.length * 3;

  // [E] nuqtasi va xarita: to'rtburchak kontur + nom
  const ept = pgWorld(L.point[0], L.point[1]);
  game.points.push({ x: ept[0], z: ept[1], kind: 'poligon', r: 7 });
  (game.mapExtra = game.mapExtra || []).push((c, P) => {
    const poly = (pts, fill, stroke, lw) => { c.beginPath(); pts.forEach((q, i) => { const w = pgWorld(q[0], q[1]); i ? c.lineTo(P(w[0]), P(w[1])) : c.moveTo(P(w[0]), P(w[1])); }); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); } };
    poly([[-L.hl, -L.hw], [L.hl, -L.hw], [L.hl, L.hw], [-L.hl, L.hw]], 'rgba(150,156,168,.55)', 'rgba(36,42,54,.95)', 2.5); // to'ldirilgan maydon + qora chet
    poly([[-884, -162], [746, -162], [746, -78], [-884, -78]], 'rgba(78,84,96,.85)'); // drag lentasi
    poly([[-620, -6], [-230, -6], [-230, 170], [-620, 170]], 'rgba(110,116,128,.7)'); // skidpad
    poly([[185, -16], [505, -16], [505, 192], [185, 192]], 'rgba(110,116,128,.7)'); // slalom
    c.font = '800 17px system-ui'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,14,24,.85)'; c.strokeText('Poligon', P(L.x), P(L.z) - 10); c.fillStyle = '#4fd2ff'; c.fillText('Poligon', P(L.x), P(L.z) - 10);
  });

  const M = (game.poligon = { defs, L, world: pgWorld, local: pgLocal, ax: PG_AX });
  // sinovlar uchun avtopilotlar: drag chizig'i, butun maydon bo'ylab, slalom darvozalari
  M.dragAp = (ms = 90) => { const pts = []; for (let x = L.drag.x0 - 10; x <= L.drag.x0 + L.drag.len + 80; x += 8) pts.push(pgWorld(x, L.drag.z)); return new Autopilot(pts, { maxSpeed: ms }); };
  M.topAp = (ms = 300) => { const pts = []; for (let x = -866; x <= 600; x += 10) pts.push(pgWorld(x, L.drag.z)); return new Autopilot(pts, { maxSpeed: ms }); }; // trassa bo'ylab (devorgacha yetmaydi)
  M.slalomAp = (ms = 11) => { const pts = [pgWorld(L.slalom.x0 - 12, L.slalom.z)]; for (const cn of PG_CONES) { pts.push(pgWorld(cn.x - 12, cn.z + cn.side * 2.2)); pts.push(pgWorld(cn.x, cn.z + cn.side * 4.4)); } pts.push(pgWorld(L.slalom.fin + 4, L.slalom.z), pgWorld(L.slalom.fin + 24, L.slalom.z)); return new Autopilot(pts, { maxSpeed: ms }); };
  const starsByTime = (t, thr) => (t <= thr[2] ? 3 : t <= thr[1] ? 2 : t <= thr[0] ? 1 : 0);
  // Drag uchun transportga mos vaqt bahosi: sodda model (torti kuchi, quvvat, havo qarshiligi) bilan 1000 m integrali
  const dragEst = () => {
    const m = car.mass, P = car.power, Fm = car.fMax, k = P / Math.pow(car.vTop, 3);
    let v = 0.5, x = 0, t = 0;
    while (x < L.drag.len && t < 200) { const F = Math.min(Fm, P / Math.max(v, 2.5)) - k * v * v; v += (F / m) * 0.05; x += v * 0.05; t += 0.05; }
    return t;
  };
  const skidC = pgWorld(L.skid.x, L.skid.z);
  const SM = game.site.smash;
  const restoreCones = () => { if (PK && PK.cones) for (const r of PK.cones) if (r) SM.show(r); };
  // svetofor panellari (places.js dagi MeshBasicMaterial'lar — chiroq emas)
  const tree = (a, b, c2) => { if (!PK || !PK.tree) return; const on = [[2.4, 0.5, 0.1], [2.4, 1.3, 0.15], [0.4, 2.3, 0.5]], off = [[0.1, 0.03, 0.01], [0.1, 0.06, 0.01], [0.02, 0.1, 0.03]]; [a, b, c2].forEach((q, i) => PK.tree[i].color.setRGB(...(q ? on[i] : off[i]))); };

  M.start = (e) => { if (typeof e === 'string') e = A.byId[e]; if (!e || e.cat !== 'poligon') return; game.startAct(e); if (game.act && game.act.def === e) setup(game.act); };
  function setup(a) {
    const e = a.def, mk = (a.pg = { pen: 0, hits: new Set(), gate: 0, max: 0, last: 0, out: 0 });
    if (e.id === 'pg1') { const est = dragEst(); e.thr = [+(est * 1.5 + 3).toFixed(1), +(est * 1.24 + 1.5).toFixed(1), +(est * 1.09 + 0.7).toFixed(1)]; a.limit = Math.round(e.thr[0] + 15); const w = pgWorld(L.drag.x0, L.drag.z); car.place(w[0], w[1], PG_AX); }
    else if (e.id === 'pg2') { const top = car.vTop * 3.6; e.thr = [Math.round(top * 0.55 / 5) * 5, Math.round(top * 0.72 / 5) * 5, Math.round(top * 0.88 / 5) * 5]; a.limit = 60; const w = pgWorld(-866, -100); car.place(w[0], w[1], PG_AX); }
    else if (e.id === 'pg3') { a.limit = e.secs; const w = pgWorld(L.skid.x, L.skid.z - 55); car.place(w[0], w[1], PG_AX); }
    else { restoreCones(); a.limit = 90; const w = pgWorld(L.slalom.x0, L.slalom.z); car.place(w[0], w[1], PG_AX); }
    game.prevP = car.p.slice(); game.cam.snap();
    a.state = 'count'; a.count3 = 2.6; a.t = 0; S.runs++;
  }
  const fail = (why) => game.endAct(false, why);

  // endAct o'rami: vaqt tugashi pg2/pg3 uchun mag'lubiyat emas — natija bo'yicha yulduz
  const ea = game.endAct;
  game.endAct = (ok, why, stars = 0, info = '', ...rest) => {
    const Act = game.act;
    if (Act && Act.def.cat === 'poligon' && Act.pg && !ok && why === 'time') {
      const e = Act.def, vid = st.veh.cur;
      if (e.id === 'pg2') { const v = Math.round(Act.pg.max || 0); const s = game.starsByScore(v, e.thr); if (v > 20 && (!S.tops[vid] || v > S.tops[vid])) S.tops[vid] = v; if (!st.best.pg2 || v > st.best.pg2) st.best.pg2 = v; tree(0, 0, 0); return ea(s > 0, s > 0 ? 'done' : 'low', s, `Radar: ${v} km/soat`, ...rest); }
      if (e.id === 'pg3') { const sc = Math.round(Act.score || 0); const s = game.starsByScore(sc, e.thr); if (!st.best.pg3 || sc > st.best.pg3) st.best.pg3 = sc; return ea(s > 0, s > 0 ? 'done' : 'low', s, `Ochko: ${sc}`, ...rest); }
    }
    if (Act && Act.def.cat === 'poligon') tree(0, 0, 0);
    return ea(ok, why, stars, info, ...rest);
  };

  // har kadr: chellenj mantig'i va birinchi tashrif yo'l-yo'rig'i
  let firstT = 0;
  game.hooks.push((dt) => {
    if (game.mode !== 'play' && game.mode !== 'ui') return;
    firstT += dt;
    if (!S.seen && firstT > 4 && game.mode === 'play') {
      const pp = game.player.onFoot ? game.player.p : car.p; const lq = pgLocal(pp[0], pp[2]);
      if (Math.abs(lq[0]) < L.hl + 60 && Math.abs(lq[1]) < L.hw + 60) { S.seen = 1; game.banner('Poyga poligoni', "1,8 km ulkan asfalt! Ofis yonidagi [E] orqali 4 chellenj: drag, radar tezligi, skidpad drift va katta slalom.", 'start'); game.audio.sfx('check'); game.save(); }
    }
    const a = game.act;
    if (!a || a.def.cat !== 'poligon') return;
    if (!a.pg) setup(a); // ⌫ / «Qayta urinish» orqali kelganda ham joylashtiriladi
    const e = a.def, mk = a.pg;
    if (a.state === 'count') { const n = Math.ceil(a.count3 - 0.2); tree(n >= 1, n >= 1 && n <= 2, n <= 0); return; }
    if (a.t < 1.2) tree(0, 0, 1); else if (a.t < 1.35) tree(0, 0, 0); // startda yashil yonib o'chadi
    const p = car.p, sp = car.speed, kmh = sp * 3.6, [lx, lz] = pgLocal(p[0], p[2]);
    const penLn = mk.pen ? `Jarima: +${mk.pen} s` : '';
    if (e.id === 'pg1') {
      const d = lx - L.drag.x0;
      if (Math.abs(lz - L.drag.z) > 46 || lx < L.drag.x0 - 60) return fail('left');
      mk.max = Math.max(mk.max, kmh);
      if (d >= L.drag.len) {
        const tt = +a.t.toFixed(2), s = starsByTime(tt, e.thr), vid = st.veh.cur;
        if (!st.best.pg1 || tt < st.best.pg1) st.best.pg1 = tt;
        const rec = !S.drag[vid] || tt < S.drag[vid]; if (rec) S.drag[vid] = tt;
        game.endAct(s > 0, s > 0 ? 'done' : 'slow', s, `Vaqt: ${fmtTime(tt)} · marrada ${Math.round(kmh)} km/soat${rec ? ' · transport rekordi!' : ''}`); return;
      }
      a.lines = [`Masofa: ${Math.max(0, Math.round(d))}/${L.drag.len} m`, `Tezlik: ${Math.round(kmh)} km/soat`, `★ ${e.thr[0]} s · ★★ ${e.thr[1]} s · ★★★ ${e.thr[2]} s`];
    } else if (e.id === 'pg2') {
      const inPad = Math.abs(lx) < L.hl + 15 && Math.abs(lz) < L.hw + 15;
      if (inPad && kmh > mk.max) mk.max = kmh;
      a.lines = [`Radar: ${Math.round(mk.max)} km/soat`, `Hozir: ${Math.round(kmh)} km/soat${inPad ? '' : ' (maydondan tashqarida — hisoblanmaydi)'}`, `★ ${e.thr[0]} · ★★ ${e.thr[1]} · ★★★ ${e.thr[2]} km/soat`];
    } else if (e.id === 'pg3') {
      const dS = Math.hypot(p[0] - skidC[0], p[2] - skidC[1]);
      if (dS < 150) {
        const sa = Math.abs(car.slipAng || 0) * 57.3;
        if (sa > 14 && sp > 7 && car.onGround >= 2) { a.combo = Math.min(5, a.combo + dt * 0.5); a.score += sa * sp * dt * 0.35 * a.combo; a.drifting = true; } else { a.drifting = false; a.combo = Math.max(1, a.combo - dt * 1.5); }
        mk.out = 0;
      } else { a.drifting = false; a.combo = 1; if (!mk.out) { mk.out = 1; game.toast('Skidpad doiralariga qayting — ochko faqat shu yerda', 'bad'); } }
      a.lines = [`Ochko: ${Math.round(a.score)}`, `Kombo: x${a.combo.toFixed(1)}${dS >= 150 ? ' · doiralardan uzoqdasiz!' : ''}`, `★ ${e.thr[0]} · ★★ ${e.thr[1]} · ★★★ ${e.thr[2]}`];
    } else if (e.id === 'pg4') {
      if (Math.abs(lz - L.slalom.z) > 115 || lx < L.slalom.x0 - 50 || lx > L.slalom.fin + 90) return fail('left');
      const refs = PK && PK.cones;
      if (refs) for (const r of refs) if (r && !r.alive && !mk.hits.has(r)) { mk.hits.add(r); mk.pen += 3; game.toast('Konusga tegdingiz! +3 soniya jarima', 'bad'); }
      const cn = PG_CONES[mk.gate];
      if (cn && lx - cn.x > 0) {
        if (!((lz - cn.z) * cn.side > 0.3)) { mk.pen += 4; game.toast("Noto'g'ri tomondan o'tdingiz! +4 s", 'bad'); } else game.audio.sfx('check');
        mk.gate++;
      }
      if (mk.gate >= PG_CONES.length && lx > L.slalom.fin && Math.abs(sp) < 16) {
        const total = +(a.t + mk.pen).toFixed(2), s = starsByTime(total, e.thr);
        if (!st.best.pg4 || total < st.best.pg4) st.best.pg4 = total;
        game.endAct(s > 0, s > 0 ? 'done' : 'slow', s, `Vaqt: ${fmtTime(total)} (jarima +${mk.pen} s)`); return;
      }
      a.lines = [`Darvoza: ${Math.min(mk.gate, PG_CONES.length)}/${PG_CONES.length}`, penLn, `★ ${e.thr[0]} s · ★★ ${e.thr[1]} s · ★★★ ${e.thr[2]} s`];
    }
  });

  // --- «Poyga poligoni» oynasi ---
  const attach = (ui) => {
    ui.s_poligon = function (w, d, btn, x) {
      x();
      const el2 = (cls, html) => { const q = document.createElement('div'); q.className = cls; q.innerHTML = html; return q; };
      w.innerHTML = `<h1>Poyga poligoni <small>drag · radar · skidpad · slalom</small></h1>
        <p class="sub">1,8 km uzun, 400 m keng tep-tekis asfalt — 300+ km/soat uchun joy yetarli. Rekordlar har transport uchun alohida saqlanadi.</p>`;
      const cards = el2('cards', '');
      const unit = { pg1: ' s', pg2: ' km/soat', pg3: ' ochko', pg4: ' s' };
      for (const e of defs) {
        const s = st.stars[e.id] || 0, b = st.best[e.id];
        const c = el2('card', `<h4><span class="tag poligon">Poligon</span>${e.name}</h4><p>${e.desc}</p><div class="meta"><span>💰 ${e.reward} so'm</span><span class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span></div>${b != null ? `<div class="meta"><span>Rekord: ${e.id === 'pg1' || e.id === 'pg4' ? fmtTime(+b) : b}${e.id === 'pg1' || e.id === 'pg4' ? '' : unit[e.id]}</span></div>` : ''}`);
        const bb = document.createElement('button'); bb.textContent = s ? 'Qayta urinish' : 'Boshlash'; bb.onclick = () => { game.audio.sfx('click'); this.close(); M.start(e); }; c.appendChild(bb);
        cards.appendChild(c);
      }
      w.appendChild(cards);
      // rekordlar taxtasi: transport bo'yicha drag va radar
      const ids = [...new Set([...Object.keys(S.drag), ...Object.keys(S.tops)])];
      if (ids.length) {
        ids.sort((a1, b1) => (S.tops[b1] || 0) - (S.tops[a1] || 0));
        const nm = (id) => (game.vehById[id] ? game.vehById[id].name : id);
        w.appendChild(el2('', `<h4 style="margin:14px 0 6px">🏁 Rekordlar taxtasi</h4>${ids.map((id) => `<div class="stat"><span>${nm(id)}</span><b>${S.drag[id] ? 'Drag ' + fmtTime(S.drag[id]) : ''}${S.drag[id] && S.tops[id] ? ' · ' : ''}${S.tops[id] ? S.tops[id] + ' km/soat' : ''}</b></div>`).join('')}`));
      }
    };
  };
  let uiOk = false;
  game.hooks.push(() => { if (!uiOk && game.ui) { uiOk = true; attach(game.ui); } });
}
