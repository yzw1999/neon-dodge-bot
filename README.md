# Neon Dodge

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yzw1999/neon-dodge-bot/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yzw1999/neon-dodge-bot/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Neon Dodge — a neon arcade dodger. Steer the paddle left and right to dodge falling
blocks, drifting darts and fast meteors, catch gold coins to build a combo up to x5,
grab shield / slow / magnet / double orbs, and earn near-miss bonuses for risky dodges.
Floating score popups, a local top-5 best-runs table, milestone salutes every 5,000
points, a danger edge when one hit from the end, gamepad support, a pause-screen
restart and a reduce-motion mode (N): title screen, score, lives, waves, game over and
instant restart, synthesised WebAudio sound, all in one offline HTML page.

## Run

Serve it locally with Node 22 and open http://localhost:8080:

```
node serve.ts
```

Play in the browser: move with ← → / A D, the mouse or a gamepad, Space starts,
P pauses (R restarts from pause), M mutes, N reduces motion.

## Checks

Build the judge's dossier locally, then self-check it against shots.json:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --verify
```
