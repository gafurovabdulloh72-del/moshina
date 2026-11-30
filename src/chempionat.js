// Orol chempionati: 3 liga (Bronza/Kumush/Oltin) — ketma-ket poygalar mavsumi, ochko jadvali (siz + 3 raqib), liga kubogi va pul mukofoti
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const som = (n) => Math.round(n).toLocaleString('ru-RU');
// ligalar: bosqichlar — mavjud poygalar (h* — aylanma halqa, ad* — avtodrom), k — raqib tezlik koeffitsienti (faqat chempionatda), prize — [1-, 2-, 3-o'rin] so'm
export const LIGAS = [
  { id: 'bronza', name: 'Bronza liga', ikon: '🥉', k: 0.88, stages: ['h1', 'h3', 'ad1'], prize: [5000, 2000, 800] },
  { id: 'kumush', name: 'Kumush liga', ikon: '🥈', k: 0.96, stages: ['h2', 'h4', 'ad3', 'h5'], prize: [9000, 3500, 1500] },
  { id: 'oltin', name: 'Oltin liga', ikon: '🥇', k: 1.04, stages: ['h2', 'h4', 'h5', 'ad3', 'ad2'], prize: [15000, 6000, 2500] },
];
export const PTS = [10, 6, 3, 0]; // o'rin uchun ochko (1..4)
export const RAQIB = ['Aziz', 'Lola', 'Rustam']; // liga jadvalidagi nomli raqiblar

export function initChempionat(game) {
  const st = game.state, ui = game.ui, toast = game.toast;
  // saqlov: liga — faol mavsum ligasi, bosqich — keyingi bosqich, ochko[0] — siz, orin — bosqich o'rinlari, ochiq — ochilgan ligalar, kubok — liga g'alabalari, nat — oxirgi mavsum natijasi
  const D = () => ({ liga: 0, bosqich: 0, ochko: [0, 0, 0, 0], orin: [], ochiq: 1, kubok: [0, 0, 0], run: 0, nat: null });
  if (!st.chemp || typeof st.chemp !== 'object') st.chemp = D();
  { const d = D(), s = st.chemp; for (const k in d) if (k !== 'nat' && (s[k] == null || typeof s[k] !== typeof d[k])) s[k] = d[k]; if (s.nat === undefined) s.nat = null; }
  const S = st.chemp;
  const CH = (game.chempionat = { LIGAS, PTS, RAQIB, S, cur: null, resume: null, want: false, lastStage: null, flash: null });

  const stageDef = (CH.stageDef = (id) => (id[0] === 'a' ? game.acts.byId[id] : game.poyga.circBy[id]));
  const stageName = (CH.stageName = (id) => { const d = stageDef(id); return d ? d.name.replace('⟳ ', '') : id; });
  const seasonOver = (CH.seasonOver = () => S.bosqich >= LIGAS[S.liga].stages.length);
  // jadval o'rni: ochko bo'yicha (tenglikda siz ustun — g'alaba halol bo'lsin, raqib faqat ko'proq ochko bilan oldinda)
  const myRank = (CH.myRank = () => 1 + S.ochko.slice(1).filter((x) => x > S.ochko[0]).length);
  const table = (CH.table = () => { const rows = S.ochko.map((p, i) => ({ i, name: i ? RAQIB[i - 1] : 'Siz', pts: p })); rows.sort((a, b) => b.pts - a.pts || a.i - b.i); return rows; });

  // raqib tezligi: faqat chempionat bosqichida liga koeffitsienti qo'llanadi (rezina effekti base0 orqali — u ham mos ulgaytiriladi)
  const applyK = (li) => { const k = LIGAS[li].k; for (const r of game.rivals) if (r.active && r.ap) { r.ap.maxSpeed *= k; r.ap.base0 *= k; r.car.power *= k; } };

  // mavsumni (qayta) boshlash holatga keltirish
  const resetSeason = (CH.resetSeason = (li) => { S.liga = li; S.bosqich = 0; S.ochko = [0, 0, 0, 0]; S.orin = []; });
  CH.start = (li = S.liga) => {
    if (li >= S.ochiq) { toast(`${LIGAS[li].name} hali yopiq — avvalgi ligada kubok yuting`, 'bad'); return false; }
    if (game.act) { toast('Avval joriy chellenjni tugating', 'bad'); return false; }
    if (S.liga !== li || seasonOver()) resetSeason(li);
    const id = LIGAS[li].stages[S.bosqich], d = stageDef(id);
    if (!d) return false;
    if (ui.screenName) ui.close();
    CH.want = true;
    if (id[0] === 'a') game.avtodrom.start(d); else game.poyga.startCirc(id);
    CH.want = false;
    return !!(game.act && game.act.def === d && CH.cur);
  };

  // bosqich natijasi: o'rin uchun ochko; qolgan o'rinlar nomli raqiblarga tasodifiy taqsimlanadi (jami 19 ochko har bosqichda)
  const stageDone = (c, place, fin) => {
    const L = LIGAS[c.liga], pts = PTS[place - 1];
    S.ochko[0] += pts; S.orin.push(place);
    const rem = [1, 2, 3, 4].filter((p) => p !== place);
    for (let i = rem.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = rem[i]; rem[i] = rem[j]; rem[j] = t; }
    rem.forEach((p, j) => { S.ochko[1 + j] += PTS[p - 1]; });
    S.bosqich++;
    CH.lastStage = { liga: c.liga, idx: c.idx, place, pts, fin };
    CH.flash = { place, pts, done: false };
    if (S.bosqich >= L.stages.length) finishSeason(c.liga);
    game.save();
  };
  // mavsum yakuni: jami ochko bo'yicha o'rin, 1-o'rin — kubok + katta pul va keyingi liga ochiladi
  const finishSeason = (li) => {
    const L = LIGAS[li], orin = myRank(), prize = L.prize[orin - 1] || 0;
    S.nat = { liga: li, orin, ochko: S.ochko.slice(), orinlar: S.orin.slice() }; S.run++;
    if (prize) game.addMoney(prize, 'Chempionat: ' + L.name);
    CH.flash = Object.assign(CH.flash || {}, { season: { liga: li, orin, prize } });
    if (orin === 1) {
      S.kubok[li]++; st.sovrin.cups['chemp_' + L.id] = (st.sovrin.cups['chemp_' + L.id] || 0) + 1; st.xp += 120;
      if (li < 2 && S.ochiq < li + 2) { S.ochiq = li + 2; CH.flash.opened = LIGAS[li + 1].name; }
      game.banner(`🏆 ${L.name} KUBOGI!`, `Mavsum g'olibi — ${S.ochko[0]} ochko · +${som(prize)} so'm${CH.flash.opened ? ` · ${CH.flash.opened} ochildi!` : ''}`, 'gold');
      game.audio.sfx('win');
    } else game.banner(`${L.name}: mavsum tugadi`, `Jadvalda ${orin}-o'rin (${S.ochko[0]} ochko)${prize ? ` · +${som(prize)} so'm` : ''}. Kubok uchun qayta urinib ko'ring!`, orin <= 3 ? '' : 'bad');
  };

  // ---- chellenj tizimiga ulanish: bosqich bayrog'i va natija (eng tashqi o'ram — raqiblar hali tozalanmagan) ----
  const sa = game.startAct;
  game.startAct = (a) => {
    const r = sa(a);
    if (game.act && game.act.def === a) {
      if (CH.want) { CH.cur = { liga: S.liga, idx: S.bosqich, def: a }; CH.resume = null; applyK(S.liga); }
      else if (CH.resume && CH.resume.def === a) { CH.cur = CH.resume; CH.resume = null; applyK(CH.cur.liga); } // [⌫] qayta boshlash — bosqich davom etadi
      else { CH.cur = null; CH.resume = null; } // oddiy (chempionatsiz) poyga boshlandi
    }
    return r;
  };
  const ea = game.endAct;
  game.endAct = (ok, why, stars = 0, info = '', ...rest) => {
    const A = game.act, c = CH.cur;
    if (c && A && A.def === c.def) {
      if (why === 'cancel') { CH.resume = c; CH.cur = null; } // bekor — qayta boshlashda davom etadi, bosqich yonmaydi
      else {
        CH.cur = null;
        const fin = why === 'done' || why === 'slow'; // marraga yetdi (yulduzsiz bo'lsa ham) — o'rin haqiqiy; aks holda oxirgi o'rin
        const place = fin ? 1 + game.rivals.filter((r) => r.active && r.fin).length : 4;
        stageDone(c, place, fin);
      }
    }
    return ea(ok, why, stars, info, ...rest);
  };
  // HUD: bosqich belgisi chellenj satrlarining boshida (ui.update'dan OLDIN qo'shiladi — chizilayotgan kadrda ko'rinadi; hook kech bo'lardi)
  const uu = ui.update.bind(ui);
  ui.update = (dt) => {
    const A = game.act, c = CH.cur;
    if (A && c && A.def === c.def && A.lines) { const L = LIGAS[c.liga], txt = `🏆 Chempionat · ${L.name} · ${c.idx + 1}/${L.stages.length}-bosqich`; if (A.lines[0] !== txt) A.lines.unshift(txt); }
    uu(dt);
  };

  // ---- natija oynasida chempionat bloki ----
  const sr = ui.s_result;
  ui.s_result = function (w, r, btn, x) {
    sr.call(this, w, r, btn, x);
    const f = CH.flash; if (!f || f.done) return; f.done = true;
    const L = LIGAS[CH.lastStage.liga];
    const box = el('div', 'ch-res', `<b>🏆 ${L.name} · ${CH.lastStage.idx + 1}-bosqich: ${CH.lastStage.place}-o'rin · +${f.pts} ochko</b><span>Jadvalda: ${myRank()}-o'rin (${S.ochko[0]} ochko)${f.season ? f.season.orin === 1 ? ` · MAVSUM G'OLIBI! +${som(f.season.prize)} so'm` : ` · mavsum: ${f.season.orin}-o'rin` : ''}</span>`);
    const b = el('button', 'sec', seasonOver() ? '🏆 Chempionat jadvali' : '▶ Keyingi bosqich jadvali'); b.onclick = () => { game.audio.sfx('click'); this.open('chempionat'); };
    box.appendChild(b); const first = w.querySelector(':scope > button'); w.insertBefore(box, first || null);
  };
  // «Poygalar» oynasida kirish tugmasi (tab emas — alohida oyna)
  const spg = ui.s_poyga;
  ui.s_poyga = function (w, d, btn, x) {
    spg.call(this, w, d, btn, x);
    const tabs = w.querySelector('.pg-tabs'); if (!tabs) return;
    const L = LIGAS[S.liga], sub = seasonOver() ? (S.nat ? `oxirgi mavsum: ${S.nat.orin}-o'rin` : '') : S.bosqich ? `${S.bosqich}/${L.stages.length} bosqich · jadvalda ${myRank()}-o'rin` : 'mavsumni boshlang';
    const c = el('button', 'ch-open', `🏆 Chempionat <small>${L.name}${sub ? ' · ' + sub : ''} · kuboklar: ${S.kubok.reduce((a, b) => a + b, 0)}</small>`);
    c.onclick = () => { game.audio.sfx('click'); this.open('chempionat'); };
    tabs.parentNode.insertBefore(c, tabs.nextSibling);
  };
  // pasportda: kuboklar soni va havola
  const spr = ui.s_progress;
  ui.s_progress = function (w, d, btn, x) {
    spr.call(this, w, d, btn, x);
    const n = S.kubok.reduce((a, b) => a + b, 0);
    const b = btn(`🏆 Chempionat · ${n} kubok · ${S.ochiq}/3 liga ochiq`, () => this.open('chempionat'), 'sec'); b.style.marginTop = '8px'; w.appendChild(b);
  };
  // avtodrom [E] oynasida havola (s_avtodrom birinchi kadrda ulanadi — shundan keyin o'raladi)
  let advOk = false;
  game.hooks.push(() => {
    if (advOk || !ui.s_avtodrom) return; advOk = true;
    const sv = ui.s_avtodrom;
    ui.s_avtodrom = function (w, d, btn, x) { sv.call(this, w, d, btn, x); const b = btn('🏆 Chempionat — 3 liga mavsumi (avtodrom bosqichlari ham ichida)', () => this.open('chempionat'), 'sec'); b.style.marginTop = '10px'; w.appendChild(b); };
  });

  // ---- «Chempionat» oynasi ----
  ui.constructor.prototype.s_chempionat = function (w, d, btn, x) {
    x();
    const v = d && d.liga != null ? d.liga : S.liga, L = LIGAS[v], open = v < S.ochiq, active = v === S.liga, over = active && seasonOver();
    const rows = active ? table() : null;
    const medal = (p) => (p === 1 ? '🥇' : p === 2 ? '🥈' : p === 3 ? '🥉' : '—');
    const chips = LIGAS.map((q, i) => `<button class="${i === v ? '' : 'sec'}" data-a="lg:${i}">${i < S.ochiq ? q.ikon : '🔒'} ${q.name}${S.kubok[i] ? ` ×${S.kubok[i]}` : ''}</button>`).join('');
    const stList = L.stages.map((id, i) => { const dn = active && i < S.bosqich, nx = active && !over && i === S.bosqich; return `<div class="ch-st ${dn ? 'done' : nx ? 'next' : ''}"><em>${i + 1}</em><span>${stageName(id)}<small>${id[0] === 'a' ? 'avtodrom treki' : "yo'l halqasi"}</small></span><b>${dn ? `${medal(S.orin[i])} ${S.orin[i]}-o'rin · +${PTS[S.orin[i] - 1]}` : nx ? '▶ navbatda' : ''}</b></div>`; }).join('');
    const tbl = rows ? `<div class="pg-tab"><table><tr><th>#</th><th>Haydovchi</th><th>Ochko</th></tr>${rows.map((r, i) => `<tr class="${r.i === 0 ? 'me' : ''}"><td>${i + 1}</td><td>${r.name}</td><td>${r.pts}</td></tr>`).join('')}</table></div>` : `<p class="sub">Bu liga mavsumi hali boshlanmagan.${open ? ' «Mavsumni boshlash» — joriy mavsum shu ligaga o\'tadi.' : ''}</p>`;
    const head = `<div class="pg-big"><div><b>${S.kubok.reduce((a, b) => a + b, 0)}</b><small>kubok yutilgan</small></div><div><b>${S.ochiq}/3</b><small>liga ochiq</small></div><div><b>${active && !over ? S.bosqich + '/' + L.stages.length : over ? '✔' : '0/' + L.stages.length}</b><small>bosqich o'tildi</small></div></div>`;
    const natTxt = over && S.nat ? `<div class="ch-nat ${S.nat.orin === 1 ? 'win' : ''}">${S.nat.orin === 1 ? `🏆 MAVSUM G'OLIBI — ${L.name} kubogi!` : `Mavsum tugadi: ${S.nat.orin}-o'rin`} · ${S.ochko[0]} ochko${S.nat.orin === 1 && v < 2 ? ` · ${LIGAS[v + 1].name} ochildi` : ''}</div>` : '';
    w.innerHTML = `<h1>Chempionat <small>3 liga: ketma-ket poygalar mavsumi</small></h1>
      <p class="sub">Har bosqich — poyga: 1-o'rin ${PTS[0]}, 2-o'rin ${PTS[1]}, 3-o'rin ${PTS[2]} ochko. Mavsum oxirida jami ochko bo'yicha g'olib kubok va katta pul oladi — keyingi liga ochiladi. Raqiblar: ${RAQIB.join(', ')}.</p>
      <div class="pg-tabs">${chips}</div>${head}
      <div class="ch-grid"><div><h4>Liga jadvali ${active ? `· ${L.name}` : ''}</h4>${natTxt}${tbl}
      ${open ? `<button data-a="go" style="margin-top:8px">${over ? '↻ Mavsumni qayta boshlash' : active && S.bosqich ? `▶ ${S.bosqich + 1}-bosqich: ${stageName(L.stages[S.bosqich])}` : '▶ Mavsumni boshlash'}</button>` : `<p class="sub">🔒 ${LIGAS[v - 1].name}da kubok yutilsa ochiladi. Raqiblar bu ligada tezroq haydaydi.</p>`}
      ${over && S.nat && S.nat.orin === 1 && v < 2 && S.ochiq > v + 1 ? `<button class="sec" data-a="lg:${v + 1}" style="margin-top:6px">${LIGAS[v + 1].ikon} ${LIGAS[v + 1].name}ga o'tish</button>` : ''}</div>
      <div><h4>Bosqichlar <small style="color:var(--mut)">(mukofot: 1-o'rin ${som(L.prize[0])} so'm)</small></h4><div class="ch-sts">${stList}</div></div></div>`;
    this.on({
      lg: (i) => this.open('chempionat', { liga: +i }),
      go: () => {
        const startIt = () => { if (!game.chempionat.start(v)) this.open('chempionat', { liga: v }); };
        if (v !== S.liga && S.bosqich > 0 && !seasonOver()) this.confirm('Mavsumni almashtirish', `${LIGAS[S.liga].name}dagi joriy mavsum (${S.bosqich} bosqich, ${S.ochko[0]} ochko) o'chadi. ${L.name} boshlansinmi?`, 'Ha, boshlash', startIt, 'chempionat');
        else startIt();
      },
    });
  };

  const css = el('style'); css.textContent = `
.ch-open{display:block;width:100%;text-align:left;margin:0 0 12px;background:linear-gradient(90deg,rgba(255,200,58,.16),rgba(255,255,255,.04));border:1px solid rgba(255,200,58,.4)}.ch-open small{display:block;color:var(--mut);font-weight:600;font-size:12px;margin-top:2px}
.ch-grid{display:grid;grid-template-columns:1fr 1.2fr;gap:14px}.ch-grid h4{margin:2px 0 6px}
.ch-sts{display:flex;flex-direction:column;gap:6px}
.ch-st{display:flex;align-items:center;gap:9px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid var(--bd);font-size:13px}
.ch-st em{font-style:normal;font-weight:900;width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center;font-size:11.5px;flex:none}
.ch-st span{flex:1;font-weight:700;line-height:1.2}.ch-st span small{display:block;color:var(--mut);font-weight:600;font-size:11px}.ch-st b{color:var(--ac);font-size:12px;white-space:nowrap}
.ch-st.done{opacity:.85;border-color:rgba(80,200,120,.4)}.ch-st.done em{background:rgba(80,200,120,.25)}.ch-st.next{border-color:var(--ac);background:rgba(255,200,58,.1)}
.pg-tab tr.me td{color:var(--ac);font-weight:900}
.ch-nat{padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid var(--bd);font-weight:800;font-size:13px;margin-bottom:8px}.ch-nat.win{border-color:var(--ac);background:rgba(255,200,58,.14);color:var(--ac)}
.ch-res{display:flex;flex-direction:column;gap:5px;margin:4px 0 10px;padding:9px 11px;border-radius:12px;background:rgba(255,200,58,.1);border:1px solid rgba(255,200,58,.4);font-size:13px}.ch-res b{color:var(--ac)}.ch-res span{color:var(--mut)}.ch-res button{min-height:32px;padding:4px 12px;font-size:12.5px;align-self:flex-start}
@media(max-width:820px){.ch-grid{grid-template-columns:1fr}}`;
  document.head.appendChild(css);
  return CH;
}
