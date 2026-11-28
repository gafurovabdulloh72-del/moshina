// Haydash yordamchilari (kiritish/UI qatlami, fizikaga tegilmaydi): kruiz-kontrol [K], ag'darilganda o'nglash taklifi, radar ogohlantirishi, GPS burilish strelkasi, orqaga yurishda orqaga qarash kamerasi, sensor rul sezgirligi
import { clamp, angDiff } from './util.js';

export function initHaydash(game) {
  const HD = (game.haydash = {});
  const car = game.car, set = game.state.set, hud = game.ui.hud;
  const mk = (id, cls) => { const e = document.createElement('div'); e.id = id; if (cls) e.className = cls; e.style.display = 'none'; hud.appendChild(e); return e; };
  const cruiseEl = mk('cruise', 'panel'), turnEl = mk('turnhint'), rollEl = mk('rollhint', 'panel');
  rollEl.innerHTML = `<b>Transport ag'darildi!</b><span><kbd>R</kbd> — o'nglash va yo'lga qaytish</span>`;
  rollEl.style.pointerEvents = 'auto'; rollEl.style.cursor = 'pointer';
  rollEl.onpointerdown = (e) => { e.preventDefault(); game.ui.buzz(); game.respawn(); }; // telefonda kartaning o'zi bosiladi
  cruiseEl.style.pointerEvents = 'auto'; cruiseEl.style.cursor = 'pointer';
  cruiseEl.onpointerdown = (e) => { e.preventDefault(); game.ui.buzz(); HD.cruiseToggle(); };

  // ---------- 1. Kruiz-kontrol: hozirgi tezlikni ushlab turadi (gaz avtomatik) ----------
  const C = (HD.cruise = { on: false, v: 0 });
  HD.cruiseOff = (quiet) => { if (!C.on) return; C.on = false; if (!quiet) game.toast("Kruiz-kontrol o'chirildi"); };
  HD.cruiseToggle = () => {
    if (C.on) return HD.cruiseOff();
    if (game.player.onFoot || game.damage.wrecked) return;
    if (car.fwd * 3.6 < 20) return game.toast('Kruiz-kontrol uchun kamida 20 km/soat tezlik kerak', 'bad');
    C.on = true; C.v = car.fwd; game.audio.sfx('click');
    game.toast(`Kruiz-kontrol yoqildi: ${Math.round(C.v * 3.6)} km/soat — gaz avtomatik. Tormoz yoki gaz bossangiz o'chadi`, 'good');
  };
  HD.cruiseBar = () => (C.on ? 'Kruiz ✕' : car.fwd * 3.6 >= 20 ? 'Kruiz' : null);
  // Har kadr poll() natijasi shu yerdan o'tadi (main.js). Faqat gaz to'ldiriladi — fizika jadvaliga ta'sir yo'q
  HD.drive = (inp) => {
    if (C.on) {
      if (game.player.onFoot || game.damage.wrecked || car.cut || car.inWater > 0.5 || (game.act && game.act.state === 'count')) HD.cruiseOff(true);
      else if (inp.brake > 0.05 || inp.handbrake || inp.throttle > 0.05) HD.cruiseOff();
      else inp.throttle = clamp((C.v - car.fwd) * 0.5, 0, 1);
    }
    return inp;
  };

  // ---------- 3. Radar ogohlantirishi: radarga ~170 m qolganda oltin chegarasi bir marta aytiladi ----------
  const radars = game.acts.acts.filter((a) => a.cat === 'radar'); for (const r of radars) r._warn = 0;
  let radT = 0;

  // ---------- 4. GPS burilish strelkasi: marshrutda keskin burilishdan 30–95 m oldin ----------
  let turnT = 0, turnKey = '';
  const scanTurn = () => {
    const rp = game.routePts, p = car.p;
    if (!rp || rp.length < 6) return null;
    let i0 = 0, bd = 1e18;
    for (let i = 0; i < rp.length; i++) { const d = (rp[i][0] - p[0]) ** 2 + (rp[i][1] - p[2]) ** 2; if (d < bd) { bd = d; i0 = i; } }
    if (bd > 70 * 70) return null; // marshrutdan uzoqdamiz — strelka chalg'itmasin
    let acc = 0;
    for (let i = i0 + 1; i < rp.length - 1 && acc < 110; i++) {
      acc += Math.hypot(rp[i][0] - rp[i - 1][0], rp[i][1] - rp[i - 1][1]);
      if (acc < 14) continue;
      const a0 = Math.atan2(rp[i][0] - rp[i - 1][0], rp[i][1] - rp[i - 1][1]);
      let j = i, rem = 24; // burchak ~24 m oraliqda qancha o'zgarishini o'lchaymiz
      while (j < rp.length - 1 && rem > 0) { j++; rem -= Math.hypot(rp[j][0] - rp[j - 1][0], rp[j][1] - rp[j - 1][1]); }
      const da = angDiff(Math.atan2(rp[j][0] - rp[j - 1][0], rp[j][1] - rp[j - 1][1]), a0);
      if (Math.abs(da) > 0.72) return { d: acc, left: da > 0, sharp: Math.abs(da) > 1.15 };
    }
    return null;
  };

  // ---------- 2. Ag'darilganda o'nglash taklifi (butunlay to'nkarilganini fizika o'zi 1,6 s da o'nglaydi — bu yonboshlab qolgan holat uchun) ----------
  let rollT = 0;

  // ---------- 6. Orqaga yurishda kamera orqaga qaraydi (Sozlamalar → ixtiyoriy, standart o'chiq) ----------
  let rearOn = false;

  game.hooks.push((dt) => {
    const play = game.mode === 'play', foot = game.player.onFoot, kmh = car.fwd * 3.6;
    // sensor rul sezgirligi — sozlama kiritish qatlamiga uzatiladi (input.js poll o'qiydi)
    game.input.steerK = set.steerK || 1;
    // kruiz belgisi
    const ct = C.on && !foot ? `KRUIZ <b>${Math.round(C.v * 3.6)}</b>` : '';
    if (cruiseEl._t !== ct) { cruiseEl._t = ct; cruiseEl.innerHTML = ct; cruiseEl.style.display = ct ? '' : 'none'; }
    if (C.on && foot) HD.cruiseOff(true);
    // ag'darilish: 3 soniya yonboshda qimirlamay tursa — katta taklif
    const rolled = play && !foot && car.R[4] < 0.55 && car.speed < 3 && !game.damage.wrecked;
    rollT = rolled ? rollT + dt : 0;
    const rShow = rollT > 3;
    if (rollEl._s !== rShow) { rollEl._s = rShow; rollEl.style.display = rShow ? '' : 'none'; if (rShow) game.audio.sfx('tick'); }
    // radar ogohlantirishi (chorak soniyada bir tekshiriladi)
    radT -= dt;
    if (radT <= 0) {
      radT = 0.25;
      if (play && !foot && car.speed > 6) {
        const p = car.p, vx = car.v[0], vz = car.v[2], vl = Math.hypot(vx, vz) || 1;
        for (const r of radars) {
          const dx = r.x - p[0], dz = r.z - p[2], d = Math.hypot(dx, dz);
          if (d > 300) { r._warn = 0; continue; }
          if (r._warn || d > 170 || d < 40) continue;
          if ((dx * vx + dz * vz) / (d * vl) < 0.6) continue; // radar tomonga ketyapmizmi
          r._warn = 1; const gold = r.thr[2], v = Math.round(kmh);
          game.toast(v >= gold ? `📸 Radar ${Math.round(d)} m oldinda! Tezlik ajoyib — oltinga yetadi (${v} km/soat)` : `📸 Radar ${Math.round(d)} m oldinda! Oltin uchun ${gold} km/soat kerak (hozir ${v})`, v >= gold ? 'good' : '');
        }
      }
    }
    // burilish strelkasi (sekundiga 5 marta hisoblanadi, GPS marshruti bo'lsa)
    turnT -= dt;
    if (turnT <= 0) {
      turnT = 0.2;
      const tr = play && !foot && car.speed > 9 && game.routePts ? scanTurn() : null;
      const key = tr && tr.d < 95 ? `${tr.left ? 'L' : 'R'}${tr.sharp ? '!' : ''}:${Math.round(tr.d / 10)}` : '';
      if (key !== turnKey) {
        turnKey = key;
        turnEl.style.display = key ? '' : 'none';
        if (tr && key) turnEl.innerHTML = `<b>${tr.left ? '⬅' : '➡'}</b> ${tr.sharp ? 'Keskin burilish' : 'Burilish'} ${tr.left ? 'chapga' : "o'ngga"} · ${Math.max(10, Math.round(tr.d / 10) * 10)} m`;
      }
    }
    // orqaga qarash kamerasi
    const cam = game.cam, wantRear = !!set.rearCam && play && !foot && car.fwd < -1 && (cam.mode === 0 || cam.mode === 1) && !game.input.mouse.down;
    if (wantRear) { rearOn = true; cam.yawOff += angDiff(Math.PI, cam.yawOff) * Math.min(1, dt * 6); cam.idle = 0; }
    else if (rearOn) { if (game.input.mouse.down) rearOn = false; else { cam.yawOff -= angDiff(cam.yawOff, 0) * Math.min(1, dt * 6); if (Math.abs(angDiff(cam.yawOff, 0)) < 0.04) { cam.yawOff = 0; rearOn = false; } } }
  });
}
