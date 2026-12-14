# makefun-best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/vienridehcm-art/makefun-best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/vienridehcm-art/makefun-best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Starforge Tactics — 24 maps · 18 classes · 54 foes · 12 bosses · 90 skills · 42 items · 66 medals** — a complete original turn-based tactics game (322 named pieces of content, all counted from the data modules and asserted by the headless selftest). **24 campaign maps** across **6 realms** (Ember Coast, Sunken Court, Frostmere, Ashen Peaks, Clockwork Foundry, Starfall Void), each with its own terrain pattern, objective (rout / defeat the boss / survive / seize the gate / protect the crystal) and enemy composition; **18 playable classes** (Knight, Paladin, Berserker, Ranger, Crossbowman, Pyromancer, Frostweaver, Stormcaller, Cleric, Druid, Necromancer, Assassin, Monk, Lancer, Alchemist, Bard, Warden, Voidblade) each with its own silhouette, weapon, stat line and **5 skills — 90 in all** (damage, AoE, heals, buffs, debuffs, teleports, summons, shields, cleanses, drains); **54 enemy kinds** in 9 families that fight differently (assassins hunt your back line, artillery kites, supports mend their allies, lurkers go for the crystal); **12 bosses**, each with a phase-2 mechanic at half health (enrage, summon, teleport, shield, heal, haste) plus a special action; **42 usable items** (range enforced in engine and UI; the in-battle item menu pages through every kind you carry), **66 medals** (11 deeds × 6 ranks, each a real test against your lifetime stats), **12 terrain types** with real rules (forest/fort cover, hill high ground, water/swamp movement cost, walls, lava, shrines that heal) and **4 modes** (Campaign, seeded Skirmish (boss maps spawn their boss in every mode), Daily Seed, Endless Ascension waves that scale). All art is drawn in code on canvas and all sound is WebAudio oscillators — no files, no network, no libraries. Progress, squad, gold, items and medals save to localStorage.

Competition page: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome, press Campaign
node game/src/selftest.js   # headless bot plays whole maps, asserts all counts
```

## How to play

- **Goal:** complete each map's objective — it is always on the top bar, with the turn order along the bottom
- **Move:** your active hero is ringed in gold; blue tiles are reachable (terrain costs movement), click to move, **U** undoes the move before you act
- **Attack:** red-ringed foes are in range; click one to see the **damage preview** — hit %, damage range, crit chance, cover/flanking/high-ground modifiers and the counterattack — then Confirm or Cancel. Preview and resolution share one formula, and the log explains every miss
- **Positioning wins:** forest cover −20% hit, fort −30%, hill gives ranged units +10% hit and +1 range (melee unaffected), flanking +10% hit and +2 damage; lava and swamp hurt, shrines heal
- **Skills & items:** 5 skills per class with cooldowns (keys 1–5), AoE blast preview on hover, 42 items bought in the Arsenal and spent as an action
- **Status effects:** poison/burn tick each turn, stun skips an activation, slow/haste change movement, shields absorb, regen heals
- **Bosses:** at half health every boss enters **phase 2** and gains a special (nova, summons, blink) — plan around it
- **Modes & difficulty:** Campaign unlocks map by map; Skirmish and Daily are seeded (same seed, same battle); Endless Ascension scales every wave; Story/Normal/Veteran difficulty on the title screen
- **Keys:** 1–5 skills · A attack · I item · U undo · E end turn · Enter confirm · Esc cancel/pause · H help · M sound

## Source layout

- `game/src/config.js` — board constants, the 12 terrain types with their rules, modes, difficulties, status glossary
- `game/src/classes.js` — the 18 classes and their 90 named skills as data
- `game/src/enemies.js` — the 54 enemy kinds (9 families × 6 tiers, behaviour archetypes) and the 12 two-phase bosses
- `game/src/maps.js` — the 6 realms and 24 campaign maps: pattern, objective, composition, boss placement
- `game/src/items.js` — the 42 usable items with prices and effects
- `game/src/medals.js` — the 66 medals as real tests against lifetime stats
- `game/src/engine.js` — pure rules, no DOM: battle setup, Dijkstra movement, damage preview + resolution, abilities, items, status ticks, boss phases, objectives, initiative queue
- `game/src/ai.js` — enemy AI by behaviour archetype (target choice, cover/flank/kite positioning); also the selftest's player bot
- `game/src/render.js` — all canvas drawing: terrain, unit silhouettes and weapons, range/AoE overlays, initiative bar, damage preview panel, every screen
- `game/src/main.js` — screens, input, save data, enemy-turn pacing, deterministic `?shot=cover|battle|boss|arsenal&seed=N` screenshot staging
- `game/src/sound-synth.js` — WebAudio hit/crit/heal/nova/win effects, mutable
- `game/src/random.js` — seeded RNG so skirmish/daily seeds replay exactly
- `game/src/selftest.js` — headless bot plays whole maps through the real handlers; asserts counts, determinism, preview-vs-resolution, boss phases, endless scaling

---

<sub>Entered on [make.fun](https://make.fun/?ref=vckb6aay&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
