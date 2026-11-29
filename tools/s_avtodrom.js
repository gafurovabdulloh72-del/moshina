// Avtodrom sinovi: joy ochiq-tekisligi, trek chizig'i toza, 3 poyga avtopilot bilan topshiriladi, devor to'xtatadi, rekordlar, oyna va belgilar
const ok = (name, cond, info = '') => console.log('TEST avtodrom:' + name, cond ? 'OK' : 'FAIL', info);

export default async ({ page, shot }) => {
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });

  // 1. Ro'yxat, [E] nuqtasi, saqlov maydoni
  const base = await page.evaluate(() => {
    const M = G.avtodrom, ids = ['ad1', 'ad2', 'ad3'];
    return { acts: G.acts.acts.length, max: G.maxStars, has: ids.every((i) => !!G.acts.byId[i]), m: !!M,
      pt: G.points.some((p) => p.kind === 'avtodrom'), lapLen: M ? Math.round(M.lapLen) : 0, st: !!G.state.avtodrom, money0: G.state.money };
  });
  ok('royxat', base.acts === 102 && base.max === 306 && base.has && base.m && base.st, JSON.stringify(base));
  ok('nuqta', base.pt);
  ok('uzunlik', base.lapLen > 900 && base.lapLen < 1300, 'lap=' + base.lapLen);

  // 2. Trek tekis, sirti asfalt, markaziy chiziqda kolliziya yo'q
  const site = await page.evaluate(() => {
    const M = G.avtodrom; let dy = 0, coll = 0, asf = 0, nn = 0;
    const py = G.site.avtodrom.y;
    for (let i = 0; i < M.loop.length - 1; i += 3) {
      const q = M.loop[i], g = G.T.ground(q[0], q[1], 1e9);
      dy = Math.max(dy, Math.abs(g.y - py)); nn++;
      if (g.surf === G.T.SURF.ASPHALT) asf++;
      // tor tekshiruv: jism haqiqatan 2.5 m ichidami (query keng katak bo'yicha qaytaradi)
      if (G.COL.query(q[0], q[1], 2.5).some((o) => { if (o.dead) return false; let qx = o.x, qz = o.z;
        if (o.t === 1) { const sx = o.x2 - o.x, sz = o.z2 - o.z, tt = Math.max(0, Math.min(1, ((q[0] - o.x) * sx + (q[1] - o.z) * sz) / (sx * sx + sz * sz || 1))); qx = o.x + sx * tt; qz = o.z + sz * tt; }
        return Math.hypot(q[0] - qx, q[1] - qz) < (o.r || 0) + 2.5; })) coll++;
    }
    return { dy: +dy.toFixed(2), coll, asf, nn, py: +py.toFixed(2) };
  });
  ok('tekis', site.dy < 0.25, JSON.stringify(site));
  ok('asfalt', site.asf === site.nn, `${site.asf}/${site.nn}`);
  ok('toza-chiziq', site.coll === 0, 'coll=' + site.coll);

  // yordamchi: poygani boshlab, raqiblarni chetga olib, trek avtopiloti bilan oxirigacha yuritish
  const race = (id, ms, rev, secs) => page.evaluate(`(() => {
    G.avtodrom.start('${id}'); G.sim(3.4); // sanoq o'tadi
    for (const r of G.rivals) { r.active = false; r.model.root.visible = false; r.car.place(${rev} ? 820 : 1180, 1120, 0); } // sinovda raqibsiz
    const lapN = G.act ? G.act.cps.length : 0, lapCp = G.act ? G.act.lapCp.join(',') : '';
    G.auto = G.avtodrom.ap(${ms}, ${rev}, G.act.def.laps);
    const t = G.runUntil('!G.act', ${secs}); G.auto = null;
    const r = G.lastResult; return { ok: r && r.ok, stars: r && r.stars, why: r && r.why, info: r && r.info, t, lapN, lapCp,
      best: G.state.best['${id}'] || 0, st: G.state.stars['${id}'] || 0, lap: G.state.avtodrom.lap };
  })()`);

  // 3. 1 aylana
  const r1 = await race('ad1', 23, false, 220);
  ok('1-aylana', r1.ok && r1.stars >= 1 && r1.best > 30 && r1.st >= 1, JSON.stringify(r1));
  // 4. Teskari aylana
  const r3 = await race('ad3', 23, true, 220);
  ok('teskari', r3.ok && r3.stars >= 1 && r3.best > 30, JSON.stringify(r3));
  // 5. 3 aylana: aylana vaqtlari va eng tez aylana rekordi
  const r2 = await race('ad2', 24, false, 420);
  ok('3-aylana', r2.ok && r2.stars >= 1 && r2.best > 100, JSON.stringify({ ...r2, info: r2.info }));
  ok('aylana-rekord', r2.lap > 20 && r2.lap < 200 && /aylana/.test(r2.info || ''), 'lap=' + r2.lap);

  // 6. Devorga urilish — mashina to'xtaydi, trekdan chiqib ketmaydi
  const wall = await page.evaluate(() => {
    if (G.act) G.endAct(false, 'cancel');
    const M = G.avtodrom, q = M.loop[40];
    const yaw = Math.atan2(q[0] - 1000, q[1] - 1300); // markazdan tashqariga — devorga tik
    const c0 = G.state.stats.crashes;
    G.teleport(q[0], q[1], yaw, 13);
    G.auto = { input: () => ({ throttle: 1 }) }; G.sim(5); G.auto = null;
    const p = G.car.p, d = Math.hypot(p[0] - 1000, p[2] - 1300);
    return { v: +(G.car.speed * 3.6).toFixed(0), d: Math.round(d), crash: G.state.stats.crashes - c0 };
  });
  ok('devor', wall.v < 12 && wall.d < 215 && wall.crash >= 1, JSON.stringify(wall));

  // 7. Saqlov: yulduzlar, vaqt rekordlari va eng tez aylana qayta yuklashda qoladi
  await page.evaluate(() => G.save());
  const sv = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('safar_save_v2')); return { a1: s.stars.ad1 || 0, b1: s.best.ad1 || 0, lap: s.avtodrom && s.avtodrom.lap }; });
  ok('saqlov', sv.a1 >= 1 && sv.b1 > 30 && sv.lap > 20, JSON.stringify(sv));

  // 8. Birinchi tashrif yo'l-yo'rig'i
  const seen = await page.evaluate(() => { G.state.avtodrom.seen = 0; G.teleport(1000, 1240, 0, 13); G.sim(6); return G.state.avtodrom.seen; });
  ok('yoriq', seen === 1);

  // 9. Skrinshotlar: umumiy, peshtoq, tribuna, poyga HUD, kechasi, oyna
  await page.evaluate(() => { G.teleport(1032, 1468, Math.PI, 13); G.view(1000, 260, 1620, 1000, 17, 1280, 13); });
  await shot('ad_umumiy');
  await page.evaluate(() => { G.view(905, 26, 1452, 948, 20, 1449, 10); });
  await shot('ad_peshtoq');
  await page.evaluate(() => { G.view(900, 32, 1398, 912, 20, 1468, 16.5); });
  await shot('ad_tribuna');
  await page.evaluate(() => { G.avtodrom.start('ad1'); G.sim(3.6); G.auto = G.avtodrom.ap(22, false); G.sim(7); G.auto = null; G.advance(0.1); });
  await shot('ad_hud');
  await page.evaluate(() => { if (G.act) G.endAct(false, 'cancel'); G.teleport(1130, 1395, 2.4, 22.6); G.view(1105, 24, 1430, 1168, 18, 1340, 22.6); });
  await shot('ad_kecha');
  await page.evaluate(() => { G.ui.open('avtodrom'); G.advance(0.1); });
  await shot('ad_oyna');
  const fin = await page.evaluate(() => { G.ui.close(); return true; });
  ok('oyna', fin);

  // 10. Telefon (390px): oynada gorizontal scroll yo'q
  await page.setViewportSize({ width: 390, height: 740 });
  await page.evaluate(() => { G.ui.open('avtodrom'); G.advance(0.1); });
  const mob = await page.evaluate(() => { const s = document.getElementById('screen'), w = s.querySelector('.win'); return { sw: s.scrollWidth, ww: w ? w.scrollWidth : 0, cw: w ? w.clientWidth : 0 }; });
  ok('telefon', mob.sw <= 392 && mob.ww <= mob.cw + 2, JSON.stringify(mob));
  await shot('ad_telefon');
  await page.evaluate(() => G.ui.close());
  await page.setViewportSize({ width: 1280, height: 720 });
};
