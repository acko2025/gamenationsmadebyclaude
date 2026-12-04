// ============================================================
// WAR OF NATIONS — the world press: newspaper articles written from world events,
// monthly editions, and the newspaper reader
// ============================================================

// The paper of record changes with the age it is printed in
const PAPERS = [
  { name: 'The Royal Herald', price: 'One Farthing' },
  { name: 'The Gazette', price: 'One Penny' },
  { name: 'The Daily Courier', price: 'Two Cents' },
  { name: 'The World Times', price: 'Five Cents' },
  { name: 'The Global Chronicle', price: 'One Dollar' },
  { name: 'The Orbital Post', price: 'Two Credits' }
];
const ERA_FLAVOR = [
  'Chroniclers say the old ways of the land are giving way to new crafts and stronger walls.',
  'Merchants and scholars speak of a new age of learning, trade and gunpowder.',
  'Smoke rises from new factories as the age of steam and iron takes hold.',
  'Radio towers, motorised armies and aircraft now define the nation\'s might.',
  'Computers, jet engines and missiles have transformed both industry and war.',
  'Fusion power and orbital technology have carried the nation into the future.'
];
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const listNames = ids => { const n = ids.map(id => C(id).name); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
const fill = (s, d) => s.replace(/\{(\w+)\}/g, (_, k) => d[k] != null ? d[k] : '');

// Each writer turns an event into { h: headline, s: subheadline, b: body, p: province, c: countries, i: importance 1–3 }
const NEWS_WRITERS = {
  war({ a, b, reason, att, def, neutral }) {
    if (reason === 'Rebellion') return null;
    const A = C(a), B = C(b);
    const d = { A: A.name, B: B.name, reason: (reason || 'territorial ambitions').toLowerCase() };
    const r = att.reduce((s, x) => s + strength(x), 0) / Math.max(1, def.reduce((s, x) => s + strength(x), 0));
    let body = fill(pickOne(['{A} formally declared war on {B} today, citing {reason}.', 'Diplomats were recalled this morning as {A} declared war on {B} over {reason}.', 'The long tension broke at dawn: {A} is at war with {B}, its government citing {reason}.']), d);
    if (att.length > 1) body += ` ${listNames(att.filter(x => x !== a))} ${att.length > 2 ? 'march' : 'marches'} alongside ${A.name}.`;
    if (def.length > 1) body += ` ${listNames(def.filter(x => x !== b))} ${def.length > 2 ? 'have' : 'has'} rushed to ${B.name}'s defence.`;
    if (neutral && neutral.length) body += ` ${listNames(neutral)}, bound to both sides, will stay out of the fighting.`;
    body += ' ' + (r > 1.8 ? `Military observers rate ${A.name} the clear favourite.` : r < 0.6 ? `Few expect ${A.name} to prevail against such odds.` : 'Observers expect a long and bloody struggle.');
    return { h: fill(pickOne(['WAR! {A} DECLARES WAR ON {B}', '{A} AND {B} AT WAR', 'GUNS ROAR ON THE {B} FRONTIER', '{B} UNDER ATTACK']), { A: A.name.toUpperCase(), B: B.name.toUpperCase() }), s: `${A.name} cites ${d.reason}`, b: body, p: B.capital, c: [a, b], i: [...att, ...def].some(isHuman) || att.length + def.length > 3 ? 2 : 1 };
  },
  peace({ w, terms }) {
    const months = Math.max(1, Math.round((G.day - w.start) / 30));
    const gains = {};
    for (const t of terms.transfers || []) gains[t.to] = (gains[t.to] || 0) + 1;
    const top = Object.entries(gains).sort((x, y) => y[1] - x[1])[0];
    let body = `After ${months} month${months > 1 ? 's' : ''} of fighting, envoys have signed a treaty ending the ${w.name}.`;
    body += top ? ` ${C(+top[0]).name} emerges as the chief victor, gaining ${top[1]} province${top[1] > 1 ? 's' : ''}.` : ' The borders remain as they were before the war.';
    for (const pp of terms.puppets || []) body += ` ${C(pp.sub).name} becomes a subject of ${C(pp.over).name}.`;
    if ((terms.reparations || []).length) body += ' Heavy reparations are to be paid.';
    body += ' ' + pickOne(['Church bells rang out across the capitals.', 'Exhausted soldiers are expected home within weeks.', 'Critics already warn the peace may not last.']);
    return { h: pickOne(['PEACE AT LAST', 'THE GUNS FALL SILENT', `${w.name.toUpperCase()} IS OVER`]), s: `Treaty signed after ${months} month${months > 1 ? 's' : ''} of war`, b: body, p: top ? C(+top[0]).capital : -1, c: [...new Set([...w.att, ...w.def])].slice(0, 4), i: [...w.att, ...w.def].some(isHuman) ? 2 : 1 };
  },
  capitulate({ cid, w }) {
    const c = C(cid);
    return { h: pickOne([`${c.name.toUpperCase()} SURRENDERS`, `${c.name.toUpperCase()} CAPITULATES`, `${c.name.toUpperCase()} LAYS DOWN ARMS`]), s: w ? `A decisive turn in the ${w.name}` : 'Armies ordered to stand down', b: `The government of ${c.name} has capitulated. Its remaining armies have been disbanded and its cities await the victors.` + (w ? ` The ${w.name} now enters its final phase.` : ''), p: c.capital, c: [cid], i: 2 };
  },
  nuke({ a, v, p, dead }) {
    const P = G.provs[p];
    return { h: pickOne([`ATOMIC HORROR IN ${P.name.toUpperCase()}`, `${P.name.toUpperCase()} ANNIHILATED`, 'THE BOMB HAS FALLEN']), s: `${C(a).name} uses a nuclear weapon against ${C(v).name}`, b: `${C(a).name} detonated a nuclear weapon over ${P.name} in ${C(v).name}. Early reports speak of ${(Math.round(dead / 100) * 100).toLocaleString('en-US')} dead and a city reduced to ruins. Fallout is expected to poison the region for two years. Governments around the world have condemned the attack in the strongest terms.`, p, c: [a, v], i: 3 };
  },
  rebellion({ r, c, p }) {
    const P = G.provs[p];
    return { h: pickOne([`REVOLT IN ${P.name.toUpperCase()}!`, `${C(r).name.toUpperCase()} PROCLAIMED`, 'THE PROVINCES RISE']), s: `Rebels defy ${C(c).name}`, b: `Armed rebels have seized ${P.name} and proclaimed ${C(r).name}, rejecting the rule of ${C(c).name}. Troops are said to be on the march to restore order.`, p, c: [r, c], i: isHuman(c) ? 2 : 1 };
  },
  fallen({ cid }) {
    const c = C(cid);
    return { h: pickOne([`${c.name.toUpperCase()} IS NO MORE`, `${c.name.toUpperCase()} WIPED FROM THE MAP`]), s: 'A nation passes into history', b: `With its last province lost, ${c.name} has ceased to exist as an independent nation. Historians will remember the ${c.adj || c.name} people and their long story.`, p: -1, c: [cid], i: 2 };
  },
  founded({ cid, p }) {
    const c = C(cid);
    return { h: `A NEW NATION: ${c.name.toUpperCase()}`, s: 'Flags raised over a new capital', b: `${c.name} has been established, with its capital at ${G.provs[p] ? G.provs[p].name : 'an undisclosed city'}. Its leaders promise peace and prosperity to their people.`, p, c: [cid], i: 1 };
  },
  alliance({ a, b }) {
    return { h: `${C(a).name.toUpperCase()} AND ${C(b).name.toUpperCase()} SIGN ALLIANCE`, s: 'A pact of mutual defence', b: `${C(a).name} and ${C(b).name} have signed a formal alliance, promising to stand together in war. Neighbouring capitals are watching the new partnership closely.`, p: C(a).capital, c: [a, b], i: 1 };
  },
  subject({ sub, over }) {
    return { h: `${C(sub).name.toUpperCase()} BOWS TO ${C(over).name.toUpperCase()}`, s: 'Independence surrendered', b: `${C(sub).name} has become a subject of ${C(over).name}. Its foreign policy will now be directed from ${G.provs[C(over).capital] ? G.provs[C(over).capital].name : 'abroad'}.`, p: C(sub).capital, c: [sub, over], i: 1 };
  },
  org({ cid, o }) {
    const t = typeof ORG_TYPES !== 'undefined' && ORG_TYPES[o.type] ? ORG_TYPES[o.type].name.toLowerCase() : 'organization';
    return { h: `${C(cid).name.toUpperCase()} FOUNDS THE ${o.name.toUpperCase()}`, s: `A new ${t}`, b: `${C(cid).name} has founded the ${o.name}, a new ${t}. Other nations have been invited to join.`, p: C(cid).capital, c: [cid], i: 1 };
  },
  era({ cid, era }) {
    const c = C(cid);
    return { h: `${c.name.toUpperCase()} ENTERS THE ${ERAS[era].name.toUpperCase()}`, s: 'A new age dawns', b: `${c.name} has entered the ${ERAS[era].name}. ${ERA_FLAVOR[era] || ''}`, p: c.capital, c: [cid], i: isHuman(cid) ? 2 : 1 };
  }
};

// Record an event in the world press
function news(kind, data) {
  if (!G.news) G.news = [];
  let a = null;
  try { a = NEWS_WRITERS[kind] && NEWS_WRITERS[kind](data); } catch (e) { a = null; }
  if (!a) return;
  a.c = (a.c || []).filter(x => x >= 0 && C(x));
  // one war, one story: same-day surrenders fold into the peace treaty, a nation's fall into either
  const last = G.news[0];
  if (last && last.day === G.day) {
    if (kind === 'peace' && last.k === 'capitulate') { G.news.shift(); a.b = last.b.replace(/\..*$/, '') + '. ' + a.b; a.i = Math.max(a.i, last.i); }
    else if (kind === 'fallen' && (last.k === 'peace' || last.k === 'capitulate')) { last.b += ` ${C(data.cid).name} has ceased to exist as a nation.`; return; }
  }
  // minor stories of the same kind are held back if the press ran one in the last month
  if (a.i < 2 && ['org', 'alliance', 'founded', 'era', 'subject'].includes(kind) && G.news.some(x => x.k === kind && G.day - x.day < 30)) return;
  a.id = nid(); a.day = G.day; a.k = kind;
  G.news.unshift(a);
  if (G.news.length > 80) G.news.length = 80;
  if ((a.k === 'nuke' || a.i >= 2 && a.c.includes(G.player)) && window.UIHooks && typeof toast === 'function' && UI.phase !== 'menu') toast('EXTRA! ' + a.h, a.k === 'nuke' || a.k === 'war' ? 'war' : '');
  if (typeof newsBadge === 'function') newsBadge();
}

// Feature stories every few months, so the paper is never empty in quiet times
function newsFeatures() {
  const alive = G.countries.filter(c => c.alive);
  if (!alive.length) return;
  const roll = Math.floor(G.day / 90) % 3;
  if (roll === 0) {
    const top = [...alive].sort((x, y) => strength(y.id) - strength(x.id)).slice(0, 5);
    G.news.unshift({ id: nid(), day: G.day, k: 'powers', h: 'THE GREAT POWERS', s: 'Our quarterly ranking of military might', b: top.map((c, i) => `${i + 1}. ${c.name}, ${c.nProv} provinces, ${G.divs.filter(d => d.owner === c.id).length} divisions`).join('\n'), p: -1, c: top.slice(0, 3).map(c => c.id), i: 1 });
  } else if (roll === 1) {
    let best = null, ratio = 1;
    for (const r in G.prices) { const q = G.prices[r] / RES_PRICE[r]; if (Math.abs(Math.log(q)) > Math.abs(Math.log(ratio))) { ratio = q; best = r; } }
    if (!best) return;
    const name = best.charAt(0).toUpperCase() + best.slice(1);
    const up = ratio > 1;
    G.news.unshift({ id: nid(), day: G.day, k: 'markets', h: up ? `${name.toUpperCase()} PRICES SOAR` : `${name.toUpperCase()} PRICES SLUMP`, s: 'From our markets correspondent', b: `${name} now trades at ${Math.round(ratio * 100)}% of its usual price. ${up ? 'Producers are celebrating while buyers count the cost.' : 'Producers fear for their profits, but buyers are stocking up.'}`, p: -1, c: [], i: 1 });
  } else {
    const lead = [...alive].sort((x, y) => y.techs.length - x.techs.length)[0];
    const pop = [...alive].sort((x, y) => (y.agg.pop || 0) - (x.agg.pop || 0))[0];
    G.news.unshift({ id: nid(), day: G.day, k: 'science', h: `${lead.name.toUpperCase()} LEADS THE WORLD IN SCIENCE`, s: 'Report on the state of the nations', b: `With ${lead.techs.length} technologies discovered, ${lead.name} is the most advanced nation on Earth, now in the ${ERAS[lead.era].name}. ${pop.name} remains the most populous, home to ${fmt(pop.agg.pop || 0)} people.`, p: lead.capital, c: [lead.id, pop.id].filter((x, i, a) => a.indexOf(x) === i), i: 1 });
  }
  if (G.news.length > 80) G.news.length = 80;
  if (typeof newsBadge === 'function') newsBadge();
}

// ---------- the newspaper reader ----------
const editionKey = day => { const t = dateOf(day); return t.y * 12 + t.m; };
function newsBadge() {
  const b = document.querySelector('#leftbar .lb[data-id="news"]');
  if (!b) return;
  const n = (G.news || []).filter(a => a.id > (UI.newsSeen || 0)).length;
  if (n) b.dataset.n = n > 9 ? '9+' : n; else delete b.dataset.n;
}
function openNewspaper(key) {
  const all = G.news || [];
  const keys = [...new Set(all.map(a => editionKey(a.day)))].sort((x, y) => y - x);
  if (key == null || !keys.includes(key)) key = keys[0];
  UI.newsSeen = Math.max(UI.newsSeen || 0, ...all.map(a => a.id), 0);
  newsBadge();
  const me = C(G.player);
  const paper = PAPERS[Math.min(PAPERS.length - 1, me ? me.era : 0)];
  const items = all.filter(a => editionKey(a.day) === key).sort((x, y) => y.i - x.i || y.day - x.day);
  const idx = keys.indexOf(key);
  const date = items.length ? dateStr(Math.max(...items.map(a => a.day))) : dateStr(G.day);
  const flags = a => a.c.length ? `<div class="nfl">${a.c.slice(0, 4).map(id => flagImg(C(id), 27, 18)).join('')}</div>` : '';
  const art = (a, lead) => `<article class="art ${lead ? 'lead' : ''}">${flags(a)}<h3>${esc(a.h)}</h3>${a.s ? `<p class="sub">${esc(a.s)}</p>` : ''}${esc(a.b).split('\n').map(l => `<p>${l}</p>`).join('')}<p class="meta">${dateStr(a.day)}${a.p >= 0 && G.provs[a.p] ? ` · <a data-act="gotoprov" data-id="${a.p}">Show ${esc(G.provs[a.p].name)} on the map</a>` : ''}</p></article>`;
  const html = `<div class="paper">
    <div class="masthead"><div class="mh-name">${paper.name}</div><div class="mh-line"><span>No. ${keys.length - Math.max(0, idx)}</span><span>${date}</span><span>${paper.price}</span></div></div>
    ${items.length ? art(items[0], true) + (items.length > 1 ? `<div class="cols">${items.slice(1).map(a => art(a)).join('')}</div>` : '') : '<p class="quiet">Quiet times. The world has no news to report yet; check back after a few months of play.</p>'}
  </div>`;
  document.querySelectorAll('.modal.news').forEach(m => m.closest('.modal-back').remove());
  const btns = [{ label: 'Close' }];
  if (idx >= 0 && idx < keys.length - 1) btns.push({ label: '← Earlier edition', fn: () => { openNewspaper(keys[idx + 1]); } });
  if (idx > 0) btns.push({ label: 'Later edition →', fn: () => { openNewspaper(keys[idx - 1]); } });
  const m = modal('World News', html, btns, { wide: true, cls: 'news' });
  // jumping to a place on the map closes the paper
  m.addEventListener('click', e => { if (e.target.closest('[data-act="gotoprov"]')) setTimeout(() => m.close(), 0); });
}
