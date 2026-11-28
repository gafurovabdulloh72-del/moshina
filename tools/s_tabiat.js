// Yovvoyi tabiat sinovi: kiyik hurkishi va mashina bilan to'qnashuvi (sekinlashish), tungi ko'z yaltirashi,
// quyonning inga qochishi, itning ergashishi va vovullashi, tungi tulki, uzoqda sim uxlashi, kadr vaqti.
// Skrinshotlar: SHOTS=1 bo'lsa shots/tabiat_*.jpg
export default async ({ page, shot }) => {
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  const ev = (js) => page.evaluate(js), T_ = (n, ok, info) => console.log('TEST tabiat', n, ok ? 'OK' : 'FAIL', JSON.stringify(info));
  const SH = !!process.env.SHOTS;

  // 1. boshlang'ich holat: podalar, quyonlar, itlar, ninachi joylari bor; hech kim suvda/yo'l ustida emas
  let r = await ev(`(() => { const D = G.tabiat._dbg; const onRoad = D.deer.filter((s) => { const nr = G.T.nearestRoad(s.x, s.z, 1); return nr.edge >= 0 && nr.d < nr.hw; }).length;
    const inWater = D.deer.filter((s) => G.T.gridHeight(s.x, s.z) < G.T.waterY(s.x, s.z) + 1).length;
    return { herds: D.herds.length, deer: D.deer.length, rab: D.rabbits.length, dogs: D.dogs.length, fox: D.foxes.length, nin: D.ninAnch.length, onRoad, inWater }; })()`);
  T_('init', r.herds >= 3 && r.deer >= 12 && r.rab >= 5 && r.dogs >= 2 && r.nin >= 1 && r.onRoad === 0 && r.inWater === 0, r);

  // 2. kiyik hurkishi: piyoda 25 m ichiga kirsa poda qochadi (masofa ortadi)
  r = await ev(`(() => { const D = G.tabiat._dbg, s = D.deer[0]; G.hour = 12; G.live.dismount(true); G.player.place(s.x + 15, s.z, 0); G.sim(0.3);
    const d0 = Math.hypot(s.x - G.player.p[0], s.z - G.player.p[2]); G.sim(3); const d1 = Math.hypot(s.x - G.player.p[0], s.z - G.player.p[2]); return { d0: +d0.toFixed(1), d1: +d1.toFixed(1), st: s.st }; })()`);
  T_('deer-flee', r.d1 > r.d0 + 5, r);
  if (SH) { await ev(`(() => { const D = G.tabiat._dbg, hi = Math.max(0, D.herds.findIndex((q) => [0, 1, 7, 8].includes(G.T.biomeAt(q.cx, q.cz)))), h = D.herds[hi]; D.deer.forEach((s, i) => { if (s.hi !== hi) return; const a = i * 2.3, d = 2 + (i % 4) * 2.2; s.x = h.cx + Math.cos(a) * d; s.z = h.cz + Math.sin(a) * d; s.st = 0; s.wait = 9; s.v = 0; }); G.live.mount(true); G.car.place(h.cx + 150, h.cz, 0); G.prevP = G.car.p.slice(); G.sim(0.2); const y = G.T.gridHeight(h.cx, h.cz); G.ui.root.style.visibility = 'hidden'; G.view(h.cx + 10, y + 4, h.cz + 13, h.cx, y + 1, h.cz, 11); G.ui.root.style.visibility = ''; return 1; })()`); await shot('tabiat_kiyik_poda'); }

  // 3. mashina kiyikka urilsa: kiyik yiqiladi (st=3), mashina sekinlashadi; keyin turib qochadi
  r = await ev(`(() => { const D = G.tabiat._dbg, s = D.deer.find((q) => q.st !== 3); G.live.mount(true); s.st = 0; s.v = 0;
    const y = Math.atan2(s.x - (s.x - 24), 0); G.car.place(s.x - 24, s.z, Math.PI / 2); G.prevP = G.car.p.slice(); G.cam.snap();
    let hit = 0, vHit = 0, vAfter = 0; for (let i = 0; i < 160 && !hit; i++) { const a = Math.atan2(s.x - G.car.p[0], s.z - G.car.p[2]); G.car.v[0] = Math.sin(a) * 22; G.car.v[2] = Math.cos(a) * 22; G.sim(1 / 30); if (s.st === 3) { hit = 1; vHit = 22; vAfter = Math.hypot(G.car.v[0], G.car.v[2]); } }
    const fallT = s.fallT; G.sim(4); return { hit, vAfter: +vAfter.toFixed(1), fallT: +fallT.toFixed(1), after: s.st, moved: +Math.hypot(G.car.p[0] - s.x, G.car.p[2] - s.z).toFixed(1) }; })()`);
  T_('deer-crash-slow', r.hit === 1 && r.vAfter < 15 && r.fallT > 0 && r.after !== 3, r);

  // 4. tunda faralar yorug'ida kiyik ko'zlari yaltiraydi (eyeIM), kunduzi yo'q
  r = await ev(`(() => { const D = G.tabiat._dbg, s = D.deer.find((q) => q.st === 0) || D.deer[0]; G.hour = 23; G.live.mount(true);
    const a = 0; G.car.place(s.x, s.z - 30, 0); G.prevP = G.car.p.slice(); G.cam.snap(); G.sim(0.5); const night = D.eyeIM.count;
    G.hour = 12; G.sim(0.5); const day = D.eyeIM.count; return { night, day, spot: G.carModel.spot.intensity > 1 }; })()`);
  T_('deer-eyes-night', r.night > 0 && r.day === 0, r);
  if (SH) { await ev(`(() => { G.hour = 23; const D = G.tabiat._dbg, hi = Math.max(0, D.herds.findIndex((q) => [0, 1, 7, 8].includes(G.T.biomeAt(q.cx, q.cz)))), h = D.herds[hi], s = D.deer.find((q) => q.hi === hi); s.st = 0; s.wait = 99; s.v = 0; s.x = h.cx; s.z = h.cz; s.yaw = Math.PI; G.live.mount(true); G.car.place(h.cx, h.cz - 55, 0); G.prevP = G.car.p.slice(); G.sim(0.25); const y = G.T.gridHeight(s.x, s.z); G.ui.root.style.visibility = 'hidden'; G.view(s.x + 1.2, y + 1.6, s.z - 7, s.x, y + 1.35, s.z, 23); G.ui.root.style.visibility = ''; return 1; })()`); await shot('tabiat_kiyik_kozlar'); }

  // 5. quyon: piyoda yaqinlashsa iniga qochib kiradi va yashirinadi
  r = await ev(`(() => { const D = G.tabiat._dbg, q = D.rabbits[0]; G.hour = 12; G.live.dismount(true); q.hid = 0; q.run = 0; q.x = q.hx + 5; q.z = q.hz;
    G.player.place(q.hx + 9, q.hz, 0); G.sim(0.2); const run = q.run; G.sim(4); return { run, hid: +q.hid.toFixed(1) }; })()`);
  T_('rabbit-hide', r.run === 1 && r.hid > 0, r);
  if (SH) { await ev(`(() => { const q = G.tabiat._dbg.rabbits[1]; q.hid = 0; q.x = q.hx + 1.5; q.z = q.hz + 1; G.player.place(q.hx + 25, q.hz, 0); G.sim(0.3); const y = G.T.gridHeight(q.x, q.z); G.ui.root.style.visibility = 'hidden'; G.view(q.x + 2.5, y + 1.2, q.z + 3, q.x, y + 0.3, q.z, 11); G.ui.root.style.visibility = ''; return 1; })()`); await shot('tabiat_quyon'); }

  // 6. it: piyoda yaqin kelsa ergashadi; mashina o'tsa vovullaydi
  r = await ev(`(() => { const D = G.tabiat._dbg, d = D.dogs[0]; G.hour = 12; G.live.dismount(true); d.x = d.hx; d.z = d.hz; d.folT = 0;
    G.player.place(d.hx + 5, d.hz, 0); G.sim(0.3); const fol = d.folT > 0; G.player.place(d.hx + 12, d.hz + 3, 0); G.sim(4); const near = Math.hypot(d.x - G.player.p[0], d.z - G.player.p[2]);
    G.live.mount(true); d.folT = 0; d.barkT = 0; G.car.place(d.x - 10, d.z, Math.PI / 2); G.prevP = G.car.p.slice(); let bark = 0; for (let i = 0; i < 40; i++) { G.car.v[0] = 10; G.sim(0.05); if (d.barkT > 0) bark = 1; }
    return { fol, near: +near.toFixed(1), bark }; })()`);
  T_('dog-follow-bark', r.fol && r.near < 6 && r.bark === 1, r);
  if (SH) { await ev(`(() => { const d = G.tabiat._dbg.dogs[0]; G.live.dismount(true); G.player.place(d.x + 3, d.z, 0); G.sim(1); const y = G.T.gridHeight(d.x, d.z); G.ui.root.style.visibility = 'hidden'; G.view(d.x + 3, y + 1.6, d.z + 3.6, d.x, y + 0.5, d.z, 12); G.ui.root.style.visibility = ''; return 1; })()`); await shot('tabiat_it'); }

  // 7. tulki: kechasi paydo bo'ladi, yaqinlashsangiz qochadi, kunduzi yo'qoladi
  r = await ev(`(() => { const D = G.tabiat._dbg; G.hour = 23; G.live.dismount(true); const u = G.site.places.uy.home; G.player.place(u.gate[0], u.gate[1], 0); for (const f of D.foxes) { f.on = false; f.t = 0.5; } G.sim(10);
    const f = D.foxes.find((q) => q.on); if (!f) return { on: 0 }; const d0 = Math.hypot(f.x - G.player.p[0], f.z - G.player.p[2]);
    G.player.place(f.x + 10, f.z, 0); G.sim(0.3); const run = f.run === 1; G.sim(3); const d1 = Math.hypot(f.x - G.player.p[0], f.z - G.player.p[2]);
    G.hour = 12; G.sim(0.5); const dayOff = !D.foxes.some((q) => q.on); return { on: 1, d0: +d0.toFixed(0), run, d1: +d1.toFixed(1), dayOff }; })()`);
  T_('fox-night', r.on === 1 && r.d0 > 100 && r.run && r.d1 > 14 && r.dayOff, r);
  if (SH) { await ev(`(() => { const D = G.tabiat._dbg; G.hour = 23; const f = D.foxes[0]; const u = G.site.places.uy.home; f.on = true; f.run = 0; f.wait = 2; f.v = 0; f.x = u.gate[0] + 14; f.z = u.gate[1] + 10; G.player.place(u.gate[0], u.gate[1], 0); G.sim(0.15); const y = G.T.gridHeight(f.x, f.z); G.ui.root.style.visibility = 'hidden'; G.view(f.x + 3, y + 1.4, f.z + 4, f.x, y + 0.4, f.z, 22.5); G.ui.root.style.visibility = ''; return 1; })()`); await shot('tabiat_tulki'); }

  // 8. uzoqda uxlaydi: o'yinchi 300+ m narida — kiyiklar qimirlamaydi
  r = await ev(`(() => { const D = G.tabiat._dbg, h = D.herds[0]; G.hour = 12; G.live.mount(true); G.car.place(h.cx + 900, h.cz + 900, 0); G.prevP = G.car.p.slice(); G.sim(0.3);
    const p0 = D.deer.filter((s) => s.hi === 0).map((s) => [s.x, s.z]); G.sim(3); const p1 = D.deer.filter((s) => s.hi === 0).map((s) => [s.x, s.z]);
    const moved = p0.reduce((m, q, i) => Math.max(m, Math.hypot(q[0] - p1[i][0], q[1] - p1[i][1])), 0); return { moved: +moved.toFixed(3) }; })()`);
  T_('far-sleep', r.moved < 0.01, r);

  // 9. ninachilar kunduzi suv bo'yida ko'rinadi
  r = await ev(`(() => { const D = G.tabiat._dbg, a = D.ninAnch[0]; G.hour = 12; G.car.place(a[0] + 30, a[2] + 30, 0); G.prevP = G.car.p.slice(); G.sim(0.3); const day = D.ninIM.count;
    G.hour = 23; G.sim(0.3); const night = D.ninIM.count; G.hour = 12; return { day, night }; })()`);
  T_('ninachi-day', r.day > 0 && r.night === 0, r);
  if (SH) { await ev(`(() => { const a = G.tabiat._dbg.ninAnch[0]; G.hour = 12; G.car.place(a[0] + 20, a[2] + 20, 0); G.prevP = G.car.p.slice(); G.sim(0.3); G.ui.root.style.visibility = 'hidden'; G.view(a[0] + 5, a[1] + 2.2, a[2] + 6, a[0], a[1] + 0.9, a[2], 11); G.ui.root.style.visibility = ''; return 1; })()`); await shot('tabiat_ninachi'); }

  // 10. unumdorlik: poda yonida 240 qadam sim (renderzsiz) vaqti me'yorda
  r = await ev(`(() => { const h = G.tabiat._dbg.herds[0]; G.car.place(h.cx + 20, h.cz, 0); G.prevP = G.car.p.slice(); G.sim(0.5); const t0 = performance.now(); G.sim(4); return { ms: +((performance.now() - t0) / 240).toFixed(2) }; })()`);
  T_('perf-sim', r.ms < 14, r);
};
