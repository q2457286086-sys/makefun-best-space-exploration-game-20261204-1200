// Starlight Survey: the survey ship. Position, velocity and the steering
// helpers both the player's input and the screenshot autopilot use, so a
// staged shot flies the way a player flies.
import { SHIP } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    braking: false,
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Accelerate the ship toward a unit direction for dt seconds, paying fuel
 * while the engines burn. Returns the fuel spent.
 */
export function applyThrust(ship, dx, dy, dt) {
  const length = Math.hypot(dx, dy);
  if (length === 0) return 0;
  const nx = dx / length;
  const ny = dy / length;
  ship.vx += nx * SHIP.thrust * dt;
  ship.vy += ny * SHIP.thrust * dt;
  const speed = shipSpeed(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.thrusting = true;
  return 1;
}

/** Strong deceleration toward a stop. */
export function applyBrake(ship, dt) {
  const speed = shipSpeed(ship);
  if (speed === 0) return;
  const drop = SHIP.brake * dt;
  if (drop >= speed) {
    ship.vx = 0;
    ship.vy = 0;
  } else {
    ship.vx -= (ship.vx / speed) * drop;
    ship.vy -= (ship.vy / speed) * drop;
  }
  ship.braking = true;
}

export function integrateShip(ship, dt) {
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

/**
 * Steer toward a point: thrust when the ship is off course or slow, brake
 * when it would overshoot. Returns a unit thrust direction, or null when
 * the ship should coast or brake. `brake` is set when braking is wanted.
 */
export function steerTowardTarget(ship, tx, ty, out) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = shipSpeed(ship);
  if (dist < 24) {
    out.brake = speed > 30;
    out.x = 0;
    out.y = 0;
    return out;
  }
  // Stopping distance at current speed with the brake available.
  const stopDist = (speed * speed) / (2 * SHIP.brake) + 30;
  if (dist < stopDist && speed > 40) {
    out.brake = true;
    out.x = 0;
    out.y = 0;
    return out;
  }
  out.brake = false;
  out.x = dx / dist;
  out.y = dy / dist;
  return out;
}
