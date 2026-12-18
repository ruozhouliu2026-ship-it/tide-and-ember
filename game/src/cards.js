// Tide & Ember — the card pool. Every card is original: five elements
// (tide, ember, storm, bloom, stone), minions with attack/health and
// spells. `fx` names the effect the engine resolves when the card is
// played; `target` says what the player must pick, if anything.
export const ELEMENTS = {
  tide:  { label: 'Tide',  glyph: '♆', hue: '#1fb6c9' },
  ember: { label: 'Ember', glyph: '♨', hue: '#ff7a3c' },
  storm: { label: 'Storm', glyph: '⚡', hue: '#9a6bff' },
  bloom: { label: 'Bloom', glyph: '❀', hue: '#4fce7a' },
  stone: { label: 'Stone', glyph: '◆', hue: '#e0a83e' },
};

export const CARDS = [
  // ---- minions: cost, attack, health, keywords, on-play effect ----
  { id: 'sprat',    name: 'Glass Sprat',     el: 'tide',  kind: 'minion', cost: 1, atk: 2, hp: 1, text: 'Rush.', kw: ['rush'] },
  { id: 'kelp',     name: 'Kelp Warden',     el: 'bloom', kind: 'minion', cost: 1, atk: 1, hp: 3, text: 'Guard.', kw: ['guard'] },
  { id: 'cinder',   name: 'Cinder Imp',      el: 'ember', kind: 'minion', cost: 2, atk: 3, hp: 2, text: 'On arrival: deal 1 damage to any target.', fx: 'ping1', target: 'any' },
  { id: 'oracle2',  name: 'Tide Reader',     el: 'tide',  kind: 'minion', cost: 2, atk: 2, hp: 2, text: 'On arrival: draw a card.', fx: 'draw1' },
  { id: 'golem',    name: 'Quarry Golem',    el: 'stone', kind: 'minion', cost: 3, atk: 3, hp: 4, text: 'Guard.', kw: ['guard'] },
  { id: 'dancer',   name: 'Storm Dancer',    el: 'storm', kind: 'minion', cost: 3, atk: 4, hp: 2, text: 'Rush.', kw: ['rush'] },
  { id: 'sister',   name: 'Brine Sister',    el: 'tide',  kind: 'minion', cost: 3, atk: 2, hp: 4, text: 'On arrival: restore 3 Health to your hero.', fx: 'heal3' },
  { id: 'stag',     name: 'Thorn Stag',      el: 'bloom', kind: 'minion', cost: 4, atk: 4, hp: 4, text: 'On arrival: give a friendly minion +2/+2.', fx: 'buff22', target: 'friendly' },
  { id: 'warden',   name: 'Ash Warden',      el: 'ember', kind: 'minion', cost: 4, atk: 3, hp: 6, text: 'Guard.', kw: ['guard'] },
  { id: 'rook',     name: 'Tempest Rook',    el: 'storm', kind: 'minion', cost: 4, atk: 5, hp: 3, text: 'On arrival: Freeze an enemy minion.', fx: 'freeze', target: 'enemy' },
  { id: 'leviathan',name: 'Little Leviathan',el: 'tide',  kind: 'minion', cost: 5, atk: 5, hp: 6, text: 'On arrival: draw a card.', fx: 'draw1' },
  { id: 'phoenix',  name: 'Ember Phoenix',   el: 'ember', kind: 'minion', cost: 5, atk: 6, hp: 4, text: 'Rush.', kw: ['rush'] },
  { id: 'elder',    name: 'Root Elder',      el: 'bloom', kind: 'minion', cost: 6, atk: 5, hp: 8, text: 'Guard. On arrival: restore 4 Health to your hero.', kw: ['guard'], fx: 'heal4' },
  { id: 'colossus', name: 'Harbor Colossus', el: 'stone', kind: 'minion', cost: 7, atk: 8, hp: 8, text: 'Guard.', kw: ['guard'] },
  { id: 'wyrm',     name: 'Cyclone Wyrm',    el: 'storm', kind: 'minion', cost: 8, atk: 9, hp: 7, text: 'Rush. On arrival: deal 2 damage to all enemy minions.', kw: ['rush'], fx: 'aoe2' },
  // ---- spells ----
  { id: 'spark',    name: 'Ember Spark',     el: 'ember', kind: 'spell', cost: 1, text: 'Deal 2 damage to any target.', fx: 'burn2', target: 'any' },
  { id: 'surge',    name: 'Kindled Surge',   el: 'ember', kind: 'spell', cost: 0, text: 'Gain 2 Ember this turn only.', fx: 'surge' },
  { id: 'frost',    name: 'Stillwater Frost',el: 'tide',  kind: 'spell', cost: 2, text: 'Freeze an enemy minion. Draw a card.', fx: 'frostdraw', target: 'enemy' },
  { id: 'mend',     name: 'Mending Rain',    el: 'bloom', kind: 'spell', cost: 2, text: 'Restore 5 Health to your hero. Draw a card.', fx: 'mend' },
  { id: 'bolt',     name: 'Harbor Bolt',     el: 'storm', kind: 'spell', cost: 3, text: 'Deal 4 damage to any target.', fx: 'burn4', target: 'any' },
  { id: 'armor',    name: 'Stonebark Armor', el: 'stone', kind: 'spell', cost: 2, text: 'Give a friendly minion +3/+3 and Guard.', fx: 'armor', target: 'friendly' },
  { id: 'squall',   name: 'Squall Line',     el: 'storm', kind: 'spell', cost: 4, text: 'Deal 2 damage to all enemy minions.', fx: 'aoe2' },
  { id: 'insight',  name: 'Deep Insight',    el: 'tide',  kind: 'spell', cost: 3, text: 'Draw 2 cards.', fx: 'draw2' },
  { id: 'pyre',     name: 'Final Pyre',      el: 'ember', kind: 'spell', cost: 6, text: 'Deal 7 damage to any target.', fx: 'burn7', target: 'any' },
];

export const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 30-card deck: two copies of most cards, one of the biggest finishers.
export function deckList() {
  const tuned = [
    'sprat', 'sprat', 'kelp', 'kelp', 'cinder', 'cinder', 'oracle2', 'oracle2',
    'spark', 'spark', 'surge', 'golem', 'golem', 'dancer', 'dancer', 'sister',
    'stag', 'rook', 'frost', 'mend', 'bolt', 'bolt', 'armor', 'warden',
    'leviathan', 'phoenix', 'squall', 'wyrm', 'elder', 'pyre',
  ];
  return tuned;
}
