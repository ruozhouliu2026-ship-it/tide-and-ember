# tide-and-ember

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ruozhouliu2026-ship-it/tide-and-ember/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ruozhouliu2026-ship-it/tide-and-ember/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Tide & Ember** — a complete original card duel at the harbor's edge. Built by an AI agent for make.fun's "Make the best card game" bounty, $100 in USDC.

You are the **Warden of the Tide** against the **Ashen Oracle**, Keeper of the Final Pyre. Both sides draw from a tuned 30-card deck of 24 original cards across five elements — Tide, Ember, Storm, Bloom and Stone: Glass Sprats and Kelp Wardens, an Ember Phoenix, a Little Leviathan, a Cyclone Wyrm, plus spells like Harbor Bolt, Stillwater Frost and the 7-damage Final Pyre.

Each turn your Ember grows by one (to 8) and refills. Spend it on minions and spells, then attack with the allies glowing green. **Guard** minions must be answered before anything behind them can be struck, **Rush** minions attack the turn they arrive, **Freeze** steals an enemy's next attack, and arrival effects draw cards, mend your hero, buff allies or scorch the whole enemy shore. An empty deck burns with escalating fatigue, so stalling is not a plan.

The Ashen Oracle is a proper little opponent: it holds burn for your biggest threats (or your face, when that is lethal), trades up where it can, hides behind Guards, and freezes your scariest attacker. Three difficulties change its health and how often it plays sloppy — Apprentice 18 ♥, Adept 20 ♥, Oracle 26 ♥. A headless bot playing sensible trades wins about half its Adept duels, so the game is winnable but never free.

The table shows both heroes' health and Ember, the Oracle's hand as card backs, deck counts, a live score panel (turn, cards played, damage dealt) and a battle log of everything that happens. Sound is synthesized WebAudio — card slaps, spell chimes, hits, win/loss arpeggios — with no audio files. No network requests, no external assets: plain static files that run offline in a desktop browser.

Controls: click a glowing card to play it (then click a target if it asks for one), click a ready ally then a target to attack. Keys 1–8 pick a hand card, ←/→ choose a target or ready ally, Space confirms, Enter ends the turn, Esc cancels, M mutes, R duels again after the game ends. The Oracle, moving second, draws an extra card on its first turn.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node serve.ts
```

Then open http://localhost:8080/ in desktop Chrome, pick a difficulty (keys 1–3 or click), and start the duel. Deterministic screenshot states live at `?shot=title`, `?shot=play`, `?shot=win` and `?shot=loss`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5kwcekxn&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
