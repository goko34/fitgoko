'use strict';
/* ================= yardımcılar ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => (Number.isFinite(+n) ? (+n).toLocaleString('tr-TR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '—');
const H = 3600000;
const DN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DNF = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const MN = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const wdx = d => (d.getDay() + 6) % 7; // 0 = Pazartesi
const weekStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -wdx(x)); };
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const timeStr = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const durStr = ms => { ms = Math.max(0, ms); const h = Math.floor(ms / H), m = Math.floor(ms % H / 60000); return `${h}s ${pad(m)}dk`; };
const clockStr = ms => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; };
const norm = s => s.toLocaleLowerCase('tr').replace(/[çğıöşüâî]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' }[c]));
const prettyDate = k => { const d = parseKey(k); const t = dkey(); if (k === t) return 'Bugün'; if (k === dkey(addDays(new Date(), -1))) return 'Dün'; return `${d.getDate()} ${MN[d.getMonth()]} ${DN[wdx(d)]}`; };

/* ================= durum ================= */
const KEY = 'fitgoko.v1';
const defaults = () => ({
  profile: { name: '', sex: 'm', age: 28, height: 178, weight: 80, activity: 1.55, goal: 'maintain', kcalTarget: '', proteinPerKg: 2, apiKey: '', aiModel: 'claude-sonnet-5-5', aiProvider: 'gemini', geminiKey: '', geminiModel: 'auto' },
  foods: {}, eats: [], weights: {}, water: {},
  fasting: { start: '12:00', end: '18:00', mealTimes: ['12:00', '15:00', '17:45'], notify: false },
  customEx: [], templates: [], workouts: [], active: null,
});
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) { const d = defaults(); return { ...d, ...raw, profile: { ...d.profile, ...raw.profile }, fasting: { ...d.fasting, ...raw.fasting } }; }
  } catch (e) { }
  const d = defaults(); d.templates = defaultTemplates(); return d;
}
var UI_GUSED = null;
const APP_V = 'fitgoko v0.2.4';
let S = load();
try { UI_GUSED = localStorage.getItem('fg_gused'); } catch (e) { }
if (/^gemini-2\.5/.test(S.profile.geminiModel || '')) S.profile.geminiModel = 'auto';
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const UI = { tab: 'food', date: dkey(), calMonth: dkey(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), fastMonth: null, gymView: 'week', weekOff: 0, report: 'week', progEx: null, offResults: [], aiItems: [], tplDraft: null, pickCb: null, rest: null, gUsed: UI_GUSED };

/* ================= UI altyapısı ================= */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2400); }
function openSheet(html, full = false) { $('#sheetBody').innerHTML = `<div class="grab"></div>${full ? '' : '<button class="sheet-x" data-act="closeSheet" aria-label="Kapat">✕</button>'}` + html; $('#sheet').classList.toggle('full', full); $('#sheet').classList.remove('hidden'); }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBody').innerHTML = ''; }
function openSheet2(html) { $('#sheet2Body').innerHTML = `<div class="grab"></div><button class="sheet-x" data-act="closeSheet2" aria-label="Kapat">✕</button>` + html; $('#sheet2').classList.remove('hidden'); }
function ask(msg, fn, yes = 'Evet') { UI.askFn = fn; openSheet2(`<h3 style="margin-bottom:16px">${msg}</h3><div class="grid2"><button class="btn" data-act="closeSheet2">Vazgeç</button><button class="btn pri" data-act="askYes">${yes}</button></div>`); }
function closeSheet2() { $('#sheet2').classList.add('hidden'); $('#sheet2Body').innerHTML = ''; }
function ring(pct, color, size = 150, stroke = 12, inner = '', track = '#232932') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
  return `<div class="ringwrap" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .6s"/></svg><div class="in">${inner}</div></div>`;
}
function bar(label, val, target, color, unit = 'g') {
  const pct = target ? Math.min(100, val / target * 100) : 0;
  return `<div class="mbar"><div class="t"><span>${label}</span><span><b>${fmt(val)}</b><span class="muted"> / ${fmt(target)}${unit}</span></span></div><div class="track"><div class="fill" style="width:${pct}%;background:${val > target * 1.1 && unit !== 'g' ? 'var(--red)' : color}"></div></div></div>`;
}

/* ---- SVG grafikler ---- */
function barChart(vals, labels, o = {}) {
  const W = 340, h = o.h || 150, pl = 4, pb = 18, pt = 16, n = vals.length || 1;
  const max = Math.max(1, ...vals, o.target || 0) * 1.08;
  const bw = (W - pl * 2) / n, ih = h - pb - pt;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${h}">`;
  vals.forEach((v, i) => {
    const bh = v / max * ih, x = pl + i * bw + bw * .16, y = h - pb - bh;
    const col = typeof o.color === 'function' ? o.color(v, i) : (o.color || 'var(--lime)');
    s += `<rect x="${x}" y="${y}" width="${bw * .68}" height="${Math.max(bh, v ? 2 : 0)}" rx="4" fill="${col}"/>`;
    if (v && o.values !== false) s += `<text x="${x + bw * .34}" y="${y - 4}" text-anchor="middle" class="vl">${o.fmtv ? o.fmtv(v) : fmt(v)}</text>`;
    s += `<text x="${x + bw * .34}" y="${h - 4}" text-anchor="middle">${esc(labels[i] ?? '')}</text>`;
  });
  if (o.target) { const y = h - pb - o.target / max * ih; s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--muted)" stroke-dasharray="4 4" stroke-width="1"/><text x="${W - 2}" y="${y - 3}" text-anchor="end">hedef ${fmt(o.target)}</text>`; }
  return s + '</svg>';
}
function lineChart(series, labels, o = {}) {
  const W = 340, h = o.h || 170, pl = 34, pr = 18, pb = 18, pt = 12;
  const all = series.flatMap(s => s.values).filter(Number.isFinite);
  if (!all.length) return '<div class="muted small">Veri yok</div>';
  let mn = Math.min(...all), mx = Math.max(...all); if (mn === mx) { mn -= 5; mx += 5; } const padv = (mx - mn) * .12; mn -= padv; mx += padv;
  const n = labels.length, X = i => pl + (n === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)), Y = v => pt + (1 - (v - mn) / (mx - mn)) * (h - pt - pb);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${h}">`;
  for (let g = 0; g < 4; g++) { const v = mn + (mx - mn) * g / 3, y = Y(v); s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="#222831"/><text x="${pl - 5}" y="${y + 3}" text-anchor="end">${fmt(v)}</text>`; }
  const step = Math.ceil(n / 7); labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) s += `<text x="${X(i)}" y="${h - 3}" text-anchor="middle">${esc(l)}</text>`; });
  series.forEach(se => {
    const pts = se.values.map((v, i) => Number.isFinite(v) ? `${X(i)},${Y(v)}` : null).filter(Boolean);
    s += `<polyline points="${pts.join(' ')}" fill="none" stroke="${se.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    se.values.forEach((v, i) => { if (Number.isFinite(v)) s += `<circle cx="${X(i)}" cy="${Y(v)}" r="3.2" fill="${se.color}"/>`; });
  });
  s += '</svg>';
  if (series.length > 1) s += `<div class="legend">${series.map(se => `<span><i style="background:${se.color}"></i>${esc(se.name)}</span>`).join('')}</div>`;
  return s;
}
function monthGrid(monthKey, navAct, cellFn) {
  const m = parseKey(monthKey), first = new Date(m.getFullYear(), m.getMonth(), 1), days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  let s = `<div class="card-h"><button class="iconbtn" data-act="${navAct}" data-d="-1">‹</button><h3>${MN[m.getMonth()]} ${m.getFullYear()}</h3><button class="iconbtn" data-act="${navAct}" data-d="1">›</button></div><div class="cal">`;
  s += DN.map(d => `<div class="hd">${d}</div>`).join('');
  for (let i = 0; i < wdx(first); i++) s += '<div class="c empty"></div>';
  for (let d = 1; d <= days; d++) { const k = dkey(new Date(m.getFullYear(), m.getMonth(), d)); s += cellFn(k, d); }
  return s + '</div>';
}
const shiftMonth = (k, d) => { const m = parseKey(k); return dkey(new Date(m.getFullYear(), m.getMonth() + d, 1)); };

/* ================= hesaplamalar ================= */
function targets() {
  const p = S.profile, w = +p.weight || 75;
  const bmr = 10 * w + 6.25 * (+p.height || 175) - 5 * (+p.age || 30) + (p.sex === 'f' ? -161 : 5);
  const tdee = bmr * (+p.activity || 1.5);
  const adj = { cut: -450, maintain: 0, bulk: 300 }[p.goal] || 0;
  const kcal = +p.kcalTarget || Math.round((tdee + adj) / 10) * 10;
  const protein = Math.round(w * (+p.proteinPerKg || 2)), fat = Math.round(kcal * .27 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, carbs, fat, fiber: p.sex === 'f' ? 25 : 30, sugar: 50, sodium: 2300 };
}
const NK = ['kcal', 'p', 'c', 'f', 'fib', 'sug', 'na'];
const nut = e => { const o = {}; NK.forEach(k => o[k] = (e.per[k] || 0) * e.grams / 100); return o; };
function dayTotals(k) { const t = Object.fromEntries(NK.map(x => [x, 0])); (S.foods[k] || []).forEach(e => { const n = nut(e); NK.forEach(x => t[x] += n[x]); }); return t; }
const perFromRow = r => ({ kcal: r[1], p: r[2], c: r[3], f: r[4], fib: r[5], sug: r[6], na: r[7] });
const MEALS = [['kahvalti', 'Kahvaltı', '🌅'], ['ogle', 'Öğle', '☀️'], ['ara', 'Ara öğün', '🍎'], ['aksam', 'Akşam', '🌙']];
const guessMeal = h => h < 11 ? 'kahvalti' : h < 15 ? 'ogle' : h < 17 ? 'ara' : h < 22 ? 'aksam' : 'ara';

// oruç
const winLenH = () => { let d = hm(S.fasting.end) - hm(S.fasting.start); if (d <= 0) d += 1440; return d / 60; };
const fastGoalH = () => 24 - winLenH();
const inWindow = min => { const a = hm(S.fasting.start), b = hm(S.fasting.end); return a < b ? (min >= a && min < b) : (min >= a || min < b); };
function winStartBefore(now) { const d = new Date(now), a = hm(S.fasting.start); const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(a / 60), a % 60).getTime(); return t <= now ? t : t - 24 * H; }
function eatEvents() { const a = []; for (const k in S.foods) for (const e of S.foods[k]) a.push(e.ts); S.eats.forEach(t => a.push(t)); return a.sort((x, y) => x - y); }
function fastByDay() {
  const ev = eatEvents(), res = {}, now = Date.now();
  ev.forEach((t, i) => {
    if (t > now) return;
    const k = dkey(new Date(t)); const r = res[k] || (res[k] = { first: t, last: t, off: false, count: 0 });
    r.last = t; r.count++; r.nextIdx = i + 1;
    const d = new Date(t); if (!inWindow(d.getHours() * 60 + d.getMinutes())) r.off = true;
  });
  for (const k in res) {
    const r = res[k], next = ev[r.nextIdx];
    if (next !== undefined && next <= now) { r.hours = (next - r.last) / H; r.ongoing = false; }
    else { r.hours = (now - r.last) / H; r.ongoing = true; }
    if (r.hours > 72) r.hours = null;
  }
  return res;
}
function fastNow() {
  const now = Date.now(), ev = eatEvents().filter(t => t <= now), last = ev.length ? ev[ev.length - 1] : null;
  const ws = winStartBefore(now), we = ws + winLenH() * H, inWin = now < we;
  const eating = inWin && last !== null && last >= ws;
  let fastStart = last; if (fastStart === null) fastStart = inWin ? ws - fastGoalH() * H : we;
  const nextOpen = inWin ? ws + 24 * H : ws + 24 * H;
  return { now, last, ws, we, inWin, eating, fastStart, elapsedH: (now - fastStart) / H, nextOpen };
}
const stageAt = h => { let s = FAST_STAGES[0]; FAST_STAGES.forEach(x => { if (h >= x.h) s = x; }); return s; };

// antrenman
const allEx = () => EXERCISES.concat(S.customEx);
const exById = id => allEx().find(e => e.id === id) || { id, name: id, muscle: '?', type: 'strength', met: 5 };
const e1rm = (w, r) => r > 0 ? (r === 1 ? +w : w * (1 + r / 30)) : 0;
const filledSets = x => x.sets.filter(s => +s.r > 0);
const exVol = x => filledSets(x).reduce((a, s) => a + (+s.w || 0) * (+s.r || 0), 0);
const wVol = w => w.exercises.reduce((a, x) => a + exVol(x), 0);
const wSets = w => w.exercises.reduce((a, x) => a + filledSets(x).length, 0);
function wKcal(w) {
  const bw = +S.profile.weight || 75, cm = (w.cardio || []).reduce((a, c) => a + (+c.min || 0), 0);
  const strengthMin = wSets(w) ? Math.max(0, (+w.duration || 0) - cm) : 0;
  return Math.round(5 * bw * strengthMin / 60 + (w.cardio || []).reduce((a, c) => a + exById(c.exId).met * bw * (+c.min || 0) / 60, 0));
}
const sortedW = () => [...S.workouts].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
function exHistory(exId) {
  return sortedW().map(w => { const x = w.exercises.find(e => e.exId === exId); if (!x || !filledSets(x).length) return null;
    const fs = filledSets(x); return { date: w.date, wid: w.id, vol: exVol(x), top: Math.max(...fs.map(s => +s.w || 0)), e1rm: Math.max(...fs.map(s => e1rm(+s.w || 0, +s.r))), sets: fs }; }).filter(Boolean);
}
const lastSession = (exId, beforeDate) => { const h = exHistory(exId).filter(x => !beforeDate || x.date < beforeDate || true); return h.length ? h[h.length - 1] : null; };
const setsStr = sets => sets.map(s => `${fmt(+s.w || 0, 1)}×${s.r}`).join(' · ');

/* ================= RENDER ================= */
function render() {
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const v = $('#view');
  v.innerHTML = { food: renderFood, fast: renderFast, gym: renderGym, profile: renderProfile }[UI.tab]();
  $('#topRight').innerHTML = S.active ? `<button class="chip on" data-act="openWorkout">🏋️ <span id="topTimer">${clockStr(Date.now() - S.active.start)}</span></button>` : `<span class="chip">${prettyDate(dkey())}</span>`;
}

/* ---------- KALORİ ---------- */
function renderFood() {
  const k = UI.date, T = targets(), t = dayTotals(k), rem = T.kcal - t.kcal;
  const list = (S.foods[k] || []).slice().sort((a, b) => a.ts - b.ts);
  let h = `<div class="datenav"><button class="iconbtn" data-act="dayShift" data-d="-1">‹</button><div class="d">${prettyDate(k)}<div class="small muted" style="font-family:Inter,sans-serif;font-weight:400">${parseKey(k).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div><button class="iconbtn" data-act="dayShift" data-d="1">›</button></div>`;
  h += `<div class="card"><div class="row" style="align-items:center;gap:16px">
    ${ring(t.kcal / T.kcal, t.kcal > T.kcal * 1.05 ? 'var(--red)' : 'var(--lime)', 142, 13, `<div class="big">${fmt(t.kcal)}</div><div class="tiny muted">/ ${fmt(T.kcal)} kcal</div><div class="small" style="margin-top:4px;color:${rem >= 0 ? 'var(--green)' : 'var(--red)'}">${rem >= 0 ? fmt(rem) + ' kaldı' : fmt(-rem) + ' fazla'}</div>`)}
    <div style="flex:1">${bar('Protein', t.p, T.protein, 'var(--blue)')}${bar('Karbonhidrat', t.c, T.carbs, 'var(--lime)')}${bar('Yağ', t.f, T.fat, 'var(--orange)')}</div></div>
    <div class="micros"><span class="chip">🌾 Lif ${fmt(t.fib, 1)}/${T.fiber}g</span><span class="chip">🍬 Şeker ${fmt(t.sug, 1)}/${T.sugar}g</span><span class="chip" style="${t.na > T.sodium ? 'color:var(--red)' : ''}">🧂 Sodyum ${fmt(t.na)}/${T.sodium}mg</span>${burnOn(k) ? `<span class="chip" style="color:var(--orange)">🔥 Yakılan ${fmt(burnOn(k))} kcal</span>` : ''}</div></div>`;
  h += waterCard(k);
  h += `<div class="grid3" style="margin-bottom:12px"><button class="btn pri" data-act="photoFood">📷 Fotoğraf</button><button class="btn" data-act="barcode">▥ Barkod</button><button class="btn" data-act="addFood">🔍 Ara</button></div>`;
  h += `<div class="card">`;
  if (!list.length) h += `<div class="hero-empty"><div class="e">🍽️</div>Bu gün için kayıt yok.<br><span class="small">Fotoğraf çek ya da yemek ara.</span></div>`;
  mealGroups(k).forEach((m, i) => {
    const items = m.items.filter(x => x.e).map(x => x.e); if (!items.length) return;
    h += `<div class="meal-h"><span>${i + 1}. öğün <span class="small muted" style="font-weight:500">· ${timeStr(m.start)}</span> ${m.off ? '<span class="badge">program dışı</span>' : ''}</span><span class="small muted">${fmt(m.kcal)} kcal</span></div>`;
    items.forEach(e => { const n = nut(e); h += `<div class="item tap" data-act="editFood" data-id="${e.id}"><div class="grow"><div class="name">${e.ai ? '✨ ' : ''}${esc(e.name)}</div><div class="small muted">${fmt(e.grams)} g · ${timeStr(e.ts)} · Pro ${fmt(n.p)}g · Karb ${fmt(n.c)}g · Yağ ${fmt(n.f)}g</div></div><div class="k">${fmt(n.kcal)}</div></div>`; });
  });
  h += `</div>`;
  h += `<div class="card">${monthGrid(UI.calMonth, 'calNav', (dk, d) => {
    const tt = dayTotals(dk), has = (S.foods[dk] || []).length; let cls = '';
    if (has) cls = tt.kcal > T.kcal * 1.1 ? 'over' : tt.kcal < T.kcal * .8 ? 'under' : 'good';
    return `<div class="c ${cls} ${dk === UI.date ? 'sel' : ''} ${dk === dkey() ? 'today' : ''}" data-act="pickDay" data-k="${dk}"><span class="n">${d}</span>${has ? `<span class="v">${fmt(tt.kcal)}</span>` : ''}</div>`;
  })}<div class="legend"><span><i style="background:rgba(61,220,132,.5)"></i>Hedefte</span><span><i style="background:rgba(76,195,255,.5)"></i>Altında</span><span><i style="background:rgba(255,90,90,.5)"></i>Üstünde</span></div></div>`;
  return h;
}
const burnOn = k => S.workouts.filter(w => w.date === k).reduce((a, w) => a + wKcal(w), 0);
const waterTarget = () => Math.round((+S.profile.weight || 75) * 35 / 250) * 250;
function waterCard(k) {
  const ml = S.water[k] || 0, tgt = waterTarget(), n = Math.ceil(tgt / 250), full = Math.floor(ml / 250);
  return `<div class="card tight"><div class="row between"><div style="flex:none"><b>💧 Su</b> <span class="small muted">${fmt(ml)} / ${fmt(tgt)} ml</span></div><div class="row" style="flex:none;gap:6px"><button class="iconbtn" data-act="water" data-d="-250">−</button><button class="iconbtn" data-act="water" data-d="250" style="background:var(--blue);color:#06202d;border-color:var(--blue)">+</button></div></div>
  <div class="water">${Array.from({ length: Math.max(n, full) }, (_, i) => `<span class="${i < full ? 'on' : ''}" data-act="waterSet" data-n="${i + 1}"></span>`).join('')}</div><div class="tiny muted">Her bardak 250 ml · hedef kilonun × 35 ml</div></div>`;
}
function openAddFood() {
  openSheet(`<h3>Yemek ekle</h3><input id="fq" placeholder="Ara: tavuk, pilav, yumurta…" autocomplete="off">
  <div class="row" style="margin:10px 0"><button class="btn sm" data-act="offSearch">🌍 Paketli ürün ara (Open Food Facts)</button><button class="btn sm" data-act="manualFood">✏️ Manuel</button></div><div id="fres"></div>`);
  const inp = $('#fq'); inp.oninput = () => foodResults(inp.value); foodResults('');
}
function foodResults(q) {
  const n = norm(q.trim()); let h = '';
  if (!n) {
    const recent = []; const seen = new Set();
    Object.keys(S.foods).sort().reverse().forEach(k => S.foods[k].slice().reverse().forEach(e => { if (!seen.has(e.name) && recent.length < 8) { seen.add(e.name); recent.push(e); } }));
    if (recent.length) { h += `<div class="small muted" style="margin:6px 0">Son eklenenler</div>`; recent.forEach(e => h += `<div class="result" data-act="pickFood" data-src="recent" data-name="${esc(e.name)}"><span>${esc(e.name)}</span><span class="muted small">${fmt(e.per.kcal)} kcal/100g</span></div>`); }
    h += `<div class="small muted" style="margin:10px 0 6px">Popüler</div>`;
  }
  FOODS.map((r, i) => [r, i]).filter(([r]) => !n || norm(r[0]).includes(n)).slice(0, n ? 40 : 14)
    .forEach(([r, i]) => h += `<div class="result" data-act="pickFood" data-src="local" data-i="${i}"><span>${esc(r[0])}</span><span class="muted small">${r[1]} kcal/100g</span></div>`);
  if (n && !h) h = `<div class="muted small" style="padding:10px 0">Yerel listede yok. "Paketli ürün ara" ya da Manuel dene.</div>`;
  $('#fres').innerHTML = h;
}
async function offSearch() {
  const q = $('#fq')?.value.trim(); if (!q) return toast('Önce arama kelimesi yaz');
  $('#fres').innerHTML = '<div class="spinner"></div>';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=product_name,brands,nutriments`);
    const j = await r.json();
    UI.offResults = (j.products || []).filter(p => p.product_name && p.nutriments && p.nutriments['energy-kcal_100g'] != null).map(p => {
      const nm = p.nutriments; return { name: p.product_name + (p.brands ? ` (${p.brands.split(',')[0]})` : ''), portion: 100,
        per: { kcal: +nm['energy-kcal_100g'] || 0, p: +nm.proteins_100g || 0, c: +nm.carbohydrates_100g || 0, f: +nm.fat_100g || 0, fib: +nm.fiber_100g || 0, sug: +nm.sugars_100g || 0, na: (+nm.sodium_100g || 0) * 1000 } };
    });
    $('#fres').innerHTML = UI.offResults.length ? UI.offResults.map((p, i) => `<div class="result" data-act="pickFood" data-src="off" data-i="${i}"><span>${esc(p.name)}</span><span class="muted small">${fmt(p.per.kcal)} kcal/100g</span></div>`).join('') : '<div class="muted small">Sonuç bulunamadı.</div>';
  } catch (e) { $('#fres').innerHTML = '<div class="muted small">Bağlantı hatası, tekrar dene.</div>'; }
}
function portionSheet(item, entry) {
  stopBarcode();
  const isEdit = !!entry; const g = entry ? entry.grams : item.portion || 100;
  const baseDate = entry ? new Date(entry.ts) : (UI.date === dkey() ? new Date() : (() => { const d = parseKey(UI.date); d.setHours(13, 0); return d; })());
  UI.portion = { item, entry };
  openSheet(`<h3>${esc(item.name)}</h3><div class="small muted">100 g: ${fmt(item.per.kcal)} kcal · Pro ${fmt(item.per.p, 1)}g · Karb ${fmt(item.per.c, 1)}g · Yağ ${fmt(item.per.f, 1)}g</div>
   <label>Miktar (gram)</label><input id="pg" type="number" inputmode="decimal" value="${g}">
   <div class="row" style="margin-top:8px;flex-wrap:wrap">${[...new Set([item.portion || 100, 50, 100, 150, 200, 250])].map(x => `<button class="chip" data-act="setG" data-g="${x}">${x} g</button>`).join('')}</div>
   <label>Saat</label><input id="pt" type="time" value="${pad(baseDate.getHours())}:${pad(baseDate.getMinutes())}">
   <div class="tiny muted" style="margin-top:4px">Önceki yemekten 1 saat içindeyse aynı öğüne, değilse yeni öğün olarak eklenir.</div>
   <div class="card tight" style="margin-top:14px" id="pprev"></div>
   <button class="btn pri block" data-act="savePortion">${isEdit ? 'Kaydet' : 'Ekle'}</button>
   ${isEdit ? `<button class="btn danger block" style="margin-top:8px" data-act="delFood" data-id="${entry.id}">Sil</button>` : ''}`);
  const upd = () => { const n = nut({ per: item.per, grams: +$('#pg').value || 0 }); $('#pprev').innerHTML = `<div class="grid4"><div class="stat"><div class="v">${fmt(n.kcal)}</div><div class="l">kcal</div></div><div class="stat"><div class="v">${fmt(n.p, 1)}</div><div class="l">Protein (g)</div></div><div class="stat"><div class="v">${fmt(n.c, 1)}</div><div class="l">Karb (g)</div></div><div class="stat"><div class="v">${fmt(n.f, 1)}</div><div class="l">Yağ (g)</div></div></div>`; };
  $('#pg').oninput = upd; upd();
}
function savePortion() {
  const { item, entry } = UI.portion; const grams = +$('#pg').value; if (!grams) return toast('Gram gir');
  const [hh, mm] = $('#pt').value.split(':').map(Number); const base = entry ? new Date(entry.ts) : parseKey(UI.date); base.setHours(hh, mm, 0, 0);
  const k = dkey(base);
  if (entry) { removeFood(entry.id); }
  (S.foods[k] = S.foods[k] || []).push({ id: entry?.id || uid(), name: item.name, per: item.per, grams, ts: base.getTime(), ai: item.ai || entry?.ai });
  save(); closeSheet(); render(); toast(entry ? 'Güncellendi' : 'Eklendi ✓');
}
function removeFood(id) { for (const k in S.foods) { S.foods[k] = S.foods[k].filter(e => e.id !== id); if (!S.foods[k].length) delete S.foods[k]; } }
function manualFood() {
  openSheet(`<h3>Manuel ekle</h3><label>Yemek adı</label><input id="mn" placeholder="Örn. Ev yapımı kek">
  <div class="grid2"><div><label>Miktar (g)</label><input id="mg" type="number" value="100"></div><div><label>Kalori (bu miktar için)</label><input id="mk" type="number"></div></div>
  <div class="grid3"><div><label>Protein g</label><input id="mp" type="number" value="0"></div><div><label>Karb g</label><input id="mc" type="number" value="0"></div><div><label>Yağ g</label><input id="mf" type="number" value="0"></div></div>
  <button class="btn pri block" style="margin-top:14px" data-act="saveManual">Devam</button>`);
}
function saveManual() {
  const name = $('#mn').value.trim(), g = +$('#mg').value, k = +$('#mk').value; if (!name || !g || !k) return toast('Ad, gram ve kalori gerekli');
  const sc = 100 / g; portionSheet({ name, portion: g, per: { kcal: k * sc, p: +$('#mp').value * sc, c: +$('#mc').value * sc, f: +$('#mf').value * sc, fib: 0, sug: 0, na: 0 } });
}

/* ---- AI fotoğraf ---- */
const aiKey = () => S.profile.aiProvider === 'claude' ? S.profile.apiKey : S.profile.geminiKey;
function photoFood() {
  if (!aiKey()) { UI.afterKey = true; return aiSettings(); }
  openSheet(`<h3>📷 Fotoğrafla ekle</h3><p class="small muted">Tabağın fotoğrafını çek; AI yemekleri ve gramajları tahmin etsin. Sonuçları eklemeden önce düzenleyebilirsin.</p>
  <input type="file" id="pf" accept="image/*" capture="environment" style="display:none"><button class="btn pri block" data-act="pickPhoto">Fotoğraf çek / seç</button>
  <div id="aiout"></div>`);
  $('#pf').onchange = e => handlePhoto(e.target.files[0]);
}
function resizeImage(file, max = 896) {
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .85)); }; img.onerror = rej; img.src = URL.createObjectURL(file); });
}
async function handlePhoto(file) {
  if (!file) return; const out = $('#aiout');
  let data; try { data = await resizeImage(file); } catch (e) { out.innerHTML = '<div class="warn">Fotoğraf açılamadı. Farklı bir fotoğraf dene ya da kamerayla yeniden çek.</div>'; return; } out.innerHTML = `<img class="preview" src="${data}"><div class="spinner"></div><div class="small muted" id="aiStatus" style="text-align:center">Yemekler analiz ediliyor…</div><button class="btn ghost block" style="margin-top:8px" data-act="aiCancel">İptal</button>`;
  try {
    const r = await aiAnalyze(data); UI.aiItems = (r.items || []).map(it => ({ name: it.name, grams: +it.grams || 100, kcal: +it.kcal || 0, p: +it.protein || 0, c: +it.carbs || 0, f: +it.fat || 0, fib: +it.fiber || 0, sug: +it.sugar || 0, na: +it.sodium_mg || 0, on: true }));
    let h = `<img class="preview" src="${data}">`;
    if (r.note) h += `<div class="small muted" style="margin-bottom:8px">💬 ${esc(r.note)}</div>`;
    if (r._meta) h += `<div class="tiny muted" style="margin-bottom:6px">✨ ${esc(r._meta)}</div>`;
    if (!UI.aiItems.length) h += '<div class="muted">Yemek tespit edilemedi. Daha net bir fotoğraf dene.</div>';
    UI.aiItems.forEach((it, i) => h += `<div class="item"><input type="checkbox" checked data-ai="${i}" class="aion"><div class="grow"><div class="name">${esc(it.name)}</div><div class="small muted">Pro ${fmt(it.p)}g · Karb ${fmt(it.c)}g · Yağ ${fmt(it.f)}g · <b>${fmt(it.kcal)} kcal</b></div></div><input type="number" class="aig" data-ai="${i}" value="${it.grams}" style="width:76px;text-align:center"><span class="small muted">g</span></div>`);
    if (UI.aiItems.length) h += `<div class="small muted" style="margin:6px 0 12px">Gramajı değiştirirsen değerler orantılı güncellenir.</div><button class="btn pri block" data-act="addAi">Seçilenleri ekle</button>`;
    out.innerHTML = h;
  } catch (e) { UI.lastPhoto = file; out.innerHTML = `<img class="preview" src="${data}"><div class="warn">AI hatası: ${esc(e.message)}</div><div class="grid2"><button class="btn pri" data-act="aiRetry">↻ Tekrar dene</button><button class="btn" data-act="addFood">Manuel ara</button></div><div class="tiny muted" style="margin-top:6px">${APP_V}</div>`; }
}
async function aiAnalyze(dataUrl) {
  if (S.profile.aiProvider !== 'claude') return geminiAnalyze(dataUrl);
  const prompt = AI_PROMPT;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': S.profile.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: S.profile.aiModel || 'claude-sonnet-5-5', max_tokens: 1500, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: dataUrl.split(',')[1] } }, { type: 'text', text: prompt }] }] })
  });
  const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || res.status);
  const txt = (j.content || []).map(c => c.text || '').join(''); const m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error('Yanıt çözümlenemedi');
  return JSON.parse(m[0]);
}
const AI_PROMPT = `Bu fotoğraftaki yiyecek ve içecekleri tanımla, her birinin porsiyon gramajını görsel ipuçlarından (tabak boyutu vb.) tahmin et ve besin değerlerini hesapla. Türk mutfağını iyi bil. Yalnızca şu JSON'u döndür, başka metin yazma:
{"items":[{"name":"Türkçe yemek adı","grams":150,"kcal":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"sugar":0,"sodium_mg":0}],"note":"kısa Türkçe not (isteğe bağlı)"}
Değerler o porsiyonun TOPLAMI olsun (100 g başına değil). Yiyecek yoksa items boş dizi olsun.`;
const GAPI = 'https://generativelanguage.googleapis.com/v1beta';
// Anahtara açık modelleri listele, fotoğraf analizi için en uygun Flash modellerini sırala
async function geminiModels(force) {
  if (UI.gmodels && !force) return UI.gmodels;
  if (!force) { try { const c = JSON.parse(localStorage.getItem('fg_gmodels') || 'null'); if (c && Date.now() - c.t < 864e5 && c.k === S.profile.geminiKey.slice(-6)) return (UI.gmodels = c.l); } catch (e) { } }
  let res; try { res = await fetch(`${GAPI}/models?pageSize=1000`, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined, headers: { 'x-goog-api-key': S.profile.geminiKey } }); } catch (e) { throw new Error('Google\'a bağlanılamadı (15 sn). İnternetini kontrol edip tekrar dene.'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? 'API anahtarı geçersiz. Profil → AI ayarlarından kontrol et.' : (j.error?.message || 'Model listesi alınamadı'));
  const ver = n => +((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  const list = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => m.name.replace(/^models\//, ''))
    .filter(n => /^gemini-/.test(n) && /flash/.test(n) && !/(tts|image|audio|live|embedding|thinking|exp|computer|robotics|veo|imagen)/.test(n));
  // Lite modeller önce: ücretsiz katmanda günlük istek hakkı çok daha yüksek
  const score = n => (/lite/.test(n) ? 1000 : 0) + (/latest/.test(n) ? 50 : 0) + ver(n) * 10 - (/preview/.test(n) ? 5 : 0) - (/-\d{3,}$|-\d{2}-\d{4}$/.test(n) ? 1 : 0);
  UI.gmodels = [...new Set(list)].sort((a, b) => score(b) - score(a));
  try { localStorage.setItem('fg_gmodels', JSON.stringify({ t: Date.now(), k: S.profile.geminiKey.slice(-6), l: UI.gmodels })); } catch (e) { }
  return UI.gmodels;
}
const aiStatus = m => { const e = $('#aiStatus'); if (e) e.textContent = m; };
async function geminiCall(model, dataUrl, thinking = true) {
  const ctl = new AbortController(); UI.aiAbort = ctl;
  const t0 = Date.now(), timer = setInterval(() => aiStatus(`${model} analiz ediyor… ${Math.round((Date.now() - t0) / 1000)} sn`), 1000);
  const to = setTimeout(() => ctl.abort('timeout'), 40000);
  const gc = { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 2048 };
  // düşünme süresini kıs: hızlı yanıt için
  if (thinking) gc.thinkingConfig = /gemini-2\./.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: 'low' };
  try {
    const res = await fetch(`${GAPI}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': S.profile.geminiKey },
      body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }, { text: AI_PROMPT }] }], generationConfig: gc })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok && thinking && res.status === 400 && /think/i.test(j.error?.message || '')) return geminiCall(model, dataUrl, false);
    return { res, j };
  } catch (e) {
    if (ctl.signal.reason === 'user') throw new Error('İptal edildi');
    if (e.name === 'AbortError' || ctl.signal.aborted) return { res: { ok: false, status: 408 }, j: { error: { message: `${model} 40 sn içinde yanıt vermedi` } } };
    throw new Error('Bağlantı hatası: internetini kontrol et');
  } finally { clearInterval(timer); clearTimeout(to); }
}
async function geminiAnalyze(dataUrl) {
  const chosen = (S.profile.geminiModel || 'auto').trim();
  let cands = chosen === 'auto' ? [] : [chosen];
  aiStatus('Uygun model aranıyor…');
  try { const all = await geminiModels(); cands = [...new Set(cands.concat(all))]; } catch (e) { if (!cands.length) throw e; }
  if (!cands.length) throw new Error('Anahtarına açık uygun Gemini modeli bulunamadı.');
  if (UI.gUsed && chosen === 'auto') cands = [UI.gUsed, ...cands.filter(x => x !== UI.gUsed)]; // en son çalışanı önce dene
  const order = cands.slice(0, 2); // en fazla 2 istek: kotayı korur
  let lastErr = '', limited = false, busy = false;
  for (let i = 0; i < order.length; i++) {
    const m = order[i];
    let { res, j } = await geminiCall(m, dataUrl);
    const isBusy = r => r.status === 503 || /high demand|overloaded|unavailable|try again later/i.test(j.error?.message || '');
    if (!res.ok && isBusy(res)) { busy = true; lastErr = j.error?.message || '503'; aiStatus(`${m} yoğun, başka model deneniyor…`); continue; }
    if (res.ok) {
      if (chosen === 'auto') { UI.gUsed = m; try { localStorage.setItem('fg_gused', m); } catch (e) { } }
      const txt = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); const mm = txt.match(/\{[\s\S]*\}/);
      if (!mm) { lastErr = 'Yanıt çözümlenemedi'; continue; }
      const out = JSON.parse(mm[0]); const tk = j.usageMetadata?.totalTokenCount; out._meta = m + (tk ? ` · ${fmt(tk)} token` : ''); return out;
    }
    lastErr = j.error?.message || String(res.status);
    if (res.status === 429) { limited = true; continue; }
    if ([404, 403, 408, 500, 503].includes(res.status) || /not found|not supported|no longer|access|overloaded/i.test(lastErr)) continue;
    if (res.status === 400 && /api key/i.test(lastErr)) throw new Error('API anahtarı geçersiz. Profil → AI ayarlarından kontrol et.');
    throw new Error(lastErr);
  }
  if (busy) throw new Error('Google\'ın Gemini sunucuları şu an çok yoğun (denenen: ' + order.join(', ') + '). Birkaç dakika sonra tekrar dene; bu geçici bir durum.');
  throw new Error(limited ? 'Ücretsiz kullanım limiti doldu. Biraz bekleyip tekrar dene.' : `Modeller yanıt vermedi (${lastErr}). İnternet bağlantını kontrol edip tekrar dene.`);
}
function addAi() {
  const now = UI.date === dkey() ? new Date() : (() => { const d = parseKey(UI.date); d.setHours(13, 0); return d; })(); const k = dkey(now);
  let n = 0;
  $$('.aion').forEach(cb => { if (!cb.checked) return; const it = UI.aiItems[+cb.dataset.ai]; const g = +$(`.aig[data-ai="${cb.dataset.ai}"]`).value || it.grams; const sc = 100 / (it.grams || 100);
    (S.foods[k] = S.foods[k] || []).push({ id: uid(), name: it.name, grams: g, ts: now.getTime(), meal: guessMeal(now.getHours()), ai: true, per: { kcal: it.kcal * sc, p: it.p * sc, c: it.c * sc, f: it.f * sc, fib: it.fib * sc, sug: it.sug * sc, na: it.na * sc } }); n++; });
  save(); closeSheet(); render(); toast(`${n} yemek eklendi ✓`);
}

/* ---------- ORUÇ ---------- */
function renderFast() {
  const F = fastNow(), goal = fastGoalH(), fd = fastByDay();
  let h = `<div class="card"><div class="fasthero">`;
  if (F.eating) {
    h += `<div class="status eating">🍴 Yeme penceresi açık</div>`;
    h += ring((F.now - F.ws) / (F.we - F.ws), 'var(--green)', 220, 16, `<div class="tiny muted">Pencere kapanmasına</div><div class="huge" id="fClock">${clockStr(F.we - F.now)}</div><div class="small muted" style="margin-top:6px">${S.fasting.start} – ${S.fasting.end}</div>`);
    h += `<div class="small muted" style="margin-top:12px">Son yemek: ${timeStr(F.last)} · ${durStr(F.now - F.last)} önce</div>`;
  } else {
    const st = stageAt(F.elapsedH), nxt = FAST_STAGES.find(x => x.h > F.elapsedH);
    h += `<div class="status fasting">${st.ic} Oruçtasın${F.inWin ? ' · pencere açık, ilk öğünü kaydet' : ''}</div>`;
    h += ring(F.elapsedH / goal, 'url(#fg)', 220, 16, `<div class="tiny muted">Oruç süresi</div><div class="huge" id="fClock">${clockStr(F.now - F.fastStart)}</div><div class="small muted" style="margin-top:6px">Hedef ${fmt(goal, 1)} saat · %${fmt(Math.min(999, F.elapsedH / goal * 100))}</div>`).replace('<svg ', `<svg `).replace('</svg>', `<defs><linearGradient id="fg"><stop offset="0" stop-color="#ff8a3d"/><stop offset="1" stop-color="#ff5d8f"/></linearGradient></defs></svg>`);
    h += `<div class="small muted" style="margin-top:12px">${F.last ? `Son yemek: ${new Date(F.last).toLocaleString('tr-TR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Henüz yemek kaydı yok — plana göre hesaplanıyor'}${!F.inWin ? ` · Pencere ${durStr(F.nextOpen - F.now)} sonra açılır` : ''}</div>`;
    if (nxt) h += `<div class="small" style="margin-top:4px">${nxt.ic} <b>${nxt.t}</b> evresine ${durStr((nxt.h - F.elapsedH) * H)}</div>`;
  }
  h += `</div>`;
  const eh = F.eating ? 0 : F.elapsedH, cur = stageAt(eh), pct = Math.min(1, eh / 24);
  h += `<div class="stages"><div class="bar" style="width:calc((100% - 24px) * ${pct})"></div>${FAST_STAGES.map(s => `<div class="stg ${eh >= s.h ? 'on' : ''} ${s === cur ? 'cur' : ''}"><div class="b">${s.ic}</div><div class="h">${s.h}s</div></div>`).join('')}</div>`;
  h += `<div class="stageinfo"><div class="e">${cur.ic}</div><div><b>${cur.t}</b><div class="small muted">${cur.d}</div></div></div>`;
  h += `</div>`;
  h += mealsCard(F);
  // plan
  h += `<div class="card"><div class="card-h"><h3>Programın</h3><button class="btn sm" data-act="fastSettings">Düzenle</button></div>
  <div class="grid3"><div class="stat"><div class="v" style="font-size:15px">${S.fasting.start}–${S.fasting.end}</div><div class="l">Yeme penceresi</div></div><div class="stat"><div class="v">${fmt(goal, 1)}:${fmt(winLenH(), 1)}</div><div class="l">Oruç : yeme</div></div><div class="stat"><div class="v">${S.fasting.mealTimes.length}</div><div class="l">Öğün hatırlatıcı</div></div></div>
  <div class="row" style="flex-wrap:wrap;margin-top:10px;gap:6px">${S.fasting.mealTimes.map(t => `<span class="chip">🔔 ${t}</span>`).join('')}${S.fasting.notify ? '' : `<button class="chip" data-act="askNotify" style="border-color:var(--orange);color:var(--orange)">Bildirimleri aç</button>`}</div></div>`;

  // bu hafta
  const ws = weekStart(new Date()); let sum = 0, cnt = 0, hit = 0;
  h += `<div class="card"><div class="card-h"><h3>Bu hafta</h3><span class="small muted">hedef ${fmt(goal, 1)}s</span></div><div class="fweek">`;
  for (let i = 0; i < 7; i++) {
    const k = dkey(addDays(ws, i)), r = fd[k], hrs = r?.hours;
    if (hrs != null && !r.ongoing) { sum += hrs; cnt++; if (hrs >= goal - .25) hit++; }
    h += `<div class="f"><div class="small muted">${DN[i]}</div><div class="bar"><i style="height:${hrs != null ? Math.max(4, Math.min(46, hrs / 24 * 46)) : 0}px;${r?.ongoing ? 'opacity:.5' : ''}"></i></div><div class="h">${hrs != null ? fmt(hrs, 0) + 'H' : '—'}</div>${r?.off ? '<span class="badge">dışı</span>' : r?.ongoing ? '<span class="badge o">sürüyor</span>' : ''}</div>`;
  }
  h += `</div><div class="grid3" style="margin-top:12px"><div class="stat"><div class="v">${cnt ? fmt(sum / cnt, 1) : '—'}s</div><div class="l">Ortalama</div></div><div class="stat"><div class="v">${hit}/${cnt}</div><div class="l">Hedefe ulaşılan</div></div><div class="stat"><div class="v">${fmt(Math.max(0, ...Object.values(fd).filter(x => x.hours != null && !x.ongoing).map(x => x.hours)), 1)}s</div><div class="l">En uzun</div></div></div>
  <div class="tiny muted" style="margin-top:8px">Süre: o günün son yemeğinden ertesi günün ilk yemeğine kadar. <span class="badge">dışı</span> = program dışı yeme var.</div></div>`;

  // takvim
  UI.fastMonth = UI.fastMonth || UI.calMonth;
  h += `<div class="card">${monthGrid(UI.fastMonth, 'fastCalNav', (k, d) => {
    const r = fd[k], hrs = r?.hours; const cls = hrs == null ? '' : hrs >= goal - .25 ? 'fast2' : 'fast1';
    return `<div class="c ${cls} ${k === dkey() ? 'today' : ''}" data-act="fastDay" data-k="${k}">${r?.off ? '<span class="dot"></span>' : ''}<span class="n">${d}</span>${hrs != null ? `<span class="v">${fmt(hrs, 0)}H</span>` : ''}</div>`;
  })}<div class="legend"><span><i style="background:rgba(255,138,61,.6)"></i>Hedefe ulaşıldı</span><span><i style="background:rgba(255,138,61,.25)"></i>Hedefin altında</span><span><i style="background:var(--pink);border-radius:9px"></i>Program dışı yeme</span></div></div>`;
  return h;
}
// yeme kayıtlarını öğünlere böl (60 dk içindeki kayıtlar aynı öğün)
function mealGroups(k) {
  const ev = [];
  (S.foods[k] || []).forEach(e => ev.push({ ts: e.ts, e }));
  S.eats.forEach(t => { if (dkey(new Date(t)) === k) ev.push({ ts: t, e: null }); });
  ev.sort((a, b) => a.ts - b.ts);
  const g = [];
  ev.forEach(x => { const last = g[g.length - 1]; if (last && x.ts - last.end <= 60 * 60000) { last.items.push(x); last.end = x.ts; } else g.push({ start: x.ts, end: x.ts, items: [x] }); });
  g.forEach(m => { m.kcal = m.items.reduce((a, x) => a + (x.e ? nut(x.e).kcal : 0), 0); const d = new Date(m.start); m.off = !inWindow(d.getHours() * 60 + d.getMinutes()); });
  return g;
}
function mealsCard(F) {
  let k = dkey(), groups = mealGroups(k), label = 'Bugünkü öğünler';
  if (!groups.length) { const y = dkey(addDays(new Date(), -1)); groups = mealGroups(y); if (groups.length) { k = y; label = 'Dünkü öğünler'; } }
  const tot = groups.reduce((a, m) => a + m.kcal, 0);
  let h = `<div class="card"><div class="card-h"><h3>🍽️ ${label}</h3><span class="small muted">${groups.length ? fmt(tot) + ' kcal' : ''}</span></div>`;
  if (!groups.length) h += `<div class="small muted" style="margin-bottom:12px">Henüz öğün yok. Kalori sekmesine yemek eklediğinde burada 1. öğün, 2. öğün… olarak görünür ve oruç sayacın otomatik başlar.</div>`;
  groups.forEach((m, i) => {
    const names = m.items.map(x => x.e ? x.e.name : 'Kalorisiz kayıt');
    h += `<div class="item tap" data-act="mealOpen" data-k="${k}" data-t="${m.start}"><div class="grow"><div class="name">${i + 1}. öğün <span class="muted small" style="font-weight:500">· ${timeStr(m.start)}</span> ${m.off ? '<span class="badge">program dışı</span>' : ''}</div><div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(names.join(', '))}</div></div><div class="k">${fmt(m.kcal)}<div class="tiny muted" style="font-weight:400">kcal</div></div></div>`;
    const nx = groups[i + 1]; if (nx) h += `<div class="tiny muted" style="text-align:center;padding:2px 0">⏳ ${durStr(nx.start - m.end)} ara</div>`;
  });
  h += `<div class="grid2" style="margin-top:12px"><button class="btn org" data-act="mealAdd">+ Öğün ekle</button><button class="btn" data-act="mealPhoto">📷 Fotoğrafla</button></div>
  <div class="tiny muted" style="margin-top:10px;text-align:center">Öğünler kalori sekmesindeki kayıtlardan gelir; 1 saat içinde eklenenler aynı öğün sayılır. Evre süreleri yaklaşıktır, kişiden kişiye değişir.</div></div>`;
  return h;
}
function fastDaySheet(k) {
  const r = fastByDay()[k]; const ev = eatEvents().filter(t => dkey(new Date(t)) === k);
  let h = `<h3>${prettyDate(k)}</h3>`;
  if (!r) h += '<div class="muted">Bu gün için yemek kaydı yok.</div>';
  else h += `<div class="grid3"><div class="stat"><div class="v">${timeStr(r.first)}</div><div class="l">İlk yemek</div></div><div class="stat"><div class="v">${timeStr(r.last)}</div><div class="l">Son yemek</div></div><div class="stat"><div class="v">${r.hours != null ? fmt(r.hours, 1) + 's' : '—'}</div><div class="l">${r.ongoing ? 'Süren oruç' : 'Sonraki oruç'}</div></div></div>`;
  h += `<div style="margin-top:10px">${ev.map(t => { const q = S.eats.includes(t); const d = new Date(t); const off = !inWindow(d.getHours() * 60 + d.getMinutes()); return `<div class="item"><div class="grow">${timeStr(t)} ${off ? '<span class="badge">program dışı</span>' : ''}<div class="small muted">${q ? 'Hızlı kayıt' : 'Yemek kaydı'}</div></div>${q ? `<button class="btn sm danger" data-act="delEat" data-t="${t}">Sil</button>` : ''}</div>`; }).join('')}</div>`;
  openSheet(h);
}
function fastSettings() {
  const f = S.fasting;
  openSheet(`<h3>Oruç programı</h3><div class="small muted">Hazır planlar</div>
  <div class="row" style="flex-wrap:wrap;gap:6px;margin:8px 0">${[['16:8', '12:00', '20:00'], ['18:6', '12:00', '18:00'], ['20:4', '14:00', '18:00'], ['OMAD', '17:00', '18:00']].map(([n, a, b]) => `<button class="chip" data-act="fastPreset" data-a="${a}" data-b="${b}">${n} (${a}–${b})</button>`).join('')}</div>
  <div class="grid2"><div><label>Pencere başlangıcı</label><input id="fs" type="time" value="${f.start}"></div><div><label>Pencere bitişi</label><input id="fe" type="time" value="${f.end}"></div></div>
  <label>Öğün hatırlatıcı saatleri</label><div id="mts">${f.mealTimes.map(t => `<div class="row" style="margin-bottom:6px"><input type="time" class="mt" value="${t}"><button class="iconbtn" data-act="rmMt">✕</button></div>`).join('')}</div>
  <button class="btn sm" data-act="addMt">+ Hatırlatıcı ekle</button>
  <p class="tiny muted">Hatırlatıcılar; pencere açıldığında, kapanmadan 15 dk önce ve öğün saatlerinde bildirim gönderir. Tarayıcı sürümünde uygulama açıkken (veya ana ekrana eklenmiş PWA arka plandayken kısa süre) çalışır.</p>
  <button class="btn pri block" data-act="saveFast">Kaydet</button>`);
}
function checkReminders() {
  const d = new Date(), nowS = `${pad(d.getHours())}:${pad(d.getMinutes())}`, day = dkey(d);
  const endM = (hm(S.fasting.end) - 15 + 1440) % 1440, preEnd = `${pad(Math.floor(endM / 60))}:${pad(endM % 60)}`;
  const list = [[S.fasting.start, '🍴 Yeme pencereniz açıldı', 'Orucunu açabilirsin. Afiyet olsun!'], [preEnd, '⏳ Pencere 15 dk sonra kapanıyor', 'Son öğününü planla.'], [S.fasting.end, '🔥 Oruç başladı', `Hedef: ${fmt(fastGoalH(), 1)} saat`]]
    .concat(S.fasting.mealTimes.map(t => [t, '🔔 Öğün zamanı', `${t} öğün hatırlatıcısı`]));
  const fired = JSON.parse(sessionStorage.getItem('fg_fired') || '[]');
  list.forEach(([t, title, body]) => { const id = day + t + title; if (t === nowS && !fired.includes(id)) { fired.push(id); notify(title, body); } });
  sessionStorage.setItem('fg_fired', JSON.stringify(fired.slice(-50)));
}
async function notify(title, body) {
  toast(title);
  if (!S.fasting.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png' }); else new Notification(title, { body, icon: 'icon-192.png' }); } catch (e) { }
}

/* ---------- ANTRENMAN ---------- */
function renderGym() {
  let h = `<div class="seg">${[['week', 'Hafta'], ['programs', 'Programlar'], ['progress', 'İlerleme'], ['history', 'Geçmiş']].map(([v, n]) => `<button class="${UI.gymView === v ? 'on' : ''}" data-act="gymView" data-v="${v}">${n}</button>`).join('')}</div>`;
  if (S.active) h += `<div class="card today-cta tap" data-act="openWorkout"><div class="row between"><div><b>🏋️ ${esc(S.active.name)}</b><div class="small muted">Devam eden antrenman · <span id="gymTimer">${clockStr(Date.now() - S.active.start)}</span></div></div><span class="btn sm pri" style="flex:none">Devam et</span></div></div>`;
  return h + { week: gymWeek, programs: gymPrograms, progress: gymProgress, history: gymHistory }[UI.gymView]();
}
function gymWeek() {
  const ws = addDays(weekStart(new Date()), UI.weekOff * 7), today = dkey(), tw = wdx(new Date());
  let h = '';
  if (!S.active && UI.weekOff === 0) {
    const tpls = S.templates.filter(t => t.days.includes(tw)), doneToday = S.workouts.filter(w => w.date === today);
    h += `<div class="card today-cta"><div class="small muted">${DNF[tw]}</div>`;
    if (doneToday.length) h += `<h2>✅ ${esc(doneToday.map(w => w.name).join(', '))} tamamlandı</h2><div class="small muted">${fmt(doneToday.reduce((a, w) => a + wVol(w), 0))} kg hacim · ${fmt(doneToday.reduce((a, w) => a + wKcal(w), 0))} kcal</div>`;
    else if (tpls.length) h += `<h2>Bugün: ${esc(tpls.map(t => t.name).join(' + '))} günü</h2><div class="small muted" style="margin-bottom:12px">${tpls[0].exercises.map(e => exById(e.exId).name).join(' · ')}</div>${tpls.map(t => `<button class="btn pri block" style="margin-bottom:6px" data-act="startW" data-id="${t.id}">▶ ${esc(t.name)} antrenmanını başlat</button>`).join('')}`;
    else h += `<h2>Dinlenme günü 😌</h2><div class="small muted" style="margin-bottom:10px">Yine de antrenman yapmak istersen:</div>`;
    h += `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px">${S.templates.filter(t => !tpls.includes(t)).map(t => `<button class="chip" data-act="startW" data-id="${t.id}">▶ ${esc(t.name)}</button>`).join('')}<button class="chip" data-act="startW" data-id="">▶ Boş antrenman</button><button class="chip" data-act="startCardio">🏃 Sadece kardiyo</button></div></div>`;
  }
  h += `<div class="card"><div class="card-h"><button class="iconbtn" data-act="weekNav" data-d="-1">‹</button><h3>${ws.getDate()} ${MN[ws.getMonth()].slice(0, 3)} – ${addDays(ws, 6).getDate()} ${MN[addDays(ws, 6).getMonth()].slice(0, 3)}</h3><button class="iconbtn" data-act="weekNav" data-d="1">›</button></div><div class="week">`;
  let vol = 0, kc = 0, n = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), k = dkey(d), ws_ = S.workouts.filter(w => w.date === k), tp = S.templates.filter(t => t.days.includes(i));
    ws_.forEach(w => { vol += wVol(w); kc += wKcal(w); n++; });
    h += `<div class="w ${k === today ? 'today' : ''} ${ws_.length ? 'done' : ''}" data-act="weekDay" data-k="${k}"><span class="dn">${DN[i]}</span><span class="dd">${d.getDate()}</span><span class="tp">${esc((ws_.length ? ws_.map(w => w.name) : tp.map(t => t.name)).join(', ') || '—')}</span>${ws_.length ? '<span class="ok">✅</span>' : k < today && tp.length ? '<span class="ok" style="opacity:.5">✖️</span>' : ''}</div>`;
  }
  const prev = UI.weekOff === 0 ? periodStats(prevSamePoint('week')) : weekStats(addDays(ws, -7));
  h += `</div><div class="grid3" style="margin-top:12px"><div class="stat"><div class="v">${n}</div><div class="l">Antrenman</div></div><div class="stat"><div class="v">${fmt(vol / 1000, 1)}t</div><div class="l">Hacim ${deltaHtml(vol, prev.vol)}</div></div><div class="stat"><div class="v">${fmt(kc)}</div><div class="l">kcal yakıldı</div></div></div></div>`;
  return h;
}
function weekStats(ws) { const a = dkey(ws), b = dkey(addDays(ws, 7)); const list = S.workouts.filter(w => w.date >= a && w.date < b); return { n: list.length, vol: list.reduce((x, w) => x + wVol(w), 0), kcal: list.reduce((x, w) => x + wKcal(w), 0), sets: list.reduce((x, w) => x + wSets(w), 0) }; }
const deltaHtml = (cur, prev) => { if (!prev) return ''; const p = (cur - prev) / prev * 100; return `<span class="delta ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'}${fmt(Math.abs(p))}%</span>`; };
function gymPrograms() {
  let h = `<button class="btn pri block" style="margin-bottom:12px" data-act="editTpl" data-id="">+ Yeni program</button>`;
  if (!S.templates.length) h += `<div class="card hero-empty"><div class="e">📋</div>Henüz program yok.</div>`;
  S.templates.forEach(t => {
    h += `<div class="card"><div class="card-h"><h3>${esc(t.name)}</h3><div class="row" style="flex:none;gap:6px"><button class="btn sm" data-act="editTpl" data-id="${t.id}">Düzenle</button><button class="btn sm pri" data-act="startW" data-id="${t.id}">▶</button></div></div>
    <div class="row" style="gap:5px;flex-wrap:wrap;margin-bottom:8px">${t.days.length ? t.days.sort().map(d => `<span class="chip">${DNF[d]}</span>`).join('') : '<span class="small muted">Gün atanmadı</span>'}</div>
    ${t.exercises.map(e => `<div class="item"><div class="grow"><div class="name">${esc(exById(e.exId).name)}</div><div class="small muted">${exById(e.exId).muscle}${e.targetWeights?.length ? ' · ' + e.targetWeights.join('-') + ' kg' : ''}</div></div><div class="k">${e.sets}×${e.reps}</div></div>`).join('')}</div>`;
  });
  return h;
}
function gymHistory() {
  const list = sortedW().reverse(); if (!list.length) return `<div class="card hero-empty"><div class="e">🗓️</div>Henüz antrenman kaydı yok.</div>`;
  let h = '<div class="card">';
  list.forEach(w => h += `<div class="item tap" data-act="wDetail" data-id="${w.id}"><div class="grow"><div class="name">${esc(w.name)}</div><div class="small muted">${prettyDate(w.date)} · ${w.duration} dk · ${wSets(w)} set${(w.cardio || []).length ? ' · kardiyo' : ''}</div></div><div style="text-align:right"><div class="k">${fmt(wVol(w))} kg</div><div class="small muted">${fmt(wKcal(w))} kcal</div></div></div>`);
  return h + '</div>';
}
function gymProgress() {
  const ids = [...new Set(S.workouts.flatMap(w => w.exercises.filter(x => filledSets(x).length).map(x => x.exId)))];
  if (!ids.length) return `<div class="card hero-empty"><div class="e">📈</div>Antrenman kaydettikçe her hareket için ilerleme grafiklerin burada oluşacak.</div>`;
  if (!ids.includes(UI.progEx)) UI.progEx = ids[0];
  const hist = exHistory(UI.progEx).slice(-16), ex = exById(UI.progEx), labels = hist.map(x => { const d = parseKey(x.date); return `${d.getDate()}/${d.getMonth() + 1}`; });
  let h = `<div class="card"><label style="margin-top:0">Hareket</label><select data-act-change="progEx">${ids.map(id => `<option value="${id}" ${id === UI.progEx ? 'selected' : ''}>${esc(exById(id).name)}</option>`).join('')}</select>`;
  const best = Math.max(...hist.map(x => x.e1rm)), last = hist[hist.length - 1], first = hist[0];
  h += `<div class="grid3" style="margin-top:12px"><div class="stat"><div class="v">${fmt(last.top, 1)}</div><div class="l">Son en ağır (kg)</div></div><div class="stat"><div class="v">${fmt(best, 1)}</div><div class="l">En iyi 1RM tah.</div></div><div class="stat"><div class="v">${first === last ? '—' : (last.e1rm >= first.e1rm ? '+' : '') + fmt(last.e1rm - first.e1rm, 1)}</div><div class="l">1RM değişim</div></div></div></div>`;
  h += `<div class="card"><h3>Güç (kg)</h3>${lineChart([{ name: 'Tahmini 1RM', color: 'var(--lime)', values: hist.map(x => Math.round(x.e1rm * 10) / 10) }, { name: 'En ağır set', color: 'var(--blue)', values: hist.map(x => x.top) }], labels)}</div>`;
  h += `<div class="card"><h3>Hacim (kg × tekrar)</h3>${barChart(hist.map(x => x.vol), labels, { color: (v, i) => i > 0 && v < hist[i - 1].vol * .9 ? 'var(--red)' : 'var(--lime)', fmtv: v => fmt(v / 1000, 1) + 'k' })}<div class="tiny muted">Kırmızı: önceki seansa göre %10'dan fazla hacim düşüşü</div></div>`;
  h += `<div class="card"><h3>Seanslar</h3><table class="t"><tr><th>Tarih</th><th>Setler</th><th>Hacim</th></tr>${hist.slice().reverse().map(x => `<tr><td>${prettyDate(x.date)}</td><td class="small">${setsStr(x.sets)}</td><td>${fmt(x.vol)}</td></tr>`).join('')}</table></div>`;
  return h;
}

/* --- program editörü --- */
function editTpl(id) {
  const t = S.templates.find(x => x.id === id);
  UI.tplDraft = t ? JSON.parse(JSON.stringify(t)) : { id: uid(), name: '', days: [], exercises: [], isNew: true };
  drawTpl();
}
function drawTpl() {
  const t = UI.tplDraft;
  openSheet(`<h3>${t.isNew ? 'Yeni program' : 'Programı düzenle'}</h3><label>Program adı</label><input id="tn" value="${esc(t.name)}" placeholder="Örn. İtiş, Çekiş, Bacak, Üst vücut">
  <label>Hangi günler?</label><div class="daytog">${DN.map((d, i) => `<button class="${t.days.includes(i) ? 'on' : ''}" data-act="tplDay" data-i="${i}">${d}</button>`).join('')}</div>
  <label>Hareketler</label><div class="tiny muted" style="margin-bottom:6px">Set × tekrar ve her set için hedef ağırlık (örn. 60-80-100-100)</div>
  ${t.exercises.map((e, i) => `<div class="tplex"><div><b class="small">${esc(exById(e.exId).name)}</b></div><input type="number" class="te-s" data-i="${i}" value="${e.sets}" title="set"><input type="number" class="te-r" data-i="${i}" value="${e.reps}" title="tekrar">
   <div class="w"><input class="te-w" data-i="${i}" value="${(e.targetWeights || []).join('-')}" placeholder="kg: 60-80-100-100" style="text-align:left"><button class="iconbtn" data-act="tplUp" data-i="${i}">↑</button><button class="iconbtn" data-act="tplRm" data-i="${i}">✕</button></div></div>`).join('') || '<div class="small muted">Henüz hareket eklenmedi.</div>'}
  <button class="btn block" style="margin:8px 0 14px" data-act="tplAddEx">+ Hareket ekle</button>
  <button class="btn pri block" data-act="saveTpl">Kaydet</button>${t.isNew ? '' : `<button class="btn danger block" style="margin-top:8px" data-act="delTpl">Programı sil</button>`}`);
}
function syncTpl() {
  const t = UI.tplDraft; if (!t || !$('#tn')) return; t.name = $('#tn').value;
  $$('.te-s').forEach(i => t.exercises[i.dataset.i].sets = +i.value || 1);
  $$('.te-r').forEach(i => t.exercises[i.dataset.i].reps = +i.value || 1);
  $$('.te-w').forEach(i => t.exercises[i.dataset.i].targetWeights = i.value.split(/[-,\s]+/).filter(Boolean).map(Number).filter(Number.isFinite));
}

/* --- hareket seçici --- */
function exPicker(cb, onlyType) {
  UI.pickCb = cb; UI.pickType = onlyType; UI.pickMuscle = onlyType === 'cardio' ? 'Kardiyo' : '';
  openSheet2(`<h3>Hareket seç</h3><input id="xq" placeholder="Ara…" autocomplete="off"><div class="row" style="flex-wrap:wrap;gap:6px;margin:10px 0" id="xm"></div><div id="xr"></div>
  <button class="btn block" style="margin-top:10px" data-act="newEx">+ Kendi hareketini oluştur</button>`);
  $('#xq').oninput = drawPicker; drawPicker();
}
function drawPicker() {
  const q = norm($('#xq')?.value || '');
  $('#xm').innerHTML = ['', ...MUSCLES].filter(m => !UI.pickType || (UI.pickType === 'cardio') === (m === 'Kardiyo') || !m).map(m => `<button class="chip ${UI.pickMuscle === m ? 'on' : ''}" data-act="pickMuscle" data-m="${m}">${m || 'Tümü'}</button>`).join('');
  $('#xr').innerHTML = allEx().filter(e => (!UI.pickType || e.type === UI.pickType) && (!UI.pickMuscle || e.muscle === UI.pickMuscle) && (!q || norm(e.name).includes(q)))
    .map(e => `<div class="result" data-act="pickEx" data-id="${e.id}"><span>${esc(e.name)}</span><span class="small muted">${e.muscle}${e.type === 'cardio' ? ' · MET ' + e.met : ''}</span></div>`).join('') || '<div class="small muted">Bulunamadı</div>';
}
function newExForm() {
  openSheet2(`<h3>Yeni hareket</h3><label>Ad</label><input id="nxn" placeholder="Örn. Smith Machine Squat"><div class="grid2"><div><label>Kas grubu</label><select id="nxm">${MUSCLES.map(m => `<option>${m}</option>`).join('')}</select></div><div><label>MET (kardiyo için)</label><input id="nxt" type="number" value="5" step="0.5"></div></div>
  <p class="tiny muted">MET: yoğunluk katsayısı. Ağırlık antrenmanı ~5, tempolu koşu ~8–10, yürüyüş ~3.5.</p><button class="btn pri block" data-act="saveEx">Oluştur</button>`);
}

/* --- aktif antrenman --- */
function startWorkout(tplId, cardioOnly) {
  if (S.active) return ask('Devam eden antrenman silinip yenisi başlasın mı?', () => { S.active = null; startWorkout(tplId, cardioOnly); });
  const t = S.templates.find(x => x.id === tplId);
  S.active = { id: uid(), date: dkey(), start: Date.now(), templateId: t?.id || null, name: t ? t.name : cardioOnly ? 'Kardiyo' : 'Serbest antrenman', exercises: (t ? t.exercises : []).map(buildEx), cardio: cardioOnly ? [{ exId: 'treadmill', min: 20 }] : [] };
  save(); openWorkout(); render();
}
function buildEx(tx) {
  const last = lastSession(tx.exId), n = tx.sets || 3, sets = [];
  for (let i = 0; i < n; i++) {
    const ls = last?.sets[i] || last?.sets[last.sets.length - 1];
    const w = ls ? +ls.w : (tx.targetWeights?.[i] ?? tx.targetWeights?.[tx.targetWeights.length - 1] ?? '');
    sets.push({ w, r: tx.reps || (ls ? ls.r : 10), done: false });
  }
  return { exId: tx.exId, sets, target: { sets: n, reps: tx.reps, tw: tx.targetWeights || [] } };
}
function openWorkout() {
  const a = S.active; if (!a) return;
  let h = `<div class="row between" style="margin-bottom:10px"><div><h2 style="margin:0">${esc(a.name)}</h2><div class="small muted">${prettyDate(a.date)} · <span id="wTimer">${clockStr(Date.now() - a.start)}</span></div></div><button class="iconbtn" data-act="closeSheet" title="Küçült">▾</button></div>`;
  h += `<div id="restBox"></div>`;
  a.exercises.forEach((x, xi) => {
    const ex = exById(x.exId), last = lastSession(x.exId);
    h += `<div class="exc"><div class="hd"><div><div class="nm">${esc(ex.name)}</div><div class="tiny muted">${ex.muscle}${x.target?.tw?.length ? ' · hedef ' + x.target.sets + '×' + x.target.reps + ' (' + x.target.tw.join('-') + ')' : ''}</div>${last ? `<div class="tiny" style="color:var(--blue)">Geçen sefer: ${setsStr(last.sets)}</div>` : ''}</div><button class="iconbtn" data-act="wRmEx" data-x="${xi}">✕</button></div>
    <div class="sethd"><span>Set</span><span>kg</span><span>Tekrar</span><span>✓</span></div>
    ${x.sets.map((s, si) => `<div class="setrow ${s.done ? 'done' : ''}"><span class="no">${si + 1}</span><input type="number" inputmode="decimal" step="0.5" value="${s.w}" data-f="w" data-x="${xi}" data-s="${si}"><input type="number" inputmode="numeric" value="${s.r}" data-f="r" data-x="${xi}" data-s="${si}"><button class="ck" data-act="wDone" data-x="${xi}" data-s="${si}">✓</button></div>`).join('')}
    <div class="row" style="margin-top:4px"><button class="btn sm" data-act="wAddSet" data-x="${xi}">+ Set</button><button class="btn sm" data-act="wRmSet" data-x="${xi}">− Set</button></div></div>`;
  });
  h += `<button class="btn block" style="margin-bottom:12px" data-act="wAddEx">+ Hareket ekle</button>`;
  h += `<div class="exc"><div class="nm" style="margin-bottom:8px">🏃 Kardiyo</div>${(a.cardio || []).map((c, ci) => `<div class="row" style="margin-bottom:6px"><div style="flex:2"><b class="small">${esc(exById(c.exId).name)}</b><div class="tiny muted">≈ ${fmt(exById(c.exId).met * (+S.profile.weight || 75) * (+c.min || 0) / 60)} kcal</div></div><input type="number" value="${c.min}" data-f="cmin" data-c="${ci}" style="max-width:80px;text-align:center"><span class="small muted" style="flex:none">dk</span><button class="iconbtn" data-act="wRmCardio" data-c="${ci}">✕</button></div>`).join('')}
  <button class="btn sm" data-act="wAddCardio">+ Kardiyo ekle</button></div>`;
  h += `<button class="btn pri block" data-act="finishW">🏁 Antrenmanı bitir</button><button class="btn ghost block danger" style="margin-top:8px;border:0" data-act="cancelW">Antrenmanı iptal et</button>`;
  const scroll = $('#sheet').classList.contains('hidden') ? 0 : $('#sheetBody').scrollTop;
  openSheet(h, true); $('#sheetBody').scrollTop = scroll; drawRest();
}
function drawRest() { const b = $('#restBox'); if (!b) return; if (!UI.rest || UI.rest < Date.now()) { b.innerHTML = ''; return; } b.innerHTML = `<div class="rest" data-act="skipRest"><span>⏱ Dinlenme</span><span id="restT">${clockStr(UI.rest - Date.now()).slice(3)}</span><span class="small">atla ›</span></div>`; }
function finishSheet() {
  const a = S.active, filled = wSets(a), mins = Math.max(1, Math.round((Date.now() - a.start) / 60000));
  if (!filled && !(a.cardio || []).length) return toast('Önce en az bir set veya kardiyo gir');
  openSheet2(`<h3>Antrenmanı bitir</h3><label>Süre (dakika)</label><input id="fd" type="number" value="${mins}"><label>Not (isteğe bağlı)</label><input id="fn" placeholder="Nasıl geçti?"><button class="btn pri block" style="margin-top:14px" data-act="saveW">Kaydet</button>`);
}
function saveWorkout() {
  const a = S.active;
  const w = { id: a.id, date: a.date, start: a.start, templateId: a.templateId, name: a.name, duration: +$('#fd').value || 1, note: $('#fn').value,
    exercises: a.exercises.map(x => ({ exId: x.exId, sets: x.sets.filter(s => +s.r > 0).map(s => ({ w: +s.w || 0, r: +s.r })) })).filter(x => x.sets.length),
    cardio: (a.cardio || []).filter(c => +c.min > 0).map(c => ({ exId: c.exId, min: +c.min })) };
  const prs = w.exercises.map(x => { const prev = exHistory(x.exId); const pb = prev.length ? Math.max(...prev.map(p => p.e1rm)) : 0; const cur = Math.max(...x.sets.map(s => e1rm(s.w, s.r))); return prev.length && cur > pb ? { exId: x.exId, cur, pb } : null; }).filter(Boolean);
  S.workouts.push(w); S.active = null; UI.rest = null; save(); closeSheet2(); closeSheet(); render(); workoutSummary(w, prs);
}
function workoutSummary(w, prs) {
  const prevSame = sortedW().filter(x => x.id !== w.id && (w.templateId ? x.templateId === w.templateId : x.name === w.name) && x.date <= w.date).slice(-1)[0];
  let h = `<h2>🎉 Antrenman tamamlandı</h2><div class="small muted" style="margin-bottom:12px">${esc(w.name)} · ${prettyDate(w.date)}</div>
  <div class="grid4" style="margin-bottom:12px"><div class="stat"><div class="v">${fmt(wVol(w) / 1000, 1)}t</div><div class="l">Hacim ${prevSame ? deltaHtml(wVol(w), wVol(prevSame)) : ''}</div></div><div class="stat"><div class="v">${wSets(w)}</div><div class="l">Set</div></div><div class="stat"><div class="v">${w.duration}</div><div class="l">Dakika</div></div><div class="stat"><div class="v">${fmt(wKcal(w))}</div><div class="l">kcal</div></div></div>`;
  prs.forEach(p => h += `<div class="pr">🏆 <b>Yeni rekor!</b> ${esc(exById(p.exId).name)}: tahmini 1RM ${fmt(p.cur, 1)} kg (önceki ${fmt(p.pb, 1)})</div>`);
  w.exercises.forEach(x => {
    const hist = exHistory(x.exId).slice(-8); const labels = hist.map(z => { const d = parseKey(z.date); return `${d.getDate()}/${d.getMonth() + 1}`; });
    const prev = hist.length > 1 ? hist[hist.length - 2] : null, cur = hist[hist.length - 1];
    h += `<div class="card tight"><div class="row between"><b>${esc(exById(x.exId).name)}</b><span class="small">${prev ? deltaHtml(cur.vol, prev.vol) : '<span class="badge g">ilk kayıt</span>'}</span></div><div class="small muted" style="margin:4px 0">${setsStr(x.sets)}</div>${hist.length > 1 ? barChart(hist.map(z => z.vol), labels, { h: 110, color: (v, i) => i === hist.length - 1 ? 'var(--lime)' : '#3a4250', fmtv: v => fmt(v / 1000, 1) + 'k' }) : ''}</div>`;
  });
  if (w.cardio.length) h += `<div class="card tight"><b>🏃 Kardiyo</b>${w.cardio.map(c => `<div class="small">${esc(exById(c.exId).name)} · ${c.min} dk · ≈${fmt(exById(c.exId).met * (+S.profile.weight || 75) * c.min / 60)} kcal</div>`).join('')}</div>`;
  h += `<button class="btn pri block" data-act="closeSheet">Tamam</button>`;
  openSheet(h);
}
function wDetail(id) {
  const w = S.workouts.find(x => x.id === id); if (!w) return;
  openSheet(`<h3>${esc(w.name)}</h3><div class="small muted" style="margin-bottom:10px">${prettyDate(w.date)} · ${w.duration} dk · ${fmt(wVol(w))} kg hacim · ${fmt(wKcal(w))} kcal${w.note ? ' · ' + esc(w.note) : ''}</div>
  ${w.exercises.map(x => `<div class="item"><div class="grow"><div class="name">${esc(exById(x.exId).name)}</div><div class="small muted">${setsStr(x.sets)}</div></div><div class="k">${fmt(exVol(x))}</div></div>`).join('')}
  ${(w.cardio || []).map(c => `<div class="item"><div class="grow"><div class="name">🏃 ${esc(exById(c.exId).name)}</div></div><div class="k">${c.min} dk</div></div>`).join('')}
  <div class="grid2" style="margin-top:12px"><button class="btn" data-act="summaryOf" data-id="${w.id}">📊 Grafikler</button><button class="btn danger" data-act="delW" data-id="${w.id}">Sil</button></div>`);
}

/* ---------- PROFİL / RAPORLAR ---------- */
function periodRange(mode, off = 0) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  if (mode === 'week') { const a = addDays(weekStart(now), off * 7); return { a, b: addDays(a, 7), label: `${a.getDate()}/${a.getMonth() + 1}` }; }
  const a = new Date(now.getFullYear(), now.getMonth() + off, 1); return { a, b: new Date(a.getFullYear(), a.getMonth() + 1, 1), label: MN[a.getMonth()].slice(0, 3) };
}
function prevSamePoint(mode) { const c = periodRange(mode, 0), p = periodRange(mode, -1); const t = new Date(); t.setHours(0, 0, 0, 0); const el = Math.round((t - c.a) / 864e5) + 1; return { ...p, b: addDays(p.a, Math.min(el, Math.round((p.b - p.a) / 864e5))) }; }
function periodStats(r) {
  const A = dkey(r.a), B = dkey(r.b), ws = S.workouts.filter(w => w.date >= A && w.date < B);
  const days = Object.keys(S.foods).filter(k => k >= A && k < B && S.foods[k].length), tots = days.map(dayTotals);
  const fd = fastByDay(), fasts = Object.entries(fd).filter(([k, v]) => k >= A && k < B && v.hours != null && !v.ongoing).map(([, v]) => v.hours);
  return { n: ws.length, vol: ws.reduce((x, w) => x + wVol(w), 0), sets: ws.reduce((x, w) => x + wSets(w), 0), burn: ws.reduce((x, w) => x + wKcal(w), 0), mins: ws.reduce((x, w) => x + (+w.duration || 0), 0),
    foodDays: days.length, kcal: tots.length ? tots.reduce((x, t) => x + t.kcal, 0) / tots.length : null, prot: tots.length ? tots.reduce((x, t) => x + t.p, 0) / tots.length : null,
    fastAvg: fasts.length ? fasts.reduce((x, y) => x + y, 0) / fasts.length : null, fastHit: fasts.filter(h => h >= fastGoalH() - .25).length, fastN: fasts.length };
}
function volumeWarnings() {
  const out = [];
  const m = UI.report, p1 = periodStats(periodRange(m, -1)), p2 = periodStats(periodRange(m, -2)), unit = m === 'week' ? 'hafta' : 'ay';
  if (p2.vol && p1.vol < p2.vol * .9) out.push(`Geçen ${unit} toplam antrenman hacmin bir önceki ${unit}a göre <b>%${fmt((1 - p1.vol / p2.vol) * 100)}</b> düştü (${fmt(p2.vol)} → ${fmt(p1.vol)} kg).`);
  if (p2.n && p1.n < p2.n) out.push(`Geçen ${unit} ${p1.n} antrenman yaptın, önceki ${unit} ${p2.n}. Devamlılık düşmüş.`);
  const ids = [...new Set(S.workouts.flatMap(w => w.exercises.map(x => x.exId)))];
  ids.forEach(id => {
    const h = exHistory(id); if (h.length < 3) return; const last = h[h.length - 1], prev = h.slice(-4, -1);
    const avgV = prev.reduce((a, x) => a + x.vol, 0) / prev.length, bestE = Math.max(...prev.map(x => x.e1rm));
    if (last.vol < avgV * .9) out.push(`<b>${esc(exById(id).name)}</b>: son seans hacmi önceki ${prev.length} seans ortalamasından %${fmt((1 - last.vol / avgV) * 100)} düşük.`);
    else if (last.e1rm < bestE * .93) out.push(`<b>${esc(exById(id).name)}</b>: güç (tahmini 1RM) son seanslara göre %${fmt((1 - last.e1rm / bestE) * 100)} düşük.`);
  });
  return out;
}
function renderProfile() {
  const p = S.profile, T = targets(), m = UI.report, unit = m === 'week' ? 'Hafta' : 'Ay';
  let h = `<div class="card"><div class="row" style="gap:14px"><div class="avatar">${esc((p.name || 'G')[0].toUpperCase())}</div><div style="flex:1"><h2 style="margin:0">${esc(p.name || 'Sporcu')}</h2><div class="small muted">${p.age} yaş · ${p.height} cm · ${p.weight} kg · ${{ cut: 'Yağ yakımı', maintain: 'Koruma', bulk: 'Kas kazanımı' }[p.goal]}</div></div><button class="btn sm" data-act="editProfile" style="flex:none">Düzenle</button></div>
  <div class="grid4" style="margin-top:14px"><div class="stat"><div class="v">${fmt(T.kcal)}</div><div class="l">Hedef kcal</div></div><div class="stat"><div class="v">${T.protein}g</div><div class="l">Protein</div></div><div class="stat"><div class="v">${T.carbs}g</div><div class="l">Karb</div></div><div class="stat"><div class="v">${T.fat}g</div><div class="l">Yağ</div></div></div>
  <div class="tiny muted" style="margin-top:8px">BMR ${fmt(T.bmr)} · Günlük harcama (TDEE) ${fmt(T.tdee)} kcal</div></div>`;

  h += `<div class="seg"><button class="${m === 'week' ? 'on' : ''}" data-act="report" data-v="week">Haftalık rapor</button><button class="${m === 'month' ? 'on' : ''}" data-act="report" data-v="month">Aylık rapor</button></div>`;
  const cur = periodStats(periodRange(m, 0)), prev = periodStats(prevSamePoint(m));
  const N = m === 'week' ? 8 : 6, hist = Array.from({ length: N }, (_, i) => { const r = periodRange(m, i - N + 1); return { r, s: periodStats(r) }; });

  h += weightCard();
  const warns = volumeWarnings();
  h += `<div class="card"><h3>⚠️ Antrenman hacmi kontrolü</h3>${warns.length ? warns.map(w => `<div class="warn">${w}</div>`).join('') : `<div class="okbox">✅ Hacim düşüşü yok. İlerleme yolunda!</div>`}</div>`;

  h += `<div class="card"><div class="card-h"><h3>🏋️ Antrenman</h3><span class="small muted">Bu ${unit.toLowerCase()} · geçen ${unit.toLowerCase()}nın aynı dönemine göre</span></div>
  <div class="grid4"><div class="stat"><div class="v">${cur.n}</div><div class="l">Seans ${deltaHtml(cur.n, prev.n)}</div></div><div class="stat"><div class="v">${fmt(cur.vol / 1000, 1)}t</div><div class="l">Hacim ${deltaHtml(cur.vol, prev.vol)}</div></div><div class="stat"><div class="v">${cur.sets}</div><div class="l">Set</div></div><div class="stat"><div class="v">${fmt(cur.burn)}</div><div class="l">kcal yakım</div></div></div>
  <div class="small muted" style="margin:14px 0 4px">${unit}lık toplam hacim (ton)</div>${barChart(hist.map(x => Math.round(x.s.vol / 100) / 10), hist.map(x => x.r.label), { color: (v, i) => i === N - 1 ? 'var(--lime)' : i > 0 && v < hist[i - 1].s.vol / 1000 * .9 ? 'var(--red)' : '#55606f', fmtv: v => fmt(v, 1) })}
  <div class="small muted" style="margin:10px 0 4px">${unit}lık yakılan kalori (antrenman + kardiyo)</div>${barChart(hist.map(x => x.s.burn), hist.map(x => x.r.label), { color: 'var(--orange)', h: 120 })}</div>`;

  const nd = m === 'week' ? 7 : 30, days = Array.from({ length: nd }, (_, i) => dkey(addDays(new Date(), i - nd + 1)));
  { const ld = days.filter(k => (S.foods[k] || []).length), tt = ld.map(dayTotals); cur.foodDays = ld.length; cur.kcal = tt.length ? tt.reduce((a, t) => a + t.kcal, 0) / tt.length : null; cur.prot = tt.length ? tt.reduce((a, t) => a + t.p, 0) / tt.length : null; }
  h += `<div class="card"><div class="card-h"><h3>🥗 Beslenme</h3><span class="small muted">son ${nd} gün</span></div>
  <div class="grid3"><div class="stat"><div class="v">${cur.kcal != null ? fmt(cur.kcal) : '—'}</div><div class="l">Ort. kcal/gün</div></div><div class="stat"><div class="v">${cur.prot != null ? fmt(cur.prot) + 'g' : '—'}</div><div class="l">Ort. protein</div></div><div class="stat"><div class="v">${cur.foodDays}</div><div class="l">Kayıtlı gün</div></div></div>
  <div style="margin-top:12px">${barChart(days.map(k => Math.round(dayTotals(k).kcal)), days.map((k, i) => nd === 7 ? DN[wdx(parseKey(k))] : (i % 5 === 0 ? parseKey(k).getDate() : '')), { target: T.kcal, values: nd === 7, color: v => v > T.kcal * 1.1 ? 'var(--red)' : v < T.kcal * .8 ? 'var(--blue)' : 'var(--green)', h: 140 })}</div></div>`;

  const fd = fastByDay();
  { const fs = days.map(k => fd[k]).filter(x => x && x.hours != null && !x.ongoing).map(x => x.hours); cur.fastN = fs.length; cur.fastHit = fs.filter(x => x >= fastGoalH() - .25).length; cur.fastAvg = fs.length ? fs.reduce((a, b) => a + b, 0) / fs.length : null; }
  h += `<div class="card"><div class="card-h"><h3>⏳ Aralıklı oruç</h3><span class="small muted">son ${nd} gün</span></div>
  <div class="grid3"><div class="stat"><div class="v">${cur.fastAvg != null ? fmt(cur.fastAvg, 1) + 's' : '—'}</div><div class="l">Ortalama</div></div><div class="stat"><div class="v">${cur.fastHit}/${cur.fastN}</div><div class="l">Hedefe ulaşan</div></div><div class="stat"><div class="v">${fmt(fastGoalH(), 1)}s</div><div class="l">Hedef</div></div></div>
  <div style="margin-top:12px">${barChart(days.map(k => fd[k]?.hours != null && !fd[k].ongoing ? Math.round(fd[k].hours * 10) / 10 : 0), days.map((k, i) => nd === 7 ? DN[wdx(parseKey(k))] : (i % 5 === 0 ? parseKey(k).getDate() : '')), { target: fastGoalH(), values: nd === 7, fmtv: v => fmt(v, 0) + 'H', color: v => v >= fastGoalH() - .25 ? 'var(--orange)' : '#7a4a2a', h: 140 })}</div></div>`;

  h += `<div class="card"><h3>⚙️ Ayarlar ve veri</h3>
  <div class="item tap" data-act="aiSettings"><div class="grow"><div class="name">✨ AI fotoğraf analizi</div><div class="small muted">${aiKey() ? (p.aiProvider === 'claude' ? 'Claude · ' + esc(p.aiModel) : 'Gemini (ücretsiz) · ' + (p.geminiModel === 'auto' ? 'otomatik model' : esc(p.geminiModel))) : 'API anahtarı girilmedi'}</div></div><span>›</span></div>
  <div class="item tap" data-act="askNotify"><div class="grow"><div class="name">🔔 Bildirimler</div><div class="small muted">${S.fasting.notify && 'Notification' in window && Notification.permission === 'granted' ? 'Açık' : 'Kapalı'}</div></div><span>›</span></div>
  <div class="item tap" data-act="seedDemo"><div class="grow"><div class="name">🧪 Demo veri yükle</div><div class="small muted">Test için son 6 haftalık örnek kayıt ekler</div></div><span>›</span></div>
  <div class="item tap" data-act="exportData"><div class="grow"><div class="name">⬇️ Verileri dışa aktar</div><div class="small muted">JSON yedeği indir</div></div><span>›</span></div>
  <div class="item tap" data-act="importData"><div class="grow"><div class="name">⬆️ Yedekten yükle</div></div><span>›</span></div>
  <div class="item tap" data-act="resetData"><div class="grow"><div class="name" style="color:var(--red)">🗑️ Tüm verileri sil</div></div><span>›</span></div>
  <div class="tiny muted" style="margin-top:8px">Veriler şimdilik sadece bu cihazın tarayıcısında saklanıyor. ${APP_V}</div></div>`;
  return h;
}
function editProfile() {
  const p = S.profile;
  openSheet(`<h3>Profil</h3><label>Ad</label><input id="p_name" value="${esc(p.name)}">
  <div class="grid3"><div><label>Cinsiyet</label><select id="p_sex"><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Erkek</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Kadın</option></select></div><div><label>Yaş</label><input id="p_age" type="number" value="${p.age}"></div><div><label>Boy (cm)</label><input id="p_height" type="number" value="${p.height}"></div></div>
  <div class="grid2"><div><label>Kilo (kg)</label><input id="p_weight" type="number" step="0.1" value="${p.weight}"></div><div><label>Hedef</label><select id="p_goal">${[['cut', 'Yağ yakımı (−450)'], ['maintain', 'Koruma'], ['bulk', 'Kas kazanımı (+300)']].map(([v, n]) => `<option value="${v}" ${p.goal === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
  <label>Aktivite seviyesi</label><select id="p_activity">${[[1.2, 'Hareketsiz'], [1.375, 'Az aktif (1–3 gün spor)'], [1.55, 'Orta (3–5 gün)'], [1.725, 'Çok aktif (6–7 gün)'], [1.9, 'Çok yoğun']].map(([v, n]) => `<option value="${v}" ${+p.activity === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
  <div class="grid2"><div><label>Protein (g/kg)</label><input id="p_proteinPerKg" type="number" step="0.1" value="${p.proteinPerKg}"></div><div><label>Kalori hedefi (boş = otomatik)</label><input id="p_kcalTarget" type="number" value="${p.kcalTarget}"></div></div>
  <button class="btn pri block" style="margin-top:14px" data-act="saveProfile">Kaydet</button>`);
}
function aiSettings() {
  const p = S.profile, g = p.aiProvider !== 'claude';
  openSheet(`<h3>✨ AI fotoğraf analizi</h3>
  <div class="seg"><button class="${g ? 'on' : ''}" data-act="aiProv" data-v="gemini">Google Gemini · ücretsiz</button><button class="${!g ? 'on' : ''}" data-act="aiProv" data-v="claude">Claude · ücretli</button></div>
  ${g ? `<p class="small muted">Ücretsiz anahtar almak için: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:var(--lime)">aistudio.google.com/apikey</a> → Google hesabınla gir → "Create API key". Kart bilgisi istemez. Ücretsiz katmanda günlük istek sınırı var ve gönderilen fotoğraflar Google tarafından modellerini geliştirmek için kullanılabilir.</p>
  <label>Gemini API anahtarı</label><input id="gk" value="${esc(p.geminiKey)}" placeholder="AIza..." autocomplete="off">
  <label>Model</label><div class="row"><select id="gm">${['auto', ...(UI.gmodels || []), ...(p.geminiModel !== 'auto' && !(UI.gmodels || []).includes(p.geminiModel) ? [p.geminiModel] : [])].map(m => `<option value="${esc(m)}" ${p.geminiModel === m ? 'selected' : ''}>${m === 'auto' ? 'Otomatik (önerilen)' : esc(m)}</option>`).join('')}</select><button class="btn sm" style="flex:none" data-act="gList">Modelleri yükle</button></div>
  <div class="tiny muted" style="margin-top:4px" id="gmi">Otomatik: günlük hakkı en yüksek Flash-Lite modelini kullanır; o çalışmazsa bir model daha dener (fotoğraf başına en fazla 2 istek).${UI.gUsed ? ' Son kullanılan: ' + esc(UI.gUsed) : ''}</div>`
  : `<p class="small muted">Anthropic hesabında kredi gerektirir: console.anthropic.com → API Keys.</p>
  <label>Anthropic API anahtarı</label><input id="ak" value="${esc(p.apiKey)}" placeholder="sk-ant-..." autocomplete="off">
  <label>Model</label><select id="am">${[['claude-sonnet-5-5', 'Claude Sonnet 5.5'], ['claude-haiku-5-5', 'Claude Haiku 5.5 (daha ucuz)'], ['claude-opus-5-5', 'Claude Opus 5.5']].map(([v, n]) => `<option value="${v}" ${p.aiModel === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`}
  <p class="tiny muted">Anahtar yalnızca bu tarayıcıda saklanır; istekler doğrudan Google'a ya da Anthropic'e gider.</p>
  <button class="btn pri block" style="margin-top:8px" data-act="saveKey">${UI.afterKey ? 'Kaydet ve fotoğrafa geç' : 'Kaydet'}</button>`);
}
function readAiForm() { if ($('#gk')) { S.profile.geminiKey = $('#gk').value.trim(); S.profile.geminiModel = $('#gm').value || 'auto'; } if ($('#ak')) { S.profile.apiKey = $('#ak').value.trim(); S.profile.aiModel = $('#am').value; } }

/* ---------- barkod ---------- */
async function barcodeSheet() {
  openSheet(`<h3>▥ Barkod okut</h3><div style="position:relative;border-radius:14px;overflow:hidden;background:#000;aspect-ratio:4/3"><video id="bv" playsinline muted style="width:100%;height:100%;object-fit:cover"></video><div style="position:absolute;left:12%;right:12%;top:42%;height:16%;border:2px solid var(--lime);border-radius:10px"></div></div>
  <div class="small muted" id="bst" style="margin:8px 0">Kamera açılıyor…</div>
  <label>Ya da barkod numarasını yaz</label><div class="row"><input id="bc" inputmode="numeric" placeholder="8690000000000"><button class="btn pri" style="flex:none" data-act="barcodeGo">Bul</button></div>`);
  const st = m => { const e = $('#bst'); if (e) e.textContent = m; };
  try {
    const v = $('#bv');
    if ('BarcodeDetector' in window) {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      UI.bstream = stream; if (!$('#bv')) return stopBarcode(); v.srcObject = stream; await v.play(); st('Barkodu çerçeveye hizala');
      const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
      const loop = async () => { if (!UI.bstream || !$('#bv')) return; try { const r = await det.detect(v); if (r.length) return barcodeFound(r[0].rawValue); } catch (e) { } setTimeout(loop, 250); }; loop();
    } else {
      st('Barkod okuyucu yükleniyor…');
      if (!window.ZXing) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      if (!$('#bv')) return;
      const reader = new ZXing.BrowserMultiFormatReader(); UI.zx = reader;
      await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, v, r => r && barcodeFound(r.getText()));
      st('Barkodu çerçeveye hizala');
    }
  } catch (e) { st('Kamera açılamadı. Barkod numarasını elle yazabilirsin.'); }
}
function stopBarcode() { try { UI.zx?.reset(); } catch (e) { } UI.zx = null; UI.bstream?.getTracks().forEach(t => t.stop()); UI.bstream = null; }
async function barcodeFound(code) {
  if (UI.bbusy) return; UI.bbusy = true; stopBarcode(); navigator.vibrate?.(80);
  const st = $('#bst'); if (st) st.textContent = `Barkod: ${code} — ürün aranıyor…`;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_tr,brands,nutriments,serving_quantity`);
    const j = await r.json(); const p = j.product, nm = p?.nutriments;
    if (!p || !nm || nm['energy-kcal_100g'] == null) { if ($('#bst')) $('#bst').innerHTML = `Ürün bulunamadı (${esc(code)}). <b>Manuel</b> ekleyebilirsin.`; return; }
    portionSheet({ name: (p.product_name_tr || p.product_name || 'Ürün') + (p.brands ? ` (${p.brands.split(',')[0]})` : ''), portion: +p.serving_quantity || 100,
      per: { kcal: +nm['energy-kcal_100g'] || 0, p: +nm.proteins_100g || 0, c: +nm.carbohydrates_100g || 0, f: +nm.fat_100g || 0, fib: +nm.fiber_100g || 0, sug: +nm.sugars_100g || 0, na: (+nm.sodium_100g || 0) * 1000 } });
  } catch (e) { if ($('#bst')) $('#bst').textContent = 'Bağlantı hatası, tekrar dene.'; }
  finally { UI.bbusy = false; }
}

/* ---------- kilo ---------- */
const weightList = () => Object.entries(S.weights).sort((a, b) => a[0].localeCompare(b[0]));
function weightCard() {
  const L = weightList(), last = L[L.length - 1], first = L[0], wk = L.filter(([k]) => k >= dkey(addDays(new Date(), -7)));
  let h = `<div class="card"><div class="card-h"><h3>⚖️ Kilo takibi</h3><button class="btn sm pri" data-act="weightAdd">+ Kilo gir</button></div>`;
  if (!L.length) return h + `<div class="small muted">Henüz kilo kaydı yok. Haftada birkaç kez, sabah aç karnına tartılman en doğru sonucu verir.</div></div>`;
  const diff = last[1] - first[1], wdiff = wk.length > 1 ? wk[wk.length - 1][1] - wk[0][1] : null;
  h += `<div class="grid3"><div class="stat"><div class="v">${fmt(last[1], 1)}</div><div class="l">Güncel (kg)</div></div><div class="stat"><div class="v" style="color:${diff <= 0 ? 'var(--green)' : 'var(--orange)'}">${diff > 0 ? '+' : ''}${fmt(diff, 1)}</div><div class="l">Toplam değişim</div></div><div class="stat"><div class="v">${wdiff == null ? '—' : (wdiff > 0 ? '+' : '') + fmt(wdiff, 1)}</div><div class="l">Son 7 gün</div></div></div>`;
  const R = L.slice(-30);
  if (R.length > 1) h += `<div style="margin-top:12px">${lineChart([{ name: 'Kilo', color: 'var(--lime)', values: R.map(x => x[1]) }], R.map(([k]) => { const d = parseKey(k); return `${d.getDate()}/${d.getMonth() + 1}`; }))}</div>`;
  h += `<div class="tiny muted" style="margin-top:6px">Son girilen kilo profilindeki kiloyu ve kalori hedefini otomatik günceller.</div>`;
  return h + `<div style="margin-top:8px">${L.slice(-5).reverse().map(([k, v]) => `<div class="item"><div class="grow">${prettyDate(k)}</div><div class="k">${fmt(v, 1)} kg</div><button class="iconbtn" data-act="weightDel" data-k="${k}">✕</button></div>`).join('')}</div></div>`;
}

/* ---------- demo veri ---------- */
function seedDemo() {
  if (!seedDemo.ok) return ask('Son 6 haftalık örnek veri eklensin mi? Mevcut kayıtların korunur.', () => { seedDemo.ok = true; seedDemo(); seedDemo.ok = false; }, 'Ekle');
  if (!S.templates.length) S.templates = defaultTemplates();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const F = n => FOODS.find(r => r[0] === n);
  const menus = [
    [[12, 10, 'Yumurta (haşlanmış)', 100], [12, 10, 'Beyaz peynir', 40], [12, 10, 'Tam buğday ekmeği', 60], [12, 10, 'Domates', 100], [15, 30, 'Süzme yoğurt', 200], [15, 30, 'Muz', 120], [17, 40, 'Tavuk göğsü (ızgara)', 200], [17, 40, 'Bulgur pilavı', 180], [17, 40, 'Çoban salata', 150]],
    [[12, 30, 'Menemen', 250], [12, 30, 'Beyaz ekmek', 50], [15, 0, 'Whey protein tozu', 30], [15, 0, 'Süt (tam yağlı)', 250], [17, 50, 'Izgara köfte', 180], [17, 50, 'Pilav (pirinç, tereyağlı)', 150], [17, 50, 'Ayran', 250]],
    [[12, 5, 'Yulaf ezmesi', 70], [12, 5, 'Süt (tam yağlı)', 200], [12, 5, 'Muz', 120], [14, 30, 'Ton balığı (konserve)', 120], [14, 30, 'Mevsim salata', 200], [17, 30, 'Somon', 180], [17, 30, 'Patates (haşlanmış)', 200], [17, 30, 'Brokoli', 150]],
  ];
  for (let d = 42; d >= 1; d--) {
    const day = addDays(today, -d), k = dkey(day), wd = wdx(day);
    const at = (h, m) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime();
    if (Math.random() > .08) {
      const menu = menus[d % 3]; S.foods[k] = S.foods[k] || [];
      menu.forEach(([h, m, n, g]) => { const r = F(n); if (r) S.foods[k].push({ id: uid(), name: n, per: perFromRow(r), grams: Math.round(g * 1.45 * (.85 + Math.random() * .3)), ts: at(h, m), meal: guessMeal(h) }); });
      if (d % 5 === 0) { const r = F('Ceviz'); S.foods[k].push({ id: uid(), name: 'Ceviz', per: perFromRow(r), grams: 30, ts: at(20, 40), meal: 'ara' }); }
    }
    if (d % 3 === 0) S.weights[k] = Math.round((84 - (42 - d) * 0.07 + (Math.random() - .5) * .6) * 10) / 10;
    S.water[k] = 250 * (6 + Math.floor(Math.random() * 6));
    const tpl = S.templates.find(t => t.days.includes(wd));
    if (tpl && Math.random() > .12) {
      const week = Math.floor((42 - d) / 7), dip = week === 4;
      S.workouts.push({ id: uid(), date: k, start: at(19, 0), templateId: tpl.id, name: tpl.name, duration: 55 + Math.round(Math.random() * 20), note: '',
        exercises: tpl.exercises.map(x => ({ exId: x.exId, sets: Array.from({ length: x.sets }, (_, i) => { const base = x.targetWeights?.[i] ?? x.targetWeights?.[0] ?? 20; const w = base ? Math.round((base * .9 + 2.5 * week) / 2.5) * 2.5 : 0; return { w: dip ? Math.round(w * .9 / 2.5) * 2.5 : w, r: Math.max(1, x.reps - (dip ? 2 : 0) - (i === x.sets - 1 && Math.random() > .5 ? 1 : 0)) }; }) })),
        cardio: Math.random() > .5 ? [{ exId: ['treadmill', 'inclinewalk', 'bike'][d % 3], min: 15 + (d % 3) * 5 }] : [] });
    }
  }
  const lw = weightList().slice(-1)[0]; if (lw) S.profile.weight = lw[1];
  save(); render(); toast('Demo veriler eklendi ✓');
}

/* ================= OLAYLAR ================= */
const A = {
  tab: el => { UI.tab = el.dataset.tab; render(); scrollTo(0, 0); },
  closeSheet: () => { stopBarcode(); UI.afterKey = false; closeSheet(); render(); }, closeSheet2,
  dayShift: el => { UI.date = dkey(addDays(parseKey(UI.date), +el.dataset.d)); const d = parseKey(UI.date); UI.calMonth = dkey(new Date(d.getFullYear(), d.getMonth(), 1)); render(); },
  pickDay: el => { UI.date = el.dataset.k; render(); scrollTo({ top: 0, behavior: 'smooth' }); },
  calNav: el => { UI.calMonth = shiftMonth(UI.calMonth, +el.dataset.d); render(); },
  fastCalNav: el => { UI.fastMonth = shiftMonth(UI.fastMonth, +el.dataset.d); render(); },
  addFood: openAddFood, offSearch, manualFood, saveManual, savePortion, photoFood, addAi,
  pickFood: el => {
    const src = el.dataset.src; let item;
    if (src === 'local') { const r = FOODS[+el.dataset.i]; item = { name: r[0], per: perFromRow(r), portion: r[8] }; }
    else if (src === 'off') item = UI.offResults[+el.dataset.i];
    else { const name = el.dataset.name; for (const k in S.foods) { const e = S.foods[k].find(x => x.name === name); if (e) { item = { name, per: e.per, portion: e.grams }; break; } } }
    if (item) portionSheet(item);
  },
  setG: el => { $('#pg').value = el.dataset.g; $('#pg').oninput(); },
  editFood: el => { for (const k in S.foods) { const e = S.foods[k].find(x => x.id === el.dataset.id); if (e) return portionSheet({ name: e.name, per: e.per, portion: e.grams, ai: e.ai }, e); } },
  delFood: el => { removeFood(el.dataset.id); save(); closeSheet(); render(); toast('Silindi'); },
  pickPhoto: () => $('#pf').click(),
  saveKey: () => { readAiForm(); save(); toast('Kaydedildi'); const go = UI.afterKey && aiKey(); UI.afterKey = false; if (go) photoFood(); else { closeSheet(); render(); } },
  aiRetry: () => UI.lastPhoto && handlePhoto(UI.lastPhoto),
  aiCancel: () => { UI.aiAbort?.abort('user'); },
  gList: async () => { readAiForm(); save(); if (!S.profile.geminiKey) return toast('Önce anahtarı gir'); $('#gmi').textContent = 'Modeller yükleniyor…'; try { const l = await geminiModels(true); aiSettings(); toast(l.length ? `${l.length} model bulundu` : 'Uygun model bulunamadı'); } catch (e) { $('#gmi').textContent = e.message; } },
  aiProv: el => { readAiForm(); S.profile.aiProvider = el.dataset.v; save(); aiSettings(); },
  barcode: barcodeSheet, barcodeGo: () => { const c = $('#bc').value.replace(/\D/g, ''); if (c.length < 6) return toast('Geçerli barkod gir'); barcodeFound(c); },
  water: el => { const k = UI.date; S.water[k] = Math.max(0, (S.water[k] || 0) + +el.dataset.d); save(); render(); },
  waterSet: el => { const k = UI.date, n = +el.dataset.n; S.water[k] = (S.water[k] || 0) === n * 250 ? (n - 1) * 250 : n * 250; save(); render(); },
  weightAdd: () => openSheet(`<h3>⚖️ Kilo gir</h3><div class="grid2"><div><label>Tarih</label><input id="wd" type="date" value="${dkey()}"></div><div><label>Kilo (kg)</label><input id="wv" type="number" step="0.1" inputmode="decimal" value="${weightList().slice(-1)[0]?.[1] ?? S.profile.weight}"></div></div><button class="btn pri block" style="margin-top:14px" data-act="weightSave">Kaydet</button>`),
  weightSave: () => { const v = +$('#wv').value, k = $('#wd').value; if (!v || !k) return toast('Kilo gir'); S.weights[k] = v; S.profile.weight = weightList().slice(-1)[0][1]; save(); closeSheet(); render(); toast('Kilo kaydedildi'); },
  weightDel: el => { delete S.weights[el.dataset.k]; const l = weightList().slice(-1)[0]; if (l) S.profile.weight = l[1]; save(); render(); },
  // oruç
  mealAdd: () => { UI.tab = 'food'; UI.date = dkey(); render(); openAddFood(); },
  mealPhoto: () => { UI.tab = 'food'; UI.date = dkey(); render(); photoFood(); },
  mealOpen: el => { UI.tab = 'food'; UI.date = el.dataset.k; render(); scrollTo(0, 0); },
  delEat: el => { S.eats = S.eats.filter(t => t !== +el.dataset.t); save(); closeSheet(); render(); },
  fastDay: el => fastDaySheet(el.dataset.k),
  fastSettings, fastPreset: el => { $('#fs').value = el.dataset.a; $('#fe').value = el.dataset.b; },
  addMt: () => { $('#mts').insertAdjacentHTML('beforeend', `<div class="row" style="margin-bottom:6px"><input type="time" class="mt" value="13:00"><button class="iconbtn" data-act="rmMt">✕</button></div>`); },
  rmMt: el => el.parentElement.remove(),
  saveFast: () => { S.fasting.start = $('#fs').value || '12:00'; S.fasting.end = $('#fe').value || '18:00'; S.fasting.mealTimes = $$('.mt').map(i => i.value).filter(Boolean).sort(); save(); closeSheet(); render(); toast('Program güncellendi'); },
  askNotify: async () => {
    if (!('Notification' in window)) return toast('Bu tarayıcı bildirim desteklemiyor');
    const p = await Notification.requestPermission(); S.fasting.notify = p === 'granted'; save(); render();
    toast(p === 'granted' ? 'Bildirimler açıldı 🔔' : 'Bildirim izni verilmedi'); if (p === 'granted') notify('fitgoko', 'Hatırlatıcılar aktif!');
  },
  // antrenman
  gymView: el => { UI.gymView = el.dataset.v; render(); },
  weekNav: el => { UI.weekOff += +el.dataset.d; render(); },
  weekDay: el => { const k = el.dataset.k, ws = S.workouts.filter(w => w.date === k); if (ws.length) wDetail(ws[0].id); else if (k === dkey()) { const t = S.templates.find(t => t.days.includes(wdx(new Date()))); if (t) startWorkout(t.id); } else toast(k < dkey() ? 'Bu gün antrenman kaydı yok' : 'Planlanan gün'); },
  startW: el => startWorkout(el.dataset.id), startCardio: () => startWorkout('', true), openWorkout,
  wDone: el => { const s = S.active.exercises[+el.dataset.x].sets[+el.dataset.s]; s.done = !s.done; if (s.done) UI.rest = Date.now() + 90000; save(); openWorkout(); },
  skipRest: () => { UI.rest = null; drawRest(); },
  wAddSet: el => { const x = S.active.exercises[+el.dataset.x], l = x.sets[x.sets.length - 1]; x.sets.push({ w: l ? l.w : '', r: l ? l.r : 10, done: false }); save(); openWorkout(); },
  wRmSet: el => { const x = S.active.exercises[+el.dataset.x]; if (x.sets.length > 1) x.sets.pop(); save(); openWorkout(); },
  wRmEx: el => ask('Hareket kaldırılsın mı?', () => { S.active.exercises.splice(+el.dataset.x, 1); save(); closeSheet2(); openWorkout(); }),
  wAddEx: () => exPicker(id => { S.active.exercises.push(buildEx({ exId: id, sets: 3, reps: 10 })); save(); closeSheet2(); openWorkout(); }, 'strength'),
  wAddCardio: () => exPicker(id => { S.active.cardio = S.active.cardio || []; S.active.cardio.push({ exId: id, min: 20 }); save(); closeSheet2(); openWorkout(); }, 'cardio'),
  wRmCardio: el => { S.active.cardio.splice(+el.dataset.c, 1); save(); openWorkout(); },
  finishW: finishSheet, saveW: saveWorkout,
  cancelW: () => ask('Antrenman kaydedilmeden silinsin mi?', () => { S.active = null; UI.rest = null; save(); closeSheet2(); closeSheet(); render(); }, 'Sil'),
  wDetail: el => wDetail(el.dataset.id),
  summaryOf: el => workoutSummary(S.workouts.find(w => w.id === el.dataset.id), []),
  delW: el => ask('Antrenman silinsin mi?', () => { S.workouts = S.workouts.filter(w => w.id !== el.dataset.id); save(); closeSheet2(); closeSheet(); render(); }, 'Sil'),
  editTpl: el => editTpl(el.dataset.id),
  tplDay: el => { syncTpl(); const i = +el.dataset.i, d = UI.tplDraft.days; d.includes(i) ? d.splice(d.indexOf(i), 1) : d.push(i); drawTpl(); },
  tplRm: el => { syncTpl(); UI.tplDraft.exercises.splice(+el.dataset.i, 1); drawTpl(); },
  tplUp: el => { syncTpl(); const i = +el.dataset.i, e = UI.tplDraft.exercises; if (i > 0) [e[i - 1], e[i]] = [e[i], e[i - 1]]; drawTpl(); },
  tplAddEx: () => { syncTpl(); exPicker(id => { UI.tplDraft.exercises.push({ exId: id, sets: 3, reps: 10, targetWeights: [] }); closeSheet2(); drawTpl(); }, 'strength'); },
  saveTpl: () => { syncTpl(); const t = UI.tplDraft; if (!t.name.trim()) return toast('Program adı gir'); delete t.isNew; const i = S.templates.findIndex(x => x.id === t.id); i >= 0 ? S.templates[i] = t : S.templates.push(t); save(); closeSheet(); render(); toast('Program kaydedildi'); },
  delTpl: () => ask('Program silinsin mi?', () => { S.templates = S.templates.filter(x => x.id !== UI.tplDraft.id); save(); closeSheet2(); closeSheet(); render(); }, 'Sil'),
  pickMuscle: el => { UI.pickMuscle = el.dataset.m; drawPicker(); },
  pickEx: el => UI.pickCb && UI.pickCb(el.dataset.id),
  newEx: newExForm,
  saveEx: () => { const name = $('#nxn').value.trim(); if (!name) return toast('Ad gir'); const muscle = $('#nxm').value; const ex = { id: 'c_' + uid(), name, muscle, type: muscle === 'Kardiyo' ? 'cardio' : 'strength', met: +$('#nxt').value || 5 }; S.customEx.push(ex); save(); UI.pickCb && UI.pickCb(ex.id); },
  // profil
  report: el => { UI.report = el.dataset.v; render(); },
  editProfile, aiSettings,
  saveProfile: () => { ['name', 'sex', 'age', 'height', 'weight', 'goal', 'activity', 'proteinPerKg', 'kcalTarget'].forEach(k => { const v = $('#p_' + k).value; S.profile[k] = ['name', 'sex', 'goal', 'kcalTarget'].includes(k) ? v : +v; }); const lw = weightList().slice(-1)[0]; if (!lw || lw[1] !== S.profile.weight) S.weights[dkey()] = S.profile.weight; save(); closeSheet(); render(); toast('Profil kaydedildi'); },
  seedDemo,
  exportData: () => { const b = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `fitgoko-yedek-${dkey()}.json`; a.click(); },
  importData: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (!d.profile) throw 0; localStorage.setItem(KEY, JSON.stringify(d)); S = load(); render(); toast('Yedek yüklendi'); } catch (e) { toast('Geçersiz dosya'); } }; i.click(); },
  resetData: () => ask('Tüm veriler kalıcı olarak silinsin mi?', () => { localStorage.removeItem(KEY); S = load(); closeSheet2(); render(); toast('Sıfırlandı'); }, 'Sil'),
  askYes: () => { const f = UI.askFn; UI.askFn = null; closeSheet2(); f && f(); },
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && A[el.dataset.act]) A[el.dataset.act](el, e); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f && S.active) {
    if (t.dataset.f === 'cmin') S.active.cardio[+t.dataset.c].min = t.value;
    else S.active.exercises[+t.dataset.x].sets[+t.dataset.s][t.dataset.f] = t.value;
    save();
  }
  if (t.classList.contains('aig')) { const it = UI.aiItems[+t.dataset.ai], sc = (+t.value || 0) / (it.grams || 1); t.closest('.item').querySelector('.small').innerHTML = `Pro ${fmt(it.p * sc)}g · Karb ${fmt(it.c * sc)}g · Yağ ${fmt(it.f * sc)}g · <b>${fmt(it.kcal * sc)} kcal</b>`; }
});
document.addEventListener('change', e => { if (e.target.dataset.actChange === 'progEx') { UI.progEx = e.target.value; render(); } });

/* zamanlayıcılar */
setInterval(() => {
  if (S.active) { const s = clockStr(Date.now() - S.active.start); ['#topTimer', '#wTimer', '#gymTimer'].forEach(id => { const el = $(id); if (el) el.textContent = s; }); }
  const rt = $('#restT'); if (rt) { if (UI.rest > Date.now()) rt.textContent = clockStr(UI.rest - Date.now()).slice(3); else { UI.rest = null; drawRest(); notify('⏱ Dinlenme bitti', 'Sonraki sete geç!'); } }
  if (UI.tab === 'fast' && $('#fClock')) { const F = fastNow(); if (F.eating) $('#fClock').textContent = clockStr(F.we - F.now); else $('#fClock').textContent = clockStr(F.now - F.fastStart); }
}, 1000);
setInterval(() => { if (UI.tab === 'fast' && $('#sheet').classList.contains('hidden')) render(); }, 60000);
setInterval(checkReminders, 20000);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
render();
if (S.active) toast('Devam eden antrenmanın var 🏋️');
