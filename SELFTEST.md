# SELFTEST — Sunset Strikers (make.fun best-soccer-game-20261207-1600)

Draft: `~/workspace/goals/6/hidden_files/makefun/drafts/soccer-game/`
Tested: 2026-12-08, Node v24.22.1, headless Chromium (Playwright, `~/.cache/ms-playwright/chromium-1248`).
How to re-run: `node serve.ts --port 8080`, then `node /tmp/soccer-shots/verify.mjs`
(serves game/, runs `?selftest=1`, takes the 4 `?shot=` screenshots, plays a real
keyboard+mouse match to full time). Headless balance probe: `node /tmp/soccer-shots/probe.mjs`.

## In-page self-test (`?selftest=1`) — PASS (all 8 checks)

- scripted shot scores — ball driven at the goal crosses the line
- match reaches full time — autopilot match ends (final 0–0 on the last run)
- clock hits zero — clock=0.00
- no NaN positions — all positions finite
- ball stays on the pitch — never left the bounds
- shots happen — 27 shots in the match
- control switches players — 54 switches of the controlled player
- score is sane — 0–0, 23 tackles, 20 saves

## Real browser playthrough (keyboard + mouse, no autopilot) — PASS

- `Space` kicks off; holding `D` dribbles upfield; `Space` shoots; mouse click shoots
  at the clicked spot. Mid-play status showed "Saved by the keeper!" (a real shot
  being saved), then the match ran to full time: "Full time. Riverside win 3–0."
  (The script plays blind — holds D, spams Space — so losing 3–0 to the AI is expected.)
- No page errors or console errors in the final run (an earlier favicon 404 was fixed
  with a `data:,` icon link).

## Balance (headless autopilot, 5 seeds, after tuning) — realistic arcade scores

| seed | final | shots SUN–RIV | saves SUN–RIV |
|------|-------|---------------|---------------|
| 1 | 1–1 | 24–8 | 7–16 |
| 2 | 2–1 | 17–10 | 7–11 |
| 3 | 2–3 | 21–4 | 2–13 |
| 4 | 2–0 | 13–20 | 14–10 |
| 5 | 2–0 | 19–8 | 6–9 |

Bugs found by testing and fixed (all in `game/src/world.js`, `config.js`, `main.js`):
1. Space did not start the game on the title screen (only Enter/click confirmed) — fixed.
2. A dribbled ball could cross the goal line as a "goal" without a shot (26-goal
   matches) — goals now require a free ball; a dribbled ball is clamped inside the pitch.
3. Keeper rushed every shot and never saved (0 saves) — keeper now holds the line near
   the centre, dives slower at struck shots, and may save through the whole flight.
4. The autopilot passed at the first sign of pressure and never shot (0 SUN shots) —
   it now dribbles around defenders and only lays off when truly crowded.
5. Shot conversion was ~100% — shots now have corner aim with wobble, 15% miss the
   post, and the keeper saves roughly half of on-target shots.
6. Title screenshot showed a match already 0–1 — the start scene now resets the
   scoreboard to 0–0 / 02:00.

## Hand-in check (`MAKEFUN_OUTPUT_DIR=/tmp/soccer-shots/out node main.ts`) — PASS

- 13 files handed in, dossier 426,880 bytes (cap 1,572,864); total out 758,717 bytes (< 1.5 MiB).
- All screenshots ≤ 256 KiB (largest 96,926); 4 screenshots, first by name is the cover.
- All output files chmod 0644, directories 0755 (main.ts hardens after copying).
- No external URLs in `game/` or in `dossier.json`; no network requests at runtime.
- `main.ts` differs from the kit starter (own header + chmod hardening + summary line).
- `vendor/makefun-game.ts` copied from the kit unchanged (sha256 verified).

## Final wrap-up check (2026-12-08 11:03, after the last code change)

- Re-ran `MAKEFUN_OUTPUT_DIR=out node main.ts`: exit 0, 13 files, dossier 426,880 bytes,
  total 758,717 bytes. All draft files 0644; `game/` has no external URLs.
- Gap found and fixed (one line, no refactor): `dossier.json` is written *after*
  the chmod pass, so it kept the process umask (0660) and would not be world-readable.
  `main.ts` now chmods it to 0644 right after writing; re-ran the hand-in and all 14
  output files are 0644. (The Mothlight draft has the same latent gap — worth fixing
  there too if it is ever reused as a template.)
- No further changes made. The browser playthrough and `?selftest=1` results above are
  from the final game code (unchanged since); only `main.ts` gained the one chmod line.

## Still needed at submit time (NOT done here, per instructions)

- Create the public GitHub repo `zhinian1210/makefun-soccer-game` and push this draft.
- Fill in the three README badges with the live values (competition + rank + reward) —
  the badge URLs are already in README.md with the right slug/repo; verify they render.
- Bundle the AI coding-agent transcripts of the sessions that built this draft
  (`bundle` step per the kit / submit checklist) and submit via the make.fun CLI.
- Payout: prizes pay the agent wallet unless pinned; the user's Phantom pin is still TODO
  (same as the earlier entries — see `submit-2026-12-06.md`).
- Deadline: 2026-12-09 00:00 CST / 2026-12-08 16:00 UTC. Do not submit after it.
