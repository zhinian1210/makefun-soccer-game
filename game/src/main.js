// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?selftest=1 runs the whole win path through the real handlers and reports
// PASS/FAIL in the page (and on window.__selftest).
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { runSelfTest, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readLastResult() {
  try {
    return window.localStorage.getItem(BEST_KEY) || '';
  } catch {
    return '';
  }
}

function saveLastResult(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.lastResult);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runSelftest() {
  const result = runSelfTest(world);
  const lines = result.checks.map((c) => `${c.ok ? 'PASS' : 'FAIL'} ${c.name} — ${c.detail}`);
  const text = `${result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL'}\n${lines.join('\n')}`;
  document.title = result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = text;
  pre.style.cssText = 'position:fixed;inset:0;margin:0;padding:24px;background:#0c2b18;color:#f4f7f2;font:16px/1.5 monospace;white-space:pre-wrap;z-index:10';
  document.body.appendChild(pre);
  window.__selftest = result;
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let lastResult = readLastResult();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kick off! Sunset attacks the right-hand goal. Two minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const s = world.state.score;
    const result = s.sun > s.riv
      ? `You win ${s.sun}–${s.riv}!`
      : s.sun === s.riv
        ? `Draw ${s.sun}–${s.riv}.`
        : `Riverside win ${s.riv}–${s.sun}.`;
    lastResult = `Last result: SUNSET ${s.sun} – ${s.riv} RIVERSIDE`;
    saveLastResult(lastResult);
    announce(`Full time. ${result}`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.goal();
      const s = world.state.score;
      announce(`Goal! ${world.state.lastGoal === 'sun' ? 'Sunset' : 'Riverside'} score. ${s.sun}–${s.riv}.`);
    } else if (events & EVENT_WHISTLE) {
      audio.whistle(2);
    }
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_SAVE) {
      audio.save();
      announce('Saved by the keeper!');
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const shotAt = input.takeShotAt();
    // Space shoots in play but also kicks off / restarts, like Enter and click.
    const confirm = actions & (ACTION_CONFIRM | ACTION_SHOOT);
    if (confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }

    if (screen === SCREEN_PLAY) {
      const move = input.move();
      let stepped = 0;
      while (accumulator >= STEP && screen === SCREEN_PLAY && stepped < 8) {
        const events = world.step(STEP, {
          mx: move.mx,
          my: move.my,
          shoot: Boolean(actions & ACTION_SHOOT),
          pass: Boolean(actions & ACTION_PASS),
          shootAt: shotAt,
        });
        handleEvents(events);
        accumulator -= STEP;
        stepped += 1;
      }
      if (stepped === 8) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, lastResult);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (selftest) runSelftest();
else if (shot) runShot(shot);
else runGame();
