# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zhinian1210/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zhinian1210/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunset Strikers is an original arcade 5-a-side soccer game that runs in a desktop browser, fully offline.

## The match

Two minutes on the clock, most goals wins. You are **Sunset** (orange), attacking the right-hand goal against **Riverside** (blue). You always control the Sunset player nearest the ball — look for the gold ring. Dribble up the pitch, pick a pass, shoot for the far corner, and beat a keeper who comes off his line. Tackles, saves, goal celebrations and a full-time result: win, draw or loss.

## How to play

- **WASD / arrow keys** to move the controlled player.
- **Space** to shoot at the far corner of the goal.
- **X** to pass to the best-placed teammate.
- **Click anywhere on the pitch** to shoot at that exact spot.
- **P / Esc** to pause.
- **Enter / Space / click** to kick off and to play again after full time.

The clock pauses for goal celebrations and stops at 00:00 — the match always ends.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Screenshots

Four real renders of the game, in play order: `1-start.jpg` (kick-off title over the pitch), `2-play.jpg` (mid-match, Sunset pressing), `3-goal.jpg` (a goal celebration with the scoreboard), `4-end.jpg` (full time, result and match stats).

Hand it in (outside the grader) with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Tech

- Pure static files under `game/` — no build step, no library, no network request. All art is drawn with canvas shapes in `game/src/render.js`; all sounds are synthesized live with WebAudio in `game/src/audio.js`.
- Source is split by job: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (rules, physics, AI), `input.js` (mouse/keyboard), `render.js` (painting), `audio.js` (sound), `main.js` (loop + DOM glue), `shots.js` (screenshot states + self-test).
- `?shot=start|play|goal|end` stages the four screenshots; `?selftest=1` runs a full match through the real handlers and reports PASS/FAIL in the page.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zhvgjsee&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
