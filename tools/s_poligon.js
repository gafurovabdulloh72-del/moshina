// Poligon sinovi: joy tekis-asfalt, 4 chellenj dasturiy topshiriladi, rekordlar, to'siq, oyna va telefon
const ok = (name, cond, info = '') => console.log('TEST poligon:' + name, cond ? 'OK' : 'FAIL', info);

export default async ({ page, shot }) => {
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });

  // 1. Ro'yxat, [E] nuqtasi, saqlov maydoni
  const base = await page.evaluate(() => {
    const M = G.poligon, ids = ['pg1', 'pg2', 'pg3', 'pg4'];
    return { acts: G.acts.acts.length, max: G.maxStars, has: ids.every((i) => !!G.acts.byId[i]), m: !!M,
      pt: G.points.some((p) => p.kind === 'poligon'), st: !!G.state.poligon, tree: !!(G.site.poligon && G.site.poligon.tree && G.site.poligon.tree.length === 3), cones: G.site.poligon.cones.length };
  });
  ok('royxat', base.acts === 102 && base.max === 306 && base.has && base.m && base.st, JSON.stringify(base));
  ok('nuqta', base.pt && base.tree && base.cones === 9, JSON.stringify(base));

  // 2. Maydon tekis, sirti asfalt, drag chizig'ida kolliziya yo'q
  const site = await page.evaluate(() => {
    const M = G.poligon, L = M.L; let dy = 0, coll = 0, asf = 0, nn = 0;
    const py = G.site.poligon.y;
    const pts = []; // asfalt bo'laklari: drag lentasi, skidpad aproni, slalom kvadrati, paddok
    for (let lx = -852; lx <= 730; lx += 40) { pts.push([lx, L.drag.z]); pts.push([lx, -90]); }
    for (let lx = -585; lx <= -265; lx += 32) for (const lz of [30, 80, 135]) pts.push([lx, lz]);
    for (let lx = 215; lx <= 475; lx += 26) for (const lz of [20, 90, 160]) pts.push([lx, lz]);
    for (let lx = 770; lx <= 880; lx += 25) pts.push([lx, -120]);
    for (const [lx, lz] of pts) {
      const [x, z] = M.world(lx, lz), g = G.T.ground(x, z, 1e9);
      dy = Math.max(dy, Math.abs(g.y - py)); nn++;
      if (g.surf === G.T.SURF.ASPHALT) asf++;
    }
    for (let lx = -880; lx <= 880; lx += 60) for (const lz of [-190, -40, 190]) dy = Math.max(dy, Math.abs(G.T.ground(...M.world(lx, lz), 1e9).y - py)); // butun maydon tekisligi (o'tloq orolchalari bilan)
    for (let lx = -870; lx <= 700; lx += 15) { const [x, z] = M.world(lx, L.drag.z); // drag chizig'i toza (to'siqdan oldin)
      if (lx < L.drag.wall - 6 && G.COL.query(x, z, 2.5).some((o) => { if (o.dead) return false; let qx = o.x, qz = o.z;
        if (o.t === 1) { const sx = o.x2 - o.x, sz = o.z2 - o.z, tt = Math.max(0, Math.min(1, ((x - o.x) * sx + (z - o.z) * sz) / (sx * sx + sz * sz || 1))); qx = o.x + sx * tt; qz = o.z + sz * tt; }
        return Math.hypot(x - qx, z - qz) < (o.r || 0) + 2.5; })) coll++;
    }
    return { dy: +dy.toFixed(2), coll, asf, nn, py: +py.toFixed(2) };
  });
  ok('tekis', site.dy < 0.25, JSON.stringify(site));
  ok('asfalt', site.asf === site.nn, `${site.asf}/${site.nn}`);
  ok('toza-drag', site.coll === 0, 'coll=' + site.coll);

  // 3. Drag 1000 m (jip, avtopilot to'g'ri chiziq)
  const r1 = await page.evaluate(() => {
    G.poligon.start('pg1'); G.sim(3);
    G.auto = G.poligon.dragAp(90);
    const t = G.runUntil('!G.act', 120); G.auto = null;
    const r = G.lastResult; return { ok: r && r.ok, stars: r && r.stars, why: r && r.why, info: r && r.info, t, thr: G.acts.byId.pg1.thr, best: G.state.best.pg1 || 0, veh: G.state.poligon.drag[G.state.veh.cur] || 0 };
  });
  ok('drag', r1.ok && r1.stars >= 1 && r1.best > 10 && r1.veh === r1.best, JSON.stringify(r1));

  // 4. Eng yuqori tezlik (radar): 60 s, timeout — mag'lubiyat emas, natija
  const r2 = await page.evaluate(() => {
    G.poligon.start('pg2'); G.sim(3);
    G.auto = G.poligon.topAp(300);
    const t = G.runUntil('!G.act', 90); G.auto = null;
    const r = G.lastResult; return { ok: r && r.ok, stars: r && r.stars, why: r && r.why, info: r && r.info, t, thr: G.acts.byId.pg2.thr, best: G.state.best.pg2 || 0, top: G.state.poligon.tops[G.state.veh.cur] || 0 };
  });
  ok('radar', r2.ok && r2.stars >= 1 && r2.best >= 60 && r2.top === r2.best && /Radar/.test(r2.info || ''), JSON.stringify(r2));

  // 5. Skidpad drift (ralli, aylana bo'ylab gaz + qo'l tormozi pulslari)
  const r3 = await page.evaluate(() => {
    if (!G.state.veh.own.includes('ralli')) G.state.veh.own.push('ralli');
    G.setVehicle('ralli');
    G.poligon.start('pg3'); G.sim(0.3);
    let tt = 0;
    G.auto = { input: () => { tt += 1 / 120; return { throttle: 1, steer: 1, handbrake: tt % 1.6 < 0.42 }; } };
    const t = G.runUntil('!G.act', 60); G.auto = null;
    const r = G.lastResult; return { ok: r && r.ok, stars: r && r.stars, why: r && r.why, info: r && r.info, t, best: G.state.best.pg3 || 0 };
  });
  ok('skidpad', r3.ok && r3.best >= 500 && /Ochko/.test(r3.info || ''), JSON.stringify(r3));

  // 6. Katta slalom (avtopilot darvozalar orqali)
  const r4 = await page.evaluate(() => {
    G.setVehicle('jip');
    G.poligon.start('pg4'); G.sim(3);
    G.auto = G.poligon.slalomAp(11);
    const t = G.runUntil('!G.act', 120); G.auto = null;
    const r = G.lastResult; return { ok: r && r.ok, stars: r && r.stars, why: r && r.why, info: r && r.info, t, best: G.state.best.pg4 || 0 };
  });
  ok('slalom', r4.ok && r4.stars >= 1 && r4.best > 10, JSON.stringify(r4));

  // 7. Drag oxiridagi to'siq mashinani to'xtatadi
  const wall = await page.evaluate(() => {
    if (G.act) G.endAct(false, 'cancel');
    const M = G.poligon, w0 = M.world(520, M.L.drag.z);
    const c0 = G.state.stats.crashes;
    G.teleport(w0[0], w0[1], M.ax, 13);
    G.auto = { input: () => ({ throttle: 1 }) }; G.sim(20); G.auto = null;
    const lq = M.local(G.car.p[0], G.car.p[2]);
    return { v: +(G.car.speed * 3.6).toFixed(0), lx: Math.round(lq[0]), crash: G.state.stats.crashes - c0 };
  });
  ok('tosiq', wall.v < 12 && wall.lx < 730 && wall.crash >= 1, JSON.stringify(wall));

  // 8. Saqlov: yulduz, rekordlar va transport jadvali qayta yuklashda qoladi
  await page.evaluate(() => G.save());
  const sv = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('safar_save_v2')); return { s1: s.stars.pg1 || 0, b1: s.best.pg1 || 0, dj: s.poligon && s.poligon.drag.jip, tp: s.poligon && s.poligon.tops.jip }; });
  ok('saqlov', sv.s1 >= 1 && sv.b1 > 10 && sv.dj > 10 && sv.tp >= 60, JSON.stringify(sv));

  // 9. Birinchi tashrif yo'l-yo'rig'i
  const seen = await page.evaluate(() => { const M = G.poligon, w0 = M.world(0, 0); G.state.poligon.seen = 0; G.teleport(w0[0], w0[1], 0, 13); G.sim(6); return G.state.poligon.seen; });
  ok('yoriq', seen === 1);

  // 10. Skrinshotlar: umumiy, start svetofori, skidpad, konuslar, 300 km/soat HUD, kechasi, oyna
  await page.evaluate(() => { const M = G.poligon, e = M.world(M.L.point[0], M.L.point[1]); G.teleport(e[0], e[1], Math.PI, 13);
    const a = M.world(-150, 0), c = M.world(900, 330); G.view(c[0], 420, c[1], a[0], 22, a[1], 13); });
  await shot('pg_umumiy');
  await page.evaluate(() => { const M = G.poligon; G.poligon.start('pg1'); G.advance(1.1); const c = M.world(M.L.drag.x0 - 34, M.L.drag.z - 14), a = M.world(M.L.drag.x0 + 10, M.L.drag.z - 4); G.view(c[0], 27.5, c[1], a[0], 26, a[1], 13); });
  await shot('pg_svetofor');
  await page.evaluate(() => { if (G.act) G.endAct(false, 'cancel'); G.advance(4.3); const M = G.poligon, c = M.world(-420, -120), a = M.world(-420, 70); G.view(c[0], 90, c[1], a[0], 22, a[1], 13); });
  await shot('pg_skidpad');
  await page.evaluate(() => { const M = G.poligon, c = M.world(243, 72), a = M.world(287, 81); G.view(c[0], 24.3, c[1], a[0], 22.8, a[1], 13); });
  await shot('pg_konus');
  const hud = await page.evaluate(() => {
    if (!G.state.veh.own.includes('bolid')) G.state.veh.own.push('bolid');
    G.setVehicle('bolid');
    G.poligon.start('pg2'); G.sim(3);
    const ap = G.poligon.topAp(320); G.auto = { input: (c) => Object.assign(ap.input(c), { nitro: true }) }; // nitro bilan 300+ chiqadi
    G.runUntil('G.car.speed*3.6 > 300 || !G.act', 60);
    G.advance(0.08);
    return +(G.car.speed * 3.6).toFixed(0);
  });
  await shot('pg_hud300');
  ok('tezlik300', hud > 300, 'kmh=' + hud);
  await page.evaluate(() => { if (G.act) G.endAct(false, 'cancel'); G.auto = null; G.advance(4.3); const M = G.poligon, c = M.world(-890, -60), a = M.world(-790, -120); G.teleport(a[0], a[1], M.ax, 22.6); G.view(c[0], 32, c[1], a[0], 24, a[1], 22.6); });
  await shot('pg_kecha');
  await page.evaluate(() => { G.setVehicle('jip'); G.ui.open('poligon'); G.advance(0.1); });
  await shot('pg_oyna');
  const fin = await page.evaluate(() => { G.ui.close(); return true; });
  ok('oyna', fin);

  // 11. Telefon (390px): oynada gorizontal scroll yo'q
  await page.setViewportSize({ width: 390, height: 740 });
  await page.evaluate(() => { G.ui.open('poligon'); G.advance(0.1); });
  const mob = await page.evaluate(() => { const s = document.getElementById('screen'), w = s.querySelector('.win'); return { sw: s.scrollWidth, ww: w ? w.scrollWidth : 0, cw: w ? w.clientWidth : 0 }; });
  ok('telefon', mob.sw <= 392 && mob.ww <= mob.cw + 2, JSON.stringify(mob));
  await shot('pg_telefon');
  await page.evaluate(() => G.ui.close());
  await page.setViewportSize({ width: 1280, height: 720 });
};
