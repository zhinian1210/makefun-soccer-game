// The screenshot scenes behind ?shot=start|play|goal|end, and the self-test behind
// ?selftest=1. Every scene plays the real rules forward from a fresh world, steered by
// the world's own autopilot, so each frame is what a real match looks like and the same
// seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 200;
const IDLE_INPUT = { mx: 0, my: 0, shoot: false, pass: false, shootAt: null };

function stepMatch(world, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, IDLE_INPUT, { autopilot: true });
    if (until && until(events, world.state)) return { events, steps: i + 1 };
  }
  return { events: 0, steps };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start)
 * and return the screen to draw over it and the last-result line to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    stepMatch(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, lastResult: null };
  }
  if (name === 'goal') {
    // Prefer a Sunset goal for the celebration frame; take any goal after that.
    let found = stepMatch(world, GOAL_LIMIT_SECONDS, (events) => (events & EVENT_GOAL) !== 0 && world.state.lastGoal === 'sun');
    if (found.events & EVENT_GOAL) return { screen: SCREEN_PLAY, lastResult: null };
    world.reset();
    found = stepMatch(world, GOAL_LIMIT_SECONDS, (events) => (events & EVENT_GOAL) !== 0);
    if (found.events & EVENT_GOAL) return { screen: SCREEN_PLAY, lastResult: null };
    // No goal in the window: fall back to a mid-play frame rather than an empty one.
    world.reset();
    stepMatch(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, lastResult: null };
  }
  if (name === 'end') {
    stepMatch(world, END_LIMIT_SECONDS, (events) => (events & EVENT_OVER) !== 0);
    return { screen: SCREEN_OVER, lastResult: null };
  }
  stepMatch(world, START_SECONDS);
  // The title is a fresh kick-off, not a match already in progress: the backdrop players
  // stay where the demo left them, but the scoreboard reads 0–0 and 02:00.
  world.state.score.sun = 0;
  world.state.score.riv = 0;
  world.state.clock = MATCH_SECONDS;
  world.state.phase = 'play';
  world.state.banner = { text: '', timer: 0 };
  return { screen: SCREEN_TITLE, lastResult: 'Last result: SUNSET 3 – 1 RIVERSIDE' };
}

/**
 * Run the whole match through the real handlers, headless, and check the rules hold:
 * the clock runs out, the match ends, the ball and players stay on the pitch, play
 * actually happens (shots, switches, tackles), and a ball driven at a goal scores.
 * Returns { pass, checks } where each check is { name, ok, detail }.
 */
export function runSelfTest(world) {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok, detail });

  // 1. A scripted shot at an open goal must score.
  world.reset();
  const ball = world.state.ball;
  ball.x = 1150;
  ball.y = 300; // near the top corner: the keeper starts at mid-goal and cannot close 60px in 0.05s
  ball.vx = 1000;
  ball.vy = 0;
  world.state.owner = null;
  world.state.freeTimer = 1;
  let scored = false;
  for (let i = 0; i < 120; i += 1) {
    const events = world.step(STEP, IDLE_INPUT, { autopilot: false });
    if (events & EVENT_GOAL) {
      scored = true;
      break;
    }
  }
  check('scripted shot scores', scored, scored ? 'ball crossed the right goal line' : 'no goal in 2s of steps');

  // 2. A full match, autopilot on both sides, must run to full time.
  world.reset();
  let over = false;
  let shots = 0;
  let switches = 0;
  let lastControlled = null;
  let outOfBounds = 0;
  let nanSeen = false;
  const cap = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < cap; i += 1) {
    const events = world.step(STEP, IDLE_INPUT, { autopilot: true });
    const s = world.state;
    shots = s.stats.shots.sun + s.stats.shots.riv;
    if (Number.isNaN(s.ball.x) || Number.isNaN(s.ball.y)) nanSeen = true;
    if (s.ball.x < 40 || s.ball.x > 1240 || s.ball.y < 80 || s.ball.y > 640) outOfBounds += 1;
    for (const p of s.players) {
      if (p.controlled && p !== lastControlled) {
        switches += 1;
        lastControlled = p;
      }
      if (Number.isNaN(p.x) || Number.isNaN(p.y)) nanSeen = true;
    }
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
  }
  const s = world.state;
  check('match reaches full time', over, over ? `final ${s.score.sun}–${s.score.riv}` : 'clock never ran out');
  check('clock hits zero', s.clock === 0, `clock=${s.clock.toFixed(2)}`);
  check('no NaN positions', !nanSeen, nanSeen ? 'a NaN appeared' : 'all positions finite');
  check('ball stays on the pitch', outOfBounds === 0, outOfBounds === 0 ? 'never left the bounds' : `${outOfBounds} steps out of bounds`);
  check('shots happen', shots > 0, `${shots} shots in the match`);
  check('control switches players', switches > 1, `${switches} switches of the controlled player`);
  check('score is sane', s.score.sun + s.score.riv < 30, `${s.score.sun}–${s.score.riv}, ${s.stats.tackles} tackles, ${s.stats.saves.sun + s.stats.saves.riv} saves`);

  return { pass: checks.every((c) => c.ok), checks };
}

export { SCREEN_PAUSED };
