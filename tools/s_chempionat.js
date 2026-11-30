// Chempionat sinovi: ligalar tuzilishi, qulf, raqib koeffitsienti, bosqich yutish/yutqazish (avtopilot bilan ham),
// ochko jadvali, mavsum yakuni (kubok, pul, keyingi liga), qayta o'ynash, oynalar (390px), saqlov. Ishlatish: npm run test:chempionat (avval npm run build). SHOTS=1 — skrinshotlar
export default async ({ page, shot }) => {
  const ready = () => page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  const reload = async () => { await page.evaluate(() => { window.onbeforeunload = null; }); await page.reload({ timeout: 120000 }); await ready(); };
  const T = async (name, expr) => { let r; try { r = await page.evaluate(expr); } catch (e) { r = { ok: false, err: e.message }; } const ok = r && r.ok !== false; console.log(`TEST ${name} ${ok ? 'OK' : 'FAIL'}`, JSON.stringify(r).slice(0, 500)); return r; };
  const SH = !!process.env.SHOTS, snap = async (n) => { if (SH) await shot('ch_' + n); };
  await ready();
  await page.evaluate(() => { localStorage.clear(); }); await reload();
  await page.evaluate(() => { window._save = G.save; G.save = () => {}; G.state.money = 5000; G.mode = 'play'; });

  await T('tuzilish: 3 liga, bosqichlar mavjud poygalar, acts/yulduz o\'zgarmagan', `(()=>{ const C=G.chempionat, S=G.state.chemp; return { ok: !!C && C.LIGAS.length===3 && C.LIGAS[0].stages.length===3 && C.LIGAS[1].stages.length===4 && C.LIGAS[2].stages.length===5 && C.LIGAS.every(L=>L.stages.every(id=>!!C.stageDef(id))) && C.LIGAS[2].stages.some(id=>id[0]==='a') && G.acts.acts.length===102 && G.maxStars===306 && S.liga===0 && S.bosqich===0 && S.ochiq===1 && S.kubok.join()==='0,0,0', st:G.state.chemp }; })()`);

  await T('qulf: Kumush/Oltin yopiq', `(()=>{ const C=G.chempionat; const a=C.start(1), b=C.start(2); return { ok: a===false && b===false && !G.act }; })()`);

  // raqib koeffitsienti: oddiy poygada va chempionatda solishtiriladi
  await T('raqib tezligi: Bronzada ×0.88 (faqat chempionatda)', `(()=>{ G.poyga.startCirc('h1'); const n0=G.rivals.map(r=>r.ap.base0); G.endAct(false,'cancel'); G.ui.close(); G.mode='play';
    const ok0=G.chempionat.start(0); const c=G.chempionat.cur, n1=G.rivals.map(r=>r.ap.base0); const ratio=n1.map((v,i)=>+(v/n0[i]).toFixed(3));
    return { ok: ok0 && !!c && c.idx===0 && G.act.def.id==='h1' && ratio.every(q=>Math.abs(q-0.88)<0.002), ratio }; })()`);
  await T('HUD: «Chempionat … bosqich» satri', `(()=>{ G.sim(3.6); G.sim(0.3); const A=G.act; return { ok: !!A && A.lines[0] && A.lines[0].includes('Chempionat') && A.lines[0].includes('1/3') && A.lines.filter(l=>l && l.includes('Chempionat')).length===1, l:A.lines[0] }; })()`);
  await page.evaluate(() => { const A = G.act, q = A.def._p[A.cps[0]]; G.car.place(q[0] - 30, q[1], 0); G.prevP = G.car.p.slice(); G.ui.bannerEl.className = ''; G.ui.toasts.innerHTML = ''; G.advance(0.4); }); await snap('hud');

  await T('1-bosqich: g\'alaba — 10 ochko, jadval jami 19', `(()=>{ const A=G.act, C=G.chempionat, S=G.state.chemp; let n=0;
    while(G.act===A && n<500){ const q=A.def._p[A.cps[A.cpi]]; G.car.place(q[0],q[1],0); G.prevP=G.car.p.slice(); G.car.v[0]=G.car.v[2]=0; G.sim(0.05); n++; }
    C.flash.done=false; G.ui.open('result', G.lastResult); // G.sim natija oynasini yopadi — blok uchun qayta ochiladi
    const sum=S.ochko.reduce((a,b)=>a+b,0), res=!!document.querySelector('.ch-res');
    return { ok: !G.act && C.lastStage.place===1 && C.lastStage.pts===10 && S.ochko[0]===10 && sum===19 && S.bosqich===1 && S.orin.join()==='1' && res && !C.cur, ochko:S.ochko, res }; })()`);
  await snap('natija');

  await T('bekor qilish bosqichni yondirmaydi, qayta boshlashda davom etadi', `(()=>{ G.ui.close(); G.mode='play'; const C=G.chempionat, S=G.state.chemp; C.start();
    const d=G.act.def; G.endAct(false,'cancel'); const mid={ b:S.bosqich, cur:!!C.cur, res:!!C.resume };
    G.startAct(d); const back=!!C.cur && C.cur.idx===1; return { ok: d.id==='h3' && mid.b===1 && !mid.cur && mid.res && back && G.act.def===d, mid }; })()`);
  await T('2-bosqich: mag\'lubiyat — 4-o\'rin, 0 ochko', `(()=>{ const A=G.act, C=G.chempionat, S=G.state.chemp; G.sim(3.6); G.rivals.forEach(r=>{ r.fin=1; }); let n=0;
    while(G.act===A && n<500){ const q=A.def._p[A.cps[A.cpi]]; G.car.place(q[0],q[1],0); G.prevP=G.car.p.slice(); G.car.v[0]=G.car.v[2]=0; G.sim(0.05); n++; }
    return { ok: !G.act && C.lastStage.place===4 && C.lastStage.pts===0 && S.ochko[0]===10 && S.bosqich===2 && S.orin.join()==='1,4', ochko:S.ochko }; })()`);

  await T('3-bosqich (avtodrom): haqiqiy avtopilot poygasi — mavsum tugaydi', `(()=>{ G.ui.close(); G.mode='play'; const C=G.chempionat, S=G.state.chemp; C.start();
    if(!G.act || G.act.def.id!=='ad1') return { ok:false, id:G.act&&G.act.def.id };
    G.sim(3.4); G.auto=G.avtodrom.ap(20,false,1); const t=G.runUntil('!G.act',300); G.auto=null;
    return { ok: !G.act && C.lastStage.fin && C.lastStage.place>=1 && S.bosqich===3 && S.orin.length===3 && !!S.nat && S.nat.orinlar.length===3 && S.run===1, t, place:C.lastStage.place, nat:S.nat }; })()`);

  await T('mavsumni qayta o\'ynash: 3 g\'alaba — KUBOK, pul, Kumush ochiladi', `(()=>{ G.ui.close(); G.mode='play'; const C=G.chempionat, S=G.state.chemp, m0=G.state.money;
    for(let st=0; st<3; st++){ if(!C.start(0)) return { ok:false, st }; const A=G.act; G.sim(3.6); let n=0;
      while(G.act===A && n<600){ const q=A.def._p[A.cps[A.cpi]]; G.car.place(q[0],q[1],0); G.prevP=G.car.p.slice(); G.car.v[0]=G.car.v[2]=0; G.sim(0.05); n++; } G.ui.close(); G.mode='play'; }
    return { ok: S.ochko[0]===30 && S.nat.orin===1 && S.kubok[0]===1 && S.ochiq===2 && (G.state.sovrin.cups.chemp_bronza||0)===1 && G.state.money-m0>=5000 && C.flash.season && C.flash.season.prize===5000 && C.flash.opened, ochko:S.ochko, money:G.state.money-m0, season:C.flash.season }; })()`);
  await page.evaluate(() => { const S = G.state.chemp; G.banner(`🏆 Bronza liga KUBOGI!`, `Mavsum g'olibi — ${S.ochko[0]} ochko · +5 000 so'm · Kumush liga ochildi!`, 'gold'); G.advance(0.1); }); await snap('kubok');

  await T('Kumush ochildi: koeffitsient 0.96, mavsum almashadi', `(()=>{ const C=G.chempionat, S=G.state.chemp; G.poyga.startCirc('h2'); const n0=G.rivals.map(r=>r.ap.base0); G.endAct(false,'cancel'); G.ui.close(); G.mode='play';
    const ok0=C.start(1); const n1=G.rivals.map(r=>r.ap.base0), ratio=n1.map((v,i)=>+(v/n0[i]).toFixed(3));
    const r={ ok: ok0 && S.liga===1 && S.bosqich===0 && S.ochko.join()==='0,0,0,0' && G.act.def.id==='h2' && ratio.every(q=>Math.abs(q-0.96)<0.002), ratio };
    G.endAct(false,'cancel'); return r; })()`);

  await T('oyna: ligalar, jadval, bosqichlar, kirish nuqtalari', `(()=>{ G.ui.close(); G.mode='play'; G.ui.open('chempionat');
    const w=document.querySelector('#screen .win'), chips=w.querySelectorAll('.pg-tabs button').length, rows=w.querySelectorAll('.pg-tab tr').length, sts=w.querySelectorAll('.ch-st').length, exp=G.chempionat.LIGAS[G.state.chemp.liga].stages.length, txt=w.textContent;
    G.ui.open('chempionat',{liga:2}); const lock=/yopiq|ochiladi/.test(document.querySelector('#screen .win').textContent);
    G.ui.open('poyga'); const pg=!!document.querySelector('.ch-open'); G.ui.open('progress'); const pr=/Chempionat/.test(document.querySelector('#screen .win').textContent);
    G.ui.open('avtodrom'); const av=/Chempionat/.test(document.querySelector('#screen .win').textContent); G.ui.close();
    return { ok: chips===3 && rows===5 && sts===exp && /Aziz/.test(txt) && /Lola/.test(txt) && /Rustam/.test(txt) && lock && pg && pr && av, chips, rows, sts, exp, pg, pr, av }; })()`);
  await page.evaluate(() => { G.ui.open('chempionat', { liga: 0 }); G.advance(0.05); }); await snap('jadval');

  // telefon o'lchami: oyna 390px ga sig'adi
  await page.setViewportSize({ width: 390, height: 780 });
  await T('390px: oyna gorizontal chiqmaydi', `(()=>{ G.resize&&G.resize(); G.ui.open('chempionat'); G.advance(0.05); const w=document.querySelector('#screen .win');
    return { ok: !!w && w.scrollWidth<=w.clientWidth+2 && document.documentElement.scrollWidth<=392, sw:w&&w.scrollWidth, cw:w&&w.clientWidth }; })()`);
  await snap('telefon');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => { G.resize && G.resize(); G.ui.close(); });

  // saqlov
  await T('saqlov: qayta yuklashdan keyin kubok/ochiq liga joyida', `(()=>{ G.ui.close(); window._save(); return { ok: !!localStorage.getItem('safar_save_v2') }; })()`);
  await reload();
  await T('saqlov: chemp maydonlari tiklandi', `(()=>{ const S=G.state.chemp; return { ok: S.kubok[0]===1 && S.ochiq===2 && S.liga===1 && S.run===2 && S.nat && S.nat.orin===1 && (G.state.sovrin.cups.chemp_bronza||0)===1, S }; })()`);
  await T('eski saqlov (chempsiz) standart qiymat bilan ochiladi', `(()=>{ G.noSave=true; window.onbeforeunload=null; const o=JSON.parse(localStorage.getItem('safar_save_v2')); delete o.chemp; localStorage.setItem('safar_save_v2', JSON.stringify(o)); return { ok:true }; })()`);
  await reload();
  await T('eski saqlovda chemp standart', `(()=>{ const S=G.state.chemp; return { ok: !!S && S.liga===0 && S.ochiq===1 && S.ochko.join()==='0,0,0,0' && Array.isArray(S.orin), S }; })()`);
};
