# When the Mountain Calls

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/satsuki-sys/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/satsuki-sys/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike. One adventurer (`@`) crosses a
seeded mountain pass of **nine connected regions** (R1 Trailhead Hollow to
R9 Summit Shrine), one keyboard turn at a time. Each seed sets exactly one
quest — **recover the relic, break the curse, or drive out the beast** — and
gives a true clue that points the way. Settle the quest in R9, then come
back down: the pass has changed behind you, and death ends the run.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server. The game makes no network
requests. Add `?seed=20261211` for a fixed mountain; the seed is always
shown in the side panel with region x/9, quest, clue, gear and HP.

## Controls

- Move: arrow keys, WASD, or hjkl (one keypress, one turn)
- Encounter choice: `1` strike, `2` use gear, `3` hold the chokepoint, `4` bait & slip past
- `.` rest (campfires `c` restore HP, weather advances), `Q` drop a tool, `U` herb tea
- After a run ends: `R` new seed, `Enter` retry the same seed

## The ordinary encounter is the game

Every ordinary foe — ridge wolf, toll bandit, bell wraith, mad goat — opens
a priced choice card before any blood is spent:

1. **Strike** — deal 3–5, take its bite in HP. Fast, paid in blood.
2. **Use gear** — the tool it fears (salt for wolves, rope for bandits,
   lantern/ward for wraiths, herb for goats) ends it for one charge, 0 HP.
3. **Hold the chokepoint** — step back to narrow ground: its bite halves,
   your next strike hits +2, but a turn of weather passes.
4. **Bait & slip past** — lose a ration, take 0 HP, and it stays alive
   behind you on the return road.

Which is right depends on your HP, your charges, your rations, and what
you still have to cross. That is the tactical heart of the pass.

## Gear shapes the route

Three pack slots, six tools, one per region R2–R7: **Rope** (fords, scree,
snaring), **Lantern** (the Lantern Dark is genuinely dark without it),
**Salt** (wolves and the beast), **Ward** (curse, relic, wraiths),
**Pitons** (scree and glacier ice), **Herb** (heal or bait). Ground itself
is gated: scree `^`, meltwater `~` and ice `%` hurt bare boots and hold
under the right gear, spending charges. The quest object in R9 also
answers cleanly to one tool — bare hands settle it too, at 4 HP. You
cannot carry everything, so the pack you choose is the route you choose.
`Q` drops a tool to swap when the pack is full.

## The return journey

Settling the quest changes the pass, on screen and in the log: an
**avalanche** (`A`) buries one gate out of R9, meltwater **floods** the
plank bridge away, **snowfall** (`*`) whitens and slows the low pass,
fresh **wolf tracks** (`v`) cross it, and new wolves hunt the middle
regions. Win by reaching the exit `>` in R1 alive; the end screen reports
the outcome, turns, HP, and every choice you made. Death ends the run
where it stands.

## Layout

- `game/index.html` — the page; `game/src/` — the game, split by job:
  `config.js` (tuning, quests, gear, foes), `random.js` (seeded RNG),
  `world.js` (generation, turns, encounters, return changes),
  `render.js` (ASCII map, panel, encounter card, end screen),
  `input.js` (keyboard turns), `shots.js` (screenshot scenes),
  `main.js` (boot, `?seed=` / `?shot=`)
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the vendored kit library
- `serve.ts` — local static server; `shots.json` — the four screenshot scenes

## Credits

Original ASCII art and code by the entrant (satsuki-sys). No asset packs,
no external art, no libraries in the game itself; the only vendored file
is make.fun's `vendor/makefun-game.ts`, used by `main.ts` to write the
dossier. MIT licensed — see `LICENSE`.
