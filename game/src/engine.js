// Tide & Ember — pure game engine. No DOM here: state in, state out, so
// the rules can be unit-tested in Node and the AI can think on clones.
import { byId, deckList } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

let uid = 1;
export const BOARD_MAX = 5;
export const HAND_MAX = 8;

function shuffled(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function side(name, title, hp, rng) {
  return {
    name, title, hp, maxHp: hp,
    deck: shuffled(rng, deckList()),
    hand: [], board: [], ember: 0, emberMax: 0, fatigue: 0,
  };
}

export function newGame(seed = 1, difficulty = 'adept') {
  const rng = makeRng(seed);
  const foeHp = difficulty === 'apprentice' ? 18 : difficulty === 'oracle' ? 26 : 20;
  const g = {
    rng, difficulty, turn: 1, active: 'you', over: null,
    you: side('You', 'Warden of the Tide', 24, rng),
    foe: side('Ashen Oracle', 'Keeper of the Final Pyre', foeHp, rng),
    log: [], stats: { played: 0, damage: 0, turns: 1 },
  };
  for (let i = 0; i < 4; i++) draw(g, 'you', true);
  for (let i = 0; i < 4; i++) draw(g, 'foe', true);
  g.you.emberMax = 1; g.you.ember = 1;
  say(g, 'The duel begins. Spend Ember, summon allies, break the Oracle.');
  return g;
}

export const other = (who) => (who === 'you' ? 'foe' : 'you');
export function say(g, msg) { g.log.push(msg); if (g.log.length > 40) g.log.shift(); }

export function draw(g, who, silent = false) {
  if (g.over) return null;
  const s = g[who];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    hurtHero(g, who, s.fatigue);
    say(g, `${s.name} has no cards left — fatigue deals ${s.fatigue}.`);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_MAX) {
    say(g, `${s.name}'s hand is full; ${byId[id].name} burns away.`);
    return null;
  }
  s.hand.push(id);
  if (!silent && who === 'you') say(g, 'You draw a card.');
  return id;
}

export function hurtHero(g, who, n) {
  const s = g[who];
  s.hp -= n;
  if (who === 'foe') g.stats.damage += n;
  if (s.hp <= 0 && !g.over) {
    g.over = who === 'foe' ? 'win' : 'loss';
    say(g, g.over === 'win' ? 'The Ashen Oracle shatters into embers. You win!' : 'Your tide goes still. The Oracle wins.');
  }
}

function healHero(g, who, n) {
  const s = g[who];
  s.hp = Math.min(s.maxHp, s.hp + n);
}

function killDead(g) {
  for (const who of ['you', 'foe']) {
    const dead = g[who].board.filter((m) => m.hp <= 0);
    for (const m of dead) say(g, `${m.name} is destroyed.`);
    g[who].board = g[who].board.filter((m) => m.hp > 0);
  }
}

// A target is { hero: 'you'|'foe' } or { minion: uid }.
export function findMinion(g, id) {
  for (const who of ['you', 'foe']) {
    const m = g[who].board.find((x) => x.uid === id);
    if (m) return { m, who };
  }
  return null;
}

export function legalTargets(g, who, card) {
  if (!card.target) return [null];
  const foe = other(who);
  if (card.target === 'any') {
    return [
      { hero: foe }, { hero: who },
      ...g[foe].board.map((m) => ({ minion: m.uid })),
      ...g[who].board.map((m) => ({ minion: m.uid })),
    ];
  }
  if (card.target === 'enemy') return g[foe].board.map((m) => ({ minion: m.uid }));
  if (card.target === 'friendly') return g[who].board.map((m) => ({ minion: m.uid }));
  return [null];
}

export function canPlay(g, who, handIndex) {
  if (g.over || g.active !== who) return 'not your turn';
  const s = g[who];
  const card = byId[s.hand[handIndex]];
  if (!card) return 'no card';
  if (card.cost > s.ember) return 'not enough Ember';
  if (card.kind === 'minion' && s.board.length >= BOARD_MAX) return 'board is full';
  if (card.kind === 'spell' && card.target && legalTargets(g, who, card).length === 0) return 'no valid target';
  return null;
}

function applyFx(g, who, card, target) {
  const foe = other(who);
  const dmg = (t, n) => {
    if (!t) return;
    if (t.hero) { hurtHero(g, t.hero, n); say(g, `${card.name} deals ${n} to ${g[t.hero].name}.`); }
    else {
      const f = findMinion(g, t.minion);
      if (f) { f.m.hp -= n; say(g, `${card.name} deals ${n} to ${f.m.name}.`); }
    }
  };
  switch (card.fx) {
    case 'ping1': dmg(target, 1); break;
    case 'burn2': dmg(target, 2); break;
    case 'burn4': dmg(target, 4); break;
    case 'burn7': dmg(target, 7); break;
    case 'draw1': draw(g, who); break;
    case 'draw2': draw(g, who); draw(g, who); break;
    case 'heal3': healHero(g, who, 3); say(g, `${g[who].name} restores 3 Health.`); break;
    case 'heal4': healHero(g, who, 4); say(g, `${g[who].name} restores 4 Health.`); break;
    case 'mend': healHero(g, who, 5); draw(g, who); say(g, `${g[who].name} restores 5 Health.`); break;
    case 'surge': g[who].ember += 2; say(g, `${g[who].name} gains 2 Ember.`); break;
    case 'aoe2':
      for (const m of g[foe].board) m.hp -= 2;
      say(g, `${card.name} scorches every enemy minion for 2.`);
      break;
    case 'freeze': case 'frostdraw': {
      const f = target && findMinion(g, target.minion);
      if (f) { f.m.frozen = true; say(g, `${f.m.name} is Frozen and will miss its next attack.`); }
      if (card.fx === 'frostdraw') draw(g, who);
      break;
    }
    case 'buff22': case 'armor': {
      const f = target && findMinion(g, target.minion);
      if (f) {
        const n = card.fx === 'armor' ? 3 : 2;
        f.m.atk += n; f.m.hp += n; f.m.maxHp += n;
        if (card.fx === 'armor' && !f.m.kw.includes('guard')) f.m.kw.push('guard');
        say(g, `${f.m.name} grows to ${f.m.atk}/${f.m.hp}.`);
      }
      break;
    }
    default: break;
  }
  killDead(g);
}

export function playCard(g, who, handIndex, target = null) {
  const err = canPlay(g, who, handIndex);
  if (err) return err;
  const s = g[who];
  const card = byId[s.hand[handIndex]];
  if (card.target && !target && card.kind === 'spell') return 'choose a target';
  if (target) {
    const legal = legalTargets(g, who, card);
    const ok = legal.some((t) => (t.hero && t.hero === target.hero) || (t.minion && t.minion === target.minion));
    if (!ok) return 'illegal target';
  }
  s.hand.splice(handIndex, 1);
  s.ember -= card.cost;
  if (who === 'you') g.stats.played += 1;
  say(g, `${s.name} plays ${card.name} (${card.cost} Ember).`);
  if (card.kind === 'minion') {
    s.board.push({
      uid: uid++, id: card.id, name: card.name, el: card.el,
      atk: card.atk, hp: card.hp, maxHp: card.hp,
      kw: [...(card.kw || [])], ready: (card.kw || []).includes('rush'), frozen: false,
    });
  }
  applyFx(g, who, card, target);
  return null;
}

export function attackTargets(g, who) {
  const foe = other(who);
  const guards = g[foe].board.filter((m) => m.kw.includes('guard'));
  if (guards.length) return guards.map((m) => ({ minion: m.uid }));
  return [{ hero: foe }, ...g[foe].board.map((m) => ({ minion: m.uid }))];
}

export function attack(g, who, attackerUid, target) {
  if (g.over || g.active !== who) return 'not your turn';
  const a = g[who].board.find((m) => m.uid === attackerUid);
  if (!a) return 'no attacker';
  if (!a.ready) return a.frozen ? 'Frozen' : 'summoning sickness';
  if (!target) return 'choose a target';
  const legal = attackTargets(g, who);
  const ok = legal.some((t) => (t.hero && t.hero === target.hero) || (t.minion && t.minion === target.minion));
  if (!ok) return 'a Guard minion blocks that attack';
  if (target.minion && !findMinion(g, target.minion)) return 'target gone';
  a.ready = false;
  if (target.hero) {
    say(g, `${a.name} strikes ${g[target.hero].name} for ${a.atk}.`);
    hurtHero(g, target.hero, a.atk);
  } else {
    const f = findMinion(g, target.minion);
    say(g, `${a.name} (${a.atk}/${a.hp}) attacks ${f.m.name} (${f.m.atk}/${f.m.hp}).`);
    f.m.hp -= a.atk;
    a.hp -= f.m.atk;
    killDead(g);
  }
  return null;
}

export function startTurn(g, who) {
  const s = g[who];
  s.emberMax = Math.min(8, s.emberMax + 1);
  s.ember = s.emberMax;
  for (const m of s.board) {
    if (m.frozen) { m.frozen = false; m.ready = false; }
    else m.ready = true;
  }
  draw(g, who);
}

export function endTurn(g, who) {
  if (g.over) return;
  const next = other(who);
  g.active = next;
  if (next === 'you') { g.turn += 1; g.stats.turns = g.turn; }
  say(g, next === 'you' ? `— Your turn ${g.turn} —` : '— The Ashen Oracle acts —');
  startTurn(g, next);
}

// ---- the Ashen Oracle -------------------------------------------------
// Greedy but not stupid: takes lethal, removes big threats with burn,
// trades up, hides behind Guards, and only sometimes plays sloppy on
// the easiest difficulty.
export function aiTakeTurn(g, events = []) {
  const who = 'foe';
  const sloppy = g.difficulty === 'apprentice' ? 0.35 : g.difficulty === 'adept' ? 0.12 : 0;
  const note = (kind, data) => events.push({ kind, ...data });

  // Play cards: highest value first, re-scanning after each play.
  for (let guard = 0; guard < 12 && !g.over; guard++) {
    let best = null;
    g[who].hand.forEach((id, i) => {
      const card = byId[id];
      if (canPlay(g, who, i)) return;
      let score = card.cost * 2 + (card.kind === 'minion' ? card.atk + card.hp : 2);
      let target = null;
      if (card.fx === 'burn7' || card.fx === 'burn4' || card.fx === 'burn2') {
        const n = card.fx === 'burn7' ? 7 : card.fx === 'burn4' ? 4 : 2;
        if (g.you.hp <= n) { score += 100; target = { hero: 'you' }; }
        else {
          const threat = [...g.you.board].filter((m) => m.hp <= n).sort((a, b) => b.atk - a.atk)[0];
          if (threat && threat.atk >= 3) { score += threat.atk * 2; target = { minion: threat.uid }; }
          else if (card.fx === 'burn7' && g.you.hp <= 12) target = { hero: 'you' };
          else return; // hold removal for a real threat
        }
      } else if (card.target === 'enemy' || card.fx === 'ping1') {
        if (card.fx === 'ping1' && g.you.hp <= 1) { target = { hero: 'you' }; }
        const pool = g.you.board.filter((m) => !m.frozen);
        const t = [...(pool.length ? pool : g.you.board)].sort((a, b) => b.atk - a.atk)[0];
        if (t) target = { minion: t.uid }; else if (card.fx === 'ping1') target = { hero: 'you' };
        else return;
      } else if (card.target === 'friendly') {
        const t = [...g[who].board].sort((a, b) => b.hp - a.hp)[0];
        if (t) target = { minion: t.uid }; else return;
      } else if (card.fx === 'aoe2') {
        score += g.you.board.filter((m) => m.hp <= 2).length * 5;
        if (g.you.board.length === 0) return;
      } else if (card.fx === 'mend' || card.fx === 'heal4') {
        if (g[who].hp > g[who].maxHp - 4) score -= 8;
      }
      if (g.rng() < sloppy) score += g.rng() * 6 - 3;
      if (!best || score > best.score) best = { i, score, target, card };
    });
    if (!best || best.score < 0) break;
    const before = g[who].hand.length;
    const err = playCard(g, who, best.i, best.target);
    if (err) break;
    note('play', { card: best.card });
    if (g[who].hand.length > before + 2) break; // safety
  }

  // Attack with everything ready.
  for (const m of [...g[who].board]) {
    if (g.over || !m.ready || m.hp <= 0) continue;
    const targets = attackTargets(g, who);
    let choice = targets[0];
    const heroTarget = targets.find((t) => t.hero);
    if (heroTarget && m.atk >= g.you.hp) choice = heroTarget;
    else {
      // Favourable trade: kill something bigger than us and survive, or
      // remove a Guard / high-attack threat.
      let bestScore = heroTarget ? m.atk * 1.2 : -1;
      if (heroTarget) choice = heroTarget;
      for (const t of targets) {
        if (!t.minion) continue;
        const f = findMinion(g, t.minion);
        if (!f) continue;
        let s = 0;
        if (f.m.hp <= m.atk) s += f.m.atk * 2 + 2;         // we kill it
        if (f.m.atk < m.hp) s += 3;                        // and survive
        if (f.m.kw.includes('guard')) s += 4;
        if (f.m.atk >= 5) s += 3;
        if (g.rng() < sloppy) s += g.rng() * 5 - 2.5;
        if (s > bestScore) { bestScore = s; choice = t; }
      }
    }
    if (choice.minion) {
      const f = findMinion(g, choice.minion);
      const guardsOnly = !targets.some((t) => t.hero);
      if (guardsOnly && f && f.m.hp > m.atk && f.m.atk >= m.hp && m.atk <= 2) continue;
    }
    const err = attack(g, who, m.uid, choice);
    if (!err) note('attack', { attacker: m.name });
  }
  if (!g.over) endTurn(g, who);
  return events;
}
