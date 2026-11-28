// Haydash imkoniyatlari sinovi (haydash.js): kruiz-kontrol [K], ag'darilganda o'nglash taklifi, radar ogohlantirishi,
// GPS burilish strelkasi, jonli drift ko'rsatkichi, orqaga qarash kamerasi, taksida masofa, sensor rul sezgirligi, sozlamalar va yordam oynasi.
// Ishlatish: npm run test:imkoniyat (avval npm run build). SHOTS=1 — skrinshotlar
export default async ({ page, shot }) => {
  const ready = () => page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  const T = async (name, expr) => { let r; try { r = await page.evaluate(expr); } catch (e) { r = { ok: false, err: e.message }; } const ok = r && r.ok !== false; console.log(`TEST ${name} ${ok ? 'OK' : 'FAIL'}`, JSON.stringify(r).slice(0, 360)); return r; };
  const SH = !!process.env.SHOTS, snap = async (n) => { if (SH) await shot('im_' + n); };
  await ready();
  await page.evaluate(() => { G.save = () => {}; G.mode = 'play'; G.state.set.autogas = false; });

  // uchish yo'lagi — tekis to'g'ri yo'l: kruiz va orqaga kamera shu yerda sinaladi
  const toRunway = `(()=>{ const rw=G.site.runway; G.car.place(rw.x0+60, rw.z, Math.PI/2); G.prevP=G.car.p.slice(); G.cam.snap(); G.cam.mode=0; })()`;

  // ---------- 1. Kruiz-kontrol ----------
  await T('kruiz: sekin turganda yoqilmaydi', `(()=>{ ${toRunway}; G.haydash.cruiseOff(true); G.haydash.cruiseToggle(); return { ok: !G.haydash.cruise.on }; })()`);
  await T('kruiz: [K] bilan yoqiladi va tezlikni ushlab turadi', `(()=>{ G.input.keys.add('KeyW'); G.sim(4); G.input.keys.delete('KeyW');
    const v0=G.car.fwd*3.6; G.input.pressed.add('KeyK'); G.sim(0.05); const on=G.haydash.cruise.on;
    G.sim(5); const v1=G.car.fwd*3.6, tgt=G.haydash.cruise.v*3.6;
    return { ok: on && v0>=20 && Math.abs(v1-tgt)<6 && G.input.state.throttle>0, v0:Math.round(v0), v1:Math.round(v1), tgt:Math.round(tgt) }; })()`);
  await T('kruiz: HUD belgisi va ekran tugmasi', `(()=>{ G.sim(0.05); G.advance(0.05); const e=document.getElementById('cruise');
    const b=[...document.querySelectorAll('#h-bar .ab')].find(q=>/Kruiz/.test(q.textContent));
    return { ok: e && e.style.display!=='none' && /KRUIZ/.test(e.textContent) && !!b, t:e&&e.textContent, bar:b&&b.textContent }; })()`);
  await snap('kruiz');
  await T("kruiz: tormoz bosilsa o'chadi", `(()=>{ G.input.keys.add('KeyS'); G.sim(0.2); G.input.keys.delete('KeyS'); const off=!G.haydash.cruise.on; G.sim(1); return { ok: off && G.input.state.throttle===0 }; })()`);
  await T("kruiz: gaz bosilsa ham o'chadi", `(()=>{ G.input.keys.add('KeyW'); G.sim(3); G.input.keys.delete('KeyW'); G.input.pressed.add('KeyK'); G.sim(0.05); const on=G.haydash.cruise.on; G.input.keys.add('KeyW'); G.sim(0.2); G.input.keys.delete('KeyW'); return { ok: on && !G.haydash.cruise.on }; })()`);

  // ---------- 6. Orqaga qarash kamerasi (sozlama, standart o'chiq) ----------
  await T('orqaga kamera: standart holatda ishlamaydi', `(()=>{ ${toRunway}; G.cam.yawOff=0; G.state.set.rearCam=false; G.input.keys.add('KeyS'); G.sim(2.5); G.input.keys.delete('KeyS'); const y=Math.abs(G.cam.yawOff); G.input.keys.add('Space'); G.sim(1); G.input.keys.delete('Space'); return { ok: y<0.3 && G.state.set.rearCam===false, y:+y.toFixed(2) }; })()`);
  await T('orqaga kamera: yoqilganda orqaga qaraydi va qaytadi', `(()=>{ ${toRunway}; G.cam.yawOff=0; G.state.set.rearCam=true; G.input.keys.add('KeyS'); G.sim(2.5); const y1=Math.abs(G.cam.yawOff); G.input.keys.delete('KeyS'); G.input.keys.add('Space'); G.sim(0.6); G.input.keys.delete('Space'); G.input.keys.add('KeyW'); G.sim(3); G.input.keys.delete('KeyW'); const y2=Math.abs(G.cam.yawOff); G.state.set.rearCam=false; G.input.keys.add('Space'); G.sim(1.5); G.input.keys.delete('Space');
    return { ok: y1>2 && y2<0.5, y1:+y1.toFixed(2), y2:+y2.toFixed(2) }; })()`);

  // ---------- 2. Ag'darilganda o'nglash taklifi ----------
  await T("o'nglash taklifi: 3 soniya yonboshda tursa chiqadi", `(()=>{ ${toRunway}; const c=G.car, s0=c.step; c.step=()=>{}; c.R[4]=0.4; c.speed=0; c.fwd=0;
    G.sim(2); const early=document.getElementById('rollhint').style.display==='none';
    G.sim(1.5); const shown=document.getElementById('rollhint').style.display!=='none';
    c.step=s0; c.place(c.p[0],c.p[2],Math.PI/2); G.prevP=c.p.slice(); G.sim(0.3); const hid=document.getElementById('rollhint').style.display==='none';
    return { ok: early && shown && hid, early, shown, hid }; })()`);
  await page.evaluate(() => { const c = G.car, s0 = c.step; c.step = () => {}; c.R[4] = 0.4; c.speed = 0; G.sim(3.3); G.advance(0.05); c.step = s0; window._rs0 = s0; });
  await snap('onglash');
  await page.evaluate(() => { const c = G.car; c.place(c.p[0], c.p[2], Math.PI / 2); G.prevP = c.p.slice(); G.sim(0.3); });

  // ---------- 3. Radar ogohlantirishi ----------
  await T('radar: 170 m qolganda bir marta ogohlantiradi', `(()=>{ const r=G.acts.acts.find(a=>a.cat==='radar'); r._warn=0;
    G.car.place(r.x-r.tx*165, r.z-r.tz*165, Math.atan2(r.tx,r.tz)); G.prevP=G.car.p.slice(); G.cam.snap();
    G.input.keys.add('KeyW'); G.sim(4);
    const t1=[...document.querySelectorAll('.toast')].filter(e=>/Radar/.test(e.textContent)).length;
    G.sim(2); G.input.keys.delete('KeyW');
    const t2=[...document.querySelectorAll('.toast')].filter(e=>/Radar/.test(e.textContent)).length;
    return { ok: t1===1 && t2===1 && r._warn===1, t1, t2 }; })()`);
  await page.evaluate(() => G.advance(0.05)); await snap('radar');

  // ---------- 4. GPS burilish strelkasi ----------
  await T("burilish strelkasi: keskin burilish oldidan o'ngga ko'rsatadi", `(()=>{ ${toRunway}; const p=G.car.p, rp=[];
    for(let d=0; d<=110; d+=5) rp.push([p[0]+d, p[2]]);          // 110 m to'g'ri (+x)
    for(let d=5; d<=60; d+=5) rp.push([p[0]+110, p[2]+d]);       // keyin +z tomonga 90° burilish
    G.way=null; G.routePts=rp; G.input.keys.add('KeyW'); G.sim(3);
    const e=document.getElementById('turnhint'); const shown=e.style.display!=='none', txt=e.textContent;
    G.input.keys.delete('KeyW'); return { ok: shown && /➡/.test(txt) && /o'ngga/.test(txt) && /m/.test(txt), txt }; })()`);
  await page.evaluate(() => G.advance(0.05)); await snap('burilish');
  await T("burilish strelkasi: to'g'ri yo'lda ko'rinmaydi", `(()=>{ const p=G.car.p, rp=[]; for(let d=0; d<=160; d+=5) rp.push([p[0]+d, p[2]]);
    G.routePts=rp; G.input.keys.add('KeyW'); G.sim(1); G.input.keys.delete('KeyW');
    const hid=document.getElementById('turnhint').style.display==='none'; G.routePts=null; G.input.keys.add('Space'); G.sim(1.5); G.input.keys.delete('Space'); return { ok: hid }; })()`);

  // ---------- 5. Jonli drift ko'rsatkichi (chellenjda kombo bilan) ----------
  await T('drift: chellenjda jonli DRIFT xN ko\'rinadi', `(()=>{ const a=G.acts.acts.find(x=>x.type==='drift'); const pl=G.site.places[a.place];
    G.car.place(pl.x+4, pl.z+4, 0); G.prevP=G.car.p.slice(); G.startAct(a); G.act.state='run'; G.act.score=345; G.act.combo=2.4; G.act.drifting=true;
    G.ui.update(0.016); const t=document.getElementById('drift').textContent; const ok1=/DRIFT/.test(t) && /345/.test(t) && /x2.4/.test(t);
    G.endAct(false,'cancel'); G.ui.update(0.016); return { ok: ok1 && document.getElementById('drift').textContent==='', t }; })()`);

  // ---------- 7. Taksida manzil masofasi ----------
  await T('taksi: HUDda manzilgacha masofa', `(()=>{ const h=G.site.places.bogiston; G.car.place(h.x+10,h.z+10,0); G.prevP=G.car.p.slice();
    if (G.carModel.id==='velo') G.setVehicle('jip');
    G.ish.startTaksi(); const J=G.ish.cur; if(!J) return {ok:false, why:'ish boshlanmadi'};
    G.sim(1.1); const t1=document.querySelector('.jobhud').textContent; const ok1=/kutmoqda/.test(t1) && /\\d+ (m|km)/.test(t1);
    G.ish.dbg.pickUp(); G.sim(1.1); const t2=document.querySelector('.jobhud').textContent; const ok2=/manzilga/.test(t2) && /\\d+(\\.\\d+)? (m|km)/.test(t2);
    G.ish.quit(); return { ok: ok1 && ok2, t1:t1.slice(0,80), t2:t2.slice(0,80) }; })()`);
  await page.evaluate(() => G.advance(0.05)); await snap('taksi');

  // ---------- 8. Sensor rul sezgirligi ----------
  await T('rul sezgirligi: steerK sensor ruliga ko\'paytiriladi', `(()=>{ const inp=G.input;
    G.state.set.steerK=0.7; G.sim(0.05); inp.touch.jx=-1; const a=inp.poll().steer;
    G.state.set.steerK=1.4; G.sim(0.05); inp.touch.jx=-0.5; const b=inp.poll().steer;
    inp.touch.jx=1; const c=inp.poll().steer; // 1×1.4 → 1 ga qisqaradi
    inp.touch.jx=0; G.state.set.steerK=1; G.sim(0.05); inp.keys.add('KeyA'); const d=inp.poll().steer; inp.keys.delete('KeyA'); // klaviaturaga ta'sir qilmaydi
    return { ok: Math.abs(a-0.7)<1e-6 && Math.abs(b-0.7)<1e-6 && c===-1 && d===1, a, b, c, d }; })()`);

  // ---------- 9. Sozlamalar va yordam oynasi ----------
  await T('sozlamalar: yangi qatorlar bor', `(()=>{ document.documentElement.classList.add('touch'); G.ui.open('settings',{back:'pause'});
    const t=document.querySelector('#screen .win').textContent;
    const ok1=/Orqaga yurishda kamera/.test(t) && /Rul sezgirligi/.test(t);
    const rows=[...document.querySelectorAll('#screen .row')]; const rr=rows.find(r=>/Orqaga yurishda/.test(r.textContent)).querySelector('button');
    const was=G.state.set.rearCam; rr.click(); const flip=G.state.set.rearCam!==was; rr.click();
    const sr=rows.find(r=>/Rul sezgirligi/.test(r.textContent)).querySelector('button'); const l0=sr.textContent; sr.click(); const l1=sr.textContent; sr.click(); sr.click(); // aylanib qaytadi
    return { ok: ok1 && flip && l0!==l1 && sr.textContent===l0 && G.state.set.steerK===1, l0, l1 }; })()`);
  await page.evaluate(() => G.advance(0.05)); await snap('sozlamalar');
  await T('yordam: Kruiz-kontrol yozilgan', `(()=>{ G.ui.open('help',{back:'pause'}); const t=document.querySelector('#screen .win').textContent; G.ui.close(); document.documentElement.classList.remove('touch'); return { ok: /Kruiz-kontrol/.test(t) && /o'nglash/.test(t) }; })()`);

  // ---------- telefon 390px: yangi sozlamalar oynasi sig'adi ----------
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { G.ui.open('settings', { back: 'pause' }); });
  await page.waitForTimeout(150);
  await T("telefon 390px: sozlamalar sig'adi", `(()=>{ const w=document.querySelector('#screen .win'), r=w.getBoundingClientRect(); const over=[...w.querySelectorAll('*')].filter(e=>{ const b=e.getBoundingClientRect(); return b.width>0 && (b.right>innerWidth+1 || b.left<-1); }).length; G.ui.close(); return { ok: r.left>=0 && r.right<=innerWidth+1 && over===0, over }; })()`);

  // faqat skrinshot uchun: telefon (yotiq) — kruiz chipi va ekran tugmalari
  if (SH) {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => { G.ui.touchOn(); const rw = G.site.runway; G.car.place(rw.x0 + 80, rw.z, Math.PI / 2); G.prevP = G.car.p.slice(); G.cam.snap();
      G.input.keys.add('KeyW'); G.sim(4); G.input.keys.delete('KeyW'); G.haydash.cruiseToggle(); G.sim(0.5); G.advance(0.1); });
    await snap('phone');
  }
};
