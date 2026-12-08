// ============================================================
// WAR OF NATIONS — politics: ideologies, elections, coups, revolutions and civil wars, breakaway
// nations, puppets and independence wars, embargoes and blockades, real-world resources, navies,
// story scenarios with goals, and achievements
// ============================================================
'use strict';

// This module's world state lives in G.pol (saved with the game and sent to multiplayer clients)
function polState() {
  if (!G.pol) G.pol = {};
  const P = G.pol;
  for (const [k, v] of [['embargo', []], ['elect', {}], ['ideoDay', {}], ['upheaval', {}], ['warned', {}], ['flags', {}], ['declared', {}], ['intercepts', {}], ['story', null]]) if (P[k] === undefined) P[k] = v;
  return P;
}
const polFlags = cid => { const F = polState().flags; return F[cid] || (F[cid] = {}); };
const polYear = () => dateOf(G.day).y;
const DEMOCRATIC = ['democracy', 'republic', 'constitutional', 'federation'];
const MONARCHIC = ['absolute', 'empire', 'constitutional', 'theocracy', 'tribal'];

// ------------------------------------------------------------
// Ideologies have real effects
// ------------------------------------------------------------
const IDEO_FX = {
  Traditionalist: { fx: { stab: 5, food: 0.05 }, text: '+5 stability, +5% food' },
  Liberal: { fx: { research: 0.1, trade: 0.2, stab: -2 }, text: '+10% research, +20% trade income, −2 stability' },
  Nationalist: { fx: { production: 0.08, pp: 0.2, trade: -0.1 }, text: '+8% factory output, +20% political power, −10% trade income' },
  Socialist: { fx: { production: 0.1, build: 0.1, money: -0.05 }, text: '+10% factory output, +10% construction, −5% income' },
  Autocratic: { fx: { pp: 0.3, stab: 3, research: -0.05 }, text: '+30% political power, +3 stability, −5% research' },
  Theocratic: { fx: { stab: 7, growth: 0.15, research: -0.1 }, text: '+7 stability, +15% population growth, −10% research' },
};
const IDEO_OPPOSITE = { Traditionalist: 'Liberal', Liberal: 'Nationalist', Nationalist: 'Socialist', Socialist: 'Nationalist', Autocratic: 'Liberal', Theocratic: 'Liberal' };
const _techBonusPol = techBonus;
techBonus = function (c) {
  const b = _techBonusPol(c);
  const I = IDEO_FX[c.ideology];
  if (I) for (const k in I.fx) b[k] = (b[k] || 0) + I.fx[k];
  if (G.pol && G.wars.length && blockadedBy(c) >= 0) b.money = (b.money || 0) - 0.1;
  return b;
};
// Changing ideology costs political power and stability, and only once a year
const IDEO_COST = { pp: 60, stab: 15 };
const _cmdIdeology = COMMANDS.ideology;
COMMANDS.ideology = function (c, a) {
  if (!IDEOLOGIES.includes(a.v) || a.v === c.ideology) return R(false, 'Choose a different ideology.');
  const last = polState().ideoDay[c.id];
  if (last != null && G.day - last < 365) return R(false, `Your people need time: you can change ideology again in ${365 - (G.day - last)} days.`);
  if (c.pp < IDEO_COST.pp) return R(false, `Changing ideology needs ${IDEO_COST.pp} political power.`);
  c.pp -= IDEO_COST.pp; c.stability = Math.max(0, c.stability - IDEO_COST.stab);
  polState().ideoDay[c.id] = G.day;
  _cmdIdeology(c, a);
  return R(true, `${c.name} is now ${a.v}. (−${IDEO_COST.pp} political power, −${IDEO_COST.stab} stability)`);
};

// ------------------------------------------------------------
// Elections, coups and revolutions
// ------------------------------------------------------------
function holdElection(c) {
  const keep = 0.45 + c.stability / 200 + (c.ai ? 0 : 0.1);
  const before = c.ideology;
  if (Math.random() > keep) {
    const parties = ['Liberal', 'Socialist', 'Nationalist', 'Traditionalist'].filter(x => x !== c.ideology);
    const w = parties.map(x => x === 'Nationalist' ? 1 + (60 - c.stability) / 25 : x === 'Socialist' && c.era >= 2 ? 1.3 : 1);
    let r = Math.random() * w.reduce((s, x) => s + Math.max(0.2, x), 0), i = 0;
    for (; i < w.length - 1; i++) { r -= Math.max(0.2, w[i]); if (r <= 0) break; }
    c.ideology = parties[i];
  }
  c.stability = Math.min(100, c.stability + (c.ideology === before ? 5 : 3));
  const changed = c.ideology !== before;
  if (isHuman(c.id)) popupFor(c.id, 'Election Results', changed
    ? `The voters have spoken: the ${c.ideology} party has won the election in ${c.name}. Your government now follows a ${c.ideology} course (${IDEO_FX[c.ideology].text}).`
    : `Your government has been re-elected. ${c.name} stays ${c.ideology}.`, null, false);
  if (changed && (isHuman(c.id) || strength(c.id) > strength(topPower()) * 0.25)) news('election', { cid: c.id, before, after: c.ideology });
}
const topPower = () => { let best = -1, bs = -1; for (const c of G.countries) if (c.alive) { const s = strength(c.id); if (s > bs) { bs = s; best = c.id; } } return best; };
function coup(c) {
  const old = c.gov, oldLeader = c.leader;
  c.gov = 'military'; c.ideology = 'Autocratic';
  c.leader = 'General ' + genName(Math.random);
  c.stability = Math.min(100, c.stability + 25);
  polState().upheaval[c.id] = G.day;
  polFlags(c.id).revolution = true;
  note('world', `Coup in ${c.name}: the army has overthrown ${oldLeader}.`, c.capital);
  news('coup', { cid: c.id, old, leader: c.leader });
  if (isHuman(c.id)) popupFor(c.id, 'Military Coup!', `Fed up with the chaos, the army has seized power in ${c.name}. ${oldLeader} is out. ${c.leader} now rules as head of a military government. Order is restored for now (+25 stability).`, null, true);
}
function revolution(c) {
  const old = c.gov, oldIdeo = c.ideology;
  if (MONARCHIC.includes(c.gov)) {
    const red = c.era >= 3 && Math.random() < 0.5;
    c.gov = red ? 'socialist' : 'republic'; c.ideology = red ? 'Socialist' : 'Liberal';
  } else { const red = Math.random() < 0.5; c.gov = red ? 'socialist' : 'military'; c.ideology = red ? 'Socialist' : 'Nationalist'; }
  c.leader = pick(Math.random, LEADER_FIRST) + ' ' + genName(Math.random);
  c.stability = 45; if (c.treasury > 0) c.treasury *= 0.7;
  for (const p of G.provs) if (p.owner === c.id) p.unrest = Math.max(0, (p.unrest || 0) - 35);
  polState().upheaval[c.id] = G.day;
  polFlags(c.id).revolution = true;
  note('world', `Revolution in ${c.name}! The ${GOVERNMENTS[old].name.toLowerCase()} has fallen.`, c.capital);
  news('revolution', { cid: c.id, old, oldIdeo });
  if (isHuman(c.id)) popupFor(c.id, 'Revolution!', `The people of ${c.name} have risen up and swept away the old order. ${c.name} is now a ${GOVERNMENTS[c.gov].name.toLowerCase()} following a ${c.ideology} course, led by ${c.leader}. The treasury was looted in the chaos (−30%), but the anger has calmed (stability 45).`, null, true);
}

// ------------------------------------------------------------
// Civil wars: an unstable country splits in two and fights until one side reunites it
// ------------------------------------------------------------
const inCivilWar = c => G.wars.some(w => w.reason === 'Civil War' && (w.att.includes(c.id) || w.def.includes(c.id)));
function civilWar(c) {
  const cap = G.provs[c.capital];
  const mine = G.provs.filter(p => p.owner === c.id && p.controller === c.id && p.id !== c.capital);
  if (!cap || mine.length < 6) return false;
  const dist = p => Math.hypot(p.cx - cap.cx, p.cy - cap.cy);
  const want = Math.round((mine.length + 1) * (0.32 + Math.random() * 0.13));
  // grow the rebel region from a far-off province; islands and enclaves cannot grow, so try the next one
  let take = [], inTake = new Set();
  for (const seed of [...mine].sort((a, b) => dist(b) - dist(a)).slice(0, 12)) {
    take = [seed]; inTake = new Set([seed.id]);
    for (let i = 0; i < take.length && take.length < want; i++) for (const n of take[i].neighbors) {
      const q = G.provs[n];
      if (take.length >= want) break;
      if (!inTake.has(n) && q.owner === c.id && q.controller === c.id && n !== c.capital) { inTake.add(n); take.push(q); }
    }
    if (take.length >= Math.max(3, want * 0.6)) break;
  }
  if (take.length < 3) return false;
  const ideo = IDEO_OPPOSITE[c.ideology] || 'Nationalist';
  const capR = take.reduce((b, p) => p.pop > b.pop ? p : b, take[0]);
  const col = c.color.map((v, i) => clamp(Math.round(v + (i === 0 ? 60 : -30)), 20, 235));
  const r = newCountry({ name: `${ideo} ${c.name}`, adj: c.adj, color: col, gov: ideo === 'Socialist' ? 'socialist' : ideo === 'Liberal' ? 'republic' : 'military', ideology: ideo, personality: 'expansionist', culture: c.culture, religion: c.religion, leader: pick(Math.random, LEADER_FIRST) + ' ' + genName(Math.random), capital: capR.id });
  const share = take.length / (mine.length + 1);
  r.techs = [...c.techs]; r.era = c.era; r.templates = []; setupTemplates(r); r.designs = c.designs.map(d => Object.assign({}, d));
  for (const k in c.equip) { const n = Math.floor((c.equip[k] || 0) * share); r.equip[k] = n; c.equip[k] -= n; }
  for (const k in c.stock) { const n = (c.stock[k] || 0) * share; r.stock[k] = n; c.stock[k] -= n; }
  if (c.treasury > 0) { r.treasury = c.treasury * share; c.treasury -= r.treasury; }
  r.manpower = Math.round((c.manpower || 0) * share); c.manpower -= r.manpower;
  r.stability = 55; r.civilOf = c.id; r.civilName = c.name; r.civilFlag = c.flag; r.civilColor = c.color;
  for (const p of take) { p.owner = p.controller = r.id; p.unrest = 0; p.core = [...new Set([...(p.core || []), r.id])]; markDirty(p); }
  for (const d of G.divs) if (d.owner === c.id && inTake.has(d.prov)) { d.owner = r.id; d.path = []; d.state = 'idle'; d.attacking = null; }
  if (!G.divs.some(d => d.owner === r.id) && r.templates[0]) for (let i = 0; i < 2; i++) spawnDivision(r, r.templates[0], pick(Math.random, take).id, 0.8);
  for (const o of G.countries) if (o.id !== r.id) G.diplo.rel[pairKey(r.id, o.id)] = o.id === c.id ? -100 : rel(c.id, o.id);
  c.stability = Math.min(100, c.stability + 15);
  r.wargoals.push(c.id);
  updateCountryAggregates();
  declareWar(r.id, c.id, 'Civil War', true);
  polState().upheaval[c.id] = G.day;
  note('world', `Civil war! ${r.name} has risen against the government of ${c.name}.`, capR.id);
  news('civilwar', { c: c.id, r: r.id, n: take.length });
  if (isHuman(c.id)) popupFor(c.id, 'Civil War!', `${c.name} has split in two. ${r.name} controls ${take.length} provinces, with part of the army and the treasury, and wants to overthrow you. Defeat them and the country is reunited. If they win, they take everything.`, null, true);
  G.mapDirty = true;
  return true;
}

// ------------------------------------------------------------
// Old nations break away from crumbling empires; subjects fight for independence
// ------------------------------------------------------------
function restoreNation(dc, ids, over) {
  const src = C(G.provs[ids[0]].owner) || G.countries.find(x => x.alive);
  ids.sort((a, b) => G.provs[b].pop - G.provs[a].pop);
  dc.alive = true; dc.capital = ids[0];
  for (const id of ids) { const p = G.provs[id]; p.owner = p.controller = dc.id; p.siege = null; markDirty(p); for (const d of G.divs) if (d.prov === id && d.owner !== dc.id) sendHome(d); }
  dc.techs = [...src.techs]; dc.era = countryEra(dc); dc.templates = []; setupTemplates(dc); dc.designs = src.designs.map(d => Object.assign({}, d));
  dc.treasury = 200 * (1 + dc.era); dc.manpower = 15000; dc.stability = 55; dc.warEx = 0; dc.wargoals = []; dc.justifying = null; dc.ai = true;
  Object.assign(dc.equip, { arms: 600 * (1 + dc.era * 0.5), artillery: 40, support: 10, ships: 0 });
  for (const r of RESOURCES) if (dc.stock[r] == null || dc.stock[r] < 0) dc.stock[r] = 0;
  dc.overlord = over != null ? over : -1;
  for (const o of G.countries) if (o.id !== dc.id && G.diplo.rel[pairKey(dc.id, o.id)] == null) G.diplo.rel[pairKey(dc.id, o.id)] = 0;
  updateCountryAggregates();
  if (dc.templates[0]) for (let i = 0; i < 1 + Math.floor(ids.length / 3); i++) spawnDivision(dc, dc.templates[0], ids[i % ids.length], 0.8);
  return dc;
}
// dead nations whose core provinces this country holds: [{ dc, ids }]
function lostNations(c) {
  const by = new Map();
  for (const p of G.provs) {
    if (p.owner !== c.id || p.id === c.capital) continue;
    for (const k of p.core || []) { if (k === c.id) continue; const dc = C(k); if (!dc || dc.alive) continue; if (!by.has(k)) by.set(k, []); by.get(k).push(p.id); }
  }
  return [...by].map(([k, ids]) => ({ dc: C(k), ids })).sort((a, b) => b.ids.length - a.ids.length);
}
function breakaway(c) {
  const L = lostNations(c).filter(x => x.ids.length >= 2 && x.ids.length < c.nProv * 0.5)[0];
  if (!L) return false;
  const dc = restoreNation(L.dc, L.ids, -1);
  G.diplo.rel[pairKey(dc.id, c.id)] = -70;
  dc.wargoals.push(c.id);
  declareWar(dc.id, c.id, 'Independence', true);
  polState().upheaval[c.id] = G.day;
  note('world', `${dc.name} has declared independence from ${c.name}!`, dc.capital);
  news('breakaway', { c: c.id, r: dc.id, n: L.ids.length });
  if (isHuman(c.id)) popupFor(c.id, 'Independence Movement', `With ${c.name} in turmoil, ${dc.name} has risen again and declared independence, taking ${L.ids.length} provinces. Crush them, or let them go.`, null, true);
  return true;
}
function subjectRevolt(s) {
  const over = s.overlord;
  if (over < 0 || !C(over).alive) return false;
  s.overlord = -1;
  s.wargoals.push(over);
  relAdd(s.id, over, -40);
  declareWar(s.id, over, 'Independence', true);
  note('world', `${s.name} has declared independence from ${C(over).name}!`, s.capital);
  news('independence', { s: s.id, over });
  if (isHuman(over)) popupFor(over, 'Subject Revolts', `${s.name} has thrown off your rule and declared independence. Win the war to make them your subject again.`, null, true);
  return true;
}

// ------------------------------------------------------------
// Monthly politics for every nation
// ------------------------------------------------------------
// How close a nation is to upheaval: low stability and a hated war both push it towards the edge
function upheavalScore(c) { return (35 - c.stability) + Math.max(0, (c.warEx || 0) - 30) * 0.4; }
const riskLevel = c => { const u = upheavalScore(c); return u > 12 ? 'high' : u > 0 ? 'warn' : null; };
function tickPolitics(c) {
  const P = polState();
  if (c.micro) return;
  const dem = DEMOCRATIC.includes(c.gov);
  const last = P.upheaval[c.id] != null ? P.upheaval[c.id] : -99999;
  if (dem) {
    if (P.elect[c.id] == null) P.elect[c.id] = G.day - Math.floor(Math.random() * 1400);
    if (G.day - P.elect[c.id] >= 1460) { P.elect[c.id] = G.day; holdElection(c); }
  }
  if (G.day < 240) return;
  // warn a human player in time
  if (isHuman(c.id) && upheavalScore(c) > 0 && G.day - (P.warned[c.id] || -9999) > 365) {
    P.warned[c.id] = G.day;
    popupFor(c.id, 'The Country Is Restless', `Stability in ${c.name} has fallen to ${Math.round(c.stability)}. At this level, especially during an unpopular war, the army may stage a coup${dem ? '' : ' or the people may rise in revolution'}, and a large country can fall into civil war. Raise stability with laws, a government change, peace or a victory.`, null, false);
  }
  if (G.day - last < 1095) return;
  const u = upheavalScore(c);
  if (u > 0) {
    if (c.nProv >= 10 && !inCivilWar(c) && u > 6 && Math.random() < 0.0025 * u) { civilWar(c); return; }
    if (!dem && c.gov !== 'military' && Math.random() < 0.004 * u) { coup(c); return; }
    if (u > 8 && c.nProv >= 3 && Math.random() < 0.003 * u) { revolution(c); return; }
    if (c.nProv >= 15 && Math.random() < 0.003 * u) { breakaway(c); return; }
  }
  if (c.ai && c.overlord >= 0 && !inWar(c.id) && rel(c.id, c.overlord) < 10 && strength(c.id) > strength(c.overlord) * 0.45 && Math.random() < 0.04) subjectRevolt(c);
}

// ------------------------------------------------------------
// Peace: AI victors also make puppets; civil and independence wars end decisively
// ------------------------------------------------------------
autoPeace = function (w, winnerSide) {
  if (!G.wars.includes(w)) return;
  const winners = winnerSide === 'att' ? w.att : w.def, losers = winnerSide === 'att' ? w.def : w.att;
  const transfers = reachableTransfers(winners, G.provs.filter(p => losers.includes(p.owner) && winners.includes(p.controller)));
  const lostBy = {}; for (const t of transfers) { const o = G.provs[t.prov].owner; lostBy[o] = (lostBy[o] || 0) + 1; }
  const puppets = [], lead = C(winners[0]);
  if (!['Civil War', 'Rebellion', 'Independence'].includes(w.reason) && lead && lead.alive && !lead.micro && lead.overlord < 0) for (const l of losers) {
    const L = C(l);
    if (!L.alive || L.micro || L.overlord >= 0 || !w.cap.includes(l) || isHuman(l)) continue;
    const keep = G.provs.filter(p => p.owner === l).length - (lostBy[l] || 0);
    if (keep >= 3 && Math.random() < 0.35) puppets.push({ sub: l, over: lead.id });
  }
  makePeace(w, { transfers, reparations: [], puppets });
  for (const h of losers) if (isHuman(h)) popupFor(h, 'Defeat', `${C(winners[0]).name} has imposed peace. You lost ${lostBy[h] || 0} provinces.`, null, true);
};
const _makePeacePol = makePeace;
makePeace = function (w, terms) {
  terms = terms || {};
  const capSide = w.att.length && w.att.every(x => w.cap.includes(x)) ? 'att' : w.def.length && w.def.every(x => w.cap.includes(x)) ? 'def' : null;
  let civil = null;
  if (w.reason === 'Civil War' && capSide) {
    // the losing half of the country is absorbed by the winning half
    const faction = w.att[0], gov = w.def[0];
    const loser = capSide === 'att' ? faction : gov, winner = capSide === 'att' ? gov : faction;
    terms.transfers = G.provs.filter(p => p.owner === loser).map(p => ({ prov: p.id, to: winner }));
    civil = { faction, gov, winner, loser };
  }
  if (w.reason === 'Independence' && capSide === 'att') {
    const rebel = w.att[0], over = w.def[0];
    if (C(over) && C(over).alive) { terms.transfers = (terms.transfers || []).filter(t => G.provs[t.prov].owner !== rebel); terms.puppets = [...(terms.puppets || []), { sub: rebel, over }]; }
  }
  const involved = [...new Set([...w.att, ...w.def])];
  const r = _makePeacePol(w, terms);
  if (civil) {
    const win = C(civil.winner), orig = C(civil.gov);
    if (civil.winner === civil.faction && win.alive && win.civilName) {
      // the rebels take over the whole country and its name
      win.name = win.civilName; if (win.civilFlag) win.flag = win.civilFlag; if (win.civilColor) win.color = win.civilColor;
      if (orig) orig.name = orig.name + ' (old regime)';
      G.mapDirty = true; if (typeof labelsKey !== 'undefined') labelsKey = '';
    }
    if (isHuman(civil.winner)) polFlags(civil.winner).civilWon = true;
    news('reunified', { cid: civil.winner, rebels: civil.winner === civil.faction });
  }
  if (w.reason === 'Independence' && capSide === 'def') { const rebel = w.att[0]; if (isHuman(rebel) && C(rebel).alive) polFlags(rebel).indepWon = true; }
  if (involved.length >= 6 && !civil) news('conference', { names: involved.map(x => C(x) && C(x).name).filter(Boolean), lead: w.att.concat(w.def).find(x => C(x) && C(x).alive), wname: w.name });
  return r;
};
// track wars a player starts (the Peacekeeper achievement)
const _declareWarPol = declareWar;
declareWar = function (a, b, reason, silent) {
  const r = _declareWarPol(a, b, reason, silent);
  if (!r && G.pol && isHuman(a)) polState().declared[a] = G.day;
  return r;
};

// ------------------------------------------------------------
// Diplomacy: trade embargoes and demanding subjugation
// ------------------------------------------------------------
Object.assign(DIPLO_ACTIONS, { embargo: { name: 'Trade embargo', pp: 10 }, vassal: { name: 'Demand subjugation', pp: 80 } });
const embargoing = (a, b) => polState().embargo.some(e => e.a === a && e.b === b);
const _diploActionPol = diploAction;
diploAction = function (a, t, action, extra) {
  const ca = C(a), ct = t >= 0 ? C(t) : null;
  if (action === 'embargo' && ct) {
    const P = polState();
    if (embargoing(a, t)) { P.embargo = P.embargo.filter(e => !(e.a === a && e.b === t)); relAdd(a, t, 10); note('diplo', `${ca.name} has lifted its trade embargo on ${ct.name}.`, ct.capital, [a, t]); return { ok: true, msg: `Embargo on ${ct.name} lifted.` }; }
    if (ca.pp < 10) return { ok: false, msg: 'Needs 10 political power.' };
    ca.pp -= 10; P.embargo.push({ a, b: t, since: G.day });
    removeTreaty('trade', a, t); relAdd(a, t, -20);
    note('diplo', `${ca.name} has placed a trade embargo on ${ct.name}.`, ct.capital, [a, t]);
    if (isHuman(t)) popupFor(t, 'Trade Embargo', `${ca.name} has placed a trade embargo on ${ct.name}. Our imports will cost more until it is lifted.`, null, false);
    return { ok: true, msg: `Embargo placed on ${ct.name}. Their imports now cost more. Use it again to lift it.` };
  }
  if (action === 'vassal' && ct) {
    if (ct.overlord >= 0) return { ok: false, msg: `${ct.name} is already someone's subject.` };
    if (ca.overlord >= 0) return { ok: false, msg: 'A subject cannot take subjects of its own.' };
    if (atWar(a, t)) return { ok: false, msg: 'You are at war.' };
    if (ca.pp < 80) return { ok: false, msg: 'Needs 80 political power.' };
    ca.pp -= 80;
    const ratio = sideStrength(t) / Math.max(1, strength(a));
    if (ct.ai && (ratio > 0.3 || rel(t, a) < -30)) { relAdd(a, t, -25); return { ok: false, msg: `${ct.name} refused. "We are not afraid of you."` }; }
    if (!ct.ai) return { ok: false, msg: 'Another player has to agree to that in person.' };
    ct.overlord = a; relAdd(a, t, -10);
    note('world', `${ct.name} has submitted to ${ca.name} and become its subject.`, ct.capital);
    news('vassal', { s: t, over: a });
    return { ok: true, msg: `${ct.name} has become your subject. They pay you 15% of their income and join your wars.` };
  }
  return _diploActionPol(a, t, action, extra);
};
const _diploTipPol = diploTip;
diploTip = k => ({ embargo: 'Cut off all trade with them, or lift an embargo you placed. Each embargo makes their imports more expensive.', vassal: 'Make a much weaker nation your subject: they pay you 15% of their income and fight in your wars.' }[k] || _diploTipPol(k));

// ------------------------------------------------------------
// Navies, blockades and convoy interception
// ------------------------------------------------------------
const NAVAL_POWERS = /^(United Kingdom|England|Angevin|Empire of Japan|Japan|United States|Netherlands|United Kingdom of Netherlands|Spain|Portugal|Kingdom of Portugal|Venice|Denmark|Denmark-Norway|France|Kingdom of France|Ottoman Empire|Italy|Germany|German Empire|USSR|Russia|Russian Empire|China)$/;
const navyPower = c => c ? (c.equip.ships || 0) * (1 + (c.era || 0) * 0.5) : 0;
const coastCount = c => (c._provs || []).filter(p => p.coastal).length;
function navyGoal(c) { return Math.round(6 + Math.min(40, coastCount(c)) * 0.3 + (c.era || 0) * 1.5 + (NAVAL_POWERS.test(c.name) ? 8 : 0)); }
const _blk = new Map();
function blockadedBy(c) {
  const hit = _blk.get(c.id);
  if (hit && hit.d === G.day) return hit.v;
  let v = -1;
  if (coastCount(c)) {
    const mine = navyPower(c);
    for (const w of G.wars) {
      const foes = w.att.includes(c.id) ? w.def : w.def.includes(c.id) ? w.att : null;
      if (!foes) continue;
      for (const f of foes) { const n = navyPower(C(f)); if (n >= 6 && n > mine * 1.5 + 3) { v = f; break; } }
      if (v >= 0) break;
    }
  }
  _blk.set(c.id, { d: G.day, v });
  return v;
}
const _imx = new Map();
function importMul(c) {
  const hit = _imx.get(c.id);
  if (hit && hit.d === G.day) return hit.v;
  let m = 1;
  if (G.pol && G.pol.embargo.length) { let n = 0; for (const e of G.pol.embargo) if (e.b === c.id && C(e.a).alive) n += strength(e.a) > strength(c.id) ? 2 : 1; m += Math.min(6, n) * 0.08; }
  if (blockadedBy(c) >= 0) m += 0.35;
  _imx.set(c.id, { d: G.day, v: m });
  return m;
}
// called when a division finishes a sea crossing; true = it was turned back
function seaInterdict(d, from, to) {
  const c = C(d.owner), mine = navyPower(c);
  let foe = -1, fp = 0;
  for (const w of G.wars) {
    const foes = w.att.includes(c.id) ? w.def : w.def.includes(c.id) ? w.att : null;
    if (!foes) continue;
    for (const x of foes) { const n = navyPower(C(x)); if (n > fp) { fp = n; foe = x; } }
  }
  if (foe < 0 || fp < 3) return false;
  const chance = clamp((fp - mine) / (fp + mine + 4), 0, 0.85) * 0.55;
  if (Math.random() >= chance) return false;
  d.str = Math.max(0.05, d.str * (0.55 + Math.random() * 0.2)); d.org *= 0.4;
  d.path = []; d.prog = 0; d.state = 'idle'; d.attacking = null;
  if (Math.random() < 0.5) c.equip.ships = Math.max(0, (c.equip.ships || 0) - 1);
  const P = polState(); P.intercepts[foe] = (P.intercepts[foe] || 0) + 1;
  noteFor(c.id, 'war', `The ${C(foe).adj} navy intercepted ${d.name} on its way to ${to.name}. The battered troops turned back to ${from.name}.`, from.id);
  noteFor(foe, 'war', `Our navy intercepted an ${c.adj} troop convoy bound for ${to.name}.`, to.id);
  return true;
}

// ------------------------------------------------------------
// Real-world resources: oil fields, rubber, coal, iron and bauxite where they really are
// ------------------------------------------------------------
// [resource, lon, lat, lon radius, lat radius, richness 1-3]
const REAL_DEPOSITS = [
  ['oil', 49, 27, 6, 5, 3], ['oil', 44, 35, 2.5, 2, 3], ['oil', 49.8, 40.4, 2, 1.5, 3], ['oil', -99, 31, 4, 3, 3], ['oil', -97.5, 35.5, 2, 1.5, 2], ['oil', -119, 35.5, 1.5, 1.5, 2],
  ['oil', -66, 9, 4, 2, 3], ['oil', 26, 45, 1.5, 1, 2], ['oil', 19, 28, 5, 3, 3], ['oil', 6, 30, 4, 3, 2], ['oil', 6, 5, 2, 1.5, 2], ['oil', 72, 61, 8, 4, 3], ['oil', 52, 54, 4, 3, 2],
  ['oil', 116, 0, 4, 3, 2], ['oil', -114, 55, 4, 3, 2], ['oil', -93, 19, 3, 2, 2], ['oil', 53, 46, 4, 2, 2], ['oil', -150, 70, 4, 1.5, 2], ['oil', 124, 46, 2, 2, 2], ['oil', 13, 38.5, 4, 1, 0],
  ['rubber', 102, 4, 3, 3, 3], ['rubber', 100, 0, 3, 4, 2], ['rubber', 114, 1, 4, 3, 2], ['rubber', 106, 12, 3, 3, 2], ['rubber', 80.7, 7.5, 1, 1, 2], ['rubber', 22, -1, 7, 5, 2],
  ['rubber', -62, -5, 10, 6, 2], ['rubber', -9.5, 6.5, 1.5, 1.5, 2],
  ['coal', 7.3, 51.4, 1.2, 0.8, 3], ['coal', 18.5, 50.3, 1.5, 1, 3], ['coal', 38, 48, 2, 1, 3], ['coal', -2.5, 53.5, 1.5, 1.5, 3], ['coal', -81, 38.5, 3, 3, 3], ['coal', 112.5, 37.5, 3, 3, 3],
  ['coal', 87, 54, 3, 2, 3], ['coal', 86, 23.5, 2, 1.5, 2], ['coal', 151, -33, 2, 2, 2], ['coal', 4, 50.5, 1.5, 0.7, 2], ['coal', 29, -26, 2, 2, 2], ['coal', 73, 50, 3, 2, 2],
  ['iron', 6, 49.2, 1, 0.8, 3], ['iron', 20.2, 67.8, 2, 1, 3], ['iron', 33.4, 47.9, 1.5, 1, 3], ['iron', 59, 53.4, 2, 2, 3], ['iron', -92.5, 47.5, 2, 1, 3], ['iron', 118, -22, 3, 2, 3],
  ['iron', -44, -20, 3, 2, 3], ['iron', -3, 43.2, 1, 0.6, 2], ['iron', 123, 41, 2, 2, 2], ['iron', 37, 51, 2, 1.5, 2],
  ['aluminum', -77.3, 18.1, 1, 0.5, 3], ['aluminum', -12, 10.5, 2, 2, 3], ['aluminum', -56, 5, 3, 2, 2], ['aluminum', 17.5, 47, 1, 0.7, 2], ['aluminum', 6, 43.5, 1, 0.6, 2],
  ['aluminum', 142, -13, 2, 2, 3], ['aluminum', 16.5, 43.5, 1.5, 1, 2],
];
function applyRealDeposits() {
  const R = G.geo && G.geo.real; if (!R) return;
  const rng = mulberry32(G.seed * 31 + 5);
  const world = G.mapType === 'world', minRx = world ? 3.3 : 0.9, minRy = world ? 2.5 : 0.7;
  for (const p of G.provs) {
    const [lon, lat] = R.proj.inv(p.cx, p.cy);
    // fictional maps scatter oil, rubber and bauxite at random; on a real map only a little of that stays
    if (p.dep.oil && rng() < 0.85) p.dep.oil = 0;
    if (p.dep.rubber && rng() < 0.7) p.dep.rubber = 0;
    if (p.dep.aluminum && rng() < 0.7) p.dep.aluminum = 0;
    for (const [res, lo, la, rx, ry, lvl] of REAL_DEPOSITS) {
      if (!lvl) continue;
      const dx = (lon - lo) / Math.max(rx, minRx), dy = (lat - la) / Math.max(ry, minRy), d = dx * dx + dy * dy;
      if (d <= 1) p.dep[res] = Math.max(p.dep[res] || 0, d < 0.35 ? lvl : Math.max(1, lvl - 1));
    }
  }
}
const MICRO_GOV = { 'San Marino': ['republic', 'Traditionalist'], Vatican: ['theocracy', 'Theocratic'], Monaco: ['constitutional', 'Liberal'], Liechtenstein: ['constitutional', 'Traditionalist'], Andorra: ['constitutional', 'Traditionalist'] };
const _realCountriesPol = realCountries;
realCountries = function (rng, era) {
  _realCountriesPol(rng, era);
  for (const c of G.countries) { const m = MICRO_GOV[c.name]; if (m) { c.micro = true; c.gov = m[0]; c.ideology = m[1]; c.personality = 'neutral'; } }
  applyRealDeposits();
};
const _buildWorldPol = buildWorld;
buildWorld = function (params) {
  G.pol = null;
  const r = _buildWorldPol(params);
  polState();
  // starting fleets: coastal nations have one, the great sea powers a large one
  for (const c of G.countries) {
    if (!c.alive) continue;
    const coast = G.provs.filter(p => p.owner === c.id && p.coastal).length;
    if (!coast || c.micro) { c.equip.ships = 0; continue; }
    c.equip.ships = Math.round((2 + Math.min(30, coast) * 0.25) * (NAVAL_POWERS.test(c.name) ? 2.5 : 1));
  }
  return r;
};

// ------------------------------------------------------------
// Story scenarios with goals
// ------------------------------------------------------------
const CITY = {
  Paris: [2.35, 48.86], London: [-0.13, 51.5], Moscow: [37.62, 55.75], Berlin: [13.4, 52.52], Rome: [12.6, 41.85], Tokyo: [139.69, 35.69], Warsaw: [21.01, 52.23], Vienna: [16.37, 48.21],
  'St Petersburg': [30.3, 59.94], Constantinople: [28.98, 41.01], Belgrade: [20.46, 44.79], Cairo: [31.24, 30.04], Nanjing: [118.8, 32.06], Madrid: [-3.7, 40.42], Venice: [12.33, 45.44],
  Washington: [-77.04, 38.9], Prague: [14.42, 50.08], Budapest: [19.04, 47.5], Lisbon: [-9.14, 38.72], Naples: [14.25, 40.85],
};
const take = (city, of) => ({ t: 'take', city, of });
const hold = (city, of, year) => ({ t: 'hold', city, of, year });
const survive = year => ({ t: 'survive', year });
const STORIES = [
  {
    id: 'ww2', name: 'The Second World War', year: 1939, map: 'world', borders: '1938', era: 3, seed: 1939,
    text: 'September 1939. Germany invades Poland, and Britain and France keep their promise to defend it. Japan is already deep in a war with China. Lead any nation and rewrite the war.',
    suggest: ['Germany', 'United Kingdom', 'France', 'USSR', 'United States', 'Poland', 'Italy', 'Empire of Japan'],
    setup(N) {
      const ger = N('Germany'), pol = N('Poland'), uk = N('United Kingdom'), fr = N('France'), it = N('Italy'), jp = N('Empire of Japan'), ch = N('Chinese warlords');
      storyAlly(uk, fr); storyAlly(uk, pol); storyAlly(fr, pol); storyAlly(ger, it); storyAlly(ger, jp);
      storyBoost(ger, 1.6, 4); storyBoost(jp, 1.3, 2);
      storyGov(ger, 'military', 'Nationalist'); storyGov(it, 'military', 'Nationalist'); storyGov(jp, 'empire', 'Nationalist'); storyGov(N('USSR'), 'socialist', 'Socialist'); storyGov(uk, 'constitutional', 'Liberal'); storyGov(fr, 'democracy', 'Liberal'); storyGov(N('United States'), 'democracy', 'Liberal');
      storyWar(jp, ch, 'Invasion of China'); storyWar(ger, pol, 'Invasion of Poland');
    },
    goals: {
      Germany: [take('Warsaw', 'Poland'), take('Paris', 'France'), take('London', 'United Kingdom'), take('Moscow', 'USSR')],
      'United Kingdom': [hold('London', 'United Kingdom', 1945), take('Berlin', 'Germany'), take('Rome', 'Italy')],
      France: [hold('Paris', 'France', 1945), take('Berlin', 'Germany')],
      USSR: [hold('Moscow', 'USSR', 1945), take('Berlin', 'Germany')],
      'United States': [take('Berlin', 'Germany'), take('Tokyo', 'Empire of Japan')],
      Poland: [hold('Warsaw', 'Poland', 1942)],
      Italy: [take('Paris', 'France'), take('Cairo', 'Egypt')],
      'Empire of Japan': [take('Nanjing', 'Chinese warlords'), hold('Tokyo', 'Empire of Japan', 1946)],
      default: [survive(1946)],
    },
  },
  {
    id: 'ww1', name: 'The Great War', year: 1914, map: 'europe', borders: '1880', era: 3, seed: 1914,
    text: 'Summer 1914. Austria-Hungary attacks Serbia, Russia mobilises to protect it, and Germany strikes at both Russia and France. Europe\'s alliances drag everyone in.',
    suggest: ['Germany', 'France', 'United Kingdom', 'Russian Empire', 'Austria-Hungary', 'Ottoman Empire', 'Serbia', 'Italy'],
    setup(N) {
      const ger = N('Germany'), ah = N('Austria-Hungary'), ott = N('Ottoman Empire'), ru = N('Russian Empire'), fr = N('France'), uk = N('United Kingdom'), se = N('Serbia'), mo = N('Montenegro'), be = N('Belgium');
      storyGov(ger, 'empire', 'Nationalist'); storyGov(ah, 'empire', 'Traditionalist'); storyGov(ott, 'empire', 'Theocratic'); storyGov(ru, 'absolute', 'Traditionalist'); storyGov(fr, 'republic', 'Liberal'); storyGov(uk, 'constitutional', 'Liberal');
      storyAlly(ger, ah); storyAlly(ger, ott); storyAlly(ru, fr); storyAlly(fr, uk); storyAlly(ru, se); storyAlly(se, mo); storyAlly(uk, be);
      storyWar(ah, se, 'July Crisis'); storyWar(ger, ru, 'Mobilisation'); storyWar(ger, fr, 'The Schlieffen Plan'); storyWar(ger, be, 'Invasion of Belgium');
    },
    goals: {
      Germany: [take('Paris', 'France'), take('St Petersburg', 'Russian Empire')],
      'Austria-Hungary': [take('Belgrade', 'Serbia'), hold('Vienna', 'Austria-Hungary', 1919)],
      'Ottoman Empire': [hold('Constantinople', 'Ottoman Empire', 1919)],
      France: [hold('Paris', 'France', 1918), take('Berlin', 'Germany')],
      'United Kingdom': [take('Berlin', 'Germany'), take('Constantinople', 'Ottoman Empire')],
      'Russian Empire': [take('Berlin', 'Germany'), take('Vienna', 'Austria-Hungary')],
      Serbia: [hold('Belgrade', 'Serbia', 1918), take('Budapest', 'Austria-Hungary')],
      default: [survive(1919)],
    },
  },
  {
    id: 'napoleon', name: 'The Napoleonic Wars', year: 1805, map: 'europe', borders: '1815', era: 2, seed: 1805,
    text: '1805. France\'s Grande Armée faces a coalition of Britain, Austria, Russia and Prussia. Can France dominate the continent, or will the coalition march on Paris?',
    suggest: ['France', 'United Kingdom', 'Austrian Empire', 'Russian Empire', 'Prussia', 'Spain', 'Bavaria'],
    setup(N) {
      const fr = N('France'), uk = N('United Kingdom'), au = N('Austrian Empire'), ru = N('Russian Empire'), pr = N('Prussia'), ba = N('Bavaria');
      storyAlly(uk, au); storyAlly(au, ru); storyAlly(ru, pr); storyAlly(uk, pr); storyAlly(au, pr); storyAlly(fr, ba);
      storyBoost(fr, 2, 6); storyGov(fr, 'empire', 'Nationalist'); storyGov(uk, 'constitutional', 'Traditionalist'); for (const x of [au, ru, pr]) storyGov(x, 'absolute', 'Traditionalist');
      storyWar(fr, au, 'War of the Third Coalition');
    },
    goals: {
      France: [take('Vienna', 'Austrian Empire'), take('Berlin', 'Prussia'), take('Moscow', 'Russian Empire'), take('London', 'United Kingdom')],
      'United Kingdom': [hold('London', 'United Kingdom', 1815), take('Paris', 'France')],
      'Austrian Empire': [take('Paris', 'France')], 'Russian Empire': [take('Paris', 'France')], Prussia: [take('Paris', 'France')],
      default: [survive(1815)],
    },
  },
  {
    id: 'crusade', name: 'The Fourth Crusade', year: 1202, map: 'europe', borders: '1200', era: 0, seed: 1202,
    text: '1202. A crusader army gathered by France has fallen into debt to Venice, and the Venetians point it at the richest city in Christendom: Constantinople.',
    suggest: ['Venice', 'France', 'Byzantine Empire', 'Hungary', 'Angevin Empire'],
    setup(N) {
      const ve = N('Venice'), fr = N('France'), by = N('Byzantine Empire');
      storyGov(ve, 'citystate', 'Traditionalist'); storyGov(by, 'empire', 'Theocratic'); storyGov(fr, 'absolute', 'Theocratic');
      storyAlly(ve, fr); storyBoost(ve, 2.5, 4); storyBoost(fr, 1.3, 3); if (ve) ve.equip.ships = Math.max(ve.equip.ships || 0, 20);
      storyWar(ve, by, 'The Fourth Crusade');
    },
    goals: {
      Venice: [take('Constantinople', 'Byzantine Empire'), hold('Venice', 'Venice', 1215)],
      France: [take('Constantinople', 'Byzantine Empire')],
      'Byzantine Empire': [hold('Constantinople', 'Byzantine Empire', 1210)],
      default: [survive(1215)],
    },
  },
];
const storyDef = () => { const s = G.pol && G.pol.story; return s ? STORIES.find(x => x.id === s.id) : null; };
function storyName() { const d = storyDef(); return d ? d.name : 'the scenario'; }
function storyGov(c, gov, ideo) { if (c && GOVERNMENTS[gov]) { c.gov = gov; c.ideology = ideo; } }
function storyAlly(a, b) { if (a && b && a.alive && b.alive) addTreaty('alliance', a.id, b.id); }
function storyWar(a, b, reason) { if (a && b && a.alive && b.alive && !atWar(a.id, b.id)) { a.wargoals.push(b.id); declareWar(a.id, b.id, reason, true); } }
function storyBoost(c, k, divs) {
  if (!c) return;
  for (const e in c.equip) c.equip[e] = Math.round((c.equip[e] || 0) * k);
  c.treasury *= k;
  const tpl = c.templates[c.templates.length - 1];
  if (tpl) for (let i = 0; i < divs; i++) spawnDivision(c, tpl, c.capital, 1);
}
function cityProv(lon, lat, owner) {
  const R = G.geo.real; if (!R) return null;
  const [x, y] = R.proj.fwd(lon, lat);
  const ok = p => p && (!owner || p.owner === owner.id) && !(C(p.owner) && C(p.owner).micro);
  const hit = G.geo.cellProv[Math.round(y) * MW + Math.round(x)];
  if (hit >= 0 && ok(G.provs[hit])) return G.provs[hit];
  let best = null, bd = 1e9;
  for (const p of G.provs) { if (!ok(p)) continue; const d = (p.cx - x) ** 2 + (p.cy - y) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}
function startStory(s, difficulty) {
  loading('Setting the stage…', () => {
    buildWorld({ seed: s.seed, mapType: s.map, era: s.era, borders: s.borders, difficulty: difficulty || 'normal', nCountries: 18 });
    G.startYear = s.year;
    const P = polState();
    P.story = { id: s.id, cities: {}, done: {} };
    const N = name => G.countries.find(c => c.alive && c.name === name) || null;
    s.setup(N);
    // pin every goal city to a province now, before borders move
    for (const list of Object.values(s.goals)) for (const g of list) if (g.city && P.story.cities[g.city + '|' + g.of] == null) {
      const p = cityProv(CITY[g.city][0], CITY[g.city][1], N(g.of));
      if (p) { P.story.cities[g.city + '|' + g.of] = p.id; p.name = g.city; }
    }
    updateCountryAggregates();
    afterGenerate('play');
  });
}
function storyGoals(c) {
  const s = storyDef(); if (!s || !c) return [];
  const list = s.goals[c.name] || s.goals[c.civilName] || s.goals.default;
  const P = G.pol.story, done = P.done[c.id] || (P.done[c.id] = []);
  return list.map((g, i) => {
    const pid = g.city ? P.cities[g.city + '|' + g.of] : null, p = pid != null ? G.provs[pid] : null;
    let ok = false, text = '';
    if (g.t === 'take') { text = `Capture ${g.city}`; ok = done[i] || (p && (p.controller === c.id || (C(p.controller) && C(p.controller).overlord === c.id))); }
    else if (g.t === 'hold') { text = `Still hold ${g.city} in ${g.year}`; ok = !!(p && polYear() >= g.year && p.owner === c.id && p.controller === c.id); }
    else if (g.t === 'survive') { text = `Survive until ${g.year}`; ok = polYear() >= g.year && c.alive; }
    if (ok && g.t === 'take') done[i] = true;
    if (!p && g.city) { text += ' (not on this map)'; ok = true; }
    return { text, ok: !!ok };
  });
}
function tickStory() {
  const s = storyDef(); if (!s) return;
  for (const c of G.countries) {
    if (!c.alive || !isHuman(c.id) || (G.hist && G.hist.victory && G.hist.victory[c.id])) continue;
    const goals = storyGoals(c);
    if (goals.length && goals.every(g => g.ok)) { polFlags(c.id).storyWon = true; victory(c.id, 'scenario'); }
  }
}
function showStoryIntro(cid) {
  const s = storyDef(), c = C(cid); if (!s || !c) return;
  const goals = storyGoals(c);
  popupFor(cid, s.name, `${s.text}\n\nYour goals as ${c.name}:\n${goals.map(g => '• ' + g.text).join('\n')}\n\nComplete them all to win. You can follow your progress in the Politics tab.`, null, true);
}

// ------------------------------------------------------------
// Achievements (kept in this browser across games)
// ------------------------------------------------------------
const MICRO_NAMES = ['San Marino', 'Vatican', 'Monaco', 'Liechtenstein', 'Andorra', 'Luxembourg', 'Malta'];
const stOf = c => (typeof statsFor === 'function' ? statsFor(c.id) : null) || {};
const ACHIEVEMENTS = [
  { id: 'firstwin', name: 'First Blood', desc: 'Win a war.', ok: c => stOf(c).warsWon >= 1 },
  { id: 'p50', name: 'Regional Power', desc: 'Own 50 provinces.', ok: c => c.nProv >= 50 },
  { id: 'p150', name: 'Great Empire', desc: 'Own 150 provinces.', ok: c => c.nProv >= 150 },
  { id: 'form', name: 'Nation Builder', desc: 'Proclaim a new nation.', ok: c => (stOf(c).formed || []).length >= 1 },
  { id: 'rome', name: 'Rome Reborn', desc: 'Proclaim the Roman Empire.', ok: c => (stOf(c).formed || []).some(n => /Roman/.test(n)) },
  { id: 'germany', name: 'Blood and Iron', desc: 'Proclaim the German Empire.', ok: c => (stOf(c).formed || []).some(n => /German Empire/.test(n)) },
  { id: 'micro', name: 'Tiny but Mighty', desc: 'Start as a microstate such as San Marino or the Vatican and own 10 provinces.', ok: c => MICRO_NAMES.includes(stOf(c).startName) && c.nProv >= 10 },
  { id: 'swiss', name: 'Neutral Ground', desc: 'Play 50 years as Switzerland without losing a province.', ok: c => c.name === 'Switzerland' && stOf(c).startName === 'Switzerland' && G.day - (stOf(c).since || 0) >= 50 * 365 && !stOf(c).lost },
  { id: 'peace', name: 'Peacekeeper', desc: 'Go 50 years without declaring a war.', ok: c => G.day - Math.max(stOf(c).since || 0, G.pol.declared[c.id] != null ? G.pol.declared[c.id] : -1e9) >= 50 * 365 },
  { id: 'mars2000', name: 'Ahead of Its Time', desc: 'Found a colony on Mars before the year 2000.', ok: c => G.hist && G.hist.space && G.hist.space[c.id] && G.hist.space[c.id].done >= 5 && polYear() < 2000 },
  { id: 'space', name: 'To the Stars', desc: 'Win a Space Victory.', ok: c => G.hist && G.hist.victory[c.id] === 'space' },
  { id: 'conquest', name: 'World Domination', desc: 'Win a Conquest Victory.', ok: c => G.hist && G.hist.victory[c.id] === 'conquest' },
  { id: 'hard', name: 'Against All Odds', desc: 'Win any victory on Hard.', ok: c => G.hist && G.hist.victory[c.id] && G.hist.difficulty === 'hard' },
  { id: 'story', name: 'History Rewritten', desc: 'Complete a story scenario.', ok: c => polFlags(c.id).storyWon },
  { id: 'nuke', name: 'Destroyer of Cities', desc: 'Launch a nuclear weapon.', ok: c => stOf(c).nukes >= 1 },
  { id: 'civil', name: 'House Divided', desc: 'Win a civil war.', ok: c => polFlags(c.id).civilWon },
  { id: 'revo', name: 'The Old Order Falls', desc: 'Live through a revolution or a coup.', ok: c => polFlags(c.id).revolution },
  { id: 'liberate', name: 'Liberator', desc: 'Release a nation as your subject.', ok: c => polFlags(c.id).liberated },
  { id: 'puppets', name: 'Puppet Master', desc: 'Have 5 subjects at the same time.', ok: c => G.countries.filter(s => s.alive && s.overlord === c.id).length >= 5 },
  { id: 'indep', name: 'Breaking the Chains', desc: 'Win a war of independence against your overlord.', ok: c => polFlags(c.id).indepWon },
  { id: 'admiral', name: 'Rule the Waves', desc: 'Intercept 5 enemy troop convoys at sea.', ok: c => (G.pol.intercepts[c.id] || 0) >= 5 },
  { id: 'trader', name: 'Merchant Prince', desc: 'Have 6 trade agreements at once.', ok: c => G.diplo.treaties.filter(t => t.type === 'trade' && (t.a === c.id || t.b === c.id)).length >= 6 },
  { id: 'coalition', name: 'Unstoppable', desc: 'Survive a coalition against you for 5 years.', ok: c => { const f = polFlags(c.id); return f.coalSince != null && G.day - f.coalSince >= 5 * 365; } },
];
function achLoad() { try { return JSON.parse(storageGet('won_ach') || '{}') || {}; } catch (e) { return {}; } }
function achUnlock(a, c) {
  const all = achLoad();
  if (all[a.id]) return;
  all[a.id] = { date: dateStr(G.day), as: c.name, at: Date.now() };
  storageSet('won_ach', JSON.stringify(all));
  if (typeof toast === 'function') toast(`🏆 Achievement unlocked: ${a.name}`, 'good');
  noteFor(c.id, 'event', `Achievement unlocked: ${a.name}. ${a.desc}`);
}
function tickAchievements() {
  const c = C(G.player);
  if (!c || !c.alive || c.ai) return;
  const f = polFlags(c.id);
  const coal = G.hist && G.hist.coalition && G.hist.coalition[c.id];
  if (coal && f.coalSince == null) f.coalSince = G.day; else if (!coal) f.coalSince = null;
  const got = achLoad();
  for (const a of ACHIEVEMENTS) { if (got[a.id]) continue; let ok = false; try { ok = a.ok(c); } catch (e) { ok = false; } if (ok) achUnlock(a, c); }
}
function achHtml() {
  const got = achLoad(), n = ACHIEVEMENTS.filter(a => got[a.id]).length;
  return `<p class="muted">${n} of ${ACHIEVEMENTS.length} unlocked. Achievements are saved in this browser and carry over between games.</p><div class="ach-grid">${[...ACHIEVEMENTS].sort((x, y) => (got[y.id] ? 1 : 0) - (got[x.id] ? 1 : 0)).map(a => {
    const g = got[a.id];
    return `<div class="ach ${g ? 'on' : ''}"><b>${g ? '🏆' : '🔒'} ${esc(a.name)}</b><small>${esc(a.desc)}</small>${g ? `<small class="good">${esc(g.as)}, ${esc(g.date)}</small>` : ''}</div>`;
  }).join('')}</div>`;
}

// ------------------------------------------------------------
// AI embargoes and the monthly driver
// ------------------------------------------------------------
function tickEmbargoAI() {
  const P = polState();
  P.embargo = P.embargo.filter(e => C(e.a) && C(e.a).alive && C(e.b) && C(e.b).alive);
  for (const c of G.countries) {
    if (!c.alive || !c.ai || c.micro) continue;
    for (const e of P.embargo.filter(x => x.a === c.id)) if (rel(c.id, e.b) > -10 && Math.random() < 0.1) diploAction(c.id, e.b, 'embargo', {});
    if (Math.random() < 0.02) {
      const t = G.countries.find(o => o.alive && o.id !== c.id && !atWar(c.id, o.id) && rel(c.id, o.id) < -60 && !embargoing(c.id, o.id));
      if (t && c.pp >= 10) diploAction(c.id, t.id, 'embargo', {});
    }
  }
}
function politicsMonthly() {
  polState();
  for (const c of [...G.countries]) { if (!c.alive || !c.nProv) continue; try { tickPolitics(c); } catch (e) { console.warn('politics', e); } }
  try { tickEmbargoAI(); } catch (e) { console.warn('embargo', e); }
  try { tickStory(); } catch (e) { console.warn('story', e); }
  try { tickAchievements(); } catch (e) { console.warn('achievements', e); }
}
const _historyMonthlyPol = historyMonthly;
historyMonthly = function () { _historyMonthlyPol(); politicsMonthly(); };

// ------------------------------------------------------------
// World press
// ------------------------------------------------------------
Object.assign(NEWS_WRITERS, {
  civilwar({ c, r, n }) { const a = C(c), b = C(r); return { h: `CIVIL WAR IN ${a.name.toUpperCase()}`, s: `${b.name} seizes ${n} provinces`, b: `${a.name} has torn itself apart. Rebels calling themselves ${b.name} have taken ${n} provinces and much of the army, and they are marching on the capital. Foreign governments are deciding which side to back.`, p: b.capital, c: [c, r], i: 2 }; },
  reunified({ cid, rebels }) { const a = C(cid); return { h: rebels ? `REBELS TRIUMPH IN ${a.name.toUpperCase()}` : `${a.name.toUpperCase()} REUNITED`, s: rebels ? 'The old government has fallen' : 'The civil war is over', b: rebels ? `The rebel army has won the civil war and taken over the whole of ${a.name}. ${a.leader} now governs from ${G.provs[a.capital] ? G.provs[a.capital].name : 'the capital'}.` : `Government troops have crushed the rebellion. ${a.name} is whole again.`, p: a.capital, c: [cid], i: 2 }; },
  coup({ cid, leader }) { const a = C(cid); return { h: `ARMY SEIZES POWER IN ${a.name.toUpperCase()}`, s: `${leader} takes control`, b: `Tanks and soldiers surrounded the government buildings of ${a.name} overnight. ${leader} has declared a military government and promised to restore order.`, p: a.capital, c: [cid], i: 2 }; },
  revolution({ cid, old }) { const a = C(cid); return { h: `REVOLUTION IN ${a.name.toUpperCase()}`, s: `The ${GOVERNMENTS[old].name.toLowerCase()} falls`, b: `Crowds have stormed the halls of power in ${a.name}. The country is now a ${GOVERNMENTS[a.gov].name.toLowerCase()} following a ${a.ideology} course under ${a.leader}.`, p: a.capital, c: [cid], i: 2 }; },
  election({ cid, before, after }) { const a = C(cid); return { h: `${after.toUpperCase()} VICTORY IN ${a.name.toUpperCase()}`, s: 'Voters change course', b: `The ${after} party has won the election in ${a.name}, ending ${before} rule. The new government promises big changes.`, p: a.capital, c: [cid], i: 1 }; },
  breakaway({ c, r, n }) { const a = C(c), b = C(r); return { h: `${b.name.toUpperCase()} RISES AGAIN`, s: `Breaking away from ${a.name}`, b: `${b.name} has declared independence from ${a.name}, taking ${n} provinces. Its soldiers are digging in for the war to come.`, p: b.capital, c: [r, c], i: 2 }; },
  independence({ s, over }) { const a = C(s), b = C(over); return { h: `${a.name.toUpperCase()} DECLARES INDEPENDENCE`, s: `Revolt against ${b.name}`, b: `${a.name} has thrown off the rule of ${b.name} and declared itself free. War has begun.`, p: a.capital, c: [s, over], i: 2 }; },
  vassal({ s, over }) { const a = C(s), b = C(over); return { h: `${a.name.toUpperCase()} SUBMITS TO ${b.name.toUpperCase()}`, s: 'A new subject state', b: `Without a shot being fired, ${a.name} has accepted the overlordship of ${b.name}.`, p: a.capital, c: [over, s], i: 1 }; },
  conference({ names, lead, wname }) { const L = C(lead); const city = L && G.provs[L.capital] ? G.provs[L.capital].name : 'the capital'; return { h: `THE TREATY OF ${city.toUpperCase()}`, s: `${names.length} nations sign the peace`, b: `Delegates from ${names.slice(0, 6).join(', ')}${names.length > 6 ? ' and others' : ''} have signed the treaty that ends the ${wname}. The map of the world has been redrawn.`, p: L ? L.capital : null, c: [lead], i: 2 }; },
});

// ------------------------------------------------------------
// Commands (multiplayer-safe)
// ------------------------------------------------------------
Object.assign(COMMANDS, {
  releasepuppet(c, a) {
    const L = lostNations(c).find(x => x.dc.id === a.id);
    if (!L) return R(false, 'That nation cannot be released.');
    if (inWar(c.id)) return R(false, 'You cannot release nations while at war.');
    const dc = restoreNation(L.dc, L.ids, c.id);
    relAdd(dc.id, c.id, 60);
    polFlags(c.id).liberated = true;
    note('world', `${c.name} has restored ${dc.name} as its subject.`, dc.capital);
    news('vassal', { s: dc.id, over: c.id });
    return R(true, `${dc.name} has been restored as your subject. It pays you 15% of its income and fights in your wars.`);
  },
  independence(c) {
    if (c.overlord < 0) return R(false, 'You are not anyone\'s subject.');
    if (inWar(c.id)) return R(false, 'Finish your current war first.');
    const over = C(c.overlord);
    subjectRevolt(c);
    return R(true, `You have declared independence from ${over.name}. Win the war to stay free.`);
  },
});

// ------------------------------------------------------------
// The Politics panel and the Achievements panel
// ------------------------------------------------------------
ICONS.politics = '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2.5 10h19L12 3z"/>';
ICONS.achievements = '<path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6v4H9z"/>';
PANEL_TITLES.politics = 'Politics';
PANEL_TITLES.achievements = 'Achievements';
const riskTag = (on, lvl) => on ? `<b class="${lvl === 'high' ? 'bad' : 'warn'}">${lvl === 'high' ? 'High' : 'Possible'}</b>` : '<b class="good">None</b>';
PANELS.politics = function (c) {
  const P = polState();
  let html = '';
  // scenario goals
  const s = storyDef();
  if (s) {
    const goals = storyGoals(c);
    html += `<h4>${esc(s.name)}</h4>` + goals.map(g => `<div class="row"><span>${g.ok ? '✅' : '⬜'} ${esc(g.text)}</span></div>`).join('');
  }
  // government
  const I = IDEO_FX[c.ideology];
  html += `<h4>Government</h4>${row('Government', esc(GOVERNMENTS[c.gov] ? GOVERNMENTS[c.gov].name : c.gov))}${row('Leader', esc(c.leader || '—'))}${row('Ideology', esc(c.ideology))}`;
  if (I) html += `<p class="muted">${esc(I.text)}</p>`;
  if (DEMOCRATIC.includes(c.gov) && P.elect[c.id] != null) html += row('Next election', dateStr(P.elect[c.id] + 1460));
  const lastI = P.ideoDay[c.id], wait = lastI != null ? Math.max(0, 365 - (G.day - lastI)) : 0;
  html += `<p class="muted">Change course: costs ${IDEO_COST.pp} political power and ${IDEO_COST.stab} stability${wait ? `. Possible again in ${wait} days` : ''}.</p><div class="btnrow wrap">${IDEOLOGIES.filter(x => x !== c.ideology).map(x => `<button class="btn sm" data-act="setideo" data-id="${x}" data-tip="${esc(IDEO_FX[x].text)}" ${wait || c.pp < IDEO_COST.pp ? 'disabled' : ''}>${x}</button>`).join('')}</div>`;
  // stability and its dangers
  const st = Math.round(c.stability), dem = DEMOCRATIC.includes(c.gov), u = upheavalScore(c), lv = riskLevel(c);
  html += `<h4>Stability ${st}${c.warEx > 30 ? ` · war weariness ${Math.round(c.warEx)}` : ''}</h4>${row('Coup', riskTag(lv && !dem && c.gov !== 'military', lv))}${row('Revolution', riskTag(u > 8 && c.nProv >= 3, lv))}${row('Civil war', riskTag(u > 6 && c.nProv >= 10, lv))}${row('Breakaway nations', riskTag(lv && c.nProv >= 15 && lostNations(c).some(x => x.ids.length >= 2), lv))}
    <p class="muted">Trouble starts when stability falls below 35, sooner during a long, unpopular war.</p>`;
  const inner = G.wars.filter(w => ['Rebellion', 'Civil War', 'Independence'].includes(w.reason) && (w.att.includes(c.id) || w.def.includes(c.id)));
  if (inner.length) html += inner.map(w => row(esc(w.reason), esc((w.att.includes(c.id) ? w.def : w.att).map(x => C(x).name).join(', ')))).join('');
  // subjects and overlord
  html += '<h4>Subjects</h4>';
  if (c.overlord >= 0) html += `${row('Your overlord', esc(C(c.overlord).name))}<p class="muted">You pay them 15% of your income and must join their wars.</p><div class="btnrow"><button class="btn sm danger" data-act="indep">Declare independence</button></div>`;
  const subs = G.countries.filter(x => x.alive && x.overlord === c.id);
  html += subs.length ? subs.map(x => row(esc(x.name), `${x.nProv} provinces`)).join('') + '<p class="muted">Subjects pay you 15% of their income and join your wars. Annex one from the Diplomacy tab.</p>' : '<p class="muted">You have no subjects. Win a war and make the loser your puppet at the peace conference, demand subjugation from a much weaker nation in Diplomacy, or restore a lost nation below.</p>';
  const lost = lostNations(c).slice(0, 6);
  if (lost.length && c.overlord < 0) html += '<p class="muted">Nations you could restore as your subject (from their old core provinces):</p>' + lost.map(L => `<div class="row"><span>${esc(L.dc.name)} <small>${L.ids.length} provinces</small></span><button class="btn sm" data-act="relpup" data-id="${L.dc.id}">Restore</button></div>`).join('');
  // trade
  const tr = G.diplo.treaties.filter(t => t.type === 'trade' && (t.a === c.id || t.b === c.id)).length;
  const against = P.embargo.filter(e => e.b === c.id), mine = P.embargo.filter(e => e.a === c.id), blk = blockadedBy(c), im = importMul(c);
  html += `<h4>Trade</h4>${row('Trade agreements', tr)}${row('Import prices', im > 1.001 ? `<b class="bad">+${Math.round((im - 1) * 100)}%</b>` : 'normal')}`;
  if (against.length) html += row('Embargoed by', esc(against.map(e => C(e.a).name).join(', ')));
  if (blk >= 0) html += row('Naval blockade', `<b class="bad">by ${esc(C(blk).name)}</b>`);
  if (mine.length) html += mine.map(e => `<div class="row"><span>Your embargo on ${esc(C(e.b).name)}</span><button class="btn sm" data-act="unembargo" data-id="${e.b}">Lift</button></div>`).join('');
  html += '<p class="muted">Place or lift embargoes from the Diplomacy tab. Each embargo against a nation raises its import prices.</p>';
  // resources
  const dep = { oil: 0, rubber: 0, coal: 0, iron: 0, aluminum: 0 };
  for (const p of c._provs || []) for (const k in dep) if (p.dep[k]) dep[k]++;
  html += `<h4>Strategic resources</h4>${Object.entries(dep).map(([k, n]) => row(k[0].toUpperCase() + k.slice(1), n ? `${n} province${n > 1 ? 's' : ''}` : '<span class="muted">none — must import</span>')).join('')}<p class="muted">Use the Resources map mode to find oil fields, rubber plantations and mines worth conquering.</p>`;
  // navy
  let foeN = 0, foeName = '';
  for (const w of G.wars) { const foes = w.att.includes(c.id) ? w.def : w.def.includes(c.id) ? w.att : []; for (const f of foes) { const n = navyPower(C(f)); if (n > foeN) { foeN = n; foeName = C(f).name; } } }
  html += `<h4>Navy</h4>${row('Warships', c.equip.ships || 0)}${row('Naval strength', Math.round(navyPower(c)))}${foeN ? row('Strongest enemy fleet', `${esc(foeName)} (${Math.round(foeN)})`) : ''}
    <p class="muted">A stronger navy can intercept enemy troop convoys and blockade enemy coasts (higher import prices, −10% income). Build warships in Production; you need a port and a shipyard.</p>`;
  return html;
};
PANELS.achievements = () => achHtml();
Object.assign(ACT, {
  setideo: el => after(cmd('ideology', { v: el.dataset.id })),
  indep: () => after(cmd('independence', {})),
  relpup: el => after(cmd('releasepuppet', { id: +el.dataset.id })),
  unembargo: el => after(cmd('diplo', { t: +el.dataset.id, action: 'embargo' })),
});

// ------------------------------------------------------------
// Menus: story scenarios on the scenario screen, achievements on the main menu
// ------------------------------------------------------------
openScenarios = function () {
  const idx = saveIndex();
  const m = modal('Load scenario', `<h4>Story scenarios <small class="muted">with goals to complete</small></h4>
    <label class="inl">Difficulty <select id="st-diff"><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select></label>
    <div class="scn">${STORIES.map((s, i) => `<button class="scard story" data-story="${i}"><b>${s.name}</b><small>${s.year} · ${ERAS[s.era].name} · ${REAL_MAPS[s.map].name}</small><span>${s.text}</span></button>`).join('')}</div>
    <h4>Historical-style maps</h4><div class="scn">${SCENARIOS.map((s, i) => `<button class="scard" data-scn="${i}"><b>${s.name}</b><small>${ERAS[s.era].name} · ${s.n ? s.n + ' nations · ' : ''}${s.mapType}</small><span>${s.text}</span></button>`).join('')}</div>
    <p class="muted">Scenarios on the Europe and World maps use real country borders.</p>
    <h4>Saved games & custom scenarios</h4>${idx.length ? idx.map(x => `<div class="row"><span>${esc(x.label)} <small>${x.editor ? 'Custom scenario' : esc(x.country)} · ${esc(x.date)}</small></span><span><button class="btn sm" data-ld="${esc(x.slot)}">Load</button> <button class="btn sm danger" data-del="${esc(x.slot)}">Delete</button></span></div>`).join('') : '<p class="muted">No saves yet.</p>'}
    <div class="btnrow"><button class="btn" id="sc-imp">Import save text</button></div>`, [{ label: 'Close' }], { wide: true });
  m.querySelectorAll('[data-story]').forEach(b => b.onclick = () => { const s = STORIES[+b.dataset.story], d = m.querySelector('#st-diff').value; m.close(); startStory(s, d); });
  m.querySelectorAll('[data-scn]').forEach(b => b.onclick = () => { const s = SCENARIOS[+b.dataset.scn]; m.close(); setupDialog('play', { seed: s.seed, mapType: s.mapType, n: s.n || 18, era: s.era, borders: s.borders }); });
  m.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { m.close(); loadAndStart(b.dataset.ld); });
  m.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { storageDel('cop_save_' + b.dataset.del); storageSet('cop_saves', JSON.stringify(saveIndex().filter(x => x.slot !== b.dataset.del))); m.close(); openScenarios(); });
  m.querySelector('#sc-imp').onclick = () => { m.close(); importSave(); };
};
ACT2.achievements = () => modal('Achievements', achHtml(), [{ label: 'Close' }], { wide: true });
const _showMenuPol = showMenu;
showMenu = function () {
  _showMenuPol();
  const s = document.querySelector('#menu [data-act2="settings"]');
  if (s && !document.querySelector('#menu [data-act2="achievements"]')) s.insertAdjacentHTML('beforebegin', '<button class="mbtn" data-act2="achievements">Achievements</button>');
};
// the pick screen suggests the scenario's main nations
const _renderPickPol = renderPick;
renderPick = function () {
  _renderPickPol();
  const s = storyDef();
  if (!s || !UI.pick || UI.pick.kind !== 'choose') return;
  const opts = s.suggest.map(n => G.countries.find(c => c.alive && c.name === n)).filter(Boolean);
  $('#pickui').insertAdjacentHTML('beforeend', `<h4>${esc(s.name)}, ${s.year}</h4><p class="muted">${esc(s.text)}</p><div class="btnrow wrap">${opts.map(c => `<button class="btn sm" data-act2="playas" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>`);
};
const _startGamePol = startGame;
startGame = function (cid, quiet) {
  const r = _startGamePol(cid, quiet);
  if (storyDef() && !quiet && G.day < 5) showStoryIntro(cid);
  return r;
};
