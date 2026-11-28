// Avtodrom: yopiq halqa poyga treki (o'tloq tekisligida) — reja (places.js quradi) va «Avtodrom poygasi» chellenjlari
import { catmullRom, resample } from './util.js';
import { estimateTime, pathLen } from './acts.js';
import { Autopilot } from './physics.js';
import { fmtTime } from './game.js';

// Maydon rejasi — terrain.js PLACES['avtodrom'] bilan bir markaz; hamma o'lchov mahalliy metr
export const AVTODROM = {
  x: 1000, z: 1300, r: 230, // pad markazi va radiusi
  W: 14, PY: 0.1, // trek eni va asfalt qalinligi (pad ustida)
  wallOff: 10.6, // tashqi to'siq devori markaziy chiziqdan
  gap: [14, 62], // devordagi kirish oralig'i (shimoliy to'g'ri chiziq, mahalliy x)
  point: [1032, 1468], // [E] nuqtasi (pit maydonchasi oldi) — jahon koordinatasi
  // «noxat» kontur: shimoliy start to'g'risi, sharqda keng burilish, o'rtada S-chikana, g'arbda uzun yoy
  CTRL: [[-60, 150], [60, 150], [140, 118], [168, 40], [122, -28], [58, -52], [52, -118], [20, -172], [-70, -166], [-148, -100], [-170, -8], [-136, 80]],
};
let _pts = null;
// Markaziy chiziq: yopiq halqa, ~4 m qadam, oxirgi nuqta = birinchi (mahalliy koordinatalar)
export function trackPts() {
  if (_pts) return _pts;
  const c = catmullRom(AVTODROM.CTRL, 4, true); c.push([c[0][0], c[0][1]]);
  const p = resample(c, 4);
  if (Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) < 2.5) p.pop();
  p.push([p[0][0], p[0][1]]); // aynan yopiladi
  _pts = p; return p;
}

export function initAvtodrom(game) {
  const st = game.state, car = game.car, A = game.acts, L = AVTODROM;
  const D = { seen: 0, lap: 0 }; // lap — eng tez aylana (soniya)
  if (!st.avtodrom || typeof st.avtodrom !== 'object') st.avtodrom = { ...D };
  for (const k in D) if (st.avtodrom[k] == null) st.avtodrom[k] = D[k];
  const S = st.avtodrom;
  const loop = trackPts().map((q) => [L.x + q[0], L.z + q[1]]); // jahon, yopiq
  const mk = (laps, rev) => { const one = rev ? loop.slice().reverse() : loop.slice(), pts = one.slice(); for (let l = 1; l < laps; l++) for (let i = 1; i < one.length; i++) pts.push(one[i]); return pts; };
  const lapLen = pathLen(loop), est = estimateTime(loop, 29, 7);
  const defs = [
    { id: 'ad1', name: 'Avtodrom: 1 aylana', desc: "Trek bo'ylab bitta tez aylana. Darvozalardan ketma-ket o'ting — asfalt, keblar va devorlar haqiqiy poygadagidek.", laps: 1, rev: false, reward: 900 },
    { id: 'ad2', name: 'Avtodrom: 3 aylana', desc: "To'liq poyga: 3 aylana, uch raqib bilan. Har aylana vaqti alohida ko'rsatiladi — bardoshingizni sinang.", laps: 3, rev: false, reward: 2200 },
    { id: 'ad3', name: 'Avtodrom: teskari', desc: "O'sha trek — teskari yo'nalishda. Burilishlar butunlay boshqacha o'qiladi, ehtiyot bo'ling!", laps: 1, rev: true, reward: 1100 },
  ];
  for (const d of defs) {
    Object.assign(d, { cat: 'avtodrom', type: 'race', route: {}, opt: {}, _p: mk(d.laps, d.rev) });
    d._len = pathLen(d._p); d._t = [est * 1.5 * d.laps, est * 1.22 * d.laps, est * 1.06 * d.laps];
    d.lapEnd = []; for (let l = 1; l <= d.laps; l++) d.lapEnd.push(l * (loop.length - 1));
    if (d.laps > 1) d.lines2 = (Act) => { const done = Act.lapTimes ? Act.lapTimes.length : 0; return [`Aylana: <b>${Math.min(d.laps, done + 1)}/${d.laps}</b> · ${fmtTime(Act.t - (Act.lapStart || 0))}`, S.lap ? `Eng tez aylana: ${fmtTime(S.lap)}` : '']; };
    A.acts.push(d); A.byId[d.id] = d;
  }
  game.maxStars = A.acts.length * 3;

  const M = (game.avtodrom = { defs, loop, lapLen, est });
  M.start = (e) => { if (typeof e === 'string') e = A.byId[e]; if (!e || e.cat !== 'avtodrom') return; game.startAct(e); };
  M.ap = (maxSpeed = 23, rev = false, laps = 1) => new Autopilot(mk(laps, rev).map((q) => [q[0], q[1]]), { maxSpeed }); // sinovlar uchun: trek bo'ylab avtopilot

  // [E] nuqtasi va xarita: belgi + trek konturi + nom
  game.points.push({ x: L.point[0], z: L.point[1], kind: 'avtodrom', r: 7 });
  (game.mapExtra = game.mapExtra || []).push((c, P) => {
    c.beginPath(); for (let i = 0; i < loop.length; i += 3) { const q = loop[i]; i ? c.lineTo(P(q[0]), P(q[1])) : c.moveTo(P(q[0]), P(q[1])); } c.closePath();
    c.lineWidth = 3.5; c.strokeStyle = 'rgba(40,46,58,.9)'; c.stroke();
    c.font = '800 15px system-ui'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,14,24,.85)'; c.strokeText('Avtodrom', P(L.x), P(L.z) + 5); c.fillStyle = '#ff6a9a'; c.fillText('Avtodrom', P(L.x), P(L.z) + 5);
  });

  // startAct o'rami: nazorat nuqtalari zichroq (~130 m) va aylana oxirlari aniq kiradi
  const sa = game.startAct;
  game.startAct = (a) => {
    const r = sa(a); const Act = game.act;
    if (Act && Act.def === a && a.cat === 'avtodrom') {
      const pts = a._p, cps = []; let acc = 0;
      for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= 130 && i < pts.length - 8 && !a.lapEnd.some((k) => i > k - 14 && i < k + 14)) { cps.push(i); acc = 0; } }
      for (const k of a.lapEnd) cps.push(k);
      Act.cps = [...new Set(cps)].sort((x, y) => x - y);
      Act.lapCp = a.lapEnd.map((k) => Act.cps.indexOf(k)); Act.lapStart = 0; Act.lapTimes = [];
    }
    return r;
  };
  // endAct o'rami: oxirgi aylana vaqti va eng tez aylana rekordi
  const ea = game.endAct;
  game.endAct = (ok, why, stars = 0, info = '', ...rest) => {
    const Act = game.act;
    if (Act && Act.def.cat === 'avtodrom' && why !== 'cancel' && Act.lapTimes) {
      if (Act.cps && Act.cpi >= Act.cps.length) {
        Act.lapTimes.push(Act.t - Act.lapStart);
        const fl = Math.min(...Act.lapTimes);
        if (!S.lap || fl < S.lap) S.lap = +fl.toFixed(2);
        if (Act.def.laps > 1) info += ` · eng tez aylana ${fmtTime(fl)}`;
      }
    }
    return ea(ok, why, stars, info, ...rest);
  };

  // har kadr: aylana vaqtlari va birinchi tashrif yo'l-yo'rig'i
  let firstT = 0;
  game.hooks.push((dt) => {
    if (game.mode !== 'play' && game.mode !== 'ui') return;
    firstT += dt;
    if (!S.seen && firstT > 4 && game.mode === 'play') {
      const p = game.player.onFoot ? game.player.p : car.p;
      if (Math.hypot(p[0] - L.x, p[2] - L.z) < L.r + 70) { S.seen = 1; game.banner('Avtodrom', "Poyga treki! Pit maydonchasidagi [E] orqali 3 ta poygani boshlang: 1 aylana, 3 aylana va teskari yo'nalish.", 'start'); game.audio.sfx('check'); game.save(); }
    }
    const Act = game.act;
    if (!Act || Act.def.cat !== 'avtodrom' || !Act.lapCp || Act.state === 'count') return;
    const a = Act.def;
    while (Act.lapTimes.length < a.laps - 1 && Act.cpi > Act.lapCp[Act.lapTimes.length]) {
      const lt = Act.t - Act.lapStart; Act.lapStart = Act.t; Act.lapTimes.push(lt);
      const rec = !S.lap || lt < S.lap; if (rec) S.lap = +lt.toFixed(2);
      game.toast(`${Act.lapTimes.length}-aylana: ${fmtTime(lt)}${rec ? ' · eng tezi!' : ''} — yana ${a.laps - Act.lapTimes.length} aylana`, 'gold'); game.audio.sfx('check');
    }
  });

  // --- «Avtodrom» oynasi ---
  const attach = (ui) => {
    ui.s_avtodrom = function (w, d, btn, x) {
      x();
      const el2 = (cls, html) => { const q = document.createElement('div'); q.className = cls; q.innerHTML = html; return q; };
      w.innerHTML = `<h1>Avtodrom <small>halqa trek poygalari</small></h1>
        <p class="sub">Yopiq asfalt halqa: ${(lapLen / 1000).toFixed(1)} km, S-chikana va keng burilishlar. Uch raqib bilan poyga — devorlarga urilmang!${S.lap ? ` Eng tez aylanangiz: <b>${fmtTime(S.lap)}</b>.` : ''}</p>`;
      const cards = el2('cards', '');
      for (const e of defs) {
        const s = st.stars[e.id] || 0, b = st.best[e.id];
        const c = el2('card', `<h4><span class="tag race">Poyga</span>${e.name.replace('Avtodrom: ', '')}</h4><p>${e.desc}</p><div class="meta"><span>${e.laps} × ${(lapLen / 1000).toFixed(1)} km · oltin ${fmtTime(e._t[2])}</span><span>💰 ${e.reward} so'm</span></div><div class="meta"><span>${b != null ? 'Rekord: ' + fmtTime(+b) : ''}</span><span class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span></div>`);
        const bb = document.createElement('button'); bb.textContent = s ? 'Qayta poyga' : 'Boshlash'; bb.onclick = () => { game.audio.sfx('click'); this.close(); M.start(e); }; c.appendChild(bb);
        cards.appendChild(c);
      }
      w.appendChild(cards);
    };
  };
  let uiOk = false;
  game.hooks.push(() => { if (!uiOk && game.ui) { uiOk = true; attach(game.ui); } });
}
