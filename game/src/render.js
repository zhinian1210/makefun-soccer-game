// Painting: the pitch, the two goals, both teams, the ball, the scoreboard and clock,
// and the title / paused / full-time screens. Everything is drawn with canvas shapes;
// there are no images. The logical pitch is 1280x720 and is scaled to fit the window.
import { FIELD, FONT, GOAL, PALETTE, PITCH, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  /** Canvas pixels -> logical pitch coordinates (for mouse clicks). */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  function frame() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.surround;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 14;
    const sw = PITCH.w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(CX, PITCH.y);
    ctx.lineTo(CX, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CX, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [-1, 1]) {
      const bx = side === -1 ? PITCH.x : PITCH.x + PITCH.w - 150;
      ctx.strokeRect(bx, CY - 150, 150, 300);
      const gx = side === -1 ? PITCH.x : PITCH.x + PITCH.w - 64;
      ctx.strokeRect(gx, CY - 100, 64, 200);
      ctx.beginPath();
      ctx.arc(side === -1 ? PITCH.x + 105 : PITCH.x + PITCH.w - 105, CY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cornerX = side === -1 ? PITCH.x : PITCH.x + PITCH.w;
      for (const cornerY of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(cornerX, cornerY, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [-1, 1]) {
      const x0 = side === -1 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x0, CY - GOAL.half, GOAL.depth, GOAL.half * 2);
      // Net mesh.
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        const x = x0 + (GOAL.depth * i) / 5;
        ctx.beginPath();
        ctx.moveTo(x, CY - GOAL.half);
        ctx.lineTo(x, CY + GOAL.half);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        const y = CY - GOAL.half + (GOAL.half * 2 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + GOAL.depth, y);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = PALETTE.post;
      ctx.fillRect(PITCH.x + (side === -1 ? -5 : 0), CY - GOAL.half - 3, 5, GOAL.half * 2 + 6);
    }
  }

  function drawBall(ball) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 5, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5, ball.y - 4, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, ball.y - 3, 1.6, 0, Math.PI * 2);
    ctx.arc(ball.x + 4, ball.y + 5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p) {
    const team = TEAMS[p.team];
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 9, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = p.role === 'GK' ? team.dark : team.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.role === 'GK' ? team.trim : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * 13, p.y + p.faceY * 13);
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // The player you control wears a gold ring and a marker.
    if (p.controlled) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30);
      ctx.lineTo(p.x - 7, p.y - 40);
      ctx.lineTo(p.x + 7, p.y - 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawHud(state) {
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 84);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 84.5);
    ctx.lineTo(FIELD.width, 84.5);
    ctx.stroke();
    // Team chips.
    for (const [team, x] of [['sun', 300], ['riv', 980]]) {
      ctx.fillStyle = TEAMS[team].colour;
      ctx.beginPath();
      ctx.arc(x, 42, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 24px ${FONT}`;
      ctx.textAlign = team === 'sun' ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(TEAMS[team].short, x + (team === 'sun' ? -22 : 22), 42);
    }
    // Score and clock.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(`${state.score.sun}  –  ${state.score.riv}`, 640, 38);
    ctx.fillStyle = state.clock <= 10 && state.phase === 'play' ? '#ff6b5e' : PALETTE.muted;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`⏱ ${fmtClock(state.clock)}`, 640, 70);
    // Match label.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('2:00 MATCH · 5 v 5', 24, 34);
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === 'play' ? 'SUNSET attacks →' : 'SUNSET STRIKERS', FIELD.width - 24, 34);
    ctx.textAlign = 'left';
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / arrows move · SPACE shoot · X pass · click pitch to shoot · P pause', 24, 62);
  }

  function drawBanner(text, sub) {
    ctx.fillStyle = 'rgba(6, 20, 10, 0.72)';
    ctx.fillRect(0, CY - 74, FIELD.width, 148);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 640, CY - 16);
    if (sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `22px ${FONT}`;
      ctx.fillText(sub, 640, CY + 36);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, lastResult) {
    ctx.fillStyle = 'rgba(6, 20, 10, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText('SUNSET STRIKERS', 640, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `28px ${FONT}`;
    ctx.fillText('A fast arcade 5-a-side football match — two minutes, most goals wins.', 640, 262);
    panel(340, 300, 600, 208);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    const lines = [
      'You are SUNSET (orange), attacking the right-hand goal.',
      'You always control the orange player nearest the ball — gold ring.',
      'WASD or arrow keys to move · SPACE to shoot · X to pass',
      'Click anywhere on the pitch to shoot at that spot · P to pause',
      'Beat RIVERSIDE (blue) before the clock runs out.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 336 + i * 32));
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Press SPACE or click to kick off', 640, 556);
    if (lastResult) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(lastResult, 640, 596);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 20, 10, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawBanner('PAUSED', 'Press P or click to carry on');
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(6, 20, 10, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const won = state.score.sun > state.score.riv;
    const drawn = state.score.sun === state.score.riv;
    const result = won ? 'YOU WIN!' : drawn ? 'DRAW' : 'RIVERSIDE WIN';
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? PALETTE.gold : PALETTE.text;
    ctx.font = `bold 68px ${FONT}`;
    ctx.fillText(result, 640, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText(`SUNSET ${state.score.sun}  –  ${state.score.riv} RIVERSIDE`, 640, 268);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('FULL TIME', 640, 318);
    panel(430, 352, 420, 132);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`Shots   SUNSET ${state.stats.shots.sun} · RIVERSIDE ${state.stats.shots.riv}`, 640, 390);
    ctx.fillText(`Saves   SUNSET ${state.stats.saves.sun} · RIVERSIDE ${state.stats.saves.riv}`, 640, 424);
    ctx.fillText(`Tackles won   ${state.stats.tackles}`, 640, 458);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Press SPACE or click to play again', 640, 556);
  }

  function draw(state, screen, lastResult) {
    frame();
    drawPitch();
    drawGoals();
    // Keepers behind outfield players, ball on top of everyone.
    const sorted = [...state.players].sort((a, b) => (a.role === 'GK' ? -1 : 0) - (b.role === 'GK' ? -1 : 0));
    for (const p of sorted) drawPlayer(p);
    drawBall(state.ball);
    drawHud(state);
    if (state.banner.timer > 0 && screen === SCREEN_PLAY) {
      const sub = state.phase === 'celebrate'
        ? `SUNSET ${state.score.sun} – ${state.score.riv} RIVERSIDE`
        : null;
      drawBanner(state.banner.text, sub);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, lastResult);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  return { draw, toLogical };
}
