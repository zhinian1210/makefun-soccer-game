// Sunset Strikers — the match rules and state, with no drawing and no browser in it:
// five-a-side teams, a ball with friction and wall bounces, dribbling, shooting,
// passing, tackles, keeper saves, goals, a two-minute clock and a match that ends.
// step() advances one fixed step and returns what happened as bit flags, so the caller
// can react (whistle, cheer, announce) without the world knowing about screens or sound.
import { AI, BALL, CELEBRATE_SECONDS, GOAL, KICKOFF_GRACE, MATCH_SECONDS, PITCH, PLAYER, STEP, TACKLE_RATE, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_WHISTLE = 16;

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Formation homes for a team attacking in direction `d` (+1 right, -1 left). */
function formation(d) {
  const hw = PITCH.w / 2;
  return [
    { role: 'GK', num: 1, x: CX - d * (hw - 46), y: CY },
    { role: 'DF', num: 2, x: CX - d * (hw - 260), y: CY - 150 },
    { role: 'DF', num: 3, x: CX - d * (hw - 260), y: CY + 150 },
    { role: 'MF', num: 4, x: CX - d * 150, y: CY - 55 },
    { role: 'FW', num: 5, x: CX + d * 200, y: CY + 40 },
  ];
}

/** The teammate best worth passing to: forward, open, and reachable. */
function bestPassTarget(state, from) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== from.team || mate === from) continue;
    const forward = (mate.x - from.x) * TEAMS[from.team].attack;
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === from.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(mate.x, mate.y, foe.x, foe.y));
    }
    const d = dist(mate.x, mate.y, from.x, from.y);
    const score = forward * 1.6 + Math.min(nearestFoe, 220) - d * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function createWorld(random) {
  const players = [];
  for (const team of ['sun', 'riv']) {
    for (const slot of formation(TEAMS[team].attack)) {
      players.push({
        team, role: slot.role, num: slot.num,
        x: slot.x, y: slot.y, vx: 0, vy: 0,
        home: { x: slot.x, y: slot.y },
        kickCd: 0, passCd: 0, hold: 0,
        faceX: TEAMS[team].attack, faceY: 0,
      });
    }
  }
  const state = {
    players,
    ball: { x: CX, y: CY, vx: 0, vy: 0 },
    owner: null, // the player currently dribbling the ball, or null while it is loose
    freeTimer: 0, // after a kick the ball cannot be re-caught for this long
    score: { sun: 0, riv: 0 },
    clock: MATCH_SECONDS,
    phase: 'play', // play | celebrate | over
    celebrateTimer: 0,
    lastGoal: null,
    banner: { text: 'KICK OFF!', timer: 1.4 },
    stats: { shots: { sun: 0, riv: 0 }, saves: { sun: 0, riv: 0 }, tackles: 0 },
    kickoffGrace: 0,
  };

  /** The player on `team` closest to the ball. */
  function nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (team && p.team !== team) continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { player: best, d: bestD };
  }

  /** Which team, if any, has the ball glued to a player. */
  function ballTeam() {
    return state.owner ? state.owner.team : null;
  }

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      const d = TEAMS[p.team].attack;
      p.x = p.home.x;
      p.y = p.home.y;
      p.vx = 0;
      p.vy = 0;
      p.kickCd = 0;
      p.passCd = 0;
      p.hold = 0;
      p.faceX = d;
      p.faceY = 0;
    }
    const kicker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    kicker.x = CX - TEAMS[kickoffTeam].attack * 34;
    kicker.y = CY;
    state.ball.x = CX;
    state.ball.y = CY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.owner = kicker;
    state.freeTimer = 0;
    // A kick-off is not a tackle contest: the kicking team gets a beat to move.
    state.kickoffGrace = KICKOFF_GRACE;
  }

  function reset() {
    state.score.sun = 0;
    state.score.riv = 0;
    state.clock = MATCH_SECONDS;
    state.phase = 'play';
    state.celebrateTimer = 0;
    state.lastGoal = null;
    state.banner = { text: 'KICK OFF!', timer: 1.4 };
    state.stats = { shots: { sun: 0, riv: 0 }, saves: { sun: 0, riv: 0 }, tackles: 0 };
    resetPositions('sun');
  }

  function goalLine(team) {
    return team === 'sun' ? PITCH.x : PITCH.x + PITCH.w;
  }

  function kickBall(player, tx, ty, power) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const spread = (random() - 0.5) * 0.06;
    const cos = Math.cos(spread);
    const sin = Math.sin(spread);
    const nx = (dx / len) * cos - (dy / len) * sin;
    const ny = (dx / len) * sin + (dy / len) * cos;
    state.ball.vx = nx * power;
    state.ball.vy = ny * power;
    state.owner = null;
    state.freeTimer = 0.3;
    player.kickCd = PLAYER.kickCooldown;
  }

  function shootAtGoal(player) {
    const gx = goalLine(player.team === 'sun' ? 'riv' : 'sun');
    // Aim at the far corner from the keeper, with a real wobble — and sometimes just
    // miss the post altogether, the way a hurried shot does.
    const keeper = players.find((p) => p.team !== player.team && p.role === 'GK');
    const wide = random() < 0.15;
    const side = keeper.y > CY ? -1 : 1;
    const aimY = wide
      ? CY + side * (GOAL.half + 14)
      : CY + side * (GOAL.half - 22) + (random() - 0.5) * 60;
    state.stats.shots[player.team] += 1;
    kickBall(player, gx, aimY, BALL.shotPower);
  }

  function passBall(player) {
    const target = bestPassTarget(state, player);
    if (!target) return false;
    const d = dist(target.x, target.y, state.ball.x, state.ball.y);
    const lead = 0.18;
    kickBall(player, target.x + target.vx * lead, target.y + target.vy * lead, clamp(d * 1.5, 320, BALL.passPower));
    player.passCd = PLAYER.passCooldown;
    return true;
  }

  /** Steer a player toward a point at its top speed. */
  function steer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    const wantX = len > 4 ? (dx / len) * speed : 0;
    const wantY = len > 4 ? (dy / len) * speed : 0;
    player.vx += clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.vy += clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    if (Math.abs(player.vx) > 12 || Math.abs(player.vy) > 12) {
      const m = Math.hypot(player.vx, player.vy);
      player.faceX = player.vx / m;
      player.faceY = player.vy / m;
    }
  }

  function movePlayer(player, dt) {
    player.x = clamp(player.x + player.vx * dt, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
  }

  /** What the autopilot (screenshots, self-test) tells a team's controlled player to do. */
  function pilotInput(team) {
    const controlled = players.find((p) => p.team === team && p.controlled);
    const input = { mx: 0, my: 0, shoot: false, pass: false, shootAt: null };
    if (!controlled || state.phase !== 'play') return input;
    const ball = state.ball;
    const attackGoalX = goalLine(team === 'sun' ? 'riv' : 'sun');
    const foeGoal = { x: attackGoalX, y: CY };
    const ownerTeam = ballTeam();
    if (ownerTeam === team && state.owner === controlled) {
      // Carrying: dribble at goal, shoot in range, lay it off only when a defender is
      // right on top of you and a teammate is ahead — never pass away the attack early.
      const dGoal = dist(ball.x, ball.y, foeGoal.x, foeGoal.y);
      const nearestFoe = nearestToBall(team === 'sun' ? 'riv' : 'sun');
      if (dGoal < AI.pilotShootRange && controlled.kickCd <= 0) {
        input.shoot = true;
        return input;
      }
      if (nearestFoe.d < 75 && controlled.passCd <= 0) {
        const ahead = players.some(
          (m) => m.team === team && m !== controlled && (m.x - controlled.x) * TEAMS[team].attack > 80,
        );
        if (ahead && random() < 0.03) {
          input.pass = true;
          return input;
        }
      }
      // Dribble at goal, veering wide around the nearest defender.
      let tx = foeGoal.x;
      let ty = foeGoal.y + (controlled.y > CY ? -60 : 60) * 0.4;
      if (nearestFoe.d < 170) {
        const away = controlled.y < nearestFoe.player.y ? -1 : 1;
        ty = controlled.y + away * 110;
      }
      const len = Math.hypot(tx - controlled.x, ty - controlled.y) || 1;
      input.mx = (tx - controlled.x) / len;
      input.my = (ty - controlled.y) / len;
      return input;
    }
    if (ownerTeam === team) {
      // A teammate has it: make a forward run into space.
      const tx = CX + TEAMS[team].attack * 260;
      const ty = controlled.y < CY ? CY - 190 : CY + 190;
      const len = Math.hypot(tx - controlled.x, ty - controlled.y) || 1;
      input.mx = (tx - controlled.x) / len;
      input.my = (ty - controlled.y) / len;
      return input;
    }
    // Chase the ball.
    const lead = 0.12;
    const tx = ball.x + ball.vx * lead;
    const ty = ball.y + ball.vy * lead;
    const len = Math.hypot(tx - controlled.x, ty - controlled.y) || 1;
    input.mx = (tx - controlled.x) / len;
    input.my = (ty - controlled.y) / len;
    return input;
  }

  /** One AI outfield player's thinking for this step. */
  function aiOutfield(player, dt) {
    const ball = state.ball;
    const ownGoalX = goalLine(player.team);
    const foeGoalX = goalLine(player.team === 'sun' ? 'riv' : 'sun');
    const ownerTeam = ballTeam();
    const mySpeed = PLAYER.speed;
    if (ownerTeam === player.team && state.owner === player) {
      // Carrying the ball.
      const dGoal = dist(ball.x, ball.y, foeGoalX, CY);
      const nearestFoe = nearestToBall(player.team === 'sun' ? 'riv' : 'sun');
      if (dGoal < AI.shootRange && player.kickCd <= 0 && random() < AI.shootChance * dt) {
        shootAtGoal(player);
        return;
      }
      if (nearestFoe.d < AI.pressureRadius && player.passCd <= 0 && random() < AI.passChance * dt) {
        passBall(player);
        return;
      }
      let tx = foeGoalX;
      let ty = CY + (player.y > CY ? -50 : 50) * 0.4;
      if (nearestFoe.d < 130) {
        const away = player.y < nearestFoe.player.y ? -1 : 1;
        ty = player.y + away * 120;
      }
      steer(player, tx, ty, mySpeed, dt);
      return;
    }
    if (ownerTeam === player.team) {
      // A teammate carries: support, shifted toward the ball.
      const sx = clamp(player.home.x + (ball.x - CX) * 0.3, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const sy = clamp(player.home.y + (ball.y - CY) * 0.35, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      steer(player, sx, sy, mySpeed * 0.85, dt);
      return;
    }
    // Defending or chasing a loose ball.
    const near = nearestToBall(player.team);
    const dBall = dist(player.x, player.y, ball.x, ball.y);
    const isClosest = near.player === player;
    if (isClosest && dBall < AI.chaseRadius + 260) {
      steer(player, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, mySpeed, dt);
    } else {
      // Fall back goal-side of the ball.
      const gx = clamp(ball.x + (ownGoalX - ball.x) * 0.22, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const gy = clamp(player.home.y + (ball.y - CY) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      steer(player, gx, gy, mySpeed * 0.8, dt);
    }
  }

  /** One keeper's thinking for this step. */
  function aiKeeper(player, dt) {
    const ball = state.ball;
    const ownGoalX = goalLine(player.team);
    const lineX = ownGoalX + (player.team === 'sun' ? 26 : -26);
    if (state.owner === player) {
      // Caught it: hold a beat, then bowl it out to a defender.
      player.hold -= dt;
      player.vx = 0;
      player.vy = 0;
      if (player.hold <= 0) passBall(player);
      return;
    }
    const dBall = dist(player.x, player.y, ball.x, ball.y);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (!state.owner && ballSpeed < 220 && dBall < AI.gkRushRadius) {
      // A slow loose ball near the goal: come and collect it.
      steer(player, ball.x, ball.y, PLAYER.gkSpeed, dt);
    } else {
      // Otherwise hold the line near the centre, shading toward the ball: a keeper
      // glued to the ball's height is always beaten to the far corner. A struck shot
      // is met with a dive, not a sprint — the keeper cannot track a shot perfectly.
      const ty = clamp(CY + (ball.y - CY) * 0.35, CY - GOAL.half - 40, CY + GOAL.half + 40);
      const fastToward = Math.hypot(ball.vx, ball.vy) > 500
        && (player.team === 'sun' ? ball.vx < 0 : ball.vx > 0);
      steer(player, lineX, ty, fastToward ? AI.gkDiveSpeed : PLAYER.gkSpeed * 0.9, dt);
    }
  }

  function step(dt, input, opts) {
    const options = opts || {};
    let events = 0;
    if (state.banner.timer > 0) state.banner.timer -= dt;
    for (const p of players) {
      if (p.kickCd > 0) p.kickCd -= dt;
      if (p.passCd > 0) p.passCd -= dt;
    }
    if (state.freeTimer > 0) state.freeTimer -= dt;
    if (state.kickoffGrace > 0) state.kickoffGrace -= dt;

    if (state.phase === 'celebrate') {
      state.celebrateTimer -= dt;
      // Players drift back toward their homes during the celebration.
      for (const p of players) steer(p, p.home.x, p.home.y, PLAYER.speed * 0.5, dt);
      for (const p of players) movePlayer(p, dt);
      if (state.celebrateTimer <= 0) {
        resetPositions(state.lastGoal === 'sun' ? 'riv' : 'sun');
        state.phase = 'play';
        state.banner = { text: 'KICK OFF!', timer: 1.2 };
      }
      return events;
    }
    if (state.phase === 'over') return events;

    // --- the clock ---
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      events |= EVENT_OVER | EVENT_WHISTLE;
      return events;
    }

    // --- who controls the human team: nearest outfield Sun player to the ball ---
    let controlled = null;
    let bestD = Infinity;
    for (const p of players) {
      p.controlled = false;
      if (p.team !== 'sun' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        controlled = p;
      }
    }
    if (controlled) controlled.controlled = true;

    // --- human input (or the autopilot's, for screenshots and self-test) ---
    const human = options.autopilot ? pilotInput('sun') : (input || { mx: 0, my: 0, shoot: false, pass: false, shootAt: null });
    if (controlled && state.owner === controlled) {
      if (human.shoot && controlled.kickCd <= 0) {
        if (human.shootAt) {
          state.stats.shots.sun += 1;
          kickBall(controlled, human.shootAt.x, human.shootAt.y, BALL.shotPower);
        } else {
          shootAtGoal(controlled);
        }
        events |= EVENT_KICK;
      } else if (human.pass && controlled.passCd <= 0) {
        if (passBall(controlled)) events |= EVENT_KICK;
      }
    }
    if (controlled) {
      const len = Math.hypot(human.mx, human.my);
      const mx = len > 1 ? human.mx / len : human.mx;
      const my = len > 1 ? human.my / len : human.my;
      const wantX = mx * PLAYER.speed;
      const wantY = my * PLAYER.speed;
      controlled.vx += clamp(wantX - controlled.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
      controlled.vy += clamp(wantY - controlled.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
      if (Math.abs(controlled.vx) > 12 || Math.abs(controlled.vy) > 12) {
        const m = Math.hypot(controlled.vx, controlled.vy);
        controlled.faceX = controlled.vx / m;
        controlled.faceY = controlled.vy / m;
      }
    }

    // --- AI: every Riv player, and Sun's non-controlled players ---
    for (const p of players) {
      if (p === controlled) continue;
      if (p.role === 'GK') aiKeeper(p, dt);
      else aiOutfield(p, dt);
    }

    // --- move everyone ---
    for (const p of players) movePlayer(p, dt);

    // --- the ball: glued to its owner, or rolling free ---
    const ball = state.ball;
    if (state.owner) {
      const o = state.owner;
      ball.x = o.x + o.faceX * (PLAYER.radius + BALL.radius + 2);
      ball.y = o.y + o.faceY * (PLAYER.radius + BALL.radius + 2);
      // A dribbled ball never crosses the line: it stays on the pitch until it is kicked.
      ball.x = clamp(ball.x, PITCH.x + BALL.radius, PITCH.x + PITCH.w - BALL.radius);
      ball.y = clamp(ball.y, PITCH.y + BALL.radius, PITCH.y + PITCH.h - BALL.radius);
      ball.vx = o.vx;
      ball.vy = o.vy;
    } else {
      const damp = Math.exp(-BALL.friction * dt);
      ball.vx *= damp;
      ball.vy *= damp;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < BALL.stopSpeed) {
        ball.vx = 0;
        ball.vy = 0;
      }
      if (speed > BALL.maxSpeed) {
        ball.vx = (ball.vx / speed) * BALL.maxSpeed;
        ball.vy = (ball.vy / speed) * BALL.maxSpeed;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
    }

    // --- a loose ball can be picked up ---
    if (!state.owner && state.freeTimer <= 0) {
      const near = nearestToBall(null);
      if (near.d < PLAYER.controlRadius) {
        state.owner = near.player;
        state.freeTimer = 0;
      }
    }

    // --- tackles: an opponent shoulder-to-shoulder with the carrier can poke it loose ---
    // (not during the kick-off grace, and never the keeper — he saves instead)
    if (state.owner && state.freeTimer <= 0 && state.kickoffGrace <= 0) {
      for (const foe of players) {
        if (foe.team === state.owner.team || foe === state.owner || foe.role === 'GK') continue;
        if (dist(foe.x, foe.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 8) {
          if (random() < dt * TACKLE_RATE) {
            const dx = ball.x - foe.x;
            const dy = ball.y - foe.y;
            const len = Math.hypot(dx, dy) || 1;
            ball.vx = (dx / len) * 300 + (random() - 0.5) * 120;
            ball.vy = (dy / len) * 300 + (random() - 0.5) * 120;
            state.owner = null;
            state.freeTimer = 0.35;
            state.stats.tackles += 1;
            break;
          }
        }
      }
    }

    // --- keeper save: a fast ball at the keeper's gloves is caught, not conceded.
    // A save is not a pickup: the keeper may catch a shot the instant it is struck,
    // while the shooter still cannot re-catch it (freeTimer only stops pickups). ---
    if (!state.owner) {
      for (const gk of players) {
        if (gk.role !== 'GK') continue;
        const speed = Math.hypot(ball.vx, ball.vy);
        const towardGoal = gk.team === 'sun' ? ball.vx < -200 : ball.vx > 200;
        if (speed > 300 && towardGoal && dist(gk.x, gk.y, ball.x, ball.y) < PLAYER.controlRadius + 4) {
          state.owner = gk;
          gk.hold = 0.7;
          ball.vx = 0;
          ball.vy = 0;
          state.stats.saves[gk.team] += 1;
          events |= EVENT_SAVE;
          break;
        }
      }
    }

    // --- goals and walls: only a free ball can score — a carrier cannot dribble it over the line ---
    const inMouth = Math.abs(ball.y - CY) < GOAL.half;
    if (!state.owner && ball.x < PITCH.x - 2 && inMouth) {
      state.score.riv += 1;
      state.lastGoal = 'riv';
      state.phase = 'celebrate';
      state.celebrateTimer = CELEBRATE_SECONDS;
      state.banner = { text: 'GOAL! RIVERSIDE', timer: CELEBRATE_SECONDS };
      state.owner = null;
      ball.vx = 0;
      ball.vy = 0;
      events |= EVENT_GOAL | EVENT_WHISTLE;
      return events;
    }
    if (!state.owner && ball.x > PITCH.x + PITCH.w + 2 && inMouth) {
      state.score.sun += 1;
      state.lastGoal = 'sun';
      state.phase = 'celebrate';
      state.celebrateTimer = CELEBRATE_SECONDS;
      state.banner = { text: 'GOAL! SUNSET', timer: CELEBRATE_SECONDS };
      state.owner = null;
      ball.vx = 0;
      ball.vy = 0;
      events |= EVENT_GOAL | EVENT_WHISTLE;
      return events;
    }
    if (ball.x < PITCH.x + BALL.radius && !inMouth) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    }
    if (ball.x > PITCH.x + PITCH.w - BALL.radius && !inMouth) {
      ball.x = PITCH.x + PITCH.w - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * BALL.bounce;
    }
    if (ball.y > PITCH.y + PITCH.h - BALL.radius) {
      ball.y = PITCH.y + PITCH.h - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * BALL.bounce;
    }
    // Keep the ball inside the goal mouth's depth if it ever slips past the line there.
    ball.x = clamp(ball.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);

    return events;
  }

  reset();
  return { state, reset, step, pilotInput, carrierOf: () => state.owner, ballTeam };
}
