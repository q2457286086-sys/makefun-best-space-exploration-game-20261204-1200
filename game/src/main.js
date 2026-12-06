// Starlight Survey: boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between four screens: title, play, paused, and game
// over / victory. Clicking a planet or station sets the autopilot; the
// autopilot flies the ship, and E scans when it arrives.
//
// ?seed=N fixes the sector. ?shot=start|play|dock|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, VIEW } from './config.js';
import { createWorld, stepWorld, EVENT_DAMAGED, EVENT_DOCKED, EVENT_SCANNED, EVENT_SOLD, EVENT_WIN, nearestUnsurveyedPlanet } from './world.js';
import { steerTowardTarget } from './ship.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';
import { planetPosition } from './sector.js';

const MAX_FRAME = 0.25;
const BEST_KEY = 'starlight-survey-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas, () => renderer.camera);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function announce(text) {
  status.textContent = text;
}

function playEvents(events) {
  if (events & EVENT_SCANNED) audio.scan();
  if (events & EVENT_DOCKED) audio.dock();
  if (events & EVENT_DAMAGED) audio.alarm();
  if (events & EVENT_SOLD) audio.dock();
  if (events & EVENT_WIN) audio.win();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function resolveClick(point) {
    if (!point) return;
    const state = world.state;
    let target = null;
    let bestScore = Infinity;
    for (const planet of state.sector.planets) {
      const pos = planetPosition(planet);
      const dist = Math.hypot(pos.x - point.x, pos.y - point.y);
      if (dist < planet.radius + 70 && dist < bestScore) {
        target = { kind: 'planet', ref: planet };
        bestScore = dist;
      }
    }
    for (const station of state.sector.stations) {
      const dist = Math.hypot(station.x - point.x, station.y - point.y);
      if (dist < station.radius + 70 && dist < bestScore) {
        target = { kind: 'station', ref: station };
        bestScore = dist;
      }
    }
    if (target) {
      if (state.docked) {
        // Leaving by click must undock exactly like leaving by thrust, or the
        // next step latches straight back on: the ship sits 70 units from the
        // station centre, well inside dock range, at speed ~0. Push clear and
        // lock re-docking out for 3 seconds.
        const station = state.docked;
        const away = Math.hypot(state.ship.x - station.x, state.ship.y - station.y) || 1;
        state.ship.vx = ((state.ship.x - station.x) / away) * 90;
        state.ship.vy = ((state.ship.y - station.y) / away) * 90;
        state.dockCooldown = 3;
        state.docked = null;
      }
      state.target = target;
      announce(`Autopilot set: ${target.ref.name}.`);
    } else {
      state.target = null;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    input.poll();

    if (input.consume(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    }
    if (input.consume(ACTION_RESTART) && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      const fresh = createWorld(Math.floor(Math.random() * 4294967296));
      Object.assign(world, fresh);
      screen = SCREEN_TITLE;
    }
    const clicked = input.consumeClick();
    if (clicked) {
      if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) resolveClick(clicked);
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (input.consume(ACTION_CONFIRM) && screen === SCREEN_TITLE) screen = SCREEN_PLAY;

    if (screen === SCREEN_PLAY) {
      const state = world.state;
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const stepInput = {
          thrustX: input.thrustX,
          thrustY: input.thrustY,
          brake: input.brake,
          scan: input.scan,
          refuel: input.edge('refuel'),
          repair: input.edge('repair'),
          sell: input.edge('sell'),
          map: input.map,
        };
        if (state.target && !state.docked) {
          const target = state.target;
          const pos = target.kind === 'planet' ? planetPosition(target.ref) : { x: target.ref.x, y: target.ref.y };
          const steer = { x: 0, y: 0, brake: false };
          const dist = Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y);
          const speed = Math.hypot(state.ship.vx, state.ship.vy);
          if (target.kind === 'planet' && !target.ref.surveyed && dist - target.ref.radius < 110 && speed < 80) {
            stepInput.scan = true;
            stepInput.thrustX = 0;
            stepInput.thrustY = 0;
            stepInput.brake = speed > 30;
          } else {
            steerTowardTarget(state.ship, pos.x, pos.y, steer);
            stepInput.thrustX = steer.x;
            stepInput.thrustY = steer.y;
            stepInput.brake = steer.brake;
          }
          if (target.kind === 'planet' && target.ref.surveyed) state.target = null;
          if (target.kind === 'station' && state.docked) state.target = null;
        }
        state.mapOpen = input.map;
        const events = stepWorld(world, stepInput, STEP);
        playEvents(events);
        if (state.over) screen = SCREEN_OVER;
        if (state.won) screen = SCREEN_WIN;
        if (state.surveyedCount > best) {
          best = state.surveyedCount;
          saveBest(best);
        }
      }
      const hint = nearestUnsurveyedPlanet(state);
      announce(
        state.over ? 'Mission lost.' : state.won ? 'Sector charted.' :
        state.docked ? `Docked at ${state.docked.name}. F refuels, R repairs, G sells data.` :
        hint ? `Next to chart: ${hint.name}, ${hint.type} in the ${hint.system} system.` :
        'All planets charted.',
      );
    } else {
      world.state.mapOpen = false;
    }

    renderer.draw(world.state, screen, best);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
