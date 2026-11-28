// Aksessuarlar do'koni (tyuning) sinovi: sotib olish/taqish/saqlov aylanmasi, neon kechasi yonib kunduzi o'chishi,
// mos bo'lmagan transportda spoyler yo'qligi, naklejka raqami, oyna va telefon ko'rinishi. Ishlatish: npm run test:tyuning (avval build). SHOTS=1 — skrinshotlar
export default async ({ page, shot }) => {
  const T = async (name, expr) => { let r; try { r = await page.evaluate(expr); } catch (e) { r = { ok: false, err: e.message }; } const ok = r && r.ok !== false; console.log(`TEST ${name} ${ok ? 'OK' : 'FAIL'}`, JSON.stringify(r).slice(0, 400)); return r; };
  const SH = !!process.env.SHOTS;
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { window._put = (id) => { if (G.player.onFoot) G.live.mount(false); G.pickVehicle(id); const T = G.T, i = Math.floor(T.roads.n * 0.42); G.car.place(T.roads.x[i], T.roads.z[i], Math.atan2(T.roads.tx[i], T.roads.tz[i])); G.prevP = G.car.p.slice(); G.sim(0.4); }; });

  await T('sotib olish: spoyler + naklejka + neon + bezak — pul yechiladi, egalik yoziladi', `(()=>{ _put('sedan'); const A = G.aks, V = G.state.veh; G.state.money = 20000; G.ui.open('boyoq');
    A.set('sp','qanot'); A.set('st','raqam'); A.set('ne','kok'); A.set('dk','ant'); const c = A.cost(A.draft), m0 = G.state.money; const okPay = A.pay();
    const own = V.accOwn.sedan || [], cc = V.acc.sedan || {};
    return { ok: okPay && c === 2200+600+1800+500 && G.state.money === m0 - c && own.includes('qanot') && own.includes('raqam') && own.includes('neon') && own.includes('ant') && cc.sp==='qanot' && cc.ne==='kok', c, pul: m0 - G.state.money, own, cc }; })()`);

  await T("taqish/yechish: sotib olingach bepul, model guruhi yangilanadi", `(()=>{ const A = G.aks, m = G.carModel; const has1 = !!m._aks && m._aks.children.length > 0;
    A.set('sp', null); A.set('st', null); A.set('ne', null); A.set('dk', 'ant'); const c = A.cost(A.draft); const okPay = A.pay(); const has2 = !m._aks || !m._aks.children.length;
    A.set('sp','qanot'); A.set('st','raqam'); A.set('ne','kok'); A.set('dk','ant'); const c2 = A.cost(A.draft); A.pay();
    return { ok: has1 && c === 0 && okPay && has2 && c2 === 0 && m._aks && m._aks.children.length > 0, has1, c, has2, c2 }; })()`);

  await T('saqlov aylanmasi: acc/accOwn saqlanadi va eski saqlovga mos', `(()=>{ G.save(); const s = JSON.parse(localStorage.getItem('safar_save_v2')); const a = s.veh.acc.sedan, o = s.veh.accOwn.sedan;
    return { ok: a && a.sp==='qanot' && a.st==='raqam' && a.ne==='kok' && a.dk.includes('ant') && o.includes('neon'), a, o }; })()`);

  await T('naklejka raqami: 0-99 oraliqda, ikki yon mesh teksturali', `(()=>{ const A = G.aks, m = G.carModel; A.set('st','raqam'); for (let i=0;i<120;i++) A.on(()=>{}).anum('1'); const n99 = A.draft.num; for (let i=0;i<200;i++) A.on(()=>{}).anum('-1'); const n0 = A.draft.num; A.on(()=>{}).anum('1'); A.draft.num = 42; A.apply(); A.pay();
    const stm = m._aks.children.filter((q) => q.material && q.material.map); return { ok: n99===99 && n0===0 && G.state.veh.acc.sedan.num===42 && stm.length===2, n99, n0, num: G.state.veh.acc.sedan.num, meshes: stm.length }; })()`);

  await T('neon: kechasi yonadi, kunduzi o\'chadi (chiroq soni o\'zgarmaydi)', `(()=>{ const m = G.carModel; let lights0 = 0; G.scene.traverse((o)=>{ if (o.isLight) lights0++; });
    G.ui.close(); G.hour = 23.5; G.advance(0.06); const night = m._aksNeon.every((o)=>o.visible); G.hour = 12; G.advance(0.06); const day = m._aksNeon.every((o)=>!o.visible);
    let lights1 = 0; G.scene.traverse((o)=>{ if (o.isLight) lights1++; }); return { ok: night && day && lights0===lights1, night, day, lights0, lights1 }; })()`);

  await T('transport almashsa aksessuar o\'ziniki bo\'ladi (jipda sedan spoyleri yo\'q)', `(()=>{ _put('jip'); const m = G.carModel; const no = !m._aks; _put('sedan'); const yes = G.carModel._aks && G.carModel._aks.children.length>0; return { ok: no && yes, no, yes }; })()`);

  await T('mos emas: traktorga spoyler qurilmaydi, velosipedga neon yo\'q', `(()=>{ const A = G.aks; _put('traktor'); G.ui.open('boyoq'); A.tab = 1; A.set('sp','qanot'); const noSp = !G.carModel._aks;
    const htmlT = A.html(); A.revert(); _put('velo'); const htmlV = G.aks.html(); G.ui.close();
    return { ok: noSp && htmlT.includes('spoyler mos emas') && htmlV.includes("neon o'rnatilmaydi"), noSp }; })()`);

  await T('oyna: Aksessuarlar tabi ochiladi, tugmalar ishlaydi', `(()=>{ _put('sedan'); G.ui.open('boyoq'); const w = document.querySelector('.win'); const t = w.querySelector('[data-a="atab:1"]'); if (!t) return { ok:false, err:'tab yo\\'q' }; t.click();
    const hasSp = w.innerHTML.includes('Spoyler') && w.innerHTML.includes('Neon ost yoritgich'); const b = [...w.querySelectorAll('[data-a="asp:lip"]')][0]; if (b) b.click();
    const drafted = G.aks.draft && G.aks.draft.sp === 'lip'; G.aks.revert(); return { ok: hasSp && drafted, hasSp, drafted }; })()`);

  await T('namuna: oyna yopilsa to\'lanmagan aksessuar bekor bo\'ladi', `(()=>{ const A = G.aks; G.ui.open('boyoq'); A.set('sp','duck'); const d1 = A.draft && A.draft.sp==='duck'; G.ui.close(); G.advance(0.05);
    return { ok: d1 && !A.draft && G.state.veh.acc.sedan.sp === 'qanot', d1, draft: !!A.draft, sp: G.state.veh.acc.sedan.sp }; })()`);

  if (SH) {
    // kunduz: spoyler + naklejka + bezaklar
    await page.evaluate(() => { _put('sedan'); const A = G.aks; A.set('dk','bagaj'); A.set('dk','oyinchoq'); G.state.money = 99999; A.pay(); G.hour = 11; G.cam.mode = 1; G.cam.snap(); G.cam.yawOff = 2.4; G.advance(0.06); });
    await shot('ty_kunduz');
    await page.evaluate(() => { G.cam.yawOff = -2.4 + Math.PI; G.advance(0.04); }); await shot('ty_orqa');
    // kechasi neon
    await page.evaluate(() => { G.hour = 22.8; G.cam.yawOff = 2.0; G.advance(0.08); }); await shot('ty_neon');
    // oyna (desktop)
    await page.evaluate(() => { G.hour = 11; G.advance(0.04); G.ui.open('boyoq'); G.aks.tab = 1; G.ui.open('boyoq'); G.advance(0.3); });
    await shot('ty_oyna');
    // telefon ko'rinishi
    await page.setViewportSize({ width: 390, height: 780 });
    await page.evaluate(() => { G.ui.close(); G.ui.open('boyoq'); G.advance(0.2); }); await shot('ty_telefon');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => { G.ui.close(); });
  }
};
