// Avtomaktab sinovi: 5 imtihon dasturiy topshiriladi, jarima, guvohnoma, oyna va pasport tekshiriladi
const ok = (name, cond, info = '') => console.log('TEST avtomaktab:' + name, cond ? 'OK' : 'FAIL', info);

export default async ({ page, shot }) => {
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });

  // 1. Ro'yxat va maydon
  const base = await page.evaluate(() => {
    const ids = ['mk1', 'mk2', 'mk3', 'mk4', 'mk5'];
    const cones = G.site.maktab && G.site.maktab.cones;
    return { acts: G.acts.acts.length, max: G.maxStars, has: ids.every((i) => !!G.acts.byId[i]), m: !!G.maktab,
      c1: cones && cones.mk1.filter(Boolean).length, c5: cones && cones.mk5.filter(Boolean).length,
      pt: G.points.some((p) => p.kind === 'maktab'), money0: G.state.money };
  });
  ok('royxat', base.acts === 102 && base.max === 306 && base.has && base.m, JSON.stringify(base));
  ok('konuslar', base.c1 === 7 && base.c5 === 5, `m1=${base.c1} m5=${base.c5}`);
  ok('nuqta', base.pt);

  // yordamchi: imtihonni boshlab, boshqaruvchi bilan oxirigacha yuritish
  const run = (id, ctrlJs, secs = 90) => page.evaluate(`(() => {
    G.maktab.start('${id}'); G.sim(2.4); // sanoq o'tadi
    G.auto = (${ctrlJs})(G);
    G.runUntil('!G.act', ${secs}); G.auto = null;
    const r = G.lastResult; return { ok: r && r.ok, stars: r && r.stars, why: r && r.why, info: r && r.info, st: G.state.stars['${id}'] || 0 };
  })()`);

  // 2. Slalom — konuslarga tegib jarima olish (yulduzsiz bekor), so'ng to'g'ri o'tish
  const pen = await page.evaluate(() => {
    G.maktab.start('mk1'); G.sim(2.4);
    G.auto = { done: false, input: (c) => ({ throttle: c.p[0] < -1490 ? 0.7 : 0, brake: c.p[0] < -1490 ? 0 : 1 }) }; // to'ppa-to'g'ri konuslar ustidan
    G.sim(10); G.auto = null;
    const r = { pen: G.act && G.act.mk ? G.act.mk.pen : -1, dead: G.site.maktab.cones.mk1.filter((c) => c && !c.alive).length };
    if (G.act) G.endAct(false, 'cancel');
    G.maktab.start('mk1'); G.sim(0.5);
    r.restored = G.site.maktab.cones.mk1.every((c) => c && c.alive); if (G.act) G.endAct(false, 'cancel');
    return r;
  });
  ok('jarima', pen.pen > 0 && pen.dead > 0, JSON.stringify(pen));
  ok('konus-tiklash', pen.restored);

  // slalom: zigzag — oldinga pure-pursuit boshqaruvchi
  const res1 = await run('mk1', `(G2) => { const e = G2.acts.byId.mk1; const pts = [];
    for (const cn of e.cones) pts.push([cn.x - 5, cn.z + cn.side * 2.7], [cn.x + 3, cn.z + cn.side * 2.3]);
    pts.push([e.fin + 6, e.sz], [e.fin + 15, e.sz]);
    let i = 0; return { done: false, input(c) {
      const t = pts[i]; if (!t) return c.speed > 0.3 ? { brake: 0.7 } : { handbrake: true };
      const dx = t[0] - c.p[0], dz = t[1] - c.p[2]; if (Math.hypot(dx, dz) < 4) { i++; return {}; }
      const travel = Math.atan2(dx, dz); let err = travel - c.yaw; while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
      return { throttle: c.speed < 6.5 ? 0.65 : 0, brake: c.speed > 8 ? 0.4 : 0, steer: Math.max(-1, Math.min(1, err * 1.6)) }; } }; }`, 80);
  ok('slalom', res1.ok && res1.stars >= 1, JSON.stringify(res1));

  // 3. Aniq to'xtash: P-boshqaruvchi quti markaziga
  const res2 = await run('mk2', `(G2) => { const b = G2.acts.byId.mk2.box; return { done: false, input(c) {
    const err = b.x - c.p[0]; const want = Math.max(0, Math.min(8, err * 0.42));
    if (Math.abs(err) < 0.35 && c.speed < 0.5) return { handbrake: true };
    return c.speed < want - 0.3 ? { throttle: 0.7 } : c.speed > want + 0.3 ? { brake: 0.9 } : {}; } }; }`, 50);
  ok('toxtash', res2.ok && res2.stars >= 1, JSON.stringify(res2));

  // 4. Tez tormozlash: belgigacha gaz, keyin tormoz
  const res4 = await run('mk4', `(G2) => { const e = G2.acts.byId.mk4; return { done: false, input(c) {
    const front = c.p[0] + Math.sin(c.yaw) * c.spec.len / 2;
    if (front < e.mark + 0.5) return { throttle: 1 };
    const d = e.line - front; return d < c.speed * c.speed / 11 + 1.2 ? { brake: 1 } : { throttle: 0.25 }; } }; }`, 60);
  ok('tormoz', res4.ok && res4.stars >= 1, JSON.stringify(res4));

  // 5. Parallel to'xtash: oldinga o'tib, orqaga joyga kirish
  const res3 = await run('mk3', `(G2) => { const s = G2.acts.byId.mk3.slot;
    const cl = (v) => Math.max(-1, Math.min(1, v));
    const T2 = [[s.x + 4.6, 64.9], [s.x + 1.2, 66.9], [s.x - 1.0, 68.8]]; let ph = 0, ti = 0, dir = 1;
    return { done: false, input(c) {
      const p = c.p;
      if (ph === 0) { if (p[0] < s.x + 6.2) return { throttle: 0.45, steer: 0 }; if (c.speed > 0.4) return { brake: 1 }; ph = 1; return {}; }
      if (ph === 1) { const t = T2[ti];
        if (!t) { ph = 2; return {}; }
        if (Math.abs(p[0] - s.x) < 1.1 && Math.abs(p[2] - s.z) < 0.8) { ph = 2; return {}; }
        const dx = t[0] - p[0], dz = t[1] - p[2]; if (Math.hypot(dx, dz) < 1.9) { ti++; return {}; }
        const travel = Math.atan2(dx, dz); let err = travel - (c.yaw + Math.PI); while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
        return { brake: c.fwd > -1.8 ? 1 : 0, steer: cl(-err * 2.2) }; }
      // to'xtab tekislash (oldinga-orqaga qisqa harakatlar)
      let e2 = c.yaw - Math.PI / 2; while (e2 > Math.PI) e2 -= 2 * Math.PI; while (e2 < -Math.PI) e2 += 2 * Math.PI;
      if (c.fwd < -0.4) return { throttle: 0.5, steer: 0 };
      if (Math.abs(e2) > 0.12 || Math.abs(p[2] - s.z) > 0.7) {
        if (dir === 1 && p[0] > s.x + 1.3) dir = -1; if (dir === -1 && p[0] < s.x - 1.3) dir = 1;
        const zerr = s.z - p[2];
        return dir === 1 ? { throttle: 0.3, steer: cl(-e2 * 3 + zerr * 0.8) } : { brake: 0.7, steer: cl(e2 * 3 - zerr * 0.8) };
      }
      return c.fwd > 0.3 ? { brake: 0.7 } : { handbrake: true }; } }; }`, 120);
  ok('parallel', res3.ok && res3.stars >= 1, JSON.stringify(res3));

  // 6. Orqaga ilonizi
  const res5 = await run('mk5', `(G2) => { const e = G2.acts.byId.mk5; const pts = [];
    for (const cn of e.cones) pts.push([cn.x + 4.5, cn.z + cn.side * 2.5], [cn.x - 3, cn.z + cn.side * 2.1]);
    pts.push([e.fin - 5, e.sz], [e.fin - 14, e.sz]);
    let i = 0; return { done: false, input(c) {
      const t = pts[i]; if (!t) return c.speed > 0.3 ? { brake: 0.6 } : { handbrake: true };
      const dx = t[0] - c.p[0], dz = t[1] - c.p[2]; if (Math.hypot(dx, dz) < 2.2) { i++; return { brake: 1 }; }
      const travel = Math.atan2(dx, dz); let err = travel - (c.yaw + Math.PI); while (err > Math.PI) err -= 2 * Math.PI; while (err < -Math.PI) err += 2 * Math.PI;
      return { brake: c.fwd > -2.4 ? 1 : 0, steer: Math.max(-1, Math.min(1, -err * 2.2)) }; } }; }`, 140);
  ok('orqaga', res5.ok && res5.stars >= 1, JSON.stringify(res5));

  // 7. Guvohnoma
  const lic = await page.evaluate((m0) => ({ lic: G.state.maktab.lic, passed: G.maktab.passed(), money: G.state.money, m0 }), base.money0);
  ok('guvohnoma', lic.lic === 1 && lic.passed === 5, JSON.stringify(lic));

  // 8. Saqlov aylanmasi: qayta yuklashda yulduzlar va guvohnoma qoladi
  await page.evaluate(() => { G.save(); });
  const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('safar_save_v2')));
  ok('saqlov', sv.maktab && sv.maktab.lic === 1 && sv.stars.mk1 >= 1 && sv.stars.mk5 >= 1);

  // 9. ⌫ qayta boshlash va birinchi tashrif yo'l-yo'rig'i
  const extra = await page.evaluate(() => {
    G.maktab.start('mk1'); G.sim(4);
    const before = G.car.p[0]; G.qulay.restart(); G.sim(0.3);
    const r = { act: G.act && G.act.def.id, nearStart: Math.abs(G.car.p[0] - G.acts.byId.mk1.sx) < 6 };
    if (G.act) G.endAct(false, 'cancel');
    G.state.maktab.seen = 0; G.teleport(-1430, 50, 1.57, 13); G.sim(6);
    r.seen = G.state.maktab.seen; return r;
  });
  ok('restart', extra.act === 'mk1' && extra.nearStart, JSON.stringify(extra));
  ok('yoriq', extra.seen === 1);

  // 10. Oynalar va skrinshotlar
  await page.evaluate(() => { G.teleport(-1446, 55, Math.PI / 2, 13); G.view(-1446, 95, 135, -1446, 41, 55, 13); });
  await shot('mk_maydon');
  await page.evaluate(() => { G.view(-1398, 48, 85, -1413.5, 41, 69, 13); });
  await shot('mk_parking');
  await page.evaluate(() => { G.view(-1363, 45.5, 50, -1348, 43, 69, 17.5); });
  await shot('mk_ofis');
  await page.evaluate(() => { G.maktab.start('mk1'); G.sim(3.2); G.advance(0.1); });
  await shot('mk_slalom');
  await page.evaluate(() => { if (G.act) G.endAct(false, 'cancel'); G.ui.open('maktab'); G.advance(0.1); });
  await shot('mk_oyna');
  await page.evaluate(() => { G.ui.close(); G.ui.open('progress'); G.advance(0.1); });
  await shot('mk_pasport');
  const fin = await page.evaluate(() => { G.ui.close(); return true; });
  ok('oynalar', fin);
};
