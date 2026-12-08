// ============================================================
// WAR OF NATIONS — history: difficulty, formable nations, historic events, the Holy Roman Empire,
// the space race, career statistics and the victory / defeat screen
// ============================================================
'use strict';

// All of this module's world state lives in G.hist (saved with the game, sent to multiplayer clients)
function hx() {
  if (!G.hist) G.hist = { difficulty: 'normal', fired: [], formed: {}, mods: [], space: {}, spaceFirst: {}, stats: {}, victory: {}, coalition: {}, notified: {}, log: [], protestant: [] };
  const h = G.hist;
  for (const [k, v] of [['fired', []], ['formed', {}], ['mods', []], ['space', {}], ['spaceFirst', {}], ['stats', {}], ['victory', {}], ['coalition', {}], ['notified', {}], ['log', []], ['protestant', []]]) if (h[k] == null) h[k] = v;
  return h;
}
const yearNow = () => dateOf(G.day).y;
const hxClamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------
// Difficulty
// ------------------------------------------------------------
const DIFFICULTY = {
  easy: { name: 'Easy', ai: { production: -0.15, build: -0.15, research: -0.1, money: -0.1 }, aggro: 0.6, coalitionShare: 0 },
  normal: { name: 'Normal', ai: {}, aggro: 1, coalitionShare: 0.3 },
  hard: { name: 'Hard', ai: { production: 0.25, build: 0.25, research: 0.15, money: 0.2 }, aggro: 1.4, coalitionShare: 0.12 },
};
const diffOf = () => DIFFICULTY[hx().difficulty] || DIFFICULTY.normal;
function diffAggro() { return diffOf().aggro; }

// Temporary national modifiers (from events and the space program): { cid, k, v, until, name }
function addMod(c, k, v, days, name) { hx().mods.push({ cid: c.id, k, v, until: G.day + days, name }); }

// Every bonus a nation gets flows through techBonus: add difficulty, modifiers and the Emperor's authority
const _techBonus = techBonus;
techBonus = function (c) {
  const b = _techBonus(c);
  if (!G.hist) return b;
  if (c.ai) { const d = diffOf().ai; for (const k in d) b[k] = (b[k] || 0) + d[k]; }
  for (const m of G.hist.mods) if (m.cid === c.id && m.until > G.day) b[m.k] = (b[m.k] || 0) + m.v;
  const hre = hreOrg();
  if (hre && hre.founder === c.id) { b.pp = (b.pp || 0) + hre.members.length * 0.05; b.stab = (b.stab || 0) + 3; }
  else if (hre && hre.members.includes(c.id)) b.stab = (b.stab || 0) + 2;
  return b;
};

// ------------------------------------------------------------
// The coalition: on Normal and Hard, a runaway power finds its neighbours banding together
// ------------------------------------------------------------
const coalitionOf = cid => (G.orgs || []).find(o => o.id === hx().coalition[cid]);
function coalitionWarBonus(c, target) {
  const o = coalitionOf(target.id);
  if (!o || !o.members.includes(c.id)) return 0;
  return hx().difficulty === 'hard' ? 0.9 : 0.4;
}
function tickCoalitions() {
  const share = diffOf().coalitionShare;
  const total = G.provs.length || 1;
  for (const h of G.countries) {
    if (!h.alive || h.ai) continue;
    const s = (h.nProv || 0) / total, cur = coalitionOf(h.id);
    if (cur && (!share || s < share * 0.6)) { dissolveOrg(cur); delete hx().coalition[h.id]; noteFor(h.id, 'diplo', `The coalition against ${h.name} has fallen apart.`); continue; }
    if (cur || !share || s < share || G.day < 365) continue;
    const near = G.countries.filter(x => x.alive && x.ai && x.overlord !== h.id && !hasTreaty('alliance', x.id, h.id) && rel(x.id, h.id) < 60 && (bordering(x.id, h.id) || G.countries.some(y => y.id !== h.id && bordering(x.id, y.id) && bordering(y.id, h.id))));
    near.sort((a, b) => strength(b.id) - strength(a.id));
    const members = near.slice(0, 8);
    if (members.length < 2) continue;
    const o = { id: nid(), name: `Coalition against ${h.name}`, type: 'military', desc: `Formed to stop the rise of ${h.name}.`, color: [150, 40, 40], founder: members[0].id, members: members.map(x => x.id), founded: G.day };
    o.flag = orgDefaultFlag('military', o.color);
    G.orgs.push(o);
    hx().coalition[h.id] = o.id;
    for (const x of members) { relAdd(x.id, h.id, -25); for (const y of members) if (x.id < y.id) relAdd(x.id, y.id, 20); }
    news('coalition', { h: h.id, members: o.members });
    popupFor(h.id, 'A Coalition Forms Against You', `Alarmed by your rise, ${members.map(x => x.name).join(', ')} have formed a military coalition against ${h.name}. They will defend one another, and they are watching for a chance to strike.`, null, true);
  }
}

// ------------------------------------------------------------
// Formable nations
// ------------------------------------------------------------
// Regions are lon/lat boxes [lon0, lat0, lon1, lat1]; a nation forms by owning `need` of the land in them
const BOX = {
  germany: [5.8, 47.3, 15.0, 55.0], italy: [6.6, 37.0, 18.6, 46.6], iberia: [-9.4, 36.0, 3.4, 43.8], britain: [-6.5, 49.9, 1.8, 58.8],
  gaul: [-4.8, 42.3, 8.2, 51.1], greece: [19.3, 34.8, 26.6, 41.8], anatolia: [26, 36, 41, 42.2], egypt: [25, 22, 35, 31.6],
  levant: [34, 29.5, 38.5, 37], nafrica: [-2, 30, 11, 37.3], arabia: [34, 12, 60, 30], mesopotamia: [38.5, 29, 48.5, 37.5],
};
const FORMABLES = [
  { id: 'germany', name: 'German Empire', adj: 'German', boxes: [BOX.germany], need: 0.7, color: [92, 92, 92], flag: 'German Empire' },
  { id: 'italy', name: 'Kingdom of Italy', adj: 'Italian', boxes: [BOX.italy], need: 0.7, color: [66, 138, 82], flag: 'Italy' },
  { id: 'spain', name: 'Spain', adj: 'Spanish', boxes: [BOX.iberia], need: 0.75, color: [196, 166, 58], flag: 'Spain' },
  { id: 'britain', name: 'Great Britain', adj: 'British', boxes: [BOX.britain], need: 0.8, color: [186, 66, 66], flag: 'United Kingdom' },
  { id: 'scandinavia', name: 'Scandinavia', adj: 'Scandinavian', boxes: [[4.5, 54.5, 31.5, 71.5]], need: 0.65, color: [70, 120, 186], flag: ['nordic', '#c60c30', '#f2c230', '#1f3f9a'] },
  { id: 'poland', name: 'Polish-Lithuanian Commonwealth', adj: 'Polish', boxes: [[14.1, 49.0, 28.5, 57.5]], need: 0.7, color: [188, 92, 120], flag: 'Poland-Lithuania' },
  { id: 'netherlands', name: 'United Netherlands', adj: 'Dutch', boxes: [[2.5, 49.5, 7.2, 53.7]], need: 0.75, color: [226, 128, 48], flag: 'Netherlands' },
  { id: 'austria_hungary', name: 'Austria-Hungary', adj: 'Austro-Hungarian', boxes: [[9.5, 44.8, 26.5, 51.0]], need: 0.65, color: [214, 214, 214], flag: 'Austria-Hungary' },
  { id: 'yugoslavia', name: 'Yugoslavia', adj: 'Yugoslav', boxes: [[13.4, 40.8, 23.0, 46.9]], need: 0.7, color: [70, 90, 150], flag: 'Yugoslavia' },
  { id: 'russia', name: 'Russian Empire', adj: 'Russian', boxes: [[27, 46, 60, 68]], need: 0.6, color: [122, 34, 42], flag: 'Russian Empire' },
  { id: 'byzantium', name: 'Byzantine Empire', adj: 'Byzantine', boxes: [BOX.greece, BOX.anatolia], need: 0.7, color: [128, 40, 90], flag: 'Byzantine Empire' },
  { id: 'rome', name: 'Roman Empire', adj: 'Roman', boxes: [BOX.italy, BOX.gaul, BOX.iberia, BOX.greece, BOX.anatolia, BOX.egypt, BOX.levant, BOX.nafrica], need: 0.6, color: [122, 31, 31], flag: ['solid', '#7a1f1f', '', '', 'eagle', '#e6c45a', 0.6] },
  { id: 'arabia', name: 'Arabian Caliphate', adj: 'Arab', boxes: [BOX.arabia, BOX.egypt, BOX.mesopotamia, BOX.levant], need: 0.6, color: [40, 120, 70], flag: ['solid', '#1b7a3a', '', '', 'crescent', '#ffffff', 0.5] },
  { id: 'europe', name: 'United States of Europe', adj: 'European', boxes: [[-10, 36, 30, 60]], need: 0.6, era: 4, color: [30, 60, 150], flag: ['solid', '#003399', '', '', 'star', '#ffcc00', 0.4] },
  { id: 'usa', name: 'United States', adj: 'American', boxes: [[-125, 25, -67, 49]], need: 0.7, color: [62, 98, 160], flag: 'United States' },
  { id: 'china', name: 'China', adj: 'Chinese', boxes: [[97, 21, 123, 42]], need: 0.7, color: [196, 172, 82], flag: 'China' },
  { id: 'india', name: 'India', adj: 'Indian', boxes: [[68, 7, 89, 33]], need: 0.7, color: [228, 150, 70], flag: 'India' },
  { id: 'gran_colombia', name: 'Gran Colombia', adj: 'Colombian', boxes: [[-80, -4.5, -59.8, 12.5]], need: 0.7, color: [210, 180, 40], flag: ['htri', '#fcd116', '#003893', '#ce1126'] },
  { id: 'mongols', name: 'Mongol Empire', adj: 'Mongol', boxes: [[87, 41, 120, 52], [97, 21, 123, 42]], need: 0.6, color: [46, 95, 163], flag: 'Mongol Empire' },
  // fictional maps: any nation that holds a quarter of the world may proclaim an empire
  { id: 'empire', name: null, adj: null, boxes: null, need: 0.25, fictional: true },
];
const formName = (def, c) => def.name || `${c.adj} Empire`;
function formFlag(def, col) {
  if (Array.isArray(def.flag)) return specToFlag(def.flag, col);
  const H = (typeof HIST_FLAGS !== 'undefined' && HIST_FLAGS[def.flag]) || (typeof FLAG_SPECS !== 'undefined' && FLAG_SPECS[def.flag]);
  if (H) return specToFlag(H, col);
  const code = typeof isoForName === 'function' ? isoForName(def.flag || def.name) : null;
  if (code && typeof FLAG_SVG !== 'undefined' && FLAG_SVG[code]) return { svg: code, pat: 'solid', c: [rgbToHex(col), '#ffffff', '#111111'], emb: 'none', ec: '#ffffff', es: 0.4, ex: 0.5, ey: 0.5, layer: null };
  return null;
}
// Province ids inside a formable's region on the current map (cached per map)
function formRegion(def) {
  if (G._frGeo !== G.geo) { G._frGeo = G.geo; G._frCache = {}; }
  if (G._frCache[def.id]) return G._frCache[def.id];
  let ids = [];
  if (def.fictional) ids = G.geo && !G.geo.real ? G.provs.map(p => p.id) : [];
  else if (G.geo && G.geo.real) {
    const P = G.geo.real.proj;
    for (const p of G.provs) {
      const [lon, lat] = P.inv(p.cx, p.cy);
      if (def.boxes.some(b => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3])) ids.push(p.id);
    }
  }
  G._frCache[def.id] = ids.length >= 4 ? ids : [];
  return G._frCache[def.id];
}
function formState(c, def) {
  const ids = formRegion(def);
  if (!ids.length) return null;
  if (hx().formed[def.id]) return null;
  const name = formName(def, c);
  if (c.name === name) return null;
  let own = 0; for (const id of ids) if (G.provs[id].owner === c.id) own++;
  const prog = own / ids.length;
  const eraOk = !def.era || c.era >= def.era;
  return { def, name, own, total: ids.length, prog, need: def.need, eraOk, ready: eraOk && prog >= def.need && !inWar(c.id) };
}
function formNation(c, def) {
  const old = c.name, name = formName(def, c);
  c.name = name;
  if (def.adj) c.adj = def.adj;
  if (def.color) c.color = def.color.slice();
  const fl = def.flag ? formFlag(def, c.color) : null;
  if (fl) c.flag = fl; else if (def.fictional) { c.flag = Object.assign({}, c.flag, { emb: 'crown', ec: '#f2c230' }); }
  for (const id of formRegion(def)) { const p = G.provs[id]; if (!p.core.includes(c.id)) p.core.push(c.id); }
  c.stability = Math.min(100, c.stability + 15); c.pp = Math.min(999, c.pp + 100);
  hx().formed[def.id] = { cid: c.id, day: G.day, old };
  const st = statsFor(c.id); if (st) st.formed.push(name);
  // a united Germany ends the old Empire
  if (def.id === 'germany') { const o = hreOrg(); if (o) dissolveOrg(o); }
  note('world', `${old} has proclaimed the ${name}!`, c.capital);
  news('formed', { cid: c.id, old, name });
  if (typeof labelsKey !== 'undefined') labelsKey = '';
  G.mapDirty = true; G.mapUrgent = true;
}
function tickFormables() {
  // nations that already qualify when the game starts (the Ottomans already hold most of Arabia in
  // 1530) keep their historical name: the AI only forms nations it has fought its way into
  const h = hx();
  if (!h.formStart) {
    h.formStart = {};
    for (const def of FORMABLES) for (const c of G.countries) if (c.alive) { const s = formState(c, def); if (s && s.prog >= s.need) (h.formStart[def.id] = h.formStart[def.id] || []).push(c.id); }
  }
  for (const def of FORMABLES) {
    if (hx().formed[def.id] || !formRegion(def).length) continue;
    // only nations that already hold land there can form it
    const counts = new Map();
    for (const id of formRegion(def)) { const o = G.provs[id].owner; if (o >= 0) counts.set(o, (counts.get(o) || 0) + 1); }
    for (const [cid, n] of counts) {
      const c = C(cid);
      if (!c || !c.alive || n / formRegion(def).length < def.need) continue;
      const s = formState(c, def);
      if (!s || !s.ready) continue;
      if (c.ai) { if (!(h.formStart[def.id] || []).includes(cid) && Math.random() < 0.5) formNation(c, def); }
      else {
        const k = def.id + ':' + cid;
        if (!hx().notified[k]) { hx().notified[k] = 1; popupFor(cid, 'A Nation Can Be Forged', `${c.name} now holds enough land to proclaim the ${s.name}. Open the Decisions panel to do it.`, [{ label: 'Open Decisions', fn: () => { if (typeof openPanel === 'function' && UI.panel !== 'decisions') openPanel('decisions'); } }, { label: 'Later' }]); }
      }
    }
  }
}

// ------------------------------------------------------------
// The Holy Roman Empire: split into its member states, bound in an imperial union
// ------------------------------------------------------------
// [state, capital city, lon, lat, culture]; several rows with the same state name add land to it
const HRE_SEEDS = {
  1530: [
    ['Austria', 'Vienna', 16.37, 48.21, 'Austrian'], ['Austria', 'Innsbruck', 11.39, 47.27, 'Austrian'], ['Austria', 'Graz', 15.44, 47.07, 'Austrian'], ['Austria', 'Ljubljana', 14.5, 46.05, 'Austrian'],
    ['Bohemia', 'Prague', 14.42, 50.08, 'Czech'], ['Silesia', 'Breslau', 17.04, 51.11, 'Silesian'], ['Bavaria', 'Munich', 11.58, 48.14, 'Bavarian'], ['Salzburg', 'Salzburg', 13.04, 47.8, 'Bavarian'],
    ['Saxony', 'Wittenberg', 12.65, 51.87, 'Saxon'], ['Saxony', 'Weimar', 11.33, 50.98, 'Saxon'], ['Saxony', 'Dresden', 13.74, 51.05, 'Saxon'], ['Brandenburg', 'Berlin', 13.4, 52.52, 'Brandenburger'],
    ['Palatinate', 'Heidelberg', 8.69, 49.4, 'Palatine'], ['Württemberg', 'Stuttgart', 9.18, 48.78, 'Swabian'], ['Baden', 'Karlsruhe', 8.4, 49.0, 'Swabian'], ['Hesse', 'Kassel', 9.48, 51.31, 'Hessian'],
    ['Cologne', 'Cologne', 6.96, 50.94, 'Rhenish'], ['Mainz', 'Mainz', 8.27, 50.0, 'Rhenish'], ['Trier', 'Trier', 6.64, 49.75, 'Rhenish'], ['Jülich-Berg', 'Düsseldorf', 6.78, 51.23, 'Rhenish'],
    ['Münster', 'Münster', 7.63, 51.96, 'Westphalian'], ['Brunswick', 'Brunswick', 10.52, 52.27, 'Saxon'], ['Bremen', 'Bremen', 8.8, 53.08, 'Low German'], ['Oldenburg', 'Oldenburg', 8.21, 53.14, 'Low German'],
    ['Mecklenburg', 'Schwerin', 11.41, 53.63, 'Low German'], ['Pomerania', 'Stettin', 14.55, 53.43, 'Pomeranian'], ['Holstein', 'Kiel', 10.13, 54.32, 'Low German'], ['Lübeck', 'Lübeck', 10.69, 53.87, 'Low German'],
    ['Anhalt', 'Dessau', 12.24, 51.84, 'Saxon'], ['Würzburg', 'Würzburg', 9.93, 49.79, 'Franconian'], ['Nuremberg', 'Nuremberg', 11.08, 49.45, 'Franconian'], ['Lorraine', 'Nancy', 6.18, 48.69, 'Lorrainer'],
    ['Liège', 'Liège', 5.57, 50.63, 'Walloon'], ['Franche-Comté', 'Besançon', 6.02, 47.24, 'Burgundian'],
    ['Tuscany', 'Florence', 11.25, 43.77, 'Tuscan'], ['Genoa', 'Genoa', 8.93, 44.41, 'Genoese'], ['Mantua', 'Mantua', 10.79, 45.16, 'Lombard'], ['Modena', 'Modena', 10.93, 44.65, 'Emilian'],
  ],
  1200: [
    ['Swabia', 'Ulm', 9.99, 48.4, 'Swabian'], ['Swabia', 'Strasbourg', 7.75, 48.58, 'Swabian'], ['Swabia', 'Zürich', 8.54, 47.37, 'Swabian'], ['Bavaria', 'Regensburg', 12.1, 49.02, 'Bavarian'],
    ['Austria', 'Vienna', 16.37, 48.21, 'Austrian'], ['Styria', 'Graz', 15.44, 47.07, 'Austrian'], ['Carinthia', 'Klagenfurt', 14.31, 46.62, 'Austrian'], ['Bohemia', 'Prague', 14.42, 50.08, 'Czech'],
    ['Brunswick', 'Brunswick', 10.52, 52.27, 'Saxon'], ['Saxony', 'Wittenberg', 12.65, 51.87, 'Saxon'], ['Thuringia', 'Eisenach', 10.32, 50.97, 'Thuringian'], ['Meissen', 'Meissen', 13.47, 51.16, 'Saxon'],
    ['Brandenburg', 'Brandenburg', 12.55, 52.41, 'Brandenburger'], ['Pomerania', 'Stettin', 14.55, 53.43, 'Pomeranian'], ['Mecklenburg', 'Schwerin', 11.41, 53.63, 'Low German'], ['Holstein', 'Kiel', 10.13, 54.32, 'Low German'],
    ['Bremen', 'Bremen', 8.8, 53.08, 'Low German'], ['Cologne', 'Cologne', 6.96, 50.94, 'Rhenish'], ['Mainz', 'Mainz', 8.27, 50.0, 'Rhenish'], ['Trier', 'Trier', 6.64, 49.75, 'Rhenish'],
    ['Lorraine', 'Nancy', 6.18, 48.69, 'Lorrainer'], ['Brabant', 'Leuven', 4.7, 50.88, 'Brabantian'], ['Holland', 'The Hague', 4.3, 52.08, 'Dutch'], ['Utrecht', 'Utrecht', 5.12, 52.09, 'Dutch'],
    ['Liège', 'Liège', 5.57, 50.63, 'Walloon'], ['Würzburg', 'Würzburg', 9.93, 49.79, 'Franconian'], ['Burgundy', 'Besançon', 6.02, 47.24, 'Burgundian'], ['Provence', 'Arles', 4.63, 43.68, 'Provençal'],
    ['Savoy', 'Chambéry', 5.92, 45.57, 'Savoyard'], ['Milan', 'Milan', 9.19, 45.46, 'Lombard'], ['Verona', 'Verona', 10.99, 45.44, 'Lombard'], ['Tuscany', 'Florence', 11.25, 43.77, 'Tuscan'],
    ['Genoa', 'Genoa', 8.93, 44.41, 'Genoese'], ['Aquileia', 'Aquileia', 13.37, 45.77, 'Friulian'],
  ],
};
const HRE_EMPEROR = { 1530: 'Austria', 1200: 'Swabia' };
ORG_TYPES.hre = { name: 'Imperial union', emb: 'eagle', desc: 'The Emperor and the princes of the Empire. Members come to each other\'s defense against outside invaders and gain +2 stability; the Emperor gains political power for every member. Forming the German Empire dissolves it.' };
const hreOrg = () => (G.orgs || []).find(o => o.type === 'hre');

function splitHRE(rng) {
  const year = G.histYear, rows = HRE_SEEDS[year];
  const hre = G.countries.find(c => c.name === 'Holy Roman Empire');
  if (!rows || !hre || !G.geo.real) return;
  const P = G.geo.real.proj;
  const provs = G.provs.filter(p => p.owner === hre.id);
  if (provs.length < 6) return;
  // seeds that actually lie inside the Empire's land on this map
  const seeds = rows.map(([name, city, lon, lat, cul]) => { const [x, y] = P.fwd(lon, lat); return { name, city, x, y, cul }; })
    .filter(s => provs.some(p => Math.hypot(p.cx - s.x, p.cy - s.y) < 34));
  if (seeds.length < 3) return;
  const states = new Map();
  for (const p of provs) {
    let best = null, bd = 1e9;
    for (const s of seeds) { const d = Math.hypot(p.cx - s.x, p.cy - s.y); if (d < bd) { bd = d; best = s; } }
    if (!states.has(best.name)) states.set(best.name, { name: best.name, seeds: seeds.filter(s => s.name === best.name), ps: [] });
    states.get(best.name).ps.push(p);
  }
  const list = [...states.values()].sort((a, b) => b.ps.length - a.ps.length);
  const host = states.get(HRE_EMPEROR[year]) || list[0];
  const members = [];
  for (const st of list) {
    const meta = realCountryMeta(st.name, null, rng, year);
    const s0 = st.seeds[0];
    const cap = st.ps.reduce((b, p) => { const d = Math.hypot(p.cx - s0.x, p.cy - s0.y); return d < b[0] ? [d, p] : b; }, [1e9, null])[1];
    let c;
    if (st === host) { c = hre; Object.assign(c, { name: st.name, adj: meta.adj, color: meta.color, flag: meta.flag, culture: s0.cul, capital: cap.id }); }
    else c = newCountry({ name: st.name, adj: meta.adj, color: meta.color, flag: meta.flag, gov: pick(rng, ['absolute', 'absolute', 'theocracy', 'constitutional']), ideology: pick(rng, IDEOLOGIES), personality: pick(rng, ['defensive', 'defensive', 'merchant', meta.personality]), culture: s0.cul, religion: cap.religion, leader: pick(rng, LEADER_FIRST) + ' ' + genName(rng), capital: cap.id });
    for (const p of st.ps) { p.owner = p.controller = c.id; p.culture = s0.cul; p.core = [c.id]; }
    cap.name = s0.city;
    members.push(c.id);
  }
  // the Emperor's realm gets a fitting flag
  hre.flag = specToFlag(['hbi', '#161616', '#f2c230', '', 'eagle', '#c8102e', 0.3], hre.color);
  G._hreInit = { emperor: hre.id, members };
}
const _realCountries = realCountries;
realCountries = function (rng, era) { _realCountries(rng, era); if (G.histYear === 1530 || G.histYear === 1200) splitHRE(rng); };
const _seedOrgs = seedOrgs;
seedOrgs = function (rng) {
  _seedOrgs(rng);
  const I = G._hreInit; delete G._hreInit;
  if (!I) return;
  const o = { id: nid(), name: 'Holy Roman Empire', type: 'hre', desc: 'An ancient union of kingdoms, duchies, bishoprics and free cities under one Emperor.', color: [200, 170, 60], founder: I.emperor, members: I.members, founded: 0 };
  o.flag = specToFlag(HIST_FLAGS['Holy Roman Empire'], o.color);
  G.orgs.push(o);
  for (const a of I.members) for (const b of I.members) if (a < b) relAdd(a, b, a === I.emperor || b === I.emperor ? 30 : 20);
};
const _buildWorld = buildWorld;
buildWorld = function (params) {
  G.hist = null; hx().difficulty = DIFFICULTY[params.difficulty] ? params.difficulty : 'normal';
  return _buildWorld(params);
};

// ------------------------------------------------------------
// Historic events
// ------------------------------------------------------------
const byName = re => G.countries.filter(c => c.alive && c.nProv > 0 && re.test(c.name));
const firstOf = re => byName(re).sort((a, b) => b.nProv - a.nProv)[0];
const allAlive = () => G.countries.filter(c => c.alive && c.nProv > 0);
function inEurope(c) {
  if (!G.geo || !G.geo.real || !G.provs[c.capital]) return !G.geo || !G.geo.real;
  const [lon, lat] = G.geo.real.proj.inv(G.provs[c.capital].cx, G.provs[c.capital].cy);
  return lon > -25 && lon < 45 && lat > 34 && lat < 72;
}
function hxPop(c, f) { for (const p of G.provs) if (p.owner === c.id) { p.pop = Math.max(200, Math.round(p.pop * (1 - f))); markDirty(p); } }
const hxMoney = (c, f) => { if (c.treasury > 0) c.treasury -= c.treasury * f; };
const hxStab = (c, v) => { c.stability = hxClamp(c.stability + v, 0, 100); };
function hxUnrest(c, v) { for (const p of G.provs) if (p.owner === c.id) p.unrest = hxClamp((p.unrest || 0) + v, 0, 100); }
function hxWar(a, b, reason) { if (a && b && a.alive && b.alive && a.id !== b.id && !atWar(a.id, b.id) && !allied(a.id, b.id)) declareWar(a.id, b.id, reason); }
const hxGov = (c, g) => { if (GOVERNMENTS[g]) c.gov = g; };
const YEARS = n => n * 365;

// Each event: years [y0, y1]; targets() → nations it happens to (empty = skip for now);
// options: [{ label, fx(c) }] (the AI takes the first); headline/sub/body for the world press
const HIST_EVENTS = [
  { id: 'magna_carta', y: [1200, 1230], title: 'The Barons Revolt', targets: () => byName(/^(England|Kingdom of England|Angevin Empire|England and Ireland)$/).slice(0, 1),
    text: c => `The great barons of ${c.name} have taken up arms and present a charter of liberties, demanding that the crown be bound by law.`,
    options: [{ label: 'Seal the charter (constitutional monarchy, +10 stability)', fx: c => { hxGov(c, 'constitutional'); hxStab(c, 10); } }, { label: 'Refuse (−15 stability, unrest)', fx: c => { hxStab(c, -15); hxUnrest(c, 20); } }],
    press: ['A CHARTER OF LIBERTIES', 'The barons force the crown to the table'] },
  { id: 'fourth_crusade', y: [1200, 1215], title: 'The Fourth Crusade', targets: () => { const v = firstOf(/^Venice$/), b = firstOf(/Byzantine/); return v && b ? [v] : []; },
    text: () => 'Crusaders bound for the Holy Land are deep in debt to the Venetian fleet. Their leaders suggest the riches of Constantinople could pay it.',
    options: [{ label: 'Sail on Constantinople (war with the Byzantine Empire)', fx: c => hxWar(c, firstOf(/Byzantine/), 'The Fourth Crusade') }, { label: 'Keep to the Holy Land (+5 stability)', fx: c => hxStab(c, 5) }],
    press: ['CRUSADERS TURN ON CONSTANTINOPLE', 'Venice leads the fleet east'] },
  { id: 'mongol_invasion', y: [1220, 1260], title: 'The Mongol Storm', targets: () => byName(/Mongol/).slice(0, 1),
    text: c => `The khans of ${c.name} turn their gaze west. Their riders ask only one question: which kingdom falls first?`,
    options: [{ label: 'Ride west (war with the strongest neighbour)', fx: c => { const t = allAlive().filter(o => bordering(c.id, o.id)).sort((a, b) => strength(b.id) - strength(a.id))[0]; hxWar(c, t, 'The Mongol invasion'); } }, { label: 'Consolidate the khanates (+15% production for 10 years)', fx: c => addMod(c, 'production', 0.15, YEARS(10), 'Consolidated khanates') }],
    press: ['THE HORDE RIDES WEST', 'Kingdoms tremble before the khans'] },
  { id: 'hundred_years', y: [1330, 1360], title: 'The Hundred Years\' War', targets: () => { const e = firstOf(/^(England|Kingdom of England|Angevin Empire|England and Ireland)$/), f = firstOf(/^(France|Kingdom of France)$/); return e && f ? [e] : []; },
    text: c => `${c.name}'s king claims the French crown by right of blood. War with France would settle it.`,
    options: [{ label: 'Press the claim (war with France)', fx: c => hxWar(c, firstOf(/^(France|Kingdom of France)$/), 'Claim to the French throne') }, { label: 'Renounce the claim (+10 stability)', fx: c => hxStab(c, 10) }],
    press: ['ENGLAND CLAIMS THE FRENCH CROWN', 'A war that may outlive its kings'] },
  { id: 'black_death', y: [1340, 1360], title: 'The Black Death', targets: () => allAlive().filter(inEurope),
    text: c => `A terrible pestilence has reached the ports of ${c.name}. Whole villages are dying.`,
    options: [{ label: 'Close the cities (lose 25% of the treasury, 12% of the people die)', fx: c => { hxMoney(c, 0.25); hxPop(c, 0.12); } }, { label: 'Pray for deliverance (25% of the people die, +5 stability)', fx: c => { hxPop(c, 0.25); hxStab(c, 5); } }],
    press: ['PLAGUE SWEEPS THE CONTINENT', 'A third of the people may perish'] },
  { id: 'printing_press', y: [1440, 1520], title: 'The Printing Press', targets: () => allAlive().filter(c => c.era <= 1),
    text: () => 'A goldsmith in Mainz has built a press that prints books with movable type. Knowledge spreads faster than ever.',
    options: [{ label: 'Found printing houses (+10% research for 30 years)', fx: c => addMod(c, 'research', 0.1, YEARS(30), 'Printing press') }],
    press: ['BOOKS FOR ALL', 'Movable type changes the world of learning'] },
  { id: 'constantinople', y: [1440, 1470], title: 'The Fall of Constantinople', targets: () => { const o = firstOf(/Ottoman/), b = firstOf(/Byzantine/); return o && b ? [o] : []; },
    text: () => 'The great walls of Constantinople stand between the Sultan and an empire on two continents. Our cannon are ready.',
    options: [{ label: 'Lay siege (war with the Byzantine Empire)', fx: c => hxWar(c, firstOf(/Byzantine/), 'Conquest of Constantinople') }, { label: 'Not yet (+5 stability)', fx: c => hxStab(c, 5) }],
    press: ['CANNON BEFORE CONSTANTINOPLE', 'The Sultan marches on the Queen of Cities'] },
  { id: 'new_world', y: [1490, 1540], title: 'A New World', targets: () => byName(/^(Spain|Castilla|Castile|Portugal|Kingdom of Portugal|England|Kingdom of England|England and Ireland|France|Kingdom of France|Netherlands|Habsburg Netherlands)$/),
    text: c => `Sailors return with tales of lands beyond the western ocean, rich in silver and spices. Will ${c.name} fund expeditions?`,
    options: [{ label: 'Fund the voyages (−20% treasury, +15% income for 40 years)', fx: c => { hxMoney(c, 0.2); addMod(c, 'money', 0.15, YEARS(40), 'New World trade'); } }, { label: 'Leave it to others', fx: () => {} }],
    press: ['A NEW WORLD BEYOND THE OCEAN', 'Explorers return with gold and wonders'] },
  { id: 'reformation', y: [1517, 1545], title: 'The Reformation', targets: () => { const o = hreOrg(); const base = o ? o.members.filter(m => m !== o.founder).map(C) : []; return [...base, ...byName(/^(England|Kingdom of England|England and Ireland|Sweden|Denmark|Denmark-Norway|Scotland)$/)].filter(c => c && c.alive); },
    text: c => `A monk's ninety-five theses have set the Church ablaze. Princes everywhere must choose: does ${c.name} embrace the new faith?`,
    options: [{ label: 'Stay loyal to Rome (+5 stability, closer to the Emperor)', fx: c => { hxStab(c, 5); const o = hreOrg(); if (o) relAdd(c.id, o.founder, 15); } },
      { label: 'Embrace the Reformation (+10% research for 30 years, the Emperor is angered)', fx: c => { addMod(c, 'research', 0.1, YEARS(30), 'Protestant learning'); hxStab(c, -5); const o = hreOrg(); if (o) relAdd(c.id, o.founder, -30); hx().protestant.push(c.id); } }],
    ai: c => (Math.random() < 0.4 ? 1 : 0),
    press: ['THE CHURCH DIVIDED', 'Princes choose between Rome and reform'] },
  { id: 'thirty_years', y: [1618, 1640], title: 'The Thirty Years\' War', targets: () => { const o = hreOrg(); if (!o) return []; const pro = hx().protestant.filter(id => C(id) && C(id).alive && o.members.includes(id)); return pro.length ? [C(pro.sort((a, b) => strength(b) - strength(a))[0])] : []; },
    text: c => `Imperial envoys have been thrown from a window in Prague. The Protestant princes look to ${c.name} to lead them against the Emperor.`,
    options: [{ label: 'Lead the Protestant cause (war with the Emperor)', fx: c => { const o = hreOrg(); if (!o) return; hxWar(c, C(o.founder), 'The Thirty Years\' War'); const w = warBetween(c.id, o.founder); if (w) for (const id of hx().protestant) if (id !== c.id && C(id) && C(id).alive && !w.att.includes(id) && !w.def.includes(id)) w.att.push(id); } }, { label: 'Keep the peace (−10 stability)', fx: c => hxStab(c, -10) }],
    press: ['THE EMPIRE AT WAR WITH ITSELF', 'Protestant princes rise against the Emperor'] },
  { id: 'enlightenment', y: [1700, 1780], title: 'The Age of Enlightenment', targets: () => allAlive().filter(c => c.era >= 1 && c.era <= 2),
    text: () => 'Philosophers and scientists argue for reason, liberty and progress. Salons and academies flourish.',
    options: [{ label: 'Found academies (+10% research for 40 years)', fx: c => addMod(c, 'research', 0.1, YEARS(40), 'The Enlightenment') }],
    press: ['THE AGE OF REASON', 'Academies flourish across the land'] },
  { id: 'industrial', y: [1760, 1860], title: 'The Industrial Revolution', targets: () => allAlive().filter(c => c.era >= 1 && c.era <= 3),
    text: () => 'Steam engines, spinning mills and iron foundries are changing how the world makes things.',
    options: [{ label: 'Build mills and railways (+15% factory output for 40 years)', fx: c => addMod(c, 'production', 0.15, YEARS(40), 'Industrial revolution') }],
    press: ['THE AGE OF STEAM', 'Factories rise as the machine age begins'] },
  { id: 'french_revolution', y: [1789, 1800], title: 'Revolution in France', targets: () => byName(/^(France|Kingdom of France)$/).slice(0, 1),
    text: c => `The people of Paris have stormed the Bastille. The Estates-General demand a constitution for ${c.name}.`,
    options: [{ label: 'Proclaim the Republic (−15 stability, +20% manpower and research for 20 years)', fx: c => { hxGov(c, 'republic'); hxStab(c, -15); addMod(c, 'research', 0.2, YEARS(20), 'Revolutionary zeal'); c.manpower = (c.manpower || 0) * 1.2; } }, { label: 'Crush the revolution (unrest everywhere)', fx: c => { hxUnrest(c, 30); hxStab(c, -5); } }],
    press: ['REVOLUTION IN PARIS!', 'The Bastille has fallen'] },
  { id: 'nations_1848', y: [1846, 1852], title: 'The Spring of Nations', targets: () => allAlive().filter(c => inEurope(c) && c.gov === 'absolute'),
    text: c => `Barricades rise in the streets of ${G.provs[c.capital] ? G.provs[c.capital].name : 'the capital'}. The people demand a constitution.`,
    options: [{ label: 'Grant a constitution (constitutional monarchy, −5 stability)', fx: c => { hxGov(c, 'constitutional'); hxStab(c, -5); } }, { label: 'Send in the army (unrest, −10 stability)', fx: c => { hxUnrest(c, 25); hxStab(c, -10); } }],
    press: ['BARRICADES ACROSS EUROPE', 'The people rise for liberty'] },
  { id: 'sarajevo', y: [1914, 1916], title: 'Shots in Sarajevo', targets: () => { const a = firstOf(/^(Austria-Hungary|Austrian Empire|Austria)$/), s = firstOf(/^Serbia/); return a && s ? [a] : []; },
    text: () => 'The heir to the throne has been assassinated in Sarajevo. The trail leads to Serbia.',
    options: [{ label: 'Send the ultimatum (war with Serbia)', fx: c => hxWar(c, firstOf(/^Serbia/), 'The Sarajevo assassination') }, { label: 'Hold back (−10 stability)', fx: c => hxStab(c, -10) }],
    press: ['ARCHDUKE SHOT IN SARAJEVO', 'Europe holds its breath'] },
  { id: 'spanish_flu', y: [1918, 1920], title: 'The Great Influenza', targets: () => allAlive(),
    text: () => 'A deadly influenza spreads with returning soldiers. Hospitals are overwhelmed.',
    options: [{ label: 'Masks and closures (−10% treasury, 2% of the people die)', fx: c => { hxMoney(c, 0.1); hxPop(c, 0.02); } }, { label: 'Carry on (5% of the people die)', fx: c => hxPop(c, 0.05) }],
    press: ['INFLUENZA PANDEMIC', 'Millions fall ill worldwide'] },
  { id: 'depression', y: [1929, 1934], title: 'The Great Depression', targets: () => allAlive().filter(c => c.era >= 2),
    text: () => 'The stock markets have crashed. Banks are failing and millions are out of work.',
    options: [{ label: 'A New Deal (−20% treasury, +10% factory output for 10 years)', fx: c => { hxMoney(c, 0.2); addMod(c, 'production', 0.1, YEARS(10), 'New Deal'); } }, { label: 'Austerity (−35% treasury, −10 stability)', fx: c => { hxMoney(c, 0.35); hxStab(c, -10); } }],
    ai: () => (Math.random() < 0.5 ? 0 : 1),
    press: ['MARKETS CRASH!', 'Panic on the exchanges as banks fail'] },
  { id: 'cold_war', y: [1946, 1956], title: 'The Iron Curtain', targets: () => { const u = firstOf(/^(USSR|Soviet Union)$/), a = firstOf(/^(United States|USA)$/); return u && a ? [u, a] : []; },
    text: c => `An iron curtain has descended across the world. ${c.name} must win the race of science and arms.`,
    options: [{ label: 'Fund the arms race (+15% research for 25 years)', fx: c => { addMod(c, 'research', 0.15, YEARS(25), 'Cold War science'); const u = firstOf(/^(USSR|Soviet Union)$/), a = firstOf(/^(United States|USA)$/); if (u && a) relAdd(u.id, a.id, -30); } }],
    press: ['AN IRON CURTAIN FALLS', 'Two superpowers face each other'] },
  { id: 'wall_falls', y: [1988, 1992], title: 'The Wall Comes Down', targets: () => byName(/^(USSR|Soviet Union)$/).slice(0, 1),
    text: c => `Crowds are tearing down the wall. The republics of ${c.name} demand freedom.`,
    options: [{ label: 'Openness and reform (−20 stability, +15% income for 15 years)', fx: c => { hxStab(c, -20); hxGov(c, 'federation'); addMod(c, 'money', 0.15, YEARS(15), 'Market reforms'); } }, { label: 'Hold the union together (unrest everywhere)', fx: c => { hxUnrest(c, 35); hxStab(c, -10); } }],
    press: ['THE WALL HAS FALLEN', 'Crowds celebrate as an era ends'] },
  { id: 'internet', y: [1993, 2008], title: 'The Internet Age', targets: () => allAlive().filter(c => c.era >= 3),
    text: () => 'Computers around the world are being linked into one network. Information now moves at the speed of light.',
    options: [{ label: 'Wire the nation (+10% research and +5% income for 30 years)', fx: c => { addMod(c, 'research', 0.1, YEARS(30), 'The Internet'); addMod(c, 'money', 0.05, YEARS(30), 'The Internet'); } }],
    press: ['THE WORLD GOES ONLINE', 'A global network of computers is born'] },
  { id: 'pandemic', y: [2019, 2022], title: 'A Global Pandemic', targets: () => allAlive().filter(c => c.era >= 3),
    text: () => 'A new virus is spreading across the globe. Governments must choose between lockdowns and the economy.',
    options: [{ label: 'Lockdown (−15% treasury, −5 stability)', fx: c => { hxMoney(c, 0.15); hxStab(c, -5); } }, { label: 'Stay open (1% of the people die, −10 stability)', fx: c => { hxPop(c, 0.01); hxStab(c, -10); } }],
    press: ['PANDEMIC!', 'Borders close as a new virus spreads'] },
];

function fireEvent(ev, targets) {
  hx().fired.push(ev.id);
  hx().log.unshift({ id: ev.id, title: ev.title, day: G.day });
  if (hx().log.length > 30) hx().log.length = 30;
  for (const c of targets) {
    if (!c.alive) continue;
    if (isHuman(c.id)) popupFor(c.id, ev.title, ev.text(c), ev.options.map(o => ({ label: o.label, fn: () => { o.fx(c); G.mapDirty = true; } })), true);
    else { const i = ev.ai ? ev.ai(c) : 0; try { ev.options[Math.min(i, ev.options.length - 1)].fx(c); } catch (e) { /* the event no longer applies */ } }
    const st = statsFor(c.id); if (st) st.events++;
  }
  news('hevent', { ev, targets });
}
function tickEvents() {
  const Y = yearNow(), h = hx();
  for (const ev of HIST_EVENTS) {
    if (h.fired.includes(ev.id) || Y < ev.y[0] || Y > ev.y[1]) continue;
    // somewhere inside its window, not always on the first day of it
    if (Y < ev.y[1] && Math.random() > 0.12) continue;
    let targets = [];
    try { targets = ev.targets(); } catch (e) { targets = []; }
    if (!targets.length) { if (Y >= ev.y[1]) h.fired.push(ev.id); continue; }
    fireEvent(ev, targets);
  }
  h.mods = h.mods.filter(m => m.until > G.day);
}

// ------------------------------------------------------------
// The space race (from the World War era; most stages need the Modern Age)
// ------------------------------------------------------------
const SPACE_STAGES = [
  { id: 'sat', name: 'Satellite launch', era: 3, months: 2, days: 120, reward: '+5% research for good', fx: c => addMod(c, 'research', 0.05, YEARS(500), 'Satellite network') },
  { id: 'orbit', name: 'Crewed orbit', era: 4, months: 3, days: 180, reward: '+10 stability for 10 years', fx: c => addMod(c, 'stab', 10, YEARS(10), 'Heroes of orbit') },
  { id: 'moon', name: 'Moon landing', era: 4, months: 5, days: 300, reward: '+150 political power, every nation admires you (+15 relations)', fx: c => { c.pp = Math.min(999, c.pp + 150); for (const o of G.countries) if (o.alive && o.id !== c.id) relAdd(o.id, c.id, 15); } },
  { id: 'station', name: 'Space station', era: 4, months: 5, days: 300, reward: '+10% research and +5% factory output for good', fx: c => { addMod(c, 'research', 0.1, YEARS(500), 'Orbital laboratory'); addMod(c, 'production', 0.05, YEARS(500), 'Orbital industry'); } },
  { id: 'mars', name: 'Mars colony', era: 4, months: 8, days: 450, reward: 'The first nation to settle Mars wins a Space Victory', fx: () => {} },
];
const spaceOf = cid => { const s = hx().space; if (!s[cid]) s[cid] = { done: 0, cur: -1, left: 0 }; return s[cid]; };
function spaceCost(c, st) { return Math.round(st.months * 30 * Math.max(c.income || 0, 30 * (1 + c.era))); }
function spaceCan(c) {
  const S = spaceOf(c.id), st = SPACE_STAGES[S.done];
  if (!st) return { ok: false, why: 'Your space program is complete.' };
  if (S.cur >= 0) return { ok: false, why: `${SPACE_STAGES[S.cur].name} is under way.` };
  if (c.era < st.era) return { ok: false, why: `Needs the ${ERAS[st.era].name}.` };
  const cost = spaceCost(c, st);
  if (c.treasury < cost) return { ok: false, why: `Needs ${fmt(cost)} money.`, cost };
  return { ok: true, cost, st };
}
function spaceStart(c) {
  const r = spaceCan(c);
  if (!r.ok) return r.why;
  const S = spaceOf(c.id);
  c.treasury -= r.cost; S.cur = S.done; S.left = r.st.days;
  return null;
}
function tickSpace() {
  const ranked = allAlive().filter(c => c.era >= 3).sort((a, b) => strength(b.id) - strength(a.id)).slice(0, 6);
  for (const c of ranked) if (c.ai && Math.random() < 0.25) { const r = spaceCan(c); if (r.ok && c.treasury > r.cost * 1.6) spaceStart(c); }
  for (const [cid, S] of Object.entries(hx().space)) {
    const c = C(+cid);
    if (S.cur < 0) continue;
    if (!c || !c.alive) { S.cur = -1; continue; }
    S.left -= 30;
    if (S.left > 0) continue;
    const st = SPACE_STAGES[S.cur];
    S.done = S.cur + 1; S.cur = -1;
    st.fx(c);
    const first = hx().spaceFirst[st.id] == null;
    if (first) hx().spaceFirst[st.id] = c.id;
    news('space', { cid: c.id, st, first });
    noteFor(c.id, 'event', `Space program: ${st.name} complete!`, c.capital);
    if (st.id === 'mars' && first && isHuman(c.id)) victory(c.id, 'space');
  }
}

// ------------------------------------------------------------
// Career statistics (for human nations)
// ------------------------------------------------------------
function statsFor(cid) {
  if (!isHuman(cid)) return null;
  const S = hx().stats;
  if (!S[cid]) { const c = C(cid); S[cid] = { since: G.day, startName: c.name, battlesWon: 0, battlesLost: 0, warsWon: 0, warsLost: 0, gained: 0, lost: 0, nukes: 0, events: 0, formed: [], peak: c.nProv || 0, line: [[G.day, c.nProv || 0]] }; }
  return S[cid];
}
const _endBattle = endBattle;
endBattle = function (b, winner, attackers) {
  for (const [cid, side] of [[b.att, 'att'], [b.def, 'def']]) { const st = statsFor(cid); if (st) st[winner === side ? 'battlesWon' : 'battlesLost']++; }
  return _endBattle(b, winner, attackers);
};
const _makePeace = makePeace;
makePeace = function (w, terms) {
  const hum = [...w.att, ...w.def].filter(isHuman);
  const delta = {};
  for (const h of hum) delta[h] = { g: 0, l: 0 };
  for (const t of terms.transfers || []) {
    const from = G.provs[t.prov].owner;
    if (delta[t.to]) delta[t.to].g++;
    if (delta[from]) delta[from].l++;
  }
  const r = _makePeace(w, terms);
  for (const h of hum) {
    const st = statsFor(h); if (!st) continue;
    const d = delta[h], mySide = w.att.includes(h) ? w.att : w.def, foes = mySide === w.att ? w.def : w.att;
    st.gained += d.g; st.lost += d.l;
    if (d.g > d.l || (foes.length && foes.every(x => w.cap.includes(x)))) st.warsWon++;
    else if (d.l > d.g || mySide.every(x => w.cap.includes(x))) st.warsLost++;
  }
  return r;
};
const _launchNuke = launchNuke;
launchNuke = function (c, p) { const r = _launchNuke(c, p); if (!r) { const st = statsFor(c.id); if (st) st.nukes++; } return r; };
function tickStats() {
  for (const c of G.countries) {
    if (!c.alive || !isHuman(c.id)) continue;
    const st = statsFor(c.id);
    st.peak = Math.max(st.peak, c.nProv || 0);
    const last = st.line[st.line.length - 1];
    if (!last || G.day - last[0] >= 180) st.line.push([G.day, c.nProv || 0]);
    if (st.line.length > 400) st.line = st.line.filter((_, i) => i % 2 === 0);
  }
}

// ------------------------------------------------------------
// Victory and defeat
// ------------------------------------------------------------
function tickVictory() {
  const total = G.provs.length || 1;
  for (const c of G.countries) {
    if (!c.alive || !isHuman(c.id) || hx().victory[c.id]) continue;
    const rivals = G.countries.filter(o => o.alive && o.id !== c.id && o.overlord !== c.id && o.nProv > 0);
    if ((c.nProv || 0) / total >= 0.6 || !rivals.length) victory(c.id, 'conquest');
  }
}
function victory(cid, kind) {
  if (hx().victory[cid]) return;
  hx().victory[cid] = kind;
  news('victory', { cid, kind });
  if (cid === G.player && typeof showEndScreen === 'function') { G.paused = true; showEndScreen(cid, kind); }
  else popupFor(cid, kind === 'space' ? 'Space Victory!' : kind === 'scenario' ? 'Scenario Complete!' : 'Conquest Victory!', `${C(cid).name} has won the game. You can keep playing.`, null, true);
}

// ------------------------------------------------------------
// Monthly driver (called from monthlyWorld)
// ------------------------------------------------------------
function historyMonthly() {
  hx();
  try { tickEvents(); } catch (e) { console.warn('events', e); }
  try { tickFormables(); } catch (e) { console.warn('formables', e); }
  try { tickSpace(); } catch (e) { console.warn('space', e); }
  try { tickCoalitions(); } catch (e) { console.warn('coalition', e); }
  tickStats();
  tickVictory();
}

// ------------------------------------------------------------
// World press
// ------------------------------------------------------------
Object.assign(NEWS_WRITERS, {
  formed({ cid, old, name }) {
    const c = C(cid);
    return { h: `THE ${name.toUpperCase()} IS PROCLAIMED`, s: `${old} becomes ${name}`, b: `In a grand ceremony at ${G.provs[c.capital] ? G.provs[c.capital].name : 'the capital'}, the government of ${old} has proclaimed the ${name}. Crowds cheered as the new banner was raised. Neighbouring capitals are said to be uneasy about the new power on their borders.`, p: c.capital, c: [cid], i: 2 };
  },
  hevent({ ev, targets }) {
    const names = targets.slice(0, 4).map(c => c.name);
    return { h: ev.press[0], s: ev.press[1], b: `${ev.text(targets[0])}${targets.length > 1 ? ` The news concerns ${names.join(', ')}${targets.length > 4 ? ' and others' : ''}.` : ''}`, p: targets[0].capital, c: targets.slice(0, 4).map(c => c.id), i: targets.some(c => isHuman(c.id)) ? 2 : 1 };
  },
  space({ cid, st, first }) {
    const c = C(cid);
    const H = { sat: 'A NEW STAR IN THE SKY', orbit: 'A HUMAN BEING IN ORBIT', moon: 'FOOTPRINTS ON THE MOON', station: 'A HOME IN ORBIT', mars: 'HUMANITY REACHES MARS' }[st.id];
    return { h: H, s: `${c.name}: ${st.name}${first ? ' — a world first' : ''}`, b: `${c.name} has completed its ${st.name.toLowerCase()}${first ? ', the first nation ever to do so' : ''}. ${st.id === 'mars' ? 'A permanent settlement now stands on the red planet.' : 'The space race grows ever more intense.'}`, p: c.capital, c: [cid], i: first || isHuman(cid) ? 2 : 1 };
  },
  coalition({ h, members }) {
    return { h: `COALITION AGAINST ${C(h).name.toUpperCase()}`, s: `${members.length} nations band together`, b: `${members.map(m => C(m).name).join(', ')} have signed a pact to contain ${C(h).name}, whose rise has alarmed its neighbours.`, p: C(h).capital, c: [h, ...members.slice(0, 3)], i: 2 };
  },
  victory({ cid, kind }) {
    const c = C(cid);
    if (kind === 'scenario') return { h: `${c.name.toUpperCase()} REWRITES HISTORY`, s: typeof storyName === 'function' ? storyName() : 'Scenario complete', b: `${c.name} has achieved everything it set out to do. Historians will argue about it for centuries.`, p: c.capital, c: [cid], i: 3 };
    return { h: kind === 'space' ? `${c.name.toUpperCase()} WINS THE SPACE RACE` : `${c.name.toUpperCase()} RULES THE WORLD`, s: kind === 'space' ? 'A colony on Mars' : 'An empire without equal', b: kind === 'space' ? `${c.name} has founded humanity's first colony on Mars, winning the space race.` : `${c.name} now controls most of the known world. Historians already call it the greatest empire of the age.`, p: c.capital, c: [cid], i: 3 };
  },
});

// ------------------------------------------------------------
// Commands (so multiplayer clients can use them too)
// ------------------------------------------------------------
Object.assign(COMMANDS, {
  formnation(c, a) {
    const def = FORMABLES.find(f => f.id === a.id);
    const s = def && formState(c, def);
    if (!s) return R(false, 'That nation can no longer be formed.');
    if (!s.eraOk) return R(false, `Needs the ${ERAS[def.era].name}.`);
    if (inWar(c.id)) return R(false, 'You cannot proclaim a new nation while at war.');
    if (s.prog < s.need) return R(false, `You need ${Math.round(s.need * 100)}% of the region (you hold ${Math.round(s.prog * 100)}%).`);
    formNation(c, def);
    return R(true, `You have proclaimed the ${s.name}!`);
  },
  spacestart(c) { const e = spaceStart(c); return e ? R(false, e) : R(true, `${SPACE_STAGES[spaceOf(c.id).cur].name} has begun.`); },
});

// ------------------------------------------------------------
// The Decisions panel
// ------------------------------------------------------------
ICONS.decisions = '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>';
PANEL_TITLES.decisions = 'Decisions';
PANELS.decisions = function (c) {
  const h = hx();
  const D = diffOf();
  let html = `<p class="muted">Difficulty: <b>${D.name}</b>${coalitionOf(c.id) ? ` · <span class="bad">a coalition of ${coalitionOf(c.id).members.length} nations stands against you</span>` : ''}</p>`;
  const spaceFirst = c.era >= 3;
  if (spaceFirst) html += spaceHtml(c);
  // formable nations: the ones you hold land in, unless the player asks to see them all
  const all = FORMABLES.map(def => formState(c, def)).filter(Boolean).sort((a, b) => (b.prog / b.need) - (a.prog / a.need));
  const forms = UI.formAll ? all : all.filter(s => s.own > 0);
  html += '<h4>Form a nation</h4>';
  if (!all.length) html += '<p class="muted">No nations can be formed on this map any more.</p>';
  else if (!forms.length) html += '<p class="muted">You hold no land in any region that can form a new nation. Conquer land to unite one.</p>';
  if (all.length > forms.length || UI.formAll) html += `<div class="btnrow"><button class="btn sm" data-act="formall">${UI.formAll ? 'Show only mine' : `Show all ${all.length} formable nations`}</button></div>`;
  for (const s of forms) {
    const pct = Math.min(100, s.prog / s.need * 100);
    html += `<div class="fm ${s.ready ? 'ready' : ''}"><div class="fm-h"><b>${esc(s.name)}</b><small>${s.own} of ${s.total} provinces · need ${Math.round(s.need * 100)}%${!s.eraOk ? ` · needs the ${ERAS[s.def.era].name}` : ''}</small></div>
      <span class="bar ${s.ready ? 'g' : 'y'}" style="--v:${pct.toFixed(0)}%"></span>
      <div class="btnrow"><button class="btn sm" data-act="frshow" data-id="${s.def.id}">Show region</button>${s.ready ? `<button class="btn sm primary" data-act="formnation" data-id="${s.def.id}">Proclaim the ${esc(s.name)}</button>` : ''}</div></div>`;
  }
  const formed = Object.entries(h.formed);
  if (formed.length) html += `<p class="muted">Already formed: ${formed.map(([id, f]) => { const d = FORMABLES.find(x => x.id === id); return `${esc(d && d.name || (C(f.cid) && C(f.cid).name) || id)} (${dateOf(f.day).y})`; }).join(', ')}</p>`;
  if (!spaceFirst) html += spaceHtml(c);
  // modifiers and history
  const mods = h.mods.filter(m => m.cid === c.id && m.until > G.day);
  if (mods.length) html += '<h4>Active effects</h4>' + mods.map(m => row(esc(m.name), `${m.k === 'stab' ? (m.v > 0 ? '+' : '') + m.v + ' stability' : (m.v > 0 ? '+' : '') + Math.round(m.v * 100) + '% ' + ({ research: 'research', production: 'factory output', money: 'income', build: 'construction' }[m.k] || m.k)}${m.until - G.day < YEARS(200) ? ` · ${Math.ceil((m.until - G.day) / 365)} yrs` : ''}`)).join('');
  if (h.log.length) html += '<h4>History</h4>' + h.log.slice(0, 8).map(e => row(esc(e.title), dateOf(e.day).y)).join('');
  if (statsFor(c.id)) html += `<div class="btnrow"><button class="btn sm" data-act="endstats">Your career statistics</button></div>`;
  return html;
};
function spaceHtml(c) {
  const h = hx(), S = spaceOf(c.id);
  let html = '<h4>Space program</h4>';
  if (c.era < 3 && !S.done) html += `<p class="muted">Rockets need the ${ERAS[3].name}. Most of the program needs the ${ERAS[4].name}. The first nation to found a colony on Mars wins a Space Victory.</p>`;
  else {
    html += '<p class="muted">The first nation to found a colony on Mars wins a Space Victory.</p><div class="space">' + SPACE_STAGES.map((st, i) => {
      const first = h.spaceFirst[st.id] != null ? C(h.spaceFirst[st.id]) : null;
      let state;
      if (i < S.done) state = '<b class="good">Done</b>';
      else if (i === S.cur) state = `<span class="bar g" style="--v:${Math.round((1 - S.left / st.days) * 100)}%"></span><small>${Math.max(0, Math.ceil(S.left / 30))} months left</small>`;
      else if (i === S.done && S.cur < 0) { const r = spaceCan(c); state = r.ok ? `<button class="btn sm primary" data-act="spacestart">Start <small>${fmt(r.cost)}</small></button>` : `<small class="muted">${esc(r.why)}</small>`; }
      else state = '<small class="muted">Locked</small>';
      return `<div class="sp-st ${i < S.done ? 'done' : ''}"><div><b>${i + 1}. ${st.name}</b><small>${st.reward}${first ? ` · first: ${esc(first.name)}` : ''}</small></div><div class="sp-s">${state}</div></div>`;
    }).join('') + '</div>';
  }
  return html;
}
Object.assign(ACT, {
  formall: () => { UI.formAll = !UI.formAll; renderPanel(true); },
  formnation: el => after(cmd('formnation', { id: el.dataset.id })),
  spacestart: () => after(cmd('spacestart', {})),
  frshow: el => {
    const def = FORMABLES.find(f => f.id === el.dataset.id), ids = def ? formRegion(def) : [];
    if (!ids.length) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const id of ids) { const p = G.provs[id]; x0 = Math.min(x0, p.cx); y0 = Math.min(y0, p.cy); x1 = Math.max(x1, p.cx); y1 = Math.max(y1, p.cy); }
    V.cx = (x0 + x1) / 2; V.cy = (y0 + y1) / 2;
    V.scale = Math.max(minScale(), Math.min(mapCv.clientWidth / (x1 - x0 + 60), mapCv.clientHeight / (y1 - y0 + 60)));
    UI.frHighlight = { ids: new Set(ids), until: performance.now() + 4000 };
    G.mapDirty = true; UI.lastMap = 0;
  },
  endstats: () => showEndScreen(G.player, 'stats'),
});

// ------------------------------------------------------------
// The end screen: victory, defeat, or a look at the career so far
// ------------------------------------------------------------
function showEndScreen(cid, kind) {
  const c = C(cid), st = statsFor(cid) || { since: 0, startName: c.name, battlesWon: 0, battlesLost: 0, warsWon: 0, warsLost: 0, gained: 0, lost: 0, nukes: 0, events: 0, formed: [], peak: c.nProv, line: [] };
  const years = Math.max(0, Math.round((G.day - st.since) / 365));
  const rankRows = typeof powerRanking === 'function' ? powerRanking().sort((a, b) => b.power - a.power) : [];
  const rank = rankRows.findIndex(r => r.c.id === cid) + 1;
  const title = { conquest: 'Conquest Victory', space: 'Space Victory', scenario: 'Scenario Complete', defeat: 'Your Nation Has Fallen', stats: 'Your Reign So Far' }[kind];
  const sub = { conquest: `${esc(c.name)} rules most of the world.`, space: `${esc(c.name)} has founded humanity's first colony on Mars.`, scenario: `${esc(c.name)} has achieved every goal of ${esc(typeof storyName === 'function' ? storyName() : 'the scenario')}.`, defeat: `${esc(c.name)} has been wiped from the map. History will remember you.`, stats: `${esc(c.name)}, ${dateStr(G.day)}` }[kind];
  // provinces over time
  const line = [...st.line, [G.day, c.alive ? c.nProv || 0 : 0]];
  const W = 460, Hh = 120, maxP = Math.max(1, ...line.map(p => p[1])), d0 = line[0][0], d1 = Math.max(d0 + 1, line[line.length - 1][0]);
  const pts = line.map(([d, n]) => `${((d - d0) / (d1 - d0) * (W - 10) + 5).toFixed(1)},${(Hh - 8 - n / maxP * (Hh - 30)).toFixed(1)}`).join(' ');
  const chart = `<svg class="es-chart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Provinces over time"><polyline points="5,${Hh - 8} ${pts} ${W - 5},${Hh - 8}" class="es-area"/><polyline points="${pts}" class="es-line"/><text x="6" y="12">${maxP} provinces</text><text x="6" y="${Hh - 1}">${dateOf(d0).y}</text><text x="${W - 6}" y="${Hh - 1}" text-anchor="end">${dateOf(d1).y}</text></svg>`;
  const cell = (k, v) => `<div class="es-c"><b>${v}</b><small>${k}</small></div>`;
  const html = `<div class="endscreen ${kind}"><div class="es-head">${flagImg(c, 72, 48)}<div><h3>${title}</h3><p>${sub}</p></div></div>
    <div class="es-grid">${cell('years played', years)}${cell('power rank', rank ? '#' + rank : '—')}${cell('provinces now', c.alive ? c.nProv || 0 : 0)}${cell('peak provinces', st.peak)}
    ${cell('battles won', st.battlesWon)}${cell('battles lost', st.battlesLost)}${cell('wars won', st.warsWon)}${cell('wars lost', st.warsLost)}
    ${cell('provinces conquered', st.gained)}${cell('provinces lost', st.lost)}${cell('nukes launched', st.nukes)}${cell('historic events', st.events)}</div>
    <h4>Your empire over time</h4>${chart}
    ${st.formed.length ? `<p>Nations proclaimed: <b>${st.formed.map(esc).join(', ')}</b></p>` : ''}
    <p class="muted">Started as ${esc(st.startName)} in ${dateOf(st.since).y}.</p></div>`;
  const buttons = kind === 'defeat' ? [{ label: 'Return to main menu', fn: () => toMenu() }]
    : kind === 'stats' ? [{ label: 'Close' }]
    : [{ label: 'Keep playing' }, { label: 'Return to main menu', fn: () => toMenu() }];
  modal(title, html, buttons, { wide: true, cls: 'es', noClose: kind === 'defeat' });
}
UIHooks.gameOver = () => showEndScreen(G.player, 'defeat');

// Highlight a formable's region for a few seconds after "Show region"
const _drawMap = drawMap;
drawMap = function (now) {
  _drawMap(now);
  const hl = UI.frHighlight;
  if (!hl) return;
  if (now > hl.until) { UI.frHighlight = null; return; }
  const ctx = mapCtx, a = 0.35 + 0.25 * Math.sin(now / 200);
  ctx.save();
  const s = V.scale * dpr;
  ctx.setTransform(s, 0, 0, s, mapCv.width / 2 - V.cx * s, mapCv.height / 2 - V.cy * s);
  ctx.globalAlpha = a; ctx.fillStyle = '#f0d26e';
  ctx.beginPath();
  for (const id of hl.ids) { const p = G.provs[id], r = Math.sqrt(p.area) * 0.62; ctx.moveTo(p.cx + r, p.cy); ctx.arc(p.cx, p.cy, r, 0, 7); }
  ctx.fill();
  ctx.restore();
};
