// Uy va binolar ichidagi mayda detallar sinovi (living.js, interior.js, player.js, hayot.js, home.js, uy2.js, uy3.js):
// telefondan yaxshilash joydan siljitmaydi, uy ichida yaxshilash — yangi xonalarga o'tadi; xonada sakraganda bosh shiftdan o'tmaydi; chiroq har ichki makonniki alohida;
// chiqishda eshik oldida; ichki eshik tabaqalari ochilib-yopiladi; xona almashganda kamera sakramaydi; zina → balkon (yiqilmaydi, saqlov, qaytish);
// hovli darvozasi va garaj darvozasi o'zi ochiladi/yopiladi; kulba ayvonchasi va uy zinapoyasida oyoq taxtaga botmaydi. SHOTS=0 — skrinshotsiz
export default async ({ page, shot: shot0 }) => {
  const shots = process.env.SHOTS !== '0';
  const shot = async (n) => { if (!shots) return; await page.evaluate('G.advance(0.05)'); for (let k = 0; ; k++) { try { return await shot0(n); } catch (e) { if (k >= 3) throw e; console.log('skrinshot sekin, qayta:', n); } } };
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  const ev = (js) => page.evaluate(js), T_ = (n, ok, info) => console.log('TEST uy', n, ok ? 'OK' : 'FAIL', JSON.stringify(info));
  await ev(`window.press = (c) => { G.input.pressed.add(c); G.advance(1 / 60); }; window.H = G.site.places.uy.home; window.IN = G.interior; window.U3 = G.uy3; G.state.money = 200000; G.live.dismount(true); G.hour = 11; G.freezeTime = true; G.sim(0.2);
    window.loc = (p) => { const dx = p[0] - H.x, dz = p[2] - H.z, c = Math.cos(H.yaw), s = Math.sin(H.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
    window.walk = (yaw, secs) => { const p = G.player; for (let t = 0; t < secs; t += 1 / 60) { p.v[0] = Math.sin(yaw) * 3.7; p.v[2] = Math.cos(yaw) * 3.7; G.sim(1 / 60); } }; 1`);

  // 1. telefondan uyni yaxshilash: uzoqda turgan o'yinchi uy darvozasiga uchib ketmaydi
  let r = await ev(`(() => { G.player.place(H.x + 300, H.z + 200, 0); G.sim(0.3); const a = G.player.p.slice(); const ok = G.live.upgradeHome(); G.sim(0.2); return { ok, lvl: G.state.home.lvl, moved: +Math.hypot(G.player.p[0] - a[0], G.player.p[2] - a[2]).toFixed(2) }; })()`);
  T_('upgrade-far', r.ok && r.lvl === 1 && r.moved < 0.5, r);

  // 2. uy ichida (uy daftari) yaxshilash: ichkarida qoladi, xonalar yangi darajaga o'tadi
  r = await ev(`(() => { G.player.place(H.door[0], H.door[1], 0); G.sim(0.3); G.hayot.enterHome(); G.sim(0.3); const ok = G.live.upgradeHome(); G.sim(0.3); const p = G.player.p;
    return { ok, lvl: G.state.home.lvl, inside: IN.inside, ilvl: IN.H.lvl, inBox: Math.abs(p[0] - IN.H.o[0]) < 12 && Math.abs(p[2] - IN.H.o[2]) < 12 }; })()`);
  T_('upgrade-inside', r.ok && r.inside === 'home' && r.ilvl === r.lvl && r.lvl === 2 && r.inBox, r);

  // 3. xonada sakrash: bosh shiftdan o'tmaydi (kulbaning shifti eng past)
  r = await ev(`(() => { const p = G.player; let mx = 0; G.input.pressed.add('Space'); for (let i = 0; i < 90; i++) { G.advance(1 / 60); mx = Math.max(mx, p.p[1]); } return { head: +(mx - IN.H.o[1] + 1.9).toFixed(2), h: IN.H.h, cam: +(G.camera.position.y - IN.H.o[1]).toFixed(2) }; })()`);
  T_('jump-ceiling', r.head <= r.h + 0.01 && r.cam < r.h, r);

  // 4. chiroq: uyda o'chirilgan chiroq do'konni qorong'i qilmaydi, uyga qaytganda — o'chiq holicha
  r = await ev(`(() => { const sp = G.hayot.spot('switch'); G.hayot.spotAct(sp); const home0 = IN.lights; IN.exit(); G.sim(0.2); IN.enter('shop'); G.sim(0.2); const shop = IN.lights; IN.exit(); G.sim(0.1); G.hayot.enterHome(); G.sim(0.1); const back = IN.lights; G.hayot.spotAct(G.hayot.spot('switch')); return { home0, shop, back, now: IN.lights }; })()`);
  T_('lights-per-room', r.home0 === false && r.shop === true && r.back === false && r.now === true, r);

  // 5. chiqish: eshik oldida, hovliga (yo'lga) qarab
  r = await ev(`(() => { IN.exit(); G.sim(0.2); const p = G.player.p; return { d: +Math.hypot(p[0] - H.door[0], p[2] - H.door[1]).toFixed(2), yaw: +Math.abs(Math.atan2(Math.sin(G.player.yaw - H.yaw), Math.cos(G.player.yaw - H.yaw))).toFixed(2) }; })()`);
  T_('exit-at-door', r.d < 0.6 && r.yaw < 0.2, r);

  // 6. ichki eshiklar (ikki qavatli uy): yaqinlashganda ochiladi, uzoqlashganda yopiladi
  r = await ev(`(() => { G.state.home.lvl = 3; G.live.applyHome(); G.sim(0.1); G.hayot.enterHome(); G.sim(0.3); const n = U3.doors.length, d = U3.doors[0];
    G.player.place(d.cx + 0.6, d.cz + 0.6, 0); G.sim(1.2); const open = +d.k.toFixed(2), rot = +Math.abs(d.piv.rotation.y).toFixed(2); G.player.place(IN.H.o[0] + IN.H.entry[0], IN.H.o[2] + IN.H.entry[1], 0); G.sim(1.5);
    return { n, open, rot, closed: +d.k.toFixed(2) }; })()`);
  T_('inner-doors', r.n >= 3 && r.open > 0.95 && r.rot > 1.3 && r.closed < 0.05, r);
  await ev(`(() => { const d = U3.doors[0]; G.player.place(d.cx - 0.9, d.cz - 0.3, 0.5); G.sim(1.0); G.cam.yawOff = 0.6; G.advance(0.4); return 1; })()`);
  await shot('uy_door');

  // 6b. ichki makon ko'rinadi: kirishda devorlar chiziladi (grp.visible), chiqishda yashirinadi — «suv ustida qolib ketish» xatosi qaytmasin
  r = await ev(`(() => { IN.exit(); G.sim(0.2); G.hayot.enterHome(); G.sim(0.2); const a = IN.H.grp.visible; IN.exit(); G.sim(0.2); const b = IN.H.grp.visible; G.hayot.enterHome(); G.sim(0.2); return { a, b, c: IN.H.grp.visible }; })()`);
  T_('interior-visible', r.a === true && r.b === false && r.c === true, r);

  // 7. xona almashganda kamera sakramaydi va xonadan chiqmaydi (yashash xonasi → yotoqxona)
  r = await ev(`(() => { const I = IN.H, o = I.o, dr = I.doors.find((q) => q.ax === 'z' && !q.exit), x = o[0] + (dr.a + dr.b) / 2; G.player.place(x, o[2] + dr.c - 1.4, 0); G.sim(0.8); let jump = 0, prev = G.camera.position.clone(), out = 0;
    for (let i = 0; i < 160; i++) { const p = G.player; p.v[0] = 0; p.v[2] = 2.2; G.sim(1 / 60); const c = G.camera.position; jump = Math.max(jump, c.distanceTo(prev)); prev = c.clone(); const b = I.box; if (c.x < o[0] + b[0] - 0.01 || c.x > o[0] + b[2] + 0.01 || c.z < o[2] + b[1] - 0.01 || c.z > o[2] + b[3] + 0.01 || c.y > o[1] + I.h) out++; }
    return { jump: +jump.toFixed(2), out, room: G.region }; })()`);
  T_('cam-room-switch', r.jump < 0.45 && r.out === 0 && r.room === 'Yotoqxona', r);

  // 8. zina → balkon: zina bor, balkonda yuriladi, panjaradan yiqilmaydi, saqlov kirilgan joyni yozadi, qaytish — zina yonida
  r = await ev(`(() => { const sp = G.hayot.spot('stairs'); if (!sp) return { sp: 0 }; G.player.place(sp.x, sp.z, sp.yaw); G.sim(0.3); const pr = G.live.prompt;
    press('KeyE'); G.sim(0.3); const B = U3.bal; if (!B) return { sp: 1, pr, bal: 0 }; const y0 = B.b.y, on0 = +(G.player.p[1] - y0).toFixed(2);
    walk(H.yaw, 3); const l1 = loc(G.player.p), y1 = +(G.player.p[1] - y0).toFixed(2); walk(H.yaw + Math.PI / 2, 4); const l2 = loc(G.player.p), y2 = +(G.player.p[1] - y0).toFixed(2);
    G.save(); const f = G.state.foot, saved = f ? +Math.hypot(f[0] - H.door[0], f[1] - H.door[1]).toFixed(2) : -1;
    return { sp: 1, pr, on0, y1, y2, z1: +(l1[1] - B.b.ze).toFixed(2), x2: +(Math.abs(l2[0]) - B.b.bw / 2).toFixed(2), saved, still: !!U3.bal, inside: IN.inside }; })()`);
  T_('balcony', r.sp && /balkon/i.test(r.pr) && Math.abs(r.on0) < 0.05 && Math.abs(r.y1) < 0.05 && Math.abs(r.y2) < 0.05 && r.z1 < 0 && r.x2 < 0 && r.saved >= 0 && r.saved < 0.6 && r.still && !r.inside, r);
  await ev(`(() => { const B = U3.bal.b, p = H.W(-1.2, B.zf + 1.2); G.player.place(p[0], p[1], H.yaw); G.sim(0.3); G.cam.heading = H.yaw + Math.PI + 0.5; G.cam.snap(); G.advance(0.4); return 1; })()`);
  await shot('uy_balcony');
  r = await ev(`(() => { const B = U3.bal.b, q = H.W(0, B.zf + 0.7); G.player.place(q[0], q[1], H.yaw + Math.PI); G.sim(0.3); const pr = G.live.prompt; press('KeyE'); G.sim(0.3); const sp = G.hayot.spot('stairs');
    return { pr, inside: IN.inside, bal: !!U3.bal, d: sp ? +Math.hypot(G.player.p[0] - sp.x, G.player.p[2] - sp.z).toFixed(2) : -1 }; })()`);
  T_('balcony-back', /Uyga qaytish/.test(r.pr) && r.inside === 'home' && !r.bal && r.d >= 0 && r.d < 0.5, r);
  await ev(`(() => { const sp = G.hayot.spot('stairs'); G.player.place(sp.x + 0.6, sp.z - 1.2, -0.9); G.sim(0.4); G.cam.yawOff = -0.8; G.advance(0.4); return 1; })()`);
  await shot('uy_stairs');
  r = await ev(`(() => { IN.exit(); G.sim(0.2); const B = { ...H.balc[3] }; const zf = B.hz + B.d / 2, p = H.W(0, zf + 1.0); G.player.place(p[0], p[1], 0); G.sim(0.3); return { ground: +(G.player.p[1] - H.y).toFixed(2), bal: !!U3.bal }; })()`);
  T_('balcony-off-outside', !r.bal && r.ground < 2.5, r);

  // 9. hovli darvozasi: uzoqda — yopiq va to'sadi, yaqinlashganda ochiladi
  r = await ev(`(() => { const g = H.gates[U3.lvKey()]; G.player.place(H.gate[0] + 0, H.gate[1] + 60 * 0, 0); const far = H.W(0, 60); G.player.place(far[0], far[1], 0); G.sim(4); const closed = +g.k.toFixed(2), shut = !g.shut.dead, rot = +Math.abs(g.leaves[0].hinge.rotation.y).toFixed(2);
    const nr = H.W(0, 20); G.player.place(nr[0], nr[1], H.yaw + Math.PI); G.sim(2); return { closed, shut, rot, open: +g.k.toFixed(2), shut2: !g.shut.dead }; })()`);
  T_('yard-gate', r.closed === 0 && r.shut && r.rot > 1.5 && r.open === 1 && !r.shut2, r);
  await ev(`(() => { const g = H.gates[U3.lvKey()]; const far = H.W(0, 60); G.player.place(far[0], far[1], 0); G.sim(4); const v = H.W(-3, 24); G.player.place(v[0], v[1], H.yaw + Math.PI); G.sim(0.05); G.cam.heading = H.yaw + Math.PI - 0.2; G.cam.snap(); G.advance(0.3); return g.k; })()`);
  await shot('uy_gate_closed');
  // yopiq darvoza piyodani o'tkazmaydi (sinov uchun ochilishi taqiqlanadi)
  r = await ev(`(() => { const g = H.gates[U3.lvKey()]; g.k = 0; g.tgt = 0; const keep = H.gates; H.gates = null; g.shut.dead = false; const p = H.W(0, H.FZ + 1.2); G.player.place(p[0], p[1], H.yaw + Math.PI); walk(H.yaw + Math.PI, 2); const l = loc(G.player.p); H.gates = keep; return { z: +(l[1] - H.FZ).toFixed(2) }; })()`);
  T_('gate-blocks', r.z > -0.1, r);

  // 10. garaj: ko'tarma darvoza uzoqda yopiladi, yaqinlashganda ochiladi
  r = await ev(`(() => { G.uy2.buy('garage'); G.sim(0.2); const D = G.uy2.gDoorObj(); if (!D) return { d: 0 }; const far = H.W(0, 70); G.player.place(far[0], far[1], 0); G.sim(5); const closed = +D.k.toFixed(2), seg = !D.seg.dead, sc = +D.mesh.scale.y.toFixed(2);
    const g = G.uy2.gDoor(); G.player.place(g[0], g[1], 0); G.sim(2.5); return { d: 1, closed, seg, sc, open: +D.k.toFixed(2), seg2: !D.seg.dead, sc2: +D.mesh.scale.y.toFixed(2) }; })()`);
  T_('garage-door', r.d && r.closed === 0 && r.seg && r.sc > 0.9 && r.open === 1 && !r.seg2 && r.sc2 < 0.1, r);

  // 11. zinapoya va ayvoncha: oyoq taxtaga botmaydi (ikki qavatli uy zinapoyasi, kulba ayvonchasi)
  r = await ev(`(() => { const s = H.stepsAt[3]; if (!s) return { s: 0 }; const p = H.W(0.4, s.hz + s.zf + 0.95); G.player.place(p[0], p[1], 0); G.sim(0.4); const gy = G.T.gridHeight(p[0], p[1]); return { s: 1, up: +(G.player.p[1] - gy).toFixed(2) }; })()`);
  T_('house-steps', !r.s || r.up > 0.05, r);
  r = await ev(`(() => { G.state.home.lvl = 1; G.live.applyHome(); G.sim(0.2); const s = H.stepsAt[1], p = H.W(0.8, 0.6); G.player.place(p[0], p[1], H.yaw + Math.PI); G.sim(0.5); return { d: +(G.player.p[1] - (H.y + s.base + 0.08)).toFixed(2) }; })()`);
  T_('kulba-deck', Math.abs(r.d) < 0.03, r);
  await ev(`(() => { G.cam.heading = H.yaw + Math.PI * 0.75; G.cam.snap(); G.advance(0.4); return 1; })()`);
  await shot('uy_kulba_deck');
  // ayvonchadan zinacha bo'ylab tushib yerga qaytadi
  r = await ev(`(() => { walk(H.yaw, 3); const p = G.player.p, gy = G.T.ground(p[0], p[2], p[1] + 0.7).y; return { stuck: +(p[1] - G.T.gridHeight(p[0], p[2])).toFixed(2), z: +loc(p)[1].toFixed(1) }; })()`);
  T_('kulba-steps-down', r.z > 3 && Math.abs(r.stuck) < 0.15, r);
};
