# Neon Dodge

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yzw1999/neon-dodge-bot/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yzw1999/neon-dodge-bot/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Neon Dodge — a neon arcade dodger. Steer the paddle left and right to dodge falling
blocks, drifting darts and fast meteors, catch gold coins to build a combo up to x5,
grab shield / slow / magnet / double orbs, and earn near-miss bonuses for risky dodges.
Title screen, score, lives, waves, game over and instant restart, synthesised WebAudio
sound, all in one offline HTML page.

## Run

Serve it locally with Node 22 and open http://localhost:8080:

```
node serve.ts
```

Play in the browser: move with ← → / A D or the mouse, Space starts, P pauses, M mutes.

## Checks

Build the judge's dossier locally:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
