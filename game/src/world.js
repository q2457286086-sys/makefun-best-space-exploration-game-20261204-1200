// Starlight Survey: the world. One fixed-step simulation: the ship flies,
// planets are surveyed, stations trade fuel and repairs, and the log keeps
// the story. The renderer only reads this state; it never changes it.
import {
  DOCK, FUEL, HULL, SCAN, START_CREDITS, STEP, TOTAL_PLANETS, WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { createSector, planetPosition } from './sector.js';
import {
  applyBrake, applyThrust, createShip, integrateShip, shipSpeed,
} from './ship.js';

export const EVENT_SCANNED = 1;
export const EVENT_DOCKED = 2;
export const EVENT_DAMAGED = 4;
export const EVENT_SOLD = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

const LOG_LIMIT = 60;

export function createWorld(seed) {
  const random = createRandom(seed);
  const sector = createSector(random);
  const home = sector.stations[0];
  const state = {
    seed,
    sector,
    ship: createShip(home.x + 150, home.y + 60),
    fuel: FUEL.start,
    hull: HULL.start,
    credits: START_CREDITS,
    survey: 0,
    data: 0,
    surveyedCount: 0,
    time: 0,
    log: [],
    target: null, // { kind: 'planet' | 'station', ref }
    docked: null, // station the ship is docked at
    scanTarget: null, // planet being scanned
    over: false,
    overReason: '',
    won: false,
    hitCooldown: 0,
    dockCooldown: 0, // after undocking, docking is locked out so the ship cannot re-latch at once
    mapOpen: false,
    toasts: [],
  };
  addLog(state, `Survey ship SS Meridian docked at ${home.name}.`, 'info');
  addLog(state, `Mission: chart all ${TOTAL_PLANETS} planets of the Veil Reach.`, 'info');
  addLog(state, 'Click a planet to fly there. E scans when close and slow.', 'info');
  return { state, sector };
}

export function addLog(state, text, kind = 'info') {
  state.log.push({ time: state.time, text, kind });
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

function addToast(state, text, kind = 'info') {
  state.toasts.push({ text, kind, left: 3.2 });
  if (state.toasts.length > 3) state.toasts.splice(0, state.toasts.length - 3);
}

function clampToWorld(ship) {
  const margin = 40;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - margin) { ship.x = WORLD.width - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - margin) { ship.y = WORLD.height - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

function nearestScannablePlanet(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.sector.planets) {
    if (planet.surveyed) continue;
    const pos = planetPosition(planet);
    const dist = Math.hypot(pos.x - ship.x, pos.y - ship.y) - planet.radius;
    if (dist < SCAN.range && dist < bestDist) {
      best = planet;
      bestDist = dist;
    }
  }
  return best;
}

function nearestStation(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const station of state.sector.stations) {
    const dist = Math.hypot(station.x - ship.x, station.y - ship.y) - station.radius;
    if (dist < DOCK.range && dist < bestDist) {
      best = station;
      bestDist = dist;
    }
  }
  return best;
}

function surveyPlanet(state, planet) {
  planet.surveyed = true;
  planet.scanProgress = 0;
  state.survey += planet.survey;
  state.data += planet.data;
  state.surveyedCount += 1;
  state.fuel = Math.max(0, state.fuel - FUEL.scanCost);
  addLog(state, `Scanned ${planet.name} (${planet.system}): ${planet.type} — +${planet.survey} survey, +${planet.data} data.`, 'good');
  addToast(state, `${planet.name} charted`, 'good');
  if (state.surveyedCount >= TOTAL_PLANETS) {
    state.won = true;
    addLog(state, `All ${TOTAL_PLANETS} planets charted. Sector survey complete!`, 'good');
    return EVENT_SCANNED | EVENT_WIN;
  }
  return EVENT_SCANNED;
}

export function refuelAtStation(state) {
  if (!state.docked) return 0;
  const missing = FUEL.max - state.fuel;
  if (missing <= 0) {
    addLog(state, 'Fuel tanks already full.', 'info');
    return 0;
  }
  const affordable = Math.floor(state.credits / FUEL.pricePerUnit);
  const bought = Math.floor(Math.min(missing, affordable)); // whole units, so the log never reads 1.7599…
  if (bought <= 0) {
    addLog(state, 'Not enough credits to buy fuel.', 'warn');
    addToast(state, 'Not enough credits for fuel', 'warn');
    return 0;
  }
  const cost = Math.ceil(bought * FUEL.pricePerUnit);
  state.fuel += bought;
  state.credits -= cost;
  addLog(state, `Refuelled ${bought} units at ${state.docked.name} for ${cost} cr.`, 'good');
  return EVENT_DOCKED;
}

export function repairAtStation(state) {
  if (!state.docked) return 0;
  const missing = HULL.max - state.hull;
  if (missing <= 0) {
    addLog(state, 'Hull already at full integrity.', 'info');
    return 0;
  }
  const affordable = Math.floor(state.credits / HULL.repairPricePerUnit);
  const fixed = Math.floor(Math.min(missing, affordable)); // whole units, for a clean log line
  if (fixed <= 0) {
    addLog(state, 'Not enough credits for repairs.', 'warn');
    addToast(state, 'Not enough credits for repairs', 'warn');
    return 0;
  }
  const cost = fixed * HULL.repairPricePerUnit;
  state.hull += fixed;
  state.credits -= cost;
  addLog(state, `Repaired ${fixed} hull at ${state.docked.name} for ${cost} cr.`, 'good');
  return EVENT_DOCKED;
}

export function sellSurveyData(state) {
  if (!state.docked) return 0;
  if (state.data <= 0) {
    addLog(state, 'No survey data to sell.', 'info');
    return 0;
  }
  const earned = state.data * SCAN.dataPrice;
  addLog(state, `Sold ${state.data} survey data at ${state.docked.name} for ${earned} cr.`, 'good');
  state.credits += earned;
  state.data = 0;
  return EVENT_SOLD;
}

/**
 * Advance the world one fixed step. `input` carries the player's (or the
 * autopilot's) thrust direction, brake, scan request and station actions.
 * Returns a bitmask of events for sounds and announcements.
 */
export function stepWorld(world, input, dt = STEP) {
  const state = world.state;
  if (state.over || state.won) return 0;
  let events = 0;
  state.time += dt;
  state.hitCooldown = Math.max(0, state.hitCooldown - dt);
  state.dockCooldown = Math.max(0, state.dockCooldown - dt);
  for (const toast of state.toasts) toast.left -= dt;
  state.toasts = state.toasts.filter((toast) => toast.left > 0);

  const ship = state.ship;
  ship.thrusting = false;
  ship.braking = false;

  // Orbit the planets and spin the stations.
  for (const planet of state.sector.planets) planet.orbitAngle += planet.orbitSpeed * dt;
  for (const station of state.sector.stations) station.angle += 0.12 * dt;
  for (const rock of state.sector.asteroids) {
    rock.angle += rock.spin * dt;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
  }

  // Docking: slow and close to a station latches on; thrusting off releases.
  if (state.docked) {
    const station = state.docked;
    ship.x = station.x + Math.cos(station.angle) * 70;
    ship.y = station.y + Math.sin(station.angle) * 70;
    ship.vx = 0;
    ship.vy = 0;
    if (input.thrustX !== 0 || input.thrustY !== 0) {
      addLog(state, `Undocked from ${station.name}.`, 'info');
      state.docked = null;
      // Push clear of the dock and lock re-docking out briefly, or the ship
      // latches straight back on and the log fills with dock/undock spam.
      const away = Math.hypot(ship.x - station.x, ship.y - station.y) || 1;
      ship.vx = ((ship.x - station.x) / away) * 90;
      ship.vy = ((ship.y - station.y) / away) * 90;
      state.dockCooldown = 3;
    }
  } else {
    if (input.thrustX !== 0 || input.thrustY !== 0) {
      if (state.fuel > 0) {
        applyThrust(ship, input.thrustX, input.thrustY, dt);
        state.fuel = Math.max(0, state.fuel - FUEL.thrustDrain * dt);
      }
    }
    if (input.brake) applyBrake(ship, dt);
    integrateShip(ship, dt);
    clampToWorld(ship);
    const station = nearestStation(state);
    // The ship only latches on when the pilot means the station: flying to a
    // planet on autopilot must not dock the ship just for passing slow and
    // close by (a planet beside a station would re-dock the ship mid-scan).
    // Manual flight (no target) and flying to a station still dock.
    const headingForStation = !state.target || state.target.kind === 'station';
    if (station && headingForStation && state.dockCooldown <= 0 && shipSpeed(ship) < DOCK.maxSpeed) {
      state.docked = station;
      state.target = null;
      addLog(state, `Docked at ${station.name}. F refuels, R repairs, G sells data.`, 'good');
      addToast(state, `Docked — ${station.name}`, 'good');
      events |= EVENT_DOCKED;
    }
  }

  // Station trade keys.
  if (input.refuel) events |= refuelAtStation(state);
  if (input.repair) events |= repairAtStation(state);
  if (input.sell) events |= sellSurveyData(state);

  // Scanning: hold E (or the autopilot) near an unsurveved planet, slow.
  const planet = nearestScannablePlanet(state);
  if (planet && shipSpeed(ship) < SCAN.maxSpeed) {
    if (input.scan) {
      planet.scanProgress += dt / SCAN.seconds;
      state.scanTarget = planet;
      if (planet.scanProgress >= 1) events |= surveyPlanet(state, planet);
    } else {
      planet.scanProgress = Math.max(0, planet.scanProgress - dt / SCAN.seconds);
      state.scanTarget = null;
    }
  } else {
    if (planet) planet.scanProgress = Math.max(0, planet.scanProgress - dt / SCAN.seconds);
    state.scanTarget = null;
  }

  // Asteroid strikes and planet bumps.
  if (state.hitCooldown <= 0) {
    for (const rock of state.sector.asteroids) {
      const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (dist < rock.radius + 14) {
        state.hull -= HULL.asteroidHit;
        state.hitCooldown = HULL.hitCooldown;
        const push = Math.hypot(ship.vx, ship.vy) || 1;
        ship.vx = (ship.vx / push) * -120;
        ship.vy = (ship.vy / push) * -120;
        addLog(state, `Asteroid strike! Hull −${HULL.asteroidHit}.`, 'bad');
        addToast(state, 'Hull breach — asteroid strike', 'bad');
        events |= EVENT_DAMAGED;
        break;
      }
    }
    if (!(events & EVENT_DAMAGED)) {
      for (const body of state.sector.planets) {
        const pos = planetPosition(body);
        const dist = Math.hypot(pos.x - ship.x, pos.y - ship.y);
        if (dist < body.radius + 12) {
          state.hull -= HULL.planetBump;
          state.hitCooldown = HULL.hitCooldown;
          const nx = (ship.x - pos.x) / (dist || 1);
          const ny = (ship.y - pos.y) / (dist || 1);
          ship.vx = nx * 140;
          ship.vy = ny * 140;
          addLog(state, `Brushed ${body.name}'s atmosphere. Hull −${HULL.planetBump}.`, 'warn');
          events |= EVENT_DAMAGED;
          break;
        }
      }
    }
  }

  // Endings.
  if (state.hull <= 0) {
    state.hull = 0;
    state.over = true;
    state.overReason = 'Hull destroyed';
    addLog(state, 'SS Meridian destroyed. The survey ends here.', 'bad');
    return events | EVENT_OVER;
  }
  if (state.fuel <= 0 && !state.docked && shipSpeed(ship) < 5) {
    state.over = true;
    state.overReason = 'Out of fuel';
    addLog(state, 'Fuel exhausted, adrift in the Veil. The survey ends here.', 'bad');
    return events | EVENT_OVER;
  }
  return events;
}

/** The nearest unsurveved planet, for the autopilot and the hint line. */
export function nearestUnsurveyedPlanet(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.sector.planets) {
    if (planet.surveyed) continue;
    const pos = planetPosition(planet);
    const dist = Math.hypot(pos.x - state.ship.x, pos.y - state.ship.y);
    if (dist < bestDist) {
      best = planet;
      bestDist = dist;
    }
  }
  return best;
}
