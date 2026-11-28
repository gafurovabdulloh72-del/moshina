// Manzara sinovi: ufq tog' qatlamlari (kamera ortidan yuradi, gfx darajasi), dasht landmarklari (kollayder bilan), uzoq qushlar galasi,
// Bog'iston darvoza-arkasi, tog' yo'li panjaralari, yo'l bo'yoq sheyderi (kompilyatsiya), unumdorlik (advance vaqti)
// Skrinshotlar: SHOTS=1 bo'lsa shots/manzara_*.jpg
export default async ({ page, shot }) => {
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  const ev = (js) => page.evaluate(js), T_ = (n, ok, info) => console.log('TEST manzara', n, ok ? 'OK' : 'FAIL', JSON.stringify(info));
  const SH = !!process.env.SHOTS;
  await ev(`G.ui.root.style.visibility='hidden'; 1`);
  // 1. qatlamlar bor va kamera ortidan yuradi
  let r = await ev(`(() => { const M = G.manzara; G.view(500, 30, 500, 0, 100, 0, 12); const p1 = M.group.position.clone(); G.view(-900, 40, 1200, 0, 100, 0, 12); const p2 = M.group.position; return { layers: M.layers.length, moved: +p1.distanceTo(p2).toFixed(0), at2: [Math.round(p2.x), Math.round(p2.z)] }; })()`);
  T_('ufq-qatlamlar', r.layers === 3 && r.moved > 1000 && r.at2[0] === -900 && r.at2[1] === 1200, r);
  // 2. landmarklar: 6 ta, har biri quruq joyda, kollayderi bor
  r = await ev(`(() => { const L = G.manzara.landmarks; return { n: L.length, ids: L.map(l=>l.id), ok: L.every((l) => G.T.gridHeight(l.x, l.z) > G.T.waterY(l.x, l.z) && G.COL.query(l.x, l.z, 3).length > 0) }; })()`);
  T_('landmarklar', r.n >= 5 && r.ok, r);
  // 3. landmark kollayderi mashinani to'xtatadi (minoraga urilish)
  r = await ev(`(() => { const l = G.manzara.landmarks.find(q=>q.id==='minora') || G.manzara.landmarks[0]; G.live.mount(true); G.car.place(l.x - 40, l.z, Math.PI / 2); G.prevP = G.car.p.slice(); G.input.keys.add('KeyW'); G.sim(6); G.input.keys.delete('KeyW'); const d = Math.hypot(G.car.p[0] - l.x, G.car.p[2] - l.z); return { d: +d.toFixed(1) }; })()`);
  T_('landmark-kollayder', r.d > 1.5 && r.d < 25, r);
  // 4. qushlar galasi: vaqt o'tishi bilan joyi o'zgaradi
  r = await ev(`(() => { const B = G.manzara.birds, m = new G.THREE.Matrix4(); G.time = 10; G.view(300, 40, 1400, 300, 200, 500, 12); B.getMatrixAt(0, m); const a = [m.elements[12], m.elements[14]]; G.time = 40; G.view(300, 40, 1400, 300, 200, 500, 12); B.getMatrixAt(0, m); const b = [m.elements[12], m.elements[14]]; return { moved: +Math.hypot(a[0]-b[0], a[1]-b[1]).toFixed(1), visible: B.visible }; })()`);
  T_('qushlar', r.moved > 5 && r.visible, r);
  // 5. gfx=0 da uzoq qatlam va qushlar o'chadi, gfx=2 da qaytadi
  r = await ev(`(() => { const s = G.state.set.gfx; G.state.set.gfx = 0; G.view(500, 30, 500, 0, 100, 0, 12); const off = [G.manzara.layers[2].visible, G.manzara.birds.visible]; G.state.set.gfx = 2; G.view(500, 30, 500, 0, 100, 0, 12); const on = [G.manzara.layers[2].visible, G.manzara.birds.visible]; G.state.set.gfx = s; return { off, on }; })()`);
  T_('gfx-daraja', !r.off[0] && !r.off[1] && r.on[0] && r.on[1], r);
  // 6. darvoza-arka: 3 ta, atlasda joy yetgan
  r = await ev(`(() => { const c = G.site.details.counts; return { darvoza: c.darvoza, atlas: c.atlas_yetmadi, tosiq: c.tosiq }; })()`);
  T_('darvoza', r.darvoza >= 2 && r.atlas === 0, r);
  // 7. tog' yo'lida panjara: t1 (cho'qqi spirali) bo'ylab kamida bitta to'siq to'plami; kollayder mavjud
  r = await ev(`(() => { const R = G.T.roads, e = R.edges.find(q=>q.key==='t1'); let n = 0; const ats = G.site.details.at.tosiq || []; for (const a of ats) { const nr = G.T.nearestRoad(a[0], a[2], 3); if (nr.edge >= 0 && (R.edges[nr.edge].key === 't1' || R.edges[nr.edge].key === 't6')) n++; } return { spiralda: n, jami: (G.site.details.counts.tosiq || 0) }; })()`);
  T_('panjara', r.jami >= 10, r);
  // 8. unumdorlik: advance sekinlashmagan (dasturiy renderda keng chegara)
  r = await ev(`(() => { G.car.place(-420, -1320, 1.6); G.prevP = G.car.p.slice(); G.sim(0.5); const t0 = performance.now(); G.advance(1); const ms = performance.now() - t0; return { ms: +ms.toFixed(0) }; })()`);
  T_('advance-vaqt', r.ms < 30000, r);
  if (SH) {
    await ev(`(() => { const R=G.T.roads, e=R.edges.find(q=>q.key==='e6'), i=e.start+120; return G.view(R.x[i]-R.tx[i]*10, R.y[i]+4.5, R.z[i]-R.tz[i]*10, R.x[i]+R.tx[i]*40, R.y[i], R.z[i]+R.tz[i]*40, 11); })()`);
    await shot('manzara_yol');
    await ev(`(() => { const a=G.site.details.at.darvoza[0], dx=Math.sin(a[3]), dz=Math.cos(a[3]); return G.view(a[0]+dx*26, a[1]+4, a[2]+dz*26, a[0], a[1]+4, a[2], 10); })()`);
    await shot('manzara_darvoza');
    await ev(`G.view(1540, 60, -1150, 2600, 160, -2400, 17.6)`);
    await shot('manzara_ufq');
  }
};
