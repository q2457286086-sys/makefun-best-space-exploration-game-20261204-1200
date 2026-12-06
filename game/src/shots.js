// Starlight Survey: the screenshot scenes behind ?shot=start|play|dock|end.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (fly to the nearest unsurveved planet, scan it; stop at
// a station to sell data, refuel and repair when the tanks run low), so the
// frame is what a real game looks like and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { planetPosition } from './sector.js';
import { shipSpeed, steerTowardTarget } from './ship.js';
import {
  EVENT_OVER, EVENT_WIN, nearestUnsurveyedPlanet, refuelAtStation,
  repairAtStation, sellSurveyData, stepWorld,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;
const STEER = { x: 0, y: 0, brake: false };

function blankInput() {
  return {
    thrustX: 0, thrustY: 0, brake: false, scan: false,
    refuel: false, repair: false, sell: false, map: false,
  };
}

/** Autopilot input for one step: fly to `target` (a world point), or scan. */
function autopilotInput(state, target, scanning) {
  const input = blankInput();
  if (scanning) {
    input.scan = true;
    return input;
  }
  steerTowardTarget(state.ship, target.x, target.y, STEER);
  input.thrustX = STEER.x;
  input.thrustY = STEER.y;
  input.brake = STEER.brake;
  return input;
}

function nearestStationPoint(state) {
  let best = null;
  let bestDist = Infinity;
  for (const station of state.sector.stations) {
    const dist = Math.hypot(station.x - state.ship.x, station.y - state.ship.y);
    if (dist < bestDist) {
      best = station;
      bestDist = dist;
    }
  }
  return best;
}

/**
 * Run the autopilot until `stop` says enough, at most `maxSeconds` of
 * simulated play. Returns the events seen. The pilot refuels at stations:
 * when fuel is low or data is piling up, it detours to the nearest station,
 * sells, refuels and repairs, then carries on surveying. `mode` picks the
 * starting leg: 'survey' charts planets, 'refuel' heads for a station.
 */
function runAutopilot(world, stop, maxSeconds, mode = 'survey') {
  const state = world.state;
  let events = 0;
  let leg = mode;
  let scansSinceDock = 0;
  const maxSteps = Math.floor(maxSeconds / SAMPLE);
  for (let step = 0; step < maxSteps; step += 1) {
    if (stop(state)) break;
    const surveyedBefore = state.surveyedCount;
    let input;
    if (state.docked) {
      if (leg === 'refuel') {
        sellSurveyData(state);
        refuelAtStation(state);
        repairAtStation(state);
        scansSinceDock = 0;
        leg = 'survey';
      }
      input = blankInput();
      input.thrustX = 1; // undock and go
    } else if (leg === 'refuel') {
      const station = nearestStationPoint(state);
      const dist = Math.hypot(station.x - state.ship.x, station.y - state.ship.y);
      if (dist < 160 && shipSpeed(state.ship) < 60) {
        input = blankInput();
        input.brake = true;
      } else {
        input = autopilotInput(state, station, false);
      }
    } else {
      const planet = nearestUnsurveyedPlanet(state);
      if (!planet) break;
      const pos = planetPosition(planet);
      const dist = Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y) - planet.radius;
      if (dist < 110 && shipSpeed(state.ship) < 80) {
        input = autopilotInput(state, pos, true);
      } else {
        input = autopilotInput(state, pos, false);
      }
      if (state.fuel < 35 || (scansSinceDock >= 3 && state.data >= 20)) leg = 'refuel';
    }
    events |= stepWorld(world, input, SAMPLE);
    if (state.surveyedCount > surveyedBefore) scansSinceDock += 1;
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, dock or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    runAutopilot(world, (s) => s.surveyedCount >= 3, 150);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dock') {
    runAutopilot(world, (s) => s.surveyedCount >= 2, 120);
    const station = nearestStationPoint(state);
    runAutopilot(world, (s) => s.docked === station, 90, 'refuel');
    if (state.docked) {
      sellSurveyData(state);
      refuelAtStation(state);
      repairAtStation(state);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    const events = runAutopilot(world, (s) => s.won, 900);
    if (events & EVENT_WIN) return { screen: SCREEN_WIN };
    if (events & EVENT_OVER) return { screen: SCREEN_OVER };
    return { screen: SCREEN_PLAY };
  }
  for (let i = 0; i < 5 / SAMPLE; i += 1) stepWorld(world, blankInput(), SAMPLE);
  return { screen: SCREEN_TITLE };
}
