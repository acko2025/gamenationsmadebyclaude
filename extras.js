// ============================================================
// WAR OF NATIONS — extras: rulers with traits, heirs and famous generals; spies; faith and culture
// (conversion, schisms, holy wars, assimilation); a world council (League of Nations / UN); wonders;
// harsh winters and monsoons; a timelapse replay; a guided tutorial; four more story scenarios
// ============================================================
'use strict';

// This module's world state lives in G.ext (saved with the game and sent to multiplayer clients)
function ex() {
  if (!G.ext) G.ext = {};
  const E = G.ext;
  const def = { lead: {}, gens: [], spy: {}, un: null, won: {}, wb: {}, tl: [], rels: [], cpol: {}, flags: {}, tut: null, schism: null, winter: {} };
  for (const k in def) if (E[k] === undefined) E[k] = def[k];
  return E;
}
const exFlags = cid => { const F = ex().flags; return F[cid] || (F[cid] = {}); };
const exYear = () => dateOf(G.day).y;
const exRand = a => a[Math.floor(Math.random() * a.length)];
const lonLat = p => (G.geo && G.geo.real ? G.geo.real.proj.inv(p.cx, p.cy) : [p.cx / MW * 360 - 180, 90 - p.cy / MH * 180]);

// ------------------------------------------------------------
// 1. Rulers: traits, ageing, death and succession, heirs. Famous generals lead divisions.
// ------------------------------------------------------------
const TRAITS = {
  general: { name: 'Brilliant General', mil: 0.12, text: '+12% army combat' },
  cautious: { name: 'Cautious', mil: 0.06, fx: { stab: 2 }, text: '+6% army combat, +2 stability' },
  warmonger: { name: 'Warmonger', mil: 0.1, fx: { stab: -3 }, text: '+10% army combat, −3 stability' },
  reformer: { name: 'Reformer', fx: { research: 0.12 }, text: '+12% research' },
  builder: { name: 'Builder', fx: { build: 0.15 }, text: '+15% construction speed' },
  merchant: { name: 'Merchant', fx: { trade: 0.2, money: 0.04 }, text: '+20% trade income, +4% income' },
  industrialist: { name: 'Industrialist', fx: { production: 0.1 }, text: '+10% factory output' },
  beloved: { name: 'Beloved', fx: { stab: 6 }, text: '+6 stability' },
  pious: { name: 'Pious', fx: { stab: 3 }, conv: 2, text: '+3 stability, conversion twice as fast' },
  spymaster: { name: 'Spymaster', spy: 0.18, text: '+18% spy success, harder to spy on' },
  diplomat: { name: 'Diplomat', fx: { pp: 0.2 }, text: '+20% political power, more council votes' },
  tyrant: { name: 'Tyrant', fx: { pp: 0.25, stab: -5 }, text: '+25% political power, −5 stability' },
  corrupt: { name: 'Corrupt', bad: true, fx: { money: -0.1, stab: -2 }, text: '−10% income, −2 stability' },
  incompetent: { name: 'Incompetent', bad: true, fx: { research: -0.08, production: -0.05 }, text: '−8% research, −5% factory output' },
  frail: { name: 'Frail', bad: true, life: -15, text: 'Poor health: may die young' },
  hardy: { name: 'Hardy', life: 12, text: 'Robust health: lives longer' },
};
const GOOD_TRAITS = Object.keys(TRAITS).filter(k => !TRAITS[k].bad), BAD_TRAITS = Object.keys(TRAITS).filter(k => TRAITS[k].bad);
function rollTraits(n) {
  const out = [];
  while (out.length < (n || 2)) { const k = Math.random() < 0.28 ? exRand(BAD_TRAITS) : exRand(GOOD_TRAITS); if (!out.includes(k) && !(k === 'frail' && out.includes('hardy')) && !(k === 'hardy' && out.includes('frail'))) out.push(k); }
  return out;
}
const randomName = () => pick(Math.random, LEADER_FIRST) + ' ' + genName(Math.random);
// historical rulers set when a game starts in their time
const HIST_RULERS = [
  ['France', 1799, 1815, 'Napoleon Bonaparte', 36, ['general', 'reformer']],
  ['United Kingdom', 1800, 1815, 'George III', 67, ['pious', 'frail']],
  ['Russian Empire', 1801, 1825, 'Alexander I', 28, ['diplomat', 'cautious']],
  ['Austrian Empire', 1792, 1835, 'Francis I', 37, ['cautious', 'pious']],
  ['Prussia', 1797, 1840, 'Frederick William III', 35, ['cautious', 'pious']],
  ['Mongol Empire', 1206, 1227, 'Genghis Khan', 44, ['general', 'tyrant']],
  ['Sweden', 1611, 1632, 'Gustavus Adolphus', 23, ['general', 'reformer']],
  ['Austria', 1618, 1637, 'Ferdinand II', 40, ['pious', 'cautious']],
  ['Western Roman Empire', 395, 423, 'Honorius', 21, ['incompetent', 'cautious']],
  ['Eastern Roman Empire', 395, 407, 'Arcadius', 29, ['pious', 'incompetent']],
  ['Eastern Roman Empire', 408, 450, 'Theodosius II', 7, ['pious', 'builder']],
  ['Visigoths', 395, 410, 'Alaric', 36, ['general', 'warmonger']],
  ['Huns', 400, 412, 'Uldin', 40, ['warmonger', 'hardy']],
  ['Vandals', 406, 428, 'Gunderic', 27, ['warmonger', 'hardy']],
  ['United States', 1961, 1963, 'John F. Kennedy', 45, ['beloved', 'diplomat']],
  ['USSR', 1958, 1964, 'Nikita Khrushchev', 68, ['reformer', 'warmonger']],
  ['Cuba', 1959, 2008, 'Fidel Castro', 36, ['hardy', 'tyrant']],
  ['Venice', 1192, 1205, 'Enrico Dandolo', 95, ['merchant', 'general']],
];
const FAMOUS_GENERALS = [
  ['France', 1795, 1815, [['Louis-Nicolas Davout', 5], ['Michel Ney', 4], ['Joachim Murat', 4]]],
  ['United Kingdom', 1800, 1815, [['Duke of Wellington', 5], ['John Moore', 3]]],
  ['Russian Empire', 1800, 1815, [['Mikhail Kutuzov', 5], ['Pyotr Bagration', 4]]],
  ['Prussia', 1800, 1815, [['Gebhard von Blücher', 4], ['August von Gneisenau', 4]]],
  ['Austrian Empire', 1800, 1815, [['Archduke Charles', 4]]],
  ['Germany', 1900, 1919, [['Paul von Hindenburg', 4], ['Erich Ludendorff', 4]]],
  ['France', 1900, 1919, [['Ferdinand Foch', 4], ['Joseph Joffre', 3]]],
  ['United Kingdom', 1900, 1919, [['Douglas Haig', 3], ['Edmund Allenby', 4]]],
  ['Russian Empire', 1900, 1919, [['Aleksei Brusilov', 4]]],
  ['Ottoman Empire', 1900, 1919, [['Mustafa Kemal', 4]]],
  ['Germany', 1930, 1945, [['Erich von Manstein', 5], ['Heinz Guderian', 4], ['Erwin Rommel', 4]]],
  ['USSR', 1930, 1945, [['Georgy Zhukov', 5], ['Konstantin Rokossovsky', 4]]],
  ['United Kingdom', 1930, 1945, [['Bernard Montgomery', 4], ['William Slim', 4]]],
  ['United States', 1930, 1945, [['Dwight D. Eisenhower', 4], ['George S. Patton', 4], ['Douglas MacArthur', 4]]],
  ['France', 1930, 1945, [['Charles de Gaulle', 3]]],
  ['Empire of Japan', 1930, 1945, [['Tomoyuki Yamashita', 4]]],
  ['Finland', 1930, 1945, [['Carl Gustaf Mannerheim', 5]]],
  ['Sweden', 1600, 1660, [['Lennart Torstensson', 4], ['Johan Banér', 4]]],
  ['Austria', 1600, 1660, [['Albrecht von Wallenstein', 5], ['Count of Tilly', 4]]],
  ['Mongol Empire', 1150, 1300, [['Subutai', 5], ['Jebe', 4], ['Muqali', 4]]],
  ['Western Roman Empire', 380, 476, [['Flavius Stilicho', 5], ['Flavius Constantius', 4]]],
  ['Eastern Roman Empire', 380, 476, [['Flavius Anthemius', 3]]],
  ['USSR', 1950, 1991, [['Vasily Chuikov', 3]]],
  ['United States', 1950, 1991, [['Matthew Ridgway', 3]]],
];
function makeRuler(name, age, traits) { return { name, age0: age, since: G.day, traits: traits || rollTraits(2), reigns: 0 }; }
function makeHeir() { return { name: randomName(), age0: 4 + Math.floor(Math.random() * 20), since: G.day, traits: rollTraits(2) }; }
const ageOf = L => Math.floor(L.age0 + (G.day - L.since) / 365);
function ensureLeader(c) {
  const E = ex();
  let L = E.lead[c.id];
  if (!L) {
    const y = exYear();
    const H = G.day < 40 && HIST_RULERS.find(h => h[0] === c.name && y >= h[1] && y <= h[2]);
    L = E.lead[c.id] = H ? makeRuler(H[3], H[4], H[5]) : makeRuler(c.leader && c.leader !== 'Unknown' ? c.leader : randomName(), 30 + Math.floor(Math.random() * 30));
    if (MONARCHIC.includes(c.gov)) L.heir = makeHeir();
    c.leader = L.name;
  } else if (c.leader !== L.name) {
    // replaced by a coup, revolution or civil war elsewhere
    const army = c.gov === 'military';
    E.lead[c.id] = L = makeRuler(c.leader, 40 + Math.floor(Math.random() * 20), army ? ['general', exRand(GOOD_TRAITS.filter(k => k !== 'general'))] : rollTraits(2));
    if (MONARCHIC.includes(c.gov)) L.heir = makeHeir();
  }
  return L;
}
function leaderOf(c) { return c && G.ext && G.ext.lead[c.id] && G.ext.lead[c.id].name === c.leader ? G.ext.lead[c.id] : null; }
function leaderHas(c, k) { const L = leaderOf(c); return !!(L && L.traits.includes(k)); }
function leaderFx(c) {
  const L = leaderOf(c); const fx = {};
  if (L) for (const t of L.traits) { const T = TRAITS[t]; if (T && T.fx) for (const k in T.fx) fx[k] = (fx[k] || 0) + T.fx[k]; }
  return fx;
}
const leaderMil = c => { const L = leaderOf(c); let m = 0; if (L) for (const t of L.traits) m += (TRAITS[t] && TRAITS[t].mil) || 0; return m; };
function newRuler(c, L, why) {
  const E = ex();
  const heir = MONARCHIC.includes(c.gov) && L && L.heir ? L.heir : null;
  const R2 = heir ? { name: heir.name, age0: ageOf(heir), since: G.day, traits: heir.traits } : makeRuler(randomName(), 40 + Math.floor(Math.random() * 25));
  R2.reigns = (L && L.reigns || 0) + 1;
  if (MONARCHIC.includes(c.gov)) R2.heir = makeHeir();
  E.lead[c.id] = R2; c.leader = R2.name;
  return R2;
}
function tickRuler(c) {
  const L = ensureLeader(c);
  const age = ageOf(L);
  let life = 0; for (const t of L.traits) life += (TRAITS[t] && TRAITS[t].life) || 0;
  const eff = age - life;
  const p = eff < 45 ? 0.0004 : 0.0004 * Math.pow(1.12, eff - 45);
  if (Math.random() >= Math.min(0.25, p)) return;
  // the ruler dies
  const old = L.name, heir = MONARCHIC.includes(c.gov) && L.heir;
  const R2 = newRuler(c, L, 'death');
  let crisis = false;
  if (heir && c.stability < 45 && Math.random() < 0.3) {
    crisis = true; c.stability = Math.max(0, c.stability - 15);
    if (c.nProv >= 10 && c.stability < 30 && Math.random() < 0.35 && typeof civilWar === 'function' && !inWar(c.id)) civilWar(c);
  } else c.stability = Math.max(0, c.stability - (heir ? 2 : 4));
  note('world', `${old} of ${c.name} has died at the age of ${age}. ${R2.name} now rules.`, c.capital);
  if (c.nProv >= 8 || isHuman(c.id)) news('rulerdied', { cid: c.id, old, age, crisis });
  if (isHuman(c.id)) popupFor(c.id, `${old} Is Dead`, `${old} has died at the age of ${age}.${heir ? ` The crown passes to ${R2.name}, aged ${ageOf(R2)}.` : ` ${R2.name} takes over the government.`}\n\nNew ruler's traits: ${R2.traits.map(t => TRAITS[t].name + ' (' + TRAITS[t].text + ')').join('; ')}.${crisis ? '\n\nThe succession is disputed and the court is in turmoil (−15 stability).' : ''}`, null, true);
}
// democracies get a new head of government at elections
const _holdElectionX = holdElection;
holdElection = function (c) {
  const before = c.ideology;
  _holdElectionX(c);
  if (c.ideology !== before || Math.random() < 0.4) {
    const L = ensureLeader(c), old = L.name;
    const R2 = newRuler(c, L, 'election');
    if (isHuman(c.id)) popupFor(c.id, 'A New Leader', `${old} has left office. ${R2.name} now leads ${c.name}.\n\nTraits: ${R2.traits.map(t => TRAITS[t].name + ' (' + TRAITS[t].text + ')').join('; ')}.`);
  }
};

// Generals
const genRank = s => ['', 'Colonel', 'Brigadier', 'General', 'Field Marshal', 'Legendary Commander'][s] || 'General';
function addGeneral(c, name, skill) {
  const E = ex();
  const g = { id: nid(), owner: c.id, name: name || randomName(), skill: skill || 1 + (Math.random() < 0.3 ? 1 : 0), xp: 0, div: null, wins: 0 };
  E.gens.push(g);
  return g;
}
function seedGenerals(c) {
  const y = exYear();
  for (const F of FAMOUS_GENERALS) if (F[0] === c.name && y >= F[1] && y <= F[2]) for (const [n, s] of F[3]) if (!ex().gens.some(g => g.name === n)) addGeneral(c, n, s);
}
const gensOf = cid => ex().gens.filter(g => g.owner === cid);
function genTarget(c) { return Math.min(6, 1 + Math.floor(G.divs.filter(d => d.owner === c.id).length / 6)); }
function assignGenerals(c) {
  const mine = gensOf(c.id);
  if (!mine.length) return;
  const divs = G.divs.filter(d => d.owner === c.id && d.state !== 'training');
  const ids = new Set(divs.map(d => d.id));
  for (const g of mine) if (g.div != null && !ids.has(g.div)) g.div = null;
  const led = new Set(mine.map(g => g.div).filter(x => x != null));
  // the best generals take the strongest divisions, preferring ones in battle
  const free = divs.filter(d => !led.has(d.id)).sort((a, b) => ((b.state === 'battle') - (a.state === 'battle')) || (b.st.mp * b.str - a.st.mp * a.str));
  for (const g of [...mine].sort((a, b) => b.skill - a.skill)) if (g.div == null && free.length) g.div = free.shift().id;
}
function genByDiv() {
  if (G._gbdDay !== G.day || !G._gbd) { G._gbdDay = G.day; G._gbd = new Map(); if (G.ext) for (const g of G.ext.gens) if (g.div != null) G._gbd.set(g.div, g); }
  return G._gbd;
}
const _combatPowerX = combatPower;
combatPower = function (divs, enemyHard, mods) {
  if (divs.length && G.ext) {
    const m = genByDiv();
    let s = 0; for (const d of divs) { const g = m.get(d.id); if (g) s += g.skill * 0.05; }
    const c = C(divs[0].owner);
    mods *= 1 + s / divs.length + leaderMil(c) + wonderMil(c, divs[0].prov);
  }
  return _combatPowerX(divs, enemyHard, mods);
};
const _endBattleX = endBattle;
endBattle = function (b, winner, attackers) {
  try {
    if (G.ext) {
      const m = genByDiv();
      const wDivs = winner === 'att' ? (attackers || []) : G.divs.filter(d => d.prov === b.prov && d.owner === b.def);
      for (const d of wDivs) {
        const g = m.get(d.id); if (!g) continue;
        g.xp += 30 + Math.random() * 20; g.wins++;
        if (g.xp >= 100 && g.skill < 5) { g.xp = 0; g.skill++; noteFor(g.owner, 'military', `${g.name} has been promoted to ${genRank(g.skill)} (skill ${g.skill}) after the Battle of ${G.provs[b.prov].name}.`, b.prov); if (g.skill >= 5) exFlags(g.owner).legend = true; }
      }
    }
  } catch (e) { console.warn('generals', e); }
  return _endBattleX(b, winner, attackers);
};
const _destroyDivisionX = destroyDivision;
destroyDivision = function (d, why) {
  if (G.ext) {
    const g = G.ext.gens.find(x => x.div === d.id);
    if (g) {
      if (Math.random() < 0.4) { G.ext.gens = G.ext.gens.filter(x => x !== g); noteFor(g.owner, 'war', `${genRank(g.skill)} ${g.name} fell with ${d.name}.`, d.prov); }
      else g.div = null;
    }
  }
  return _destroyDivisionX(d, why);
};
function tickGenerals(c) {
  const mine = gensOf(c.id);
  if (c.ai && mine.length < genTarget(c) && c.pp > 40 && Math.random() < 0.15) { c.pp -= 20; addGeneral(c); }
  for (const g of mine) if (Math.random() < 0.002) { G.ext.gens = G.ext.gens.filter(x => x !== g); noteFor(c.id, 'military', `${g.name} has retired from the army.`); }
  assignGenerals(c);
}

// ------------------------------------------------------------
// 2. Spies and espionage
// ------------------------------------------------------------
const SPY_OPS = {
  network: { name: 'Build spy network', pp: 15, need: 0, base: 0.9, tip: 'Plant agents in their country. Every other operation needs a network (+20).' },
  propaganda: { name: 'Spread propaganda', pp: 10, need: 10, base: 0.75, tip: 'Lower their stability; at war, their war weariness rises too.' },
  steal: { name: 'Steal technology', pp: 20, need: 30, base: 0.55, tip: 'Steal one technology they have and you do not.' },
  sabotage: { name: 'Sabotage industry', pp: 15, need: 20, base: 0.6, tip: 'Damage their factories and destroy part of their steel and oil.' },
  rebels: { name: 'Incite rebels', pp: 20, need: 30, base: 0.55, tip: 'Stir up unrest in one of their provinces. It may rise in open revolt.' },
  coup: { name: 'Stage a coup', pp: 60, need: 70, base: 0.4, tip: 'Overthrow their government (needs stability below 50). The new regime follows your ideology and likes you.' },
};
const spyNet = (a, b) => { const S = ex().spy[a]; return (S && S[b]) || 0; };
const setNet = (a, b, v) => { const S = ex().spy; (S[a] || (S[a] = {}))[b] = clamp(v, 0, 100); };
const spyMoney = c => 25 * (1 + c.era);
function spyChance(ca, ct, op) {
  const O = SPY_OPS[op];
  let p = O.base + spyNet(ca.id, ct.id) / 300 + (leaderHas(ca, 'spymaster') ? TRAITS.spymaster.spy : 0) - (leaderHas(ct, 'spymaster') ? 0.15 : 0) - (ct.stability > 70 ? 0.08 : 0) + Math.min(0.1, Math.max(0, ca.era - ct.era) * 0.05);
  return clamp(p, 0.05, 0.95);
}
function spyOp(a, t, op) {
  const ca = C(a), ct = C(t), O = SPY_OPS[op];
  if (!ct || !ct.alive || a === t || !O) return R(false, 'Choose another nation.');
  if (ct.micro && op === 'coup') return R(false, 'Not even your best agents can find a government to topple there.');
  const net = spyNet(a, t);
  if (net < O.need) return R(false, `You need a spy network of at least ${O.need} in ${ct.name} (now ${Math.round(net)}).`);
  if (ca.pp < O.pp) return R(false, `Needs ${O.pp} political power.`);
  const money = spyMoney(ca);
  if (ca.treasury < money) return R(false, `Needs ${money} money.`);
  let target = null, tech = null;
  if (op === 'steal') { tech = ct.techs.map(id => TECH_BY_ID[id]).find(T => T && canResearch(ca, T)); if (!tech) return R(false, `${ct.name} knows nothing you could use right now.`); }
  if (op === 'coup' && ct.stability >= 50) return R(false, `${ct.name}'s government is too stable (stability ${Math.round(ct.stability)}, needs below 50).`);
  if (op === 'rebels') { target = (ct._provs || []).filter(p => p.id !== ct.capital && p.controller === ct.id).sort((x, y) => ((y.culture !== ct.culture) - (x.culture !== ct.culture)) || (y.unrest || 0) - (x.unrest || 0))[0]; if (!target) return R(false, 'There is nowhere to stir up trouble.'); }
  ca.pp -= O.pp; ca.treasury -= money;
  const ok = Math.random() < spyChance(ca, ct, op);
  if (!ok) {
    const caught = Math.random() < 0.6;
    if (caught) {
      setNet(a, t, net * 0.3); relAdd(a, t, -25);
      note('world', `Spy scandal: agents of ${ca.name} were caught in ${ct.name}.`, ct.capital);
      if (ct.nProv >= 5 || isHuman(a) || isHuman(t)) news('spyscandal', { a, t, op });
      if (isHuman(t)) popupFor(t, 'Spies Caught!', `Our counter-intelligence caught agents of ${ca.name} trying to ${O.name.toLowerCase()} in ${ct.name}. Relations have collapsed.`);
      return R(false, `The operation failed and your agents were caught! ${ct.name} is furious (−25 relations) and most of your network is gone.`);
    }
    setNet(a, t, net - 10);
    return R(false, 'The operation failed, but your agents escaped unnoticed.');
  }
  let msg = '';
  switch (op) {
    case 'network': setNet(a, t, net + 20); return R(true, `Your spy network in ${ct.name} has grown to ${Math.round(spyNet(a, t))}.`);
    case 'propaganda': ct.stability = Math.max(0, ct.stability - 7); if (inWar(t)) ct.warEx = Math.min(100, ct.warEx + 6); msg = `Your propaganda is spreading in ${ct.name} (−7 stability).`; break;
    case 'steal': ca.techs.push(tech.id); ca.era = countryEra(ca); if (ca.researching === tech.id) ca.researching = null; msg = `Your agents stole the plans for ${tech.name} from ${ct.name}!`; break;
    case 'sabotage': {
      let n = 0;
      for (const p of [...(ct._provs || [])].sort(() => Math.random() - 0.5)) for (const b of p.buildings) { const e = BUILDINGS[b.t] && BUILDINGS[b.t].eff; if (n < 3 && e && (e.milFac || e.civFac || e.tankFac || e.steelMill || e.refinery) && b.hp > 20) { b.hp = Math.max(5, b.hp - 55); n++; markDirty(p); } }
      for (const r of ['steel', 'oil', 'coal']) ct.stock[r] = (ct.stock[r] || 0) * 0.75;
      msg = `Saboteurs struck ${n} factories in ${ct.name} and destroyed a quarter of its steel, oil and coal.`; break;
    }
    case 'rebels': target.unrest = Math.min(100, (target.unrest || 0) + 45); if (target.unrest > 60 && Math.random() < 0.5) spawnRebellion(ct, target); msg = `Unrest is boiling over in ${target.name}.`; break;
    case 'coup': {
      if (typeof coup === 'function') coup(ct);
      ct.ideology = ca.ideology; relAdd(a, t, 60); exFlags(a).coup = true;
      if (isHuman(t)) popupFor(t, 'Foreign-Backed Coup', `Officers backed by ${ca.name} have seized power in ${ct.name}. The new government follows a ${ca.ideology} course.`, null, true);
      msg = `Your agents have toppled the government of ${ct.name}. The new ${ca.ideology} regime is friendly to you.`; break;
    }
  }
  setNet(a, t, net - 8);
  exFlags(a).spyOps = (exFlags(a).spyOps || 0) + 1;
  return R(true, msg);
}
function tickSpyAI(c) {
  if (c.micro || Math.random() > 0.05) return;
  const foes = G.countries.filter(o => o.alive && o.id !== c.id && !o.micro && (rel(c.id, o.id) < -40 || atWar(c.id, o.id)));
  if (!foes.length) return;
  const t = exRand(foes), net = spyNet(c.id, t.id);
  const op = net < 30 ? 'network' : t.stability < 40 && net >= 70 && Math.random() < 0.15 ? 'coup' : exRand(['propaganda', 'sabotage', 'steal', 'rebels', 'network']);
  if (c.pp > SPY_OPS[op].pp + 20 && c.treasury > spyMoney(c) * 4) spyOp(c.id, t.id, op);
}

// ------------------------------------------------------------
// 3. Faith and culture
// ------------------------------------------------------------
const REL_COLORS = [[214, 182, 80], [122, 86, 150], [90, 140, 200], [110, 160, 110], [200, 110, 80], [80, 170, 170], [190, 120, 170], [150, 150, 60]];
function relColor(r) { const i = RELIGIONS.indexOf(r); return i >= 0 ? REL_COLORS[i % REL_COLORS.length] : null; }
function syncReligions() { for (const r of ex().rels) if (!RELIGIONS.includes(r.name)) RELIGIONS.push(r.name); }
const CULT_POL = {
  normal: { name: 'Standard', text: 'Foreign provinces are slowly integrated.' },
  tolerant: { name: 'Tolerance', text: 'Half the unrest from foreign cultures and a smaller overextension penalty, but no assimilation.' },
  assimilate: { name: 'Assimilation', text: 'Foreign provinces adopt your culture four times faster, but they resent it (+30% unrest).' },
};
const cultPol = c => (G.ext && G.ext.cpol[c.id]) || 'normal';
function cultMul(c) { const p = cultPol(c); return p === 'tolerant' ? 0.5 : p === 'assimilate' ? 1.3 : 1; }
const isTheo = c => c.gov === 'theocracy' || c.ideology === 'Theocratic';
function convMul(c) { return (isTheo(c) ? 2 : 1) * (leaderHas(c, 'pious') ? 2 : 1) * (hasWonder(c, 'cathedral') ? 2 : 1) * (c.stability < 30 ? 0.3 : 1); }
function cultureStats(c) {
  let pop = 0, foreign = 0, heretic = 0, nf = 0;
  for (const p of c._provs || []) { pop += p.pop; if (p.culture !== c.culture && p.culture !== 'Unsettled') { foreign += p.pop; nf++; } if (p.religion !== c.religion) heretic++; }
  return { share: pop ? foreign / pop : 0, nForeign: nf, heretic };
}
function overextension(c) { const s = c._fshare || 0; return s > 0.35 ? Math.min(12, (s - 0.35) * 30) * (cultPol(c) === 'tolerant' ? 0.5 : 1) : 0; }
function tickFaithCulture() {
  const E = ex();
  for (const c of G.countries) if (c.alive) c._fshare = cultureStats(c).share;
  const reform = E.schism && G.day < E.schism.until ? E.schism : null;
  for (const p of G.provs) {
    const c = C(p.owner); if (!c || !c.alive) continue;
    // conversion to the state faith
    if (p.religion !== c.religion && Math.random() < 0.0025 * convMul(c)) { p.religion = c.religion; continue; }
    // a new faith spreads from province to province while it is young
    if (reform && p.religion === reform.from && Math.random() < 0.012 && p.neighbors.some(n => G.provs[n].religion === reform.name)) p.religion = reform.name;
    // assimilation
    const pol = cultPol(c);
    if (p.culture !== c.culture && p.culture !== 'Unsettled' && pol !== 'tolerant' && p.controller === c.id && (p.unrest || 0) < 30 && Math.random() < 0.0012 * (pol === 'assimilate' ? 4 : 1) * (c.stability / 60)) {
      p.culture = c.culture; if (!(p.core || []).includes(c.id)) p.core = [...(p.core || []), c.id];
    }
  }
  // AI rulers follow the new faith when their lands embrace it
  if (reform) for (const c of G.countries) if (c.alive && c.religion === reform.from && c._provs && c._provs.length) {
    const n = c._provs.filter(p => p.religion === reform.name).length;
    if (n > c._provs.length * 0.5) { if (c.ai) adoptFaith(c, reform.name); else if (!exFlags(c.id).askedFaith) { exFlags(c.id).askedFaith = true; popupFor(c.id, `The ${reform.name}`, `Most of your people now follow the ${reform.name}. Will ${c.name} adopt it as the state religion?`, [{ label: 'Adopt the new faith', fn: () => adoptFaith(c, reform.name) }, { label: 'Stay with the old faith' }]); } }
  }
  if (!reform) trySchism();
}
function adoptFaith(c, r) {
  if (c.religion === r) return;
  c.religion = r; c.stability = Math.max(0, c.stability - 10);
  note('world', `${c.name} has adopted the ${r}.`, c.capital);
}
function trySchism() {
  const E = ex(), y = exYear();
  if (E.schism && G.day - E.schism.day < 150 * 365) return;
  if (y < 1450 || Math.random() > (G.era >= 3 ? 0.003 : 0.012)) return;
  // the biggest faith splits; the movement starts in a restless country that follows it
  const count = {}; for (const p of G.provs) if (p.owner >= 0) count[p.religion] = (count[p.religion] || 0) + 1;
  const from = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
  const cands = G.countries.filter(c => c.alive && c.religion === from && c.nProv >= 4 && !c.micro && c.stability < 70);
  if (!from || !cands.length) return;
  const c = exRand(cands);
  const base = from.replace(/^(Reformed|New|True) /, '');
  const name = RELIGIONS.includes('Reformed ' + base) ? (RELIGIONS.includes('New ' + base) ? 'True ' + base : 'New ' + base) : 'Reformed ' + base;
  if (RELIGIONS.includes(name)) return;
  E.rels.push({ name, from, day: G.day, founder: c.id }); syncReligions();
  E.schism = { name, from, day: G.day, until: G.day + 60 * 365, founder: c.id };
  for (const p of c._provs) if (p.religion === from && Math.random() < 0.6) p.religion = name;
  const old = c.religion; c.religion = name;
  if (isHuman(c.id)) exFlags(c.id).schism = true;
  note('world', `A new faith is born: the ${name} has split from the ${from} in ${c.name}.`, c.capital);
  news('schism', { cid: c.id, name, from });
  if (isHuman(c.id)) popupFor(c.id, `The ${name}`, `Preachers in ${c.name} have broken with the ${old}. Your country now follows the ${name}, and it will spread to neighbouring lands over the coming decades.`, null, true);
}
function holyWar(c, t) {
  const ct = C(t);
  if (!ct || !ct.alive) return R(false, 'Choose a nation.');
  if (!isTheo(c) && !leaderHas(c, 'pious')) return R(false, 'Only a theocracy, a Theocratic government or a Pious ruler can call a holy war.');
  if (ct.religion === c.religion) return R(false, `${ct.name} shares your faith.`);
  if (!bordering(c.id, t)) return R(false, `${ct.name} does not border you.`);
  if (c.pp < 25) return R(false, 'Needs 25 political power.');
  if (allied(c.id, t)) return R(false, 'You cannot attack an ally.');
  c.pp -= 25;
  c.wargoals.push(t);
  const err = declareWar(c.id, t, 'Holy War');
  if (err) { c.pp += 25; return R(false, err); }
  c.stability = Math.min(100, c.stability + 8);
  for (const o of G.countries) if (o.alive && o.religion === ct.religion && o.id !== t) relAdd(o.id, c.id, -10);
  news('holywar', { a: c.id, t });
  return R(true, `Holy war declared on ${ct.name}! The faithful rally to the cause (+8 stability).`);
}
function tickHolyWarAI(c) {
  if (!isTheo(c) || inWar(c.id) || c.micro || Math.random() > 0.006) return;
  const t = G.countries.find(o => o.alive && o.religion !== c.religion && bordering(c.id, o.id) && !allied(c.id, o.id) && sideStrength(c.id) > sideStrength(o.id) * 1.4 && !(G.diplo.truces[pairKey(c.id, o.id)] > G.day));
  if (t) holyWar(c, t.id);
}

// ------------------------------------------------------------
// 4. The world council: League of Nations, later the United Nations
// ------------------------------------------------------------
const UN_KINDS = {
  sanction: { name: 'Sanctions', needT: true, text: t => `Sanctions against ${t}` },
  condemn: { name: 'Condemnation', needT: true, text: t => `Condemn the aggression of ${t}` },
  aid: { name: 'Development aid', needT: true, text: t => `Development aid for ${t}` },
  nukeban: { name: 'Nuclear ban', needT: false, text: () => 'Ban nuclear weapons' },
  ceasefire: { name: 'Ceasefire', needT: true, text: t => `Demand a ceasefire from ${t}` },
};
const unMembers = () => { const U = ex().un; return U ? G.countries.filter(c => c.alive && !U.left[c.id]) : []; };
function greatPowers() { return unMembers().map(c => [c.id, strength(c.id)]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]); }
function foundCouncil() {
  const E = ex(), y = exYear();
  if (!E.un) {
    if (y < 1920 || Math.max(...G.countries.filter(c => c.alive).map(c => c.era)) < 3) return;
    E.un = { name: y >= 1945 ? 'United Nations' : 'League of Nations', since: G.day, left: {}, props: [], sanctions: {}, nukeBan: false, cool: {}, done: [] };
    note('world', `The ${E.un.name} has been founded. Every nation has a seat.`);
    news('council', { kind: 'founded', name: E.un.name });
  } else if (E.un.name === 'League of Nations' && y >= 1946) {
    E.un.name = 'United Nations';
    note('world', 'The League of Nations has been replaced by the United Nations. The five great powers hold a veto.');
    news('council', { kind: 'renamed', name: E.un.name });
  }
}
const vetoEra = () => ex().un && ex().un.name === 'United Nations';
function aiVote(c, P) {
  if (P.t === c.id) return -1;
  const t = C(P.t), by = C(P.by);
  let s = rel(c.id, P.by) * 0.3 + (leaderHas(by, 'diplomat') ? 8 : 0);
  if (P.kind === 'sanction' || P.kind === 'condemn' || P.kind === 'ceasefire') {
    s += -rel(c.id, P.t) * 0.6 + (atWar(c.id, P.t) ? 80 : 0) - (allied(c.id, P.t) ? 90 : 0) - (t && t.ideology === c.ideology ? 15 : 0) + (t && G.wars.some(w => w.att[0] === t.id) ? 25 : 0) - (t && inWar(t.id) ? 0 : 8);
  } else if (P.kind === 'aid') s += 12 + rel(c.id, P.t) * 0.4;
  else if (P.kind === 'nukeban') s = (c.equip.nukes || 0) > 0 ? -40 : 25;
  return s > 10 ? 1 : s < -10 ? -1 : 0;
}
function propose(by, kind, t) {
  const E = ex(), U = E.un;
  if (!U) return R(false, 'There is no world council yet. It is founded once the world reaches the World War era, after 1920.');
  if (U.left[by]) return R(false, 'You have left the council. Rejoin it first.');
  if (!UN_KINDS[kind]) return R(false, 'Unknown resolution.');
  if (UN_KINDS[kind].needT && (!C(t) || !C(t).alive)) return R(false, 'Choose a nation.');
  if (kind === 'nukeban' && U.nukeBan) return R(false, 'Nuclear weapons are already banned.');
  if (kind === 'ceasefire' && !inWar(t)) return R(false, `${C(t).name} is not at war.`);
  if (U.props.some(p => !p.done)) return R(false, 'Another resolution is being voted on. Wait for it to close.');
  if (U.cool[by] && G.day - U.cool[by] < 180) return R(false, `You can propose again in ${180 - (G.day - U.cool[by])} days.`);
  const c = C(by);
  if (c.pp < 30) return R(false, 'Needs 30 political power.');
  c.pp -= 30; U.cool[by] = G.day;
  const P = { id: nid(), kind, by, t: UN_KINDS[kind].needT ? t : -1, day: G.day, votes: {}, done: false };
  for (const m of unMembers()) if (m.ai) P.votes[m.id] = aiVote(m, P);
  P.votes[by] = 1;
  U.props.push(P); if (U.props.length > 12) U.props.shift();
  const title = UN_KINDS[kind].text(C(P.t) ? C(P.t).name : '');
  note('world', `${c.name} has put a resolution to the ${U.name}: ${title}.`);
  for (const m of unMembers()) if (!m.ai && m.id !== by) popupFor(m.id, `${U.name} vote`, `${c.name} proposes: ${title}.\n\nThe vote closes in 30 days. How does ${m.name} vote?`, [{ label: 'Vote yes', fn: () => castVote(P.id, m.id, 1) }, { label: 'Vote no', fn: () => castVote(P.id, m.id, -1) }, { label: 'Abstain', fn: () => castVote(P.id, m.id, 0) }]);
  return R(true, `Your resolution "${title}" is on the floor. Voting closes in 30 days.`);
}
function castVote(pid, cid, v) { const U = ex().un, P = U && U.props.find(x => x.id === pid); if (P && !P.done && !U.left[cid]) P.votes[cid] = v; }
function tally(P) {
  let yes = 0, no = 0, ab = 0;
  for (const m of unMembers()) { const v = P.votes[m.id]; if (v === 1) yes++; else if (v === -1) no++; else ab++; }
  const vetoBy = vetoEra() && ['sanction', 'condemn', 'ceasefire', 'nukeban'].includes(P.kind) ? greatPowers().filter(g => P.votes[g] === -1 && g !== P.t) : [];
  return { yes, no, ab, vetoBy };
}
function closeVote(P) {
  const U = ex().un; P.done = true;
  const T = tally(P), t = C(P.t), by = C(P.by);
  P.pass = T.yes > T.no && !T.vetoBy.length;
  P.res = T;
  const title = UN_KINDS[P.kind].text(t ? t.name : '');
  if (P.pass) {
    const yesV = unMembers().filter(m => P.votes[m.id] === 1);
    if (P.kind === 'sanction') {
      U.sanctions[P.t] = G.day + 5 * 365; t.stability = Math.max(0, t.stability - 5);
      const E2 = polState().embargo; for (const m of yesV) if (m.id !== P.t && !E2.some(e => e.a === m.id && e.b === P.t)) E2.push({ a: m.id, b: P.t, since: G.day });
    } else if (P.kind === 'condemn') { t.warEx = Math.min(100, t.warEx + 20); for (const m of unMembers()) if (m.id !== P.t) relAdd(m.id, P.t, -15); }
    else if (P.kind === 'ceasefire') { for (const w of G.wars) if (w.att.includes(P.t) || w.def.includes(P.t)) for (const x of [...w.att, ...w.def]) C(x).warEx = Math.min(100, C(x).warEx + (x === P.t ? 25 : 10)); }
    else if (P.kind === 'aid') { let sum = 0; for (const m of yesV) if (m.id !== P.t && m.treasury > 0) { const g = Math.min(m.treasury * 0.03, 300 * (1 + m.era)); m.treasury -= g; sum += g; relAdd(P.t, m.id, 10); } t.treasury += sum; P.sum = Math.round(sum); }
    else if (P.kind === 'nukeban') U.nukeBan = true;
    if (isHuman(P.by)) exFlags(P.by).unPassed = true;
  }
  note('world', `${U.name}: "${title}" ${P.pass ? 'passed' : T.vetoBy.length ? 'was vetoed by ' + T.vetoBy.map(x => C(x).name).join(', ') : 'failed'} (${T.yes} for, ${T.no} against).`);
  news('council', { kind: 'vote', name: U.name, title, pass: P.pass, yes: T.yes, no: T.no, veto: T.vetoBy.map(x => C(x).name), t: P.t });
  if (isHuman(P.t) && P.pass) popupFor(P.t, `${U.name} Resolution`, `The ${U.name} has passed: ${title}.${P.kind === 'sanction' ? ' Members who voted for it have placed embargoes on you for five years.' : ''}`);
}
function tickCouncil() {
  foundCouncil();
  const U = ex().un; if (!U) return;
  for (const k in U.sanctions) if (U.sanctions[k] < G.day) delete U.sanctions[k];
  for (const P of U.props) if (!P.done && G.day - P.day >= 30) closeVote(P);
  if (U.props.some(p => !p.done) || Math.random() > 0.18) return;
  // the AI puts forward resolutions
  const members = unMembers().filter(c => c.ai && !c.micro && c.pp > 40);
  if (!members.length) return;
  const by = exRand(members);
  const aggressor = G.wars.map(w => C(w.att[0])).find(a => a && a.id !== by.id && a.alive && rel(by.id, a.id) < -20 && G.wars.some(w => w.att[0] === a.id && ['Unjustified aggression', 'Holy War'].includes(w.reason)));
  const anyNukes = G.countries.some(c => c.alive && (c.equip.nukes || 0) > 0);
  if (aggressor) propose(by.id, Math.random() < 0.5 ? 'sanction' : 'condemn', aggressor.id);
  else if (anyNukes && !U.nukeBan && Math.random() < 0.3) propose(by.id, 'nukeban', -1);
  else if (Math.random() < 0.5) { const poor = unMembers().filter(c => c.id !== by.id && c.treasury < 300 && rel(by.id, c.id) > 0)[0]; if (poor) propose(by.id, 'aid', poor.id); }
}
function lobby(c, side) {
  const U = ex().un, P = U && U.props.find(x => !x.done);
  if (!P) return R(false, 'Nothing is being voted on.');
  if (c.pp < 20) return R(false, 'Needs 20 political power.');
  c.pp -= 20;
  let n = 0;
  for (const m of unMembers().filter(m => m.ai && P.votes[m.id] !== side && m.id !== P.t).sort((a, b) => rel(c.id, b.id) - rel(c.id, a.id)).slice(0, 6)) {
    if (Math.random() < 0.35 + rel(c.id, m.id) / 200 + (leaderHas(c, 'diplomat') ? 0.15 : 0)) { P.votes[m.id] = side; n++; }
  }
  return R(true, n ? `${n} delegation${n > 1 ? 's' : ''} changed their vote.` : 'Nobody changed their mind.');
}
const _launchNukeX = launchNuke;
launchNuke = function (c, p) {
  const err = _launchNukeX(c, p);
  const U = G.ext && G.ext.un;
  if (!err && U && U.nukeBan) {
    U.sanctions[c.id] = G.day + 10 * 365;
    const E2 = polState().embargo;
    for (const m of unMembers()) if (m.id !== c.id) { relAdd(m.id, c.id, -30); if (!allied(m.id, c.id) && !E2.some(e => e.a === m.id && e.b === c.id)) E2.push({ a: m.id, b: c.id, since: G.day }); }
    note('world', `${c.name} has broken the ${U.name}'s ban on nuclear weapons. The world places it under sanctions.`);
  }
  return err;
};

// ------------------------------------------------------------
// 5. Wonders of the world
// ------------------------------------------------------------
const WONDERS = [
  { id: 'wall', name: 'Great Wall', era: 0, fx: { stab: 3 }, def: 0.1, text: '+10% combat for your armies at home, +3 stability' },
  { id: 'colosseum', name: 'Grand Colosseum', era: 0, fx: { stab: 6 }, text: '+6 stability' },
  { id: 'library', name: 'Great Library', era: 0, fx: { research: 0.15 }, text: '+15% research' },
  { id: 'cathedral', name: 'Grand Cathedral', era: 1, fx: { stab: 4 }, text: '+4 stability, conversion twice as fast' },
  { id: 'palace', name: 'Palace of the Sun', era: 1, fx: { pp: 0.25, stab: 2 }, text: '+25% political power, +2 stability' },
  { id: 'observatory', name: 'Royal Observatory', era: 1, fx: { research: 0.1, trade: 0.05 }, text: '+10% research, +5% trade income' },
  { id: 'canal', name: 'Great Canal', era: 2, fx: { trade: 0.3, money: 0.05 }, text: '+30% trade income, +5% income' },
  { id: 'tower', name: 'Iron Tower', era: 2, fx: { stab: 4, trade: 0.1 }, text: '+4 stability, +10% trade income' },
  { id: 'statue', name: 'Statue of Freedom', era: 3, fx: { growth: 0.15, stab: 3 }, text: '+15% population growth, +3 stability' },
  { id: 'dam', name: 'Great Dam', era: 3, fx: { production: 0.12 }, text: '+12% factory output' },
  { id: 'stadium', name: 'Olympic Stadium', era: 4, fx: { stab: 6, pp: 0.1 }, text: '+6 stability, +10% political power' },
  { id: 'collider', name: 'Particle Collider', era: 4, fx: { research: 0.2 }, text: '+20% research' },
  { id: 'elevator', name: 'Space Elevator', era: 5, fx: { research: 0.15, production: 0.1 }, text: '+15% research, +10% factory output' },
];
const WONDER_BY = Object.fromEntries(WONDERS.map(w => [w.id, w]));
const ERA_MUL = [1, 2, 4, 7, 10, 14];
function wonderCost(W) { const m = ERA_MUL[W.era]; return W.era < 2 ? { money: 1800 * m, stone: 400 } : { money: 1800 * m, steel: 150 * m }; }
const wonderDays = W => 360 + W.era * 60;
function wonderOwner(id) { const w = G.ext && G.ext.won[id]; return w && G.provs[w.prov] ? G.provs[w.prov].owner : -1; }
function hasWonder(c, id) { return !!c && wonderOwner(id) === c.id; }
function wonderFx(c) {
  const fx = {}; if (!G.ext) return fx;
  for (const id in G.ext.won) if (wonderOwner(id) === c.id) { const W = WONDER_BY[id]; for (const k in W.fx) fx[k] = (fx[k] || 0) + W.fx[k]; }
  return fx;
}
function wonderMil(c, provId) { const p = G.provs[provId]; return p && p.owner === c.id && hasWonder(c, 'wall') ? WONDER_BY.wall.def : 0; }
function startWonder(c, id) {
  const W = WONDER_BY[id], E = ex();
  if (!W) return R(false, 'Unknown wonder.');
  if (E.won[id]) return R(false, `The ${W.name} already stands in ${G.provs[E.won[id].prov].name}.`);
  if (c.era < W.era) return R(false, `Reach the ${ERAS[W.era].name} first.`);
  if (E.wb[c.id]) return R(false, `You are already building the ${WONDER_BY[E.wb[c.id].id].name}.`);
  const cost = wonderCost(W);
  if (!canAfford(c, cost)) return R(false, `Needs ${costText(cost)}.`);
  pay(c, cost);
  E.wb[c.id] = { id, prov: c.capital, prog: 0 };
  return R(true, `Construction of the ${W.name} has begun in ${G.provs[c.capital].name} (about ${wonderDays(W)} days).`);
}
function tickWonders() {
  const E = G.ext; if (!E) return;
  for (const k in E.wb) {
    const b = E.wb[k], c = C(+k), W = WONDER_BY[b.id];
    if (!c || !c.alive || G.provs[b.prov].owner !== c.id) { delete E.wb[k]; continue; }
    b.prog += (1 + Math.max(-0.5, (c._bonus && c._bonus.build) || 0)) / wonderDays(W);
    if (b.prog < 1) continue;
    delete E.wb[k];
    E.won[b.id] = { prov: b.prov, by: c.id, day: G.day };
    if (isHuman(c.id)) exFlags(c.id).wonder = (exFlags(c.id).wonder || 0) + 1;
    note('world', `${c.name} has completed the ${W.name} in ${G.provs[b.prov].name}!`, b.prov);
    news('wonder', { cid: c.id, w: W.name, p: b.prov });
    // everyone else building it gets half their money back
    for (const k2 in E.wb) if (E.wb[k2].id === b.id) { const o = C(+k2); o.treasury += wonderCost(W).money * 0.5; delete E.wb[k2]; if (isHuman(o.id)) popupFor(o.id, 'Wonder Lost', `${c.name} finished the ${W.name} first. Our builders have stopped; half the money was recovered.`); }
    if (isHuman(c.id)) popupFor(c.id, W.name, `The ${W.name} is complete! ${W.text}. If ${G.provs[b.prov].name} is ever conquered, its new owner gets the bonus.`, null, true);
  }
}
function tickWonderAI(c) {
  const E = ex();
  if (E.wb[c.id] || c.micro || inWar(c.id) || Math.random() > 0.04) return;
  const W = WONDERS.filter(w => w.era <= c.era && !E.won[w.id] && !Object.values(E.wb).some(b => b.id === w.id)).pop();
  if (W && c.treasury > wonderCost(W).money * 2.5) startWonder(c, W.id);
}

// ------------------------------------------------------------
// 6. Seasons: harsh winters in the far north and the east, mud seasons, monsoons in Asia
// ------------------------------------------------------------
function climateOf(p) {
  if (G._climGeo !== G.geo) { G._climGeo = G.geo; G._clim = new Map(); }
  let k = G._clim.get(p.id);
  if (k) return k;
  if (G.geo.real) {
    const [lon, lat] = lonLat(p);
    k = lat > 50 && lon > 22 && lon < 140 ? 'severe' : lat > 47 || lat < -42 ? 'cold' : lat > 5 && lat < 30 && lon > 65 && lon < 125 ? 'monsoon' : 'mild';
    if (lat < 0 && k === 'cold') k = 'southcold';
  } else k = p.cy < MH * 0.18 || p.cy > MH * 0.82 ? 'cold' : 'mild';
  G._clim.set(p.id, k);
  return k;
}
function seasonAt(p) {
  const m = dateOf(G.day).m, k = climateOf(p);
  if (k === 'severe') return m === 10 || m === 11 || m <= 2 ? 'winter' : m === 3 || m === 9 ? 'mud' : null;
  if (k === 'cold') return m === 11 || m <= 1 ? 'winter' : null;
  if (k === 'southcold') return m >= 5 && m <= 7 ? 'winter' : null;
  if (k === 'monsoon') return m >= 5 && m <= 8 ? 'monsoon' : null;
  return null;
}
const _weatherAtX = weatherAt;
weatherAt = function (p) {
  const w = _weatherAtX(p);
  const s = seasonAt(p);
  if (!s) return w;
  if (s === 'winter') return w === 'storm' ? 'storm' : 'snow';
  if (s === 'monsoon') return w === 'clear' && ((G.day + p.id) % 3 === 0) ? 'clear' : w === 'storm' ? 'storm' : 'rain';
  if (s === 'mud') return w === 'clear' ? 'rain' : w;
  return w;
};
function tickSeasons() {
  const hit = new Map();
  for (const d of [...G.divs]) {
    if (d.state === 'training') continue;
    const p = G.provs[d.prov]; if (!p) continue;
    const s = seasonAt(p);
    if (s !== 'winter' && s !== 'monsoon') continue;
    const c = C(d.owner);
    if (p.owner === d.owner || (p.owner >= 0 && allied(d.owner, p.owner) && !atWar(d.owner, p.owner))) continue;
    let loss = s === 'winter' ? (climateOf(p) === 'severe' ? 0.003 : 0.0015) : 0.001;
    if (!d.supplied) loss *= 1.5;
    if (c.era >= 4) loss *= 0.5;
    d.str = Math.max(0, d.str - loss); d.org = Math.max(0, d.org - loss * 2);
    hit.set(d.owner, p.id);
    if (d.str < 0.05) destroyDivision(d, s === 'winter' ? 'by the bitter winter' : 'by monsoon floods and disease');
  }
  const E = G.ext;
  if (E) for (const [cid, pid] of hit) if (isHuman(cid) && !(E.winter[cid] != null && G.day - E.winter[cid] < 150)) {
    E.winter[cid] = G.day;
    const s = seasonAt(G.provs[pid]);
    noteFor(cid, 'war', s === 'winter' ? `Winter is wearing down our armies in foreign land around ${G.provs[pid].name}. Troops outside our borders lose strength every day until spring.` : `The monsoon is bogging down our armies around ${G.provs[pid].name}; floods and disease are thinning the ranks.`, pid);
  }
}
function seasonText() {
  const m = dateOf(G.day).m;
  const parts = [];
  if (m === 10 || m === 11 || m <= 2) parts.push('Winter in the east (Russia, Siberia): armies in foreign land suffer badly');
  if (m === 11 || m <= 1) parts.push('Winter in the north: snow slows armies and attacks');
  if (m === 3 || m === 9) parts.push('Mud season in eastern Europe: movement slowed');
  if (m >= 5 && m <= 8) parts.push('Monsoon in South and Southeast Asia: rain, floods and disease');
  if (m >= 5 && m <= 7) parts.push('Winter in the far south');
  return parts.length ? parts : ['Fair campaigning weather almost everywhere'];
}

// ------------------------------------------------------------
// 7. Timelapse: record who owns what, then replay the whole game
// ------------------------------------------------------------
function tlRecord(force) {
  const E = ex();
  if (!force && E.tl.length && G.day - E.tl[E.tl.length - 1].d < 60) return;
  const cur = G.provs.map(p => p.owner);
  if (!E.tl.length) { E.tl.push({ d: G.day, full: cur }); G._tlLast = cur; return; }
  if (!G._tlLast) G._tlLast = tlStateAt(E.tl.length - 1);
  const ch = [];
  for (let i = 0; i < cur.length; i++) if (cur[i] !== G._tlLast[i]) ch.push(i, cur[i]);
  if (!ch.length && !force) return;
  E.tl.push({ d: G.day, ch });
  G._tlLast = cur;
}
function tlStateAt(k) {
  const E = ex(); const s = E.tl[0].full.slice();
  for (let i = 1; i <= k; i++) { const ch = E.tl[i].ch; for (let j = 0; j < ch.length; j += 2) s[ch[j]] = ch[j + 1]; }
  return s;
}
function openTimelapse() {
  const E = ex();
  tlRecord(true);
  if (E.tl.length < 2) return toast('Play a little longer: the replay records the map every two months.', 'bad');
  const W = 600, H = Math.round(W * MH / MW);
  const m = modal('History Replay', `<div class="tl"><canvas id="tl-cv" width="${W}" height="${H}"></canvas><div class="tl-bar"><button class="btn sm" id="tl-play">Pause</button><input type="range" id="tl-pos" min="0" max="${E.tl.length - 1}" value="0"><b id="tl-year"></b></div><div id="tl-top" class="muted"></div></div>`, [{ label: 'Close' }], { wide: true });
  const cv = m.querySelector('#tl-cv'), ctx = cv.getContext('2d'), img = ctx.createImageData(W, H);
  const cell = new Int32Array(W * H), cp = G.geo.cellProv;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cell[y * W + x] = cp[Math.min(MH - 1, Math.floor(y * MH / H)) * MW + Math.min(MW - 1, Math.floor(x * MW / W))];
  let k = 0, state = E.tl[0].full.slice(), playing = true, acc = 0;
  const draw = () => {
    const col = c => C(c) ? C(c).color : null;
    for (let i = 0; i < cell.length; i++) {
      const pid = cell[i], o = i * 4;
      let r = 24, g = 38, b = 52;
      if (pid >= 0) { const cc = col(state[pid]); if (cc) { r = cc[0]; g = cc[1]; b = cc[2]; } else { r = 120; g = 112; b = 96; } }
      // darken province borders
      if (pid >= 0 && i % W > 0 && cell[i - 1] !== pid && cell[i - 1] >= 0 && state[cell[i - 1]] !== state[pid]) { r *= 0.55; g *= 0.55; b *= 0.55; }
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const yr = dateOf(E.tl[k].d).y;
    m.querySelector('#tl-year').textContent = yr;
    ctx.font = '700 26px Georgia, serif'; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(yr, 14, 38); ctx.fillStyle = '#f3e7c4'; ctx.fillText(yr, 12, 36);
    const cnt = {}; for (const o of state) if (o >= 0) cnt[o] = (cnt[o] || 0) + 1;
    m.querySelector('#tl-top').innerHTML = 'Largest: ' + Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => `${esc(C(+id).name)} (${n})`).join(' · ');
    m.querySelector('#tl-pos').value = k;
  };
  const seek = n => { k = clamp(n, 0, E.tl.length - 1); state = tlStateAt(k); draw(); };
  const step = () => { if (k >= E.tl.length - 1) { playing = false; m.querySelector('#tl-play').textContent = 'Replay'; return; } k++; const ch = E.tl[k].ch; for (let j = 0; j < ch.length; j += 2) state[ch[j]] = ch[j + 1]; draw(); };
  m.querySelector('#tl-play').onclick = () => { if (!playing && k >= E.tl.length - 1) seek(0); playing = !playing; m.querySelector('#tl-play').textContent = playing ? 'Pause' : 'Play'; };
  m.querySelector('#tl-pos').oninput = e => { playing = false; m.querySelector('#tl-play').textContent = 'Play'; seek(+e.target.value); };
  // the whole game plays in about 30 seconds
  const per = Math.max(1, E.tl.length / 30);
  let last = performance.now();
  const loop = now => { if (!document.body.contains(m)) return; if (playing) { acc += (now - last) / 1000 * per; while (acc >= 1 && playing) { acc -= 1; step(); } } last = now; requestAnimationFrame(loop); };
  draw(); requestAnimationFrame(loop);
}
const _showEndScreenX = showEndScreen;
showEndScreen = function (cid, kind) {
  _showEndScreenX(cid, kind);
  const box = [...document.querySelectorAll('.modal.es .endscreen')].pop();
  if (box && G.ext && G.ext.tl.length > 1) box.insertAdjacentHTML('beforeend', '<div class="btnrow"><button class="btn" data-act="timelapse">▶ Watch the history replay</button></div>');
};

// ------------------------------------------------------------
// 8. The tutorial: a guided first game
// ------------------------------------------------------------
const TUT_STEPS = [
  { t: 'Welcome', s: (T, c) => `You lead ${c.name}, a small kingdom. This short tutorial shows you the basics in about five minutes. Press Next to begin.`, manual: true },
  { t: 'Start time', s: () => 'The game is paused. Press Space, or click a speed button (1x, 2x…) at the top right, to let time run.', ok: () => !G.paused },
  { t: 'Look around', s: () => 'Click one of your provinces on the map (any of the ones in your colour) to see what it has. Drag to move the map and scroll to zoom.', ok: T => V.sel >= 0 && V.sel !== T.sel0 && G.provs[V.sel].owner === T.cid },
  { t: 'Build', s: () => 'Open Construction (the hammer on the left bar) and build something, a Farm for example. Buildings make food, money and goods.', ok: T => buildCount(T.cid) > T.b0 },
  { t: 'Research', s: () => 'Open Research (the flask) and click a technology. New technology unlocks buildings, units and the next era.', ok: T => !!C(T.cid).researching },
  { t: 'Train an army', s: () => 'Open Military (the swords) and train a new division. It takes some days to finish training.', ok: T => G.divs.filter(d => d.owner === T.cid).length > T.d0 },
  { t: 'Move troops', s: () => 'Click one of your unit boxes on the map to select it, then right-click a province to send it there. On a phone: tap the unit, then tap the place.', ok: T => G.divs.some(d => d.owner === T.cid && d.path && d.path.length) },
  { t: 'Diplomacy', s: () => 'Open Diplomacy (the handshake), pick a neighbour and click Improve relations. Friends can become allies.', ok: T => G.countries.some(o => o.alive && o.id !== T.cid && rel(T.cid, o.id) >= (T.r0[o.id] || 0) + 10) },
  { t: 'Go to war', s: T => `Your rival ${C(T.foe).name} is weak, and you already have a war goal against it. Select ${C(T.foe).name} in Diplomacy and click Declare war.`, ok: T => atWar(T.cid, T.foe) },
  { t: 'Conquer', s: T => `Send your divisions into ${C(T.foe).name} and capture a province. Speed up time if you like.`, ok: T => G.provs.some(p => p.owner === T.foe && p.controller === T.cid) || !C(T.foe).alive },
  { t: 'Well done!', s: () => 'You know the basics. Make peace from Diplomacy (Peace conference) to keep what you took. Explore the other tabs: Leaders, Faith, World, Politics and Decisions. Have fun!', manual: true, last: true },
];
const buildCount = cid => { let n = 0; for (const p of G.provs) if (p.owner === cid) n += p.buildings.length; return n; };
function startTutorial() {
  loading('Preparing the tutorial…', () => {
    buildWorld({ seed: 4711, mapType: 'continents', nCountries: 8, era: 1, difficulty: 'easy' });
    G.editorMode = false; G.scenarioName = 'Tutorial';
    const alive = G.countries.filter(c => c.alive && c.nProv >= 4).sort((a, b) => a.nProv - b.nProv);
    const me = alive[Math.floor(alive.length / 2)] || G.countries[0];
    const foes = G.countries.filter(o => o.alive && o.id !== me.id && bordering(me.id, o.id)).sort((a, b) => a.nProv - b.nProv);
    const foe = foes[0];
    G.diplo.treaties = G.diplo.treaties.filter(t => t.a !== foe.id && t.b !== foe.id);
    for (const o of [...G.orgs]) if (o.members.includes(foe.id) && o.type !== 'hre') removeFromOrg(o, foe.id);
    G.divs = G.divs.filter(d => d.owner !== foe.id || d.prov === foe.capital);
    me.wargoals.push(foe.id); me.researching = null; me.pp = Math.max(me.pp, 120);
    startGame(me.id, true);
    const E = ex();
    E.tut = { step: 0, cid: me.id, foe: foe.id, sel0: V.sel, b0: buildCount(me.id), d0: G.divs.filter(d => d.owner === me.id).length, r0: {} };
    for (const o of G.countries) E.tut.r0[o.id] = rel(me.id, o.id);
    renderTutorial();
  });
}
function tutNext() {
  const T = G.ext && G.ext.tut; if (!T) return;
  T.step++;
  if (T.step >= TUT_STEPS.length) { endTutorial(true); return; }
  const c = C(T.cid);
  T.b0 = buildCount(T.cid); T.d0 = G.divs.filter(d => d.owner === T.cid).length; T.sel0 = V.sel;
  for (const o of G.countries) T.r0[o.id] = rel(T.cid, o.id);
  if (TUT_STEPS[T.step].last) { exFlags(T.cid).tutorial = true; if (typeof achLoad === 'function') tickAchievements(); }
  if (c) renderTutorial();
}
function endTutorial(done) { if (G.ext) G.ext.tut = null; const b = document.getElementById('tutbox'); if (b) b.remove(); if (done) toast('Tutorial complete!', 'good'); }
function renderTutorial() {
  const T = G.ext && G.ext.tut;
  let b = document.getElementById('tutbox');
  if (!T || UI.phase !== 'game') { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'tutbox'; document.body.appendChild(b); }
  const S = TUT_STEPS[T.step], c = C(T.cid);
  b.innerHTML = `<small>Tutorial · step ${T.step + 1} of ${TUT_STEPS.length}</small><b>${esc(S.t)}</b><p>${esc(S.s(T, c) || '')}</p><div class="btnrow">${S.manual ? `<button class="btn sm primary" data-act2="tutnext">${S.last ? 'Finish' : 'Next'}</button>` : '<span class="muted">Do this to continue…</span>'}<button class="btn sm" data-act2="tutskip">${S.last ? 'Close' : 'Skip tutorial'}</button></div>`;
}
// steps that are not "manual" complete on their own
setInterval(() => {
  try {
    const T = G.ext && G.ext.tut;
    if (!T) { const b = document.getElementById('tutbox'); if (b) b.remove(); return; }
    if (UI.phase !== 'game') { const b = document.getElementById('tutbox'); if (b) b.hidden = true; return; }
    const b = document.getElementById('tutbox'); if (!b) renderTutorial(); else b.hidden = false;
    const S = TUT_STEPS[T.step];
    if (S && !S.manual && S.ok(T)) { tutNext(); toast('✓ ' + S.t, 'good'); }
  } catch (e) { /* the game may be between worlds */ }
}, 600);

// ------------------------------------------------------------
// 9. More story scenarios: the Fall of Rome, the Mongols, the Thirty Years' War, the Cold War
// ------------------------------------------------------------
Object.assign(CITY, {
  Ravenna: [12.2, 44.42], Carthage: [10.32, 36.85], Toledo: [-4.02, 39.86], Trier: [6.64, 49.75], Milan: [9.19, 45.46], Athens: [23.73, 37.98], Antioch: [36.16, 36.2], Alexandria: [29.92, 31.2],
  Karakorum: [102.8, 47.2], Beijing: [116.4, 39.9], Baghdad: [44.36, 33.31], Kyiv: [30.52, 50.45], Samarkand: [66.96, 39.65], Delhi: [77.2, 28.6], Hangzhou: [120.15, 30.27], Zhongxing: [106.27, 38.47],
  Stockholm: [18.07, 59.33], Havana: [-82.37, 23.11], Seoul: [126.98, 37.57], Hanoi: [105.85, 21.03], Saigon: [106.66, 10.78], Magdeburg: [11.63, 52.13], Munich: [11.58, 48.14], Brussels: [4.35, 50.85],
  Bonn: [7.1, 50.73], Taipei: [121.56, 25.03], Copenhagen: [12.57, 55.68], Heidelberg: [8.67, 49.4], Dresden: [13.74, 51.05],
});
// Give every province whose centre passes `test(lon, lat, p)` to a nation (made new, or an existing one renamed)
function carve(spec) {
  const rng = Math.random;
  const ps = G.provs.filter(p => (p.owner >= 0 || spec.unclaimed) && (!spec.from || (C(p.owner) && spec.from.includes(C(p.owner).name))) && spec.test(...lonLat(p), p));
  if (!ps.length && !spec.reuse) return null;
  let c = spec.reuse ? G.countries.find(x => x.alive && x.name === spec.reuse) : null;
  const col = spec.color || hsl2rgb(rng() * 360, 0.45, 0.48);
  if (c) { if (spec.name) c.name = spec.name; if (spec.adj) c.adj = spec.adj; if (spec.color) c.color = spec.color; if (spec.flag) c.flag = spec.flag; }
  else {
    if (!ps.length) return null;
    c = newCountry({ name: spec.name, adj: spec.adj || adjectiveOf(spec.name), color: col, flag: spec.flag || null, gov: spec.gov || 'tribal', ideology: spec.ideo || 'Traditionalist', personality: spec.pers || 'expansionist', culture: spec.culture || spec.adj || adjectiveOf(spec.name), religion: ps[0].religion, leader: randomName(), capital: ps[0].id });
    grantStartTechs(c, G.era); c.era = countryEra(c); initCountryEconomy(c, rng);
    c._carved = true;
  }
  if (spec.gov) c.gov = spec.gov; if (spec.ideo) c.ideology = spec.ideo;
  const ids = new Set(ps.map(p => p.id));
  for (const p of ps) { p.owner = p.controller = c.id; p.culture = c.culture; p.core = [c.id]; p.siege = null; markDirty(p); }
  G.divs = G.divs.filter(d => !(ids.has(d.prov) && d.owner !== c.id));
  if (spec.cap) { const [x, y] = G.geo.real.proj.fwd(spec.cap[0], spec.cap[1]); const mine = G.provs.filter(p => p.owner === c.id); if (mine.length) c.capital = mine.reduce((b, p) => Math.hypot(p.cx - x, p.cy - y) < Math.hypot(b.cx - x, b.cy - y) ? p : b, mine[0]).id; }
  else if (!G.provs[c.capital] || G.provs[c.capital].owner !== c.id) relocateCapital(c);
  if (spec.capName && G.provs[c.capital]) G.provs[c.capital].name = spec.capName;
  return c;
}
// Merge whole nations into one
function mergeInto(host, names, spec) {
  const h = G.countries.find(c => c.alive && c.name === host);
  if (!h) return null;
  const set = new Set(names);
  return carve(Object.assign({ reuse: host }, spec, { test: (lon, lat, p) => set.has(C(p.owner).name) || p.owner === h.id }));
}
// After carving: nations left without land vanish quietly, new nations get an army, the news is cleared
function finishCarve() {
  for (const c of G.countries) if (c.alive && !G.provs.some(p => p.owner === c.id)) killCountry(c);
  for (const c of G.countries) if (c.alive) { if (!G.provs[c.capital] || G.provs[c.capital].owner !== c.id) relocateCapital(c); if (c._carved && !G.divs.some(d => d.owner === c.id)) initArmy(c, Math.random); delete c._carved; }
  G._bord = null; G._gbd = null;
  updateCountryAggregates();
  G.notes = []; G.news = []; G.popups = [];
  G.mapDirty = true;
}
const N2 = name => G.countries.find(c => c.alive && c.name === name) || null;
const EAGLE = (bg, fg) => specToFlag(['solid', bg, bg, bg, 'eagle', fg, 0.45], [0, 0, 0]);
STORIES.push(
  {
    id: 'rome', name: 'The Fall of Rome', year: 406, map: 'europe', borders: '1200', era: 0, seed: 406,
    text: 'The last day of 406. The Rhine has frozen and Vandals, Alans and Suebi are pouring into Gaul. Alaric\'s Visigoths threaten Italy and the Huns press in from the steppe. Can the Western Empire survive its final century?',
    suggest: ['Western Roman Empire', 'Eastern Roman Empire', 'Visigoths', 'Vandals', 'Huns', 'Franks', 'Sassanid Persia'],
    setup() {
      const west = carve({ name: 'Western Roman Empire', adj: 'Roman', culture: 'Roman', color: [150, 40, 60], flag: EAGLE('#7a1424', '#f2c230'), gov: 'empire', ideo: 'Traditionalist', pers: 'defensive', cap: [12.2, 44.42], capName: 'Ravenna',
        test: (lon, lat) => (lon < 7.5 && lat < 51.5 && lon > -10 && lat > 35.5) || (lon > -6 && lon < 2 && lat > 49.8 && lat < 55.2) || (lat < 48 && lon >= 6 && lon < 19 && lat > 36) || (lat < 37.6 && lat > 28 && lon < 19 && lon > -10) });
      const east = carve({ name: 'Eastern Roman Empire', adj: 'Roman', culture: 'Greek', color: [120, 60, 150], flag: EAGLE('#4b1f6e', '#f2c230'), gov: 'empire', ideo: 'Theocratic', pers: 'defensive', cap: [28.98, 41.01], capName: 'Constantinople',
        test: (lon, lat) => lon >= 19 && lon <= 41 && lat >= 24 && lat <= 45.3 && !(lat < 33 && lon > 36) });
      const goths = carve({ name: 'Visigoths', adj: 'Gothic', color: [70, 110, 150], gov: 'tribal', cap: [20.5, 43.5], test: (lon, lat) => lon >= 19 && lon < 23 && lat >= 42.5 && lat <= 45.3 });
      const vandals = carve({ name: 'Vandals', adj: 'Vandal', color: [160, 120, 50], gov: 'tribal', cap: [8.5, 49.5], test: (lon, lat) => lon >= 7.5 && lon < 12 && lat >= 48 && lat < 51 });
      carve({ name: 'Suebi', adj: 'Suebian', color: [110, 140, 70], gov: 'tribal', test: (lon, lat) => lon >= 12 && lon < 16 && lat >= 48 && lat < 51.5 });
      const franks = carve({ name: 'Franks', adj: 'Frankish', color: [60, 90, 170], gov: 'tribal', test: (lon, lat) => lon >= 5 && lon < 10 && lat >= 51 && lat < 53.5 });
      carve({ name: 'Saxons', adj: 'Saxon', color: [170, 80, 60], gov: 'tribal', test: (lon, lat) => lon >= 7 && lon < 12.5 && lat >= 53.5 && lat < 56 });
      const huns = carve({ name: 'Huns', adj: 'Hunnic', color: [190, 150, 70], gov: 'tribal', ideo: 'Autocratic', cap: [20.2, 46.6], test: (lon, lat) => lon >= 16 && lon < 30 && lat >= 45.3 && lat < 49.5 });
      carve({ name: 'Ostrogoths', adj: 'Ostrogothic', color: [90, 150, 140], gov: 'tribal', test: (lon, lat) => lon >= 30 && lon < 42 && lat >= 45.3 && lat < 50.5 });
      carve({ name: 'Picts', adj: 'Pictish', color: [80, 120, 90], gov: 'tribal', test: (lon, lat) => lat >= 55.2 && lon < -1 && lon > -8 });
      carve({ name: 'Gaels', adj: 'Gaelic', color: [70, 150, 80], gov: 'tribal', test: (lon, lat) => lon <= -5.5 && lat > 51.2 && lat < 55.6 });
      carve({ name: 'Slavs', adj: 'Slavic', color: [150, 100, 130], gov: 'tribal', test: (lon, lat) => lon >= 12.5 && lon < 40 && lat >= 49.5 && lat < 62 });
      carve({ name: 'Norse', adj: 'Norse', color: [70, 100, 130], gov: 'tribal', test: (lon, lat) => lat >= 56 && lon > 4 && lon < 32 });
      carve({ name: 'Northern Tribes', adj: 'Finnic', color: [110, 130, 120], gov: 'tribal', test: (lon, lat) => lat >= 56 && !(lon > 4 && lon < 32) && !(lon >= 12.5 && lon < 40 && lat < 62) });
      carve({ name: 'Sassanid Persia', adj: 'Persian', color: [170, 130, 60], gov: 'absolute', ideo: 'Theocratic', test: (lon, lat) => lon > 41 && lat < 41 });
      carve({ name: 'Sarmatians', adj: 'Sarmatian', color: [140, 110, 90], gov: 'tribal', test: (lon, lat) => lon >= 40 && lat >= 41 });
      carve({ name: 'Berbers', adj: 'Berber', color: [190, 160, 110], gov: 'tribal', test: (lon, lat) => lat < 28 && lon < 25 });
      // stray provinces of medieval states join the neighbouring people
      const ok = new Set(G.countries.filter(c => c._carved || c.id === (west && west.id) || c.id === (east && east.id)).map(c => c.id));
      for (let pass = 0; pass < 8; pass++) for (const p of G.provs) if (p.owner >= 0 && !ok.has(p.owner)) { const n = p.neighbors.map(i => G.provs[i]).find(q => ok.has(q.owner)); if (n) { p.owner = p.controller = n.owner; p.culture = C(n.owner).culture; p.core = [n.owner]; markDirty(p); } }
      finishCarve();
      G.orgs = [];
      storyAlly(west, east);
      storyBoost(west, 1.5, 4); storyBoost(east, 1.4, 3); storyBoost(huns, 1.6, 4); storyBoost(goths, 1.3, 2);
      if (west && east) { west.religion = east.religion; for (const p of G.provs) if (p.owner === west.id || p.owner === east.id) p.religion = west.religion; }
      storyWar(vandals, west, 'Crossing of the Rhine'); storyWar(goths, west, 'March on Rome');
    },
    goals: {
      'Western Roman Empire': [hold('Rome', 'Western Roman Empire', 476), hold('Ravenna', 'Western Roman Empire', 476), hold('Carthage', 'Western Roman Empire', 476)],
      'Eastern Roman Empire': [hold('Constantinople', 'Eastern Roman Empire', 476), take('Rome', 'Western Roman Empire')],
      Visigoths: [take('Rome', 'Western Roman Empire'), take('Toledo', 'Western Roman Empire')],
      Vandals: [take('Carthage', 'Western Roman Empire'), take('Rome', 'Western Roman Empire')],
      Huns: [take('Constantinople', 'Eastern Roman Empire'), take('Rome', 'Western Roman Empire')],
      Franks: [take('Paris', 'Western Roman Empire'), take('Trier', 'Western Roman Empire')],
      default: [survive(476)],
    },
  },
  {
    id: 'mongols', name: 'The Mongol Invasions', year: 1206, map: 'world', borders: '1200', era: 0, seed: 1206,
    text: '1206. Temüjin has united the steppe tribes and taken the title Genghis Khan. His horsemen are about to fall on the Xixia, the Jin in the north of China, the Khwarazmian Shah and the princes of Rus. Ride with the Khan, or stop him.',
    suggest: ['Mongol Empire', 'Song Empire', 'Jin Dynasty', 'Xixia', 'Khwarazmian dynasty', 'Principality of Kyiv', 'Sultanate of Delhi'],
    setup(N) {
      const mon = N('Mongol Empire'), xia = N('Xixia'), jin = N('Liao');
      if (jin) { jin.name = 'Jin Dynasty'; jin.adj = 'Jurchen'; }
      storyGov(mon, 'tribal', 'Autocratic');
      storyBoost(mon, 3, 10); if (mon) { mon.personality = 'expansionist'; mon.equip.arms *= 1.5; }
      storyWar(mon, xia, 'Tribute from the Tanguts');
    },
    goals: {
      'Mongol Empire': [take('Zhongxing', 'Xixia'), take('Beijing', 'Jin Dynasty'), take('Samarkand', 'Khwarazmian dynasty'), take('Kyiv', 'Principality of Kyiv'), take('Baghdad', 'Buwayhid Emirates')],
      'Song Empire': [hold('Hangzhou', 'Song Empire', 1280)],
      'Jin Dynasty': [hold('Beijing', 'Jin Dynasty', 1235)],
      Xixia: [hold('Zhongxing', 'Xixia', 1228)],
      default: [survive(1260)],
    },
  },
  {
    id: 'thirty', name: 'The Thirty Years\' War', year: 1618, map: 'europe', borders: '1530', era: 1, seed: 1618,
    text: 'May 1618. Protestant nobles throw the Emperor\'s envoys out of a window in Prague, and Bohemia rises against Habsburg rule. The war will drag in the German princes, Denmark, Sweden, Spain and France.',
    suggest: ['Austria', 'Bohemia', 'Sweden', 'France', 'Spain', 'Bavaria', 'Saxony', 'Denmark-Norway', 'Palatinate'],
    setup(N) {
      const boh = carve({ reuse: 'Bohemia', from: ['Austria', 'Bohemia', 'Silesia'], test: (lon, lat) => lon >= 12.1 && lon < 18.9 && lat >= 48.6 && lat < 51.1, cap: [14.42, 50.08] });
      carve({ reuse: 'Palatinate', test: (lon, lat, p) => C(p.owner) && C(p.owner).name === 'Palatinate' || (lon >= 7.6 && lon < 9.2 && lat >= 48.9 && lat < 50) });
      finishCarve();
      const au = N('Austria'), sp = N('Spain'), ba = N('Bavaria'), sw = N('Sweden'), fr = N('France'), pal = N('Palatinate'), dk = N('Denmark-Norway'), sax = N('Saxony');
      storyGov(au, 'empire', 'Theocratic'); storyGov(boh, 'constitutional', 'Liberal'); storyGov(sw, 'absolute', 'Nationalist');
      storyAlly(au, sp); storyAlly(au, ba); storyAlly(boh, pal); storyAlly(sw, sax);
      storyBoost(au, 1.6, 4); storyBoost(sw, 2, 4); storyBoost(boh, 1.5, 3);
      if (sw) sw.equip.ships = Math.max(sw.equip.ships || 0, 12);
      // the Protestant cause is its own faith
      if (boh) {
        const from = boh.religion, name = 'Reformed ' + from.replace(/^Reformed /, '');
        if (!RELIGIONS.includes(name)) { ex().rels.push({ name, from, day: 0, founder: boh.id }); syncReligions(); ex().schism = { name, from, day: 0, until: 60 * 365, founder: boh.id }; }
        for (const x of [boh, sw, pal, dk, sax]) if (x) { x.religion = name; for (const p of G.provs) if (p.owner === x.id) p.religion = name; }
      }
      storyWar(au, boh, 'Defenestration of Prague');
      void fr;
    },
    goals: {
      Austria: [take('Prague', 'Bohemia'), hold('Vienna', 'Austria', 1648)],
      Bohemia: [hold('Prague', 'Bohemia', 1648), take('Vienna', 'Austria')],
      Sweden: [take('Magdeburg', 'Brandenburg'), take('Munich', 'Bavaria'), hold('Stockholm', 'Sweden', 1648)],
      France: [take('Brussels', 'Habsburg Netherlands'), hold('Paris', 'France', 1648)],
      Spain: [hold('Madrid', 'Spain', 1648), hold('Brussels', 'Habsburg Netherlands', 1648)],
      Bavaria: [take('Heidelberg', 'Palatinate'), hold('Munich', 'Bavaria', 1648)],
      'Denmark-Norway': [hold('Copenhagen', 'Denmark-Norway', 1648)],
      default: [survive(1648)],
    },
  },
  {
    id: 'coldwar', name: 'The Cold War', year: 1962, map: 'world', borders: 'modern', era: 4, seed: 1962,
    text: 'October 1962. Soviet missiles have been found on Cuba and the world stands on the edge of nuclear war. NATO faces the Warsaw Pact across a divided Germany. Keep the peace, or win the struggle between East and West.',
    suggest: ['United States', 'USSR', 'Cuba', 'West Germany', 'East Germany', 'United Kingdom', 'France', 'China', 'North Vietnam'],
    setup(N) {
      const ussr = mergeInto('Russia', ['Ukraine', 'Belarus', 'Moldova', 'Lithuania', 'Latvia', 'Estonia', 'Georgia', 'Armenia', 'Azerbaijan', 'Kazakhstan', 'Uzbekistan', 'Turkmenistan', 'Kyrgyzstan', 'Tajikistan'], { name: 'USSR', adj: 'Soviet', color: [175, 35, 35], flag: realFlag('USSR', null, [175, 35, 35], 1938) || specToFlag(['solid', '#c8102e', '#c8102e', '#c8102e', 'star', '#f2c230', 0.3, 0.22, 0.25], [200, 16, 46]), gov: 'socialist', ideo: 'Socialist' });
      mergeInto('Serbia', ['Croatia', 'Slovenia', 'Bosnia', 'Montenegro', 'North Macedonia', 'Kosovo'], { name: 'Yugoslavia', adj: 'Yugoslav', color: [90, 110, 170], flag: realFlag('Yugoslavia', null, [90, 110, 170], 1938), gov: 'socialist', ideo: 'Socialist' });
      mergeInto('Czechia', ['Slovakia'], { name: 'Czechoslovakia', adj: 'Czechoslovak', flag: realFlag('Czechoslovakia', null, [60, 110, 170], 1938), gov: 'socialist', ideo: 'Socialist' });
      const gdr = carve({ name: 'East Germany', adj: 'East German', culture: 'German', color: [150, 60, 70], flag: specToFlag(['htri', '#111111', '#dd0000', '#ffce00', 'circle', '#ffce00', 0.3], [17, 17, 17]), gov: 'socialist', ideo: 'Socialist', from: ['Germany'], cap: [13.4, 52.52], capName: 'Berlin', test: (lon, lat) => lon >= 10.6 && lat >= 50.2 });
      const frg = N('Germany'); if (frg) { frg.name = 'West Germany'; frg.adj = 'West German'; }
      if (frg) { const [x, y] = G.geo.real.proj.fwd(7.1, 50.73); const mine = G.provs.filter(p => p.owner === frg.id); if (mine.length) { frg.capital = mine.reduce((b, p) => Math.hypot(p.cx - x, p.cy - y) < Math.hypot(b.cx - x, b.cy - y) ? p : b, mine[0]).id; G.provs[frg.capital].name = 'Bonn'; } }
      const nv = carve({ name: 'North Vietnam', adj: 'Vietnamese', culture: 'Vietnamese', color: [180, 50, 50], gov: 'socialist', ideo: 'Socialist', from: ['Vietnam'], cap: [105.85, 21.03], test: (lon, lat) => lat >= 17 });
      const sv = N('Vietnam'); if (sv) { sv.name = 'South Vietnam'; sv.adj = 'South Vietnamese'; }
      finishCarve();
      const us = N('United States'), cuba = N('Cuba'), cn = N('China');
      storyGov(us, 'democracy', 'Liberal'); storyGov(cuba, 'socialist', 'Socialist'); storyGov(cn, 'socialist', 'Socialist'); storyGov(N('North Korea'), 'socialist', 'Socialist');
      for (const n of ['United Kingdom', 'France', 'West Germany', 'Italy', 'Canada', 'Netherlands', 'Belgium', 'Norway', 'Denmark']) storyGov(N(n), N(n) && MONARCHIC.includes(N(n).gov) ? 'constitutional' : 'democracy', 'Liberal');
      const nato = ['United States', 'United Kingdom', 'France', 'West Germany', 'Italy', 'Canada', 'Netherlands', 'Belgium', 'Luxembourg', 'Norway', 'Denmark', 'Portugal', 'Greece', 'Turkey', 'Iceland'].map(N).filter(Boolean);
      const warsaw = ['USSR', 'Poland', 'East Germany', 'Czechoslovakia', 'Hungary', 'Romania', 'Bulgaria', 'Albania'].map(N).filter(Boolean);
      for (const x of warsaw) storyGov(x, 'socialist', 'Socialist');
      G.orgs = G.orgs.filter(o => o.type === 'hre');
      if (us) { const o = foundOrg(us.id, { name: 'NATO', type: 'military', color: '#1f3c88', desc: 'The North Atlantic Treaty: an attack on one is an attack on all.' }); o.members = nato.map(x => x.id); }
      if (ussr) { const o = foundOrg(ussr.id, { name: 'Warsaw Pact', type: 'military', color: '#a01818', desc: 'The Soviet-led alliance of the Eastern Bloc.' }); o.members = warsaw.map(x => x.id); }
      for (const a of nato) for (const b of warsaw) G.diplo.rel[pairKey(a.id, b.id)] = -70;
      for (const a of nato) for (const b of nato) if (a.id < b.id) G.diplo.rel[pairKey(a.id, b.id)] = 60;
      for (const a of warsaw) for (const b of warsaw) if (a.id < b.id) G.diplo.rel[pairKey(a.id, b.id)] = 60;
      storyAlly(ussr, cuba); storyAlly(ussr, nv); storyAlly(cn, N('North Korea')); storyAlly(us, N('South Korea')); storyAlly(us, sv);
      if (us) us.equip.nukes = 12;
      if (ussr) ussr.equip.nukes = 10;
      storyBoost(us, 1.5, 4); storyBoost(ussr, 1.5, 4);
      storyWar(nv, sv, 'Reunification of Vietnam');
      G.notes = []; G.news = [];
      void gdr;
    },
    goals: {
      'United States': [hold('Washington', 'United States', 1991), take('Havana', 'Cuba')],
      USSR: [hold('Moscow', 'USSR', 1991), take('Bonn', 'West Germany')],
      Cuba: [hold('Havana', 'Cuba', 1991)],
      'West Germany': [hold('Bonn', 'West Germany', 1991), take('Berlin', 'East Germany')],
      'East Germany': [hold('Berlin', 'East Germany', 1991), take('Bonn', 'West Germany')],
      China: [hold('Beijing', 'China', 1991), take('Taipei', 'Taiwan')],
      'North Vietnam': [take('Saigon', 'South Vietnam')],
      'South Vietnam': [hold('Saigon', 'South Vietnam', 1975)],
      default: [survive(1991)],
    },
  },
);

// ------------------------------------------------------------
// Hooks into the simulation
// ------------------------------------------------------------
const _techBonusX = techBonus;
techBonus = function (c) {
  const b = _techBonusX(c);
  if (!G.ext) return b;
  for (const fx of [leaderFx(c), wonderFx(c)]) for (const k in fx) b[k] = (b[k] || 0) + fx[k];
  const oe = overextension(c); if (oe) b.stab = (b.stab || 0) - oe;
  if (G.ext.un && G.ext.un.sanctions[c.id]) b.money = (b.money || 0) - 0.05;
  return b;
};
const _dailyTickX = dailyTick;
dailyTick = function () {
  _dailyTickX();
  if (!G.ext) return;
  try { tickSeasons(); tickWonders(); } catch (e) { console.warn('extras daily', e); }
};
function extrasMonthly() {
  const E = ex(); syncReligions();
  E.gens = E.gens.filter(g => C(g.owner) && C(g.owner).alive);
  for (const c of [...G.countries]) {
    if (!c.alive || !c.nProv) continue;
    try {
      tickRuler(c);
      if (G.day < 40 && !exFlags(c.id).gseed) { exFlags(c.id).gseed = true; seedGenerals(c); }
      tickGenerals(c);
      for (const k in (E.spy[c.id] || {})) E.spy[c.id][k] = Math.max(0, E.spy[c.id][k] - 1);
      if (c.ai) { tickSpyAI(c); tickHolyWarAI(c); tickWonderAI(c); }
    } catch (e) { console.warn('extras', c.name, e); }
  }
  try { tickFaithCulture(); } catch (e) { console.warn('faith', e); }
  try { tickCouncil(); } catch (e) { console.warn('council', e); }
  try { tlRecord(); } catch (e) { console.warn('timelapse', e); }
}
const _historyMonthlyX = historyMonthly;
historyMonthly = function () { _historyMonthlyX(); extrasMonthly(); };
const _buildWorldX = buildWorld;
buildWorld = function (params) {
  G.ext = null; G._tlLast = null;
  RELIGIONS.length = 4;
  const r = _buildWorldX(params);
  ex();
  for (const c of G.countries) if (c.alive) { ensureLeader(c); if (!gensOf(c.id).length && !c.micro) addGeneral(c); }
  tlRecord(true);
  return r;
};
const _deserializeX = deserialize;
deserialize = function (json) { const s = _deserializeX(json); G._tlLast = null; RELIGIONS.length = 4; if (G.ext) syncReligions(); return s; };
// a story's setup can rename or create nations: give them their rulers and generals at the start
STORIES.forEach(s => { const f = s.setup; s.setup = function (N) { f.call(this, N); ex().lead = {}; ex().gens = ex().gens.filter(g => C(g.owner) && C(g.owner).alive); for (const c of G.countries) if (c.alive) { ensureLeader(c); seedGenerals(c); if (!gensOf(c.id).length && !c.micro) addGeneral(c); exFlags(c.id).gseed = true; assignGenerals(c); } ex().tl = []; G._tlLast = null; tlRecord(true); }; });

// ------------------------------------------------------------
// Achievements
// ------------------------------------------------------------
ACHIEVEMENTS.push(
  { id: 'student', name: 'Quick Learner', desc: 'Finish the tutorial.', ok: c => exFlags(c.id).tutorial },
  { id: 'spycoup', name: 'Kingmaker', desc: 'Topple a foreign government with a spy coup.', ok: c => exFlags(c.id).coup },
  { id: 'spy10', name: 'License to Spy', desc: 'Carry out 10 successful spy operations.', ok: c => (exFlags(c.id).spyOps || 0) >= 10 },
  { id: 'wonder', name: 'Wonder of the World', desc: 'Complete a wonder.', ok: c => (exFlags(c.id).wonder || 0) >= 1 },
  { id: 'wonder3', name: 'Seven Wonders', desc: 'Own 3 wonders at the same time.', ok: c => WONDERS.filter(w => hasWonder(c, w.id)).length >= 3 },
  { id: 'legend', name: 'Legendary Commander', desc: 'Have a general reach skill 5 through battle.', ok: c => exFlags(c.id).legend },
  { id: 'schism', name: 'Here I Stand', desc: 'Start a new faith in your country.', ok: c => exFlags(c.id).schism },
  { id: 'unpass', name: 'Voice of the World', desc: 'Pass a resolution you proposed in the world council.', ok: c => exFlags(c.id).unPassed },
  { id: 'longreign', name: 'Long Live the King', desc: 'Have one ruler reign for 40 years.', ok: c => { const L = leaderOf(c); return !!L && G.day - L.since >= 40 * 365; } },
  { id: 'rome406', name: 'The Eternal City', desc: 'Complete the Fall of Rome as the Western Roman Empire.', ok: c => polFlags(c.id).storyWon && G.pol.story && G.pol.story.id === 'rome' && c.name === 'Western Roman Empire' },
);

// ------------------------------------------------------------
// News
// ------------------------------------------------------------
Object.assign(NEWS_WRITERS, {
  rulerdied({ cid, old, age, crisis }) { const a = C(cid); return { h: `${old.toUpperCase()} IS DEAD`, s: crisis ? 'A disputed succession' : `${a.name} mourns`, b: `${old} of ${a.name} has died at the age of ${age}. ${a.leader} now rules.${crisis ? ' Rival claimants are already gathering support at court.' : ''}`, p: a.capital, c: [cid], i: 1 }; },
  spyscandal({ a, t }) { const A = C(a), T = C(t); return { h: 'SPY RING EXPOSED', s: `${A.name} agents caught in ${T.name}`, b: `Security services in ${T.name} have arrested agents working for ${A.name}. The government has called it an outrage.`, p: T.capital, c: [t, a], i: 1 }; },
  schism({ cid, name, from }) { const a = C(cid); return { h: `A NEW FAITH: THE ${name.toUpperCase()}`, s: `Break with the ${from}`, b: `Preachers in ${a.name} have broken away from the ${from}. The ${name} is spreading fast, and rulers across the region must choose a side.`, p: a.capital, c: [cid], i: 2 }; },
  holywar({ a, t }) { const A = C(a), T = C(t); return { h: `HOLY WAR ON ${T.name.toUpperCase()}`, s: `${A.name} calls the faithful to arms`, b: `${A.leader} of ${A.name} has declared a holy war against ${T.name}. Volunteers are flocking to the banners.`, p: T.capital, c: [a, t], i: 2 }; },
  council({ kind, name, title, pass, yes, no, veto }) {
    if (kind === 'founded') return { h: `THE ${name.toUpperCase()} IS FOUNDED`, s: 'Every nation has a seat', b: `Delegates from across the world have gathered to found the ${name}. Members can vote on sanctions, condemnations, aid, and bans on the worst weapons.`, c: [], i: 2 };
    if (kind === 'renamed') return { h: 'THE UNITED NATIONS', s: 'A new world body', b: 'The old League of Nations is gone. The new United Nations gives the five strongest powers a veto over sanctions and condemnations.', c: [], i: 2 };
    return { h: `${name.toUpperCase()}: ${pass ? 'RESOLUTION PASSES' : veto && veto.length ? 'VETOED' : 'RESOLUTION FAILS'}`, s: title, b: `"${title}": ${yes} for, ${no} against.${veto && veto.length ? ` Vetoed by ${veto.join(', ')}.` : ''}`, c: [], i: 1 };
  },
  wonder({ cid, w, p }) { const a = C(cid); return { h: `THE ${w.toUpperCase()} IS COMPLETE`, s: `A marvel in ${G.provs[p] ? G.provs[p].name : a.name}`, b: `After years of work, ${a.name} has finished the ${w}. Visitors are already arriving from abroad.`, p, c: [cid], i: 1 }; },
});

// ------------------------------------------------------------
// Commands (multiplayer-safe)
// ------------------------------------------------------------
Object.assign(COMMANDS, {
  renameleader(c, a) {
    const name = String(a.name || '').trim().slice(0, 40);
    if (!name) return R(false, 'Enter a name.');
    const L = ensureLeader(c);
    if (a.who === 'ruler') { L.name = name; c.leader = name; return R(true, `Your ruler is now called ${name}.`); }
    if (a.who === 'heir') { if (!L.heir) return R(false, 'You have no heir.'); L.heir.name = name; return R(true, `Your heir is now called ${name}.`); }
    const g = ex().gens.find(x => x.id === a.id && x.owner === c.id); if (!g) return R(false, 'No such general.');
    g.name = name; return R(true, `Your general is now called ${name}.`);
  },
  hiregeneral(c) {
    if (gensOf(c.id).length >= 6) return R(false, 'You already have 6 generals.');
    if (c.pp < 30) return R(false, 'Needs 30 political power.');
    c.pp -= 30; const g = addGeneral(c); assignGenerals(c);
    return R(true, `${g.name} has joined your general staff.`);
  },
  dismissgeneral(c, a) { const E = ex(); const g = E.gens.find(x => x.id === a.id && x.owner === c.id); if (!g) return null; E.gens = E.gens.filter(x => x !== g); assignGenerals(c); return R(true, `${g.name} has been dismissed.`); },
  spy(c, a) { return spyOp(c.id, a.t, a.op); },
  convert(c, a) {
    const ps = (c._provs || []).filter(p => p.religion !== c.religion).sort((x, y) => y.pop - x.pop).slice(0, a.all ? 5 : 1);
    if (!ps.length) return R(false, 'All your provinces already share your faith.');
    const pp = 8 * ps.length, money = 20 * (1 + c.era) * ps.length / (convMul(c) > 1 ? 2 : 1);
    if (c.pp < pp || c.treasury < money) return R(false, `Needs ${pp} political power and ${Math.round(money)} money.`);
    c.pp -= pp; c.treasury -= money; c.stability = Math.max(0, c.stability - ps.length);
    for (const p of ps) { p.religion = c.religion; markDirty(p); }
    return R(true, `Missionaries have converted ${ps.map(p => p.name).join(', ')}.`);
  },
  staterel(c, a) {
    if (!RELIGIONS.includes(a.r) || a.r === c.religion) return R(false, 'Choose a different faith.');
    if (c.pp < 80) return R(false, 'Needs 80 political power.');
    c.pp -= 80; adoptFaith(c, a.r); c.stability = Math.max(0, c.stability - 10);
    return R(true, `${c.name} now follows the ${a.r}. (−80 political power, −20 stability)`);
  },
  cultpol(c, a) { if (!CULT_POL[a.v]) return null; ex().cpol[c.id] = a.v; return R(true, `Culture policy: ${CULT_POL[a.v].name}.`); },
  holywar(c, a) { return holyWar(c, a.t); },
  unpropose(c, a) { return propose(c.id, a.kind, a.t); },
  unvote(c, a) { const U = ex().un, P = U && U.props.find(x => !x.done); if (!P) return R(false, 'Nothing is being voted on.'); castVote(P.id, c.id, a.v); return R(true, 'Your vote has been cast.'); },
  unlobby(c, a) { return lobby(c, a.side); },
  unleave(c) { const U = ex().un; if (!U) return null; U.left[c.id] = !U.left[c.id]; return R(true, U.left[c.id] ? `You have left the ${U.name}.` : `You have rejoined the ${U.name}.`); },
  wonder(c, a) { return startWonder(c, a.id); },
});

// ------------------------------------------------------------
// Panels: Leaders & Spies, Faith & Culture, World
// ------------------------------------------------------------
ICONS.leaders = '<path d="M4 18h16l-1.5-9-4 4L12 6l-2.5 7-4-4zM5 21h14"/>';
ICONS.faith = '<path d="M12 2v20M7 7h10M6 22h12"/>';
ICONS.world = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>';
Object.assign(PANEL_TITLES, { leaders: 'Leaders & Spies', faith: 'Faith & Culture', world: 'The World' });
const traitTags = ts => ts.map(t => `<span class="trait ${TRAITS[t].bad ? 'bad' : ''}" data-tip="${esc(TRAITS[t].text)}">${esc(TRAITS[t].name)}</span>`).join(' ');
PANELS.leaders = function (c) {
  const L = ensureLeader(c);
  let html = `<h4>Ruler</h4><div class="card"><div class="row"><span><b>${esc(L.name)}</b> <small>age ${ageOf(L)}, ruling since ${dateOf(L.since).y}</small></span><button class="btn sm" data-act="rnleader" data-id="ruler">Rename</button></div><div>${traitTags(L.traits)}</div></div>`;
  if (L.heir) html += `<div class="card"><div class="row"><span>Heir: <b>${esc(L.heir.name)}</b> <small>age ${ageOf(L.heir)}</small></span><button class="btn sm" data-act="rnleader" data-id="heir">Rename</button></div><div>${traitTags(L.heir.traits)}</div></div>`;
  html += `<p class="muted">${MONARCHIC.includes(c.gov) ? 'When your ruler dies the heir takes the throne. If the country is unstable, the succession can be disputed.' : 'Your leader changes at elections, coups and revolutions, or on death.'}</p>`;
  // generals
  const gens = gensOf(c.id), divs = new Map(G.divs.filter(d => d.owner === c.id).map(d => [d.id, d]));
  html += `<h4>Generals (${gens.length}/6)</h4>` + (gens.length ? gens.map(g => { const d = divs.get(g.div); return `<div class="row"><span><b>${esc(g.name)}</b> <small>${genRank(g.skill)} · skill ${g.skill} · ${g.wins} wins${d ? ' · leads ' + esc(d.name) : ' · no division'}</small></span><span><button class="btn sm" data-act="rngen" data-id="${g.id}">Rename</button> <button class="x sm" data-act="dismissgen" data-id="${g.id}" aria-label="Dismiss">×</button></span></div><div class="gbar">${bar(g.xp / 100)}</div>`; }).join('') : '<p class="muted">You have no generals.</p>');
  html += `<p class="muted">Each general leads one division and gives it +5% combat per skill level. Generals gain experience by winning battles and can fall when their division is destroyed. They are assigned to your strongest divisions automatically.</p><div class="btnrow"><button class="btn sm" data-act="hiregen" ${gens.length >= 6 || c.pp < 30 ? 'disabled' : ''}>Hire a general <small>30 PP</small></button></div>`;
  // spies
  const nets = Object.entries(ex().spy[c.id] || {}).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]);
  html += `<h4>Spy networks</h4>` + (nets.length ? nets.map(([t, v]) => C(+t) && C(+t).alive ? row(esc(C(+t).name), `${Math.round(v)}`) : '').join('') : '<p class="muted">You have no spies abroad yet.</p>') + '<p class="muted">Run spy operations from the Diplomacy tab: select a nation and use the Intelligence section. Networks slowly shrink unless you keep investing.</p>';
  const against = G.countries.filter(o => o.alive && spyNet(o.id, c.id) >= 20);
  if (against.length) html += `<p class="warn">Suspected foreign spy networks in ${esc(c.name)}: ${against.map(o => esc(o.name)).join(', ')}.</p>`;
  return html;
};
PANELS.faith = function (c) {
  const cs = cultureStats(c), cnt = {};
  for (const p of c._provs || []) cnt[p.religion] = (cnt[p.religion] || 0) + 1;
  let html = `<h4>State religion</h4>${row('Faith', esc(c.religion))}${row('Provinces of other faiths', cs.heretic)}${row('Conversion speed', `${convMul(c)}×`)}`;
  html += Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([r, n]) => row(`<i class="rdot" style="background:rgb(${(relColor(r) || [150, 150, 150]).join(',')})"></i> ${esc(r)}`, n)).join('');
  html += `<p class="muted">Provinces of another faith are a little restless and slowly convert on their own. Theocracies, Pious rulers and the Grand Cathedral convert faster.</p><div class="btnrow wrap"><button class="btn sm" data-act="convert" ${cs.heretic ? '' : 'disabled'}>Send missionaries <small>8 PP</small></button><button class="btn sm" data-act="convertall" ${cs.heretic ? '' : 'disabled'}>Convert 5 provinces <small>40 PP</small></button></div>`;
  const other = Object.keys(cnt).filter(r => r !== c.religion && cnt[r] > (cnt[c.religion] || 0));
  if (other.length) html += `<p class="muted">Most of your people follow the ${esc(other[0])}.</p><div class="btnrow"><button class="btn sm" data-act="staterel" data-id="${esc(other[0])}">Adopt the ${esc(other[0])} <small>80 PP</small></button></div>`;
  const E = ex();
  if (E.schism) html += `<p class="muted">The ${esc(E.schism.name)} split from the ${esc(E.schism.from)} in ${dateOf(E.schism.day).y}${G.day < E.schism.until ? ' and is still spreading' : ''}.</p>`;
  // holy war
  const heathens = G.countries.filter(o => o.alive && o.religion !== c.religion && bordering(c.id, o.id) && !atWar(c.id, o.id));
  html += '<h4>Holy war</h4>';
  if (!isTheo(c) && !leaderHas(c, 'pious')) html += '<p class="muted">Only a theocracy, a Theocratic government or a Pious ruler can call a holy war: a war against a neighbour of another faith that needs no war goal and rallies your people (+8 stability).</p>';
  else html += heathens.length ? heathens.map(o => `<div class="row"><span>${esc(o.name)} <small>${esc(o.religion)}</small></span><button class="btn sm danger" data-act="holywar" data-id="${o.id}">Holy war <small>25 PP</small></button></div>`).join('') : '<p class="muted">No neighbour of another faith.</p>';
  // culture
  const oe = overextension(c), pol = cultPol(c);
  html += `<h4>Culture</h4>${row('National culture', esc(c.culture))}${row('Provinces of other cultures', cs.nForeign)}${row('Foreign share of population', Math.round(cs.share * 100) + '%')}${row('Overextension', oe ? `<b class="bad">−${oe.toFixed(1)} stability</b>` : '<b class="good">none</b>')}
    <p class="muted">When more than 35% of your people belong to other cultures, your empire is overextended and loses stability. Foreign provinces also have more unrest and are the first to rebel.</p>
    <div class="btnrow wrap">${Object.entries(CULT_POL).map(([k, v]) => `<button class="btn sm ${k === pol ? 'primary' : ''}" data-act="cultpol" data-id="${k}" data-tip="${esc(v.text)}">${v.name}</button>`).join('')}</div><p class="muted">${esc(CULT_POL[pol].text)}</p>`;
  return html;
};
PANELS.world = function (c) {
  const E = ex(), U = E.un;
  let html = '<h4>World council</h4>';
  if (!U) html += '<p class="muted">There is no world council yet. The League of Nations is founded once the world reaches the World War era, after 1920; it becomes the United Nations after 1945.</p>';
  else {
    const mem = unMembers();
    html += `${row('Name', esc(U.name))}${row('Members', mem.length)}${vetoEra() ? row('Veto powers', esc(greatPowers().map(x => C(x).name).join(', '))) : ''}${U.nukeBan ? row('Nuclear weapons', '<b class="bad">banned</b>') : ''}`;
    const sanc = Object.keys(U.sanctions); if (sanc.length) html += row('Under sanctions', esc(sanc.map(x => C(+x) ? C(+x).name : '?').join(', ')));
    const P = U.props.find(x => !x.done);
    if (P) {
      const T = tally(P), mine = P.votes[c.id];
      html += `<div class="card"><b>${esc(UN_KINDS[P.kind].text(C(P.t) ? C(P.t).name : ''))}</b><small>Proposed by ${esc(C(P.by).name)} · closes ${dateStr(P.day + 30)}</small>${row('For / against / abstain', `${T.yes} / ${T.no} / ${T.ab}`)}${T.vetoBy.length ? row('Veto', `<b class="bad">${esc(T.vetoBy.map(x => C(x).name).join(', '))}</b>`) : ''}
        ${U.left[c.id] ? '' : `<div class="btnrow wrap"><button class="btn sm ${mine === 1 ? 'primary' : ''}" data-act="unvote" data-id="1">Yes</button><button class="btn sm ${mine === -1 ? 'primary' : ''}" data-act="unvote" data-id="-1">No</button><button class="btn sm ${mine === 0 ? 'primary' : ''}" data-act="unvote" data-id="0">Abstain</button></div><div class="btnrow wrap"><button class="btn sm" data-act="unlobby" data-id="1">Lobby for it <small>20 PP</small></button><button class="btn sm" data-act="unlobby" data-id="-1">Lobby against <small>20 PP</small></button></div>`}</div>`;
    } else if (!U.left[c.id]) {
      const opts = G.countries.filter(o => o.alive && o.id !== c.id).sort((a, b) => a.name.localeCompare(b.name));
      html += `<div class="form"><label>Resolution<select id="un-kind">${Object.entries(UN_KINDS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></label><label>Target nation<select id="un-t">${opts.map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></label></div><div class="btnrow"><button class="btn sm primary" data-act="unpropose">Propose <small>30 PP</small></button></div>
        <p class="muted">Sanctions: everyone who votes yes embargoes the target for 5 years. Condemnation: the target's war weariness rises and the world likes it less. Ceasefire: everyone in the target's wars grows war-weary. Aid: yes voters send money. Nuclear ban: anyone who launches a nuke afterwards is sanctioned.</p>`;
    }
    const past = U.props.filter(x => x.done).slice(-5).reverse();
    if (past.length) html += '<h4>Recent resolutions</h4>' + past.map(x => row(esc(UN_KINDS[x.kind].text(C(x.t) ? C(x.t).name : '')), x.pass ? '<b class="good">passed</b>' : x.res && x.res.vetoBy.length ? '<b class="bad">vetoed</b>' : '<b class="bad">failed</b>')).join('');
    html += `<div class="btnrow"><button class="btn sm" data-act="unleave">${U.left[c.id] ? 'Rejoin the council' : 'Leave the council'}</button></div>`;
  }
  // wonders
  html += '<h4>Wonders of the world</h4>';
  const myB = E.wb[c.id];
  if (myB) html += `<div class="card"><b>Building the ${esc(WONDER_BY[myB.id].name)}</b><small>in ${esc(G.provs[myB.prov].name)}</small>${bar(myB.prog)}</div>`;
  html += WONDERS.map(W => {
    const w = E.won[W.id], o = w ? C(wonderOwner(W.id)) : null;
    const rivals = Object.entries(E.wb).filter(([k, b]) => b.id === W.id && +k !== c.id).map(([k]) => C(+k).name);
    const status = w ? `<small>${o ? esc(o.name) : 'ruins'} · ${esc(G.provs[w.prov].name)}</small>` : c.era < W.era ? `<small class="muted">${ERAS[W.era].name}</small>` : myB ? '' : `<button class="btn sm" data-act="wonder" data-id="${W.id}" data-tip="${esc(costText(wonderCost(W)))}, about ${wonderDays(W)} days">Build</button>`;
    return `<div class="row" data-tip="${esc(W.text)}"><span>${w && o && o.id === c.id ? '★ ' : ''}<b>${esc(W.name)}</b> <small>${esc(W.text)}${rivals.length ? ' · being built by ' + esc(rivals.join(', ')) : ''}</small></span>${status}</div>`;
  }).join('');
  html += '<p class="muted">Each wonder can be built only once in the world, in your capital. Whoever owns its province gets the bonus, so it can be conquered.</p>';
  // seasons
  html += `<h4>Season: ${MONTHS[dateOf(G.day).m]}</h4>` + seasonText().map(t => `<p class="muted">• ${esc(t)}</p>`).join('') + '<p class="muted">Armies outside friendly land lose strength in winter (worst in Russia and Siberia) and in the monsoon. Modern armies suffer half as much.</p>';
  html += '<h4>History</h4><div class="btnrow"><button class="btn sm" data-act="timelapse">▶ Watch the history replay</button></div>';
  return html;
};
function renameDialog(title, cur, fn) {
  const m = modal(title, `<div class="form"><label>Name<input type="text" id="rn-in" maxlength="40" value="${esc(cur)}"></label></div>`, [{ label: 'Save', fn: mm => fn(mm.querySelector('#rn-in').value) }, { label: 'Cancel' }]);
  const inp = m.querySelector('#rn-in'); inp.focus(); inp.select();
  inp.onkeydown = e => { if (e.key === 'Enter') { fn(inp.value); m.close(); } };
}
Object.assign(ACT, {
  rnleader: el => { const c = C(G.player), L = ensureLeader(c), who = el.dataset.id; renameDialog(who === 'heir' ? 'Rename your heir' : 'Rename your ruler', who === 'heir' ? L.heir.name : L.name, v => after(cmd('renameleader', { who, name: v }))); },
  rngen: el => { const g = ex().gens.find(x => x.id === +el.dataset.id); if (g) renameDialog('Rename general', g.name, v => after(cmd('renameleader', { who: 'gen', id: g.id, name: v }))); },
  hiregen: () => after(cmd('hiregeneral', {})),
  dismissgen: el => after(cmd('dismissgeneral', { id: +el.dataset.id })),
  spy: el => after(cmd('spy', { t: UI.diploSel, op: el.dataset.id })),
  convert: () => after(cmd('convert', {})),
  convertall: () => after(cmd('convert', { all: true })),
  staterel: el => after(cmd('staterel', { r: el.dataset.id })),
  cultpol: el => after(cmd('cultpol', { v: el.dataset.id })),
  holywar: el => after(cmd('holywar', { t: +el.dataset.id })),
  unpropose: () => after(cmd('unpropose', { kind: $('#un-kind').value, t: +$('#un-t').value })),
  unvote: el => after(cmd('unvote', { v: +el.dataset.id })),
  unlobby: el => after(cmd('unlobby', { side: +el.dataset.id })),
  unleave: () => after(cmd('unleave', {})),
  wonder: el => after(cmd('wonder', { id: el.dataset.id })),
  timelapse: () => openTimelapse(),
});
// Diplomacy gets an Intelligence section for the selected nation
const _diploPanelX = PANELS.diplomacy;
PANELS.diplomacy = function (c) {
  let html = _diploPanelX(c);
  const t = C(UI.diploSel);
  if (!t || !t.alive || t.id === c.id) return html;
  const net = spyNet(c.id, t.id);
  const sec = `<h4>Intelligence: ${esc(t.name)}</h4>${row('Your spy network', Math.round(net))}${row('Their ruler', `${esc(t.leader)} ${leaderOf(t) ? '<small>' + leaderOf(t).traits.map(k => TRAITS[k].name).join(', ') + '</small>' : ''}`)}
    <div class="dacts">${Object.entries(SPY_OPS).map(([k, O]) => `<button class="btn sm" data-act="spy" data-id="${k}" data-tip="${esc(O.tip)}${O.need ? ' Needs a network of ' + O.need + '.' : ''} Success chance ${Math.round(spyChance(c, t, k) * 100)}%." ${net < O.need ? 'disabled' : ''}>${O.name} <small>${O.pp} PP</small></button>`).join('')}</div>
    <p class="muted">Each operation also costs ${spyMoney(c)} money. Failed operations can get your agents caught.</p>`;
  return html.replace('<h4>Nations</h4>', sec + '<h4>Nations</h4>');
};
// Main menu: a Tutorial button
Object.assign(ACT2, { tutorial: () => startTutorial(), tutnext: () => tutNext(), tutskip: () => endTutorial(false) });
const _showMenuX = showMenu;
showMenu = function () {
  _showMenuX();
  endTutorial(false);
  const s = document.querySelector('#menu [data-act2="newgame"]');
  if (s && !document.querySelector('#menu [data-act2="tutorial"]')) s.insertAdjacentHTML('afterend', '<button class="mbtn" data-act2="tutorial">Tutorial</button>');
};
// Wonders show on the map as gold stars
const _drawMapX = drawMap;
drawMap = function (now) {
  _drawMapX(now);
  if (!G.ext || UI.phase === 'menu') return;
  const ids = Object.values(G.ext.won).map(w => w.prov);
  if (!ids.length) return;
  const ctx = mapCtx, s = V.scale * dpr;
  ctx.save();
  ctx.setTransform(s, 0, 0, s, mapCv.width / 2 - V.cx * s, mapCv.height / 2 - V.cy * s);
  ctx.font = `${Math.max(6, 14 / V.scale)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const id of ids) { const p = G.provs[id]; if (!p) continue; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('★', p.cx + 0.6 / V.scale, p.cy + 6 / V.scale + 0.6 / V.scale); ctx.fillStyle = '#f2c230'; ctx.fillText('★', p.cx, p.cy + 6 / V.scale); }
  ctx.restore();
};
