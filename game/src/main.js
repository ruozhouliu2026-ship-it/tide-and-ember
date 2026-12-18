// Tide & Ember — rendering and input. The rules live in engine.js; this
// file draws the table, turns clicks and keys into engine calls, and
// builds the deterministic ?shot= states the screenshots are taken from.
import { byId, ELEMENTS } from './cards.js';
import {
  newGame, playCard, attack, endTurn, aiTakeTurn, canPlay,
  legalTargets, attackTargets, BOARD_MAX,
} from './engine.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let difficulty = 'adept';
let g = newGame(seed, difficulty);
let selected = null; // { type:'card', index } | { type:'attacker', uid }
let busy = false;
let started = false;
let generation = 0;
let aiTimer = null;
let targetCursor = 0;

const glyph = (el) => ELEMENTS[el].glyph;
const kwLabel = (kw) => kw.map((k) => (k === 'guard' ? '◆ Guard' : '➤ Rush')).join(' · ');

function cardHtml(id, opts = {}) {
  const c = byId[id];
  const stats = c.kind === 'minion'
    ? `<div class="stat atk">${c.atk}</div><div class="stat hpstat">${c.hp}</div>` : '';
  return `<div class="card el-${c.el} ${opts.cls || ''}" ${opts.attrs || ''} title="${c.name} — ${c.text}">
    <div class="cost"><span>${c.cost}</span></div>
    ${opts.key ? `<div class="keyhint">${opts.key}</div>` : ''}
    <div class="art">${glyph(c.el)}</div>
    <div class="cname">${c.name}</div>
    <div class="ctype">${ELEMENTS[c.el].label} ${c.kind}</div>
    <div class="ctext">${c.text}</div>${stats}</div>`;
}

function minionHtml(m, who) {
  const targets = selected ? currentTargets() : [];
  const isTarget = targets.some((t) => t.minion === m.uid);
  const isCursor = isTarget && targets[targetCursor % Math.max(1, targets.length)]?.minion === m.uid;
  const ready = who === 'you' && m.ready && g.active === 'you' && !g.over && !busy;
  const cls = [
    ready ? 'ready' : '',
    selected && selected.type === 'attacker' && selected.uid === m.uid ? 'selected' : '',
    isTarget ? 'targetable' : '',
    isCursor ? 'cursor' : '',
  ].join(' ');
  return `<div class="minion el-${m.el} ${cls}" data-minion="${m.uid}" data-who="${who}"
      title="${m.name} ${m.atk}/${m.hp}${m.kw.length ? ' — ' + m.kw.join(', ') : ''}">
    <div class="art">${glyph(m.el)}</div>
    <div class="mname">${m.name}</div>
    <div class="kw">${kwLabel(m.kw)}</div>
    ${!m.ready && !m.frozen ? '<div class="zzz">z z</div>' : ''}
    <div class="stat atk">${m.atk}</div>
    <div class="stat hpstat ${m.hp < m.maxHp ? 'hurt' : ''}">${m.hp}</div>
    ${m.frozen ? '<div class="frozenveil">FROZEN</div>' : ''}
  </div>`;
}

function currentTargets() {
  if (!selected) return [];
  if (selected.type === 'attacker') return attackTargets(g, 'you');
  const card = byId[g.you.hand[selected.index]];
  return card ? legalTargets(g, 'you', card) : [];
}

function heroBar(who) {
  const s = g[who];
  const tg = selected ? currentTargets() : [];
  const isTarget = tg.some((t) => t.hero === who);
  const isCursor = isTarget && tg[targetCursor % Math.max(1, tg.length)]?.hero === who;
  const gems = Array.from({ length: 8 }, (_, i) =>
    `<div class="gem ${i < s.ember ? 'on' : ''}"></div>`).join('');
  const backs = who === 'foe'
    ? `<div class="backs">${s.hand.map(() => '<div class="back">✦</div>').join('')}</div>` : '';
  return `<div class="portrait ${who} ${isCursor ? 'cursor' : ''}" data-hero="${who}">${who === 'foe' ? '☀' : '♆'}</div>
    <div><div class="heroname">${s.name}</div><div class="herotitle">${s.title}</div></div>
    <div class="hp" data-hp="${who}">♥ ${s.hp}</div>
    <div class="ember" title="Ember">${gems}<span class="embernum">${s.ember}/${s.emberMax} Ember</span></div>
    ${backs}
    ${who === 'foe' ? `<div class="deckcount">🂠 deck ${s.deck.length} · hand ${s.hand.length}</div>` : `<div class="deckcount">🂠 ${s.deck.length}</div>`}`;
}

function render() {
  $('foebar').innerHTML = heroBar('foe');
  $('yourbar').innerHTML = heroBar('you');
  $('foebar').classList.toggle('targetable', !!(selected && currentTargets().some((t) => t.hero === 'foe')));
  $('yourbar').classList.toggle('targetable', !!(selected && currentTargets().some((t) => t.hero === 'you')));

  $('foeboard').innerHTML = g.foe.board.length
    ? g.foe.board.map((m) => minionHtml(m, 'foe')).join('')
    : '<div class="empty-slot">— the Oracle\'s shore is empty —</div>';
  $('yourboard').innerHTML = g.you.board.length
    ? g.you.board.map((m) => minionHtml(m, 'you')).join('')
    : '<div class="empty-slot">— summon allies to your shore (max ' + BOARD_MAX + ') —</div>';

  $('hand').style.setProperty('--overlap', g.you.hand.length > 6 ? '-34px' : g.you.hand.length > 5 ? '-24px' : '-9px');
  $('hand').innerHTML = g.you.hand.map((id, i) => {
    const playable = started && !busy && !g.over && g.active === 'you' && !canPlay(g, 'you', i);
    return cardHtml(id, {
      key: i + 1,
      cls: `${playable ? 'playable' : 'dim'} ${selected && selected.type === 'card' && selected.index === i ? 'selected' : ''}`,
      attrs: `data-hand="${i}"`,
    });
  }).join('') || '<div class="empty-slot">your hand is empty</div>';

  $('banner').textContent = g.over
    ? (g.over === 'win' ? 'Victory' : 'Defeat')
    : g.active === 'you' ? `Your turn ${g.turn}` : 'The Oracle acts…';
  $('hint').textContent = hintText();
  $('endturn').disabled = !started || busy || !!g.over || g.active !== 'you';

  $('score').innerHTML = `
    <div>Turn<b>${g.turn}</b></div>
    <div>Oracle ♥<b>${Math.max(0, g.foe.hp)}</b></div>
    <div>Cards played<b>${g.stats.played}</b></div>
    <div>Damage dealt<b>${g.stats.damage}</b></div>`;
  $('log').innerHTML = g.log.map((l) =>
    `<p class="${l.startsWith('—') ? 'turnmark' : ''}">${l}</p>`).join('');
  $('log').scrollTop = $('log').scrollHeight;
  $('status').textContent = `${$('banner').textContent}. You ${g.you.hp} health, Oracle ${g.foe.hp} health.`;
  if (g.over && started) showEnd();
}

function hintText() {
  if (!started) return '';
  if (g.over) return g.over === 'win' ? 'The harbor is yours.' : 'The tide will turn. Duel again.';
  if (busy) return 'Watch the Oracle…';
  if (selected && selected.type === 'card') {
    const c = byId[g.you.hand[selected.index]];
    return `Choose a target for ${c.name} (Esc to cancel).`;
  }
  if (selected && selected.type === 'attacker') return 'Choose who to strike — Guards must be answered first.';
  const ready = g.you.board.filter((m) => m.ready).length;
  const playable = g.you.hand.filter((_, i) => !canPlay(g, 'you', i)).length;
  if (playable && ready) return `${playable} card${playable > 1 ? 's' : ''} playable · ${ready} ally ready to attack.`;
  if (playable) return 'Play a glowing card, or end your turn.';
  if (ready) return 'Your allies glow green — click one, then a target.';
  return 'Nothing left to do — end your turn.';
}

function floater(text, anchorEl, cls = '') {
  if (!anchorEl || shot) return;
  const r = anchorEl.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = `floater ${cls}`;
  d.textContent = text;
  d.style.left = `${r.left + r.width / 2 - 14}px`;
  d.style.top = `${r.top - 6}px`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1050);
}

function afterAction(prev) {
  render();
  if (g.foe.hp < prev.foe) { floater(`−${prev.foe - g.foe.hp}`, document.querySelector('[data-hp="foe"]')); sfx.hit(); }
  if (g.you.hp < prev.you) {
    floater(`−${prev.you - g.you.hp}`, document.querySelector('[data-hp="you"]'));
    $('table').classList.remove('shake'); void $('table').offsetWidth; $('table').classList.add('shake');
    sfx.hurt();
  }
  if (g.you.hp > prev.you) floater(`+${g.you.hp - prev.you}`, document.querySelector('[data-hp="you"]'), 'heal');
  if (g.over === 'win') sfx.win();
  if (g.over === 'loss') sfx.loss();
}
const snap = () => ({ you: g.you.hp, foe: g.foe.hp });

function tryPlay(index) {
  const card = byId[g.you.hand[index]];
  if (!card || busy || g.over) return;
  const err = canPlay(g, 'you', index);
  if (err) { sfx.error(); $('hint').textContent = `Cannot play ${card.name}: ${err}.`; return; }
  if (card.target && legalTargets(g, 'you', card).length > 0) {
    selected = { type: 'card', index };
    targetCursor = 0;
    sfx.click(); render();
    return;
  }
  const prev = snap();
  selected = null;
  if (!playCard(g, 'you', index)) (card.kind === 'spell' ? sfx.spell : sfx.play)();
  afterAction(prev);
}

function resolveTarget(target) {
  const prev = snap();
  if (selected.type === 'card') {
    const card = byId[g.you.hand[selected.index]];
    const err = playCard(g, 'you', selected.index, target);
    selected = null;
    if (!err) (card.kind === 'spell' ? sfx.spell : sfx.play)(); else sfx.error();
  } else {
    const err = attack(g, 'you', selected.uid, target);
    selected = null;
    if (err) { sfx.error(); $('hint').textContent = err; render(); return; }
    sfx.hit();
  }
  afterAction(prev);
}

function doEndTurn() {
  if (busy || g.over || g.active !== 'you' || !started) return;
  selected = null;
  busy = true;
  endTurn(g, 'you');
  render();
  const gen = generation;
  aiTimer = setTimeout(() => {
    if (gen !== generation) return;
    const prev = snap();
    aiTakeTurn(g);
    busy = false;
    afterAction(prev);
    if (!g.over) sfx.turn();
  }, shot ? 0 : 750);
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (btn) btn.blur();
  const handEl = e.target.closest('[data-hand]');
  const minionEl = e.target.closest('[data-minion]');
  const heroEl = e.target.closest('[data-hero]');
  if (!started || busy || g.over) return;

  if (selected && (minionEl || heroEl)) {
    const target = minionEl ? { minion: Number(minionEl.dataset.minion) } : { hero: heroEl.dataset.hero };
    const legal = currentTargets().some((t) =>
      (t.minion && t.minion === target.minion) || (t.hero && t.hero === target.hero));
    if (legal) { resolveTarget(target); return; }
    // Clicking your own selected attacker cancels; anything else just warns.
    if (selected.type === 'attacker' && minionEl && Number(minionEl.dataset.minion) === selected.uid) {
      selected = null; render(); return;
    }
    sfx.error();
    return;
  }
  if (handEl) { tryPlay(Number(handEl.dataset.hand)); return; }
  if (minionEl && minionEl.dataset.who === 'you') {
    const m = g.you.board.find((x) => x.uid === Number(minionEl.dataset.minion));
    if (m && m.ready) { selected = { type: 'attacker', uid: m.uid }; sfx.click(); render(); }
    else if (m) { sfx.error(); $('hint').textContent = m.frozen ? `${m.name} is Frozen.` : `${m.name} just arrived — it attacks next turn (Rush aside).`; }
  }
});

$('endturn').addEventListener('click', doEndTurn);
$('mutebtn').addEventListener('click', () => {
  setMuted(!isMuted());
  $('mutebtn').textContent = `Sound: ${isMuted() ? 'off' : 'on'}`;
});
$('restartbtn').addEventListener('click', () => startDuel(difficulty));

document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { $('mutebtn').click(); return; }
  if (!started) {
    if (e.key === 'Enter' || e.key === ' ') startDuel(difficulty);
    if (['1', '2', '3'].includes(e.key)) pickDifficulty(['apprentice', 'adept', 'oracle'][Number(e.key) - 1]);
    return;
  }
  if (g.over && (e.key === 'r' || e.key === 'R' || e.key === 'Enter')) { startDuel(difficulty); return; }
  if (e.key === 'Escape') { selected = null; render(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    if (selected) {
      const n = currentTargets().length;
      if (n) targetCursor = (targetCursor + dir + n) % n;
    } else {
      const ready = g.you.board.filter((m) => m.ready);
      if (ready.length) { selected = { type: 'attacker', uid: ready[0].uid }; targetCursor = 0; }
    }
    render();
  }
  else if ((e.key === 'Enter' || e.key === ' ') && selected) {
    e.preventDefault();
    const targets = currentTargets();
    if (targets.length) resolveTarget(targets[targetCursor % targets.length]);
  }
  else if (e.key === 'Enter' || e.key === 'e' || e.key === 'E') { e.preventDefault(); doEndTurn(); }
  else if (/^[1-8]$/.test(e.key)) tryPlay(Number(e.key) - 1);
});

// ---------- title & end screens ----------
function pickDifficulty(d) {
  difficulty = d;
  document.querySelectorAll('.diffbtn').forEach((b) =>
    b.classList.toggle('chosen', b.dataset.diff === d));
}

function showTitle() {
  $('title').innerHTML = `<div class="panel">
    <h1><span class="tide">TIDE</span> &amp; <span class="emberword">EMBER</span></h1>
    <div class="tag">Summon the harbor's creatures. Outwit the Ashen Oracle. One shore stands.</div>
    <div class="showcase">${cardHtml('leviathan')}${cardHtml('phoenix')}${cardHtml('wyrm')}</div>
    <p class="rules">Each turn your <b>Ember</b> grows and refills. Spend it on <b>minions</b> and
    <b>spells</b> from a 30-card deck, then attack: <b>Guard</b> minions must be answered first,
    <b>Rush</b> minions strike at once, and <b>Freeze</b> steals an attack. Bring the Oracle
    to zero ♥ before your own tide runs out — an empty deck burns with fatigue.</p>
    <div class="diffrow">
      <button class="diffbtn" data-diff="apprentice" type="button">1 · Apprentice (18 ♥)</button>
      <button class="diffbtn chosen" data-diff="adept" type="button">2 · Adept (20 ♥)</button>
      <button class="diffbtn" data-diff="oracle" type="button">3 · Oracle (26 ♥)</button>
    </div>
    <button class="bigbtn" id="startbtn" type="button">⚔ Start the Duel</button>
  </div>`;
  $('title').classList.remove('hidden');
  document.querySelectorAll('.diffbtn').forEach((b) =>
    b.addEventListener('click', () => { pickDifficulty(b.dataset.diff); sfx.click(); }));
  $('startbtn').addEventListener('click', () => startDuel(difficulty));
}

function showEnd() {
  const win = g.over === 'win';
  $('endscreen').innerHTML = `<div class="panel">
    <h2 class="${win ? 'win' : 'loss'}">${win ? '☀ VICTORY' : '♆ DEFEAT'}</h2>
    <div class="tag">${win
      ? 'The Ashen Oracle shatters into embers, and the harbor lights come back on.'
      : 'Your tide goes still beneath a sky full of ash. The Oracle keeps the shore — this time.'}</div>
    <div class="endstats">
      <div>Turns<b>${g.turn}</b></div>
      <div>Cards played<b>${g.stats.played}</b></div>
      <div>Damage dealt<b>${g.stats.damage}</b></div>
      <div>Your health<b>${Math.max(0, g.you.hp)} ♥</b></div>
    </div>
    <button class="bigbtn" id="againbtn" type="button">↻ Duel Again (R)</button>
  </div>`;
  $('endscreen').classList.remove('hidden');
  $('againbtn').addEventListener('click', () => startDuel(difficulty));
}

function startDuel(diff) {
  generation += 1;
  if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
  difficulty = diff;
  g = newGame(shot ? seed : Math.floor(Math.random() * 1e9) + 1, diff);
  selected = null; busy = false; started = true;
  $('title').classList.add('hidden');
  $('endscreen').classList.add('hidden');
  sfx.turn();
  render();
}

// ---------- deterministic screenshot states ----------
function stagedGame(kind) {
  const game = newGame(7, 'adept');
  const M = (id, atk, hp, kw = [], ready = true, frozen = false) => ({
    uid: stagedGame.nextUid = (stagedGame.nextUid || 1000) + 1, id, name: byId[id].name, el: byId[id].el,
    atk, hp, maxHp: byId[id].hp, kw, ready, frozen,
  });
  game.turn = 7; game.stats = { played: 11, damage: 13, turns: 7 };
  game.you.hp = 17; game.foe.hp = 13;
  game.you.emberMax = 7; game.you.ember = 5;
  game.foe.emberMax = 6; game.foe.ember = 0;
  game.you.board = [M('golem', 3, 3, ['guard']), M('dancer', 4, 2, ['rush']), M('sister', 2, 4)];
  game.foe.board = [M('warden', 3, 4, ['guard']), M('rook', 5, 3, [], true, true), M('cinder', 3, 1)];
  game.you.hand = ['phoenix', 'bolt', 'stag', 'frost', 'mend'];
  game.foe.hand = ['pyre', 'elder', 'spark'];
  game.you.deck = game.you.deck.slice(0, 14);
  game.foe.deck = game.foe.deck.slice(0, 15);
  game.log = [
    'Ashen Oracle plays Tempest Rook (4 Ember).',
    '— Your turn 7 —',
    'You draw a card.',
    'You play Stillwater Frost (2 Ember).',
    'Tempest Rook is Frozen and will miss its next attack.',
    'Your Quarry Golem holds the shore. 5 Ember ready.',
  ];
  if (kind === 'win') { game.over = 'win'; game.foe.hp = 0; game.stats.damage = 24; }
  if (kind === 'loss') { game.over = 'loss'; game.you.hp = 0; game.foe.hp = 6; }
  return game;
}

if (shot === 'title') {
  g = newGame(seed, 'adept'); started = false;
  render(); showTitle();
} else if (shot === 'play' || shot === 'win' || shot === 'loss') {
  g = stagedGame(shot); started = true;
  $('title').classList.add('hidden');
  render();
  if (shot === 'play') {
    // Select the Phoenix so the shot shows a playable hand and the hint.
    selected = null;
    $('hint').textContent = 'Play a glowing card, or click a green ally to attack. Guards first!';
  }
} else {
  render();
  showTitle();
}
