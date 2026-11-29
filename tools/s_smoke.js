// Eng oddiy tekshiruv: o'yin yuklanadi, bir necha soniya ishlaydi, xatosiz skrinshot olinadi
export default async ({ page, shot }) => {
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  const r = await page.evaluate(() => { const p = G.sim(3); return { mode: G.mode, veh: G.carModel.id, pos: p.slice(0, 3), acts: G.acts.acts.length, stars: G.maxStars }; });
  console.log('TEST smoke', r.acts === 102 && r.stars === 306 ? 'OK' : 'FAIL', JSON.stringify(r)); // 90 chellenj + 5 avtomaktab imtihoni + 3 avtodrom poygasi + 4 poligon chellenji
  await page.evaluate(() => G.advance(0.2));
  await shot('smoke');
};
