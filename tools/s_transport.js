// Yangi transportlar sinovi (tuk-tuk, kabriolet, sport-moto): do'konda sotib olish, minish, 5 soniya tez haydash, tushish;
// tuk-tukda bitta old g'ildirak va rul burilishi, kabrioletda salon kamerasi, sport-motoda salon yo'qligi, ovoz turi.
// Ishlatish: npm run test:transport (avval npm run build). SHOTS=1 — skrinshotlar shots/ ga.
export default async ({ page, shot }) => {
  const T = async (name, expr) => { let r; try { r = await page.evaluate(expr); } catch (e) { r = { ok: false, err: e.message }; } const ok = r && r.ok !== false; console.log(`TEST ${name} ${ok ? 'OK' : 'FAIL'}`, JSON.stringify(r).slice(0, 400)); return r; };
  const SH = !!process.env.SHOTS;
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { G.save = () => {}; window._road = (k) => { const T = G.T, i = Math.floor(T.roads.n * k); return [T.roads.x[i], T.roads.z[i], Math.atan2(T.roads.tx[i], T.roads.tz[i])]; };
    window._put = (id, k = 0.5) => { if (G.player.onFoot) G.live.mount(false); G.pickVehicle(id); const [x, z, y] = _road(k); G.car.place(x, z, y); G.prevP = G.car.p.slice(); G.sim(0.6); }; });

  await T("ro'yxat: 25 transport, uchta yangisi bor", `(()=>{ const V = G.ui && 0; const { veh } = G.state; const ids = ['tuktuk','kabriolet','sportmoto'];
    return { ok: ids.every((id) => !!G.vehById[id]) && G.VEHICLES.length === 25, n: G.VEHICLES ? G.VEHICLES.length : 0 }; })()`);

  for (const [id, minKmh] of [['tuktuk', 38], ['kabriolet', 78], ['sportmoto', 80]]) {
    await T(`${id}: sotib olish (narx yechiladi, garajga tushadi)`, `(()=>{ const st = G.state, v = G.vehById['${id}']; st.veh.own = st.veh.own.filter((q) => q !== '${id}');
      G.state.money = v.price + 500; const ok1 = G.buyVehicle('${id}'); return { ok: ok1 && st.veh.own.includes('${id}') && G.state.money === 500, money: G.state.money }; })()`);
    await T(`${id}: minish (haydovchi ko'rinadi, ovoz turi to'g'ri)`, `(()=>{ _put('${id}'); const m = G.carModel;
      const eng = { tuktuk: 'tuktuk', kabriolet: 'retro', sportmoto: 'motosport' }['${id}']; G.audio.setEngine('${id}');
      return { ok: m.id === '${id}' && !G.player.onFoot && m.rider && m.rider.visible && G.audio.engName === eng, eng: G.audio.engName }; })()`);
    await page.keyboard.down('KeyW');
    await T(`${id}: 5 soniya tez haydash (ag'darilmaydi)`, `(()=>{ const p0 = G.car.p.slice(); G.sim(5); const d = Math.hypot(G.car.p[0] - p0[0], G.car.p[2] - p0[2]);
      return { ok: G.car.fwd * 3.6 > ${minKmh} && G.car.upY > 0.9 && d > 20, kmh: +(G.car.fwd * 3.6).toFixed(0), d: +d.toFixed(0), up: +G.car.upY.toFixed(2) }; })()`);
    await page.keyboard.up('KeyW');
    await T(`${id}: tushish va qayta minish`, `(()=>{ G.sim(2.5); G.live.dismount(true); const a = G.player.onFoot; G.live.mount(); return { ok: a && !G.player.onFoot, a }; })()`);
  }

  await T("tuk-tuk: bitta old g'ildirak (markazda) va rul bilan buriladi", `(()=>{ _put('tuktuk'); const m = G.carModel, f = m.wheels.find((w) => w.z > 0);
    G.car.steer = 0.4; G.syncWheels ? 0 : 0; G.advance(0.03); return { ok: f && f.x === 0 && m.wheels.length === 3 && Math.abs(f.pivot.rotation.y - G.car.steer) < 0.05 && m.fork && Math.abs(m.fork.rotation.y - G.car.steer) < 0.05, n: m.wheels.length, fx: f && f.x, ry: f && +f.pivot.rotation.y.toFixed(2) }; })()`);
  await T("kabriolet: salon kamerasi ishlaydi (ochiq tepa, haydovchi bor)", `(()=>{ _put('kabriolet'); G.cam.mode = 4; G.cam.snap(); G.advance(0.05); const ok1 = G.cam.mode === 4 && G.cam.salonOk; G.cam.mode = 0; return { ok: ok1 }; })()`);
  await T("sport-moto: salon kamerasi yo'q (mototsikl)", `(()=>{ _put('sportmoto'); G.cam.mode = 4; G.cam.snap(); G.advance(0.05); const m2 = G.cam.mode; G.cam.mode = 0; return { ok: m2 !== 4, m2 }; })()`);
  await T("saqlov: eski own ro'yxati buzilmaydi", `(()=>{ const st = G.state; const bk = st.veh.own.slice(); st.veh.own = ['velo', 'jip']; st.veh.cur = 'jip';
    G.pickVehicle('jip'); const ok1 = G.carModel.id === 'jip' && st.veh.own.length === 2; st.veh.own = bk; return { ok: ok1 }; })()`);

  if (SH) {
    const pose = async (id, name, yaw = 2.5, drive = 0) => {
      await page.evaluate(({ id, yaw }) => { _put(id, 0.42); G.dunyo && G.dunyo.set && G.dunyo.set(null); G.time = 0.45; G.cam.mode = 1; G.cam.snap(); G.cam.yawOff = yaw; G.advance(0.05); }, { id, yaw });
      if (drive) { await page.keyboard.down('KeyW'); await page.evaluate((d) => { G.sim(d); G.cam.mode = 0; G.cam.snap(); G.advance(0.05); }, drive); await page.keyboard.up('KeyW'); }
      await shot(name);
    };
    await pose('tuktuk', 't_tuktuk');
    await pose('tuktuk', 't_tuktuk_orqa', -2.2);
    await pose('kabriolet', 't_kabriolet');
    await pose('kabriolet', 't_kabriolet_orqa', -0.7);
    await page.evaluate(() => { _put('kabriolet', 0.42); G.time = 0.45; G.cam.mode = 4; G.cam.snap(); G.advance(0.05); }); await shot('t_kabriolet_salon'); await page.evaluate(() => { G.cam.mode = 0; });
    await pose('sportmoto', 't_sportmoto');
    await pose('sportmoto', 't_sportmoto_yol', 2.5, 4);
  }
};
